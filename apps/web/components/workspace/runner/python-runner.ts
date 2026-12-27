import type {
  CaseResultDto,
  JsonValue,
  PracticeTestsDto,
  RunResultDto,
  SubmissionVerdict,
} from "@tensordojo/shared";
import type { CaseReply } from "./engine";
import type { RunnerReply, RunnerRequest } from "./protocol";

/**
 * One attempt's time, shared by loading the code and all its cases. Twice the judge's, because
 * plain Python runs slower in a browser, more so on a phone.
 */
export const TIME_LIMIT_MS = 10_000;
/** Python's first download on a slow connection; after that it comes from the browser's cache. */
const START_TIMEOUT_MS = 120_000;

const TIME_LIMIT_ERROR = "TimeLimitExceeded: time limit exceeded";
export const REFERENCE_FAILED_MESSAGE =
  "The reference solution could not handle this input. Check that it matches the input format " +
  "described in the statement.";

/** Python could not be started: offline, blocked, or a browser without what it needs. */
export class RunnerUnavailableError extends Error {
  override readonly name = "RunnerUnavailableError";
}

/** The part of Worker used here, so tests can pass their own. */
export interface RunnerWorker {
  onmessage: ((event: MessageEvent<RunnerReply>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  postMessage(message: RunnerRequest): void;
  terminate(): void;
}

type Outcome = RunnerReply | { type: "timeout" };

/** One worker and the reply it owes; ends for good on a timeout, a crash or `end`. */
class Attempt {
  readonly ready: Promise<Outcome>;
  private settle: ((outcome: Outcome) => void) | null = null;

  constructor(private readonly worker: RunnerWorker) {
    worker.onmessage = ({ data }) => this.settle?.(data);
    worker.onerror = ({ message }) => this.settle?.({ type: "crashed", message });
    this.ready = this.next(START_TIMEOUT_MS);
  }

  /** Sends `request` and waits up to `timeoutMs` for its reply. */
  ask(request: RunnerRequest, timeoutMs: number): Promise<Outcome> {
    const reply = this.next(timeoutMs);
    this.worker.postMessage(request);
    return reply;
  }

  end(): void {
    this.worker.terminate();
    this.settle?.({ type: "crashed", message: "ended" });
  }

  private next(timeoutMs: number): Promise<Outcome> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => this.settle?.({ type: "timeout" }), Math.max(timeoutMs, 0));
      this.settle = (outcome) => {
        clearTimeout(timer);
        this.settle = null;
        resolve(outcome);
      };
    });
  }
}

export interface Job {
  code: string;
  tests: PracticeTestsDto;
  /** The learner's own inputs to run instead of the problem's cases, checked by the reference. */
  customCases?: { id: string; inputs: JsonValue }[];
  /** Also run the hidden cases, reduced to their status in the result. */
  includeHidden: boolean;
}

interface PlannedCase {
  id: string;
  name: string;
  inputs: JsonValue;
  expected: JsonValue;
  /** `expected` as Python compares it. */
  expectedJson: string;
  hidden: boolean;
}

type Ran = CaseReply & { runtimeMs: number };

const PYTHON_STOPPED = "RuntimeError: the solution stopped Python from running";

const errorReply = (error: string, runtimeMs: number): Ran => ({
  status: "error",
  actual: null,
  stdout: "",
  error,
  error_type: error.slice(0, error.indexOf(":")),
  runtimeMs,
});

/** The verdict of a run whose code loaded, in the judge's order of precedence. */
function verdictOf(ran: Ran[]): SubmissionVerdict {
  // Compared whole: a learner's own exception of that name comes with a traceback.
  if (ran.some((r) => r.error === TIME_LIMIT_ERROR)) return "time_limit_exceeded";
  if (ran.some((r) => r.error_type === "MemoryError")) return "memory_limit_exceeded";
  if (ran.some((r) => r.status === "error")) return "runtime_error";
  return ran.every((r) => r.status === "passed") ? "accepted" : "wrong_answer";
}

function caseResult(planned: PlannedCase, ran: Ran | undefined): CaseResultDto {
  const { id, name, hidden } = planned;
  const status = ran?.status ?? "not_run";
  if (hidden) {
    const nothing = { inputs: null, actual: null, expected: null, stdout: "", error: null };
    return { id, name, status, ...nothing, runtimeMs: ran?.runtimeMs ?? 0, hidden };
  }
  return {
    id,
    name,
    status,
    inputs: planned.inputs as Record<string, unknown>,
    actual: ran?.actual ?? null,
    expected: ran ? planned.expected : null,
    stdout: ran?.stdout ?? "",
    error: ran?.error ?? null,
    runtimeMs: ran?.runtimeMs ?? 0,
    hidden,
  };
}

function result(
  verdict: SubmissionVerdict,
  planned: PlannedCase[],
  ran: Ran[],
  stderr = "",
): RunResultDto {
  const cases = planned.map((p, i) => caseResult(p, ran[i]));
  return {
    verdict,
    passed: cases.filter((c) => c.status === "passed").length,
    total: cases.length,
    runtimeMs: cases.reduce((sum, c) => sum + c.runtimeMs, 0),
    cases,
    stderr,
  };
}

function storedCases({ cases }: PracticeTestsDto, includeHidden: boolean): PlannedCase[] {
  let hiddenCount = 0;
  // Public cases first, as on the judge; the API lists them that way.
  return cases
    .filter((c) => c.isPublic || includeHidden)
    .map((c) => {
      const { inputs, expected } = c;
      const shared = { inputs, expected, expectedJson: JSON.stringify(expected) };
      if (c.isPublic) return { id: c.id, name: c.name, ...shared, hidden: false };
      hiddenCount += 1;
      const id = `hidden-${hiddenCount}`;
      return { id, name: `Hidden test ${hiddenCount}`, ...shared, hidden: true };
    });
}

/**
 * Runs function problems in the browser, with the judge's rules (python/browser_runner.py).
 * Every attempt gets a fresh worker, so nothing a run changed reaches the next one, and the time
 * limit holds because a worker can be ended from outside. The next worker starts as soon as one
 * is taken, so a second run does not wait for Python.
 */
export class PythonRunner {
  private spare: Attempt | null = null;
  private disposed = false;

  constructor(
    private readonly createWorker: () => RunnerWorker,
    /** Told when a run starts and stops waiting for Python itself to start. */
    private readonly onWaiting: (waiting: boolean) => void = () => {},
  ) {}

  /** Starts Python ahead of the first run. */
  warmUp(): void {
    if (!this.disposed) this.startSpare();
  }

  /** The page that wants it is here (again, after a dispose). */
  open(): void {
    this.disposed = false;
  }

  /**
   * Ends the waiting worker, when the page that wanted it is gone. A submission still going on
   * finishes, and leaves no worker behind.
   */
  dispose(): void {
    this.disposed = true;
    this.spare?.end();
    this.spare = null;
  }

  /** Runs `job`; rejects with the signal's reason once aborted, or RunnerUnavailableError. */
  async run(job: Job, signal?: AbortSignal): Promise<RunResultDto> {
    signal?.throwIfAborted();
    let attempt = await this.take(signal);
    const onAbort = () => attempt.end();
    signal?.addEventListener("abort", onAbort);
    try {
      const { tests, code } = job;
      const { functionName, referenceSolution, tolerance } = tests;
      let planned: PlannedCase[];
      if (job.customCases) {
        planned = job.customCases.map((c, i) => ({
          ...c,
          name: `Custom case ${i + 1}`,
          expected: null,
          expectedJson: "null",
          hidden: false,
        }));
        const inputs = planned.map((c) => c.inputs);
        const answered = await attempt.ask(
          { type: "reference", code: referenceSolution, functionName, inputs },
          TIME_LIMIT_MS,
        );
        signal?.throwIfAborted();
        if (answered.type !== "reference" || answered.answers === null) {
          return result("internal_error", planned, [], REFERENCE_FAILED_MESSAGE);
        }
        const { answers } = answered;
        planned = planned.map((c, i) => ({
          ...c,
          expected: JSON.parse(answers[i]!) as JsonValue,
          expectedJson: answers[i]!,
        }));
      } else {
        planned = storedCases(tests, job.includeHidden);
      }

      let leftMs = TIME_LIMIT_MS;
      const timed = async (request: RunnerRequest) => {
        const start = performance.now();
        const outcome = await attempt.ask(request, leftMs);
        const ms = performance.now() - start;
        leftMs -= ms;
        signal?.throwIfAborted();
        // More than the limit only when the computer slept meanwhile.
        return { outcome, runtimeMs: Math.min(Math.floor(ms), TIME_LIMIT_MS) };
      };
      const load = () => timed({ type: "load", code, functionName });

      const { outcome: loaded } = await load();
      if (loaded.type === "timeout") {
        return result("time_limit_exceeded", planned, [], TIME_LIMIT_ERROR);
      }
      if (loaded.type !== "load") {
        return result("runtime_error", planned, [], "RuntimeError: Python stopped running");
      }
      if (loaded.result.status !== "ok") {
        const { status, error, error_type } = loaded.result;
        const memory = error_type === "MemoryError" ? "memory_limit_exceeded" : "runtime_error";
        const verdict = status === "compile_error" ? "compile_error" : memory;
        return result(verdict, planned, [], error ?? "");
      }

      const ran: Ran[] = [];
      for (const { inputs, expectedJson } of planned) {
        const { outcome, runtimeMs } = await timed({
          type: "case",
          inputs,
          expectedJson,
          ...tolerance,
        });
        if (outcome.type === "case") {
          ran.push({ ...outcome.result, runtimeMs });
          continue;
        }
        if (outcome.type === "timeout") {
          ran.push(errorReply(TIME_LIMIT_ERROR, runtimeMs));
          break;
        }
        // The code ended Python itself; the remaining cases get a new one, as on the judge.
        ran.push(errorReply(PYTHON_STOPPED, runtimeMs));
        if (ran.length === planned.length) break;
        attempt.end();
        attempt = await this.take(signal);
        const again = await load();
        if (again.outcome.type === "load" && again.outcome.result.status === "ok") continue;
        // The next case is where the judge would notice, so it gets the error.
        if (again.outcome.type === "load") {
          const { error, error_type } = again.outcome.result;
          const failed = { status: "error", actual: null, stdout: "", error, error_type } as const;
          ran.push({ ...failed, runtimeMs: again.runtimeMs });
        } else {
          const why = again.outcome.type === "timeout" ? TIME_LIMIT_ERROR : PYTHON_STOPPED;
          ran.push(errorReply(why, again.runtimeMs));
        }
        break;
      }
      return result(verdictOf(ran), planned, ran);
    } finally {
      signal?.removeEventListener("abort", onAbort);
      attempt.end();
    }
  }

  private startSpare(): void {
    if (this.spare) return;
    const attempt = new Attempt(this.createWorker());
    this.spare = attempt;
    void attempt.ready.then(({ type }) => {
      // Nobody was waiting for it, so the next run starts over instead of failing.
      if (type !== "ready" && this.spare === attempt) {
        this.spare = null;
        attempt.end();
      }
    });
  }

  /** A started worker, and another one starting behind it. */
  private async take(signal?: AbortSignal): Promise<Attempt> {
    this.startSpare();
    const attempt = this.spare!;
    this.spare = null;
    const aborted = new Promise<void>((resolve) =>
      signal?.addEventListener("abort", () => resolve(), { once: true }),
    );
    this.onWaiting(true);
    const started = await Promise.race([attempt.ready, aborted]);
    this.onWaiting(false);
    if (signal?.aborted) {
      // Still good: nothing has run in it, so the next run need not wait again.
      if (this.spare === null && !this.disposed) this.spare = attempt;
      else attempt.end();
      signal.throwIfAborted();
    }
    if (started?.type !== "ready") {
      attempt.end();
      const why = started && "message" in started ? started.message : "it took too long";
      console.warn("Python could not start:", why);
      throw new RunnerUnavailableError(why);
    }
    if (!this.disposed) this.startSpare();
    return attempt;
  }
}
