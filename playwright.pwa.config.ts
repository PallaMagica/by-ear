import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/pwa",
  outputDir: "test-results-pwa",
  timeout: 60000,
  workers: 1,
  fullyParallel: false,
  use: { baseURL: "http://127.0.0.1:4174/by-ear/", trace: "retain-on-failure" },
  webServer: {
    command: "npm run build && npm run preview -- --port 4174 --strictPort",
    url: "http://127.0.0.1:4174/by-ear/",
    reuseExistingServer: false,
    env: { GITHUB_PAGES: "true" },
    timeout: 120000,
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
});
