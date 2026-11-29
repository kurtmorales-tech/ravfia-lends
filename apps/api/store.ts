import { randomBytes, randomUUID } from "node:crypto";
import type { PaymentKind, PaymentMethod, Role, Session, Transaction } from "@ravfia/contracts";

const tenants = {
  "fieldwork": { name: "Fieldwork Studio", balance: 248600, card: "4821", bank: "7034" },
  "northline": { name: "Northline Supply", balance: 128400, card: "3516", bank: "2187" },
  "harbor": { name: "Harbor Workshop", balance: 61500, card: "6019", bank: "1805" },
} as const;
export type TenantId = keyof typeof tenants;
const identities: Record<string, { name: string; roles: Partial<Record<TenantId, Role>>; operations?: true }> = {
  studio: { name: "Avery Rivera", roles: { fieldwork: "owner", northline: "viewer" } },
  supply: { name: "Morgan Chen", roles: { northline: "owner" } },
  harbor: { name: "Riley Park", roles: { harbor: "owner" } },
  operations: { name: "Casey Brooks", roles: { fieldwork: "viewer", northline: "viewer" }, operations: true },
};

const fixtures: Record<TenantId, Transaction[]> = {
  fieldwork: [
    { id: "demo-fw-1", label: "Studio equipment", kind: "checkout", amount_cents: 18500, status: "completed", created_at: "2026-11-27T10:00:00Z" },
    { id: "demo-fw-2", label: "Account top-up", kind: "add-funds", amount_cents: 50000, status: "pending", created_at: "2026-11-26T11:00:00Z" },
    { id: "demo-fw-3", label: "Materials order", kind: "checkout", amount_cents: 9750, status: "failed", created_at: "2026-11-24T09:00:00Z" },
  ],
  northline: [{ id: "demo-nl-1", label: "Northline sample order", kind: "checkout", amount_cents: 4200, status: "completed", created_at: "2026-11-25T11:00:00Z" }],
  harbor: [{ id: "demo-hw-1", label: "Harbor sample order", kind: "checkout", amount_cents: 8200, status: "completed", created_at: "2026-11-24T09:00:00Z" }],
};

export function tenantId(value: string): value is TenantId {
  return Object.hasOwn(tenants, value);
}

export function createStore(demo: boolean) {
  const sessions = new Map<string, { identity: string; expires: number }>();
  const activity = structuredClone(fixtures);
  const requests = new Map<string, { input: string; record: Transaction }>();

  function session(token: string): Session | undefined {
    const entry = sessions.get(token);
    if (!entry) return;
    if (entry.expires <= Date.now()) {
      sessions.delete(token);
      return;
    }
    const identity = identities[entry.identity];
    return {
      name: identity.name,
      operations: Boolean(identity.operations),
      memberships: Object.entries(identity.roles).filter(([id]) => tenantId(id)).map(([id, role]) => ({
        id, name: tenants[id as TenantId].name, role,
      })),
    };
  }

  return {
    signIn(identity: string, operations: boolean) {
      if (!demo || !Object.hasOwn(identities, identity) || Boolean(identities[identity].operations) !== operations) return;
      if (sessions.size >= 1_000) {
        for (const [token, entry] of sessions) if (entry.expires <= Date.now()) sessions.delete(token);
        if (sessions.size >= 1_000) return;
      }
      const token = randomBytes(32).toString("base64url");
      sessions.set(token, { identity, expires: Date.now() + 3600_000 });
      return token;
    },
    session,
    signOut: (token: string) => sessions.delete(token),
    balance: (id: TenantId) => tenants[id].balance,
    transactions: (id: TenantId) => activity[id],
    methods(id: TenantId, type: "cards" | "banks"): PaymentMethod[] {
      return type === "cards"
        ? [{ id: `card-${id}`, label: "Sample business debit", last_four: tenants[id].card }]
        : [{ id: `bank-${id}`, label: "Sample business checking", last_four: tenants[id].bank }];
    },
    create(id: TenantId, key: string, kind: PaymentKind, amount: number, label: string) {
      const index = `${id}:${key}`;
      const input = JSON.stringify([kind, amount, label]);
      const prior = requests.get(index);
      if (prior) return prior.input === input ? { record: prior.record, created: false } : "conflict";
      if (activity[id].length >= 100) return "limit";
      const record: Transaction = {
        id: randomUUID(), label, kind, amount_cents: amount, status: "pending", created_at: new Date().toISOString(),
      };
      activity[id].unshift(record);
      requests.set(index, { input, record });
      return { record, created: true };
    },
  };
}
