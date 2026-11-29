import { Effect, Either, Schema } from "effect";
import type { Envelope } from "@ravfia/contracts";

const membership = Schema.Struct({ id: Schema.String, name: Schema.String, role: Schema.Literal("owner", "member", "viewer") });
const demoAvailability = Schema.Literal("demo", "unavailable");
const overview = Schema.Struct({
  tenant: membership,
  balance_cents: Schema.Int,
  availability: Schema.Struct({ checkout: demoAvailability, add_funds: demoAvailability, cards: Schema.Literal("unavailable"), banks: Schema.Literal("unavailable") }),
});
const transaction = Schema.Struct({
  id: Schema.String, label: Schema.String, kind: Schema.Literal("checkout", "add-funds"), amount_cents: Schema.Int,
  status: Schema.Literal("pending", "completed", "failed"), created_at: Schema.String,
});
const method = Schema.Struct({ id: Schema.String, label: Schema.String, last_four: Schema.String });
const failure = Schema.Struct({ message: Schema.String, errors: Schema.optional(Schema.Record({ key: Schema.String, value: Schema.Array(Schema.String) })) });


class ApiFailure extends Error {
  constructor(message: string) { super(message); }
}

function request<T, Input>(tenant: string, resource: string, schema: Schema.Schema<T, Input, never>, init?: RequestInit) {
  const parse = Schema.decodeUnknown(Schema.Struct({ data: schema }));
  const result = Effect.gen(function* () {
    const response = yield* Effect.tryPromise({
      try: () => fetch(`/api/workspaces/${encodeURIComponent(tenant)}/${resource}`, { ...init, cache: "no-store" }),
      catch: () => new ApiFailure("The workspace could not be reached."),
    });
    const raw: unknown = yield* Effect.tryPromise({
      try: () => response.json(), catch: () => new ApiFailure("The workspace returned an invalid response."),
    });
    if (!response.ok) {
      const parsed = Schema.decodeUnknownEither(failure)(raw);
      const message = Either.isRight(parsed)
        ? Object.values(parsed.right.errors ?? {}).flat().join(" ") || parsed.right.message
        : "The request could not be completed.";
      return yield* Effect.fail(new ApiFailure(message));
    }
    return yield* parse(raw).pipe(Effect.mapError(() => new ApiFailure("The workspace returned an invalid response.")));
  });

  return Effect.runPromise(Effect.either(result)).then((value): Envelope<T>["data"] => {
    if (Either.isLeft(value)) throw value.left;
    return value.right.data;
  });
}

export const customerApi = {
  overview: (tenant: string, signal?: AbortSignal) => request(tenant, "overview", overview, { signal }),
  transactions: (tenant: string, signal?: AbortSignal) => request(tenant, "transactions", Schema.Array(transaction), { signal }),
  methods: (tenant: string, kind: "cards" | "banks", signal?: AbortSignal) => request(tenant, kind, Schema.Array(method), { signal }),
  submit: (tenant: string, kind: "checkout" | "add-funds", input: { label: string; amount_cents: number }, key: string) =>
    request(tenant, kind, transaction, { method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": key }, body: JSON.stringify(input) }),
};
