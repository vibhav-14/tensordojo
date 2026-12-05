// Test helper: runs content/tools/validate.py, so loader tests can check that the Python
// validator and the API loader reject the same broken content for the same reason.
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
export const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url));
const VALIDATE_PY = path.join(REPO_ROOT, "content", "tools", "validate.py");
// The judge's virtualenv has NumPy, which validate.py needs; CI installs it globally instead.
const JUDGE_VENV_PYTHON = path.join(
  REPO_ROOT,
  "apps",
  "judge",
  ".venv",
  ...(process.platform === "win32" ? ["Scripts", "python.exe"] : ["bin", "python"]),
);
const PYTHON = existsSync(JUDGE_VENV_PYTHON) ? JUDGE_VENV_PYTHON : "python";

/** Runs validate.py on a content root and returns its exit code and output. */
export async function validatePy(contentRoot: string): Promise<{ code: number; stdout: string }> {
  try {
    const { stdout } = await run(PYTHON, [VALIDATE_PY, "--root", contentRoot]);
    return { code: 0, stdout };
  } catch (err) {
    const failed = err as { code?: unknown; stdout?: string };
    // A non-numeric code (ENOENT) means Python itself could not run: that is a test failure.
    if (typeof failed.code !== "number") throw err;
    return { code: failed.code, stdout: failed.stdout ?? "" };
  }
}
