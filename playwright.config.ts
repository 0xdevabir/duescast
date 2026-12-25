import { defineConfig } from "@playwright/test";

/** Runs the production build on its own database, so local data is never touched. */
export default defineConfig({
  testDir: "e2e",
  workers: 1,
  timeout: 90_000,
  reporter: "list",
  use: { baseURL: "http://localhost:3103", locale: "en-US", actionTimeout: 15_000, navigationTimeout: 20_000, screenshot: "only-on-failure" },
  webServer: { command: "pnpm start", url: "http://localhost:3103/check", reuseExistingServer: false, env: { DATABASE_PATH: "./data/e2e.db" } },
});
