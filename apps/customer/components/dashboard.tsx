"use client";
import Link from "next/link";
import { useMemo, useRef, useState, type FormEvent } from "react";
import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createColumnHelper, flexRender, getCoreRowModel, getSortedRowModel, useReactTable, type SortingState } from "@tanstack/react-table";
import { MotionConfig, motion, useReducedMotion } from "motion/react";
import { Activity, ArrowDownLeft, ArrowDownUp, ArrowRight, BookOpen, Building2, CreditCard, LayoutDashboard, LogOut, Plus, ReceiptText, ShieldCheck, WalletCards } from "lucide-react";
import type { Membership, PaymentKind, Section, Transaction } from "@ravfia/contracts";
import { Brand } from "./public-shell";
import { Button } from "./ui/button";
import { customerApi } from "@/lib/customer-api";

const navigation = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "checkout", label: "Checkout", icon: ReceiptText },
  { id: "add-funds", label: "Add funds", icon: Plus },
  { id: "cards", label: "Saved cards", icon: CreditCard },
  { id: "banks", label: "Linked banks", icon: Building2 },
  { id: "activity", label: "Activity", icon: Activity },
] as const;
const workspaceUrl = (tenant: string, section: Section = "overview") => `/workspace/${tenant}${section === "overview" ? "" : `/${section}`}`;
const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
const date = (value: string) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(value));

export function CustomerDashboard(props: { tenant: Membership; memberships: Membership[]; section: Section }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 5000, retry: false } } }));
  return <QueryClientProvider client={client}><MotionConfig reducedMotion="user"><DashboardLayout {...props}/></MotionConfig></QueryClientProvider>;
}

function DashboardLayout({ tenant, memberships, section }: { tenant: Membership; memberships: Membership[]; section: Section }) {
  const reducedMotion = useReducedMotion();
  const client = useQueryClient();
  const [signOutError, setSignOutError] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  async function signOut() {
    setSigningOut(true);
    setSignOutError(false);
    try {
      const response = await fetch("/api/session", { method: "DELETE" });
      if (!response.ok) throw new Error();
      client.clear();
      window.location.assign("/sign-in");
    } catch {
      setSignOutError(true);
      setSigningOut(false);
    }
  }
  return <div className="dashboard-layout">
    <aside className="app-rail"><Brand/><div className="rail-label">Customer workspace</div><nav aria-label="Workspace navigation">
      {navigation.map(({ id, label, icon: Icon }) => <a key={id} href={workspaceUrl(tenant.id, id)} aria-current={id === section ? "page" : undefined}><Icon size={19}/><span>{label}</span></a>)}
    </nav><div className="rail-footer"><Link href="/docs"><BookOpen size={18}/> <span>Help and guides</span></Link><button type="button" onClick={signOut} disabled={signingOut}><LogOut size={18}/> <span>{signingOut ? "Signing out…" : "Sign out"}</span></button>{signOutError && <small role="alert">Sign-out failed. Try again.</small>}</div></aside>
    <div className="app-body"><header className="app-header">
      <div className="workspace-switch"><Building2 size={18}/><label htmlFor="workspace-select" className="sr-only">Business workspace</label><select id="workspace-select" value={tenant.id} onChange={(event) => { if (memberships.some((item) => item.id === event.target.value)) window.location.assign(workspaceUrl(event.target.value)); }}>{memberships.map((item) => <option key={item.id} value={item.id}>{item.name}{item.role === "viewer" ? " · View only" : ""}</option>)}</select></div>
      <span className="app-demo"><span className="dot"/> Demo mode</span>
    </header>
    <main id="main" className="app-content"><motion.div key={section} initial={reducedMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reducedMotion ? 0 : 0.18 }}>
      {section === "overview" ? <OverviewPane tenant={tenant}/> :
        section === "activity" ? <><PageTitle title="Activity" text="Review the status of requests in this workspace."/><ActivityPane tenant={tenant.id}/></> :
        section === "cards" || section === "banks" ? <MethodsPane tenant={tenant.id} kind={section}/> :
        <RequestPane key={section} tenant={tenant} kind={section}/>}
    </motion.div></main></div>
  </div>;
}

function PageTitle({ title, text }: { title: string; text: string }) {
  return <div className="app-title"><h1>{title}</h1><p>{text}</p></div>;
}

function Notice({ children, error = false }: { children: React.ReactNode; error?: boolean }) {
  return <p className="notice" role={error ? "alert" : "status"}>{children}</p>;
}

function OverviewPane({ tenant }: { tenant: Membership }) {
  const result = useQuery({ queryKey: [tenant.id, "overview"], queryFn: ({ signal }) => customerApi.overview(tenant.id, signal) });
  const actions = [
    { id: "checkout", title: "Checkout", detail: "Prepare a test order", icon: ReceiptText, enabled: result.data?.availability.checkout === "demo" },
    { id: "add-funds", title: "Add funds", detail: "Record a test top-up", icon: ArrowDownLeft, enabled: result.data?.availability.add_funds === "demo" },
    { id: "cards", title: "Saved cards", detail: "View a sample card", icon: CreditCard },
    { id: "banks", title: "Linked banks", detail: "View a sample account", icon: Building2 },
  ] as const;
  return <>
    <PageTitle title={tenant.name} text="Review payments and requests for this business."/>
    {result.isError ? <Notice error>{result.error.message}</Notice> : <section className="balance-panel" aria-label="Sample available balance">
      <div><div className="balance-label">Sample available balance</div><strong>{result.data ? money(result.data.balance_cents) : "—"} <span>USD</span></strong><p>Sample data · No funds move in the demo.</p></div><WalletCards size={45} strokeWidth={1.1} aria-hidden="true"/>
    </section>}
    <div className="dashboard-actions">{actions.map(({ id, title, detail, icon: Icon, ...action }) =>
      <a className="action-card" key={id} href={workspaceUrl(tenant.id, id)}><span className="tutorial-icon"><Icon size={19}/></span><span><strong>{title}</strong><small>{"enabled" in action && !action.enabled && tenant.role === "viewer" ? "View only" : detail}</small></span><ArrowRight size={16}/></a>)}</div>
    <section><div className="activity-heading"><h2>Recent activity</h2><a className="text-link" href={workspaceUrl(tenant.id, "activity")}>View all <ArrowRight size={15}/></a></div><ActivityPane tenant={tenant.id} recent/></section>
  </>;
}

const column = createColumnHelper<Transaction>();
const columns = [
  column.accessor("label", { header: "Request", cell: ({ row, getValue }) => <div className="transaction-label"><strong>{getValue()}</strong><small>{row.original.kind === "checkout" ? "Checkout" : "Add funds"}<span className="compact-date"> · {date(row.original.created_at)}</span></small></div> }),
  column.accessor("created_at", { header: "Date", cell: ({ getValue }) => date(getValue()) }),
  column.accessor("amount_cents", { header: "Amount", cell: ({ getValue }) => money(getValue()) }),
  column.accessor("status", { header: "Status", cell: ({ getValue }) => <span className={`status ${getValue()}`}>{getValue()}</span> }),
];

function ActivityPane({ tenant, recent = false }: { tenant: string; recent?: boolean }) {
  const result = useQuery({ queryKey: [tenant, "transactions"], queryFn: ({ signal }) => customerApi.transactions(tenant, signal) });
  const [sorting, setSorting] = useState<SortingState>([]);
  const rows = useMemo(() => result.data ? Array.from(recent ? result.data.slice(0, 4) : result.data) : [], [result.data, recent]);
  const table = useReactTable({ data: rows, columns, getRowId: (row) => row.id, state: { sorting }, onSortingChange: setSorting, getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel() });
  if (result.isPending) return <Notice>Loading activity…</Notice>;
  if (result.isError) return <Notice error>{result.error.message}</Notice>;
  if (!result.data.length) return <Notice>No requests have been recorded.</Notice>;
  return <div className="table-wrap" tabIndex={0} role="region" aria-label="Transaction table"><table><thead>{table.getHeaderGroups().map((group) => <tr key={group.id}>{group.headers.map((header) => <th scope="col" key={header.id} aria-sort={header.column.getIsSorted() === "asc" ? "ascending" : header.column.getIsSorted() === "desc" ? "descending" : "none"}><button onClick={header.column.getToggleSortingHandler()}>{flexRender(header.column.columnDef.header, header.getContext())}<ArrowDownUp size={13}/></button></th>)}</tr>)}</thead>
    <tbody>{table.getRowModel().rows.map((row) => <tr key={row.id}>{row.getVisibleCells().map((cell) => <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}</tr>)}</tbody></table></div>;
}

function RequestPane({ tenant, kind }: { tenant: Membership; kind: PaymentKind }) {
  const owner = tenant.role === "owner" || tenant.role === "member";
  const overview = useQuery({ queryKey: [tenant.id, "overview"], queryFn: ({ signal }) => customerApi.overview(tenant.id, signal) });
  const client = useQueryClient();
  const [inputError, setInputError] = useState("");
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const checkout = kind === "checkout";
  const enabled = owner && (checkout ? overview.data?.availability.checkout : overview.data?.availability.add_funds) === "demo";
  const mutation = useMutation({
    mutationFn: ({ label, amount, key }: { label: string; amount: number; key: string }) => customerApi.submit(tenant.id, kind, { label, amount_cents: amount }, key),
    onSuccess: () => { attempt.current = null; void client.invalidateQueries({ queryKey: [tenant.id] }); },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending || !enabled) return;
    const form = new FormData(event.currentTarget);
    const label = String(form.get("label") ?? "").trim();
    const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(String(form.get("amount") ?? "").trim());
    const amount = match ? Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0")) : 0;
    if (!label || amount < 1 || amount > 100_000_000) { setInputError("Enter a description and a dollar amount from $0.01 to $1,000,000."); return; }
    setInputError("");
    const fingerprint = JSON.stringify([label, amount]);
    if (attempt.current?.fingerprint !== fingerprint) attempt.current = { fingerprint, key: crypto.randomUUID() };
    mutation.mutate({ label, amount, key: attempt.current.key });
  }

  return <><PageTitle title={checkout ? "Checkout" : "Add funds"} text={checkout ? "Create a test request for an order." : "Record a test top-up and track its status."}/>
    {!owner ? <Notice>Your role can view activity only.</Notice> : overview.isError ? <Notice error>{overview.error.message}</Notice> :
      overview.isPending ? <Notice>Checking availability…</Notice> : !enabled ? <Notice>This payment action is unavailable.</Notice> :
      mutation.isSuccess ? <section className="form-panel"><span className="status pending">Pending</span><h2>Test request recorded.</h2><p>{money(mutation.data.amount_cents)} · {mutation.data.label}</p><p>No money moved. You can see this request in Activity.</p><div className="action-row"><Button asChild><a href={workspaceUrl(tenant.id, "activity")}>View activity <ArrowRight size={16}/></a></Button><Button variant="outline" onClick={() => mutation.reset()}>New test request</Button></div></section> :
      <form className="form-panel" onSubmit={submit}><div className="form-label"><label htmlFor="request-label">Description</label><input autoComplete="off" id="request-label" name="label" placeholder={checkout ? "e.g. Studio equipment" : "e.g. Account top-up"} maxLength={80} required/></div><div className="form-label"><label htmlFor="request-amount">Amount (USD)</label><input id="request-amount" name="amount" inputMode="decimal" autoComplete="off" placeholder="0.00" required/></div><p className="muted">Use sample details only. This request is recorded as pending and does not change the balance.</p>
      {inputError && <Notice error>{inputError}</Notice>}{mutation.isError && <Notice error>{mutation.error.message}</Notice>}
      <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Recording…" : "Record test request"} <ArrowRight size={16}/></Button></form>}
  </>;
}

function MethodsPane({ tenant, kind }: { tenant: string; kind: "cards" | "banks" }) {
  const card = kind === "cards";
  const result = useQuery({ queryKey: [tenant, kind], queryFn: ({ signal }) => customerApi.methods(tenant, kind, signal) });
  return <><PageTitle title={card ? "Saved cards" : "Linked banks"} text={card ? "Review the sample card saved to this workspace." : "Review the sample bank account for this workspace."}/>
    <div className="method-banner"><ShieldCheck size={22}/><div><strong>{card ? "Saving cards is unavailable" : "Bank linking is unavailable"}</strong><p>Only sample details are shown in this review.</p></div></div>
    {result.isPending ? <Notice>Loading sample methods…</Notice> : result.isError ? <Notice error>{result.error.message}</Notice> :
      <ul className="method-list">{result.data.map((method) => <li key={method.id}><span className="tutorial-icon">{card ? <CreditCard size={22}/> : <Building2 size={22}/>}</span><div><strong>{method.label}</strong><small>Ending in {method.last_four}</small></div><span className="status neutral">Sample</span></li>)}</ul>}
  </>;
}
