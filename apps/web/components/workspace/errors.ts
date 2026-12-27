import { ApiError } from "@/lib/api";
import { ProblemChangedError, TestsUnavailableError } from "./executors";
import { RunnerUnavailableError } from "./runner/python-runner";

export type ExecutionMode = "run" | "submit";

export interface FriendlyError {
  title: string;
  message: string;
  /** What the error panel offers: signing in, trying the same action again, or nothing. */
  action: "sign-in" | "retry" | null;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Turns a failed run or submit into copy for the results panel. Never throws. */
export function describeError(error: unknown, mode: ExecutionMode): FriendlyError {
  const verb = mode === "run" ? "run" : "submit";
  if (error instanceof ProblemChangedError) {
    return { title: "This problem has just changed", message: error.message, action: "retry" };
  }
  if (error instanceof RunnerUnavailableError) {
    return {
      title: "Python could not start",
      message:
        "Your code runs in this browser, which first has to download Python. Check your connection " +
        "and try again. Your code is saved.",
      action: "retry",
    };
  }
  if (error instanceof TestsUnavailableError) {
    return {
      title: "The tests could not be loaded",
      message: "Check your connection and try again. Your code is saved.",
      action: "retry",
    };
  }
  if (error instanceof ApiError) {
    if (error.status === 429 || error.code === "RATE_LIMITED") {
      const seconds = error.retryAfterSeconds;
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
    // This site has no judge at the moment, or the edge got no answer; the message says which.
    if (error.code === "UNAVAILABLE") {
      const message = `${error.message} Your code is saved.`;
      return { title: "This is unavailable right now", message, action: "retry" };
    }
  }
  return {
    title: "The judge is unavailable",
    message: `We could not ${verb} your code just now. Your code is saved; try again in a moment.`,
    action: "retry",
  };
}

/** Why a submission that was checked in the browser is not saved, and what can be done. */
export function describeUnsaved(error: unknown): FriendlyError {
  const title = "This result is not saved yet";
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return {
        title,
        message:
          "Your session has ended. Sign in again, then submit once more; your code is saved.",
        action: "sign-in",
      };
    }
    if (error.status === 429) {
      const wait = error.retryAfterSeconds;
      const when = wait ? `in ${plural(wait, "second")}` : "in a minute";
      return { title, message: `Too many submissions. Save it again ${when}.`, action: "retry" };
    }
    if (error.status === 400 || error.status === 404) {
      return { title: "This result could not be saved", message: error.message, action: null };
    }
  }
  return {
    title,
    message: "Your code was checked in this browser, but our server could not save the result.",
    action: "retry",
  };
}
