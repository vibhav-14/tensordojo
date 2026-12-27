import type { ApiResponse, ErrorCode } from "@tensordojo/shared";

/** Codes for failures that never reached a well-formed error envelope. */
export type ClientErrorCode = "TIMEOUT" | "NETWORK" | "BAD_RESPONSE";

/** Whole seconds from a Retry-After header, or null when absent or not a positive number. */
function retryAfter(response: Response): number | null {
  const seconds = Number(response.headers.get("Retry-After"));
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : null;
}

export class ApiError extends Error {
  override readonly name = "ApiError";

  constructor(
    /** HTTP status, or 0 when no response arrived (timeout, network failure). */
    readonly status: number,
    readonly code: ErrorCode | ClientErrorCode,
    message: string,
    /** Seconds from a Retry-After header (429/503 responses), else null. */
    readonly retryAfterSeconds: number | null = null,
  ) {
    super(message);
  }
}

export const DEFAULT_TIMEOUT_MS = 30_000;
export const DEFAULT_API_URL = "http://localhost:4000";
const NO_CONTENT = 204;

/**
 * Where the API lives. In the browser: NEXT_PUBLIC_API_URL, where empty means the site's own address
 * (production, behind the edge Worker). While the site is built, and in `next dev`: API_URL, falling
 * back to the public one.
 */
export function apiBaseUrl(): string {
  const publicUrl = process.env.NEXT_PUBLIC_API_URL;
  if (typeof window === "undefined") return process.env.API_URL || publicUrl || DEFAULT_API_URL;
  return publicUrl ?? DEFAULT_API_URL;
}

/**
 * Plain fetch options pass through, except `cache` outside the browser: pages are built once, and
 * "no-store" would tell Next.js to render them for every request. `body` is serialised as JSON; `signal` is combined with the timeout.
 */
export interface ApiRequestOptions extends Omit<
  RequestInit,
  "body" | "method" | "credentials" | "headers"
> {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

function isEnvelope(value: unknown): value is ApiResponse<unknown> {
  if (typeof value !== "object" || value === null || !("status" in value)) return false;
  return value.status === "success" || value.status === "error";
}

/**
 * Calls the TensorDojo API and returns the envelope's `data` (undefined for 204 or no data).
 * Throws `ApiError` for an error envelope, a non-envelope response, a timeout or a network
 * failure. A caller abort rethrows the caller's abort reason unchanged.
 */
export async function apiFetch<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const {
    method = "GET",
    body,
    headers,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    signal,
    cache,
    ...passthrough
  } = options;
  signal?.throwIfAborted();

  const timeout = AbortSignal.timeout(timeoutMs);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const abortError = (): unknown => {
    if (signal?.aborted) return signal.reason;
    if (timeout.aborted) {
      return new ApiError(0, "TIMEOUT", `Request to ${path} timed out after ${timeoutMs} ms`);
    }
    return null;
  };

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl()}${path}`, {
      ...passthrough,
      ...(typeof window === "undefined" ? {} : { cache }),
      method,
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: combined,
    });
  } catch (cause) {
    throw abortError() ?? new ApiError(0, "NETWORK", `Could not reach the API (${String(cause)})`);
  }

  if (response.status === NO_CONTENT) return undefined as T;

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw (
      abortError() ??
      new ApiError(
        response.status,
        "BAD_RESPONSE",
        `Expected JSON from ${path} but got HTTP ${response.status}`,
      )
    );
  }

  if (!isEnvelope(payload)) {
    throw new ApiError(response.status, "BAD_RESPONSE", `Unexpected response shape from ${path}`);
  }
  if (payload.status === "error") {
    throw new ApiError(response.status, payload.code, payload.message, retryAfter(response));
  }
  return ("data" in payload ? payload.data : undefined) as T;
}
