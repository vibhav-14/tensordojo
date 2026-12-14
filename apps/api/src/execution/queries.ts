import type {
  ProgrammingLanguage,
  SubmissionSummaryDto,
  SubmissionVerdict,
} from "@tensordojo/shared";
import { and, asc, desc, eq } from "drizzle-orm";
import type { Db } from "../db/index.js";
import { problem, solved, submission, testCase } from "../db/schema/index.js";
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
}

/**
 * Stores a graded submission and, when accepted, marks the problem solved, in one transaction.
 * `firstSolve` is true only when this call created the solved row; a concurrent accepted
 * submission waits on the row's key and then inserts nothing, keeping `first_solved_at`.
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
        .values({ userId: s.userId, problemId: s.problemId })
        .onConflictDoNothing()
        .returning({ userId: solved.userId });
      firstSolve = created.length > 0;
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
    createdAt: r.createdAt.toISOString(),
  }));
}
