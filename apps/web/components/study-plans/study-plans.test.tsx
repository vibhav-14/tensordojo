import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import type { ProblemSummaryDto, StudyPlanDto, StudyPlanSummaryDto } from "@tensordojo/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SESSION_QUERY_KEY, type SessionUser } from "@/lib/session";
import { PlanDetail } from "./plan-detail";
import { PlanList } from "./plan-list";
import { studyPlanQuery, studyPlansQuery } from "./queries";

const alice: SessionUser = {
  id: "alice",
  email: "alice@example.com",
  name: "Alice",
  username: "alice",
  plan: "free",
};

const problem = (slug: string, title: string, solved = false): ProblemSummaryDto => ({
  slug,
  title,
  difficulty: "easy",
  tags: [],
  isPremium: false,
  solved,
});

function planWith(solved: string[]): StudyPlanDto {
  const sections = [
    {
      title: "Activations",
      description: "Element-wise non-linearities.",
      problems: [problem("sigmoid", "Sigmoid Activation"), problem("leaky-relu", "Leaky ReLU")],
    },
    { title: "Gradients", description: null, problems: [problem("gd-step", "One GD Step")] },
  ].map((s) => ({
    ...s,
    problems: s.problems.map((p) => ({ ...p, solved: solved.includes(p.slug) })),
  }));
  return {
    slug: "building-blocks",
    title: "Building Blocks",
    description: "Build a network.\n\nOne **function** at a time.",
    isPremium: false,
    problemCount: 3,
    solvedCount: solved.length,
    sections,
  };
}

/**
 * "pending" is the session as the page sees it while hydrating: the site header has already
 * started the browser's own session query, which has not answered yet.
 */
type Viewer = SessionUser | null | "pending";

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Renders `ui` with the cache holding what the server page would have handed over. */
function renderWith(ui: React.ReactNode, viewer: Viewer, fill: (c: QueryClient) => void) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  if (viewer === "pending") vi.stubGlobal("fetch", () => new Promise(() => {}));
  else client.setQueryData(SESSION_QUERY_KEY, viewer);
  fill(client);
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
  return client;
}

/** The plan as the server page renders it for `serverViewer`, seen by `viewer` in the browser. */
function renderDetail(viewer: Viewer, plan: StudyPlanDto, serverViewer = viewer) {
  const serverViewerId = typeof serverViewer === "object" ? (serverViewer?.id ?? null) : null;
  renderWith(<PlanDetail slug={plan.slug} serverViewerId={serverViewerId} />, viewer, (c) =>
    c.setQueryData(studyPlanQuery(plan.slug, serverViewerId).queryKey, plan),
  );
}

describe("PlanDetail", () => {
  // Catches: "Continue" pointing at the first problem, or at a solved one, instead of the
  // first unsolved problem in plan order (here it sits in the first section, after a solve).
  it("continues at the first unsolved problem and shows the viewer's progress", () => {
    renderDetail(alice, planWith(["sigmoid"]));
    expect(screen.getByRole("link", { name: "Continue" })).toHaveAttribute(
      "href",
      "/problems/leaky-relu",
    );
    expect(screen.getByText("Leaky ReLU", { selector: "span" })).toBeInTheDocument();
    const bar = screen.getByRole("progressbar", { name: "Building Blocks progress" });
    expect(bar).toHaveAttribute("aria-valuenow", "1");
    expect(bar).toHaveAttribute("aria-valuemax", "3");
    expect(bar).toHaveAttribute("aria-valuetext", "1 of 3 solved");
  });

  // Catches: the next step stuck in a finished section, or a broken "Completed" state.
  it("moves across sections and shows Completed once everything is solved", () => {
    renderDetail(alice, planWith(["sigmoid", "leaky-relu", "gd-step"]));
    expect(screen.queryByRole("link", { name: /Continue|Start/ })).not.toBeInTheDocument();
    expect(screen.getByText("Completed")).toBeInTheDocument();
  });

  // Catches: sections or problems out of order, problem numbering restarting per section,
  // links not going to the problem page, or solved state readable only from colour.
  it("lists the sections in order as a numbered path with plain problem links", () => {
    renderDetail(alice, planWith(["leaky-relu"]));
    const sections = screen.getAllByRole("region");
    expect(sections.map((s) => within(s).getByRole("heading").textContent)).toEqual([
      "Activations",
      "Gradients",
    ]);
    const rows = within(sections[1]!).getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("3");
    expect(within(sections[1]!).getByRole("link", { name: "One GD Step" })).toHaveAttribute(
      "href",
      "/problems/gd-step",
    );
    const first = within(sections[0]!).getAllByRole("listitem");
    expect(first[0]).toHaveTextContent("Not solved");
    expect(first[1]).toHaveTextContent("Solved");
    expect(screen.getByRole("link", { name: "Continue" })).toHaveAttribute(
      "href",
      "/problems/sigmoid",
    );
  });

  // Catches: a hydration mismatch. While the browser's session query is still pending, the
  // page must render what the server did for its viewer, not a signed-out or empty page.
  it("renders the server's viewer while the browser's session is still loading", () => {
    renderDetail("pending", planWith(["sigmoid"]), alice);
    expect(screen.getByRole("progressbar", { name: "Building Blocks progress" })).toHaveAttribute(
      "aria-valuetext",
      "1 of 3 solved",
    );
    expect(screen.getByRole("link", { name: "Continue" })).toBeInTheDocument();
  });

  // Catches: a progress bar shown to visitors (always 0) instead of a way to sign in.
  it("offers visitors a start button and sign-in instead of progress", () => {
    renderDetail(null, planWith([]));
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Start the plan" })).toHaveAttribute(
      "href",
      "/problems/sigmoid",
    );
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/auth?redirect=%2Fstudy-plans%2Fbuilding-blocks",
    );
  });
});

describe("PlanList", () => {
  const plans: StudyPlanSummaryDto[] = [
    {
      slug: "numpy-foundations",
      title: "NumPy Foundations",
      description: "Arrays first.\n\nThen **losses**.",
      isPremium: false,
      problemCount: 6,
      solvedCount: 2,
    },
  ];

  function renderList(viewer: Viewer, serverViewer = viewer) {
    const serverViewerId = typeof serverViewer === "object" ? (serverViewer?.id ?? null) : null;
    renderWith(<PlanList serverViewerId={serverViewerId} />, viewer, (c) =>
      c.setQueryData(studyPlansQuery(serverViewerId).queryKey, plans),
    );
  }

  // Catches: the description shown as raw Markdown, or progress missing for a signed-in user.
  it("shows each plan with its Markdown description and the viewer's progress", () => {
    renderList(alice);
    const card = screen.getByRole("article", { name: "NumPy Foundations" });
    expect(within(card).getByRole("link", { name: "NumPy Foundations" })).toHaveAttribute(
      "href",
      "/study-plans/numpy-foundations",
    );
    expect(within(card).getByText("losses").tagName).toBe("STRONG");
    expect(within(card).getByText("6 problems")).toBeInTheDocument();
    expect(
      within(card).getByRole("progressbar", { name: "NumPy Foundations progress" }),
    ).toHaveAttribute("aria-valuetext", "2 of 6 solved");
  });

  // Catches: a hydration mismatch (skeleton over the server's cards) while the session loads.
  it("renders the server's viewer while the browser's session is still loading", () => {
    renderList("pending", alice);
    expect(screen.getByRole("progressbar", { name: "NumPy Foundations progress" })).toHaveAttribute(
      "aria-valuetext",
      "2 of 6 solved",
    );
  });

  // Catches: a meaningless 0-of-n progress bar shown to visitors.
  it("shows visitors the problem count without a progress bar", () => {
    renderList(null);
    expect(screen.getByText("6 problems")).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });
});

const bob: SessionUser = { ...alice, id: "bob", email: "bob@example.com", name: "Bob" };

/**
 * Answers API calls by path: "pending" never answers, "fail" is a network failure, anything
 * else is sent as the envelope's data. Unlisted paths stay pending.
 */
function stubApi(routes: Record<string, unknown>) {
  const calls: string[] = [];
  vi.stubGlobal("fetch", (input: RequestInfo | URL) => {
    const path = new URL(String(input)).pathname;
    calls.push(path);
    const reply = path in routes ? routes[path] : "pending";
    if (reply === "pending") return new Promise(() => {});
    if (reply === "fail") return Promise.reject(new TypeError("fetch failed"));
    return Promise.resolve(Response.json({ status: "success", data: reply }));
  });
  return calls;
}

function freshClient() {
  return new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
}

const PLAN_PATH = "/api/study-plans/building-blocks";

describe("PlanDetail without data for the current viewer", () => {
  // Catches: a blank page when the browser's session query fails although the server
  // rendered (and prefetched) for a signed-in viewer.
  it("keeps the server's viewer when the browser's session lookup fails", async () => {
    stubApi({ "/api/session": "fail" });
    const client = freshClient();
    client.setQueryData(studyPlanQuery("building-blocks", "alice").queryKey, planWith(["sigmoid"]));
    render(
      <QueryClientProvider client={client}>
        <PlanDetail slug="building-blocks" serverViewerId="alice" />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(client.getQueryState(SESSION_QUERY_KEY)?.status).toBe("error"));
    expect(screen.getByRole("progressbar", { name: "Building Blocks progress" })).toHaveAttribute(
      "aria-valuetext",
      "1 of 3 solved",
    );
  });

  // Catches: the page going blank when the viewer changes on the page (the query key
  // switches) until the new viewer's copy arrives.
  it("keeps showing the plan while another viewer's copy loads", async () => {
    const calls = stubApi({});
    const client = freshClient();
    client.setQueryData(SESSION_QUERY_KEY, alice);
    client.setQueryData(studyPlanQuery("building-blocks", "alice").queryKey, planWith(["sigmoid"]));
    render(
      <QueryClientProvider client={client}>
        <PlanDetail slug="building-blocks" serverViewerId="alice" />
      </QueryClientProvider>,
    );
    act(() => client.setQueryData(SESSION_QUERY_KEY, bob));
    // The page has switched to Bob's key once it asks the API for his copy.
    await waitFor(() => expect(calls).toContain(PLAN_PATH));
    expect(screen.getByRole("heading", { level: 1, name: "Building Blocks" })).toBeInTheDocument();
  });

  // Catches: a blank page while the plan loads with nothing cached (failed server prefetch).
  it("shows a loading state while the plan loads", () => {
    stubApi({ "/api/session": alice });
    const client = freshClient();
    client.setQueryData(SESSION_QUERY_KEY, alice);
    render(
      <QueryClientProvider client={client}>
        <PlanDetail slug="building-blocks" serverViewerId="alice" />
      </QueryClientProvider>,
    );
    expect(screen.getByText("Loading study plan")).toBeInTheDocument();
  });

  // Catches: a failed load leaving a blank page with no way to retry.
  it("shows an error with a retry when the plan does not load", async () => {
    const calls = stubApi({ [PLAN_PATH]: "fail" });
    const client = freshClient();
    client.setQueryData(SESSION_QUERY_KEY, alice);
    render(
      <QueryClientProvider client={client}>
        <PlanDetail slug="building-blocks" serverViewerId="alice" />
      </QueryClientProvider>,
    );
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("This study plan did not load");
    act(() => within(alert).getByRole("button", { name: "Try again" }).click());
    await waitFor(() => expect(calls.filter((c) => c === PLAN_PATH)).toHaveLength(2));
  });
});

describe("PlanList when the viewer changes", () => {
  // Catches: the cards vanishing into a skeleton while the new viewer's counts load.
  it("keeps showing the plans while another viewer's copy loads", async () => {
    const calls = stubApi({});
    const client = freshClient();
    client.setQueryData(SESSION_QUERY_KEY, alice);
    client.setQueryData(studyPlansQuery("alice").queryKey, [
      {
        slug: "numpy-foundations",
        title: "NumPy Foundations",
        description: "Arrays.",
        isPremium: false,
        problemCount: 6,
        solvedCount: 2,
      },
    ]);
    render(
      <QueryClientProvider client={client}>
        <PlanList serverViewerId="alice" />
      </QueryClientProvider>,
    );
    act(() => client.setQueryData(SESSION_QUERY_KEY, bob));
    await waitFor(() => expect(calls).toContain("/api/study-plans"));
    expect(screen.getByRole("article", { name: "NumPy Foundations" })).toBeInTheDocument();
  });
});

describe("plan Markdown and empty plans", () => {
  const summary = (over: Partial<StudyPlanSummaryDto>): StudyPlanSummaryDto => ({
    slug: "numpy-foundations",
    title: "NumPy Foundations",
    description: "Arrays.",
    isPremium: false,
    problemCount: 6,
    solvedCount: 0,
    ...over,
  });

  function renderCards(plans: StudyPlanSummaryDto[]) {
    stubApi({});
    const client = freshClient();
    client.setQueryData(SESSION_QUERY_KEY, alice);
    client.setQueryData(studyPlansQuery("alice").queryKey, plans);
    render(
      <QueryClientProvider client={client}>
        <PlanList serverViewerId="alice" />
      </QueryClientProvider>,
    );
  }

  // Catches: a "0 of 0 solved" bar for a plan whose problems were all archived.
  it("shows no progress bar for a plan with no problems", () => {
    renderCards([summary({ problemCount: 0 })]);
    expect(screen.getByText("0 problems")).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  // Catches: a "# Heading" in an author's description becoming an h1 inside a card whose
  // own title is an h2, which breaks the page outline screen-reader users navigate by.
  it("renders description headings below the card title", () => {
    renderCards([summary({ description: "# Big idea\n\nText.\n\n## Detail" })]);
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Big idea" }).tagName).toBe("H3");
    expect(screen.getByRole("heading", { name: "Detail" }).tagName).toBe("H4");
  });

  // Catches: plan and section descriptions on the detail page outranking its h1 and the
  // section h2s.
  it("renders detail-page description headings below the section headings", () => {
    const plan = planWith([]);
    plan.description = "# Why\n\nBecause.";
    plan.sections[0]!.description = "## How";
    stubApi({});
    const client = freshClient();
    client.setQueryData(SESSION_QUERY_KEY, alice);
    client.setQueryData(studyPlanQuery(plan.slug, "alice").queryKey, plan);
    render(
      <QueryClientProvider client={client}>
        <PlanDetail slug={plan.slug} serverViewerId="alice" />
      </QueryClientProvider>,
    );
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "Building Blocks",
    ]);
    expect(screen.getByRole("heading", { name: "Why" }).tagName).toBe("H3");
    expect(screen.getByRole("heading", { name: "How" }).tagName).toBe("H4");
  });
});
