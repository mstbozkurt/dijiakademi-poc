import "dotenv/config";
import { defineConfig } from "@playwright/test";

// Aynı test takımı yerelde ve Hostinger adresine karşı koşar:
//   POC_BASE_URL=https://....hostingersite.com INTERNAL_SECRET=... npx playwright test
export const BASE_URL = process.env.POC_BASE_URL ?? "http://127.0.0.1:3210";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["json", { outputFile: "test-results/e2e.json" }]],
  use: { baseURL: BASE_URL, extraHTTPHeaders: { Origin: BASE_URL } },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
