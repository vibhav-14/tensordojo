// Pure translation between stored problems, the judge contract and the HTTP DTOs.
// Invariant: no DTO carries a hidden case's inputs or expected value, or any text or value
// produced by a run that had hidden inputs; the reference solution only goes to the judge.
import type {
  CaseResultDto,
  SubmissionVerdict,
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
}

/**
 * Stored cases split into the ones shown in full and the hidden ones. Hidden cases get a
 * placeholder id and name ("hidden-N", "Hidden test N"); their case key stays in `judge.id`,
 * which never reaches a DTO. Each list keeps the order it is given in.
 */
export function planStoredCases(cases: StoredCase[]): {
  visible: PlannedCase[];
  hidden: PlannedCase[];
} {
  const judge = (c: StoredCase): JudgeCase => ({
    id: c.caseKey,
    inputs: c.inputs,
    expected: c.expected,
  });
  return {
    visible: cases
      .filter((c) => c.isPublic)
      .map((c) => ({ judge: judge(c), id: c.caseKey, name: c.name })),
    hidden: cases
      .filter((c) => !c.isPublic)
      .map((c, i) => ({ judge: judge(c), id: `hidden-${i + 1}`, name: `Hidden test ${i + 1}` })),
  };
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
  return (
    bytes
      .subarray(0, maxBytes)
      .toString("utf8")
      .replace(/\uFFFD$/, "") + TRUNCATION_NOTE
  );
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
 * The user-facing result of a judge run of cases the user may see in full (never hidden ones:
 * see toSubmitResult). The judge's results are matched to `planned` by id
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

// Hidden cases run in a judge call of their own, so no text from that run is ever shown:
// code can read every input in its sandbox (even at import time, through the harness's
// frames) and copy them into any output, stderr, error message or return value.
//
// Order of precedence the judge uses to pick a run's verdict; two runs combine to the first.
const VERDICT_PRECEDENCE: SubmissionVerdict[] = [
  "internal_error",
  "compile_error",
  "time_limit_exceeded",
  "memory_limit_exceeded",
  "runtime_error",
  "wrong_answer",
  "accepted",
];

/**
 * A hidden case reduced to its status. Showing pass/fail per hidden case is a product choice:
 * it tells the user which tests to think about, at the cost of one bit per case per submission
 * that deliberately failing code could use to probe an input. Runtime is withheld (0): per-case
 * timing would be a finer-grained oracle, and only the aggregate is reported.
 */
function hiddenCaseResult(p: PlannedCase, status: CaseResultDto["status"]): CaseResultDto {
  return {
    id: p.id,
    name: p.name,
    status,
    inputs: null,
    actual: null,
    expected: null,
    stdout: "",
    error: null,
    runtimeMs: 0,
    hidden: true,
  };
}

/**
 * A submission's result from a run of the visible cases (null when there are none) and a run
 * of the hidden cases (null when there are none or it was skipped, leaving them not run).
 * `stderr` comes from the visible run only, whose sandbox never held a hidden input.
 */
export function toSubmitResult(
  visibleRun: RunResultDto | null,
  hidden: PlannedCase[],
  hiddenRun: JudgeExecuteResponse | null,
): RunResultDto {
  const hiddenStatus = new Map(hiddenRun?.cases.map((r) => [r.id, r.status]));
  const verdicts = [visibleRun?.verdict, hiddenRun?.verdict].filter((v) => v !== undefined);
  const verdict = VERDICT_PRECEDENCE.find((v) => verdicts.includes(v)) ?? "internal_error";
  return {
    verdict,
    passed: (visibleRun?.passed ?? 0) + (hiddenRun?.passed ?? 0),
    total: (visibleRun?.total ?? 0) + hidden.length,
    runtimeMs: (visibleRun?.runtimeMs ?? 0) + (hiddenRun?.runtime_ms ?? 0),
    cases: [
      ...(visibleRun?.cases ?? []),
      ...hidden.map((p) => hiddenCaseResult(p, hiddenStatus.get(p.judge.id) ?? "not_run")),
    ],
    stderr: verdict === "internal_error" ? INTERNAL_ERROR_MESSAGE : (visibleRun?.stderr ?? ""),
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

/** Per-case snapshot of a submit result whose cases are `visible` then `hidden`, in order. */
export function submissionDetails(
  visible: PlannedCase[],
  hidden: PlannedCase[],
  result: RunResultDto,
): SubmissionCaseDetail[] {
  return [...visible, ...hidden].map((p, i) => ({
    caseKey: p.judge.id,
    name: p.name,
    isPublic: i < visible.length,
    status: result.cases[i]!.status,
    runtimeMs: result.cases[i]!.runtimeMs,
  }));
}
