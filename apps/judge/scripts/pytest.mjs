// Runs `python -m pytest`, preferring the package's local .venv so the same
// script works on Windows, Linux and CI (where pytest is installed globally).
import { spawnSync } from "node:child_process";
import { judgeDir, python } from "./python.mjs";

const result = spawnSync(python, ["-m", "pytest", ...process.argv.slice(2)], {
  cwd: judgeDir,
  stdio: "inherit",
});

if (result.error) {
  console.error(`judge: could not run ${python}: ${result.error.message}`);
  process.exit(1);
}
process.exit(result.status ?? 1);
