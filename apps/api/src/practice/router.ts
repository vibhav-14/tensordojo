import {
  fail,
  ok,
  type PracticeSubmissionDto,
  type PracticeSubmissionRequestDto,
  type PracticeTestsDto,
  type SubmissionSummaryDto,
} from "@tensordojo/shared";
import { and, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { runsIn } from "../catalogue/queries.js";
import { inUnfinishedContest, notHiddenByContest } from "../contests/visibility.js";
import type { Db } from "../db/index.js";
import { problem } from "../db/schema/index.js";
import type { AppEnv } from "../env.js";
import {
  countSubmissionsSince,
  findExecutableProblem,
  findTestCases,
  listSubmissions,
  recordSubmission,
} from "../execution/queries.js";
import { codeSchema, limitBody, parseBody } from "../execution/request.js";
import { cacheByViewer } from "../middleware/public-cache.js";
import { requireUser } from "../middleware/session.js";

// Short, because a problem's tests close when a contest that uses it is announced.
const TESTS_MAX_AGE_SECONDS = 60;
const MAX_CASES = 200;
const MAX_RUNTIME_MS = 60_000;
/** Submissions a user may store in a minute; each keeps up to 64 KB of code. */
const MAX_PER_MINUTE = 10;
const MINUTE_MS = 60_000;

const submissionSchema: z.ZodType<PracticeSubmissionRequestDto> = z.object({
  code: codeSchema,
  verdict: z.enum([
    "accepted",
    "wrong_answer",
    "runtime_error",
    "time_limit_exceeded",
    "memory_limit_exceeded",
    "compile_error",
  ]),
  cases: z
    .array(
      z.object({
        id: z.string().max(100),
        status: z.enum(["passed", "failed", "error", "not_run"]),
        runtimeMs: z.number().int().min(0).max(MAX_RUNTIME_MS),
      }),
    )
    .min(1)
    .max(MAX_CASES),
});

/** The function problem behind `:slug` when browsers may run it, else the response saying why not. */
async function findPractice(db: Db, slug: string, now: Date) {
  const [row] = await db
    .select({
      id: problem.id,
      kind: problem.kind,
      functionMetadata: problem.functionMetadata,
      referenceSolution: problem.referenceSolution,
      rtol: problem.rtol,
      atol: problem.atol,
      inContest: sql<boolean>`${inUnfinishedContest(db, now)}`,
    })
    .from(problem)
    .where(and(eq(problem.slug, slug), eq(problem.isArchived, false), notHiddenByContest(db, now)));
  if (!row) return fail("Problem not found", "NOT_FOUND", 404);
  if (runsIn(row.kind, row.inContest) !== "browser") {
    return fail("This problem now runs on our server. Try again.", "VALIDATION", 409);
  }
  return { ...row, functionName: row.functionMetadata!.name };
}

/**
 * Practice in the learner's own browser, mounted under /api:
 *  - GET  /problems/:slug/tests     everything needed to run a function problem there;
 *  - POST /problems/:slug/practice  stores a result the browser worked out, as not verified;
 *  - GET  /problems/:slug/submissions  the caller's latest submissions, judged ones included,
 *                                   newest first.
 * Anyone can send a made-up result. It only marks their own progress: the leaderboard and the
 * contests count what the judge checked. The first two refuse a problem of a contest that has not ended.
 */
export const practiceRouter = new Hono<AppEnv>()
  .get("/problems/:slug/tests", cacheByViewer(TESTS_MAX_AGE_SECONDS), async (c) => {
    const found = await findPractice(c.get("db"), c.req.param("slug"), c.get("clock")());
    if (found instanceof Response) return found;
    const cases = await findTestCases(c.get("db"), found.id, { includeHidden: true });
    return ok<PracticeTestsDto>({
      functionName: found.functionName,
      referenceSolution: found.referenceSolution,
      tolerance: { rtol: found.rtol, atol: found.atol },
      cases: cases.map(({ caseKey, name, inputs, expected, isPublic }) => ({
        id: caseKey,
        name,
        inputs,
        expected,
        isPublic,
      })),
    });
  })
  .post("/problems/:slug/practice", requireUser, limitBody, async (c) => {
    const body = await parseBody(c, submissionSchema);
    if (body instanceof Response) return body;
    const found = await findPractice(c.get("db"), c.req.param("slug"), c.get("clock")());
    if (found instanceof Response) return found;
    const db = c.get("db");
    const stored = await findTestCases(db, found.id, { includeHidden: true });
    if (
      stored.length !== body.cases.length ||
      stored.some(({ caseKey }, i) => caseKey !== body.cases[i]!.id)
    ) {
      return fail("This problem's tests have changed. Try again.", "VALIDATION", 409);
    }
    const passed = body.cases.filter(({ status }) => status === "passed").length;
    if ((body.verdict === "accepted") !== (passed === stored.length)) {
      return fail("Invalid request: verdict does not match the cases", "VALIDATION", 400);
    }
    const userId = c.get("user").id;
    const since = new Date(c.get("clock")().getTime() - MINUTE_MS);
    if ((await countSubmissionsSince(db, userId, since)) >= MAX_PER_MINUTE) {
      const res = fail("Too many submissions. Try again in a minute.", "RATE_LIMITED", 429);
      res.headers.set("Retry-After", String(MINUTE_MS / 1000));
      return res;
    }
    const recorded = await recordSubmission(db, {
      userId,
      problemId: found.id,
      code: body.code,
      language: "python",
      verdict: body.verdict,
      passed,
      total: stored.length,
      runtimeMs: body.cases.reduce((sum, { runtimeMs }) => sum + runtimeMs, 0),
      details: stored.map(({ caseKey, name, isPublic }, i) => {
        const { status, runtimeMs } = body.cases[i]!;
        return { caseKey, name, isPublic, status, runtimeMs };
      }),
      verified: false,
    });
    return ok<PracticeSubmissionDto>(recorded);
  })
  .get("/problems/:slug/submissions", requireUser, async (c) => {
    const db = c.get("db");
    const found = await findExecutableProblem(db, c.req.param("slug"), c.get("clock")());
    if (!found) return fail("Problem not found", "NOT_FOUND", 404);
    return ok<SubmissionSummaryDto[]>(await listSubmissions(db, c.get("user").id, found.id));
  });
