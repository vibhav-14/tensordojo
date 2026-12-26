// Pure translation between stored problems, the judge contract and the HTTP DTOs.
// Invariant: no DTO carries a hidden case's inputs or expected value, or any text or value
// produced by a run that had hidden inputs; the reference solution only goes to the judge.
import type {
  CaseResultDto,
  SubmissionVerdict,
  JudgeCase,
  JudgeExecuteRequest,
  JudgeExecuteResponse,
  JudgeProgramCase,
  ProgrammingLanguage,
  RunResultDto,
} from "@tensordojo/shared";
import type { JsonValue, ProgramSpec } from "../db/schema/index.js";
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

/** What the judge needs of a problem, by kind. */
export type ProblemForJudge =
  | {
      kind: "function";
      functionName: string;
      referenceSolution: string;
      rtol: number;
      atol: number;
    }
  | { kind: "program"; program: ProgramSpec; rtol: number; atol: number };

// The judge's own budget for one program call (apps/judge/judge/executor.py: plan_program).
const PROGRAM_MAX_TOTAL_MS = 20_000;
const PROGRAM_CASE_OVERHEAD_MS = 250;
const PROGRAM_COMPILE_BUDGET_MS: Record<ProgrammingLanguage, number> = {
  cpp: 12_000,
  python: 5_500, // the syntax check
};
/** Container start, the judge's start-up grace and the HTTP round trip, on top of a run. */
const PROGRAM_CALL_SLACK_MS = 8_000;

/**
 * The longest one judge call of a program problem can take: its cases' shared budget (capped
 * as the judge caps it), process start-up per case, the compile step or syntax check, and slack.
 */
export function programCallBudgetMs(
  program: ProgramSpec,
  language: ProgrammingLanguage,
  caseCount: number,
): number {
  return (
    Math.min(program.timeMs * caseCount, PROGRAM_MAX_TOTAL_MS) +
    PROGRAM_CASE_OVERHEAD_MS * caseCount +
    PROGRAM_COMPILE_BUDGET_MS[language] +
    PROGRAM_CALL_SLACK_MS
  );
}

/** The languages a problem can be solved in; the first is the default. */
export function problemLanguages(problem: ProblemForJudge): ProgrammingLanguage[] {
  return problem.kind === "program" ? problem.program.languages : ["python"];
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

/**
 * One case of a run: what the judge gets and how its result is labelled for the user.
 * `inputs` is what a visible case shows: the keyword arguments, or `{ stdin }` for a program.
 */
export interface PlannedCase {
  judge: JudgeCase | JudgeProgramCase;
  inputs: Record<string, JsonValue>;
  id: string;
  name: string;
}

/**
 * Stored cases split into the ones shown in full and the hidden ones. Hidden cases get a
 * placeholder id and name ("hidden-N", "Hidden test N"); their case key stays in `judge.id`,
 * which never reaches a DTO. Each list keeps the order it is given in. A program problem's
 * stored case (`inputs: { stdin }`, `expected: { stdout }`) becomes a stdin/stdout case.
 */
export function planStoredCases(
  cases: StoredCase[],
  kind: ProblemForJudge["kind"] = "function",
): {
  visible: PlannedCase[];
  hidden: PlannedCase[];
} {
  const judge = (c: StoredCase): JudgeCase | JudgeProgramCase =>
    kind === "program"
      ? {
          id: c.caseKey,
          stdin: String(c.inputs.stdin),
          expected_stdout: String((c.expected as { stdout: JsonValue }).stdout),
        }
      : { id: c.caseKey, inputs: c.inputs, expected: c.expected };
  return {
    visible: cases
      .filter((c) => c.isPublic)
      .map((c) => ({ judge: judge(c), inputs: c.inputs, id: c.caseKey, name: c.name })),
    hidden: cases
      .filter((c) => !c.isPublic)
      .map((c, i) => ({
        judge: judge(c),
        inputs: c.inputs,
        id: `hidden-${i + 1}`,
        name: `Hidden test ${i + 1}`,
      })),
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
      inputs: c.inputs,
      id: c.id ?? judgeId,
      name: `Custom case ${i + 1}`,
    };
  });
}

/**
 * The judge request for `planned` cases of `problem`. `language` is used for program problems
 * (the caller has checked it against problemLanguages); function problems are always Python.
 */
export function buildJudgeRequest(
  problem: ProblemForJudge,
  code: string,
  planned: PlannedCase[],
  language: ProgrammingLanguage = "python",
): JudgeExecuteRequest {
  if (problem.kind === "program") {
    return {
      kind: "program",
      language,
      code,
      cases: planned.map((p) => p.judge as JudgeProgramCase),
      checker: problem.program.checker,
      tolerance: { rtol: problem.rtol, atol: problem.atol },
      limits: { time_ms: problem.program.timeMs, memory_mb: problem.program.memoryMb },
    };
  }
  const needsReference = planned.some((p) => !("expected" in p.judge));
  return {
    kind: "function",
    language: "python",
    code,
    function_name: problem.functionName,
    cases: planned.map((p) => p.judge as JudgeCase),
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
    inputs: p.inputs,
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
    inputs: p.inputs,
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

// Hidden cases run in a judge call of their own, and nothing user code could choose leaves that
// call. From the hidden run the API keeps only each case's status, the passed count derived from
// them, and a verdict derived from them.
//
// What user code can do there. It runs in a worker process that gets one case's inputs at a
// time. It can keep them (in module state, or in a scratch file that outlives a crashed worker)
// and put them in what a case returns, prints or raises, in the import error of a restarted
// worker, or in a runtime by sleeping. It can write its own replies to the harness, raise
// MemoryError, crash or stall on a case it recognises, and fail to load when it likes (a judge
// compile_error if it leaves the function undefined). In Docker that is all: it cannot reach the
// harness, its report, or the inputs of cases it has not been given. Under local-unsafe it can
// also read the harness's memory (every input, the nonce and the key), so forge the whole
// report, and leave inputs on disk for a later run whose output is shown. Nothing here stops
// that last one, so local-unsafe is for development only.
//
// Accepted residual channel per submission, bounded by the submit rate limit:
//  - one status per hidden case: passed (only when the value is correct), otherwise failed or
//    error, with not_run only as a suffix after an error;
//  - the all-not_run vector: the code did not load, so before it was given any input, or the
//    run was killed or its report corrupt;
//  - the time-limit bit, which the judge reports only when the time was really spent;
//  - internal_error from the hidden run, shown generically and not stored;
//  - the response latency: the time limit, plus a new worker's start after each crash, up to the
//    judge's deadline for a run.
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

/** A hidden case reduced to its status, the one thing about it the user is shown. */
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
 * The hidden run's verdict, derived from its case statuses so a verdict user code can choose
 * (memory_limit_exceeded from a raised MemoryError, compile_error from a function run's worker)
 * adds nothing to them. Kept as reported: internal_error (not stored, not the user's doing) and
 * time_limit_exceeded, which the judge reports only from time it measured itself (its harness's
 * clock or its own kill of the run), never from an exception the code raises under that name;
 * and for a program problem compile_error when no case ran. A real out-of-memory kill of the
 * hidden run therefore shows as runtime_error.
 */
export function hiddenRunVerdict(
  run: JudgeExecuteResponse,
  kind: ProblemForJudge["kind"] = "function",
): SubmissionVerdict {
  if (run.verdict === "internal_error" || run.verdict === "time_limit_exceeded") return run.verdict;
  const statuses = run.cases.map((c) => c.status);
  // A program's compile error is the judge's own finding (no user code has run by then), so it
  // is kept when no case ran. A function's code has: its worker says whether the function
  // exists, so user code can choose that answer, which could dodge a contest's penalty.
  if (
    kind === "program" &&
    run.verdict === "compile_error" &&
    statuses.every((s) => s === "not_run")
  ) {
    return "compile_error";
  }
  if (statuses.every((s) => s === "passed")) return "accepted";
  if (statuses.every((s) => s === "passed" || s === "failed")) return "wrong_answer";
  return "runtime_error";
}

/**
 * A submission's result from a run of the visible cases (null when there are none) and a run
 * of the hidden cases (null when there are none or it was skipped, leaving them not run).
 * `stderr` and `runtimeMs` come from the visible run only, whose sandbox never held a hidden
 * input; nothing numeric comes from the hidden run but its statuses and their count.
 */
export function toSubmitResult(
  visibleRun: RunResultDto | null,
  hidden: PlannedCase[],
  hiddenRun: JudgeExecuteResponse | null,
  kind: ProblemForJudge["kind"] = "function",
): RunResultDto {
  const hiddenStatus = new Map(hiddenRun?.cases.map((r) => [r.id, r.status]));
  const hiddenCases = hidden.map((p) =>
    hiddenCaseResult(p, hiddenStatus.get(p.judge.id) ?? "not_run"),
  );
  const verdicts = [visibleRun?.verdict, hiddenRun && hiddenRunVerdict(hiddenRun, kind)];
  const verdict = VERDICT_PRECEDENCE.find((v) => verdicts.includes(v)) ?? "internal_error";
  return {
    verdict,
    passed: (visibleRun?.passed ?? 0) + hiddenCases.filter((c) => c.status === "passed").length,
    total: (visibleRun?.total ?? 0) + hidden.length,
    runtimeMs: visibleRun?.runtimeMs ?? 0,
    cases: [...(visibleRun?.cases ?? []), ...hiddenCases],
    stderr: verdict === "internal_error" ? INTERNAL_ERROR_MESSAGE : (visibleRun?.stderr ?? ""),
  };
}

/**
 * For a problem with no public case: one empty case, run first so a compile error can be
 * shown from a sandbox that never held a hidden input. Only its compile error is used.
 */
export const COMPILE_PROBE: PlannedCase[] = [
  {
    judge: { id: "compile-check", inputs: {}, expected: null },
    inputs: {},
    id: "compile-check",
    name: "",
  },
];

/** COMPILE_PROBE for a program problem: one run on empty stdin. */
export const PROGRAM_COMPILE_PROBE: PlannedCase[] = [
  {
    judge: { id: "compile-check", stdin: "", expected_stdout: "" },
    inputs: { stdin: "" },
    id: "compile-check",
    name: "",
  },
];

/** The probe's run as an empty visible run when it ended the submission, else null. */
export function probeOutcome(probe: RunResultDto): RunResultDto | null {
  if (probe.verdict !== "compile_error" && probe.verdict !== "internal_error") return null;
  return { ...probe, passed: 0, total: 0, runtimeMs: 0, cases: [] };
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
