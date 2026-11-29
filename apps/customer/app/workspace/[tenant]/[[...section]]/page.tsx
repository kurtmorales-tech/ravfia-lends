import { notFound, redirect } from "next/navigation";
import { sections, type Section } from "@ravfia/contracts";
import { authorizeTenant } from "@/lib/server";
import { CustomerDashboard } from "@/components/dashboard";

export default async function WorkspacePage({ params }: { params: Promise<{ tenant: string; section?: string[] }> }) {
  const { tenant, section } = await params;
  const auth = await authorizeTenant(tenant);
  if (auth.status === 401) redirect("/sign-in");
  if (auth.status === 403) notFound();
  const page = section?.[0] ?? "overview";
  if ((section?.length ?? 0) > 1 || !sections.includes(page as Section)) notFound();
  return <CustomerDashboard key={tenant} tenant={auth.membership} memberships={auth.session.memberships} section={page as Section}/>;
}
