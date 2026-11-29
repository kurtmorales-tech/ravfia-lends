import { redirect } from "next/navigation";
import { currentSession } from "@/lib/server";

export default async function WorkspaceIndex() {
  const auth = await currentSession();
  const initial = auth?.session.memberships[0]?.id;
  redirect(initial ? `/workspace/${initial}` : "/sign-in");
}
