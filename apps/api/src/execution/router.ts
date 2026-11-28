import {
  fail,
  ok,
  type JudgeExecuteRequest,
  type JudgeExecuteResponse,
  type RunResultDto,
  type SubmissionSummaryDto,
  type SubmitResultDto,
} from "@tensordojo/shared";
import type { Context } from "hono";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { createMiddleware } from "hono/factory";
import { z } from "zod";
import type { Db } from "../db/index.js";
import type { AppEnv, SessionUser } from "../env.js";
import { requireUser } from "../middleware/session.js";
import { JudgeBusyError, JudgeUnavailableError, type JudgeClient } from "./judge-client.js";
import {
  buildJudgeRequest,
  isReferenceFailure,
  planCustomCases,
  planStoredCases,
  submissionDetails,
  toRunResult,
  type CustomCase,
  type PlannedCase,
} from "./mapping.js";
import {
  findExecutableProblem,
  findTestCases,
  listSubmissions,
  recordSubmission,
  type ExecutableProblem,
} from "./queries.js";
import { createRateLimiter, type RateLimit, type RateLimiter } from "./rate-limit.js";

const MAX_CODE_BYTES = 64 * 1024;
const MAX_CUSTOM_CASES = 20;
const MAX_CASE_ID_LENGTH = 64;
const MAX_INPUTS_BYTES = 64 * 1024;
// Room for the largest valid body (code plus inputs, JSON-escaped); larger ones are not read.
const MAX_BODY_BYTES = 4 * (MAX_CODE_BYTES + MAX_INPUTS_BYTES);
const MINUTE_MS = 60_000;

export interface ExecutionRateLimits {
  run: RateLimit;
  submit: RateLimit;
}

export const DEFAULT_RATE_LIMITS: ExecutionRateLimits = {
  run: { max: 10, windowMs: MINUTE_MS },
  submit: { max: 5, windowMs: MINUTE_MS },
};

const JUDGE_BUSY_MESSAGE = "The judge is busy, try again in a moment";
const JUDGE_UNAVAILABLE_MESSAGE = "The judge is unavailable right now. Please try again shortly.";

const byteLength = (s: string) => Buffer.byteLength(s, "utf8");

const codeSchema = z
  .string()
  .min(1, "must not be empty")
  .refine((code) => byteLength(code) <= MAX_CODE_BYTES, `must be at most ${MAX_CODE_BYTES} bytes`);

const runBodySchema = z.object({
  code: codeSchema,
  testCases: z
    .array(
      z.object({
        id: z.string().min(1).max(MAX_CASE_ID_LENGTH).optional(),
        inputs: z.record(z.string(), z.json()),
      }),
    )
    .min(1)
    .max(MAX_CUSTOM_CASES)
    .refine(
      (cases) => byteLength(JSON.stringify(cases.map((c) => c.inputs))) <= MAX_INPUTS_BYTES,
      `inputs must be at most ${MAX_INPUTS_BYTES} bytes of JSON in total`,
    )
    .optional(),
});

const submitBodySchema = z.object({ code: codeSchema });

type AuthedEnv = AppEnv & { Variables: { user: SessionUser } };

function rateLimited(limiter: RateLimiter) {
  return createMiddleware<AuthedEnv>(async (c, next) => {
    const result = limiter.take(c.get("user").id);
    if (!result.ok) {
      const res = fail(
        `Too many requests. Try again in ${result.retryAfterSeconds} s.`,
        "RATE_LIMITED",
        429,
      );
      res.headers.set("Retry-After", String(result.retryAfterSeconds));
      return res;
    }
    await next();
  });
}

const limitBody = bodyLimit({
  maxSize: MAX_BODY_BYTES,
  onError: () => fail("Request body is too large", "VALIDATION", 413),
});

async function parseBody<T>(c: Context, schema: z.ZodType<T>): Promise<T | Response> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    return fail("Request body must be JSON", "VALIDATION", 400);
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`);
    return fail(`Invalid request: ${issues.join("; ")}`, "VALIDATION", 400);
  }
  return parsed.data;
}

/** A message naming the first custom case whose input keys differ from the parameters. */
function inputKeysError(cases: CustomCase[], parameterNames: string[]): string | null {
  const wanted = [...parameterNames].sort();
  for (const [i, c] of cases.entries()) {
    const got = Object.keys(c.inputs).sort();
    if (got.length !== wanted.length || got.some((k, j) => k !== wanted[j])) {
      return (
        `testCases.${i}: inputs must have exactly the keys ${wanted.join(", ")}` +
        ` (got ${got.length > 0 ? got.join(", ") : "none"})`
      );
    }
  }
  return null;
}

const problemNotFound = () => fail("Problem not found", "NOT_FOUND", 404);

/**
 * Runs `req` on the judge and logs what the user does not see. Judge failures become error
 * responses: busy is 503 RATE_LIMITED, anything else 502 INTERNAL with a generic message.
 */
async function judgeOrFail(
  c: Context,
  judge: JudgeClient,
  req: JudgeExecuteRequest,
): Promise<JudgeExecuteResponse | Response> {
  const route = `${c.req.method} ${c.req.path}`;
  let res: JudgeExecuteResponse;
  try {
    res = await judge.execute(req, { signal: c.req.raw.signal });
  } catch (err) {
    if (err instanceof JudgeBusyError) {
      console.warn(`judge busy on ${route}`);
      return fail(JUDGE_BUSY_MESSAGE, "RATE_LIMITED", 503);
    }
    if (err instanceof JudgeUnavailableError) {
      console.error(`judge unavailable on ${route}`, err);
      return fail(JUDGE_UNAVAILABLE_MESSAGE, "INTERNAL", 502);
    }
    throw err;
  }
  if (isReferenceFailure(res)) {
    console.warn(`reference solution failed on custom input on ${route}`);
  } else if (res.verdict === "internal_error") {
    console.error(`judge internal_error on ${route}: ${res.stderr}`);
  }
  return res;
}

async function plannedRunCases(
  db: Db,
  problem: ExecutableProblem,
  testCases: CustomCase[] | undefined,
): Promise<PlannedCase[] | Response> {
  if (testCases === undefined) {
    return planStoredCases(await findTestCases(db, problem.id, { includeHidden: false }));
  }
  const keysError = inputKeysError(testCases, problem.parameterNames);
  if (keysError) return fail(`Invalid request: ${keysError}`, "VALIDATION", 400);
  return planCustomCases(testCases);
}

export interface ExecutionDeps {
  judge: JudgeClient;
  rateLimits?: ExecutionRateLimits;
}

/**
 * Running code, mounted under /api. Every route needs a signed-in user, since a run costs
 * judge compute:
 *  - POST /problems/:slug/run          the public cases, or the caller's own inputs graded
 *                                      against the reference solution;
 *  - POST /problems/:slug/submit       every case, hidden ones redacted; stores a submission;
 *  - GET  /problems/:slug/submissions  the caller's latest submissions, newest first.
 */
export function executionRouter({
  judge,
  rateLimits = DEFAULT_RATE_LIMITS,
}: ExecutionDeps): Hono<AppEnv> {
  const runLimiter = createRateLimiter(rateLimits.run);
  const submitLimiter = createRateLimiter(rateLimits.submit);
  const router = new Hono<AppEnv>();

  router.post("/problems/:slug/run", requireUser, rateLimited(runLimiter), limitBody, async (c) => {
    const body = await parseBody(c, runBodySchema);
    if (body instanceof Response) return body;
    const db = c.get("db");
    const problem = await findExecutableProblem(db, c.req.param("slug"));
    if (!problem) return problemNotFound();
    const planned = await plannedRunCases(db, problem, body.testCases);
    if (planned instanceof Response) return planned;

    const judged = await judgeOrFail(c, judge, buildJudgeRequest(problem, body.code, planned));
    if (judged instanceof Response) return judged;
    return ok<RunResultDto>(toRunResult(planned, judged));
  });

  router.post(
    "/problems/:slug/submit",
    requireUser,
    rateLimited(submitLimiter),
    limitBody,
    async (c) => {
      const body = await parseBody(c, submitBodySchema);
      if (body instanceof Response) return body;
      const db = c.get("db");
      const problem = await findExecutableProblem(db, c.req.param("slug"));
      if (!problem) return problemNotFound();
      const planned = planStoredCases(await findTestCases(db, problem.id, { includeHidden: true }));

      const judged = await judgeOrFail(c, judge, buildJudgeRequest(problem, body.code, planned));
      if (judged instanceof Response) return judged;
      const result = toRunResult(planned, judged);
      // A judge-side failure is not the user's attempt: nothing is stored and no id exists.
      if (result.verdict === "internal_error") {
        return ok<SubmitResultDto>({ ...result, submissionId: "", firstSolve: false });
      }
      const recorded = await recordSubmission(db, {
        userId: c.get("user").id,
        problemId: problem.id,
        code: body.code,
        verdict: result.verdict,
        passed: result.passed,
        total: result.total,
        runtimeMs: result.runtimeMs,
        details: submissionDetails(planned, result),
      });
      return ok<SubmitResultDto>({ ...result, ...recorded });
    },
  );

  router.get("/problems/:slug/submissions", requireUser, async (c) => {
    const db = c.get("db");
    const problem = await findExecutableProblem(db, c.req.param("slug"));
    if (!problem) return problemNotFound();
    return ok<SubmissionSummaryDto[]>(await listSubmissions(db, c.get("user").id, problem.id));
  });

  return router;
}
