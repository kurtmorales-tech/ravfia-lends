import "server-only";
import { cookies } from "next/headers";
import type { Envelope, Session } from "@ravfia/contracts";

const apiOrigin = process.env.INTERNAL_API_ORIGIN ?? "http://127.0.0.1:4100";
const expectedOrigin = process.env.CUSTOMER_ORIGIN ?? "http://127.0.0.1:3000";
export const cookieName = "ravfia_customer";
export const sessionCookie = { httpOnly: true, sameSite: "strict", secure: expectedOrigin.startsWith("https:"), path: "/", maxAge: 3600 } as const;

export function sameOrigin(request: Request) {
  return request.headers.get("origin") === expectedOrigin;
}

export async function backend(path: string, init?: RequestInit, token?: string) {
  const headers = new Headers(init?.headers);
  headers.set("Accept", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(new URL(path, apiOrigin), {
    ...init, headers, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
  });
}

export async function currentSession() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !/^[\w-]{43}$/.test(token)) return null;
  try {
    const response = await backend("/api/v1/session", {}, token);
    if (!response.ok) return null;
    const { data: session } = await response.json() as Envelope<Session>;
    if (!session || session.operations || !Array.isArray(session.memberships)) return null;
    return { token, session };
  } catch {
    return null;
  }
}

export async function authorizeTenant(tenant: string, write = false) {
  const auth = await currentSession();
  if (!auth) return { status: 401 as const };
  const membership = auth.session.memberships.find((item) => item.id === tenant);
  if (!membership || (write && membership.role !== "owner" && membership.role !== "member")) {
    return { status: 403 as const };
  }
  return { status: 200 as const, ...auth, membership };
}

export async function demoIsEnabled() {
  try {
    const result = await backend("/health");
    return result.ok && (await result.json()).data?.demo === true;
  } catch {
    return false;
  }
}
