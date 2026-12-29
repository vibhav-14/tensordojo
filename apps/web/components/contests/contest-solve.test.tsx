import { isolateHistory, undo } from "@codemirror/commands";
import { EditorView } from "@codemirror/view";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ContestDetailDto, IntegrityEventInput, ProblemDetailDto } from "@tensordojo/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { problemDetailQuery } from "@/components/workspace/queries";
import { ToastProvider } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SESSION_QUERY_KEY, type SessionUser } from "@/lib/session";
import { ContestSolve } from "./contest-solve";
import { FLUSH_EVERY_MS } from "./integrity-log";
import {
  INTEGRITY_NOTICE_HEADING,
  IntegrityProvider,
  KEYBOARD_ANSWER_WAIT_MS,
  LAST_SEND_BEFORE_END_MS,
} from "./integrity";
import { contestQuery } from "./queries";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.setConfig({ testTimeout: 30_000 });

const ADA: SessionUser = {
  id: "ada",
  email: "ada@example.com",
  name: "Ada",
  username: "ada",
  plan: "free",
};

const BOB: SessionUser = { ...ADA, id: "bob", email: "bob@example.com", username: "bob" };

const PROBLEM: ProblemDetailDto = {
  kind: "function",
  runsIn: "judge",
  slug: "sigmoid",
  title: "Sigmoid Activation",
  difficulty: "easy",
  tags: [],
  isPremium: false,
  statementMd: "Squash every value.",
  starterCode: "def sigmoid(x):\n    pass\n",
  visualizationKey: null,
  functionName: "sigmoid",
  parameters: [{ name: "x", type: "float", description: "A number.", example: "0.0" }],
  returns: { type: "float", description: "In (0, 1)." },
  publicTestCases: [{ id: "test-1", name: "zero", inputs: { x: 0 } }],
  related: [],
  notation: [],
  solved: false,
  prevSlug: null,
  nextSlug: null,
};

/** A contest running now (by the real clock) with problem A, the viewer registered. */
function runningContest(overrides: Partial<ContestDetailDto> = {}): ContestDetailDto {
  const now = Date.now();
  return {
    slug: "round-1",
    title: "Round 1",
    format: "icpc",
    rated: true,
    startsAt: new Date(now - 600_000).toISOString(),
    endsAt: new Date(now + 3_600_000).toISOString(),
    status: "running",
    problemCount: 1,
    registrantCount: 1,
    registered: true,
    summaryMd: "",
    serverTime: new Date(now).toISOString(),
    registration: { registeredAt: new Date(now - 900_000).toISOString() },
    problems: [
      {
        label: "A",
        title: PROBLEM.title,
        points: null,
        slug: PROBLEM.slug,
        solvedCount: 0,
        viewerStatus: "none",
      },
    ],
    ...overrides,
  };
}

interface SentBatch {
  path: string;
  keepalive: boolean;
  userId: string;
  events: IntegrityEventInput[];
}

let sent: SentBatch[] = [];
let apiFetch: typeof fetch;
let fullscreenElement: Element | null = null;

function setFullscreen(element: Element | null) {
  fullscreenElement = element;
  act(() => {
    document.dispatchEvent(new Event("fullscreenchange"));
  });
}

function setFullscreenSupport(supported: boolean) {
  Object.defineProperty(document, "fullscreenEnabled", { value: supported, configurable: true });
}

function setVisibility(state: "hidden" | "visible") {
  Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

const sentEvents = () => sent.flatMap((batch) => batch.events.map((e) => e.type));

beforeEach(() => {
  sent = [];
  fullscreenElement = null;
  setFullscreenSupport(true);
  Object.defineProperty(document, "fullscreenElement", {
    get: () => fullscreenElement,
    configurable: true,
  });
  document.documentElement.requestFullscreen = vi.fn(async () => {
    setFullscreen(document.documentElement);
  });
  apiFetch = async (input, init) => {
    const path = new URL(String(input)).pathname;
    if (path.endsWith("/integrity-events")) {
      const { events, userId } = JSON.parse(String(init?.body)) as Pick<
        SentBatch,
        "events" | "userId"
      >;
      sent.push({ path, keepalive: init?.keepalive === true, events, userId });
      return Response.json({ status: "success", data: { stored: events.length } });
    }
    return Response.json(
      { status: "error", code: "NOT_FOUND", message: "No route" },
      { status: 404 },
    );
  };
  vi.stubGlobal("fetch", vi.fn(apiFetch));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function renderSolve(detail: ContestDetailDto) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  client.setQueryData(SESSION_QUERY_KEY, ADA);
  client.setQueryData(contestQuery(detail.slug, ADA.id).queryKey, detail);
  for (const { id } of [ADA, BOB]) {
    client.setQueryData(problemDetailQuery(PROBLEM.slug, id).queryKey, PROBLEM);
  }
  const view = render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <ToastProvider>
          <IntegrityProvider slug={detail.slug}>
            <ContestSolve slug={detail.slug} label="A" />
          </IntegrityProvider>
        </ToastProvider>
      </TooltipProvider>
    </QueryClientProvider>,
  );
  return { user: userEvent.setup(), client, ...view };
}

/** What the session query answers from now on; it reaches the page a tick later. */
async function signInAs(client: QueryClient, user: SessionUser | null) {
  await act(async () => {
    client.setQueryData(SESSION_QUERY_KEY, user);
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

/** Replaces the solution with `text`, as typing it would. */
function typeInto(text: string) {
  const view = EditorView.findFromDOM(screen.getByRole("textbox", { name: "Solution code" }))!;
  act(() => {
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });
  });
}

/** A paste of outside text into the solution editor. */
function pasteOutsideText(text: string) {
  const event = new Event("paste", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "clipboardData", { value: { getData: () => text } });
  act(() => {
    screen.getByRole("textbox", { name: "Solution code" }).dispatchEvent(event);
  });
}

describe("ContestSolve in a running rated contest", () => {
  // Catches: an entrant treated as a visitor, who skips the notice and whose contest is not logged,
  // because the lookup of who they are failed.
  it("does not open the editor for somebody it cannot identify", async () => {
    const { client } = renderSolve(runningContest());
    await act(() => client.resetQueries({ queryKey: SESSION_QUERY_KEY }));
    expect(await screen.findByText("We could not check who is signed in")).toBeVisible();
    expect(screen.queryByRole("textbox", { name: "Solution code" })).toBeNull();
    await signInAs(client, ADA);
    expect(screen.getByRole("heading", { name: INTEGRITY_NOTICE_HEADING })).toBeVisible();
  });

  // Catches: the editor opening before the contestant has seen what is logged, or starting
  // without the fullscreen request that the start button exists to make.
  it("shows the integrity notice first, then opens the editor in fullscreen", async () => {
    const { user } = renderSolve(runningContest());

    expect(screen.getByRole("heading", { name: INTEGRITY_NOTICE_HEADING })).toBeVisible();
    expect(screen.getByText(/your attempt may be reviewed/)).toBeVisible();
    expect(screen.queryByRole("textbox", { name: "Solution code" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Enter fullscreen and start" }));

    expect(document.documentElement.requestFullscreen).toHaveBeenCalled();
    // The pressed button is gone; without this, keyboard focus would fall to the page's body.
    expect(await screen.findByRole("textbox", { name: "Solution code" })).toHaveFocus();
    expect(screen.queryByRole("heading", { name: INTEGRITY_NOTICE_HEADING })).toBeNull();
  });

  // Catches: exits going unlogged or unseen, the warning never escalating, or the log not
  // leaving the page when the tab is hidden (the moment a contestant would look elsewhere).
  it("warns after each fullscreen exit, more strongly once tabs were switched, and logs it all", async () => {
    const { user } = renderSolve(runningContest());
    await user.click(screen.getByRole("button", { name: "Enter fullscreen and start" }));
    await screen.findByRole("textbox", { name: "Solution code" });

    setFullscreen(null);
    expect(screen.getByText(/You left fullscreen/)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Return to fullscreen" }));
    expect(screen.queryByText(/You left fullscreen/)).toBeNull();
    expect(screen.getByRole("textbox", { name: "Solution code" })).toHaveFocus();
    setFullscreen(null);
    setFullscreen(document.documentElement);
    setFullscreen(null);

    act(() => {
      window.dispatchEvent(new Event("blur"));
    });
    setVisibility("hidden");

    expect(
      screen.getByText(
        "You have left fullscreen 3 times and this tab was hidden. Your attempt may be reviewed.",
      ),
    ).toBeVisible();
    expect(sent.at(-1)!.keepalive).toBe(true);
    expect(sent.at(-1)!.path).toBe("/api/contests/round-1/integrity-events");
    expect(sentEvents()).toEqual([
      "fullscreen_enter",
      "fullscreen_exit",
      "fullscreen_enter",
      "fullscreen_exit",
      "fullscreen_enter",
      "fullscreen_exit",
      "window_blur",
      "visibility_hidden",
    ]);
    setVisibility("visible");
  });

  // Catches: a blocked paste not reaching the log reviewers read.
  it("logs a blocked paste", async () => {
    const { user } = renderSolve(runningContest());
    await user.click(screen.getByRole("button", { name: "Enter fullscreen and start" }));
    await screen.findByRole("textbox", { name: "Solution code" });

    pasteOutsideText("print(42)");
    setVisibility("hidden");

    expect(sent.flatMap((b) => b.events)).toContainEqual(
      expect.objectContaining({ type: "paste_blocked", meta: { chars: 9 } }),
    );
    setVisibility("visible");
  });

  // Catches: a copy of the statement, of this problem or of another one of the contest, looking
  // like outside code to a reviewer.
  it("says when a blocked paste came from any of the contest's problems", async () => {
    const contest = runningContest();
    const other = { ...PROBLEM, slug: "relu", statementMd: "Keep only the positive part." };
    contest.problems.push({ ...contest.problems[0]!, label: "B", slug: "relu" });
    // Never opened in this tab: it is loaded for this.
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
        String(input).endsWith("/problems/relu")
          ? Response.json({ status: "success", data: other })
          : apiFetch(input, init),
      ),
    );
    const { user, client } = renderSolve(contest);
    await waitFor(() =>
      expect(client.getQueryData(problemDetailQuery("relu", ADA.id).queryKey)).toEqual(other),
    );
    await user.click(screen.getByRole("button", { name: "Enter fullscreen and start" }));
    await screen.findByRole("textbox", { name: "Solution code" });

    pasteOutsideText("Squash every value.");
    pasteOutsideText("only the positive");
    setVisibility("hidden");

    const pastes = sent.flatMap((b) => b.events).filter((e) => e.type === "paste_blocked");
    expect(pastes.map((e) => e.meta)).toEqual([
      { chars: 19, fromProblem: true },
      { chars: 17, fromProblem: true },
    ]);
    setVisibility("visible");
  });

  // Catches: one person's behaviour landing in the log of whoever signs in next on the same
  // computer, or that person being monitored without having read the notice.
  it("ends when another account signs in, who gets the notice and a log of their own", async () => {
    const contest = runningContest();
    const { user, client } = renderSolve(contest);
    client.setQueryData(contestQuery(contest.slug, BOB.id).queryKey, contest);
    await user.click(screen.getByRole("button", { name: "Enter fullscreen and start" }));
    await screen.findByRole("textbox", { name: "Solution code" });

    act(() => {
      client.setQueryData(SESSION_QUERY_KEY, BOB);
    });
    expect(await screen.findByRole("heading", { name: INTEGRITY_NOTICE_HEADING })).toBeVisible();
    act(() => {
      window.dispatchEvent(new Event("blur"));
    });
    expect(sent.every((batch) => batch.userId === ADA.id)).toBe(true);

    sent = [];
    await user.click(screen.getByRole("button", { name: "Enter fullscreen and start" }));
    await screen.findByRole("textbox", { name: "Solution code" });
    setVisibility("hidden");
    expect(sent.map((batch) => batch.userId)).toEqual([BOB.id]);
    expect(sentEvents()).toEqual(["fullscreen_enter", "visibility_hidden"]);
    setVisibility("visible");
  });

  // Catches: iPhone users (no fullscreen API) being locked out of a rated contest, or their
  // entry going unexplained in the log.
  it("lets a browser without fullscreen continue, and logs why", async () => {
    setFullscreenSupport(false);
    const { user } = renderSolve(runningContest());

    expect(screen.queryByRole("button", { name: "Enter fullscreen and start" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Continue without fullscreen" }));
    await screen.findByRole("textbox", { name: "Solution code" });
    setVisibility("hidden");

    expect(sent.flatMap((b) => b.events)[0]).toMatchObject({
      type: "fullscreen_unavailable",
      meta: { reason: "unsupported" },
    });
    setVisibility("visible");
  });

  // Catches: telling keyboard and screen-reader users to press Escape, which leaves fullscreen
  // and puts an exit in their log.
  it("documents a way out of the editor that does not leave fullscreen", async () => {
    const { user } = renderSolve(runningContest());
    await user.click(screen.getByRole("button", { name: "Enter fullscreen and start" }));

    const editor = await screen.findByRole("textbox", { name: "Solution code" });
    expect(editor).toHaveAccessibleDescription(/Control\+M/);
    expect(editor).not.toHaveAccessibleDescription(/Escape/);
  });

  // Catches: someone who only pressed Escape three times, and never left the page, being told
  // their attempt may be reviewed.
  it("does not escalate on the number of fullscreen exits alone", async () => {
    const { user } = renderSolve(runningContest());
    await user.click(screen.getByRole("button", { name: "Enter fullscreen and start" }));
    await screen.findByRole("textbox", { name: "Solution code" });

    for (let i = 0; i < 4; i++) {
      setFullscreen(null);
      expect(screen.queryByText(/may be reviewed/)).toBeNull();
      setFullscreen(document.documentElement);
    }
  });

  // Catches: Escape leaving fullscreen in browsers that can hand it to the page instead.
  it("asks the browser to pass Escape to the page while fullscreen", async () => {
    const lock = vi.fn(async () => {});
    vi.stubGlobal("navigator", Object.assign(navigator, { keyboard: { lock, unlock: vi.fn() } }));
    const { user } = renderSolve(runningContest());
    await user.click(screen.getByRole("button", { name: "Enter fullscreen and start" }));
    await screen.findByRole("textbox", { name: "Solution code" });
    setFullscreen(null);
    await user.click(screen.getByRole("button", { name: "Return to fullscreen" }));
    // Asked once: a second question from the browser would interrupt someone who is solving.
    expect(lock.mock.calls).toEqual([[["Escape"]]]);
    Object.assign(navigator, { keyboard: undefined });
  });

  // Catches: the contestant being stuck on the notice by a browser question they never answer,
  // or a second click starting twice.
  it("starts even if the browser's keyboard question is never answered", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"], shouldAdvanceTime: true });
    const lock = vi.fn(() => new Promise<void>(() => {}));
    vi.stubGlobal("navigator", Object.assign(navigator, { keyboard: { lock, unlock: vi.fn() } }));
    const { user } = renderSolve(runningContest());
    const start = screen.getByRole("button", { name: "Enter fullscreen and start" });
    await user.click(start);
    expect(screen.getByText(/Waiting for your browser/)).toBeVisible();
    await user.click(start);
    expect(lock).toHaveBeenCalledOnce();

    await act(() => vi.advanceTimersByTimeAsync(KEYBOARD_ANSWER_WAIT_MS));

    expect(await screen.findByRole("textbox", { name: "Solution code" })).toBeVisible();
    Object.assign(navigator, { keyboard: undefined });
  });

  // Catches: going to the practice page of the same problem (where pasting works) mid-contest
  // leaving no trace, since the tab stays visible and focused.
  it("logs leaving the contest's pages", async () => {
    const { user, unmount } = renderSolve(runningContest());
    await user.click(screen.getByRole("button", { name: "Enter fullscreen and start" }));
    await screen.findByRole("textbox", { name: "Solution code" });

    unmount();

    expect(sentEvents()).toEqual(["fullscreen_enter", "contest_left"]);
    expect(sent.at(-1)!.keepalive).toBe(true);
  });

  // Catches: a browser that refuses fullscreen (a policy, a denied prompt) leaving the
  // contestant stuck on the notice.
  it("offers to continue when the browser refuses fullscreen", async () => {
    document.documentElement.requestFullscreen = vi.fn(async () => {
      throw new TypeError("Permissions check failed");
    });
    const { user } = renderSolve(runningContest());

    await user.click(screen.getByRole("button", { name: "Enter fullscreen and start" }));
    expect(screen.getByText(/Your browser did not allow fullscreen/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Continue without fullscreen" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Continue without fullscreen" }));

    expect(await screen.findByRole("textbox", { name: "Solution code" })).toBeInTheDocument();
    setVisibility("hidden");
    expect(sent.flatMap((b) => b.events)[0]).toMatchObject({
      type: "fullscreen_unavailable",
      meta: { reason: "refused" },
    });
    setVisibility("visible");
  });

  // Catches: "Return to fullscreen" doing nothing at all when the browser refuses.
  it("says so when the browser refuses to go back to fullscreen", async () => {
    const { user } = renderSolve(runningContest());
    await user.click(screen.getByRole("button", { name: "Enter fullscreen and start" }));
    await screen.findByRole("textbox", { name: "Solution code" });
    setFullscreen(null);
    document.documentElement.requestFullscreen = vi.fn(async () => {
      throw new TypeError("Permissions check failed");
    });

    await user.click(screen.getByRole("button", { name: "Return to fullscreen" }));

    expect(screen.getByText(/did not allow fullscreen just now/)).toBeVisible();
  });

  // Catches: reviewers being unable to tell a glance at the address bar from ten minutes in
  // another window, or a focus event without a blur before it adding a stray entry.
  it("logs how long the window was unfocused", async () => {
    const { user } = renderSolve(runningContest());
    await user.click(screen.getByRole("button", { name: "Enter fullscreen and start" }));
    await screen.findByRole("textbox", { name: "Solution code" });

    act(() => {
      window.dispatchEvent(new Event("focus"));
      window.dispatchEvent(new Event("blur"));
      window.dispatchEvent(new Event("focus"));
    });
    setVisibility("hidden");

    expect(sentEvents()).toEqual([
      "fullscreen_enter",
      "window_blur",
      "window_focus",
      "visibility_hidden",
    ]);
    expect(sent.flatMap((b) => b.events)[2]!.meta).toEqual({ awayMs: expect.any(Number) });
    setVisibility("visible");
  });

  // Catches: a reload being logged as a switch to another tab. Browsers fire pagehide, then
  // hide the page.
  it("logs a reload as leaving the page, not as a hidden tab", async () => {
    const { user } = renderSolve(runningContest());
    await user.click(screen.getByRole("button", { name: "Enter fullscreen and start" }));
    await screen.findByRole("textbox", { name: "Solution code" });

    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    setVisibility("hidden");

    expect(sentEvents()).toEqual(["fullscreen_enter", "page_left"]);
    expect(sent.at(-1)!.keepalive).toBe(true);
    setVisibility("visible");
  });

  // Catches: a return with the Back button leaving "left the page" as the last word, so the
  // time after it looks unexplained.
  it("logs coming back from the back-forward cache, and how long it took", async () => {
    const { user } = renderSolve(runningContest());
    await user.click(screen.getByRole("button", { name: "Enter fullscreen and start" }));
    await screen.findByRole("textbox", { name: "Solution code" });

    act(() => {
      window.dispatchEvent(new Event("pagehide"));
      window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true }));
    });
    setVisibility("hidden");

    expect(sentEvents()).toEqual([
      "fullscreen_enter",
      "page_left",
      "visibility_visible",
      "visibility_hidden",
    ]);
    expect(sent.flatMap((b) => b.events)[2]!.meta).toEqual({ awayMs: expect.any(Number) });
    setVisibility("visible");
  });

  // Catches: what happened in the last seconds being refused by the API after the end, and
  // monitoring going on once the contest is over.
  it("sends the last events before the contest ends, then stops", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"], shouldAdvanceTime: true });
    const { user } = renderSolve(runningContest());
    await user.click(screen.getByRole("button", { name: "Enter fullscreen and start" }));
    await screen.findByRole("textbox", { name: "Solution code" });
    setFullscreen(null);
    expect(sent).toEqual([]);

    act(() => {
      vi.advanceTimersByTime(3_600_000 - LAST_SEND_BEFORE_END_MS);
    });
    expect(sentEvents()).toEqual(["fullscreen_enter", "fullscreen_exit"]);

    setVisibility("hidden");
    setVisibility("visible");
    expect(sentEvents()).toHaveLength(2);
  });

  // Catches: the log only leaving the page when the tab is hidden, so a contestant who never
  // switches tabs (but leaves fullscreen) would send nothing until the end.
  it("sends what it logged every ten seconds", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const { user } = renderSolve(runningContest());
    await user.click(screen.getByRole("button", { name: "Enter fullscreen and start" }));
    await screen.findByRole("textbox", { name: "Solution code" });
    setFullscreen(null);

    expect(sent).toEqual([]);
    act(() => {
      vi.advanceTimersByTime(FLUSH_EVERY_MS);
    });
    expect(sentEvents()).toEqual(["fullscreen_enter", "fullscreen_exit"]);
  });
});

describe("the contest draft", () => {
  // Catches: pasting a solution on the practice page (which allows it) and finding it already
  // in the locked editor; or an honest old practice draft turning up in a contest.
  it("is never seeded from the practice draft, nor written to it", async () => {
    localStorage.setItem("tensordojo:code:sigmoid", "pasted_on_practice_page = 1");
    renderSolve(runningContest({ rated: false }));

    const editor = await screen.findByRole("textbox", { name: "Solution code" });
    expect(editor).not.toHaveTextContent("pasted_on_practice_page");
    expect(editor).toHaveTextContent("def sigmoid(x):");

    typeInto("contest_line = 2");
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(localStorage.getItem("tensordojo:code:sigmoid")).toBe("pasted_on_practice_page = 1");
    expect(localStorage.getItem("tensordojo:contest-code:round-1:A:ada")).toContain(
      "contest_line = 2",
    );
  });
});

describe("the contest draft on a shared computer", () => {
  // Catches: the next entrant opening the previous one's code, which would later look copied.
  it("belongs to one account", async () => {
    localStorage.setItem("tensordojo:contest-code:round-1:A:bob", "bobs_code = 1");
    renderSolve(runningContest({ rated: false }));
    const editor = await screen.findByRole("textbox", { name: "Solution code" });
    expect(editor).not.toHaveTextContent("bobs_code");
  });

  // Catches: a session that expires mid-contest replacing the code on screen with the starter
  // code, or the next account finding the last one's code by undoing.
  it("stays on screen when the session expires, and goes when another account signs in", async () => {
    const contest = runningContest({ rated: false });
    const { client } = renderSolve(contest);
    client.setQueryData(contestQuery(contest.slug, null).queryKey, contest);
    client.setQueryData(contestQuery(contest.slug, BOB.id).queryKey, contest);
    await screen.findByRole("textbox", { name: "Solution code" });
    typeInto("adas_code = 1");
    // Edits close together undo as one; the account changes much later than this one.
    act(() => {
      EditorView.findFromDOM(screen.getByRole("textbox", { name: "Solution code" }))!.dispatch({
        annotations: isolateHistory.of("full"),
      });
    });

    await signInAs(client, null);
    expect(screen.getByRole("textbox", { name: "Solution code" })).toHaveTextContent("adas_code");

    await signInAs(client, BOB);
    const editor = await screen.findByRole("textbox", { name: "Solution code" });
    expect(editor).not.toHaveTextContent("adas_code");
    act(() => {
      undo(EditorView.findFromDOM(editor)!);
    });
    expect(editor).not.toHaveTextContent("adas_code");
    expect(localStorage.getItem("tensordojo:contest-code:round-1:A:ada")).toContain("adas_code");
  });
});

describe("ContestSolve in other cases", () => {
  // Catches: unrated contests getting the fullscreen requirement or any logging, which the
  // plan promises they do not; they still get the locked editor.
  it("locks the editor of an unrated contest without a notice or a log", async () => {
    renderSolve(runningContest({ rated: false }));

    expect(await screen.findByRole("textbox", { name: "Solution code" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: INTEGRITY_NOTICE_HEADING })).toBeNull();
    pasteOutsideText("print(42)");
    expect(screen.getByText(/Pasting is off during the contest/)).toBeVisible();
    setVisibility("hidden");
    setVisibility("visible");

    expect(sent).toEqual([]);
  });

  // Catches: someone who has not registered (and so cannot submit) being asked to go
  // fullscreen, or logged.
  it("shows no notice to a viewer who has not registered", async () => {
    renderSolve(runningContest({ registration: null, registered: false }));
    expect(await screen.findByRole("textbox", { name: "Solution code" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: INTEGRITY_NOTICE_HEADING })).toBeNull();
  });
});
