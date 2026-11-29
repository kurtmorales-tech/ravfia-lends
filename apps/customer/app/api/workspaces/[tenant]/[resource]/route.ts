import { authorizeTenant, backend, sameOrigin } from "@/lib/server";

type Context = { params: Promise<{ tenant: string; resource: string }> };
const reads = new Set(["overview", "transactions", "cards", "banks"]);
const writes = new Set(["checkout", "add-funds"]);
const headers = { "Cache-Control": "no-store", "Content-Type": "application/json" };
const error = (message: string, status: number) => Response.json({ message }, { status, headers });

async function handle(request: Request, context: Context, write: boolean) {
  const { tenant, resource } = await context.params;
  if (write && !sameOrigin(request)) return error("Origin is not allowed.", 403);
  const auth = await authorizeTenant(tenant, write);
  if (auth.status !== 200) return error(auth.status === 401 ? "Sign in required." : "Workspace access is required.", auth.status);
  if (!(write ? writes : reads).has(resource)) return error("Not found.", 404);
  let init: RequestInit | undefined;
  if (write) {
    if (!request.headers.get("content-type")?.split(";")[0].trim().match(/^application\/json$/i)) return error("Send application/json.", 415);
    if (!request.body) return error("Send a JSON object.", 400);
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 4096) {
          await reader.cancel();
          return error("Request is too large.", 413);
        }
        chunks.push(value);
      }
    } catch {
      return error("The request body could not be read.", 400);
    }
    init = {
      method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": request.headers.get("idempotency-key") ?? "" },
      body: Buffer.concat(chunks),
    };
  }
  try {
    const response = await backend(`/api/v1/tenants/${encodeURIComponent(tenant)}/${resource}`, init, auth.token);
    return new Response(response.body, { status: response.status, headers });
  } catch {
    return error("The account service is unavailable.", 503);
  }
}

export const GET = (request: Request, context: Context) => handle(request, context, false);
export const POST = (request: Request, context: Context) => handle(request, context, true);
