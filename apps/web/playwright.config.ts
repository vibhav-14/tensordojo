import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";

const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 3300);
const API_PORT = Number(process.env.E2E_API_PORT ?? 4300);
const baseURL = `http://localhost:${WEB_PORT}`;
const apiURL = `http://localhost:${API_PORT}`;

// The header asks the API who is signed in on every page, so every spec runs against a real
// API backed by a throwaway file-based PGlite database (migrate and seed run as separate
// processes, so in-memory would not do). The directory is unique to this run: workers inherit
// the variable, so only the main process creates it, and the global teardown deletes it.
process.env.E2E_DB_DIR ??= mkdtempSync(join(tmpdir(), "tensordojo-e2e-"));

// auth.spec sends a fresh client address per test in this header, so better-auth's sign-in
// limiter (3 per 10 s per client) does not trip across tests, retries or repeats.
export const E2E_CLIENT_IP_HEADER = "x-e2e-client-ip";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  globalTeardown: "./e2e/teardown.ts",
  webServer: [
    {
      command: "pnpm db:migrate && pnpm db:seed && pnpm exec tsx src/index.ts",
      cwd: "../api",
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      timeout: 120_000,
      reuseExistingServer: false,
      env: {
        NODE_ENV: "development",
        HOST: "127.0.0.1",
        PORT: String(API_PORT),
        DATABASE_URL: `pglite://${process.env.E2E_DB_DIR}`,
        WEB_ORIGIN: baseURL,
        BETTER_AUTH_URL: apiURL,
        TRUSTED_IP_HEADER: E2E_CLIENT_IP_HEADER,
        // Empty means unset: keeps Google off whatever a local .env says.
        GOOGLE_CLIENT_ID: "",
        GOOGLE_CLIENT_SECRET: "",
      },
    },
    // Production build, so the tests see what users get (no dev overlay, real font loading).
    {
      command: `pnpm exec next build && pnpm exec next start --port ${WEB_PORT}`,
      url: baseURL,
      timeout: 240_000,
      reuseExistingServer: false,
      env: { NEXT_PUBLIC_API_URL: apiURL, API_URL: apiURL },
    },
  ],
});
