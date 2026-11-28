import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api";
import { describeError } from "./errors";

describe("describeError", () => {
  // Catches: the Retry-After wait not reaching the user once ApiError carries it.
  it("names the wait when the error carries Retry-After seconds", () => {
    const error = Object.assign(new ApiError(429, "RATE_LIMITED", "Too many requests"), {
      retryAfterSeconds: 12,
    });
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
