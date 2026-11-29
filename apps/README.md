<div align="center">
  <img src="https://www.rust-lang.org/logos/rust-logo-64x64.png" width="42" height="42" alt="Rust logo for the Ravfia Lends repository">
  <h1>Ravfia customer workspace</h1>
  <p>A local review of business payments, public guides, and tenant-scoped requests.</p>
  <a href="./customer/package.json"><img alt="Stack Next.js and React" src="https://img.shields.io/badge/stack-Next.js%20%2B%20React-black"></a>
  <a href="../compose.yaml"><img alt="Status local review" src="https://img.shields.io/badge/status-local%20review-9a661c"></a>
  <a href="../LICENSE"><img alt="License MIT" src="https://img.shields.io/badge/license-MIT-green"></a>
</div>

## Run both services

Use Node.js 24 or newer. From the repository root:

```sh
npm ci
```

Run each command in its own terminal.

```sh
RAVFIA_DEMO_MODE=1 npm run dev:api
npm run dev:customer
```

| Surface | Local URL | Source |
| --- | --- | --- |
| Landing and sign-in | http://127.0.0.1:3000 | `apps/customer` |
| Guides | http://127.0.0.1:3000/docs | `apps/customer/app/docs` |
| API and operations review | http://127.0.0.1:4100/operations | `apps/api` |

The review containers publish both ports on loopback.

```sh
docker compose --project-name ravfia-lends-local-review up --build
```

Choose **Fieldwork Studio** to create test requests or switch to Northline Supply as a viewer. The Northline and Harbor sign-ins serve as separate tenant fixtures. The operations workspace has its own demo sign-in and only lists assigned workspaces. Restart the API to reset its in-memory sessions and requests.

## What the demo supports

- **Checkout and add funds** create pending test requests with an idempotency key. The sample balance stays fixed.
- **Saved cards and linked banks** display fictional labels and last-four digits. Saving or linking a real method is unavailable.
- **Activity** shows pending, completed, and failed states. Columns can be sorted with the keyboard.
- **Guides** support search with Ctrl+K or Command+K, collapsible navigation, copyable HTTP examples, and a three-step walkthrough.

<details><summary><b>Authorization and HTTP contract</b></summary>

The customer container runs Next.js server-side authorization for every workspace page and application endpoint. It uses a short-lived HttpOnly session cookie, checks the requested workspace against the API session, and applies a same-origin check to writes. The browser calls the customer container's application routes and receives the minimum fields for the screen.

The separate API resolves each opaque session, checks current membership and role on every protected request, then reads or changes data scoped to that tenant. The checkout and top-up endpoints require a write role and an idempotency key. The operations view has its own role and session cookie.

Responses use `{ "data": ... }` on success, `{ "message": ... }` for errors, and Laravel-style `422` field errors. The [shared contracts](../packages/contracts/index.ts) and [API guide](./customer/lib/guides.ts) define the fields and representative requests.

</details>

<details><summary><b>Solana Developer Platform sandbox connection</b></summary>

Set `SDP_API_KEY` and `SDP_PROJECT_ID` only in the API environment or in the ignored `apps/api/.env` for a bare process. Manage the project and its grants in the SDP dashboard. The API contacts the documented Devnet SDP host, verifies the configured project ID, and reads provider availability. The operations view shows the result. Permission to read the project does not establish a payment rail or permission to move funds. The local review runs payment simulations and leaves live methods unavailable.

[SDP project API](https://platform.solana.com/docs/reference/api/projects) · [SDP authentication](https://platform.solana.com/docs/developing-with-sdp/authentication)

</details>

## Verify

```sh
npm test
npm run build
npm run test:browser
```

The browser suite starts both services on loopback and expects Chromium at `/usr/bin/chromium`. Set `CHROMIUM_PATH` to use a different installation. It writes desktop and mobile captures to `screenshots/`. Stop other processes on ports 3000 and 4100 before running the suite, or use `RAVFIA_BROWSER_EXTERNAL=1 npm run test:browser` to test the running Compose services.
