// Runs `python -m pytest`, preferring the package's local .venv so the same
// script works on Windows, Linux and CI (where pytest is installed globally).
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const judgeDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const venvPython =
  process.platform === "win32"
    ? join(judgeDir, ".venv", "Scripts", "python.exe")
    : join(judgeDir, ".venv", "bin", "python");
const python = existsSync(venvPython) ? venvPython : "python";

const result = spawnSync(python, ["-m", "pytest", ...process.argv.slice(2)], {
  cwd: judgeDir,
  stdio: "inherit",
});

if (result.error) {
  console.error(`judge: could not run ${python}: ${result.error.message}`);
  process.exit(1);
}
process.exit(result.status ?? 1);
