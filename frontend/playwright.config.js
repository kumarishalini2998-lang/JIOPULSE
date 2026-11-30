import { defineConfig, devices } from "@playwright/test";

// DEPLOYED_BASE_URL selects a real HTTPS staging app; no local server is launched.
// E2E_SERVER=preview tests the compiled Vite output (run npm run build first).
const deployed = process.env.DEPLOYED_BASE_URL;
const preview = process.env.E2E_SERVER === "preview";
if (deployed && !/^https:\/\/[^/?#]+\/?$/.test(deployed)) {
  throw new Error("DEPLOYED_BASE_URL must be an HTTPS origin");
}
if (process.env.E2E_SERVER && !preview) {
  throw new Error("E2E_SERVER must be 'preview' when set");
}
const localURL = preview ? "http://127.0.0.1:4173" : "http://127.0.0.1:5173";

export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: process.env.CI ? 1 : 2,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: deployed || localURL, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-chromium", use: { ...devices["iPhone 13"], browserName: "chromium" } },
  ],
  ...(deployed ? {} : { webServer: {
    command: preview
      ? "npm run preview -- --host 127.0.0.1 --port 4173 --strictPort"
      : "npm run dev -- --host 127.0.0.1 --strictPort",
    url: `${localURL}/login`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  } }),
});
