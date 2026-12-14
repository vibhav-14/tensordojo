import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ContestDetailDto, ContestScoreboardDto } from "@tensordojo/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SESSION_QUERY_KEY, type SessionUser } from "@/lib/session";
import { ContestPage } from "./contest-page";
import { submitBlockedReason } from "./contest-solve";
import { contestPhase, formatCountdown, formatLength } from "./format";
import { contestQuery, scoreboardQuery } from "./queries";

const START = "2027-03-01T12:00:00.000Z";
const END = "2027-03-01T14:00:00.000Z";

const ALICE: SessionUser = {
  id: "alice",
  email: "alice@example.com",
  name: "Alice",
  username: "alice",
  plan: "free",
};

function contest(overrides: Partial<ContestDetailDto> = {}): ContestDetailDto {
  return {
    slug: "round-1",
    title: "Round 1",
    format: "icpc",
    rated: false,
    startsAt: START,
    endsAt: END,
    status: "upcoming",
    problemCount: 2,
    registrantCount: 3,
    registered: false,
    summaryMd: "A **test** round.",
    serverTime: "2027-03-01T11:00:00.000Z",
    registration: null,
    problems: [
      {
        label: "A",
        title: null,
        points: null,
        slug: null,
        solvedCount: 0,
        viewerStatus: "none",
      },
      {
        label: "B",
        title: null,
        points: 100,
        slug: null,
        solvedCount: 0,
        viewerStatus: "none",
      },
    ],
    ...overrides,
  };
}

const BOARD: ContestScoreboardDto = {
  labels: ["A", "B"],
  rows: [
    {
      rank: 1,
      username: "alice",
      solved: 1,
      penalty: 32,
      cells: [
        { label: "A", attempts: 2, solved: true, minutes: 12 },
        { label: "B", attempts: 1, solved: false, minutes: null },
      ],
    },
  ],
};

let posts: string[] = [];

beforeEach(() => {
  posts = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = new URL(String(input)).pathname;
      if (init?.method === "POST") {
        posts.push(path);
        return Response.json({ status: "success", data: { registeredAt: START } });
      }
      return Response.json(
        { status: "error", code: "NOT_FOUND", message: "No route" },
        { status: 404 },
      );
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderPage(detail: ContestDetailDto, viewer: SessionUser | null = ALICE) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } },
  });
  client.setQueryData(SESSION_QUERY_KEY, viewer);
  client.setQueryData(contestQuery(detail.slug, viewer?.id ?? null).queryKey, detail);
  client.setQueryData(scoreboardQuery(detail.slug).queryKey, BOARD);
  render(
    <QueryClientProvider client={client}>
      <ContestPage slug={detail.slug} serverViewerId={viewer?.id ?? null} />
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

describe("contest time helpers", () => {
  // Catches: a countdown that goes negative, drops the days, or rounds a second away early.
  it.each([
    [0, "00:00:00"],
    [-5000, "00:00:00"],
    [1500, "00:00:02"],
    [3_661_000, "01:01:01"],
    [2 * 86_400_000 + 5_000, "2d 00:00:05"],
  ])("formats %i ms as %s", (ms, text) => {
    expect(formatCountdown(ms)).toBe(text);
  });

  // Catches: the client disagreeing with the API on the window edges ([start, end)).
  it.each([
    ["2027-03-01T11:59:59.999Z", "upcoming"],
    [START, "running"],
    ["2027-03-01T13:59:59.999Z", "running"],
    [END, "ended"],
  ])("at %s the contest is %s", (now, phase) => {
    expect(contestPhase(Date.parse(now), START, END)).toBe(phase);
  });

  it.each([
    [START, END, "2 h"],
    [START, "2027-03-01T13:30:00.000Z", "1 h 30 min"],
    [START, "2027-03-01T12:45:00.000Z", "45 min"],
    [START, "2027-03-04T12:00:00.000Z", "3 days"],
  ])("a window from %s to %s lasts %s", (start, end, text) => {
    expect(formatLength(start, end)).toBe(text);
  });

  // Catches: Submit offered before the start, after the end, or to someone not registered.
  it.each([
    ["upcoming", true, "The contest has not started yet."],
    ["ended", true, "The contest has ended; submissions are closed."],
    ["running", false, "Register for the contest to submit."],
    ["running", true, null],
  ] as const)("while %s (registered: %s) Submit is blocked by %s", (phase, registered, reason) => {
    expect(submitBlockedReason(phase, registered)).toBe(reason);
  });
});

describe("ContestPage", () => {
  // Catches: problem titles or links (and so statements) offered before the start, or a
  // countdown from the visitor's clock instead of the server's.
  it("before the start lists labels only, counting down on server time", () => {
    renderPage(contest());
    expect(screen.getByRole("heading", { level: 1, name: "Round 1" })).toBeVisible();
    expect(screen.getByRole("timer")).toHaveTextContent("Starts in01:00:00");
    const problems = screen.getByRole("table", { name: "Problems in contest order" });
    expect(within(problems).getAllByText("Revealed at the start")).toHaveLength(2);
    expect(within(problems).queryAllByRole("link")).toEqual([]);
    expect(screen.getByText("100 pts")).toBeVisible();
  });

  // Catches: the register button not calling the API, or still offered after registering.
  it("registers a signed-in viewer", async () => {
    const user = renderPage(contest());
    await user.click(screen.getByRole("button", { name: "Register for Round 1" }));
    await waitFor(() => expect(posts).toEqual(["/api/contests/round-1/register"]));
    expect(await screen.findByText("Registered")).toBeVisible();
  });

  // Catches: a viewer without a username offered a Register button the API refuses, with no
  // way to see what to do instead.
  it("asks a viewer without a username to choose one before registering", () => {
    renderPage(contest(), { ...ALICE, username: null });
    expect(screen.queryByRole("button", { name: "Register for Round 1" })).toBeNull();
    expect(screen.getByRole("link", { name: "Choose a username" })).toHaveAttribute(
      "href",
      "/settings",
    );
  });

  // Catches: a visitor shown a Register button that can only fail.
  it("sends a visitor to sign in to register", () => {
    renderPage(contest(), null);
    expect(screen.getByRole("link", { name: "Sign in to register" })).toHaveAttribute(
      "href",
      "/auth?redirect=%2Fcompete%2Fround-1",
    );
  });

  // Catches: running problems not linking to the solve view, the viewer's progress missing,
  // or the scoreboard not marking the viewer's row and results in words.
  it("while running links each problem and shows progress and the scoreboard", () => {
    const running = contest({
      status: "running",
      serverTime: "2027-03-01T12:30:00.000Z",
      registration: { registeredAt: START },
      problems: [
        {
          label: "A",
          title: "Sigmoid Activation",
          points: null,
          slug: "sigmoid",
          solvedCount: 4,
          viewerStatus: "solved",
        },
        {
          label: "B",
          title: "Mean Squared Error",
          points: null,
          slug: "mean-squared-error",
          solvedCount: 0,
          viewerStatus: "attempted",
        },
      ],
    });
    renderPage(running);
    expect(screen.getByRole("timer")).toHaveTextContent("Ends in01:30:00");
    expect(screen.getByRole("link", { name: "Sigmoid Activation" })).toHaveAttribute(
      "href",
      "/compete/round-1/A",
    );
    expect(screen.getByText("Registered")).toBeVisible();
    const board = screen.getByRole("table", { name: /Scoreboard/ });
    const row = within(board).getAllByRole("row")[1]!;
    expect(row).toHaveAttribute("aria-current", "true");
    expect(within(row).getByText("You")).toBeVisible();
    expect(within(row).getByRole("link", { name: "@alice" })).toHaveAttribute(
      "href",
      "/profiles/alice",
    );
    expect(
      within(row).getByText("Problem A: solved at minute 12 in 2 attempts"),
    ).toBeInTheDocument();
    expect(within(row).getByText("Problem B: not solved, 1 attempt")).toBeInTheDocument();
  });
});
