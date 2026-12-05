import { defineConfig } from "@playwright/test";

// Browser smoke tests: `npm run test:e2e` builds nothing; it starts the built shop (`npm run build` first).
// Without database settings the shop runs on its bundled catalogue copy, which is what CI tests.
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: process.env.E2E_URL || "http://localhost:3200",
    launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
  },
  webServer: process.env.E2E_URL ? undefined : { command: "npx next start -p 3200", url: "http://localhost:3200", reuseExistingServer: !process.env.CI, timeout: 60_000 },
});
