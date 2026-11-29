import { NextResponse } from "next/server";
import { backend, cookieName, currentSession, sameOrigin, sessionCookie } from "@/lib/server";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ message: "Origin is not allowed." }, { status: 403 });
  const form = await request.formData().catch(() => null);
  const identity = form?.get("identity");
  if (typeof identity !== "string" || !["studio", "supply", "harbor"].includes(identity)) {
    return NextResponse.json({ message: "Choose a review account." }, { status: 422 });
  }
  try {
    const response = await backend("/internal/demo-session", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ identity }),
    });
    if (!response.ok) return NextResponse.json({ message: "Demo sign-in is unavailable." }, { status: 403 });
    const { data } = await response.json();
    if (typeof data?.token !== "string" || !/^[\w-]{43}$/.test(data.token)) throw new Error();
    const old = await currentSession();
    if (old) await backend("/api/v1/session", { method: "DELETE" }, old.token);
    const result = new NextResponse(null, { status: 303, headers: { Location: "/workspace" } });
    result.cookies.set(cookieName, data.token, sessionCookie);
    result.headers.set("Cache-Control", "no-store");
    return result;
  } catch {
    return NextResponse.json({ message: "The account service is unavailable." }, { status: 503 });
  }
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ message: "Origin is not allowed." }, { status: 403 });
  const auth = await currentSession();
  if (auth) {
    try {
      const revocation = await backend("/api/v1/session", { method: "DELETE" }, auth.token);
      if (!revocation.ok && revocation.status !== 401) throw new Error();
    } catch {
      return NextResponse.json({ message: "Sign-out could not be confirmed. Try again." }, { status: 503 });
    }
  }
  const result = new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  result.cookies.set(cookieName, "", { ...sessionCookie, maxAge: 0 });
  return result;
}
