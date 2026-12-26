// Contract of the internal judge service (apps/judge). Mirrors the pydantic
// models in apps/judge/judge/models.py; change both together.

/** Any JSON value. */
export type JsonValue =
  string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/**
 * A non-finite float the user's function returned. JSON has no NaN/Infinity,
 * so the judge encodes them like this; such a value never matches.
 */
export interface JudgeNonFinite {
  $float: "nan" | "inf" | "-inf";
}

/** The language of a function problem's code. */
export type JudgeLanguage = "python";

/** The languages a program problem can be solved in. */
export type JudgeProgramLanguage = "python" | "cpp";

/**
 * How a program's stdout is compared with the expected stdout:
 * - `exact`: equal after normalising line endings and trailing whitespace (per line and at the end);
 * - `tokens`: equal whitespace-separated tokens;
 * - `float`: as `tokens`, but two numeric tokens match when |a - e| <= atol + rtol * |e|
 *   (two integer tokens still compare exactly; `nan` and `inf` are words, never numbers).
 */
export type JudgeChecker = "exact" | "tokens" | "float";

export interface JudgeCase {
  id: string;
  /** Passed to the function as keyword arguments; keys must be Python identifiers. */
  inputs: Record<string, JsonValue>;
  /** Omit to have the judge compute it from `reference_code`. `null` means the function returns None. */
  expected?: JsonValue;
}

export interface JudgeTolerance {
  rtol: number;
  atol: number;
}

export interface JudgeLimits {
  /** Clamped to the judge's JUDGE_MAX_TIME_MS. */
  time_ms: number;
  /** Clamped to [64, JUDGE_MAX_MEMORY_MB]. */
  memory_mb: number;
}

/** POST /execute body for a function problem. Header `X-Judge-Secret` is required. */
export interface JudgeFunctionExecuteRequest {
  /** Optional: a request without `kind` is a function request. */
  kind?: "function";
  language: JudgeLanguage;
  /** At most 64 KB (UTF-8). */
  code: string;
  function_name: string;
  /** 1 to 100 cases with unique ids. */
  cases: JudgeCase[];
  /** Trusted reference solution; required when any case lacks `expected`. Never enters the user's sandbox. */
  reference_code?: string;
  /** Defaults: rtol 1e-6, atol 1e-8. */
  tolerance?: JudgeTolerance;
  /** Defaults: 10000 ms, 256 MB. */
  limits?: JudgeLimits;
}

/** One case of a program request. */
export interface JudgeProgramCase {
  id: string;
  /** Fed to the program's stdin. At most 256 KB (UTF-8). */
  stdin: string;
  /** Compared with the program's stdout in the judge; never enters the sandbox. At most 256 KB. */
  expected_stdout: string;
}

/** Per-case limits of a program request: every run of the program gets this much. */
export interface JudgeProgramLimits {
  /**
   * Wall time per case, clamped to JUDGE_MAX_TIME_MS. All cases share one budget, capped at
   * JUDGE_MAX_TIME_MS and at 20 s, so both calls of a submit fit in the API's deadline.
   */
  time_ms: number;
  /** Memory per case, clamped to [64, JUDGE_MAX_MEMORY_MB]. */
  memory_mb: number;
}

/**
 * POST /execute body for a program problem: the user's whole program runs once per case, the
 * case's stdin in, stdout captured (capped at 320 KB). C++ is compiled once per request with
 * `g++ -O2 -std=c++17` (10 s limit); Python runs as `python -I -B -X utf8`. A run stops after a
 * case that hits the time or output limit, leaving the rest `not_run`.
 */
export interface JudgeProgramExecuteRequest {
  kind: "program";
  language: JudgeProgramLanguage;
  /** At most 64 KB (UTF-8). */
  code: string;
  /** 1 to 100 cases with unique ids. */
  cases: JudgeProgramCase[];
  checker: JudgeChecker;
  /** For the `float` checker. Defaults: rtol 1e-6, atol 1e-8. */
  tolerance?: JudgeTolerance;
  /** Defaults: 2000 ms, 256 MB per case. */
  limits?: JudgeProgramLimits;
}

/** POST /execute body, told apart by `kind`. */
export type JudgeExecuteRequest = JudgeFunctionExecuteRequest | JudgeProgramExecuteRequest;

export type JudgeVerdict =
  | "accepted"
  | "wrong_answer"
  | "runtime_error"
  | "time_limit_exceeded"
  | "memory_limit_exceeded"
  | "compile_error"
  | "internal_error";

export type JudgeCaseStatus = "passed" | "failed" | "error" | "not_run";

/**
 * One case's outcome. For a program request `actual` is the program's stdout text (null unless
 * the case ran to a normal exit), `expected` the expected stdout and `stdout` the program's
 * stderr, truncated to 10 KB.
 */
export interface JudgeCaseResult {
  id: string;
  status: JudgeCaseStatus;
  /** At most 256 KB serialized; a larger return value makes the case an error. */
  actual: JsonValue;
  /** Includes hidden expected values: the API decides what users may see. */
  expected: JsonValue;
  /** The case's stdout and stderr interleaved (program requests: its stderr), truncated to 10 KB. */
  stdout: string;
  /** Exception type, message and user-code traceback lines, or null. */
  error: string | null;
  /** Measured by the harness (user code can forge it only on local-unsafe); capped at the run's time limit. */
  runtime_ms: number;
}

/** POST /execute 200 body. Service-side failures are `internal_error`, still with status 200. */
export interface JudgeExecuteResponse {
  verdict: JudgeVerdict;
  passed: number;
  total: number;
  /**
   * Sum of per-case runtimes capped at the measured wall time, or the wall time whenever there is
   * no complete `ok` document (killed, exited, corrupt, compile or load failure).
   */
  runtime_ms: number;
  cases: JudgeCaseResult[];
  /**
   * Compile/load errors, plus raw process stderr only when no case ran; once any case has run it
   * holds only the judge's own notes (raw stderr is logged, never returned). Program requests: the
   * compile error (C++ diagnostics without sandbox paths, or the Python syntax error) or the
   * judge's notes; a program's own stderr is per case. Truncated to 10 KB.
   * Generic text for `internal_error`.
   */
  stderr: string;
}

/** Non-200 bodies: 401 unauthorized, 413 body_too_large, 422 invalid_request, 503 busy. */
export interface JudgeErrorResponse {
  error: "unauthorized" | "body_too_large" | "invalid_request" | "busy";
  detail?: unknown;
  limit_bytes?: number;
}

export type JudgeSandboxBackend = "docker" | "local-unsafe";

/** GET /health body. */
export interface JudgeHealthResponse {
  ok: true;
  docker: boolean;
  runner_image: boolean;
  /** `local-unsafe` means no isolation: refuse to route real users to it. */
  sandbox: JudgeSandboxBackend;
}
