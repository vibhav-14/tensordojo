/** Every error code the API sends; clients branch on these. */
export const ERROR_CODES = [
  "AUTH_REQUIRED",
  "PRO_REQUIRED",
  "RATE_LIMITED",
  "NOT_FOUND",
  "VALIDATION",
  "INTERNAL",
  // A dependency (e.g. the database) is down; the request may succeed if retried later.
  "UNAVAILABLE",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export interface ApiSuccess<T> {
  status: "success";
  data: T;
}

export interface ApiError {
  status: "error";
  code: ErrorCode;
  message: string;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

/** Wraps `data` in the success envelope as a JSON response. */
export function ok<T>(data: T, httpStatus = 200): Response {
  const body: ApiSuccess<T> = { status: "success", data };
  return Response.json(body, { status: httpStatus });
}

/** Builds an error-envelope JSON response that clients can branch on by `code`. */
export function fail(message: string, code: ErrorCode, httpStatus: number): Response {
  const body: ApiError = { status: "error", code, message };
  return Response.json(body, { status: httpStatus });
}
