import { defineConfig } from "@playwright/test";

// Runs against the local dev server + local Supabase (`npx supabase start`).
// Scripture quotes are checked offline, without calling YouVersion (never honoured in production).
process.env.YOUVERSION_FAKE ??= "1";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  use: {
    baseURL: "http://localhost:3000",
    channel: process.env.CI ? undefined : "chrome",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
