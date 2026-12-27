import type {
  ProgrammingLanguage,
  SubmissionSummaryDto,
  SubmissionVerdict,
} from "@tensordojo/shared";
import { and, asc, count, desc, eq, gt, isNull, sql } from "drizzle-orm";
import type { Db } from "../db/index.js";
import { problem, solved, submission, testCase, user } from "../db/schema/index.js";
import { notHiddenByContest } from "../contests/visibility.js";
import type { ProblemForJudge, StoredCase, SubmissionCaseDetail } from "./mapping.js";

export const SUBMISSION_HISTORY_LIMIT = 20;

/** A problem ready to run: what the judge needs, plus its id and (function problems) parameters. */
export type ExecutableProblem = ProblemForJudge & {
  id: string;
  /** The function's parameter names; empty for a program problem. */
  parameterNames: string[];
};

/**
 * A non-archived problem, not hidden by a contest at `now`, with what the judge needs, or null
 * when there is none.
 */
export async function findExecutableProblem(
  db: Db,
  slug: string,
  now: Date,
): Promise<ExecutableProblem | null> {
  const [row] = await db
    .select({
      id: problem.id,
      kind: problem.kind,
      functionMetadata: problem.functionMetadata,
      program: problem.program,
      referenceSolution: problem.referenceSolution,
      rtol: problem.rtol,
      atol: problem.atol,
    })
    .from(problem)
    .where(and(eq(problem.slug, slug), eq(problem.isArchived, false), notHiddenByContest(db, now)));
  if (!row) return null;
  // The problem_kind_fields check keeps program (or functionMetadata) set for its kind.
  if (row.kind === "program") {
    return {
      id: row.id,
      kind: "program",
      program: row.program!,
      parameterNames: [],
      rtol: row.rtol,
      atol: row.atol,
    };
  }
  const fn = row.functionMetadata!;
  return {
    id: row.id,
    kind: "function",
    functionName: fn.name,
    parameterNames: fn.parameters.map((p) => p.name),
    referenceSolution: row.referenceSolution,
    rtol: row.rtol,
    atol: row.atol,
  };
}

/**
 * The problem's test cases, public ones first, each group in authored order; only public ones
 * unless `includeHidden`. Public-first means no judge call ever runs a hidden case before a
 * public one whose output is shown.
 */
export async function findTestCases(
  db: Db,
  problemId: string,
  { includeHidden }: { includeHidden: boolean },
): Promise<StoredCase[]> {
  const ofProblem = eq(testCase.problemId, problemId);
  return db
    .select({
      caseKey: testCase.caseKey,
      name: testCase.name,
      inputs: testCase.inputs,
      expected: testCase.expected,
      isPublic: testCase.isPublic,
    })
    .from(testCase)
    .where(includeHidden ? ofProblem : and(ofProblem, eq(testCase.isPublic, true)))
    .orderBy(desc(testCase.isPublic), asc(testCase.position));
}

export interface NewSubmission {
  userId: string;
  problemId: string;
  code: string;
  language: ProgrammingLanguage;
  verdict: SubmissionVerdict;
  passed: number;
  total: number;
  runtimeMs: number;
  details: SubmissionCaseDetail[];
  /** Whether the judge checked it, rather than the learner's browser. */
  verified: boolean;
}

/**
 * Stores a graded submission and, when accepted, marks the problem solved, in one transaction.
 * `firstSolve` is true only when this call created the solved row; a concurrent accepted
 * submission waits on the row's key and then inserts nothing, keeping `first_solved_at`. The
 * first verified solve of an already solved problem sets `verified_at`.
 */
export async function recordSubmission(
  db: Db,
  s: NewSubmission,
): Promise<{ submissionId: string; firstSolve: boolean }> {
  return db.transaction(async (tx) => {
    const [row] = await tx.insert(submission).values(s).returning({ id: submission.id });
    let firstSolve = false;
    if (s.verdict === "accepted") {
      const created = await tx
        .insert(solved)
        .values({
          userId: s.userId,
          problemId: s.problemId,
          verifiedAt: s.verified ? sql`now()` : null,
        })
        .onConflictDoNothing()
        .returning({ userId: solved.userId });
      firstSolve = created.length > 0;
      if (!firstSolve && s.verified) {
        await tx
          .update(solved)
          .set({ verifiedAt: sql`now()` })
          .where(
            and(
              eq(solved.userId, s.userId),
              eq(solved.problemId, s.problemId),
              isNull(solved.verifiedAt),
            ),
          );
      }
    }
    return { submissionId: row!.id, firstSolve };
  });
}

/** The user's latest submissions for a problem, newest first. */
export async function listSubmissions(
  db: Db,
  userId: string,
  problemId: string,
): Promise<SubmissionSummaryDto[]> {
  const rows = await db
    .select({
      id: submission.id,
      language: submission.language,
      verdict: submission.verdict,
      passed: submission.passed,
      total: submission.total,
      runtimeMs: submission.runtimeMs,
      verified: submission.verified,
      createdAt: submission.createdAt,
    })
    .from(submission)
    .where(and(eq(submission.userId, userId), eq(submission.problemId, problemId)))
    .orderBy(desc(submission.createdAt))
    .limit(SUBMISSION_HISTORY_LIMIT);
  return rows.map((r) => ({
    id: r.id,
    language: r.language,
    verdict: r.verdict,
    passed: r.passed,
    total: r.total,
    runtimeMs: r.runtimeMs ?? 0,
    verified: r.verified,
    createdAt: r.createdAt.toISOString(),
  }));
}

/**
 * Stores the submission like recordSubmission, or returns null when the user already has `max`
 * since `since`. Requests of one user take turns, on whichever copy of the API they arrive.
 */
export async function recordSubmissionWithin(
  db: Db,
  s: NewSubmission,
  { max, since }: { max: number; since: Date },
): Promise<{ submissionId: string; firstSolve: boolean } | null> {
  return db.transaction(async (tx) => {
    await tx.select({ id: user.id }).from(user).where(eq(user.id, s.userId)).for("no key update");
    const [row] = await tx
      .select({ n: count() })
      .from(submission)
      .where(and(eq(submission.userId, s.userId), gt(submission.createdAt, since)));
    return row!.n < max ? recordSubmission(tx, s) : null;
  });
}
