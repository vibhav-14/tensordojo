import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const baseURL = `http://localhost:${PORT}`;

// The catalogue specs read real data: the API on its own port over a fresh file-backed PGlite
// database, migrated and seeded from content/, and a web server whose API URLs point at it.
const CATALOGUE_PORT = 3400;
const catalogueURL = `http://localhost:${CATALOGUE_PORT}`;
const API_PORT = 4400;
const API_HOST = "127.0.0.1";
const apiDir = fileURLToPath(new URL("../api/", import.meta.url));
const e2eDatabaseDir = path.join(tmpdir(), "tensordojo-e2e-pglite");
const CATALOGUE_SPECS = /problems\.spec\.ts$/;

// One production build serves both web ports, so it bakes in the catalogue API's public URL.
const webEnv = {
  NEXT_PUBLIC_API_URL: `http://localhost:${API_PORT}`,
  API_URL: `http://${API_HOST}:${API_PORT}`,
};

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "chromium", testIgnore: CATALOGUE_SPECS, use: { ...devices["Desktop Chrome"] } },
    {
      name: "catalogue",
      testMatch: CATALOGUE_SPECS,
      use: { ...devices["Desktop Chrome"], baseURL: catalogueURL },
    },
  ],
  // Playwright starts these in order and waits for each, so the API is up before the web
  // servers render against it and the build has finished before the second `next start`.
  webServer: [
    {
      command:
        `node -e "require('fs').rmSync(process.env.E2E_DATABASE_DIR, { recursive: true, force: true })"` +
        " && pnpm exec tsx src/db/migrate-cli.ts && pnpm exec tsx src/content/seed-cli.ts" +
        " && pnpm exec tsx src/index.ts",
      cwd: apiDir,
      url: `http://${API_HOST}:${API_PORT}/api/health`,
      env: {
        E2E_DATABASE_DIR: e2eDatabaseDir,
        DATABASE_URL: `pglite://${e2eDatabaseDir}`,
        NODE_ENV: "development",
        HOST: API_HOST,
        PORT: String(API_PORT),
        WEB_ORIGIN: catalogueURL,
      },
      timeout: 120_000,
      reuseExistingServer: false,
    },
    // Production build, so the tests see what users get (no dev overlay, real font loading).
    {
      command: `pnpm exec next build && pnpm exec next start --port ${PORT}`,
      url: baseURL,
      env: webEnv,
      timeout: 240_000,
      reuseExistingServer: false,
    },
    {
      command: `pnpm exec next start --port ${CATALOGUE_PORT}`,
      url: catalogueURL,
      env: webEnv,
      timeout: 60_000,
      reuseExistingServer: false,
    },
  ],
});
