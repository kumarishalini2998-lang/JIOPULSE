import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Scope to WCAG A/AA automatic checks. Manual keyboard and screen-reader review
// remains necessary; axe cannot establish full WCAG compliance on its own.
async function audit(page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
}

test("@a11y login and registration forms", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await audit(page);
  await page.goto("/register");
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await audit(page);
});

test("@a11y report dialog keyboard navigation and semantics", async ({ page }) => {
  await page.goto("/register");
  await page.getByLabel("Email").fill(`axe-${Date.now()}@example.com`);
  await page.getByLabel("Password", { exact: true }).fill("E2ePassword!2026");
  await page.getByLabel("Confirm password").fill("E2ePassword!2026");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/overview$/);
  await page.goto("/community");
  await page.getByRole("button", { name: "Report an issue" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Report a network issue" });
  await expect(dialog).toBeVisible();
  await audit(page);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});
