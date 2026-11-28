import { ApiError } from "@/lib/api";

export type ExecutionMode = "run" | "submit";

export interface FriendlyError {
  title: string;
  message: string;
  /** What the error panel offers: signing in, trying the same action again, or nothing. */
  action: "sign-in" | "retry" | null;
}

/**
 * Seconds from the response's Retry-After header. `ApiError` does not carry headers yet (see
 * the slice report); this reads the field once it does and is null until then.
 */
function retryAfterSeconds(error: ApiError): number | null {
  const value: unknown = (error as ApiError & { retryAfterSeconds?: unknown }).retryAfterSeconds;
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.ceil(value) : null;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Turns a failed run or submit into copy for the results panel. Never throws. */
export function describeError(error: unknown, mode: ExecutionMode): FriendlyError {
  const verb = mode === "run" ? "run" : "submit";
  if (error instanceof ApiError) {
    if (error.status === 429 || error.code === "RATE_LIMITED") {
      const seconds = retryAfterSeconds(error);
      return {
        title: "Slow down a little",
        message: seconds
          ? `You can ${verb} again in ${plural(seconds, "second")}.`
          : error.message || `Wait a few seconds, then ${verb} again.`,
        action: null,
      };
    }
    if (error.status === 401 || error.code === "AUTH_REQUIRED") {
      return {
        title: "Sign in to keep going",
        message: `Your session has ended. Sign in again to ${verb} your code; it stays saved here.`,
        action: "sign-in",
      };
    }
    if (error.status === 400 || error.code === "VALIDATION") {
      return { title: "The judge could not accept this", message: error.message, action: null };
    }
    if (error.status === 404 || error.code === "NOT_FOUND") {
      return {
        title: "Problem not found",
        message: "This problem is no longer available. Reload the page to check.",
        action: null,
      };
    }
  }
  return {
    title: "The judge is unavailable",
    message: `We could not ${verb} your code just now. Your code is saved; try again in a moment.`,
    action: "retry",
  };
}
