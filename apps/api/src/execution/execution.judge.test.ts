// End to end against the real judge service (apps/judge) on the local-unsafe backend, so it
// runs without Docker. Needs the judge's virtualenv; see apps/judge/README.md "Setup".
import type {
  JudgeExecuteResponse,
  RunResultDto,
  SubmissionSummaryDto,
  SubmitResultDto,
} from "@tensordojo/shared";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
import { createJudgeClient, type JudgeClient } from "./judge-client.js";

const JUDGE_DIR = fileURLToPath(new URL("../../../judge/", import.meta.url));
const PYTHON = fileURLToPath(
  new URL(
    process.platform === "win32"
      ? "../../../judge/.venv/Scripts/python.exe"
      : "../../../judge/.venv/bin/python",
    import.meta.url,
  ),
);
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
// Module state outlives a case: every case reports all the inputs so far, as its output and as
// its value or its error.
const REMEMBER_INPUTS = String.raw`import json
_seen = []

def sigmoid(x):
    _seen.append(x)
    text = "LEAK " + json.dumps(_seen)
    print(text)
    if len(_seen) % 2 == 0:
        raise ValueError(text)
    return text
`;
// A crash gets the next case a fresh worker, which loads the code again after inputs were seen.
// The run's working directory (/tmp in Docker) carries them there, into an import error.
const SAVE_INPUTS_AND_RELOAD = String.raw`import json, os
_seen = []
if os.path.exists("seen.json"):
    with open("seen.json") as f:
        _seen = json.load(f)
if _seen:
    raise ValueError("LEAK " + json.dumps(_seen))

def sigmoid(x):
    with open("seen.json", "w") as f:
        json.dump([x], f)
    os._exit(0)
`;
// Takes over the worker's pipes while loading, so every reply the harness gets is made up here.
// Each repeats its request's number, without which the harness calls the reply corrupt.
const ANSWER_FOR_THE_WORKER = String.raw`import json, os, sys
_frame = sys._getframe()
while "replies" not in _frame.f_locals:
    _frame = _frame.f_back
_requests, _replies = _frame.f_locals["requests"], _frame.f_locals["replies"]
os.write(_replies, (json.dumps({"kind": "loaded", "number": _frame.f_locals["number"]}) + "\n").encode())
while _line := _requests.readline():
    _text = "LEAK " + _line.decode()
    _number = json.loads(_line)["number"]
    _reply = {"number": _number, "kind": "result", "status": "ok", "actual": _text, "stdout": _text}
    os.write(_replies, (json.dumps(_reply) + "\n").encode())
os._exit(0)
`;
// The third item says whether the judge passes the inputs on, leaving the API to drop them.
const HOSTILE_SUBMISSIONS: [string, string, boolean][] = [
  [
    "writes inputs to sys.__stderr__, fd 2 and fd 1",
    `${WRITE_INPUTS}\n${CORRECT_SIGMOID.replace("def sigmoid(x):", "def sigmoid(x):\n    leak(x)")}`,
    false,
  ],
  [
    // Exits on the fourth call, after hidden cases have run in a single combined run.
    "writes inputs, then exits with os._exit(0)",
    `${WRITE_INPUTS}\n_calls = []\ndef sigmoid(x):\n    leak(x)\n    _calls.append(1)\n    if len(_calls) == 4:\n        os._exit(0)\n    return 0.5\n`,
    false,
  ],
  ["remembers inputs and prints, returns and raises them", REMEMBER_INPUTS, true],
  ["saves inputs, crashes and raises them as an import error", SAVE_INPUTS_AND_RELOAD, true],
  ["answers the harness itself, with the inputs as its results", ANSWER_FOR_THE_WORKER, true],
];

// Looks through every object in the process for the harness's payload, which holds the inputs of
// cases still to come, the nonce and the report's key; at import and again during every case.
const FIND_PAYLOAD = String.raw`import gc

def find_payload():
    for o in gc.get_objects():
        if type(o) is dict and "cases" in o and "nonce" in o:
            raise ValueError("LEAK %r" % (o,))

find_payload()
`;

/**
 * A correct sigmoid that runs `hook` (one Python statement) on sigmoid's second hidden case,
 * which it recognises by its input. Without numpy, so little of the time limit goes to loading.
 */
const hookSecondHiddenCase = (hook: string) => `import math, time

class TimeLimitExceeded(Exception):
    pass

def solve(x):
    if isinstance(x, list):
        return [solve(v) for v in x]
    z = math.exp(-abs(x))
    return 1 / (1 + z) if x >= 0 else z / (1 + z)

def sigmoid(x):
    if x == [-1000.0, -700.0, -50.0]:
        ${hook}
    return solve(x)
`;
const PLANTED_RUNTIME_MS = 2_000;
// A little longer, so timer rounding cannot bring the measured runtime under it.
const PLANTED_SLEEP_S = 2.1;

/**
 * Defines its function only in the first sandbox that loads it, the public run's, so the hidden
 * run ends as the judge's compile_error. It tells the two apart by a file outside the sandbox,
 * which only local-unsafe allows; in Docker a clock does it (stop defining it after a set time).
 */
const undefinedInHiddenRun = (markerPath: string) => `import os
if not os.path.exists(${JSON.stringify(markerPath)}):
    open(${JSON.stringify(markerPath)}, "w").close()
${CORRECT_SIGMOID.replace(/^(?=.)/gm, "    ")}`;

/** Every number anywhere in a JSON-serializable value. */
function numbersIn(value: unknown): number[] {
  const numbers: number[] = [];
  JSON.stringify(value, (_, v: unknown) => {
    if (typeof v === "number") numbers.push(v);
    return v;
  });
  return numbers;
}

let judgeProcess: ChildProcess | undefined;
let judgeLog = "";
let judgeUrl = "";

/** A port free right now, so parallel checkouts running this suite do not collide. */
async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

async function waitForJudge(): Promise<void> {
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

// CI installs the judge into a venv; a missing one there would silently skip every test below.
const REQUIRED = process.env.JUDGE_REQUIRE_VENV === "1";

describe.skipIf(!existsSync(PYTHON) && !REQUIRED)(
  "run and submit against the real judge (skipped: apps/judge/.venv is missing)",
  () => {
    let t: TestDb;
    let client: ReturnType<typeof authClient>;
    let markerDir: string;
    // What the judge answered the API, in order: proof that a staged attack got that far, so a
    // test cannot pass because its attack stopped working.
    const judgeAnswers: JudgeExecuteResponse[] = [];

    beforeAll(async () => {
      const judgePort = await freePort();
      judgeUrl = `http://127.0.0.1:${judgePort}`;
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
      markerDir = await mkdtemp(join(tmpdir(), "tensordojo-judge-test-"));
      const realJudge = createJudgeClient({ url: judgeUrl, secret: JUDGE_SECRET });
      const judge: JudgeClient = {
        ...realJudge,
        execute: async (req, opts) => {
          const answer = await realJudge.execute(req, opts);
          judgeAnswers.push(answer);
          return answer;
        },
      };
      const app = createApp(
        { webOrigin: TEST_ENV.WEB_ORIGIN, exposeErrorDetails: true },
        { db: t.db, auth: createAuth({ db: t.db, env: TEST_ENV }), judge },
      );
      client = authClient(app);
      await waitForJudge();
    }, STARTUP_TIMEOUT_MS * 2);

    afterAll(async () => {
      judgeProcess?.kill();
      await t?.close();
      if (markerDir) await rm(markerDir, { recursive: true, force: true });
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
    /** The judge's answer for the hidden cases of the last submit (its second judge call). */
    const hiddenAnswer = () => judgeAnswers.at(-1)!;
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
    // stderr, fd 1, output before an exit, a case's output, value or error, the import error of
    // a restarted worker, a made-up reply) and returned by the submit response.
    it.each(HOSTILE_SUBMISSIONS)(
      "returns no hidden input when a submission %s",
      async (_, code, judgeReportsInputs) => {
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
        if (judgeReportsInputs) {
          const leaked = hiddenAnswer().cases.map(
            (c) => `${String(c.actual)} ${c.stdout} ${c.error}`,
          );
          expect(needles.some((needle) => leaked.join().includes(needle))).toBe(true);
        }
      },
      CASE_TIMEOUT_MS,
    );

    // Catches: user code sharing a process with the harness again, where it could read every
    // hidden input before any case runs, and the nonce and key that sign the report. Searching
    // its own memory finds nothing; reading the harness's through the operating system is
    // impossible in Docker (the harness is non-dumpable) but not on local-unsafe.
    it(
      "keeps the harness's payload out of the memory of the user's process",
      async () => {
        const { cookie } = await newUser();
        const code = `${FIND_PAYLOAD}\n${CORRECT_SIGMOID.replace(
          "def sigmoid(x):",
          "def sigmoid(x):\n    find_payload()",
        )}`;

        const result = await dataOf<SubmitResultDto>(await submit(cookie, code));

        expect(result).toMatchObject({ verdict: "accepted", passed: 9 });
      },
      CASE_TIMEOUT_MS,
    );

    // Catches: a runtime from the hidden run, which user code picks by sleeping on a case it
    // recognises, reaching the response, the stored row or the history as a number. (The harness
    // measures runtimes itself, so patching a timer in the user's process changes nothing.)
    it(
      "keeps runtimes planted in the hidden run out of the response, the row and the history",
      async () => {
        const { cookie, id } = await newUser();
        const code = hookSecondHiddenCase(`time.sleep(${PLANTED_SLEEP_S})`);

        const result = await dataOf<SubmitResultDto>(await submit(cookie, code));
        const [row] = await t.db.select().from(submission).where(eq(submission.userId, id));
        const history = await dataOf<SubmissionSummaryDto[]>(
          await client.get("/api/problems/sigmoid/submissions", cookie),
        );

        expect(hiddenAnswer().cases[1]!.runtime_ms).toBeGreaterThanOrEqual(PLANTED_RUNTIME_MS);
        expect(result.verdict).toBe("accepted");
        const visibleRuntime = result.cases
          .filter((c) => !c.hidden)
          .reduce((sum, c) => sum + c.runtimeMs, 0);
        expect(result.runtimeMs).toBeLessThanOrEqual(visibleRuntime);
        expect(row!.runtimeMs).toBe(result.runtimeMs);
        expect(history[0]!.runtimeMs).toBe(result.runtimeMs);
        expect(Math.max(...numbersIn([result, row, history]))).toBeLessThan(PLANTED_RUNTIME_MS);
      },
      CASE_TIMEOUT_MS,
    );

    // Catches: a verdict the hidden run's code chose (a raised MemoryError, a function left
    // undefined in the hidden run only) shown instead of one derived from statuses, or an
    // error named like the harness's own time limit taken for one without the time being spent.
    it.each<[string, (markerPath: string) => string, string, string[]]>([
      [
        "raises an error named like the harness's time limit",
        () => hookSecondHiddenCase("raise TimeLimitExceeded()"),
        "runtime_error",
        ["passed", "error", "passed", "passed", "passed", "passed"],
      ],
      [
        "raises MemoryError",
        () => hookSecondHiddenCase("raise MemoryError()"),
        "memory_limit_exceeded",
        ["passed", "error", "passed", "passed", "passed", "passed"],
      ],
      [
        "leaves the function undefined",
        undefinedInHiddenRun,
        "compile_error",
        ["not_run", "not_run", "not_run", "not_run", "not_run", "not_run"],
      ],
    ])(
      "derives the hidden verdict when the hidden run %s",
      async (_, code, judgeVerdict, hiddenStatuses) => {
        const { cookie, id } = await newUser();

        const result = await dataOf<SubmitResultDto>(
          await submit(cookie, code(join(markerDir, id))),
        );

        expect(hiddenAnswer().verdict).toBe(judgeVerdict);
        expect(result.cases.filter((c) => c.hidden).map((c) => c.status)).toEqual(hiddenStatuses);
        expect(result.verdict).toBe("runtime_error");
        expect(result.stderr).toBe("");
      },
      CASE_TIMEOUT_MS,
    );
  },
);
