import type {
  JudgeCaseStatus,
  JudgeExecuteRequest,
  JudgeExecuteResponse,
  JudgeFunctionExecuteRequest,
  JudgeVerdict,
  RunResultDto,
  SubmissionSummaryDto,
  SubmitResultDto,
} from "@tensordojo/shared";
import { and, asc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import { createAuth } from "../auth/auth.js";
import { authClient, TEST_ENV } from "../auth/testing.js";
import { loadProblemsFromDisk } from "../content/loader.js";
import { syncProblems } from "../content/sync.js";
import { problem, solved, submission, testCase, type Db } from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";
import { systemClock, type AppEnv } from "../env.js";
import {
  createJudgeClient,
  JudgeBusyError,
  JudgeUnavailableError,
  noJudge,
  type JudgeClient,
} from "./judge-client.js";
import { executionRouter, type ExecutionRateLimits } from "./router.js";

// Seeding PGlite from the real content tree can be slow while the whole suite runs in parallel.
const SETUP_TIMEOUT_MS = 60_000;

const SIGMOID_CODE = "def sigmoid(x):\n    return x\n";
const GENEROUS_LIMITS: ExecutionRateLimits = {
  run: { max: 1000, windowMs: 60_000 },
  submit: { max: 1000, windowMs: 60_000 },
};
const ARCHIVED_SLUG = "matrix-transpose";

type Responder = (req: JudgeExecuteRequest) => JudgeExecuteResponse | Promise<JudgeExecuteResponse>;

/** The case status a real judge run with `verdict` would give every case. */
function statusFor(verdict: JudgeVerdict): JudgeCaseStatus {
  if (verdict === "accepted") return "passed";
  if (verdict === "wrong_answer") return "failed";
  if (verdict === "internal_error" || verdict === "compile_error") return "not_run";
  return "error";
}

/** A judge case's input as the user would see it: its inputs, or `{ stdin }` for a program. */
const inputsOf = (c: JudgeExecuteRequest["cases"][number]) =>
  "inputs" in c ? c.inputs : { stdin: c.stdin };

/**
 * A judge result for `req`. Every case echoes its inputs (a program case: its stdin) in
 * `actual`, `stdout` and `error`, and its expected value in `expected`, the worst case for
 * leaking hidden data, so redaction tests catch any field passed through.
 */
function judgeResult(
  req: JudgeExecuteRequest,
  verdict: JudgeVerdict = "accepted",
  stderr = "",
): JudgeExecuteResponse {
  const status = statusFor(verdict);
  const cases = req.cases.map((c) => ({
    id: c.id,
    status,
    actual: "stdin" in c ? c.stdin : (c.inputs.x ?? null),
    expected: "expected_stdout" in c ? c.expected_stdout : "expected" in c ? c.expected! : 0.5,
    stdout: `printing ${JSON.stringify(inputsOf(c))}`,
    error:
      status === "failed" || status === "error"
        ? `ValueError: bad input ${JSON.stringify(inputsOf(c))}`
        : null,
    runtime_ms: 3,
  }));
  return {
    verdict,
    passed: status === "passed" ? cases.length : 0,
    total: cases.length,
    runtime_ms: 3 * cases.length,
    cases,
    stderr,
  };
}

const requests: JudgeExecuteRequest[] = [];
let respond: Responder = (req) => judgeResult(req);
const fakeJudge: JudgeClient = {
  async execute(req) {
    requests.push(structuredClone(req));
    return respond(req);
  },
  async health() {
    return { ok: true, docker: true, runner_image: true, sandbox: "docker" };
  },
};

let t: TestDb;
let db: Db;

function buildApp(judge: JudgeClient, rateLimits: ExecutionRateLimits = GENEROUS_LIMITS) {
  const auth = createAuth({ db, env: TEST_ENV });
  return createApp(
    { webOrigin: TEST_ENV.WEB_ORIGIN, exposeErrorDetails: true },
    { db, auth, judge, rateLimits },
  );
}

let client: ReturnType<typeof authClient>;

beforeAll(async () => {
  t = await createTestDb();
  db = t.db;
  await syncProblems(db, await loadProblemsFromDisk());
  await db.update(problem).set({ isArchived: true }).where(eq(problem.slug, ARCHIVED_SLUG));
  client = authClient(buildApp(fakeJudge));
}, SETUP_TIMEOUT_MS);

afterAll(async () => {
  await t.close();
});

beforeEach(() => {
  requests.length = 0;
  respond = (req) => judgeResult(req);
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** A new signed-in user: their cookie and id. */
async function newUser(c = client) {
  const { cookie } = await c.signUp();
  const me = (await (await c.get("/api/me", cookie)).json()) as { data: { id: string } };
  return { cookie, id: me.data.id };
}

async function dataOf<T>(res: Response): Promise<T> {
  const body = (await res.json()) as { status: string; data: T };
  expect(body.status, JSON.stringify(body)).toBe("success");
  return body.data;
}

async function sigmoidRow() {
  const [row] = await db.select().from(problem).where(eq(problem.slug, "sigmoid"));
  return row!;
}

async function sigmoidCases() {
  const row = await sigmoidRow();
  return db
    .select()
    .from(testCase)
    .where(eq(testCase.problemId, row.id))
    .orderBy(asc(testCase.position));
}

const run = (cookie: string, body: unknown, slug = "sigmoid", c = client) =>
  c.post(`/api/problems/${slug}/run`, body, { cookie });
const submit = (cookie: string, code = SIGMOID_CODE, slug = "sigmoid", c = client) =>
  c.post(`/api/problems/${slug}/submit`, { code }, { cookie });

describe("POST /problems/:slug/run", () => {
  // Catches: hidden cases or the reference solution sent on a plain run, or the judge getting
  // the wrong function name, tolerance or limits.
  it("sends only the public cases with their stored expected values and no reference", async () => {
    const { cookie } = await newUser();
    const publicCases = (await sigmoidCases()).filter((c) => c.isPublic);

    const res = await run(cookie, { code: SIGMOID_CODE });

    expect(res.status).toBe(200);
    expect(requests).toEqual([
      {
        kind: "function",
        language: "python",
        code: SIGMOID_CODE,
        function_name: "sigmoid",
        cases: publicCases.map((c) => ({ id: c.caseKey, inputs: c.inputs, expected: c.expected })),
        tolerance: { rtol: 1e-6, atol: 1e-8 },
        limits: { time_ms: 5000, memory_mb: 256 },
      },
    ]);
    const result = await dataOf<RunResultDto>(res);
    expect(result.cases.map((c) => [c.id, c.name, c.hidden])).toEqual(
      publicCases.map((c) => [c.caseKey, c.name, false]),
    );
    expect(result.cases[0]).toMatchObject({
      inputs: publicCases[0]!.inputs,
      expected: publicCases[0]!.expected,
      stdout: expect.stringContaining("printing"),
      runtimeMs: 3,
    });
  });

  // Catches: custom inputs graded against stored expected values (or none), the reference
  // missing so the judge cannot compute expected, or results the client cannot match up.
  it("sends custom inputs without expected, with the reference solution", async () => {
    const { cookie } = await newUser();
    const row = await sigmoidRow();

    const res = await run(cookie, {
      code: SIGMOID_CODE,
      testCases: [{ id: "mine", inputs: { x: 1.5 } }, { inputs: { x: [2, 3] } }],
    });

    expect(res.status).toBe(200);
    expect(requests).toHaveLength(1);
    expect(requests[0]!.cases).toEqual([
      { id: "custom-1", inputs: { x: 1.5 } },
      { id: "custom-2", inputs: { x: [2, 3] } },
    ]);
    const sent = requests[0] as JudgeFunctionExecuteRequest;
    expect(sent.reference_code).toBe(row.referenceSolution);
    expect(sent.function_name).toBe("sigmoid");
    const result = await dataOf<RunResultDto>(res);
    expect(result.cases.map((c) => [c.id, c.name, c.inputs, c.hidden])).toEqual([
      ["mine", "Custom case 1", { x: 1.5 }, false],
      ["custom-2", "Custom case 2", { x: [2, 3] }, false],
    ]);
  });

  // Catches: the judge's internal reference failure (which can quote hidden reference
  // source in its logs) shown to the user, or partial results from a failed reference run.
  it("explains a reference failure without detail and marks every case not run", async () => {
    const { cookie } = await newUser();
    respond = (req) => judgeResult(req, "internal_error", "reference solution failed");

    const res = await run(cookie, { code: SIGMOID_CODE, testCases: [{ inputs: { x: "oops" } }] });

    expect(res.status).toBe(200);
    const result = await dataOf<RunResultDto>(res);
    expect(result).toMatchObject({
      verdict: "internal_error",
      passed: 0,
      total: 1,
      stderr:
        "The reference solution could not handle this input. Check that it matches the input " +
        "format described in the statement.",
    });
    expect(result.cases).toEqual([
      expect.objectContaining({ status: "not_run", expected: null, actual: null, error: null }),
    ]);
  });

  // Catches: judge internals (paths, Docker errors) shown to users, or lost from the logs.
  it("replaces an internal_error's stderr with a generic message and logs the original", async () => {
    const { cookie } = await newUser();
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    respond = (req) => judgeResult(req, "internal_error", "docker: runner image missing");

    const result = await dataOf<RunResultDto>(await run(cookie, { code: SIGMOID_CODE }));

    expect(result.verdict).toBe("internal_error");
    expect(result.stderr).toBe("Something went wrong running your code. Please try again.");
    expect(JSON.stringify(result)).not.toContain("docker");
    expect(logged.mock.calls.flat().join(" ")).toContain("docker: runner image missing");
  });

  // Catches: the user's own compile error swallowed, or an unbounded stderr passed through.
  it("passes the judge's stderr through for a compile error, capped at 10 KB", async () => {
    const { cookie } = await newUser();
    const syntaxError = '  File "solution.py", line 1\nSyntaxError: invalid syntax';
    respond = (req) => judgeResult(req, "compile_error", syntaxError);
    const compiled = await dataOf<RunResultDto>(await run(cookie, { code: "def sigmoid(:" }));
    expect(compiled.verdict).toBe("compile_error");
    expect(compiled.stderr).toBe(syntaxError);

    respond = (req) => judgeResult(req, "runtime_error", "é".repeat(20_000));
    const long = await dataOf<RunResultDto>(await run(cookie, { code: SIGMOID_CODE }));
    expect(Buffer.byteLength(long.stderr)).toBeLessThanOrEqual(10 * 1024 + 32);
    expect(long.stderr.startsWith("é".repeat(100))).toBe(true);
    expect(long.stderr).not.toContain("\uFFFD");
  });
});

describe("POST /problems/:slug/submit", () => {
  // Catches: hidden cases skipped on submit, expected values missing, the reference solution
  // sent where the judge does not need it, or hidden inputs sharing a sandbox with public
  // cases, whose output is shown (code can read every input of its sandbox at import time).
  it("grades public and hidden cases in separate judge calls, with expected values", async () => {
    const { cookie } = await newUser();
    const cases = await sigmoidCases();
    const asJudgeCase = (c: (typeof cases)[number]) => ({
      id: c.caseKey,
      inputs: c.inputs,
      expected: c.expected,
    });

    expect((await submit(cookie)).status).toBe(200);

    expect(requests.map((r) => r.cases)).toEqual([
      cases.filter((c) => c.isPublic).map(asJudgeCase),
      cases.filter((c) => !c.isPublic).map(asJudgeCase),
    ]);
    for (const req of requests) {
      expect(req).not.toHaveProperty("reference_code");
      expect(req).toMatchObject({
        function_name: "sigmoid",
        tolerance: { rtol: 1e-6, atol: 1e-8 },
        limits: { time_ms: 5000, memory_mb: 256 },
      });
    }
  });

  // Catches: any hidden input or expected value reaching the browser through a hidden case's
  // fields or through anything the hidden run printed, including its top-level stderr.
  it("shows nothing from the hidden run but each hidden case's status", async () => {
    const { cookie } = await newUser();
    const cases = await sigmoidCases();
    const hidden = cases.filter((c) => !c.isPublic);
    const publicJson = JSON.stringify(cases.filter((c) => c.isPublic));
    const needles = hidden
      .flatMap((c) => [
        JSON.stringify(c.inputs),
        JSON.stringify(c.inputs.x),
        JSON.stringify(c.expected),
      ])
      .filter((n) => n.length >= 4 && !publicJson.includes(n));
    expect(needles.length).toBeGreaterThanOrEqual(hidden.length * 2);
    respond = (req) =>
      judgeResult(req, "wrong_answer", `LEAK ${JSON.stringify(req.cases.map(inputsOf))}`);

    const result = await dataOf<SubmitResultDto>(await submit(cookie));

    const serialized = JSON.stringify(result);
    for (const needle of needles) expect(serialized).not.toContain(needle);
    // The visible run's stderr is shown: its sandbox held only public inputs.
    expect(result.stderr).toBe(
      `LEAK ${JSON.stringify(cases.filter((c) => c.isPublic).map((c) => c.inputs))}`,
    );
    const hiddenResults = result.cases.filter((c) => c.hidden);
    expect(hiddenResults).toHaveLength(hidden.length);
    hiddenResults.forEach((c, i) => {
      expect(c).toEqual({
        id: `hidden-${i + 1}`,
        name: `Hidden test ${i + 1}`,
        status: "failed",
        inputs: null,
        actual: null,
        expected: null,
        stdout: "",
        error: null,
        runtimeMs: 0,
        hidden: true,
      });
    });
    const firstPublic = result.cases.find((c) => !c.hidden)!;
    expect(firstPublic.inputs).toEqual(cases[0]!.inputs);
    expect(firstPublic.error).toContain("ValueError");
  });

  // Catches: inputs, expected values or output stored with a submission, where a case made
  // hidden later would leak through old submissions.
  it("stores the submission with a per-case snapshot of allowed keys only", async () => {
    const { cookie, id } = await newUser();
    respond = (req) => judgeResult(req, "wrong_answer");

    const result = await dataOf<SubmitResultDto>(await submit(cookie));

    const rows = await db.select().from(submission).where(eq(submission.userId, id));
    expect(rows).toHaveLength(1);
    const row = rows[0]!;
    expect(row).toMatchObject({
      id: result.submissionId,
      code: SIGMOID_CODE,
      verdict: "wrong_answer",
      passed: 0,
      total: 9,
      runtimeMs: 9,
    });
    const details = row.details as Record<string, unknown>[];
    expect(details).toHaveLength(9);
    for (const d of details) {
      expect(Object.keys(d).sort()).toEqual(["caseKey", "isPublic", "name", "runtimeMs", "status"]);
    }
    expect(details[0]).toEqual({
      caseKey: "test-1",
      name: "zero maps to one half",
      isPublic: true,
      status: "failed",
      runtimeMs: 3,
    });
    // No per-case timing for hidden cases: it would be an oracle on their inputs.
    expect(details[3]).toEqual({
      caseKey: "test-4",
      name: "Hidden test 1",
      isPublic: false,
      status: "failed",
      runtimeMs: 0,
    });
  });

  // Catches: one run's verdict hiding a worse one from the other run, counts not summed, or a
  // hidden-run verdict that user code can choose (memory_limit_exceeded by raising MemoryError)
  // passed on instead of one derived from the hidden statuses, compile_error included: user code
  // can leave its function undefined when it likes, and a chosen one could dodge a penalty.
  it.each<[JudgeVerdict, JudgeVerdict, JudgeVerdict, number]>([
    ["accepted", "accepted", "accepted", 9],
    ["accepted", "wrong_answer", "wrong_answer", 3],
    ["wrong_answer", "accepted", "wrong_answer", 6],
    ["wrong_answer", "time_limit_exceeded", "time_limit_exceeded", 0],
    ["runtime_error", "accepted", "runtime_error", 6],
    ["accepted", "memory_limit_exceeded", "runtime_error", 3],
    ["accepted", "compile_error", "runtime_error", 3],
  ])("combines a public %s and a hidden %s into %s", async (pub, hid, verdict, passed) => {
    const { cookie } = await newUser();
    respond = (req) => judgeResult(req, req.cases[0]!.id === "test-1" ? pub : hid);

    const result = await dataOf<SubmitResultDto>(await submit(cookie));

    expect(result).toMatchObject({ verdict, passed, total: 9, runtimeMs: 9 });
  });

  // Catches: a hidden-run verdict that disagrees with its own statuses (a forged report)
  // reaching the user instead of the verdict those statuses imply.
  it.each<[JudgeVerdict, JudgeCaseStatus[], JudgeVerdict]>([
    ["runtime_error", ["passed", "passed", "passed", "passed", "passed", "passed"], "accepted"],
    ["accepted", ["passed", "failed", "passed", "passed", "passed", "passed"], "wrong_answer"],
    [
      "wrong_answer",
      ["passed", "error", "not_run", "not_run", "not_run", "not_run"],
      "runtime_error",
    ],
    // A compile error cannot have run a case; with one that ran, the statuses decide.
    [
      "compile_error",
      ["passed", "not_run", "not_run", "not_run", "not_run", "not_run"],
      "runtime_error",
    ],
  ])("derives a hidden %s with statuses %j as %s", async (claimed, statuses, verdict) => {
    const { cookie } = await newUser();
    respond = (req) => {
      const res = judgeResult(req);
      if (req.cases[0]!.id === "test-1") return res;
      return {
        ...res,
        verdict: claimed,
        cases: res.cases.map((c, i) => ({ ...c, status: statuses[i]! })),
      };
    };

    const result = await dataOf<SubmitResultDto>(await submit(cookie));

    expect(result.verdict).toBe(verdict);
    expect(result.cases.filter((c) => c.hidden).map((c) => c.status)).toEqual(statuses);
    expect(result.passed).toBe(3 + statuses.filter((s) => s === "passed").length);
  });

  // Catches: numbers from the hidden run (runtimes user code can plant by sleeping) reaching the response, the stored submission or the history.
  it("reports and stores only the public run's runtime", async () => {
    const { cookie, id } = await newUser();
    respond = (req) => {
      const res = judgeResult(req);
      if (req.cases[0]!.id === "test-1") return res;
      return {
        ...res,
        runtime_ms: 543_210,
        cases: res.cases.map((c) => ({ ...c, runtime_ms: 98_765 })),
      };
    };

    const result = await dataOf<SubmitResultDto>(await submit(cookie));
    const [row] = await db.select().from(submission).where(eq(submission.userId, id));
    const history = await dataOf<SubmissionSummaryDto[]>(
      await client.get("/api/problems/sigmoid/submissions", cookie),
    );

    expect(result.runtimeMs).toBe(9);
    expect(row!.runtimeMs).toBe(9);
    expect(history[0]!.runtimeMs).toBe(9);
    for (const text of [JSON.stringify(result), JSON.stringify(row), JSON.stringify(history)]) {
      expect(text).not.toMatch(/543210|98765/);
    }
  });

  // Catches: a compile error hidden on submit, or judge time spent on a run that must fail.
  it("shows a compile error from the public run and skips the hidden run", async () => {
    const { cookie } = await newUser();
    respond = (req) => judgeResult(req, "compile_error", "SyntaxError: invalid syntax");

    const result = await dataOf<SubmitResultDto>(await submit(cookie, "def sigmoid(:"));

    expect(requests).toHaveLength(1);
    expect(result).toMatchObject({
      verdict: "compile_error",
      passed: 0,
      total: 9,
      stderr: "SyntaxError: invalid syntax",
    });
    expect(result.cases.filter((c) => c.hidden).map((c) => c.status)).toEqual(
      Array(6).fill("not_run"),
    );
  });

  // Catches: a hidden case run first, in the visible order, or numbered out of order, when an
  // author places a hidden case before the public ones.
  it("orders public cases first whatever the authored positions", async () => {
    const { cookie } = await newUser();
    const [relu] = await db.select().from(problem).where(eq(problem.slug, "leaky-relu"));
    const reluCases = await db
      .select()
      .from(testCase)
      .where(eq(testCase.problemId, relu!.id))
      .orderBy(asc(testCase.position));
    const firstHidden = reluCases.find((c) => !c.isPublic)!;
    await db.update(testCase).set({ position: -1 }).where(eq(testCase.id, firstHidden.id));

    const result = await dataOf<SubmitResultDto>(await submit(cookie, "x", "leaky-relu"));

    const publicKeys = reluCases.filter((c) => c.isPublic).map((c) => c.caseKey);
    expect(requests[0]!.cases.map((c) => c.id)).toEqual(publicKeys);
    expect(requests[1]!.cases[0]!.id).toBe(firstHidden.caseKey);
    expect(result.cases.map((c) => c.hidden)).toEqual(
      reluCases.map((_, i) => i >= publicKeys.length),
    );
    const [row] = await db.select().from(submission).where(eq(submission.id, result.submissionId));
    const details = row!.details as { caseKey: string; name: string }[];
    expect(details[publicKeys.length]).toMatchObject({
      caseKey: firstHidden.caseKey,
      name: "Hidden test 1",
    });
  });

  // Catches: an accepted submission not marking the problem solved, a re-solve resetting
  // first_solved_at, or firstSolve celebrating twice.
  it("marks the problem solved once and keeps the first solve time", async () => {
    const { cookie, id } = await newUser();
    const solvedRows = () => db.select().from(solved).where(eq(solved.userId, id));

    const first = await dataOf<SubmitResultDto>(await submit(cookie));
    expect(first).toMatchObject({ verdict: "accepted", firstSolve: true });
    const [firstRow] = await solvedRows();

    const second = await dataOf<SubmitResultDto>(await submit(cookie));
    expect(second).toMatchObject({ verdict: "accepted", firstSolve: false });
    expect(second.submissionId).not.toBe(first.submissionId);
    expect(await solvedRows()).toEqual([firstRow]);
  });

  // Catches: a wrong answer counted as a solve.
  it("does not mark the problem solved on a wrong answer", async () => {
    const { cookie, id } = await newUser();
    respond = (req) => judgeResult(req, "wrong_answer");

    const result = await dataOf<SubmitResultDto>(await submit(cookie));

    expect(result.firstSolve).toBe(false);
    expect(await db.select().from(solved).where(eq(solved.userId, id))).toEqual([]);
  });

  // Catches: a judge failure stored as the user's failed attempt.
  it("stores nothing when the judge reports an internal error", async () => {
    const { cookie, id } = await newUser();
    vi.spyOn(console, "error").mockImplementation(() => {});
    respond = (req) => judgeResult(req, "internal_error", "boom");

    const res = await submit(cookie);

    expect(res.status).toBe(200);
    expect(await dataOf<SubmitResultDto>(res)).toMatchObject({
      verdict: "internal_error",
      submissionId: "",
      firstSolve: false,
      stderr: "Something went wrong running your code. Please try again.",
    });
    expect(await db.select().from(submission).where(eq(submission.userId, id))).toEqual([]);
  });

  // Catches: a judge failure on the hidden run stored as a graded attempt, or its text shown.
  it("stores nothing when only the hidden run hits an internal error", async () => {
    const { cookie, id } = await newUser();
    vi.spyOn(console, "error").mockImplementation(() => {});
    respond = (req) =>
      req.cases[0]!.id === "test-1"
        ? judgeResult(req)
        : judgeResult(req, "internal_error", "docker: runner image missing");

    const result = await dataOf<SubmitResultDto>(await submit(cookie));

    expect(result).toMatchObject({
      verdict: "internal_error",
      submissionId: "",
      stderr: "Something went wrong running your code. Please try again.",
    });
    expect(await db.select().from(submission).where(eq(submission.userId, id))).toEqual([]);
  });

  describe("for a problem with no public case", () => {
    const SLUG = "min-max-normalize";
    let hiddenCount = 0;

    beforeAll(async () => {
      const [row] = await db.select().from(problem).where(eq(problem.slug, SLUG));
      const updated = await db
        .update(testCase)
        .set({ isPublic: false })
        .where(eq(testCase.problemId, row!.id))
        .returning({ id: testCase.id });
      hiddenCount = updated.length;
    });

    // Catches: a compile error going unexplained when no public run exists to show it, or
    // being taken from the hidden run, where user code can fail to load on purpose.
    it("shows a compile error from a probe run that holds no hidden input", async () => {
      const { cookie } = await newUser();
      respond = (req) => judgeResult(req, "compile_error", "SyntaxError: invalid syntax");

      const result = await dataOf<SubmitResultDto>(await submit(cookie, "def f(:", SLUG));

      expect(requests.map((r) => r.cases)).toEqual([
        [{ id: "compile-check", inputs: {}, expected: null }],
      ]);
      expect(result).toMatchObject({
        verdict: "compile_error",
        passed: 0,
        total: hiddenCount,
        stderr: "SyntaxError: invalid syntax",
      });
      expect(result.cases.map((c) => [c.hidden, c.status])).toEqual(
        Array(hiddenCount).fill([true, "not_run"]),
      );
    });

    // Catches: the probe's own failure (its empty case cannot pass) counted as the verdict.
    it("ignores a probe that compiles and grades the hidden run", async () => {
      const { cookie } = await newUser();
      respond = (req) =>
        req.cases[0]!.id === "compile-check"
          ? judgeResult(req, "runtime_error", "TypeError: missing argument")
          : judgeResult(req);

      const result = await dataOf<SubmitResultDto>(await submit(cookie, "x", SLUG));

      expect(requests).toHaveLength(2);
      expect(result).toMatchObject({
        verdict: "accepted",
        passed: hiddenCount,
        total: hiddenCount,
        runtimeMs: 0,
        stderr: "",
      });
    });
  });

  // Catches: a user charged a submit when the judge was too busy to finish it, after the
  // public run already succeeded.
  it("gives back the rate-limit slot when the hidden run finds the judge busy", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const one = { max: 1, windowMs: 60_000 };
    const c = authClient(buildApp(fakeJudge, { run: one, submit: one }));
    const { cookie } = await newUser(c);
    respond = (req) => {
      if (req.cases[0]!.id !== "test-1") throw new JudgeBusyError();
      return judgeResult(req);
    };

    expect((await submit(cookie, SIGMOID_CODE, "sigmoid", c)).status).toBe(503);
    respond = (req) => judgeResult(req);
    expect((await submit(cookie, SIGMOID_CODE, "sigmoid", c)).status).toBe(200);
    expect((await submit(cookie, SIGMOID_CODE, "sigmoid", c)).status).toBe(429);
  });

  // Catches: a site that runs without a judge on purpose answering like a broken one: an alarm in
  // the logs for every click, and learners told to slow down.
  it("answers 'unavailable' without charging anyone when there is no judge", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const one = { max: 1, windowMs: 60_000 };
    const c = authClient(buildApp(noJudge, { run: one, submit: one }));
    const { cookie } = await newUser(c);
    for (let i = 0; i < 2; i++) {
      const res = await submit(cookie, SIGMOID_CODE, "sigmoid", c);
      expect(res.status).toBe(503);
      expect(await res.json()).toMatchObject({ code: "UNAVAILABLE" });
    }
    expect(logged).not.toHaveBeenCalled();
  });

  // Catches: each judge call getting a fresh deadline, so a submit can take twice as long
  // as allowed (and hold a judge slot) before failing.
  it("applies one deadline to both judge calls", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const signals: AbortSignal[] = [];
    const slowJudge: JudgeClient = {
      ...fakeJudge,
      async execute(req, { signal }) {
        signals.push(signal!);
        if (signal!.aborted) throw new JudgeUnavailableError("aborted", { cause: signal!.reason });
        await new Promise((resolve) => setTimeout(resolve, 20));
        return judgeResult(req);
      },
    };
    const router = executionRouter({ judge: slowJudge, submitDeadlineMs: 5 });
    const app = new Hono<AppEnv>();
    app.use("/api/*", async (ctx, next) => {
      ctx.set("db", db);
      ctx.set("clock", systemClock);
      ctx.set("user", {
        id: "deadline-user",
        email: "d@example.com",
        name: "D",
        username: null,
        plan: "free",
      });
      await next();
    });
    app.route("/api", router);

    const res = await app.request("/api/problems/sigmoid/submit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code: SIGMOID_CODE }),
    });

    expect(res.status).toBe(502);
    expect(signals).toHaveLength(2);
    expect(signals[1]!.aborted).toBe(true);
  });

  // Catches (S3): a submit cut short by its own deadline still counting against the user's
  // limit, although they got no verdict.
  it("gives the attempt back when the deadline cuts a submit short", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { id } = await newUser();
    let slow = true;
    const judge: JudgeClient = {
      ...fakeJudge,
      async execute(req, { signal }) {
        if (slow) {
          await new Promise((resolve) => signal!.addEventListener("abort", resolve));
          throw new JudgeUnavailableError("aborted", { cause: signal!.reason });
        }
        return judgeResult(req);
      },
    };
    const router = executionRouter({
      judge,
      submitDeadlineMs: 5,
      rateLimits: { ...GENEROUS_LIMITS, submit: { max: 1, windowMs: 60_000 } },
    });
    const app = new Hono<AppEnv>();
    app.use("/api/*", async (ctx, next) => {
      ctx.set("db", db);
      ctx.set("clock", systemClock);
      ctx.set("user", {
        id,
        email: "r@example.com",
        name: "R",
        username: null,
        plan: "free",
      });
      await next();
    });
    app.route("/api", router);
    const post = () =>
      app.request("/api/problems/sigmoid/submit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: SIGMOID_CODE }),
      });

    expect((await post()).status).toBe(502);
    slow = false;
    expect((await post()).status).toBe(200);
    expect((await post()).status).toBe(429);
  });

  // Catches: a unique-key error when two accepted submissions race (double click).
  it("accepts two concurrent accepted submissions and keeps one solved row", async () => {
    const { cookie, id } = await newUser();

    const results = await Promise.all([submit(cookie), submit(cookie)]);

    const data = await Promise.all(results.map((r) => dataOf<SubmitResultDto>(r)));
    expect(data.map((d) => d.firstSolve).sort()).toEqual([false, true]);
    expect(await db.select().from(solved).where(eq(solved.userId, id))).toHaveLength(1);
    expect(await db.select().from(submission).where(eq(submission.userId, id))).toHaveLength(2);
  });
});

describe("program problems", () => {
  const SLUG = "count-distinct-lines";
  const CODE = "print(3)\n";

  async function programCases() {
    const [row] = await db.select().from(problem).where(eq(problem.slug, SLUG));
    const cases = await db
      .select()
      .from(testCase)
      .where(eq(testCase.problemId, row!.id))
      .orderBy(asc(testCase.position));
    return cases.map((c) => ({
      key: c.caseKey,
      isPublic: c.isPublic,
      stdin: String(c.inputs.stdin),
      stdout: String((c.expected as { stdout: string }).stdout),
    }));
  }
  const submitProgram = (cookie: string, body: unknown) =>
    client.post(`/api/problems/${SLUG}/submit`, body, { cookie });

  // Catches: a program run sent as a function request, the problem's checker or per-test
  // limits dropped, hidden cases or a reference solution sent on a plain run.
  it("runs the public cases as a program request in the problem's first language", async () => {
    const { cookie } = await newUser();
    const publicCases = (await programCases()).filter((c) => c.isPublic);

    const res = await run(cookie, { code: CODE }, SLUG);

    expect(res.status).toBe(200);
    expect(requests).toEqual([
      {
        kind: "program",
        language: "python",
        code: CODE,
        cases: publicCases.map((c) => ({ id: c.key, stdin: c.stdin, expected_stdout: c.stdout })),
        checker: "exact",
        tolerance: { rtol: 1e-6, atol: 1e-8 },
        limits: { time_ms: 2000, memory_mb: 256 },
      },
    ]);
    // A public case shows its stdin, the expected stdout and the program's output.
    const result = await dataOf<RunResultDto>(res);
    expect(result.cases[0]).toMatchObject({
      id: publicCases[0]!.key,
      inputs: { stdin: publicCases[0]!.stdin },
      expected: publicCases[0]!.stdout,
      actual: publicCases[0]!.stdin,
      hidden: false,
    });
  });

  it("passes the chosen language to the judge", async () => {
    const { cookie } = await newUser();
    const res = await run(cookie, { code: "int main() {}\n", language: "cpp" }, SLUG);
    expect(res.status).toBe(200);
    expect(requests[0]).toMatchObject({ kind: "program", language: "cpp" });
  });

  // Catches: a language the problem does not offer reaching the judge (C++ for a function
  // problem would run Python code paths with C++ source), or an unknown one being accepted.
  it.each([
    ["count-distinct-lines", "java", /language: /],
    ["sigmoid", "cpp", /language: cpp is not offered for this problem \(choose python\)/],
  ])("refuses %s in %s without calling the judge", async (slug, language, message) => {
    const { cookie } = await newUser();
    for (const res of [
      await run(cookie, { code: CODE, language }, slug),
      await client.post(`/api/problems/${slug}/submit`, { code: CODE, language }, { cookie }),
    ]) {
      expect(res.status).toBe(400);
      expect(((await res.json()) as { message: string }).message).toMatch(message);
    }
    expect(requests).toHaveLength(0);
  });

  // Catches (N4): a program whose hidden run fails to compile (the judge's own finding) being
  // reported as a runtime error; a case that ran still lets the statuses decide.
  it.each<[JudgeCaseStatus, JudgeVerdict]>([
    ["not_run", "compile_error"],
    ["failed", "runtime_error"],
  ])("keeps a hidden compile error with a first hidden case %s as %s", async (first, verdict) => {
    const { cookie } = await newUser();
    respond = (req) => {
      if (req.cases.length === 3) return judgeResult(req);
      const res = judgeResult(req, "compile_error");
      return { ...res, cases: res.cases.map((c, i) => (i === 0 ? { ...c, status: first } : c)) };
    };
    const res = await client.post(`/api/problems/${SLUG}/submit`, { code: CODE }, { cookie });
    expect((await dataOf<SubmitResultDto>(res)).verdict).toBe(verdict);
  });

  it("refuses custom inputs on a program problem", async () => {
    const { cookie } = await newUser();
    const res = await run(
      cookie,
      { code: CODE, testCases: [{ inputs: { stdin: "1\n1 1\n" } }] },
      SLUG,
    );
    expect(res.status).toBe(400);
    expect(requests).toHaveLength(0);
  });

  // Catches: hidden stdin or expected stdout leaving the API through any field of a submit
  // result, or hidden cases sharing a judge call with the public ones.
  it("submits in two judge calls and shows hidden cases as a status only", async () => {
    const { cookie, id } = await newUser();
    const cases = await programCases();
    const hidden = cases.filter((c) => !c.isPublic);
    const publicText = JSON.stringify(cases.filter((c) => c.isPublic));
    const needles = hidden
      .flatMap((c) => [JSON.stringify(c.stdin), JSON.stringify(c.stdout)])
      .filter((n) => n.length >= 6 && !publicText.includes(n));
    expect(needles.length).toBeGreaterThanOrEqual(hidden.length);
    respond = (req) => judgeResult(req, "wrong_answer", `LEAK ${JSON.stringify(req.cases)}`);

    const res = await submitProgram(cookie, { code: CODE, language: "cpp" });
    const result = await dataOf<SubmitResultDto>(res);

    expect(requests.map((r) => r.cases.length)).toEqual([3, 6]);
    expect(requests.every((r) => r.kind === "program" && r.language === "cpp")).toBe(true);
    const serialized = JSON.stringify(result);
    for (const needle of needles) expect(serialized).not.toContain(needle);
    expect(result.cases.filter((c) => c.hidden)).toHaveLength(6);
    for (const c of result.cases.filter((c) => c.hidden)) {
      expect(c).toMatchObject({
        inputs: null,
        actual: null,
        expected: null,
        stdout: "",
        error: null,
      });
      expect(c.status).toBe("failed");
    }
    const [stored] = await db.select().from(submission).where(eq(submission.userId, id));
    expect(stored).toMatchObject({ language: "cpp", verdict: "wrong_answer", total: 9 });
    const list = await dataOf<SubmissionSummaryDto[]>(
      await client.get(`/api/problems/${SLUG}/submissions`, cookie),
    );
    expect(list[0]).toMatchObject({ language: "cpp", verdict: "wrong_answer" });
  });
});

describe("submit deadlines", () => {
  // Catches (S3): a program submit whose two judge calls can together take longer than the
  // fixed 60 s deadline, so a slow but correct C++ submission is cut off.
  it("covers both judge calls of a program problem", async () => {
    const [row] = await db.select().from(problem).where(eq(problem.slug, "count-distinct-lines"));
    const exec = (await import("./queries.js")).findExecutableProblem;
    const program = (await exec(db, "count-distinct-lines", new Date()))!;
    expect(row).toBeDefined();
    const { submitBudgetMs } = await import("./router.js");
    const { programCallBudgetMs } = await import("./mapping.js");
    if (program.kind !== "program") throw new Error("count-distinct-lines is a program problem");
    const slow = { ...program, program: { ...program.program, timeMs: 10_000 } };
    const both =
      programCallBudgetMs(slow.program, "cpp", 3) + programCallBudgetMs(slow.program, "cpp", 6);
    expect(both).toBeGreaterThan(60_000);
    expect(submitBudgetMs(slow, "cpp", 3, 6)).toBe(both);
    // Each call allows at least the judge's own deadline: the capped case budget, start-up
    // per case and the compile step.
    expect(programCallBudgetMs(slow.program, "cpp", 6)).toBeGreaterThanOrEqual(
      20_000 + 6 * 250 + 12_000,
    );
    // Python has no compile step, but the judge checks its syntax first.
    expect(programCallBudgetMs(slow.program, "python", 6)).toBeGreaterThanOrEqual(
      20_000 + 6 * 250 + 5_500 + 3_000,
    );
    expect(submitBudgetMs(program, "python", 3, 6)).toBe(60_000);
    const sigmoid = (await exec(db, "sigmoid", new Date()))!;
    expect(submitBudgetMs(sigmoid, "python", 3, 6)).toBe(60_000);
  });
});

describe("GET /problems/:slug/submissions", () => {
  // Catches: other users' submissions shown, an unbounded list, or the wrong order.
  it("lists the caller's 20 newest submissions for the problem, newest first", async () => {
    const alice = await newUser();
    const bob = await newUser();
    const { id: problemId } = await sigmoidRow();
    const base = Date.parse("2026-01-01T00:00:00Z");
    const row = (userId: string, minute: number) => ({
      userId,
      problemId,
      code: "x",
      verdict: "wrong_answer" as const,
      passed: 1,
      total: 9,
      runtimeMs: minute,
      details: [],
      createdAt: new Date(base + minute * 60_000),
    });
    await db
      .insert(submission)
      .values([...Array.from({ length: 25 }, (_, i) => row(alice.id, i)), row(bob.id, 100)]);

    const list = await dataOf<SubmissionSummaryDto[]>(
      await client.get("/api/problems/sigmoid/submissions", alice.cookie),
    );

    expect(list).toHaveLength(20);
    expect(list.map((s) => s.runtimeMs)).toEqual(Array.from({ length: 20 }, (_, i) => 24 - i));
    expect(list[0]).toEqual({
      id: expect.any(String),
      language: "python",
      verdict: "wrong_answer",
      passed: 1,
      total: 9,
      runtimeMs: 24,
      verified: true,
      createdAt: "2026-01-01T00:24:00.000Z",
    });
  });
});

describe("errors", () => {
  // Catches: anonymous callers spending judge compute or reading submissions.
  it.each([
    ["POST", "/api/problems/sigmoid/run"],
    ["POST", "/api/problems/sigmoid/submit"],
    ["GET", "/api/problems/sigmoid/submissions"],
  ])("%s %s refuses anonymous callers with 401", async (method, path) => {
    const res =
      method === "GET" ? await client.get(path) : await client.post(path, { code: SIGMOID_CODE });

    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ code: "AUTH_REQUIRED" });
    expect(requests).toEqual([]);
  });

  // Catches: running code for a problem that does not exist or was withdrawn.
  it.each([
    ["unknown", "no-such-problem"],
    ["archived", ARCHIVED_SLUG],
  ])("answers 404 for an %s slug on every route", async (_, slug) => {
    const { cookie } = await newUser();

    const responses = [
      await run(cookie, { code: SIGMOID_CODE }, slug),
      await submit(cookie, SIGMOID_CODE, slug),
      await client.get(`/api/problems/${slug}/submissions`, cookie),
    ];

    for (const res of responses) {
      expect(res.status).toBe(404);
      expect(await res.json()).toMatchObject({ code: "NOT_FOUND" });
    }
    expect(requests).toEqual([]);
  });

  // Catches: oversized or malformed bodies reaching the judge.
  it.each<[string, unknown, RegExp]>([
    ["empty code", { code: "" }, /code/],
    ["code over 64 KB", { code: "#".repeat(64 * 1024 + 1) }, /code: must be at most 65536 bytes/],
    ["code not a string", { code: 42 }, /code/],
    ["no testCases entries", { code: "x", testCases: [] }, /testCases/],
    [
      "too many testCases",
      { code: "x", testCases: Array.from({ length: 21 }, () => ({ inputs: { x: 1 } })) },
      /testCases/,
    ],
    [
      "a missing input key",
      { code: "x", testCases: [{ inputs: { x: 1 } }, { inputs: { y: 1 } }] },
      /testCases\.1: inputs must have exactly the keys x \(got y\)/,
    ],
    [
      "an extra input key",
      { code: "x", testCases: [{ inputs: { x: 1, y: 2 } }] },
      /testCases\.0: inputs must have exactly the keys x \(got x, y\)/,
    ],
    [
      "inputs over 64 KB",
      { code: "x", testCases: [{ inputs: { x: "a".repeat(64 * 1024) } }] },
      /inputs must be at most 65536 bytes/,
    ],
    [
      "an over-long case id",
      { code: "x", testCases: [{ id: "i".repeat(65), inputs: { x: 1 } }] },
      /id/,
    ],
  ])("rejects %s with 400 VALIDATION", async (_, body, message) => {
    const { cookie } = await newUser();

    const res = await run(cookie, body);

    expect(res.status).toBe(400);
    const json = (await res.json()) as { code: string; message: string };
    expect(json.code).toBe("VALIDATION");
    expect(json.message).toMatch(message);
    expect(requests).toEqual([]);
  });

  // Catches: a non-JSON body crashing the route as a 500.
  it("rejects a body that is not JSON with 400", async () => {
    const { cookie } = await newUser();

    const res = await buildApp(fakeJudge).request("/api/problems/sigmoid/run", {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: "{not json",
    });

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ code: "VALIDATION" });
  });

  describe("deeply nested inputs", () => {
    const nested = (depth: number) => "[".repeat(depth) + "]".repeat(depth);
    const runBody = (depth: number) =>
      `{"code":"x","testCases":[{"inputs":{"x":${nested(depth)}}}]}`;
    // Sent as text: building the 100k-deep body as an object would overflow the test itself.
    const postRaw = (cookie: string, path: string, body: string) =>
      buildApp(fakeJudge).request(path, {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body,
      });

    // Catches: recursion in validation or JSON.stringify overflowing the stack (a 500) on a
    // body that parses fine.
    it.each([
      ["a run with inputs 33 levels deep", "run", runBody(33)],
      ["a run with inputs 100k levels deep", "run", runBody(100_000)],
      ["a submit with a body 100k levels deep", "submit", `{"code":${nested(100_000)}}`],
    ])("rejects %s with 400 VALIDATION", async (_, route, body) => {
      const { cookie } = await newUser();

      const res = await postRaw(cookie, `/api/problems/sigmoid/${route}`, body);

      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({
        code: "VALIDATION",
        message: expect.stringContaining("at most 32 levels"),
      });
      expect(requests).toEqual([]);
    });

    // Catches: the depth limit counting the body's own nesting against the input.
    it("accepts inputs exactly 32 levels deep", async () => {
      const { cookie } = await newUser();

      const res = await postRaw(cookie, "/api/problems/sigmoid/run", runBody(32));

      expect(res.status).toBe(200);
    });
  });

  // Catches: a full judge queue surfacing as a crash instead of a retryable answer.
  it("answers 503 RATE_LIMITED when the judge is busy", async () => {
    const { cookie } = await newUser();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    respond = () => {
      throw new JudgeBusyError();
    };

    const res = await submit(cookie);

    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({
      status: "error",
      code: "RATE_LIMITED",
      message: "The judge is busy, try again in a moment",
    });
  });
});

describe("judge failures through the real client", () => {
  const JUDGE_URL = "http://judge.test";
  const healthBody = (sandbox: "docker" | "local-unsafe") => ({
    ok: true,
    docker: sandbox === "docker",
    runner_image: sandbox === "docker",
    sandbox,
  });

  /** An app whose judge client talks to `handler` instead of the network. */
  function appWithJudgeFetch(
    handler: (url: string, init?: RequestInit) => Response | Promise<Response>,
    refuseUnsafeSandbox = false,
  ) {
    const calls: string[] = [];
    const judge = createJudgeClient({
      url: JUDGE_URL,
      secret: "test-judge-secret-123",
      refuseUnsafeSandbox,
      fetch: async (input, init) => {
        calls.push(new URL(String(input)).pathname);
        return handler(String(input), init);
      },
    });
    return { c: authClient(buildApp(judge)), calls };
  }

  // Catches: an outage, a judge bug, a garbled body or answers for the wrong cases turning
  // into a crash, a hang or a fake verdict instead of a clean 502.
  it.each<[string, () => Response | Promise<Response>]>([
    ["unreachable", () => Promise.reject(new TypeError("fetch failed"))],
    ["answering 500", () => new Response("oops", { status: 500 })],
    ["answering 503 without busy", () => new Response("bad gateway", { status: 503 })],
    ["answering non-JSON", () => new Response("<html>", { status: 200 })],
    ["answering a malformed body", () => Response.json({ verdict: "accepted" })],
    [
      // An unbounded runtime would overflow the submission's int column as a 500.
      "answering a runtime past any time limit",
      () =>
        Response.json({
          verdict: "accepted",
          passed: 3,
          total: 3,
          runtime_ms: 600_001,
          cases: ["test-1", "test-2", "test-3"].map((id) => ({
            id,
            status: "passed",
            actual: 0.5,
            expected: 0.5,
            stdout: "",
            error: null,
            runtime_ms: 1,
          })),
          stderr: "",
        }),
    ],
    [
      "answering for other cases",
      () =>
        Response.json({
          verdict: "accepted",
          passed: 0,
          total: 0,
          runtime_ms: 0,
          cases: [],
          stderr: "",
        }),
    ],
  ])("answers 502 INTERNAL when the judge is %s", async (_, handler) => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const { c } = appWithJudgeFetch(handler);
    const { cookie } = await newUser(c);

    const res = await run(cookie, { code: SIGMOID_CODE }, "sigmoid", c);

    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({ status: "error", code: "INTERNAL" });
    expect(logged).toHaveBeenCalled();
  });

  // Catches: the judge's busy answer treated as an outage, so clients do not retry.
  it("maps the judge's 503 busy answer to 503 RATE_LIMITED", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { c } = appWithJudgeFetch(() => Response.json({ error: "busy" }, { status: 503 }));
    const { cookie } = await newUser(c);

    const res = await submit(cookie, SIGMOID_CODE, "sigmoid", c);

    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ code: "RATE_LIMITED" });
  });

  // Catches: production users' code executed by a judge with no isolation.
  it("refuses to run in production when the judge reports local-unsafe, checking once", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const { c, calls } = appWithJudgeFetch(() => Response.json(healthBody("local-unsafe")), true);
    const { cookie } = await newUser(c);

    const first = await run(cookie, { code: SIGMOID_CODE }, "sigmoid", c);
    const second = await submit(cookie, SIGMOID_CODE, "sigmoid", c);

    expect(first.status).toBe(502);
    expect(second.status).toBe(502);
    expect(calls).toEqual(["/health"]);
    expect(logged.mock.calls.flat().join(" ")).toContain("local-unsafe");
  });

  // Catches: the production check blocking a properly sandboxed judge, or skipping the secret.
  it("runs in production on a Docker-sandboxed judge, sending the secret", async () => {
    let secret: string | null = null;
    const { c, calls } = appWithJudgeFetch(async (url, init) => {
      if (url.endsWith("/health")) return Response.json(healthBody("docker"));
      secret = new Headers(init?.headers).get("x-judge-secret");
      return Response.json(judgeResult(JSON.parse(String(init?.body)) as JudgeExecuteRequest));
    }, true);
    const { cookie } = await newUser(c);

    const res = await run(cookie, { code: SIGMOID_CODE }, "sigmoid", c);

    expect(res.status).toBe(200);
    expect(calls).toEqual(["/health", "/execute"]);
    expect(secret).toBe("test-judge-secret-123");
  });
});

describe("rate limits", () => {
  // Catches: one user flooding the judge, a 429 without Retry-After, or one user's usage
  // blocking another.
  it("answers 429 RATE_LIMITED with Retry-After once a user exceeds the run limit", async () => {
    const c = authClient(
      buildApp(fakeJudge, { run: { max: 2, windowMs: 60_000 }, submit: GENEROUS_LIMITS.submit }),
    );
    const alice = await newUser(c);
    const bob = await newUser(c);

    expect((await run(alice.cookie, { code: SIGMOID_CODE }, "sigmoid", c)).status).toBe(200);
    expect((await run(alice.cookie, { code: SIGMOID_CODE }, "sigmoid", c)).status).toBe(200);
    const limited = await run(alice.cookie, { code: SIGMOID_CODE }, "sigmoid", c);

    expect(limited.status).toBe(429);
    expect(await limited.json()).toMatchObject({ code: "RATE_LIMITED" });
    const retryAfter = Number(limited.headers.get("retry-after"));
    expect(retryAfter).toBeGreaterThanOrEqual(1);
    expect(retryAfter).toBeLessThanOrEqual(60);
    expect(requests).toHaveLength(2);
    expect((await run(bob.cookie, { code: SIGMOID_CODE }, "sigmoid", c)).status).toBe(200);
    expect((await submit(alice.cookie, SIGMOID_CODE, "sigmoid", c)).status).toBe(200);
  });

  // Catches: a typo or a stale link using up the user's runs without reaching the judge.
  it("does not count requests refused with 400 or 404", async () => {
    const one = { max: 1, windowMs: 60_000 };
    const c = authClient(buildApp(fakeJudge, { run: one, submit: one }));
    const { cookie } = await newUser(c);

    expect((await run(cookie, { code: "" }, "sigmoid", c)).status).toBe(400);
    expect(
      (await run(cookie, { code: "x", testCases: [{ inputs: { y: 1 } }] }, "sigmoid", c)).status,
    ).toBe(400);
    expect((await run(cookie, { code: SIGMOID_CODE }, "no-such-problem", c)).status).toBe(404);
    expect((await submit(cookie, "", "sigmoid", c)).status).toBe(400);
    expect((await submit(cookie, SIGMOID_CODE, "no-such-problem", c)).status).toBe(404);

    expect((await run(cookie, { code: SIGMOID_CODE }, "sigmoid", c)).status).toBe(200);
    expect((await run(cookie, { code: SIGMOID_CODE }, "sigmoid", c)).status).toBe(429);
    expect((await submit(cookie, SIGMOID_CODE, "sigmoid", c)).status).toBe(200);
    expect((await submit(cookie, SIGMOID_CODE, "sigmoid", c)).status).toBe(429);
  });
});

// Keeps the archived fixture honest: the 404 test above relies on this problem existing.
it("has the archived fixture problem in the database", async () => {
  const rows = await db
    .select({ slug: problem.slug })
    .from(problem)
    .where(and(eq(problem.slug, ARCHIVED_SLUG), eq(problem.isArchived, true)));
  expect(rows).toHaveLength(1);
});
