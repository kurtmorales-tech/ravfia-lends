import assert from "node:assert/strict";
import { once } from "node:events";
import { test, type TestContext } from "node:test";
import { createApi } from "./server.ts";
import { makeSdpCheck } from "./sdp.ts";

async function service(t: TestContext, demo = true) {
  const server = createApi({ demo, operationsOrigin: "http://local.review", sdpCheck: async () => "unconfigured" });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const url = `http://127.0.0.1:${address.port}`;
  const read = (path: string, token?: string, init?: RequestInit) => fetch(url + path, {
    ...init,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...init?.headers },
  });
  const login = async (identity: string) => {
    const response = await read("/internal/demo-session", undefined, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ identity }),
    });
    assert.equal(response.status, 201);
    return (await response.json()).data.token as string;
  };
  return { read, login };
}

const tenant = (id: string, resource: string) => `/api/v1/tenants/${id}/${resource}`;
function createPayload(label: string, amount: number, key: string): RequestInit {
  return { method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": key }, body: JSON.stringify({ label, amount_cents: amount }) };
}

test("API checks sessions and tenant membership for every customer resource", async (t) => {
  const { read, login } = await service(t);
  const owner = await login("studio");
  const resources = ["overview", "transactions", "cards", "banks"];
  for (const resource of resources) {
    assert.equal((await read(tenant("fieldwork", resource))).status, 401);
    assert.equal((await read(tenant("harbor", resource), owner)).status, 403);
    assert.equal((await read(tenant("fieldwork", resource), owner)).status, 200);
  }
  const north = await read(tenant("northline", "transactions"), owner);
  assert.deepEqual((await north.json()).data.map((entry: { id: string }) => entry.id), ["demo-nl-1"]);
  assert.equal((await read(tenant("northline", "checkout"), owner, createPayload("Viewer attempt", 100, "viewer-attempt-01"))).status, 403);
  assert.equal((await read(tenant("harbor", "add-funds"), owner, createPayload("Other tenant", 100, "other-tenant-test"))).status, 403);
  await read("/api/v1/session", owner, { method: "DELETE" });
  assert.equal((await read(tenant("fieldwork", "overview"), owner)).status, 401);
});

test("checkout and add funds stay pending, enforce validation and are idempotent", async (t) => {
  const { read, login } = await service(t);
  const auth = await login("studio");
  for (const kind of ["checkout", "add-funds"]) {
    const path = tenant("fieldwork", kind);
    const invalid = await read(path, auth, createPayload("Bad amount", -1, `invalid-${kind}-test`));
    assert.equal(invalid.status, 422);
    assert.deepEqual(Object.keys((await invalid.json()).errors), ["amount_cents"]);
    const key = `same-request-${kind}`;
    const [first, duplicate] = await Promise.all([
      read(path, auth, createPayload("Sample order", 18500, key)),
      read(path, auth, createPayload("Sample order", 18500, key)),
    ]);
    assert.deepEqual([first.status, duplicate.status].sort(), [200, 201]);
    const saved = (await first.json()).data;
    assert.equal(saved.status, "pending");
    assert.equal(saved.id, (await duplicate.json()).data.id);
    assert.equal((await read(path, auth, createPayload("Changed", 18501, key))).status, 409);
  }
  const result = await read(tenant("fieldwork", "overview"), auth);
  assert.equal((await result.json()).data.balance_cents, 248600);
  const other = await login("supply");
  const activity = await read(tenant("northline", "transactions"), other);
  assert.doesNotMatch(await activity.text(), /Sample order/);
});

test("operations has a separate role and only reads assigned workspaces", async (t) => {
  const { read, login } = await service(t);
  const owner = await login("studio");
  assert.equal((await read("/operations", owner)).status, 401);
  assert.equal((await read("/operations", undefined, { method: "POST", headers: { Origin: "https://other.invalid" } })).status, 403);
  const signedIn = await read("/operations", undefined, { method: "POST", headers: { Origin: "http://local.review" }, redirect: "manual" });
  assert.equal(signedIn.status, 303);
  const cookie = signedIn.headers.get("set-cookie")?.split(";")[0];
  assert.ok(cookie);
  const response = await read("/operations", undefined, { headers: { Cookie: cookie } });
  assert.equal(response.status, 200);
  const markup = await response.text();
  assert.match(markup, /Northline Supply/);
  assert.doesNotMatch(markup, /Harbor Workshop/);
  assert.equal((await read(tenant("fieldwork", "transactions"), cookie.split("=")[1])).status, 403);
});

test("external payment actions stay unavailable without verified integration", async (t) => {
  const { read } = await service(t, false);
  assert.equal((await read("/internal/demo-session", undefined, { method: "POST" })).status, 404);
  assert.equal((await read(tenant("fieldwork", "checkout"), undefined, { method: "POST" })).status, 401);
  assert.equal(await makeSdpCheck({})(), "unconfigured");
  const calls: string[] = [];
  const approved = makeSdpCheck({ key: "fictional-test-key", projectId: "proj_demo" }, async (target, init) => {
    assert.equal(new Headers(init?.headers).get("Authorization"), "Bearer fictional-test-key");
    assert.equal(init?.redirect, "error");
    const url = new URL(String(target));
    assert.equal(url.origin, "https://api-devnet.solana.com");
    calls.push(url.pathname);
    return Response.json({ data: { id: "proj_demo" } });
  });
  assert.equal(await approved(), "verified");
  assert.deepEqual(calls, ["/v1/projects/proj_demo", "/v1/projects/proj_demo/provider-availability"]);
  assert.equal(await makeSdpCheck({ key: "test", projectId: "proj_demo" }, async () => Response.json({ data: { id: "other" } }))(), "unavailable");
  assert.equal(await makeSdpCheck({ key: "test", projectId: "proj_demo" }, async () => new Response(null, { status: 403 }))(), "unavailable");
});
