import { defineConfig } from "@playwright/test";

const customer = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:4100";
export default defineConfig({
  testDir: "./tests/browser",
  workers: 1,
  timeout: 40_000,
  use: {
    baseURL: customer,
    launchOptions: { executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium" },
    trace: "retain-on-failure",
  },
  webServer: process.env.RAVFIA_BROWSER_EXTERNAL === "1" ? undefined : [
    { command: "npm run dev:api", url: api + "/health", env: { RAVFIA_DEMO_MODE: "1", SDP_API_KEY: "", SDP_PROJECT_ID: "" }, timeout: 30_000 },
    { command: "npm run start -w @ravfia/customer", url: customer, env: { INTERNAL_API_ORIGIN: api, CUSTOMER_ORIGIN: customer }, timeout: 30_000 },
  ],
});
