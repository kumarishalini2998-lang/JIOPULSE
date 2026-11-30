import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

const password = "E2ePassword!2026";
async function register(page) {
  await page.goto("/register");
  await page.getByLabel("Email").fill(`phase3-${Date.now()}-${Math.random().toString(36).slice(2, 10)}@example.com`);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/overview$/);
}

// Real ping probes and authenticated API; transfer endpoints are simulated
// deterministically so CI does not exhaust FastAPI’s shared-IP 32 MB budget.
async function boundedTransfers(page) {
  // Fulfilled responses are buffered by Playwright. Delay the first read in
  // the browser and pace every chunk to exercise the actual streaming reader.
  await page.addInitScript(() => {
    const nativeFetch = window.fetch;
    window.fetch = async (...args) => {
      const response = await nativeFetch(...args);
      if (!String(args[0]).includes("/api/net/download?")) return response;
      const size = Number(new URL(String(args[0]), location.href).searchParams.get("bytes"));
      if (!response.ok) return response;
      const body = new ReadableStream({
        async start(controller) {
          for (let offset = 0; offset < size; offset += 200_000) {
            await new Promise((resolve) => setTimeout(resolve, 14));
            controller.enqueue(new Uint8Array(Math.min(200_000, size - offset)));
          }
          controller.close();
        },
      });
      return new Response(body, { status: 200, headers: { "content-type": "application/octet-stream", "content-encoding": "identity" } });
    };
  });
  // Fetch above synthesizes bytes; this fixture only avoids a real 4 MB fetch.
  await page.route(/\/api\/net\/download\?/, (route) => route.fulfill({ status: 200, body: "ok" }));
  await page.route(/\/api\/net\/upload\?/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 180));
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ received: route.request().postDataBuffer().length, status: "ok" }) });
  });
}

test("register → browser probes → save → history → server diagnosis → PDF", async ({ page }) => {
  test.setTimeout(90_000);
  await boundedTransfers(page);
  await register(page);
  await page.goto("/speed-test");
  const ping = page.waitForResponse((r) => r.url().includes("/api/net/ping") && r.ok());
  await page.getByRole("button", { name: "Start test" }).click();
  expect((await ping).status()).toBe(200);
  await expect(page.getByText("Test complete", { exact: true })).toBeVisible({ timeout: 30_000 });
  const save = page.waitForResponse((r) => r.url().includes("/api/v1/network-tests") && r.request().method() === "POST");
  await page.getByRole("button", { name: "Save result" }).click();
  const saved = await save;
  expect([200, 201]).toContain(saved.status());
  const measurement = await saved.json();
  expect(measurement.id).toBeTruthy();
  await expect(page.getByRole("button", { name: "Saved to history" })).toBeDisabled();
  await page.goto("/history");
  await expect(page.locator("table tbody tr")).toHaveCount(1);
  await page.goto("/diagnosis");
  await expect(page.getByText("Stored-test diagnosis")).toBeVisible();
  await expect(page.getByText(/severity · confidence/)).toBeVisible();
  await page.goto("/reports");
  const reportResponse = page.waitForResponse((r) => r.url().includes("/api/v1/reports/generate") && r.request().method() === "POST");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF", exact: true }).first().click();
  const response = await reportResponse;
  expect(response.status()).toBe(200);
  const snapshot = await response.json();
  expect(snapshot.network_test_id).toBe(measurement.id);
  expect(snapshot.diagnosis).toBeTruthy();
  const pdf = await download;
  expect(pdf.suggestedFilename()).toMatch(/\.pdf$/i);
  const bytes = await readFile(await pdf.path());
  expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
  expect(bytes.length).toBeGreaterThan(1000);
  await expect(page.getByRole("button", { name: `Download PDF for saved report ${snapshot.id}` })).toBeVisible();
});

test("failed probes cannot be saved", async ({ page }) => {
  await register(page);
  await page.route(/\/api\/net\/(ping|download|upload)(\?|$)/, (route) => route.fulfill({ status: 503, body: "offline" }));
  await page.goto("/speed-test");
  await page.getByRole("button", { name: "Start test" }).click();
  await expect(page.getByText("Test could not complete", { exact: true })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: "Save result" })).toHaveCount(0);
  await page.goto("/history");
  await expect(page.getByText("No measurements stored yet")).toBeVisible();
});

test("anonymous and cross-account report access denied", async ({ page, request }) => {
  expect((await request.post("/api/v1/reports/generate", { data: { network_test_id: "not-owned" } })).status()).toBe(401);
  await register(page);
  const token = await page.evaluate(() => localStorage.getItem("jiopulse_token"));
  expect(token).toBeTruthy();
  expect((await request.get("/api/v1/reports/not-owned", { headers: { Authorization: `Bearer ${token}` } })).status()).toBe(404);
  expect((await request.post("/api/v1/reports/generate", { headers: { Authorization: `Bearer ${token}` }, data: { network_test_id: "not-owned" } })).status()).toBe(404);
});

test("mobile guard and tab navigation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/history");
  await expect(page).toHaveURL(/\/login\?returnTo=/);
  await register(page);
  const tabs = page.locator("nav.fixed");
  await expect(tabs.getByRole("link", { name: "History" })).toBeVisible();
  await tabs.getByRole("link", { name: "History" }).click();
  await expect(page).toHaveURL(/\/history$/);
  await expect(page.getByText("No measurements stored yet")).toBeVisible();
  await tabs.getByRole("link", { name: "Test" }).click();
  await expect(page.getByRole("button", { name: "Start test" })).toBeVisible();
});
