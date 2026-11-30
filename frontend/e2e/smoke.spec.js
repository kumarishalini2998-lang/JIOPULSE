import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// No backend credentials required: run against Vite dev, E2E_SERVER=preview after
// npm run build, or DEPLOYED_BASE_URL=https://staging.example.com.
// Assertions check client rendering as well as HTTP 200 (SPA fallback alone is insufficient).
test("@smoke public login and registration routes render after direct navigation", async ({ page }) => {
  for (const [path, title, label] of [
    ["/login", "Welcome back", "Log in"],
    ["/register", "Create your account", "Create account"],
  ]) {
    const response = await page.goto(path);
    expect(response?.status(), `${path} must be served by the host`).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page.getByRole("button", { name: label, exact: true })).toBeEnabled();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
  }
});

test("@smoke auth links navigate client-side and survive reload", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Create one" }).click();
  await expect(page).toHaveURL(/\/register(?:\?[^#]*)?$/);
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await page.getByRole("link", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/login(?:\?[^#]*)?$/);
});

test("@smoke @a11y mobile auth form fits viewport and exposes validation", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Mobile viewport coverage belongs to the mobile project");
  await page.goto("/register");
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  const widths = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
  expect(widths.content, "registration must not cause horizontal document scrolling").toBeLessThanOrEqual(widths.viewport + 1);
  const submit = page.getByRole("button", { name: "Create account" });
  await expect(submit).toBeInViewport();
  await submit.click();
  expect(await page.getByLabel("Email").evaluate((input) => input.validity.valueMissing)).toBe(true);
  await page.getByLabel("Email").fill("mobile@example.com");
  await page.getByLabel("Password", { exact: true }).fill("E2ePassword!2026");
  await page.getByLabel("Confirm password").fill("different-password");
  await submit.click();
  await expect(page.getByRole("alert")).toContainText("Passwords do not match");
  // No account is created: this flow works without a backend.
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
});
