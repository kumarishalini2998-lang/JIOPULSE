import { test, expect } from "@playwright/test";

const password = "E2ePassword!2026";
const freshEmail = () => `browser-${Date.now()}-${Math.random().toString(36).slice(2, 9)}@example.com`;

async function register(page, email = freshEmail()) {
  await page.goto("/register");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/overview$/);
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  return email;
}

test("anonymous guard, register, sign out, invalid and valid login", async ({ page }) => {
  await page.goto("/history");
  await expect(page).toHaveURL(/\/login\?returnTo=/);
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();

  const email = await register(page);
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("wrongpassword");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Incorrect email or password");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page).toHaveURL(/\/overview$/);
});

test("report form enforces mapped area and submits for moderation", async ({ page }) => {
  await register(page);
  await page.goto("/community");
  await page.getByRole("button", { name: "Report an issue" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Report a network issue" });
  await dialog.getByRole("button", { name: "Submit report" }).click();
  await expect(dialog).toContainText("Select a suggested area or attach coarse location");
  await dialog.getByLabel("Area *").fill("Powai, Mumbai");
  await dialog.getByLabel("Description (optional)").fill("Automated browser flow: intermittent service.");
  const response = page.waitForResponse((r) => r.url().includes("/api/v1/community/reports") && r.request().method() === "POST");
  await dialog.getByRole("button", { name: "Submit report" }).click();
  expect([200, 201]).toContain((await response).status());
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/Report submitted for moderation/)).toBeVisible();
});

test("empty diagnosis and history link to real test; cancelled test saves nothing", async ({ page }) => {
  await register(page);
  await page.goto("/diagnosis");
  await expect(page.getByText("No measurement to diagnose yet")).toBeVisible();
  await page.getByRole("link", { name: "Run a network test" }).click();
  await expect(page).toHaveURL(/\/speed-test$/);
  await page.getByRole("button", { name: "Start test" }).click();
  await expect(page.getByRole("button", { name: "Cancel test" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel test" }).click();
  await expect(page.getByText("Test cancelled")).toBeVisible();
  await page.goto("/history");
  await expect(page.getByText("No measurements stored yet")).toBeVisible();
});
