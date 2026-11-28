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

export type JudgeLanguage = "python";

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

/** POST /execute body. Header `X-Judge-Secret` is required. */
export interface JudgeExecuteRequest {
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

export type JudgeVerdict =
  | "accepted"
  | "wrong_answer"
  | "runtime_error"
  | "time_limit_exceeded"
  | "memory_limit_exceeded"
  | "compile_error"
  | "internal_error";

export type JudgeCaseStatus = "passed" | "failed" | "error" | "not_run";

export interface JudgeCaseResult {
  id: string;
  status: JudgeCaseStatus;
  /** At most 256 KB serialized; a larger return value makes the case an error. */
  actual: JsonValue;
  /** Includes hidden expected values: the API decides what users may see. */
  expected: JsonValue;
  /** The case's stdout and stderr interleaved, truncated to 10 KB. */
  stdout: string;
  /** Exception type, message and user-code traceback lines, or null. */
  error: string | null;
  /** Reported by the harness, so forgeable by user code; capped at the run's time limit. */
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
   * holds only the judge's own notes (raw stderr is logged, never returned). Truncated to 10 KB.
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
