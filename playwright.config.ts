import { defineConfig, devices } from "@playwright/test";

/** Needs a built app and a database: run `npm run build` and `npm run db:reset` first. */
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1, // Every test shares one demo database.
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:3000",
    // Lets a machine with its own Chromium skip the Playwright download.
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: process.env.BASE_URL
    ? undefined
    : { command: "npm start", url: "http://localhost:3000", reuseExistingServer: true },
});
