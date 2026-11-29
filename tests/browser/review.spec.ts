import { test, expect, type Page } from "@playwright/test";

async function signIn(page: Page) {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: /Fieldwork Studio/ }).click();
  await expect(page.getByRole("heading", { name: "Fieldwork Studio" })).toBeVisible();
}

test("frontend protects the page and data, and session sign-out revokes access", async ({ page }) => {
  await page.goto("/workspace/fieldwork/cards");
  await expect(page).toHaveURL(/\/sign-in$/);
  expect((await page.request.get("/api/workspaces/fieldwork/cards")).status()).toBe(401);
  await signIn(page);
  const cookie = (await page.context().cookies()).find((item) => item.name === "ravfia_customer");
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Strict" });
  expect(await page.evaluate(() => document.cookie)).not.toContain("ravfia_customer");
  const denied = await page.goto("/workspace/harbor");
  expect(denied?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page unavailable." })).toBeVisible();
  expect((await page.request.get("/api/workspaces/harbor/transactions")).status()).toBe(403);
  await page.goto("/workspace/fieldwork");
  await page.getByLabel("Business workspace").selectOption("northline");
  await expect(page.getByRole("heading", { name: "Northline Supply" })).toBeVisible();
  await expect(page.getByText("Northline sample order")).toBeVisible();
  await expect(page.getByText("Studio equipment")).toHaveCount(0);
  await page.getByRole("navigation", { name: "Workspace navigation" }).getByRole("link", { name: "Checkout" }).click();
  await expect(page.getByText("Your role can view activity only.")).toBeVisible();
  const request = { data: { label: "Forbidden", amount_cents: 120 }, headers: { Origin: "http://127.0.0.1:3000", "Idempotency-Key": "browser-role-test" } };
  expect((await page.request.post("/api/workspaces/northline/checkout", request)).status()).toBe(403);
  expect((await page.request.post("/api/workspaces/fieldwork/checkout", { ...request, headers: { ...request.headers, Origin: "https://other.invalid" } })).status()).toBe(403);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  expect((await page.request.get("/api/workspaces/fieldwork/transactions")).status()).toBe(401);
});

test("checkout and top-up appear in activity while live methods remain unavailable", async ({ page }) => {
  await signIn(page);
  const nav = page.getByRole("navigation", { name: "Workspace navigation" });
  for (const [route, label, value] of [["Checkout", "Workshop equipment", "45.25"], ["Add funds", "Operating top-up", "80.00"]]) {
    await nav.getByRole("link", { name: route, exact: true }).click();
    await page.getByLabel("Description").fill(label);
    await page.getByLabel("Amount (USD)").fill(value);
    await page.getByRole("button", { name: "Record test request" }).click();
    await expect(page.getByRole("heading", { name: "Test request recorded." })).toBeVisible();
    await page.getByRole("link", { name: "View activity" }).click();
    await expect(page.getByRole("row").filter({ hasText: label })).toContainText(/pending/i);
  }
  await page.getByRole("button", { name: "Amount" }).click();
  await expect(page.getByRole("columnheader", { name: "Amount" })).toHaveAttribute("aria-sort", "descending");
  await nav.getByRole("link", { name: "Saved cards" }).click();
  await expect(page.getByText("Saving cards is unavailable")).toBeVisible();
  await expect(page.getByText("Ending in 4821")).toBeVisible();
  await nav.getByRole("link", { name: "Linked banks" }).click();
  await expect(page.getByText("Bank linking is unavailable")).toBeVisible();
  await expect(page.getByText("Ending in 7034")).toBeVisible();
  await nav.getByRole("link", { name: "Overview" }).click();
  await expect(page.getByText("$2,486.00")).toBeVisible();
});

test("keyboard search, docs navigation, walkthrough and clipboard work", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.keyboard.press("Control+k");
  const input = page.getByRole("combobox", { name: "Find a guide" });
  await expect(input).toBeFocused();
  await input.fill("checkout");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Create a checkout request", exact: true })).toBeVisible();
  const copy = page.getByRole("button", { name: "Copy code" });
  await copy.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("POST /api/v1/tenants/fieldwork/checkout");
  const nav = page.getByRole("navigation", { name: "Documentation navigation" });
  await nav.getByText("Customer flows", { exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(nav.getByRole("link", { name: "Try an add-funds request" })).toBeHidden();
  await nav.getByRole("link", { name: "Get started" }).click();
  await page.getByRole("button", { name: "Next step" }).click();
  await page.getByRole("button", { name: "Next step" }).click();
  await expect(page.getByText("Pending request", { exact: true })).toBeVisible();
  await page.keyboard.press("Control+k");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Search guides" })).toBeFocused();
});

for (const device of [{ name: "desktop", width: 1440, height: 1020 }, { name: "mobile", width: 390, height: 844 }]) {
  test(`capture ${device.name} landing, docs, and dashboard with reduced motion`, async ({ page }) => {
    await page.setViewportSize({ width: device.width, height: device.height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    async function capture(label: string) {
      await page.evaluate(() => document.fonts.ready);
      const dimensions = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, viewport: window.innerWidth, motion: matchMedia("(prefers-reduced-motion: reduce)").matches }));
      expect(dimensions.width).toBeLessThanOrEqual(dimensions.viewport);
      expect(dimensions.motion).toBe(true);
      await page.screenshot({ path: `screenshots/${label}-${device.name}.png`, fullPage: true, animations: "disabled" });
    }
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Money tools for the work you do." })).toBeVisible();
    if (device.name === "mobile") {
      await page.locator("summary[aria-label='Open main navigation']").click();
      await expect(page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("link", { name: "About Ravfia" })).toBeVisible();
      await page.locator("summary[aria-label='Open main navigation']").click();
    }
    await capture("landing");
    await page.goto("/docs/start");
    await expect(page.getByRole("heading", { name: "Get started", exact: true })).toBeVisible();
    await capture("docs");
    await signIn(page);
    await expect(page.getByText("$2,486.00")).toBeVisible();
    await expect(page.getByRole("table")).toBeVisible();
    await capture("dashboard");
  });
}
