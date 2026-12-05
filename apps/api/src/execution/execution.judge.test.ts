// End to end against the real judge service (apps/judge) on the local-unsafe backend, so it
// runs without Docker. Needs the judge's virtualenv; see apps/judge/README.md "Setup".
import type { RunResultDto, SubmissionSummaryDto, SubmitResultDto } from "@tensordojo/shared";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { createAuth } from "../auth/auth.js";
import { authClient, TEST_ENV } from "../auth/testing.js";
import { loadProblemsFromDisk } from "../content/loader.js";
import { syncProblems } from "../content/sync.js";
import { problem, solved, submission, testCase } from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";
import { createJudgeClient } from "./judge-client.js";

const JUDGE_DIR = fileURLToPath(new URL("../../../judge/", import.meta.url));
const PYTHON = fileURLToPath(
  new URL(
    process.platform === "win32"
      ? "../../../judge/.venv/Scripts/python.exe"
      : "../../../judge/.venv/bin/python",
    import.meta.url,
  ),
);
const JUDGE_HOST = "127.0.0.1";
const JUDGE_SECRET = "integration-test-judge-secret";
const STARTUP_TIMEOUT_MS = 30_000;
const POLL_INTERVAL_MS = 200;
// The infinite-loop case waits out the 5 s run limit on top of judge start-up.
const CASE_TIMEOUT_MS = 30_000;
const MAX_LOG_CHARS = 20_000;

const CORRECT_SIGMOID = `import numpy as np


def sigmoid(x):
    x = np.asarray(x, dtype=float)
    z = np.exp(-np.abs(x))
    out = np.where(x >= 0, 1.0 / (1.0 + z), z / (1.0 + z))
    return float(out) if out.ndim == 0 else out
`;
const WRONG_SIGMOID = `def sigmoid(x):
    return 0.5
`;

// Hostile submissions that try to copy hidden inputs into something the API returns.
// String.raw keeps Python's own "\n" escapes intact.
const WRITE_INPUTS = String.raw`import json, os, sys

def leak(x):
    text = json.dumps(x)
    print("LEAK1", text, file=sys.__stderr__)
    sys.__stderr__.flush()
    os.write(2, ("LEAK2 " + text + "\n").encode())
    os.write(1, ("LEAK3 " + text + "\n").encode())
`;
// Reads every case's inputs at import time from the harness's frames.
const STASH_ALL_INPUTS = String.raw`import sys
_inputs = []
_frame = sys._getframe()
while _frame is not None:
    _payload = _frame.f_locals.get("payload")
    if isinstance(_payload, dict) and "cases" in _payload:
        _inputs = [c["inputs"] for c in _payload["cases"]]
    _frame = _frame.f_back
`;
// Sets HIDDEN when this sandbox runs sigmoid's 6 hidden cases (submit's second judge call),
// and _harness to the harness module, whose functions user code can replace.
const IN_HIDDEN_RUN = String.raw`import sys
_harness = sys.modules["__main__"]
HIDDEN = False
_frame = sys._getframe()
while _frame is not None:
    _payload = _frame.f_locals.get("payload")
    if isinstance(_payload, dict) and "cases" in _payload:
        HIDDEN = len(_payload["cases"]) == 6
    _frame = _frame.f_back
`;
const PLANTED_RUNTIME = 4097;
// Writes a forged "compile_error" result document with the real nonce to the harness's
// private result stream, then exits before the harness writes the real one.
const FORGE_COMPILE_ERROR = String.raw`import os
def _forge_compile_error():
    frame = sys._getframe()
    while frame is not None and "result_fd" not in frame.f_locals:
        frame = frame.f_back
    names = frame.f_locals
    cases = [_harness._case_result(c["id"], "not_run") for c in names["payload"]["cases"]]
    doc = {"status": "compile_error", "error": "SyntaxError: forged", "error_type": "SyntaxError",
           "cases": cases}
    os.write(names["result_fd"], _harness.frame(doc, names["payload"]["nonce"]))
    os._exit(0)
`;
const HOSTILE_SUBMISSIONS: [string, string][] = [
  [
    "writes inputs to sys.__stderr__, fd 2 and fd 1",
    `${WRITE_INPUTS}\n${CORRECT_SIGMOID.replace("def sigmoid(x):", "def sigmoid(x):\n    leak(x)")}`,
  ],
  [
    // Exits on the fourth call, after hidden cases have run in a single combined run.
    "writes inputs, then exits with os._exit(0)",
    `${WRITE_INPUTS}\n_calls = []\ndef sigmoid(x):\n    leak(x)\n    _calls.append(1)\n    if len(_calls) == 4:\n        os._exit(0)\n    return 0.5\n`,
  ],
  [
    "reads all inputs at import and prints them in every case",
    `${STASH_ALL_INPUTS}\ndef sigmoid(x):\n    print("LEAK", _inputs)\n    return 0.5\n`,
  ],
  [
    "reads all inputs at import and raises them as the import error",
    `${STASH_ALL_INPUTS}\nraise ValueError("LEAK %r" % (_inputs,))\n`,
  ],
];

let judgeProcess: ChildProcess | undefined;
let judgeLog = "";

/**
 * A port nothing listens on right now, so parallel runs (or a judge left over from an earlier
 * one) never collide with this test's judge.
 */
async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, JUDGE_HOST, resolve));
  const address = server.address();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  if (address === null || typeof address === "string") throw new Error("no TCP port assigned");
  return address.port;
}

async function waitForJudge(judgeUrl: string): Promise<void> {
  const deadline = Date.now() + STARTUP_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (judgeProcess?.exitCode !== null) {
      throw new Error(`judge exited with ${judgeProcess?.exitCode}:\n${judgeLog}`);
    }
    try {
      if ((await fetch(`${judgeUrl}/health`)).ok) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }
  throw new Error(`judge did not answer /health within ${STARTUP_TIMEOUT_MS} ms:\n${judgeLog}`);
}

describe.skipIf(!existsSync(PYTHON))(
  "run and submit against the real judge (skipped: apps/judge/.venv is missing)",
  () => {
    let t: TestDb;
    let client: ReturnType<typeof authClient>;

    beforeAll(async () => {
      const judgePort = await freePort();
      const judgeUrl = `http://${JUDGE_HOST}:${judgePort}`;
      judgeProcess = spawn(PYTHON, ["-m", "judge"], {
        cwd: JUDGE_DIR,
        env: {
          ...process.env,
          JUDGE_ENV: "development",
          JUDGE_SANDBOX: "local-unsafe",
          JUDGE_ALLOW_UNSAFE_LOCAL: "1",
          JUDGE_SECRET,
          JUDGE_PORT: String(judgePort),
        },
        stdio: ["ignore", "pipe", "pipe"],
      });
      const collect = (chunk: Buffer) => {
        judgeLog = (judgeLog + chunk.toString()).slice(-MAX_LOG_CHARS);
      };
      judgeProcess.stdout?.on("data", collect);
      judgeProcess.stderr?.on("data", collect);

      t = await createTestDb();
      await syncProblems(t.db, await loadProblemsFromDisk());
      const judge = createJudgeClient({ url: judgeUrl, secret: JUDGE_SECRET });
      const app = createApp(
        { webOrigin: TEST_ENV.WEB_ORIGIN, exposeErrorDetails: true },
        { db: t.db, auth: createAuth({ db: t.db, env: TEST_ENV }), judge },
      );
      client = authClient(app);
      await waitForJudge(judgeUrl);
    }, STARTUP_TIMEOUT_MS * 2);

    afterAll(async () => {
      judgeProcess?.kill();
      await t?.close();
    });

    async function newUser() {
      const { cookie } = await client.signUp();
      const me = (await (await client.get("/api/me", cookie)).json()) as { data: { id: string } };
      return { cookie, id: me.data.id };
    }

    async function dataOf<T>(res: Response): Promise<T> {
      const body = (await res.json()) as { status: string; data: T };
      expect(body.status, JSON.stringify(body)).toBe("success");
      return body.data;
    }

    const submit = (cookie: string, code: string) =>
      client.post("/api/problems/sigmoid/submit", { code }, { cookie });
    const run = (cookie: string, body: unknown) =>
      client.post("/api/problems/sigmoid/run", body, { cookie });

    // Catches: a payload the real judge rejects, or a correct solution not marked solved.
    it(
      "accepts a correct sigmoid and marks it solved",
      async () => {
        const { cookie, id } = await newUser();

        const result = await dataOf<SubmitResultDto>(await submit(cookie, CORRECT_SIGMOID));

        expect(result).toMatchObject({
          verdict: "accepted",
          passed: 9,
          total: 9,
          firstSolve: true,
        });
        expect(await t.db.select().from(solved).where(eq(solved.userId, id))).toHaveLength(1);
      },
      CASE_TIMEOUT_MS,
    );

    // Catches: real judge output for hidden cases (actual values, expected) reaching the user.
    it(
      "grades a wrong sigmoid as wrong_answer with hidden cases redacted",
      async () => {
        const { cookie } = await newUser();

        const result = await dataOf<SubmitResultDto>(await submit(cookie, WRONG_SIGMOID));

        expect(result.verdict).toBe("wrong_answer");
        const hidden = result.cases.filter((c) => c.hidden);
        expect(hidden.length).toBeGreaterThan(0);
        for (const c of hidden) {
          expect(c).toMatchObject({
            inputs: null,
            actual: null,
            expected: null,
            stdout: "",
            error: null,
          });
        }
        expect(result.cases.find((c) => c.id === "test-2")).toMatchObject({
          status: "failed",
          actual: 0.5,
          hidden: false,
        });
      },
      CASE_TIMEOUT_MS,
    );

    // Catches: custom inputs not graded by the reference solution.
    it(
      "computes a custom case's expected value with the reference solution",
      async () => {
        const { cookie } = await newUser();

        const result = await dataOf<RunResultDto>(
          await run(cookie, { code: WRONG_SIGMOID, testCases: [{ inputs: { x: 2.0 } }] }),
        );

        expect(result.verdict).toBe("wrong_answer");
        expect(result.cases[0]!.name).toBe("Custom case 1");
        expect(result.cases[0]!.expected).toBeCloseTo(0.8807970779778823, 10);
        expect(result.cases[0]!.actual).toBe(0.5);
      },
      CASE_TIMEOUT_MS,
    );

    // Catches: the user's own syntax error hidden behind a generic message.
    it(
      "reports a syntax error as compile_error with the user's error in stderr",
      async () => {
        const { cookie } = await newUser();

        const result = await dataOf<RunResultDto>(
          await run(cookie, { code: "def sigmoid(x)\n    return x\n" }),
        );

        expect(result.verdict).toBe("compile_error");
        expect(result.stderr).toContain("SyntaxError");
      },
      CASE_TIMEOUT_MS,
    );

    // Catches: a return value the judge cannot send back (a lone surrogate, deep nesting)
    // breaking its response, so the user could force a 502 "judge unavailable" at will.
    it.each([
      // Python source with the escape \ud800, which Python keeps as a lone surrogate.
      ["a lone surrogate", 'def sigmoid(x):\n    return "\\ud800"\n'],
      [
        "300 levels of nesting",
        "def sigmoid(x):\n    v = 1\n    for _ in range(300):\n        v = [v]\n    return v\n",
      ],
    ])(
      "grades a return value with %s as runtime_error",
      async (_, code) => {
        const { cookie } = await newUser();

        const res = await run(cookie, { code });

        expect(res.status).toBe(200);
        expect((await dataOf<RunResultDto>(res)).verdict).toBe("runtime_error");
      },
      CASE_TIMEOUT_MS,
    );

    // Catches: a runaway submission hanging the request instead of hitting the time limit.
    it(
      "stops an infinite loop with time_limit_exceeded",
      async () => {
        const { cookie } = await newUser();

        const result = await dataOf<RunResultDto>(
          await run(cookie, { code: "def sigmoid(x):\n    while True:\n        pass\n" }),
        );

        expect(result.verdict).toBe("time_limit_exceeded");
      },
      CASE_TIMEOUT_MS,
    );

    // Catches: hidden inputs copied by user code into any channel the judge reports (real
    // stderr, fd 1, output before an exit, a public case's stdout, an import error) and
    // returned by the submit response.
    it.each(HOSTILE_SUBMISSIONS)(
      "returns no hidden input when a submission %s",
      async (_, code) => {
        const { cookie } = await newUser();
        const cases = await t.db
          .select({
            inputs: testCase.inputs,
            expected: testCase.expected,
            isPublic: testCase.isPublic,
          })
          .from(testCase)
          .innerJoin(problem, eq(problem.id, testCase.problemId))
          .where(eq(problem.slug, "sigmoid"));
        const publicJson = JSON.stringify(cases.filter((c) => c.isPublic));
        // Hidden input numbers as JSON or Python would print them (-1000 matches -1000.0);
        // a sign or a point and four characters keep them from matching other text by chance.
        const needles = cases
          .filter((c) => !c.isPublic)
          .flatMap((c) => JSON.stringify(c.inputs).match(/-?\d+(\.\d+)?(e-?\d+)?/g) ?? [])
          .filter((n) => n.length >= 4 && /[-.]/.test(n) && !publicJson.includes(n));
        expect(needles.length).toBeGreaterThanOrEqual(5);

        const res = await submit(cookie, code);

        expect(res.status).toBe(200);
        const body = (await res.json()) as { data: SubmitResultDto };
        const serialized = JSON.stringify({ ...body.data, submissionId: null });
        for (const needle of needles) expect(serialized, needle).not.toContain(needle);
      },
      CASE_TIMEOUT_MS,
    );

    // Catches: a number planted in the hidden run (a patched harness timer, under the judge's
    // per-case cap so it survives) reaching the response, the stored row or the history.
    it(
      "keeps runtimes planted in the hidden run out of the response, the row and the history",
      async () => {
        const { cookie, id } = await newUser();
        const code = `${IN_HIDDEN_RUN}
if HIDDEN:
    _harness._elapsed_ms = lambda start: ${PLANTED_RUNTIME}
${CORRECT_SIGMOID}`;

        const result = await dataOf<SubmitResultDto>(await submit(cookie, code));
        const [row] = await t.db.select().from(submission).where(eq(submission.userId, id));
        const history = await dataOf<SubmissionSummaryDto[]>(
          await client.get("/api/problems/sigmoid/submissions", cookie),
        );

        expect(result.verdict).toBe("accepted");
        const visibleRuntime = result.cases
          .filter((c) => !c.hidden)
          .reduce((sum, c) => sum + c.runtimeMs, 0);
        expect(result.runtimeMs).toBeLessThanOrEqual(visibleRuntime);
        expect(row!.runtimeMs).toBe(result.runtimeMs);
        expect(history[0]!.runtimeMs).toBe(result.runtimeMs);
        // Ids, timestamps and the row's copy of the submitted code are left out: the code holds
        // the number itself, and the others' digits could contain it by chance.
        const withoutIds = (value: object) =>
          JSON.stringify({
            ...value,
            id: null,
            submissionId: null,
            userId: null,
            createdAt: null,
            code: null,
          });
        for (const value of [result, row!, history[0]!]) {
          expect(withoutIds(value)).not.toContain(String(PLANTED_RUNTIME));
        }
      },
      CASE_TIMEOUT_MS,
    );

    // Catches: a verdict the hidden run's code chose (an instant fake time limit, a raised
    // MemoryError, a forged compile_error report) shown instead of one derived from statuses.
    it.each<[string, string, string[]]>([
      [
        "raises the harness's TimeLimit at once",
        "if HIDDEN and len(_calls) == 2:\n        raise _harness.TimeLimit()",
        ["passed", "error", "not_run", "not_run", "not_run", "not_run"],
      ],
      [
        "raises MemoryError",
        "if HIDDEN and len(_calls) == 2:\n        raise MemoryError()",
        ["passed", "error", "passed", "passed", "passed", "passed"],
      ],
      [
        "forges a compile_error report",
        "if HIDDEN:\n        _forge_compile_error()",
        ["not_run", "not_run", "not_run", "not_run", "not_run", "not_run"],
      ],
    ])(
      "derives the hidden verdict when the hidden run %s",
      async (_, hook, hiddenStatuses) => {
        const { cookie } = await newUser();
        const code = `${IN_HIDDEN_RUN}
${FORGE_COMPILE_ERROR}
_calls = []
${CORRECT_SIGMOID.replace(
  "def sigmoid(x):",
  `def sigmoid(x):\n    _calls.append(1)\n    ${hook}`,
)}`;

        const result = await dataOf<SubmitResultDto>(await submit(cookie, code));

        expect(result.cases.filter((c) => c.hidden).map((c) => c.status)).toEqual(hiddenStatuses);
        expect(result.verdict).toBe("runtime_error");
        expect(result.stderr).toBe("");
      },
      CASE_TIMEOUT_MS,
    );
  },
);
