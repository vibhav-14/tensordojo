import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EditorView } from "@codemirror/view";
import type { PracticeTestsDto, ProblemDetailDto } from "@tensordojo/shared";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SESSION_QUERY_KEY, type SessionUser } from "@/lib/session";
import { problemDetailQuery } from "./queries";
import type { RunnerReply, RunnerRequest } from "./runner/protocol";
import { Workspace } from "./workspace";

// A function problem in practice: Run and Submit work in the browser (see executors.ts). Python
// itself is replaced here; runner/engine.test.ts runs the real one.
vi.setConfig({ testTimeout: 30_000 });

const PROBLEM: ProblemDetailDto = {
  kind: "function",
  runsIn: "browser",
  slug: "double",
  title: "Double",
  difficulty: "easy",
  tags: [],
  isPremium: false,
  statementMd: "Double it.",
  starterCode: "def double(x):\n    pass\n",
  visualizationKey: null,
  functionName: "double",
  parameters: [{ name: "x", type: "int", description: "A number.", example: "1" }],
  returns: { type: "int", description: "Twice x." },
  publicTestCases: [{ id: "one", name: "one", inputs: { x: 1 } }],
  related: [],
  notation: [],
  solved: false,
  prevSlug: null,
  nextSlug: null,
};
const TESTS: PracticeTestsDto = {
  functionName: "double",
  referenceSolution: "def double(x):\n    return 2 * x\n",
  tolerance: { rtol: 0, atol: 0 },
  cases: [
    { id: "one", name: "one", inputs: { x: 1 }, expected: 2, isPublic: true },
    { id: "big", name: "big", inputs: { x: 99 }, expected: 198, isPublic: false },
  ],
};
const ADA: SessionUser = {
  id: "u1",
  email: "ada@example.com",
  name: "Ada",
  username: null,
  plan: "free",
};

let workers: FakePython[];
let python: "ready" | "failed" | "starting";
/** Fails the hidden case, as code that only handles the example would. */
let failHidden: boolean;

class FakePython {
  onmessage: ((event: { data: RunnerReply }) => void) | null = null;
  onerror = null;
  constructor() {
    workers.push(this);
    if (python === "ready") this.say({ type: "ready" });
    if (python === "failed") this.say({ type: "failed", message: "offline" });
  }
  say(data: RunnerReply) {
    queueMicrotask(() => this.onmessage?.({ data }));
  }
  postMessage(request: RunnerRequest) {
    const fine = { stdout: "", error: null, error_type: null };
    if (request.type === "load") {
      this.say({ type: "load", result: { status: "ok", error: null, error_type: null } });
    } else if (request.type === "case") {
      const expected = JSON.parse(request.expectedJson);
      const failed = failHidden && expected === 198;
      this.say({
        type: "case",
        result: { ...fine, status: failed ? "failed" : "passed", actual: expected },
      });
    }
  }
  terminate() {}
}

interface Sent {
  method: string;
  path: string;
  body: unknown;
}
let sent: Sent[];
let answers: Record<string, () => Response | Promise<Response>>;
const ok = (data: unknown) => Response.json({ status: "success", data });
const failure = (status: number, code: string, message: string) =>
  Response.json({ status: "error", code, message }, { status });
const at = (path: string) => sent.filter((r) => r.path === `/api/problems/double${path}`);

beforeEach(() => {
  localStorage.clear();
  workers = [];
  python = "ready";
  failHidden = false;
  sent = [];
  answers = {
    "/tests": () => ok(TESTS),
    "/practice": () => ok({ submissionId: "s1", firstSolve: true }),
    "/submissions": () => ok([]),
    "/star": () => ok({ starred: false }),
    "": () => ok(PROBLEM),
    // What the site itself holds for visitors.
    "/data/tests/double.json": () => Response.json(TESTS),
  };
  vi.stubGlobal("Worker", FakePython);
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    const path = new URL(input, "http://site.test").pathname;
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    sent.push({ method: init?.method ?? "GET", path, body });
    const answer = answers[path.replace("/api/problems/double", "")];
    return answer ? answer() : failure(404, "NOT_FOUND", "No route");
  });
});
afterEach(() => vi.unstubAllGlobals());

function open(user: SessionUser | null = ADA) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  client.setQueryData(problemDetailQuery("double", user?.id ?? null).queryKey, PROBLEM);
  client.setQueryData(SESSION_QUERY_KEY, user);
  render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <ToastProvider>
          <Workspace slug="double" />
        </ToastProvider>
      </TooltipProvider>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}
const press = (name: "Run" | "Submit" | "Try again" | "Save again") =>
  screen.getByRole("button", { name });
const verdict = (name: string) => screen.findByRole("img", { name: `Verdict: ${name}` });

// Catches: practice code sent to our server, or an account asked for just to try something.
it("runs in the browser without an account and sends the code nowhere", async () => {
  const user = open(null);
  await user.click(press("Run"));
  expect(await verdict("Accepted")).toBeVisible();
  expect(screen.getByText(/1 \/ 1 passed/)).toBeVisible();
  expect(sent.filter((r) => r.path.startsWith("/api"))).toEqual([]);

  await user.click(press("Submit"));
  expect(screen.getByRole("dialog", { name: "Sign in to submit your code" })).toBeVisible();
  expect(at("/practice")).toEqual([]);
});

it("downloads Python with the first edit, not for every reader", async () => {
  open();
  const content = await screen.findByRole("textbox", { name: "Solution code" });
  expect(workers).toHaveLength(0);
  const view = EditorView.findFromDOM(content.closest<HTMLElement>(".cm-editor")!)!;
  act(() => view.dispatch({ changes: { from: 0, insert: "# hi\n" } }));
  expect(workers).toHaveLength(1);
});

it("submits by running every test here, then saving the result", async () => {
  const user = open();
  await user.click(press("Submit"));
  expect(await screen.findByText("First solve!")).toBeVisible();
  expect(screen.getByText(/2 \/ 2 passed/)).toBeVisible();
  // By the stored case ids, though the panel calls the second one "Hidden test 1".
  expect(at("/practice")[0]!.body).toEqual({
    code: PROBLEM.kind === "function" ? PROBLEM.starterCode : "",
    verdict: "accepted",
    cases: [
      { id: "one", status: "passed", runtimeMs: expect.any(Number) },
      { id: "big", status: "passed", runtimeMs: expect.any(Number) },
    ],
  });
});

// Catches: a learner who cannot even try code out while our server is down, though the site has
// the tests; or a submission checked against tests that the server did not give.
it("runs against the site's own tests when the server is down, but does not submit", async () => {
  answers["/tests"] = () => failure(503, "INTERNAL", "Down");
  const user = open();
  await user.click(press("Run"));
  expect(await verdict("Accepted")).toBeVisible();
  await user.click(press("Submit"));
  expect(await screen.findByText("The tests could not be loaded")).toBeVisible();
  expect(at("/practice")).toEqual([]);
});

it("saves a wrong answer as one", async () => {
  failHidden = true;
  answers["/practice"] = () => ok({ submissionId: "s1", firstSolve: false });
  const user = open();
  await user.click(press("Submit"));
  expect(await verdict("Wrong answer")).toBeVisible();
  expect(at("/practice")[0]!.body).toMatchObject({
    verdict: "wrong_answer",
    cases: [{ status: "passed" }, { status: "failed" }],
  });
});

// Catches: a page opened before a contest was announced failing for good once it is.
it("moves to the judge when the problem has joined a contest meanwhile", async () => {
  answers["/tests"] = () => failure(409, "VALIDATION", "This problem now runs on our server.");
  answers[""] = () => ok({ ...PROBLEM, runsIn: "judge" });
  answers["/run"] = () =>
    ok({ verdict: "accepted", passed: 1, total: 1, runtimeMs: 1, cases: [], stderr: "" });
  const user = open();
  await user.click(press("Run"));
  expect(await screen.findByText("This problem has just changed")).toBeVisible();
  await user.click(press("Try again"));
  expect(await verdict("Accepted")).toBeVisible();
  expect(at("/run")).toHaveLength(1);
});

it("fetches the tests again after the server says they changed", async () => {
  answers["/practice"] = () => failure(409, "VALIDATION", "The tests have changed.");
  const user = open();
  await user.click(press("Submit"));
  expect(await screen.findByText("This problem has just changed")).toBeVisible();
  answers["/practice"] = () => ok({ submissionId: "s1", firstSolve: true });
  await user.click(press("Try again"));
  expect(await screen.findByText("First solve!")).toBeVisible();
  expect(at("/tests")).toHaveLength(2);
});

// Catches: a learner losing a finished result, and running everything again, because only saving
// it failed.
it("shows a result it could not save, and saves just that on request", async () => {
  answers["/practice"] = () => failure(500, "INTERNAL", "Broken");
  const user = open();
  await user.click(press("Submit"));
  expect(await verdict("Accepted")).toBeVisible();
  expect(screen.getByText("This result is not saved yet")).toBeVisible();
  expect(screen.queryByText(/judge/i)).toBeNull();
  expect(screen.queryByText("First solve!")).toBeNull();

  const first = at("/practice")[0]!.body;
  const ran = workers.length;
  answers["/practice"] = () => ok({ submissionId: "s1", firstSolve: true });
  await user.click(press("Save again"));
  expect(await screen.findByText("First solve!")).toBeVisible();
  expect(screen.queryByText("This result is not saved yet")).toBeNull();
  expect(at("/practice")[1]!.body).toEqual(first);
  expect(workers).toHaveLength(ran);
});

// Catches: saving again looking as if the code were graded again.
it("says when only the saving is left", async () => {
  answers["/practice"] = () => failure(500, "INTERNAL", "Broken");
  const user = open();
  await user.click(press("Submit"));
  await screen.findByText("This result is not saved yet");
  let save: (answer: Response) => void = () => {};
  answers["/practice"] = () => new Promise<Response>((resolve) => (save = resolve));
  await user.click(press("Save again"));
  expect(await screen.findByText("Saving your result…")).toBeVisible();
  save(ok({ submissionId: "s1", firstSolve: true }));
  expect(await screen.findByText("First solve!")).toBeVisible();
});

it("says so when the site has no judge", async () => {
  const message = "This site has no judge at the moment.";
  answers[""] = () => ok({ ...PROBLEM, runsIn: "judge" });
  answers["/tests"] = () => failure(409, "VALIDATION", "This problem now runs on our server.");
  answers["/run"] = () => failure(503, "UNAVAILABLE", message);
  const user = open();
  await user.click(press("Run"));
  await screen.findByText("This problem has just changed");
  await user.click(press("Try again"));
  expect(await screen.findByText(`${message} Your code is saved.`)).toBeVisible();
});

it("does not blame the judge when the tests cannot be loaded", async () => {
  answers["/tests"] = () => failure(500, "INTERNAL", "Broken");
  answers["/data/tests/double.json"] = () => Promise.reject(new TypeError("offline"));
  const user = open();
  await user.click(press("Run"));
  expect(await screen.findByText("The tests could not be loaded")).toBeVisible();
  answers["/tests"] = () => ok(TESTS);
  await user.click(press("Try again"));
  expect(await verdict("Accepted")).toBeVisible();
});

it("says what is happening while Python starts, and what to do when it cannot", async () => {
  python = "starting";
  const user = open();
  await user.click(press("Run"));
  expect(await screen.findByText("Starting Python in your browser…")).toBeVisible();
  python = "failed";
  act(() => workers[0]!.say({ type: "failed", message: "offline" }));
  expect(await screen.findByText("Python could not start")).toBeVisible();
  python = "ready";
  await user.click(press("Try again"));
  await waitFor(async () => expect(await verdict("Accepted")).toBeVisible());
});
