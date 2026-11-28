import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api";
import { shouldRetry } from "./providers";

describe("query retry policy", () => {
  // Retrying a 401/404/422 only repeats the same answer and hammers the API.
  it.each([
    ["auth required", new ApiError(401, "AUTH_REQUIRED", "x"), 0, false],
    ["not found", new ApiError(404, "NOT_FOUND", "x"), 0, false],
    ["rate limited", new ApiError(429, "RATE_LIMITED", "x"), 0, false],
    ["server crash, first failure", new ApiError(500, "BAD_RESPONSE", "x"), 0, true],
    ["timeout, first failure", new ApiError(0, "TIMEOUT", "x"), 0, true],
    ["server crash, retries used up", new ApiError(500, "BAD_RESPONSE", "x"), 2, false],
  ])("%s", (_name, error, failureCount, expected) => {
    expect(shouldRetry(failureCount, error)).toBe(expected);
  });
});
