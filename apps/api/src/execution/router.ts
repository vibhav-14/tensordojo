import {
  fail,
  ok,
  type JudgeExecuteRequest,
  type JudgeExecuteResponse,
  type ProgrammingLanguage,
  type RunResultDto,
  type SubmitResultDto,
} from "@tensordojo/shared";
import type { Context } from "hono";
import { Hono } from "hono";
import { z } from "zod";
import type { Db } from "../db/index.js";
import type { AppEnv } from "../env.js";
import { requireUser } from "../middleware/session.js";
import {
  JUDGE_TIMEOUT_MS,
  JudgeBusyError,
  JudgeUnavailableError,
  NoJudgeError,
  type JudgeClient,
} from "./judge-client.js";
import {
  COMPILE_PROBE,
  PROGRAM_COMPILE_PROBE,
  buildJudgeRequest,
  probeOutcome,
  isReferenceFailure,
  planCustomCases,
  planStoredCases,
  problemLanguages,
  programCallBudgetMs,
  submissionDetails,
  toRunResult,
  toSubmitResult,
  type CustomCase,
  type PlannedCase,
} from "./mapping.js";
import {
  findExecutableProblem,
  findTestCases,
  recordSubmission,
  type ExecutableProblem,
} from "./queries.js";
import { createRateLimiter, type RateLimit, type RateLimiter } from "./rate-limit.js";
import {
  MAX_INPUTS_BYTES,
  byteLength,
  codeSchema,
  invalid,
  limitBody,
  parseBody,
} from "./request.js";

const MAX_CUSTOM_CASES = 20;
const MAX_CASE_ID_LENGTH = 64;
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
const NO_JUDGE_MESSAGE = "This site has no judge at the moment, so this code cannot be checked.";
const languageSchema = z.enum(["python", "cpp"]).optional();

const runBodySchema = z.object({
  code: codeSchema,
  language: languageSchema,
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

const submitBodySchema = z.object({ code: codeSchema, language: languageSchema });

/**
 * The language to run `problem` in: the one asked for, or the problem's first language when
 * none is; a 400 when the problem does not offer it.
 */
function chooseLanguage(
  problem: ExecutableProblem,
  asked: ProgrammingLanguage | undefined,
): ProgrammingLanguage | Response {
  const offered = problemLanguages(problem);
  const language = asked ?? offered[0]!;
  if (offered.includes(language)) return language;
  return invalid(
    `language: ${language} is not offered for this problem (choose ${offered.join(" or ")})`,
  );
}

/**
 * Counts one request for `userId` and returns when it was counted (to refund it exactly), or
 * once the window is full, a 429 with Retry-After.
 */
function takeSlot(limiter: RateLimiter, userId: string): number | Response {
  const result = limiter.take(userId);
  if (result.ok) return result.at;
  const res = fail(
    `Too many requests. Try again in ${result.retryAfterSeconds} s.`,
    "RATE_LIMITED",
    429,
  );
  res.headers.set("Retry-After", String(result.retryAfterSeconds));
  return res;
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

/**
 * How long a submit may take: JUDGE_TIMEOUT_MS, or for a program problem at least the judge's
 * budget for both of its calls (public cases, or the compile probe, then hidden cases).
 */
export function submitBudgetMs(
  problem: ExecutableProblem,
  language: ProgrammingLanguage,
  visibleCount: number,
  hiddenCount: number,
): number {
  if (problem.kind !== "program") return JUDGE_TIMEOUT_MS;
  const call = (count: number) => programCallBudgetMs(problem.program, language, count);
  return Math.max(JUDGE_TIMEOUT_MS, call(Math.max(visibleCount, 1)) + call(hiddenCount));
}

const problemNotFound = () => fail("Problem not found", "NOT_FOUND", 404);

interface JudgeCall {
  /** Aborts the call: the client disconnected, or the request's deadline passed. */
  signal: AbortSignal;
  /** The request's own deadline, when it has one (part of `signal`). */
  deadline?: AbortSignal;
  /**
   * Gives the attempt back: called when the judge was too busy to run anything, when there is
   * no judge, or when the request's deadline cut the call short (the user did not get a verdict).
   */
  refund: () => void;
}

/**
 * Runs `req` on the judge and logs what the user does not see. Judge failures become error
 * responses: busy is 503 RATE_LIMITED, no judge on this site is 503 UNAVAILABLE, anything else
 * 502 INTERNAL with a generic message.
 */
async function judgeOrFail(
  c: Context,
  judge: JudgeClient,
  req: JudgeExecuteRequest,
  { signal, deadline, refund }: JudgeCall,
): Promise<JudgeExecuteResponse | Response> {
  const route = `${c.req.method} ${c.req.path}`;
  let res: JudgeExecuteResponse;
  try {
    res = await judge.execute(req, { signal });
  } catch (err) {
    if (err instanceof JudgeBusyError) {
      console.warn(`judge busy on ${route}`);
      refund();
      return fail(JUDGE_BUSY_MESSAGE, "RATE_LIMITED", 503);
    }
    if (err instanceof NoJudgeError) {
      refund();
      return fail(NO_JUDGE_MESSAGE, "UNAVAILABLE", 503);
    }
    if (err instanceof JudgeUnavailableError) {
      console.error(`judge unavailable on ${route}`, err);
      if (deadline?.aborted) refund();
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

/** The cases of a run: the problem's public cases, or the caller's own inputs. */
async function plannedRunCases(
  db: Db,
  problem: ExecutableProblem,
  testCases: CustomCase[] | undefined,
): Promise<PlannedCase[] | Response> {
  if (testCases === undefined) {
    const stored = await findTestCases(db, problem.id, { includeHidden: false });
    return planStoredCases(stored, problem.kind).visible;
  }
  if (problem.kind === "program") {
    return invalid("testCases: custom inputs are only supported for function problems");
  }
  const keysError = inputKeysError(testCases, problem.parameterNames);
  if (keysError) return invalid(keysError);
  return planCustomCases(testCases);
}

export interface ExecutionDeps {
  judge: JudgeClient;
  rateLimits?: ExecutionRateLimits;
  /**
   * One deadline for a whole submit, both judge calls included. By default JUDGE_TIMEOUT_MS, or
   * for a program problem at least the judge's budget for its two calls (tests shorten it).
   */
  submitDeadlineMs?: number;
}

/**
 * Running code, mounted under /api. Every route needs a signed-in user, since a run costs
 * judge compute. Both take an optional `language`, checked against the problem's languages
 * (function problems: python only; default: the problem's first). A run or submit counts against the user's rate limit only once its body and
 * problem are valid, just before the judge is called, and is given back if the judge was busy.
 *  - POST /problems/:slug/run          the public cases, or the caller's own inputs graded
 *                                      against the reference solution (function problems);
 *  - POST /problems/:slug/submit       every case, hidden ones reduced to a status; stores a
 *                                      submission.
 */
export function executionRouter({
  judge,
  rateLimits = DEFAULT_RATE_LIMITS,
  submitDeadlineMs,
}: ExecutionDeps): Hono<AppEnv> {
  const runLimiter = createRateLimiter(rateLimits.run);
  const submitLimiter = createRateLimiter(rateLimits.submit);
  const router = new Hono<AppEnv>();

  router.post("/problems/:slug/run", requireUser, limitBody, async (c) => {
    const body = await parseBody(c, runBodySchema);
    if (body instanceof Response) return body;
    const db = c.get("db");
    const problem = await findExecutableProblem(db, c.req.param("slug"), c.get("clock")());
    if (!problem) return problemNotFound();
    const language = chooseLanguage(problem, body.language);
    if (language instanceof Response) return language;
    const planned = await plannedRunCases(db, problem, body.testCases);
    if (planned instanceof Response) return planned;
    const userId = c.get("user").id;
    const slot = takeSlot(runLimiter, userId);
    if (slot instanceof Response) return slot;

    const request = buildJudgeRequest(problem, body.code, planned, language);
    const judged = await judgeOrFail(c, judge, request, {
      signal: c.req.raw.signal,
      refund: () => runLimiter.refund(userId, slot),
    });
    if (judged instanceof Response) return judged;
    return ok<RunResultDto>(toRunResult(planned, judged));
  });

  router.post("/problems/:slug/submit", requireUser, limitBody, async (c) => {
    const body = await parseBody(c, submitBodySchema);
    if (body instanceof Response) return body;
    const db = c.get("db");
    const problem = await findExecutableProblem(db, c.req.param("slug"), c.get("clock")());
    if (!problem) return problemNotFound();
    const language = chooseLanguage(problem, body.language);
    if (language instanceof Response) return language;
    const { visible, hidden } = planStoredCases(
      await findTestCases(db, problem.id, { includeHidden: true }),
      problem.kind,
    );
    const userId = c.get("user").id;
    const slot = takeSlot(submitLimiter, userId);
    if (slot instanceof Response) return slot;
    const deadline = AbortSignal.timeout(
      submitDeadlineMs ?? submitBudgetMs(problem, language, visible.length, hidden.length),
    );
    const call: JudgeCall = {
      signal: AbortSignal.any([c.req.raw.signal, deadline]),
      deadline,
      refund: () => submitLimiter.refund(userId, slot),
    };

    // Two judge calls, so hidden inputs never share a sandbox with anything shown to the user.
    // Without public cases the first call is a compile probe, used only for a compile error.
    const probe = problem.kind === "program" ? PROGRAM_COMPILE_PROBE : COMPILE_PROBE;
    const first = visible.length > 0 ? visible : probe;
    const judged = await judgeOrFail(
      c,
      judge,
      buildJudgeRequest(problem, body.code, first, language),
      call,
    );
    if (judged instanceof Response) return judged;
    const firstRun = toRunResult(first, judged);
    const visibleRun = visible.length > 0 ? firstRun : probeOutcome(firstRun);
    // A compile error depends on the code alone, so the hidden run would end the same way.
    const skipHidden =
      visibleRun?.verdict === "compile_error" || visibleRun?.verdict === "internal_error";
    let hiddenRun: JudgeExecuteResponse | null = null;
    if (hidden.length > 0 && !skipHidden) {
      const judgedHidden = await judgeOrFail(
        c,
        judge,
        buildJudgeRequest(problem, body.code, hidden, language),
        call,
      );
      if (judgedHidden instanceof Response) return judgedHidden;
      hiddenRun = judgedHidden;
    }
    const result = toSubmitResult(visibleRun, hidden, hiddenRun, problem.kind);

    // A judge-side failure is not the user's attempt: nothing is stored, so there is no id.
    // SubmitResultDto.submissionId is a plain string, hence "" rather than null.
    if (result.verdict === "internal_error") {
      return ok<SubmitResultDto>({ ...result, submissionId: "", firstSolve: false });
    }
    const recorded = await recordSubmission(db, {
      userId: c.get("user").id,
      problemId: problem.id,
      code: body.code,
      language,
      verdict: result.verdict,
      passed: result.passed,
      total: result.total,
      runtimeMs: result.runtimeMs,
      details: submissionDetails(visible, hidden, result),
      verified: true,
    });
    return ok<SubmitResultDto>({ ...result, ...recorded });
  });

  return router;
}
