import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { ApiError, Overview, PaymentKind } from "@ravfia/contracts";
import { createStore, tenantId } from "./store.ts";
import { makeSdpCheck, type SdpStatus } from "./sdp.ts";

class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}
const data = (res: ServerResponse, value: unknown, status = 200) => json(res, status, { data: value });
const fail = (res: ServerResponse, status: number, message: string, errors?: ApiError["errors"]) =>
  json(res, status, { message, ...(errors ? { errors } : {}) });

async function body(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 4096) {
      req.resume();
      throw new HttpError(413, "Request is too large.");
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  if (!req.headers["content-type"]?.split(";")[0].trim().match(/^application\/json$/i)) {
    throw new HttpError(415, "Send application/json.");
  }
  const raw = await body(req);
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error();
    return value;
  } catch {
    throw new HttpError(400, "Send a JSON object.");
  }
}

function escape(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] ?? character);
}

function html(res: ServerResponse, status: number, title: string, body: string) {
  res.writeHead(status, { "Content-Type": "text/html; charset=utf-8",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'" });
  res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · Ravfia Operations</title><style>body{margin:0;background:#f6f3eb;color:#282722;font:16px system-ui}header{background:#20211f;color:#f7d479;padding:24px max(24px,calc((100% - 900px)/2));white-space:nowrap}main{max-width:900px;margin:60px auto;padding:0 24px}button{background:#edc665;color:#231b0a;border:0;padding:12px 16px;font:inherit;font-weight:700;cursor:pointer;border-radius:4px}section{padding:16px 0;border-block-start:1px solid #d7d0c1}table{width:100%;text-align:left;border-collapse:collapse}td,th{padding:10px;border-bottom:1px solid #d7d0c1}a{color:#684300}small{color:#645d4e}:focus-visible{outline:2px solid #64471d;outline-offset:4px}</style><header>RAVFIA / OPERATIONS</header><main><h1>${title}</h1>${body}</main></html>`);
}

export function createApi(config: { demo: boolean; operationsOrigin: string; sdpCheck: () => Promise<SdpStatus> }) {
  const store = createStore(config.demo);

  return createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    try {
      const url = new URL(req.url ?? "/", "http://api.local");
      const path = url.pathname;
      const method = req.method ?? "GET";
      if (method === "GET" && path === "/health") return data(res, { ready: true, demo: config.demo });

      if (path === "/operations" || path === "/operations/sign-out") {
        const token = /(?:^|;\s*)ravfia_ops=([\w-]{43})(?:;|$)/.exec(req.headers.cookie ?? "")?.[1] ?? "";
        const secured = config.operationsOrigin.startsWith("https:") ? "; Secure" : "";
        const cookie = "Path=/operations; HttpOnly; SameSite=Strict" + secured;
        if (method === "POST") {
          if (req.headers.origin !== config.operationsOrigin) return fail(res, 403, "Origin is not allowed.");
          if (path.endsWith("/sign-out")) {
            if (!store.session(token)?.operations) return fail(res, 401, "Sign in required.");
            store.signOut(token);
            res.setHeader("Set-Cookie", `ravfia_ops=; Max-Age=0; ${cookie}`);
          } else {
            const newToken = store.signIn("operations", true);
            if (!newToken) return fail(res, 403, "Local review sign-in is unavailable.");
            store.signOut(token);
            res.setHeader("Set-Cookie", `ravfia_ops=${newToken}; Max-Age=3600; ${cookie}`);
          }
          res.writeHead(303, { Location: "/operations" }).end();
          return;
        }
        if (method !== "GET" || path !== "/operations") return fail(res, 404, "Not found.");
        const operator = store.session(token);
        if (!operator?.operations) {
          return html(res, 401, "Operations sign-in", config.demo
            ? '<p>Open the separate operations workspace with a fictional reviewer account.</p><form method="post"><button>Open operations demo</button></form>'
            : "<p>Operations sign-in is unavailable.</p>");
        }
        const status = await config.sdpCheck();
        const rows = operator.memberships.flatMap((membership) => tenantId(membership.id)
          ? store.transactions(membership.id).map((record) =>
            `<tr><td>${escape(membership.name)}</td><td>${escape(record.label)}</td><td>${record.status}</td><td>${(record.amount_cents / 100).toFixed(2)}</td></tr>`)
          : []).join("");
        return html(res, 200, "Request review",
          `<p>Signed in as ${escape(operator.name)}. This view is limited to your assigned workspaces.</p><section><strong>SDP sandbox connection</strong><p>${status}</p><small>Project and provider availability are checked read-only. Payment actions are local simulations.</small></section><section><table><caption>Test activity by workspace</caption><thead><tr><th scope="col">Workspace</th><th scope="col">Request</th><th scope="col">Status</th><th scope="col">USD</th></tr></thead><tbody>${rows}</tbody></table></section><form method="post" action="/operations/sign-out"><button>Sign out</button></form>`);
      }

      if (method === "POST" && path === "/internal/demo-session") {
        if (!config.demo) return fail(res, 404, "Not found.");
        const input = await readJson(req);
        const token = typeof input.identity === "string" && store.signIn(input.identity, false);
        return token ? data(res, { token }, 201) : fail(res, 403, "Review account unavailable.");
      }

      const token = /^Bearer ([\w-]{43})$/.exec(req.headers.authorization ?? "")?.[1] ?? "";
      const session = store.session(token);
      if (!session) return fail(res, 401, "Sign in required.");
      if (path === "/api/v1/session") {
        if (method === "GET") return data(res, session);
        if (method === "DELETE") {
          store.signOut(token);
          res.writeHead(204).end();
          return;
        }
      }

      const route = /^\/api\/v1\/tenants\/([\w-]+)\/(overview|transactions|cards|banks|checkout|add-funds)$/.exec(path);
      if (!route) return fail(res, 404, "Not found.");
      const [, tenant, resource] = route;
      const membership = session.memberships.find((item) => item.id === tenant);
      if (!membership || !tenantId(tenant) || session.operations) return fail(res, 403, "Workspace access is required.");
      const canWrite = membership.role === "owner" || membership.role === "member";
      if (method === "GET") {
        if (resource === "overview") {
          const demoAvailable = config.demo && canWrite ? "demo" : "unavailable";
          const overview: Overview = {
            tenant: membership, balance_cents: store.balance(tenant),
            availability: { checkout: demoAvailable, add_funds: demoAvailable, cards: "unavailable", banks: "unavailable" },
          };
          return data(res, overview);
        }
        if (resource === "transactions") return data(res, store.transactions(tenant));
        if (resource === "cards" || resource === "banks") return data(res, store.methods(tenant, resource));
      }
      if (method !== "POST" || (resource !== "checkout" && resource !== "add-funds")) return fail(res, 405, "Method not allowed.");
      if (!canWrite) return fail(res, 403, "Your role can view activity only.");
      if (!config.demo) return fail(res, 503, "This payment action is unavailable.");
      const key = req.headers["idempotency-key"];
      if (typeof key !== "string" || !/^[\w-]{12,120}$/.test(key)) return fail(res, 422, "The given data was invalid.", { idempotency_key: ["Send a valid request key."] });
      const input = await readJson(req);
      const amount = input.amount_cents;
      const label = typeof input.label === "string" ? input.label.trim() : "";
      const errors: Record<string, string[]> = {};
      if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount < 1 || amount > 100_000_000) errors.amount_cents = ["Enter an amount from $0.01 to $1,000,000."];
      if (!label || label.length > 80 || /[\u0000-\u001f\u007f]/.test(label)) errors.label = ["Enter a description of 1 to 80 characters."];
      if (Object.keys(errors).length) return fail(res, 422, "The given data was invalid.", errors);
      const result = store.create(tenant, key, resource as PaymentKind, amount as number, label);
      if (result === "conflict") return fail(res, 409, "This request key was used with different details.");
      if (result === "limit") return fail(res, 409, "This review workspace has reached its test request limit.");
      return data(res, result.record, result.created ? 201 : 200);
    } catch (error) {
      const known = error instanceof HttpError;
      if (!res.headersSent) fail(res, known ? error.status : 500, known ? error.message : "The request could not be completed.");
      else res.end();
    }
  });
}

if (process.argv[1] && import.meta.url === new URL(process.argv[1], "file:").href) {
  const port = Number(process.env.PORT ?? 4100);
  const bind = process.env.API_BIND ?? "127.0.0.1";
  const demo = process.env.RAVFIA_DEMO_MODE === "1";
  if (demo && process.env.RAVFIA_REVIEW_CONTAINER !== "1" && bind !== "127.0.0.1" && bind !== "::1") {
    throw new Error("Demo accounts require a loopback bind or a local review container.");
  }
  const server = createApi({
    demo, operationsOrigin: process.env.OPERATIONS_ORIGIN ?? `http://127.0.0.1:${port}`,
    sdpCheck: makeSdpCheck({ key: process.env.SDP_API_KEY, projectId: process.env.SDP_PROJECT_ID }),
  });
  server.listen(port, bind, () => console.info(`Ravfia API listening on port ${port}`));
}
