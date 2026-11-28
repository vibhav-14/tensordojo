import type { JudgeExecuteRequest } from "@tensordojo/shared";
import { describe, expect, it } from "vitest";
import { createJudgeClient, JudgeUnavailableError } from "./judge-client.js";

const request: JudgeExecuteRequest = {
  language: "python",
  code: "def f(x):\n    return x\n",
  function_name: "f",
  cases: [{ id: "test-1", inputs: { x: 1 }, expected: 1 }],
};

describe("createJudgeClient", () => {
  // Catches: a judge run that keeps burning compute after the user closed the tab.
  it("aborts the judge call when the caller's signal aborts", async () => {
    let judgeSignal: AbortSignal | undefined;
    const client = createJudgeClient({
      url: "http://judge.test/",
      secret: "test-judge-secret-123",
      fetch: (_input, init) =>
        new Promise((_resolve, reject) => {
          judgeSignal = init!.signal!;
          judgeSignal.addEventListener("abort", () => reject(judgeSignal!.reason));
        }),
    });
    const disconnect = new AbortController();

    const pending = client.execute(request, { signal: disconnect.signal });
    disconnect.abort();

    await expect(pending).rejects.toBeInstanceOf(JudgeUnavailableError);
    expect(judgeSignal!.aborted).toBe(true);
  });

  // Catches: a double slash or wrong path when JUDGE_URL ends with "/".
  it("calls /execute under the base URL", async () => {
    let called = "";
    const client = createJudgeClient({
      url: "http://judge.test/",
      secret: "test-judge-secret-123",
      fetch: async (input) => {
        called = String(input);
        return Response.json({ error: "busy" }, { status: 503 });
      },
    });

    await expect(client.execute(request, {})).rejects.toThrow("judge queue is full");
    expect(called).toBe("http://judge.test/execute");
  });
});
