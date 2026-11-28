import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";

const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 3300);
const API_PORT = Number(process.env.E2E_API_PORT ?? 4300);
const baseURL = `http://localhost:${WEB_PORT}`;
const apiURL = `http://localhost:${API_PORT}`;

// The header asks the API who is signed in on every page, so every spec runs against a real
// API backed by a throwaway file-based PGlite database (migrate and seed run as separate
// processes, so in-memory would not do). Workers inherit the variable, so only the main
// process creates the directory, and it clears out earlier runs' copies first.
const DB_DIR_PREFIX = "tensordojo-e2e-";
if (!process.env.E2E_DB_DIR) {
  for (const name of readdirSync(tmpdir()).filter((n) => n.startsWith(DB_DIR_PREFIX))) {
    rmSync(join(tmpdir(), name), { recursive: true, force: true });
  }
  process.env.E2E_DB_DIR = mkdtempSync(join(tmpdir(), DB_DIR_PREFIX));
}

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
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
