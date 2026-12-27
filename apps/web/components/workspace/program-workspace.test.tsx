import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EditorView } from "@codemirror/view";
import type { CaseResultDto, ProblemDetailDto, SubmitResultDto } from "@tensordojo/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SESSION_QUERY_KEY, type SessionUser } from "@/lib/session";
import { problemDetailQuery } from "./queries";
import { codeStorageKey } from "./use-saved-code";
import { type SubmitTarget, Workspace } from "./workspace";

// Program problems in the workspace: the language picker with a draft per language, stdin
// examples, and results that show stdout text for public tests and only a status for hidden ones.

vi.setConfig({ testTimeout: 30_000 });

const SLUG = "count-distinct-lines";
const PY_STARTER = "import sys\n# python starter\n";
const CPP_STARTER = "#include <iostream>\n// cpp starter\n";

const PROBLEM: ProblemDetailDto = {
  kind: "program",
  runsIn: "judge",
  slug: SLUG,
  title: "Count Distinct Lines",
  difficulty: "easy",
  tags: [],
  isPremium: false,
  statementMd: "Print the number of distinct lines.",
  visualizationKey: null,
  languages: ["python", "cpp"],
  starterCodes: { python: PY_STARTER, cpp: CPP_STARTER },
  limits: { timeMs: 2000, memoryMb: 256 },
  checker: "tokens",
  publicTestCases: [{ id: "test-1", name: "small pairs", inputs: { stdin: "2\n1 2\n3 4\n" } }],
  related: [],
  notation: [],
  solved: false,
  prevSlug: null,
  nextSlug: null,
};

const ADA: SessionUser = {
  id: "u1",
  email: "ada@example.com",
  name: "Ada Learner",
  username: null,
  plan: "free",
};

const ok = (data: unknown) => Response.json({ status: "success", data });

interface Sent {
  method: string;
  path: string;
  body: unknown;
}
let sent: Sent[] = [];
let submitResult: SubmitResultDto;

function caseResult(overrides: Partial<CaseResultDto>): CaseResultDto {
  return {
    id: "test-1",
    name: "small pairs",
    status: "failed",
    inputs: { stdin: "2\n1 2\n3 4\n" },
    actual: "3\n8\n",
    expected: "3\n7\n",
    stdout: "debug: read 2 pairs",
    error: null,
    runtimeMs: 31,
    hidden: false,
    ...overrides,
  };
}

beforeEach(() => {
  sent = [];
  localStorage.clear();
  submitResult = {
    verdict: "wrong_answer",
    passed: 1,
    total: 3,
    runtimeMs: 40,
    cases: [
      caseResult({ status: "passed", actual: "3\n7\n" }),
      caseResult({
        id: "hidden-1",
        name: "Hidden test 1",
        status: "failed",
        inputs: null,
        actual: null,
        expected: null,
        stdout: "",
        runtimeMs: 0,
        hidden: true,
      }),
      caseResult({
        id: "hidden-2",
        name: "Hidden test 2",
        status: "passed",
        inputs: null,
        actual: null,
        expected: null,
        stdout: "",
        runtimeMs: 0,
        hidden: true,
      }),
    ],
    stderr: "",
    submissionId: "s1",
    firstSolve: false,
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = new URL(String(input)).pathname;
      const method = init?.method ?? "GET";
      const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
      sent.push({ method, path, body });
      if (path === `/api/problems/${SLUG}/run`) {
        return ok({ ...submitResult, cases: [submitResult.cases[0]], total: 1 });
      }
      if (path === `/api/problems/${SLUG}/submit`) return ok(submitResult);
      if (path.endsWith("/submissions")) return ok([]);
      if (path.endsWith("/star")) return ok({ starred: false });
      return Response.json({ status: "error", code: "NOT_FOUND", message: "x" }, { status: 404 });
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderWorkspace(submitTarget?: SubmitTarget) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } },
  });
  client.setQueryData(problemDetailQuery(SLUG, ADA.id).queryKey, PROBLEM);
  client.setQueryData(SESSION_QUERY_KEY, ADA);
  render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <ToastProvider>
          <Workspace slug={SLUG} submitTarget={submitTarget} />
        </ToastProvider>
      </TooltipProvider>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

async function editorView() {
  const content = await screen.findByRole("textbox", { name: "Solution code" });
  return EditorView.findFromDOM(content.closest<HTMLElement>(".cm-editor")!)!;
}
const editorText = async () => (await editorView()).state.doc.toString();
async function replaceCode(code: string) {
  const view = await editorView();
  act(() => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: code } }));
}
const picker = () => screen.getByRole("combobox", { name: "Language" });
const executions = () => sent.filter((r) => r.method === "POST");

describe("a program problem in the workspace", () => {
  // Catches: a contest's submit target dropping the picked language, so a C++ contest entry
  // is judged as Python, or the picker missing from the contest solve view.
  it("passes the picked language to a submit target", async () => {
    const submit = vi.fn(async () => submitResult);
    const user = renderWorkspace({ submit, blockedReason: null });
    await user.selectOptions(picker(), "cpp");
    await waitFor(async () => expect(await editorText()).toBe(CPP_STARTER));
    await user.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(submit).toHaveBeenCalledWith(CPP_STARTER, "cpp"));
    expect(executions()).toEqual([]);
  });

  // Catches: the editor opening the wrong starter, or a switch losing the other language's draft.
  it("opens in the first language and keeps a draft per language", async () => {
    const user = renderWorkspace();
    expect(picker()).toHaveValue("python");
    await waitFor(async () => expect(await editorText()).toBe(PY_STARTER));

    await replaceCode("print('my python')\n");
    await user.selectOptions(picker(), "cpp");
    await waitFor(async () => expect(await editorText()).toBe(CPP_STARTER));
    expect(localStorage.getItem(codeStorageKey(SLUG, "python"))).toBe("print('my python')\n");

    await replaceCode("int main() {}\n");
    await user.selectOptions(picker(), "python");
    await waitFor(async () => expect(await editorText()).toBe("print('my python')\n"));
    expect(localStorage.getItem(codeStorageKey(SLUG, "cpp"))).toBe("int main() {}\n");
  });

  // Catches: the statement showing a function signature, or the limits not being stated.
  it("states the languages, limits and checker instead of a signature", () => {
    renderWorkspace();
    const section = screen.getByRole("region", { name: "Program" });
    expect(within(section).getByText("Python 3, C++17")).toBeVisible();
    expect(within(section).getByText("2 s per test")).toBeVisible();
    expect(within(section).getByText("256 MB per test")).toBeVisible();
    expect(screen.queryByText("Function signature")).toBeNull();
  });

  // Catches: stdin shown as a JSON object, or custom cases offered where the API refuses them.
  it("shows each example's stdin as text and offers no custom cases", () => {
    renderWorkspace();
    expect(screen.getByLabelText("Input (stdin) for case 1").textContent).toBe("2\n1 2\n3 4\n");
    expect(screen.queryByRole("button", { name: /Add custom case/ })).toBeNull();
  });

  // Catches: run or submit sent without the chosen language, so C++ is judged as Python.
  it("sends the chosen language with run and submit", async () => {
    const user = renderWorkspace();
    await user.selectOptions(picker(), "cpp");
    await waitFor(async () => expect(await editorText()).toBe(CPP_STARTER));

    await user.click(screen.getByRole("button", { name: "Run" }));
    await waitFor(() => expect(executions()).toHaveLength(1));
    await user.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(executions()).toHaveLength(2));

    expect(executions().map((r) => [r.path, r.body])).toEqual([
      [`/api/problems/${SLUG}/run`, { code: CPP_STARTER, language: "cpp" }],
      [`/api/problems/${SLUG}/submit`, { code: CPP_STARTER, language: "cpp" }],
    ]);
  });

  // Catches: public results not showing stdin, expected and actual output as text, hidden
  // tests showing anything but a status, or the first failing test not named.
  it("shows stdout for public tests, a status for hidden ones and the first failure", async () => {
    const user = renderWorkspace();
    await user.click(screen.getByRole("button", { name: "Submit" }));

    const banner = await screen.findByRole("group", { name: "Submission result" });
    expect(within(banner).getByText("Failed on test 2")).toBeVisible();
    expect(screen.getByLabelText("Input (stdin)").textContent).toBe("2\n1 2\n3 4\n");
    expect(screen.getByLabelText("Expected output").textContent).toBe("3\n7\n");
    expect(screen.getByLabelText("Your output").textContent).toBe("3\n7\n");
    expect(screen.getByLabelText("Standard error").textContent).toBe("debug: read 2 pairs");
    const hidden = screen.getByRole("list", { name: "Hidden tests" });
    expect(
      within(hidden)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual(["Hidden test 1 — failed", "Hidden test 2 — passed"]);
  });
});
