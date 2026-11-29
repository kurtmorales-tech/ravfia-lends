export type Role = "owner" | "member" | "viewer";
export type Membership = { id: string; name: string; role: Role };
export type Session = { name: string; memberships: Membership[]; operations: boolean };
export type PaymentKind = "checkout" | "add-funds";
export type TransactionStatus = "pending" | "completed" | "failed";
export type Transaction = {
  id: string;
  label: string;
  kind: PaymentKind;
  amount_cents: number;
  status: TransactionStatus;
  created_at: string;
};
export type PaymentMethod = { id: string; label: string; last_four: string };
export type Overview = {
  tenant: Membership;
  balance_cents: number;
  availability: { checkout: "demo" | "unavailable"; add_funds: "demo" | "unavailable"; cards: "unavailable"; banks: "unavailable" };
};
export const sections = ["overview", "checkout", "add-funds", "cards", "banks", "activity"] as const;
export type Section = typeof sections[number];
export type ApiError = { message: string; errors?: Record<string, string[]> };
export type Envelope<T> = { data: T };
