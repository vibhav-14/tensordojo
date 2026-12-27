import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api";
import { describeError, describeUnsaved } from "./errors";

describe("describeError", () => {
  // Catches: the Retry-After wait not reaching the user.
  it("names the wait when the error carries Retry-After seconds", () => {
    const error = new ApiError(429, "RATE_LIMITED", "Too many requests", 12);
    expect(describeError(error, "submit").message).toBe("You can submit again in 12 seconds.");
  });

  it("falls back to the API's message when the wait is unknown", () => {
    const error = new ApiError(429, "RATE_LIMITED", "The judge is busy. Try again shortly.");
    expect(describeError(error, "run").message).toBe("The judge is busy. Try again shortly.");
  });

  // Catches: a crash or a blank panel for failures that never reached the API.
  it.each([
    new ApiError(0, "NETWORK", "offline"),
    new ApiError(0, "TIMEOUT", "slow"),
    new Error("boom"),
    "not even an error",
  ])("offers a retry for %s", (error) => {
    expect(describeError(error, "run")).toMatchObject({
      title: "The judge is unavailable",
      action: "retry",
    });
  });
});

describe("describeUnsaved", () => {
  it.each([
    [new ApiError(401, "AUTH_REQUIRED", "x"), "sign-in", /Sign in again/],
    [new ApiError(429, "RATE_LIMITED", "x", 60), "retry", /in 60 seconds/],
    [new ApiError(400, "VALIDATION", "Too long"), null, /Too long/],
    [new ApiError(0, "NETWORK", "offline"), "retry", /could not save the result/],
  ])("says what to do about %s", (error, action, message) => {
    expect(describeUnsaved(error)).toMatchObject({
      action,
      message: expect.stringMatching(message),
    });
  });
});
