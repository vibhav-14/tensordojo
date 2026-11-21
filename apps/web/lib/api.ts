import type { ApiResponse, ErrorCode } from "@tensordojo/shared";

/** Codes for failures that never reached a well-formed error envelope. */
export type ClientErrorCode = "TIMEOUT" | "NETWORK" | "BAD_RESPONSE";

export class ApiError extends Error {
  override readonly name = "ApiError";

  constructor(
    /** HTTP status, or 0 when no response arrived (timeout, network failure). */
    readonly status: number,
    readonly code: ErrorCode | ClientErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export const DEFAULT_TIMEOUT_MS = 30_000;

export function apiBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Serialised as JSON. */
  body?: unknown;
  headers?: Record<string, string>;
  timeoutMs?: number;
  /** Caller cancellation (e.g. TanStack Query's signal); combined with the timeout. */
  signal?: AbortSignal;
}

function isEnvelope(value: unknown): value is ApiResponse<unknown> {
  if (typeof value !== "object" || value === null || !("status" in value)) return false;
  return value.status === "success" ? "data" in value : value.status === "error";
}

/**
 * Calls the TensorDojo API and returns the envelope's `data`.
 * Throws `ApiError` for an error envelope, a non-envelope response, a timeout or a network failure.
 */
export async function apiFetch<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { method = "GET", body, headers, timeoutMs = DEFAULT_TIMEOUT_MS, signal } = options;

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const timeoutError = () =>
    new ApiError(0, "TIMEOUT", `Request to ${path} timed out after ${timeoutMs} ms`);
  const forwardAbort = () => controller.abort(signal?.reason);
  signal?.addEventListener("abort", forwardAbort, { once: true });

  let response: Response;
  let payload: unknown;
  try {
    try {
      response = await fetch(`${apiBaseUrl()}${path}`, {
        method,
        credentials: "include",
        headers: {
          Accept: "application/json",
          ...(body === undefined ? {} : { "Content-Type": "application/json" }),
          ...headers,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (cause) {
      if (timedOut) {
        throw timeoutError();
      }
      if (signal?.aborted) throw cause;
      throw new ApiError(0, "NETWORK", `Could not reach the API (${String(cause)})`);
    }

    try {
      payload = await response.json();
    } catch {
      if (timedOut) {
        throw timeoutError();
      }
      throw new ApiError(
        response.status,
        "BAD_RESPONSE",
        `Expected JSON from ${path} but got HTTP ${response.status}`,
      );
    }
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", forwardAbort);
  }

  if (!isEnvelope(payload)) {
    throw new ApiError(response.status, "BAD_RESPONSE", `Unexpected response shape from ${path}`);
  }
  if (payload.status === "error") {
    throw new ApiError(response.status, payload.code, payload.message);
  }
  return payload.data as T;
}
