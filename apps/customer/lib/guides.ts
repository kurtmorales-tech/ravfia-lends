export const guides = [
  {
    slug: "start", group: "Start here", title: "Get started", summary: "Open a workspace and see what you can try.",
    sections: [
      { id: "review", title: "Open a demo workspace", text: "Choose a fictional business on the sign-in screen. Fieldwork Studio can create demo requests. Northline Supply is also available as a view-only workspace from the same account." },
      { id: "access", title: "Know who can see what", text: "Each workspace has its own requests and payment methods. The customer server checks your session before sending the page. The API checks your membership again before returning workspace data." },
      { id: "walkthrough", title: "Walk through a request", text: "Try the steps below to see how a test checkout moves from a description and amount to an entry in Activity." },
    ],
  },
  {
    slug: "checkout", group: "Customer flows", title: "Create a checkout request", summary: "Record a test order and follow its status in Activity.",
    sections: [
      { id: "create", title: "Enter the order details", text: "Open Checkout, give the order a short description and enter a US dollar amount. Use fictional details, such as a $185 equipment order." },
      { id: "track", title: "Check the outcome", text: "A new request appears as Pending. The local demo records it without collecting a payment. Activity also includes sample completed and failed entries so you can see how outcomes are labeled." },
    ],
    code: 'POST /api/v1/tenants/fieldwork/checkout\nContent-Type: application/json\nIdempotency-Key: demo-checkout-request-01\n\n{ "label": "Studio equipment", "amount_cents": 18500 }',
  },
  {
    slug: "funding", group: "Customer flows", title: "Try an add-funds request", summary: "See what a pending top-up looks like before funds arrive.",
    sections: [
      { id: "submit", title: "Request a test top-up", text: "Open Add funds, enter a sample amount and submit. The demo records a pending request and keeps your available balance at the fixture amount." },
      { id: "methods", title: "View saved cards and linked banks", text: "The Cards and Banks screens show fictional methods with only the last four digits. Adding a real card or connecting a real bank is unavailable." },
    ],
    code: 'POST /api/v1/tenants/fieldwork/add-funds\nContent-Type: application/json\nIdempotency-Key: demo-funding-request-01\n\n{ "label": "Test top-up", "amount_cents": 50000 }',
  },
  {
    slug: "availability", group: "Start here", title: "Availability, terms and fees", summary: "Check what you can use today and where to confirm fees.",
    sections: [
      { id: "today", title: "What is available today", text: "The local demo supports checkout and add-funds requests, activity history, and fictional saved cards and banks. Live payment collection, adding funds, and linking real methods are unavailable." },
      { id: "review", title: "How requests are handled", text: "A demo request is recorded with its amount, date, and status in the business workspace. Pending means the request was recorded. The demo leaves new entries pending." },
      { id: "terms", title: "Where to verify fees and terms", text: "This review has no verified live pricing or payment terms. Before agreeing to a live service, look for its written terms and the full amount and itemized fees on that service’s review screen." },
    ],
  },
  {
    slug: "api", group: "Technical reference", title: "API and Solana integration", summary: "See the request format and the backend-only SDP connection.",
    sections: [
      { id: "api", title: "Call the application API", text: "The customer browser calls its own application endpoints. The server checks session and tenant membership, then the separate API independently checks the role and tenant. Amounts use integer cents. Successful JSON responses wrap data in a data property and validation errors use a message and field errors." },
      { id: "sdp", title: "Verify the sandbox project", text: "The backend uses a project-scoped key to read the configured project and provider availability from the Solana Developer Platform sandbox. Manage the project, wallet access and key grants in the SDP dashboard. A successful read does not authorize a payment or link a bank." },
      { id: "retry", title: "Retry the same request safely", text: "Reuse the idempotency key only with the same amount and description. A retry returns the original test request. A reused key with changed details returns a conflict." },
    ],
    code: 'GET /api/v1/tenants/fieldwork/transactions\nAccept: application/json\nAuthorization: Bearer <application-session>',
  },
] as const;

export const guideGroups = ["Start here", "Customer flows", "Technical reference"] as const;
