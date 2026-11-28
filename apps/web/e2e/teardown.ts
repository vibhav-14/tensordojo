import { rmSync } from "node:fs";

// Deletes this run's database directory (see playwright.config.ts). Playwright stops the API
// only after global teardown, so on Windows its open files may still block the delete for a
// moment; retry, and leave the directory to the OS temp cleanup rather than fail the run.
export default function teardown(): void {
  const dir = process.env.E2E_DB_DIR;
  if (!dir) return;
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  } catch (error) {
    console.warn(`could not delete the e2e database at ${dir}`, error);
  }
}
