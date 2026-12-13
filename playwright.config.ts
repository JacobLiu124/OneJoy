import { defineConfig } from "@playwright/test";

// Runs against the local dev server + local Supabase (`npx supabase start`).
// Scripture quotes are checked offline, without calling YouVersion (never honoured in production).
process.env.YOUVERSION_FAKE ??= "1";
// Turns on /e2e-throw, a page that crashes on purpose so the error page can be tested.
process.env.E2E_THROW ??= "1";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  use: {
    baseURL: "http://localhost:3000",
    channel: process.env.CI ? undefined : "chrome",
    trace: "retain-on-failure",
  },
  // Turning debates off would break every other test, so that one waits for the rest to finish.
  projects: [
    { name: "main", testIgnore: /debates-off/ },
    { name: "debates-off", testMatch: /debates-off/, dependencies: ["main"] },
  ],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
