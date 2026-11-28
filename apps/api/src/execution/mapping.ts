// Pure translation between stored problems, the judge contract and the HTTP DTOs.
// Invariant: a hidden case's inputs, expected and actual values, output and error never reach
// a DTO, and the reference solution is only ever sent to the judge.
import type {
  CaseResultDto,
  JudgeCase,
  JudgeExecuteRequest,
  JudgeExecuteResponse,
  RunResultDto,
} from "@tensordojo/shared";
import type { JsonValue } from "../db/schema/index.js";
import { JUDGE_LIMITS } from "./judge-client.js";

/** The judge's `stderr` when the trusted reference solution failed on the given inputs. */
export const JUDGE_REFERENCE_FAILED = "reference solution failed";

export const REFERENCE_FAILED_MESSAGE =
  "The reference solution could not handle this input. Check that it matches the input format " +
  "described in the statement.";
export const INTERNAL_ERROR_MESSAGE = "Something went wrong running your code. Please try again.";

/** Upper bound on the compile/import error text passed back to the user. */
export const MAX_STDERR_BYTES = 10 * 1024;
const TRUNCATION_NOTE = "\n... (truncated)";

export interface ProblemForJudge {
  functionName: string;
  referenceSolution: string;
  rtol: number;
  atol: number;
}

export interface StoredCase {
  caseKey: string;
  name: string;
  inputs: Record<string, JsonValue>;
  expected: JsonValue;
  isPublic: boolean;
}

export interface CustomCase {
  id?: string;
  inputs: Record<string, JsonValue>;
}

/** One case of a run: what the judge gets and how its result is labelled for the user. */
export interface PlannedCase {
  judge: JudgeCase;
  id: string;
  name: string;
  hidden: boolean;
}

/** Stored cases in order; hidden ones are numbered "Hidden test N" among themselves. */
export function planStoredCases(cases: StoredCase[]): PlannedCase[] {
  let hiddenCount = 0;
  return cases.map((c) => {
    const judge: JudgeCase = { id: c.caseKey, inputs: c.inputs, expected: c.expected };
    if (c.isPublic) return { judge, id: c.caseKey, name: c.name, hidden: false };
    hiddenCount += 1;
    return { judge, id: c.caseKey, name: `Hidden test ${hiddenCount}`, hidden: true };
  });
}

/**
 * The user's own inputs, without `expected`, so the judge computes it from the reference.
 * Judge ids are generated (the client's ids need not be unique); the client's id is echoed.
 */
export function planCustomCases(cases: CustomCase[]): PlannedCase[] {
  return cases.map((c, i) => {
    const judgeId = `custom-${i + 1}`;
    return {
      judge: { id: judgeId, inputs: c.inputs },
      id: c.id ?? judgeId,
      name: `Custom case ${i + 1}`,
      hidden: false,
    };
  });
}

export function buildJudgeRequest(
  problem: ProblemForJudge,
  code: string,
  planned: PlannedCase[],
): JudgeExecuteRequest {
  const needsReference = planned.some((p) => !("expected" in p.judge));
  return {
    language: "python",
    code,
    function_name: problem.functionName,
    cases: planned.map((p) => p.judge),
    ...(needsReference ? { reference_code: problem.referenceSolution } : {}),
    tolerance: { rtol: problem.rtol, atol: problem.atol },
    limits: JUDGE_LIMITS,
  };
}

export function isReferenceFailure(res: JudgeExecuteResponse): boolean {
  return res.verdict === "internal_error" && res.stderr === JUDGE_REFERENCE_FAILED;
}

/** Cuts `text` to at most `maxBytes` of UTF-8, never splitting a character. */
export function truncateUtf8(text: string, maxBytes: number): string {
  const bytes = Buffer.from(text, "utf8");
  if (bytes.length <= maxBytes) return text;
  // A partial character at the cut decodes to U+FFFD; drop it.
  return bytes.subarray(0, maxBytes).toString("utf8").replace(/�$/, "") + TRUNCATION_NOTE;
}

function notRunCase(p: PlannedCase): CaseResultDto {
  return {
    id: p.id,
    name: p.name,
    status: "not_run",
    inputs: p.judge.inputs,
    actual: null,
    expected: null,
    stdout: "",
    error: null,
    runtimeMs: 0,
    hidden: false,
  };
}

function caseResult(p: PlannedCase, r: JudgeExecuteResponse["cases"][number]): CaseResultDto {
  // Exception messages and printed output can echo a hidden case's inputs, so they go too.
  if (p.hidden) {
    return {
      id: p.id,
      name: p.name,
      status: r.status,
      inputs: null,
      actual: null,
      expected: null,
      stdout: "",
      error: null,
      runtimeMs: r.runtime_ms,
      hidden: true,
    };
  }
  return {
    id: p.id,
    name: p.name,
    status: r.status,
    inputs: p.judge.inputs,
    actual: r.actual,
    expected: r.expected,
    stdout: r.stdout,
    error: r.error,
    runtimeMs: r.runtime_ms,
    hidden: false,
  };
}

/**
 * The user-facing result of a judge run. The judge's results are matched to `planned` by id
 * (the client guarantees the same ids came back). For `internal_error`, the judge's stderr is
 * replaced: it is not the user's fault and its details are for the server log.
 */
export function toRunResult(planned: PlannedCase[], res: JudgeExecuteResponse): RunResultDto {
  if (isReferenceFailure(res)) {
    return {
      verdict: "internal_error",
      passed: 0,
      total: planned.length,
      runtimeMs: 0,
      cases: planned.map(notRunCase),
      stderr: REFERENCE_FAILED_MESSAGE,
    };
  }
  const byId = new Map(res.cases.map((r) => [r.id, r]));
  return {
    verdict: res.verdict,
    passed: res.passed,
    total: res.total,
    runtimeMs: res.runtime_ms,
    cases: planned.map((p) => caseResult(p, byId.get(p.judge.id)!)),
    stderr:
      res.verdict === "internal_error"
        ? INTERNAL_ERROR_MESSAGE
        : truncateUtf8(res.stderr, MAX_STDERR_BYTES),
  };
}

/** What a submission row keeps per case: never inputs, expected or actual values, or output. */
export interface SubmissionCaseDetail {
  caseKey: string;
  name: string;
  isPublic: boolean;
  status: CaseResultDto["status"];
  runtimeMs: number;
}

export function submissionDetails(
  planned: PlannedCase[],
  result: RunResultDto,
): SubmissionCaseDetail[] {
  return planned.map((p, i) => ({
    caseKey: p.judge.id,
    name: p.name,
    isPublic: !p.hidden,
    status: result.cases[i]!.status,
    runtimeMs: result.cases[i]!.runtimeMs,
  }));
}
