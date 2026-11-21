// Resolves the judge's Python: apps/judge/.venv when it exists, else `python` on PATH.
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const judgeDir = join(dirname(fileURLToPath(import.meta.url)), "..");

const venvPython =
  process.platform === "win32"
    ? join(judgeDir, ".venv", "Scripts", "python.exe")
    : join(judgeDir, ".venv", "bin", "python");

export const python = existsSync(venvPython) ? venvPython : "python";
