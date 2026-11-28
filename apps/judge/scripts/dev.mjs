// Starts the judge service for local development on 127.0.0.1:4100.
// JUDGE_ENV defaults to development here, which allows the default secret.
import { spawn } from "node:child_process";
import { judgeDir, python } from "./python.mjs";

const child = spawn(python, ["-m", "judge"], {
  cwd: judgeDir,
  stdio: "inherit",
  env: { ...process.env, JUDGE_ENV: process.env.JUDGE_ENV ?? "development" },
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("exit", (code) => process.exit(code ?? 1));
