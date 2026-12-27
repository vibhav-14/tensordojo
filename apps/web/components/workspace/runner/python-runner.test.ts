import type { PracticeTestsDto } from "@tensordojo/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CaseReply } from "./engine";
import type { RunnerReply, RunnerRequest } from "./protocol";
import {
  type Job,
  PythonRunner,
  RunnerUnavailableError,
  type RunnerWorker,
  TIME_LIMIT_MS,
} from "./python-runner";

const TESTS: PracticeTestsDto = {
  functionName: "f",
  referenceSolution: "reference",
  tolerance: { rtol: 0, atol: 0 },
  cases: [
    { id: "a", name: "First", inputs: { x: 1 }, expected: 1, isPublic: true },
    { id: "b", name: "Second", inputs: { x: 2 }, expected: 2, isPublic: true },
    { id: "secret-name", name: "Secret", inputs: { x: 3 }, expected: 3, isPublic: false },
  ],
};
const passed: CaseReply = {
  status: "passed",
  actual: 1,
  stdout: "",
  error: null,
  error_type: null,
};
const loadedOk: RunnerReply = {
  type: "load",
  result: { status: "ok", error: null, error_type: null },
};

/** Answers a request, or returns null to stay silent, as code in an endless loop does. */
type Script = (request: RunnerRequest, worker: number) => RunnerReply | null;

class FakeWorker implements RunnerWorker {
  onmessage: RunnerWorker["onmessage"] = null;
  onerror: RunnerWorker["onerror"] = null;
  terminated = false;
  readonly requests: RunnerRequest[] = [];
  constructor(
    private readonly script: Script,
    private readonly index: number,
  ) {}
  say(reply: RunnerReply) {
    queueMicrotask(() => {
      if (!this.terminated) this.onmessage?.({ data: reply } as MessageEvent<RunnerReply>);
    });
  }
  postMessage(request: RunnerRequest) {
    this.requests.push(request);
    const reply = this.script(request, this.index);
    if (reply) this.say(reply);
  }
  terminate() {
    this.terminated = true;
  }
}

let workers: FakeWorker[];
/** What each worker says once created; null leaves it starting. */
let onStart: (worker: number) => RunnerReply | null;

function runnerWith(script: Script, onWaiting?: (waiting: boolean) => void) {
  return new PythonRunner(() => {
    const worker = new FakeWorker(script, workers.length);
    workers.push(worker);
    const first = onStart(workers.length - 1);
    if (first) worker.say(first);
    return worker;
  }, onWaiting);
}
const passing: Script = (request) => {
  if (request.type === "load") return loadedOk;
  if (request.type === "reference")
    return { type: "reference", answers: request.inputs.map(() => "9") };
  return { type: "case", result: passed };
};
const job = (overrides: Partial<Job> = {}): Job => ({
  code: "mine",
  tests: TESTS,
  includeHidden: false,
  ...overrides,
});
const alive = () => workers.filter((w) => !w.terminated).length;

beforeEach(() => {
  vi.useFakeTimers();
  workers = [];
  onStart = () => ({ type: "ready" });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("PythonRunner", () => {
  it("runs the public cases for Run and every case for Submit, hidden ones by status only", async () => {
    const runner = runnerWith(passing);
    const run = await runner.run(job());
    expect(run).toMatchObject({ verdict: "accepted", passed: 2, total: 2 });
    const submit = await runner.run(job({ includeHidden: true }));
    expect(submit).toMatchObject({ verdict: "accepted", passed: 3, total: 3 });
    expect(submit.cases[2]).toMatchObject({
      name: "Hidden test 1",
      hidden: true,
      inputs: null,
      expected: null,
    });
    expect(JSON.stringify(submit)).not.toContain("ecret");
  });

  // Catches: state left by one attempt (a changed global, a patched NumPy) reaching the next.
  it("gives every attempt a worker of its own and keeps one started for the next", async () => {
    const runner = runnerWith(passing);
    await runner.run(job());
    await runner.run(job());
    expect(workers).toHaveLength(3);
    expect(workers.map((w) => w.terminated)).toEqual([true, true, false]);
    runner.dispose();
    expect(alive()).toBe(0);
  });

  // Catches: an endless loop hanging the page, or its worker going on burning the CPU.
  it("ends code that never returns when the time is up", async () => {
    const runner = runnerWith((request, worker) =>
      request.type === "case" && (request.inputs as { x: number }).x === 2
        ? null
        : passing(request, worker),
    );
    const result = runner.run(job({ includeHidden: true }));
    await vi.advanceTimersByTimeAsync(TIME_LIMIT_MS + 1);
    expect(await result).toMatchObject({
      verdict: "time_limit_exceeded",
      passed: 1,
      cases: [{ status: "passed" }, { status: "error" }, { status: "not_run" }],
    });
    expect(workers[0]!.terminated).toBe(true);
  });

  it("counts loading the code towards the time limit", async () => {
    const result = runnerWith(() => null).run(job());
    await vi.advanceTimersByTimeAsync(TIME_LIMIT_MS + 1);
    expect(await result).toMatchObject({ verdict: "time_limit_exceeded", passed: 0 });
  });

  it("goes on in a new worker after the code stops Python", async () => {
    const runner = runnerWith((request, worker) =>
      request.type === "case" && worker === 0
        ? { type: "crashed", message: "exit" }
        : passing(request, worker),
    );
    const result = await runner.run(job());
    expect(result).toMatchObject({
      verdict: "runtime_error",
      passed: 1,
      cases: [{ status: "error" }, { status: "passed" }],
    });
  });

  it.each([
    ["compile_error", "SyntaxError", "compile_error"],
    ["load_error", "ValueError", "runtime_error"],
    ["load_error", "MemoryError", "memory_limit_exceeded"],
  ] as const)("reports a %s of %s as %s", async (status, error_type, verdict) => {
    const runner = runnerWith(() => ({
      type: "load",
      result: { status, error: "what went wrong", error_type },
    }));
    expect(await runner.run(job())).toMatchObject({
      verdict,
      passed: 0,
      total: 2,
      stderr: "what went wrong",
      cases: [{ status: "not_run", expected: null }, { status: "not_run" }],
    });
  });

  describe("custom cases", () => {
    const customCases = [{ id: "custom-1", inputs: { x: 5 } }];

    it("are checked against the reference solution's answers", async () => {
      const result = await runnerWith(passing).run(job({ customCases }));
      expect(result.cases).toEqual([
        expect.objectContaining({ id: "custom-1", name: "Custom case 1", expected: 9 }),
      ]);
      expect(workers[0]!.requests.at(-1)).toMatchObject({ type: "case", expectedJson: "9" });
    });

    it("are refused when the reference solution cannot answer them", async () => {
      const runner = runnerWith(() => ({ type: "reference", answers: null }));
      const result = await runner.run(job({ customCases }));
      expect(result.verdict).toBe("internal_error");
      expect(result.stderr).toContain("reference solution");
    });
  });

  it("stops the worker at once when a run is aborted", async () => {
    const runner = runnerWith((request) => (request.type === "load" ? loadedOk : null));
    const controller = new AbortController();
    const result = runner.run(job(), controller.signal);
    const rejected = expect(result).rejects.toThrow("stop");
    await vi.advanceTimersByTimeAsync(10);
    controller.abort(new Error("stop"));
    await rejected;
    expect(workers[0]!.terminated).toBe(true);
  });

  // Catches: pressing Run again while Python downloads starting the download over.
  it("keeps a worker that was still starting when its run was aborted", async () => {
    onStart = () => null;
    const waiting: boolean[] = [];
    const runner = runnerWith(passing, (w) => waiting.push(w));
    const controller = new AbortController();
    const first = runner.run(job(), controller.signal);
    const rejected = expect(first).rejects.toThrow();
    controller.abort();
    await rejected;
    onStart = () => ({ type: "ready" });
    const second = runner.run(job());
    workers[0]!.say({ type: "ready" });
    expect((await second).verdict).toBe("accepted");
    expect(workers[0]!.requests.length).toBeGreaterThan(0);
    expect(waiting).toEqual([true, false, true, false]);
  });

  it("leaves nothing running when disposed while a run is still starting", async () => {
    onStart = () => null;
    const runner = runnerWith(passing);
    const controller = new AbortController();
    const rejected = expect(runner.run(job(), controller.signal)).rejects.toThrow();
    controller.abort();
    runner.dispose();
    await rejected;
    expect(alive()).toBe(0);
  });

  // Catches: leaving the page during Submit starting a spare Python that nothing ever ends.
  it("finishes a submission after the page is left, and leaves no worker behind", async () => {
    const runner = runnerWith((request, worker) =>
      request.type === "case" && worker === 0
        ? { type: "crashed", message: "exit" }
        : passing(request, worker),
    );
    runner.warmUp();
    runner.dispose();
    const result = await runner.run(job({ includeHidden: true }));
    expect(result.cases).toHaveLength(3);
    runner.warmUp();
    expect(alive()).toBe(0);

    runner.open();
    runner.warmUp();
    expect(alive()).toBe(1);
  });

  // Catches: a verdict the judge would not give, when starting again after a crash fails.
  it.each([
    [null, "time_limit_exceeded"],
    ["MemoryError", "memory_limit_exceeded"],
  ])("gives the next case the error (%s) of loading the code again", async (type, verdict) => {
    const runner = runnerWith((request, worker) => {
      if (worker === 0) {
        return request.type === "case" ? { type: "crashed", message: "exit" } : loadedOk;
      }
      const result = { status: "load_error", error: `${type}: x`, error_type: type } as const;
      return type ? { type: "load", result } : null;
    });
    const result = runner.run(job({ includeHidden: true }));
    await vi.advanceTimersByTimeAsync(TIME_LIMIT_MS + 1);
    expect(await result).toMatchObject({
      verdict,
      cases: [{ status: "error" }, { status: "error" }, { status: "not_run" }],
    });
  });

  // Catches: the API refusing a result whose time includes the hours a laptop was closed.
  it("never reports more time than the limit", async () => {
    const runner = runnerWith((request, worker) => {
      if (request.type === "case") vi.setSystemTime(Date.now() + 3_600_000);
      return passing(request, worker);
    });
    const now = vi.spyOn(performance, "now").mockImplementation(() => Date.now());
    const result = await runner.run(job());
    now.mockRestore();
    expect(result.cases[0]!.runtimeMs).toBe(TIME_LIMIT_MS);
  });

  it("says so when Python cannot start, and tries again on the next run", async () => {
    onStart = (worker) =>
      worker === 0 ? { type: "failed", message: "offline" } : { type: "ready" };
    const runner = runnerWith(passing);
    await expect(runner.run(job())).rejects.toThrow(RunnerUnavailableError);
    expect((await runner.run(job())).verdict).toBe("accepted");
  });

  it("does not fail a run because an earlier warm-up failed", async () => {
    onStart = (worker) =>
      worker === 0 ? { type: "failed", message: "offline" } : { type: "ready" };
    const runner = runnerWith(passing);
    runner.warmUp();
    await vi.advanceTimersByTimeAsync(1);
    expect((await runner.run(job())).verdict).toBe("accepted");
  });
});
