import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";

const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 3300);
const API_PORT = Number(process.env.E2E_API_PORT ?? 4300);
const JUDGE_PORT = Number(process.env.E2E_JUDGE_PORT ?? API_PORT + 10);

// The judge grades real submissions in solve.spec. Locally it runs in its unisolated dev mode
// (Docker may be unavailable); CI sets E2E_JUDGE_SANDBOX=docker to exercise the real sandbox.
const JUDGE_SANDBOX = process.env.E2E_JUDGE_SANDBOX ?? "local-unsafe";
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

/** The suite's API, for specs that read what the seeded content holds. */
export const E2E_API_URL = apiURL;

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
      command: "node scripts/dev.mjs",
      cwd: "../judge",
      url: `http://127.0.0.1:${JUDGE_PORT}/health`,
      timeout: 60_000,
      reuseExistingServer: false,
      env: {
        JUDGE_ENV: "development",
        JUDGE_HOST: "127.0.0.1",
        JUDGE_PORT: String(JUDGE_PORT),
        JUDGE_SANDBOX,
        ...(JUDGE_SANDBOX === "local-unsafe" ? { JUDGE_ALLOW_UNSAFE_LOCAL: "1" } : {}),
      },
    },
    {
      // The e2e contest runs around the moment the suite starts (see scripts/e2e-contest.ts).
      command:
        "pnpm db:migrate && pnpm db:seed && pnpm exec tsx scripts/e2e-contest.ts && pnpm exec tsx src/index.ts",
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
        BETTER_AUTH_URL: baseURL,
        TRUSTED_IP_HEADER: E2E_CLIENT_IP_HEADER,
        JUDGE_URL: `http://127.0.0.1:${JUDGE_PORT}`,
        // Empty means unset: keeps Google off whatever a local .env says.
        GOOGLE_CLIENT_ID: "",
        GOOGLE_CLIENT_SECRET: "",
      },
    },
    // The site as it is published: its pages built from the API above (servers start one after the
    // other), then served with the API behind them by Cloudflare's own runtime.
    {
      command: [
        "pnpm build",
        `pnpm --filter @tensordojo/edge exec wrangler dev --port ${WEB_PORT} --var API_ORIGIN:${apiURL} --var ORIGIN_SECRET:not-checked-here`,
      ].join(" && "),
      url: baseURL,
      timeout: 300_000,
      reuseExistingServer: false,
      env: { NEXT_PUBLIC_API_URL: "", API_URL: apiURL, SITE_URL: baseURL },
    },
  ],
});
