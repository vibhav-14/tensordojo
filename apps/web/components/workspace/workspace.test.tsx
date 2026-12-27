import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EditorView } from "@codemirror/view";
import type { Editor } from "@tiptap/core";
import type {
  CaseResultDto,
  ProblemDetailDto,
  RunResultDto,
  SubmissionSummaryDto,
  SubmitResultDto,
} from "@tensordojo/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { noteKey } from "@/components/engagement/queries";
import { AUTOSAVE_DELAY_MS } from "@/components/engagement/use-note-autosave";
import { ToastProvider } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SESSION_QUERY_KEY, type SessionUser } from "@/lib/session";
import { problemDetailQuery, submissionsQuery } from "./queries";
import { codeStorageKey } from "./use-saved-code";
import { type SubmitTarget, Workspace } from "./workspace";

// These tests take about a second alone but can exceed vitest's 5 s default when several
// suites run at once on a loaded machine, so each test gets more room.
vi.setConfig({ testTimeout: 30_000 });

const STARTER = "def sigmoid(x):\n    pass\n";

const PROBLEM: ProblemDetailDto = {
  kind: "function",
  runsIn: "judge",
  slug: "sigmoid",
  title: "Sigmoid Activation",
  difficulty: "easy",
  tags: [{ slug: "activation-functions", name: "Activation functions", problemCount: 2 }],
  isPremium: false,
  statementMd: "Squash every value into the range $(0, 1)$ with the **logistic** function.",
  starterCode: STARTER,
  visualizationKey: null,
  functionName: "sigmoid",
  parameters: [{ name: "x", type: "list[float]", description: "Real numbers.", example: "[0.0]" }],
  returns: { type: "list[float]", description: "Values in (0, 1)." },
  publicTestCases: [
    { id: "test-1", name: "zero maps to one half", inputs: { x: 0 } },
    { id: "test-2", name: "small 1-D array", inputs: { x: [-2, 0, 2] } },
  ],
  related: [{ slug: "leaky-relu", title: "ReLU and Leaky ReLU", difficulty: "easy" }],
  notation: [],
  solved: false,
  prevSlug: "min-max-normalize",
  nextSlug: "binary-cross-entropy",
};

const ADA: SessionUser = {
  id: "u1",
  email: "ada@example.com",
  name: "Ada Learner",
  username: null,
  plan: "free",
};

function caseResult(overrides: Partial<CaseResultDto> = {}): CaseResultDto {
  return {
    id: "test-1",
    name: "zero maps to one half",
    status: "passed",
    inputs: { x: 0 },
    actual: 0.5,
    expected: 0.5,
    stdout: "",
    error: null,
    runtimeMs: 3,
    hidden: false,
    ...overrides,
  };
}

function runResult(overrides: Partial<RunResultDto> = {}): RunResultDto {
  return {
    verdict: "accepted",
    passed: 1,
    total: 1,
    runtimeMs: 12,
    cases: [caseResult()],
    stderr: "",
    ...overrides,
  };
}

// --- A stand-in for the API, behind the real apiFetch ---------------------------------------

interface Request {
  method: string;
  path: string;
  body: unknown;
  signal: AbortSignal | null | undefined;
  keepalive: boolean;
}
type Handler = (request: Request) => Response | Promise<Response>;

const ok = (data: unknown) => Response.json({ status: "success", data });
const failure = (status: number, code: string, message: string, headers?: HeadersInit) =>
  Response.json({ status: "error", code, message }, { status, headers });

let requests: Request[] = [];
let handle: Handler;
// What the stand-in API has stored for the signed-in user.
let stored: { starred: boolean; note: unknown };

/** The routes the workspace reads besides run and submit, answered like the real API. */
const baseRoutes: Handler = ({ method, path, body }) => {
  if (method === "GET" && path === "/api/problems/sigmoid") return ok(PROBLEM);
  if (method === "GET" && path === "/api/problems/sigmoid/submissions") return ok([]);
  if (path === "/api/problems/sigmoid/star") {
    if (method === "PUT") stored.starred = true;
    if (method === "DELETE") stored.starred = false;
    return ok({ starred: stored.starred });
  }
  if (path === "/api/problems/sigmoid/note") {
    if (method === "PUT") stored.note = (body as { content: unknown }).content;
    const updatedAt = stored.note === null ? null : "2026-11-29T12:00:00.000Z";
    return ok({ slug: "sigmoid", content: stored.note, updatedAt });
  }
  return failure(404, "NOT_FOUND", "No route");
};

beforeEach(() => {
  requests = [];
  stored = { starred: false, note: null };
  handle = baseRoutes;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input));
      const request: Request = {
        method: init?.method ?? "GET",
        path: url.pathname,
        body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
        signal: init?.signal,
        keepalive: init?.keepalive ?? false,
      };
      requests.push(request);
      return handle(request);
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const executions = () => requests.filter((r) => r.method === "POST");

/** Answers run and submit with fixed results; everything else as the base routes do. */
function answer({ run, submit }: { run?: RunResultDto; submit?: SubmitResultDto }) {
  handle = (request) => {
    if (request.path === "/api/problems/sigmoid/run" && run) return ok(run);
    if (request.path === "/api/problems/sigmoid/submit" && submit) return ok(submit);
    return baseRoutes(request);
  };
}

/**
 * Renders the workspace with the cache as the server page leaves it. `"loading"` leaves the
 * session unresolved (its request never answers), like the moment before it loads; `"error"`
 * makes the session request fail, as when the API is briefly unreachable.
 */
function renderWorkspace({
  user = ADA as SessionUser | null | "loading" | "error",
  submitTarget = undefined as SubmitTarget | undefined,
  banner = undefined as ReactNode,
} = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } },
  });
  client.setQueryData(problemDetailQuery("sigmoid", null).queryKey, PROBLEM);
  if (user === "loading" || user === "error") {
    const answered = handle;
    const session = () =>
      user === "loading"
        ? new Promise<Response>(() => {})
        : failure(503, "INTERNAL", "Session lookup failed");
    handle = (request) => (request.path === "/api/session" ? session() : answered(request));
  } else {
    client.setQueryData(SESSION_QUERY_KEY, user);
  }
  const view = render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <ToastProvider>
          <Workspace slug="sigmoid" submitTarget={submitTarget} banner={banner} />
        </ToastProvider>
      </TooltipProvider>
    </QueryClientProvider>,
  );
  return { client, view, user: userEvent.setup() };
}

const editorBox = () => screen.findByRole("textbox", { name: "Solution code" });

/** Types into CodeMirror the way a keystroke does: a transaction on the live view. */
async function replaceCode(code: string) {
  const content = await editorBox();
  const view = EditorView.findFromDOM(content.closest<HTMLElement>(".cm-editor")!)!;
  act(() => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: code } }));
}

const runButton = () => screen.getByRole("button", { name: "Run" });
const submitButton = () => screen.getByRole("button", { name: "Submit" });

describe("Workspace", () => {
  // Catches: the page losing the statement, the signature or the starter code.
  it("shows the statement, the function signature and the starter code", async () => {
    renderWorkspace();
    expect(screen.getByRole("heading", { level: 1, name: "Sigmoid Activation" })).toBeVisible();
    expect(screen.getByText("logistic")).toBeVisible();
    expect(screen.getByText("def sigmoid(x: list[float]) -> list[float]:")).toBeVisible();
    expect(screen.getByRole("link", { name: /Next problem/ })).toHaveAttribute(
      "href",
      "/problems/binary-cross-entropy",
    );
    expect(await editorBox()).toHaveTextContent("def sigmoid(x):");
  });

  describe("saved code", () => {
    // Catches: a reload throwing away the user's work.
    it("starts from the code saved for this problem", async () => {
      localStorage.setItem(codeStorageKey("sigmoid"), "def sigmoid(x):\n    return 1\n");
      renderWorkspace();
      expect(await editorBox()).toHaveTextContent("return 1");
    });

    it("saves edits shortly after typing stops", async () => {
      renderWorkspace();
      await replaceCode("def sigmoid(x):\n    return 2\n");
      await waitFor(() =>
        expect(localStorage.getItem(codeStorageKey("sigmoid"))).toBe(
          "def sigmoid(x):\n    return 2\n",
        ),
      );
    });

    // Catches: a reload within the debounce window losing the last keystrokes.
    it("saves at once when the page is hidden", async () => {
      renderWorkspace();
      await replaceCode("draft");
      window.dispatchEvent(new Event("pagehide"));
      expect(localStorage.getItem(codeStorageKey("sigmoid"))).toBe("draft");
    });

    // Catches: switching tabs or apps on mobile (no pagehide) losing the last keystrokes.
    it("saves at once when the tab is hidden", async () => {
      renderWorkspace();
      await replaceCode("draft on a phone");
      const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
      document.dispatchEvent(new Event("visibilitychange"));
      visibility.mockRestore();
      expect(localStorage.getItem(codeStorageKey("sigmoid"))).toBe("draft on a phone");
    });

    // Catches: reset happening without a confirm, or the old code coming back on reload.
    it("resets to the starter code only after confirming, and forgets the saved code", async () => {
      localStorage.setItem(codeStorageKey("sigmoid"), "mine");
      const { user } = renderWorkspace();
      expect(await editorBox()).toHaveTextContent("mine");

      await user.click(screen.getByRole("button", { name: "Reset" }));
      await user.click(screen.getByRole("button", { name: "Keep my code" }));
      expect(await editorBox()).toHaveTextContent("mine");

      await user.click(screen.getByRole("button", { name: "Reset" }));
      const dialog = screen.getByRole("dialog", { name: "Reset to the starter code?" });
      await user.click(within(dialog).getByRole("button", { name: "Reset code" }));
      expect(await editorBox()).toHaveTextContent("def sigmoid(x):");
      expect(localStorage.getItem(codeStorageKey("sigmoid"))).toBeNull();
    });
  });

  describe("custom cases", () => {
    // Catches: invalid inputs reaching the API, or the user not told what is wrong.
    it("prefills from the last case and checks the JSON as it is typed", async () => {
      const { user } = renderWorkspace();
      await user.click(screen.getByRole("button", { name: "+ Add custom case" }));
      const input = screen.getByRole("textbox", { name: /Inputs for custom case 1/ });
      await waitFor(() => expect(input).toHaveFocus());
      expect(JSON.parse((input as HTMLTextAreaElement).value)).toEqual({ x: [-2, 0, 2] });

      await user.clear(input);
      await user.click(input);
      await user.paste('{"x": [1, 2]');
      expect(input).toHaveAccessibleDescription(/not valid JSON/);
      expect(input).toHaveAttribute("aria-invalid", "true");

      await user.clear(input);
      await user.paste('{"z": [1, 2]}');
      expect(input).toHaveAccessibleDescription(/Missing "x"\. Unexpected "z"\./);

      await user.clear(input);
      await user.paste('{"x": [1, 2]}');
      expect(input).toHaveAttribute("aria-invalid", "false");
      expect(input).not.toHaveAccessibleDescription();
    });

    // Catches: more cases than the API accepts being added.
    it("stops at twenty custom cases", async () => {
      const { user } = renderWorkspace();
      const add = screen.getByRole("button", { name: "+ Add custom case" });
      for (let i = 0; i < 20; i++) await user.click(add);
      expect(add).toBeDisabled();
      expect(screen.getByRole("tab", { name: "Custom 20" })).toBeInTheDocument();
      expect(screen.getByText(/20 custom cases is the most/)).toBeVisible();
    });

    it("can be removed, after which Run uses the examples again", async () => {
      answer({ run: runResult() });
      const { user } = renderWorkspace();
      await user.click(screen.getByRole("button", { name: "+ Add custom case" }));
      await user.click(screen.getByRole("button", { name: "Remove case" }));
      expect(screen.queryByRole("tab", { name: "Custom 1" })).not.toBeInTheDocument();
      await user.click(runButton());
      await waitFor(() => expect(executions()).toHaveLength(1));
      expect(executions()[0]!.body).toEqual({ code: STARTER });
    });
  });

  describe("Run", () => {
    // Catches: Run sending an empty or stale testCases list instead of the public cases.
    it("sends only the code when there are no custom cases", async () => {
      answer({ run: runResult() });
      const { user } = renderWorkspace();
      await editorBox();
      await user.click(runButton());
      await waitFor(() => expect(executions()).toHaveLength(1));
      expect(executions()[0]).toMatchObject({
        path: "/api/problems/sigmoid/run",
        body: { code: STARTER },
      });
    });

    it("sends the custom cases, and only those, when any exist", async () => {
      answer({ run: runResult() });
      const { user } = renderWorkspace();
      await user.click(screen.getByRole("button", { name: "+ Add custom case" }));
      const input = screen.getByRole("textbox", { name: /Inputs for custom case 1/ });
      await user.clear(input);
      await user.paste('{"x": [5]}');
      await user.click(runButton());
      await waitFor(() => expect(executions()).toHaveLength(1));
      expect(executions()[0]!.body).toEqual({
        code: STARTER,
        testCases: [{ id: "custom-1", inputs: { x: [5] } }],
      });
    });

    // Catches: a run the API would reject (400) being sent, with no pointer to the bad case.
    it("does not run while a custom case is invalid and focuses that case", async () => {
      const { user } = renderWorkspace();
      await user.click(screen.getByRole("button", { name: "+ Add custom case" }));
      await user.click(screen.getByRole("button", { name: "+ Add custom case" }));
      await user.click(screen.getByRole("tab", { name: "Custom 1" }));
      const first = screen.getByRole("textbox", { name: /Inputs for custom case 1/ });
      await user.clear(first);
      await user.paste("{");
      await user.click(screen.getByRole("tab", { name: /Custom 2/ }));

      await user.click(runButton());
      expect(executions()).toHaveLength(0);
      await waitFor(() =>
        expect(screen.getByRole("textbox", { name: /Inputs for custom case 1/ })).toHaveFocus(),
      );
    });

    // Catches: focus left on Run when the bad case is already the one on screen (no re-render).
    it("focuses the invalid case even when it is already selected", async () => {
      const { user } = renderWorkspace();
      await user.click(screen.getByRole("button", { name: "+ Add custom case" }));
      const input = screen.getByRole("textbox", { name: /Inputs for custom case 1/ });
      await user.clear(input);
      await user.paste("{");
      await user.click(runButton());
      await waitFor(() => expect(input).toHaveFocus());
      expect(executions()).toHaveLength(0);
    });

    // Catches: a slow earlier run overwriting a newer one, or piling up judge work.
    it("aborts the run in flight when Run is pressed again", async () => {
      let first = true;
      handle = (request) => {
        if (request.path !== "/api/problems/sigmoid/run") return baseRoutes(request);
        if (first) {
          first = false;
          return new Promise<Response>((_resolve, reject) =>
            request.signal?.addEventListener("abort", () => reject(request.signal?.reason)),
          );
        }
        return ok(runResult({ verdict: "wrong_answer", passed: 0 }));
      };
      const { user } = renderWorkspace();
      await user.click(runButton());
      await waitFor(() => expect(executions()).toHaveLength(1));
      expect(runButton()).toHaveAttribute("aria-busy", "true");

      await user.click(runButton());
      await waitFor(() => expect(executions()).toHaveLength(2));
      expect(executions()[0]!.signal?.aborted).toBe(true);
      expect(await screen.findByRole("img", { name: "Verdict: Wrong answer" })).toBeVisible();
      expect(screen.queryByText(/judge is unavailable/)).not.toBeInTheDocument();
      expect(runButton()).not.toHaveAttribute("aria-busy");
    });

    // Catches: a run finishing after a submit and replacing the graded result on screen.
    it("submit aborts a run in flight, and Run waits while a submit is grading", async () => {
      let releaseSubmit: (response: Response) => void = () => {};
      handle = (request) => {
        if (request.path.endsWith("/run")) {
          return new Promise<Response>((_resolve, reject) =>
            request.signal?.addEventListener("abort", () => reject(request.signal?.reason)),
          );
        }
        if (request.path.endsWith("/submit")) {
          return new Promise<Response>((resolve) => (releaseSubmit = resolve));
        }
        return baseRoutes(request);
      };
      const { user } = renderWorkspace();
      await user.click(runButton());
      await waitFor(() => expect(executions()).toHaveLength(1));

      await user.click(submitButton());
      await waitFor(() => expect(executions()).toHaveLength(2));
      expect(executions()[0]!.signal?.aborted).toBe(true);
      expect(runButton()).toBeDisabled();
      (await editorBox()).focus();
      await user.keyboard("{Control>}{Enter}{/Control}");
      expect(executions()).toHaveLength(2);

      releaseSubmit(
        ok({
          ...runResult({ verdict: "wrong_answer", passed: 0 }),
          submissionId: "s1",
          firstSolve: false,
        }),
      );
      expect(await screen.findByText("Submission")).toBeVisible();
      expect(screen.getByRole("img", { name: "Verdict: Wrong answer" })).toBeVisible();
      expect(runButton()).toBeEnabled();
    });

    // Catches: a double click grading the same code twice.
    it("ignores Submit while a submit is in flight", async () => {
      let release: (response: Response) => void = () => {};
      handle = (request) =>
        request.path === "/api/problems/sigmoid/submit"
          ? new Promise<Response>((resolve) => (release = resolve))
          : baseRoutes(request);
      const { user } = renderWorkspace();
      await user.click(submitButton());
      expect(submitButton()).toBeDisabled();
      await user.keyboard("{Control>}{Shift>}{Enter}{/Shift}{/Control}");
      expect(executions()).toHaveLength(1);
      release(ok({ ...runResult(), submissionId: "s1", firstSolve: false }));
      await waitFor(() => expect(submitButton()).toBeEnabled());
    });
  });

  describe("signed out", () => {
    // Catches: anonymous visitors hitting a 401 instead of being told to sign in.
    it("asks the visitor to sign in instead of running", async () => {
      const { user } = renderWorkspace({ user: null });
      await user.click(runButton());
      const dialog = screen.getByRole("dialog", { name: "Sign in to run your code" });
      expect(within(dialog).getByRole("link", { name: "Sign in" })).toHaveAttribute(
        "href",
        "/auth?redirect=%2Fproblems%2Fsigmoid",
      );
      await user.click(within(dialog).getByRole("button", { name: "Not now" }));
      await user.click(submitButton());
      expect(screen.getByRole("dialog", { name: "Sign in to run your code" })).toBeVisible();
      expect(executions()).toHaveLength(0);
    });

    it("keeps Run and Submit disabled until the session is known", () => {
      renderWorkspace({ user: "loading" });
      expect(runButton()).toBeDisabled();
      expect(submitButton()).toBeDisabled();
    });
  });

  describe("session lookup failed", () => {
    // Catches: a signed-in user told to sign in because /api/session hiccuped; the run
    // endpoint decides, and its 401 still reaches a real visitor.
    it("lets the API decide instead of showing the sign-in prompt", async () => {
      answer({ run: runResult() });
      const { user } = renderWorkspace({ user: "error" });
      await waitFor(() => expect(runButton()).toBeEnabled());
      await user.click(runButton());
      expect(await screen.findByRole("img", { name: "Verdict: Accepted" })).toBeVisible();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("still prompts a real visitor to sign in when the API answers 401", async () => {
      handle = (request) =>
        request.method === "POST"
          ? failure(401, "AUTH_REQUIRED", "Sign in first")
          : baseRoutes(request);
      const { user } = renderWorkspace({ user: "error" });
      await waitFor(() => expect(runButton()).toBeEnabled());
      await user.click(runButton());
      expect(await screen.findByText("Sign in to keep going")).toBeVisible();
    });
  });

  describe("results", () => {
    // Catches: the user not seeing which values are wrong.
    it("shows a wrong answer with the differing values marked", async () => {
      answer({
        run: runResult({
          verdict: "wrong_answer",
          passed: 1,
          total: 2,
          cases: [
            caseResult(),
            caseResult({
              id: "test-2",
              name: "small 1-D array",
              status: "failed",
              inputs: { x: [-2, 0, 2] },
              expected: [0.119, 0.5, 0.881],
              actual: [0.119, 0.4, 0.881],
              stdout: "debug line\n",
            }),
          ],
        }),
      });
      const { user } = renderWorkspace();
      await user.click(runButton());

      await screen.findByText("1 / 2 passed · 12 ms");
      // Focus lands on the banner, which a screen reader names briefly; the full sentence is
      // announced once, by the status region.
      expect(screen.getByRole("group", { name: "Run result" })).toHaveFocus();
      expect(screen.getByRole("img", { name: "Verdict: Wrong answer" })).toBeVisible();
      // The first failing case opens by default.
      expect(screen.getByRole("tab", { name: "Case 2, failed" })).toHaveAttribute(
        "aria-selected",
        "true",
      );
      expect(screen.getByText("Differs at index 1")).toBeVisible();
      expect(screen.getByText("debug line")).toBeVisible();
      expect(screen.getByRole("status")).toHaveTextContent(
        "Run finished: Wrong answer, 1 of 2 tests passed.",
      );
      expect(screen.getAllByText(/Run finished/)).toHaveLength(1);
    });

    // Catches: an error verdict shown without the traceback the user needs.
    it.each([
      ["runtime_error", "Runtime error", "ZeroDivisionError: division by zero"],
      ["compile_error", "Compile error", "SyntaxError: invalid syntax (line 2)"],
      ["time_limit_exceeded", "Time limit exceeded", ""],
      ["memory_limit_exceeded", "Memory limit exceeded", ""],
    ] as const)("shows %s with its label and error output", async (verdict, label, stderr) => {
      answer({
        run: runResult({
          verdict,
          passed: 0,
          cases: [caseResult({ status: "error", actual: null, error: stderr || null })],
          stderr,
        }),
      });
      const { user } = renderWorkspace();
      await user.click(runButton());
      expect(await screen.findByText(label)).toBeVisible();
      expect(screen.getByRole("img", { name: "Verdict: Error" })).toBeVisible();
      if (stderr) expect(screen.getByLabelText("Error output")).toHaveTextContent(stderr);
    });

    // Catches: judge trouble shown as the user's fault, or no way to try again.
    it("shows the judge's message for internal_error with a Retry that runs again", async () => {
      answer({
        run: runResult({
          verdict: "internal_error",
          passed: 0,
          cases: [],
          stderr: "The judge restarted mid-run. Try again.",
        }),
      });
      const { user } = renderWorkspace();
      await user.click(runButton());
      expect(await screen.findByText("Judge error")).toBeVisible();
      expect(screen.getByText("The judge restarted mid-run. Try again.")).toBeVisible();
      await user.click(screen.getByRole("button", { name: "Retry" }));
      await waitFor(() => expect(executions()).toHaveLength(2));
    });

    // Catches: hidden inputs or outputs leaking into the page, or hidden failures not shown.
    it("shows hidden tests by name and outcome only", async () => {
      answer({
        submit: {
          ...runResult({
            verdict: "wrong_answer",
            passed: 1,
            total: 2,
            cases: [
              caseResult(),
              caseResult({
                id: "hidden-1",
                name: "Hidden test 1",
                status: "failed",
                hidden: true,
                inputs: null,
                actual: null,
                expected: null,
              }),
              ...(["error", "not_run"] as const).map((status, i) =>
                caseResult({
                  id: `hidden-${i + 2}`,
                  name: `Hidden test ${i + 2}`,
                  status,
                  hidden: true,
                  inputs: null,
                  actual: null,
                  expected: null,
                  runtimeMs: 0,
                }),
              ),
            ],
          }),
          submissionId: "s1",
          firstSolve: false,
        },
      });
      const { user } = renderWorkspace();
      await user.click(submitButton());
      const hidden = await screen.findByRole("list", { name: "Hidden tests" });
      expect(hidden).toHaveTextContent("Hidden test 1 — failed");
      // The words match the icon: an error or a test that never ran is not "failed".
      expect(hidden).toHaveTextContent("Hidden test 2 — error");
      expect(hidden).toHaveTextContent("Hidden test 3 — not run");
      expect(screen.queryByRole("tab", { name: /Case 2/ })).not.toBeInTheDocument();
    });
  });

  describe("accepted submit", () => {
    // Catches: the solved mark, the catalogue's ticks or the submissions list going stale.
    it("celebrates, marks the problem solved and refreshes the problem, list and submissions", async () => {
      answer({
        submit: {
          ...runResult({ passed: 3, total: 3 }),
          submissionId: "s1",
          firstSolve: true,
        },
      });
      const { client, user } = renderWorkspace();
      client.setQueryData(["problems", "list", ""], { items: [] });
      client.setQueryData(submissionsQuery("sigmoid", ADA.id).queryKey, []);
      client.setQueryData(["study-plans", "list", null], []);
      expect(screen.queryByText("Solved")).not.toBeInTheDocument();

      await user.click(submitButton());
      expect(await screen.findByText("First solve!")).toBeVisible();
      expect(screen.getByText(/lit block in your city/)).toBeVisible();
      expect(screen.getByText("Solved")).toBeVisible();
      expect(client.getQueryState(["problems", "list", ""])?.isInvalidated).toBe(true);
      // Catches: study plan progress lagging behind a first solve until its cache goes stale.
      expect(client.getQueryState(["study-plans", "list", null])?.isInvalidated).toBe(true);
      expect(
        client.getQueryState(submissionsQuery("sigmoid", ADA.id).queryKey)?.isInvalidated,
      ).toBe(true);
      // The detail is on screen, so invalidating it refetches it straight away.
      await waitFor(() =>
        expect(requests.some((r) => r.method === "GET" && r.path === "/api/problems/sigmoid")).toBe(
          true,
        ),
      );
    });
  });

  describe("submit target", () => {
    const accepted: SubmitResultDto = { ...runResult(), submissionId: "s1", firstSolve: false };

    // Catches: a contest submission sent to the problem's own endpoint, where it would not
    // count for the contest.
    it("sends Submit to the target instead of the problem's endpoint", async () => {
      const submit = vi.fn(async () => ({ ...accepted, firstSolve: true }));
      const { user } = renderWorkspace({
        submitTarget: { submit, blockedReason: null },
        banner: <p>Contest bar</p>,
      });
      expect(screen.getByText("Contest bar")).toBeVisible();
      await user.click(submitButton());
      expect(await screen.findByRole("img", { name: "Verdict: Accepted" })).toBeVisible();
      expect(submit).toHaveBeenCalledWith(STARTER, undefined);
      // Catches: a contest reading the whole catalogue, or promising a block it does not light.
      expect(screen.queryByText(/lit block in your city/)).not.toBeInTheDocument();
      expect(requests.some(({ path }) => path === "/api/problems")).toBe(false);
      expect(executions()).toEqual([]);
    });

    // Catches: a submission attempted outside the contest window by click or by shortcut.
    it("keeps Submit off, button and shortcut, while the target is blocked", async () => {
      const submit = vi.fn(async () => accepted);
      const { user } = renderWorkspace({
        submitTarget: { submit, blockedReason: "The contest has ended." },
      });
      expect(submitButton()).toBeDisabled();
      (await editorBox()).focus();
      await user.keyboard("{Control>}{Shift>}{Enter}{/Shift}{/Control}");
      expect(submit).not.toHaveBeenCalled();
      expect(runButton()).toBeEnabled();
    });
  });

  describe("errors", () => {
    // Catches: a rate limit shown as a crash, without how long to wait.
    // Through the real apiFetch: the seconds come from the Retry-After header, not the message.
    it("shows how long to wait when rate limited", async () => {
      handle = (request) =>
        request.method === "POST"
          ? failure(429, "RATE_LIMITED", "Too many runs.", { "Retry-After": "12" })
          : baseRoutes(request);
      const { user } = renderWorkspace();
      await user.click(runButton());
      expect(await screen.findByText("Slow down a little")).toBeVisible();
      expect(screen.getByText("You can run again in 12 seconds.")).toBeVisible();
    });

    // Catches: an expired session leaving the user stuck with no way back in.
    it("prompts to sign in again on 401", async () => {
      handle = (request) =>
        request.method === "POST"
          ? failure(401, "AUTH_REQUIRED", "Sign in first")
          : baseRoutes(request);
      const { user } = renderWorkspace();
      await user.click(runButton());
      expect(await screen.findByText("Sign in to keep going")).toBeVisible();
      expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
        "href",
        "/auth?redirect=%2Fproblems%2Fsigmoid",
      );
    });

    it("shows the API's message for a rejected request", async () => {
      handle = (request) =>
        request.method === "POST"
          ? failure(400, "VALIDATION", "Case custom-1 has unexpected keys: z")
          : baseRoutes(request);
      const { user } = renderWorkspace();
      await user.click(runButton());
      expect(await screen.findByText("Case custom-1 has unexpected keys: z")).toBeVisible();
    });

    // Catches: a judge outage leaving a blank panel or no way to try again.
    it("offers to try again when the judge is down", async () => {
      handle = (request) =>
        request.method === "POST"
          ? failure(502, "INTERNAL", "Judge unavailable")
          : baseRoutes(request);
      const { user } = renderWorkspace();
      await user.click(runButton());
      expect(await screen.findByText("The judge is unavailable")).toBeVisible();
      expect(screen.getByRole("group", { name: "Run failed" })).toHaveFocus();
      await user.click(screen.getByRole("button", { name: "Try again" }));
      await waitFor(() => expect(executions()).toHaveLength(2));
    });
  });

  // Catches: one learner's results and solved mark left on the page for the next one.
  it("starts afresh for another account, but not when the session merely ends", async () => {
    const { client } = renderWorkspace();
    const editor = await editorBox();
    act(() => client.setQueryData(SESSION_QUERY_KEY, null));
    await act(async () => {});
    expect(editor).toBeInTheDocument();
    act(() => client.setQueryData(SESSION_QUERY_KEY, { ...ADA, id: "bob" }));
    await waitFor(() => expect(editor).not.toBeInTheDocument());
  });

  describe("submissions tab", () => {
    it("lists the user's submissions with verdict, score and runtime", async () => {
      const submissions: SubmissionSummaryDto[] = [
        {
          id: "s2",
          language: "python",
          verdict: "runtime_error",
          passed: 2,
          total: 5,
          runtimeMs: 40,
          verified: false,
          createdAt: new Date().toISOString(),
        },
      ];
      handle = (request) =>
        request.path === "/api/problems/sigmoid/submissions"
          ? ok(submissions)
          : baseRoutes(request);
      const { user } = renderWorkspace();
      await user.click(screen.getByRole("tab", { name: "Submissions" }));
      const list = await screen.findByRole("list", { name: "Your submissions" });
      expect(list).toHaveTextContent("Runtime error");
      expect(list).toHaveTextContent("2 / 5 passed");
      expect(list).toHaveTextContent("40 ms");
      expect(list).toHaveTextContent("just now");
    });

    it("says so when there are none yet", async () => {
      const { user } = renderWorkspace();
      await user.click(screen.getByRole("tab", { name: "Submissions" }));
      expect(await screen.findByText("No submissions yet")).toBeVisible();
    });

    it("asks a visitor to sign in instead of fetching", async () => {
      const { user } = renderWorkspace({ user: null });
      await user.click(screen.getByRole("tab", { name: "Submissions" }));
      expect(screen.getByText("Sign in to see your submissions")).toBeVisible();
      expect(requests.some((r) => r.path.endsWith("/submissions"))).toBe(false);
    });
  });

  describe("star", () => {
    // One stable name; the state is in aria-pressed, so a screen reader hears "pressed".
    const starButton = () => screen.findByRole("button", { name: "Star Sigmoid Activation" });
    const starWrites = () => requests.filter((r) => r.method === "PUT" || r.method === "DELETE");

    // Catches: the star not reaching the API, or the button not showing the new state at once.
    it("stars and unstars the problem", async () => {
      const { user } = renderWorkspace();
      const star = await starButton();
      await waitFor(() => expect(star).toBeEnabled());
      expect(star).toHaveAttribute("aria-pressed", "false");

      await user.click(star);
      expect(await starButton()).toHaveAttribute("aria-pressed", "true");
      await waitFor(() => expect(stored.starred).toBe(true));

      await user.click(await starButton());
      expect(await starButton()).toHaveAttribute("aria-pressed", "false");
      await waitFor(() => expect(stored.starred).toBe(false));
      expect(starWrites()).toMatchObject([
        { method: "PUT", path: "/api/problems/sigmoid/star" },
        { method: "DELETE", path: "/api/problems/sigmoid/star" },
      ]);
    });

    // Catches: a double click racing two requests, so the server can end up starred while
    // the button shows unstarred (or the reverse).
    it("sends a double click's two toggles one after the other", async () => {
      const held: (() => void)[] = [];
      handle = (request) =>
        request.path === "/api/problems/sigmoid/star" && request.method !== "GET"
          ? new Promise<Response>((resolve) =>
              held.push(() => resolve(baseRoutes(request) as Response)),
            )
          : baseRoutes(request);
      const { user } = renderWorkspace();
      const star = await starButton();
      await waitFor(() => expect(star).toBeEnabled());
      await user.click(star);
      await user.click(star);
      expect(await starButton()).toHaveAttribute("aria-pressed", "false");
      await waitFor(() => expect(starWrites()).toHaveLength(1));

      act(() => held.shift()!());
      await waitFor(() => expect(starWrites()).toHaveLength(2));
      expect(starWrites().map((r) => r.method)).toEqual(["PUT", "DELETE"]);
      act(() => held.shift()!());
      await waitFor(() => expect(stored.starred).toBe(false));
      expect(await starButton()).toHaveAttribute("aria-pressed", "false");
    });

    // Catches: a failed request leaving the button showing a star the server never stored.
    it("puts the star back and says so when the request fails", async () => {
      handle = (request) =>
        request.path === "/api/problems/sigmoid/star" && request.method === "PUT"
          ? failure(500, "INTERNAL", "Database down")
          : baseRoutes(request);
      const { user } = renderWorkspace();
      const star = await starButton();
      await waitFor(() => expect(star).toBeEnabled());
      await user.click(star);
      expect(await screen.findByText("Couldn't update the star")).toBeVisible();
      expect(await starButton()).toHaveAttribute("aria-pressed", "false");
    });

    // Catches: a visitor's click sending a request that can only 401.
    it("asks a visitor to sign in instead", async () => {
      const { user } = renderWorkspace({ user: null });
      await user.click(await starButton());
      const dialog = screen.getByRole("dialog", { name: "Sign in to star problems" });
      expect(within(dialog).getByRole("link", { name: "Sign in" })).toHaveAttribute(
        "href",
        `/auth?redirect=${encodeURIComponent(window.location.pathname)}`,
      );
      expect(requests.some((r) => r.path.endsWith("/star"))).toBe(false);
    });

    // Catches: a signed-in user told to sign in because /api/session hiccuped; the star
    // endpoint decides, as Run does.
    it("lets the API decide when the session lookup failed", async () => {
      const { user } = renderWorkspace({ user: "error" });
      const star = await starButton();
      await waitFor(() => expect(star).toBeEnabled());
      await user.click(star);
      await waitFor(() => expect(stored.starred).toBe(true));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    // Catches: a real visitor (session lookup down, API says 401) shown a generic error
    // instead of the way to sign in.
    it("prompts to sign in when the API answers 401", async () => {
      handle = (request) =>
        request.path === "/api/problems/sigmoid/star"
          ? failure(401, "AUTH_REQUIRED", "Sign in to continue")
          : baseRoutes(request);
      const { user } = renderWorkspace({ user: "error" });
      const star = await starButton();
      await waitFor(() => expect(star).toBeEnabled());
      await user.click(star);
      expect(await screen.findByRole("dialog", { name: "Sign in to star problems" })).toBeVisible();
      // The open dialog hides the page from the accessibility tree.
      expect(
        screen.getByRole("button", { name: "Star Sigmoid Activation", hidden: true }),
      ).toHaveAttribute("aria-pressed", "false");
    });
  });

  describe("notes tab", () => {
    const noteRequests = () => requests.filter((r) => r.path === "/api/problems/sigmoid/note");
    const notePuts = () => noteRequests().filter((r) => r.method === "PUT");
    const notesBox = () =>
      screen.findByRole("textbox", { name: "Notes" }, { timeout: SAVE_WAIT_MS });

    /** The live Tiptap editor behind the Notes textbox, to type the way a keystroke does. */
    async function notesEditor(): Promise<Editor> {
      const box = await notesBox();
      return (box as unknown as { editor: Editor }).editor;
    }

    /** Holds every note save until released, to stage a save still in flight. */
    function holdNoteSaves() {
      const held: (() => void)[] = [];
      handle = (request) =>
        request.method === "PUT" && request.path === "/api/problems/sigmoid/note"
          ? new Promise<Response>((resolve) =>
              held.push(() => resolve(baseRoutes(request) as Response)),
            )
          : baseRoutes(request);
      return held;
    }
    // A save fires a second after typing stops; a loaded machine can take several more to
    // render it, so waits for a save are generous (they return as soon as it lands).
    const SAVE_WAIT_MS = 15_000;
    const paragraphDoc = (text: string) => ({
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text }] }],
    });

    // Catches: edits typed while a save is in flight being lost or saved out of order, and
    // unsaved text written into the cache as if the server had it.
    it("saves what was typed during an in-flight save once that save returns", async () => {
      const held = holdNoteSaves();
      const { client, user } = renderWorkspace();
      await user.click(screen.getByRole("tab", { name: "Notes" }));
      const editor = await notesEditor();
      act(() => void editor.commands.insertContent("one"));
      await waitFor(() => expect(notePuts()).toHaveLength(1), { timeout: SAVE_WAIT_MS });
      expect(client.getQueryData(noteKey(ADA.id, "sigmoid"))).toMatchObject({ content: null });

      act(() => void editor.commands.insertContent(" two"));
      await new Promise((resolve) => setTimeout(resolve, AUTOSAVE_DELAY_MS * 1.5));
      expect(notePuts()).toHaveLength(1);
      act(() => held.shift()!());
      await waitFor(() => expect(notePuts()).toHaveLength(2), { timeout: SAVE_WAIT_MS });
      expect(notePuts()[1]!.body).toEqual({ content: paragraphDoc("one two") });
      expect(screen.getByText("Saving…")).toBeVisible();

      act(() => held.shift()!());
      expect(await screen.findByText("Saved", {}, { timeout: SAVE_WAIT_MS })).toBeVisible();
      expect(client.getQueryData(noteKey(ADA.id, "sigmoid"))).toMatchObject({
        content: paragraphDoc("one two"),
      });
    });

    // Catches: closing the tab while an earlier save is in flight dropping the latest words,
    // because the unload save waited for a response the page never lives to see.
    it("sends the unload save at once even while another save is in flight", async () => {
      holdNoteSaves();
      const { user } = renderWorkspace();
      await user.click(screen.getByRole("tab", { name: "Notes" }));
      const editor = await notesEditor();
      act(() => void editor.commands.insertContent("one"));
      await waitFor(() => expect(notePuts()).toHaveLength(1), { timeout: SAVE_WAIT_MS });

      act(() => void editor.commands.insertContent(" two"));
      window.dispatchEvent(new Event("pagehide"));
      await waitFor(() => expect(notePuts()).toHaveLength(2));
      expect(notePuts()[1]).toMatchObject({
        keepalive: true,
        body: { content: paragraphDoc("one two") },
      });
    });

    // Catches: a note the server refuses (say, a link it does not accept) failing with no
    // hint of why, so retrying forever cannot help.
    it("shows why the server refused a save", async () => {
      handle = (request) =>
        request.method === "PUT" && request.path === "/api/problems/sigmoid/note"
          ? failure(400, "VALIDATION", "Invalid note: a link needs an href")
          : baseRoutes(request);
      const { user } = renderWorkspace();
      await user.click(screen.getByRole("tab", { name: "Notes" }));
      const editor = await notesEditor();
      act(() => void editor.commands.insertContent("x"));
      window.dispatchEvent(new Event("pagehide"));
      expect(await screen.findByText(/Invalid note: a link needs an href/)).toBeVisible();
    });

    // Catches: a signed-in user's notes hidden behind a sign-in prompt because /api/session
    // hiccuped, and a real visitor in that state shown an error instead of the way in.
    it("lets the API decide when the session lookup failed", async () => {
      stored.note = paragraphDoc("still here");
      const { user } = renderWorkspace({ user: "error" });
      await user.click(screen.getByRole("tab", { name: "Notes" }));
      expect(await notesBox()).toHaveTextContent("still here");
    });

    it("shows the sign-in prompt when the API answers 401", async () => {
      handle = (request) =>
        request.path === "/api/problems/sigmoid/note"
          ? failure(401, "AUTH_REQUIRED", "Sign in to continue")
          : baseRoutes(request);
      const { user } = renderWorkspace({ user: "error" });
      await user.click(screen.getByRole("tab", { name: "Notes" }));
      expect(await screen.findByText("Sign in to keep notes")).toBeVisible();
    });

    // Catches: the note loaded with the page (a request per problem view) instead of lazily.
    it("loads the saved note only when the tab is first opened", async () => {
      stored.note = {
        type: "doc",
        content: [{ type: "paragraph", content: [{ type: "text", text: "Subtract the max" }] }],
      };
      const { user } = renderWorkspace();
      await editorBox();
      expect(noteRequests()).toHaveLength(0);

      await user.click(screen.getByRole("tab", { name: "Notes" }));
      expect(await notesBox()).toHaveTextContent("Subtract the max");
      expect(screen.getByText("Saved")).toBeVisible();
      await user.click(screen.getByRole("tab", { name: "Test cases" }));
      await user.click(screen.getByRole("tab", { name: "Notes" }));
      expect(noteRequests()).toHaveLength(1);
    });

    // Catches: edits never saved, saved on every keystroke, or the status line lying about it.
    it("saves a second after typing stops and says so", async () => {
      const { user } = renderWorkspace();
      await user.click(screen.getByRole("tab", { name: "Notes" }));
      const editor = await notesEditor();
      act(() => {
        editor.commands.insertContent("first");
        editor.commands.insertContent(" thought");
      });
      expect(screen.getByText("Saving…")).toBeVisible();
      expect(notePuts()).toHaveLength(0);

      expect(await screen.findByText("Saved", {}, { timeout: SAVE_WAIT_MS })).toBeVisible();
      expect(notePuts()).toHaveLength(1);
      expect(notePuts()[0]!.body).toEqual({
        content: {
          type: "doc",
          content: [{ type: "paragraph", content: [{ type: "text", text: "first thought" }] }],
        },
      });
    });

    // Catches: closing the tab within the debounce window losing the last words.
    it("saves at once, surviving the unload, when the page is hidden", async () => {
      const { user } = renderWorkspace();
      await user.click(screen.getByRole("tab", { name: "Notes" }));
      const editor = await notesEditor();
      act(() => void editor.commands.insertContent("last words"));
      window.dispatchEvent(new Event("pagehide"));
      await waitFor(() => expect(notePuts()).toHaveLength(1));
      expect(notePuts()[0]!.keepalive).toBe(true);
    });

    // Catches: a long note's unload save refused outright, since browsers cap keepalive bodies
    // at 64 KiB; sent normally, it still lands when the tab is only hidden.
    it("sends a note too large for keepalive as a normal save", async () => {
      const { user } = renderWorkspace();
      await user.click(screen.getByRole("tab", { name: "Notes" }));
      const editor = await notesEditor();
      act(() => void editor.commands.insertContent("x".repeat(61 * 1024)));
      window.dispatchEvent(new Event("pagehide"));
      await waitFor(() => expect(notePuts()).toHaveLength(1));
      expect(notePuts()[0]!.keepalive).toBe(false);
    });

    // Catches: a failed save silently dropped, or no way to try again.
    it("offers a retry when a save fails", async () => {
      let down = true;
      handle = (request) =>
        down && request.method === "PUT" && request.path === "/api/problems/sigmoid/note"
          ? failure(503, "UNAVAILABLE", "Down")
          : baseRoutes(request);
      const { user } = renderWorkspace();
      await user.click(screen.getByRole("tab", { name: "Notes" }));
      const editor = await notesEditor();
      act(() => void editor.commands.insertContent("keep me"));
      window.dispatchEvent(new Event("pagehide"));
      expect(await screen.findByText("Couldn't save")).toBeVisible();

      down = false;
      await user.click(screen.getByRole("button", { name: "retry" }));
      expect(await screen.findByText("Saved")).toBeVisible();
      expect(stored.note).toMatchObject({ type: "doc" });
    });

    // Catches: the notes editor remounting the code editor (losing its undo history) or
    // swallowing its Run shortcut.
    it("leaves the code editor mounted and its shortcuts working", async () => {
      answer({ run: runResult() });
      const { user } = renderWorkspace();
      const codeEditor = (await editorBox()).closest(".cm-editor");
      await user.click(screen.getByRole("tab", { name: "Notes" }));
      const editor = await notesEditor();
      act(() => void editor.commands.insertContent("note"));
      expect((await editorBox()).closest(".cm-editor")).toBe(codeEditor);

      (await editorBox()).focus();
      await user.keyboard("{Control>}{Enter}{/Control}");
      await waitFor(() => expect(executions()).toHaveLength(1));
    });

    it("asks a visitor to sign in instead of fetching", async () => {
      const { user } = renderWorkspace({ user: null });
      await user.click(screen.getByRole("tab", { name: "Notes" }));
      expect(screen.getByText("Sign in to keep notes")).toBeVisible();
      expect(noteRequests()).toHaveLength(0);
    });
  });
});
