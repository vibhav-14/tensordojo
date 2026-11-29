import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import type { ProblemSummaryDto, StudyPlanDto, StudyPlanSummaryDto } from "@tensordojo/shared";
import { describe, expect, it } from "vitest";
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

/** Renders `ui` with the cache holding what the server page would have handed over. */
function renderWith(
  ui: React.ReactNode,
  viewer: SessionUser | null,
  fill: (c: QueryClient) => void,
) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  client.setQueryData(SESSION_QUERY_KEY, viewer);
  fill(client);
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

function renderDetail(viewer: SessionUser | null, plan: StudyPlanDto) {
  renderWith(<PlanDetail slug={plan.slug} />, viewer, (c) =>
    c.setQueryData(studyPlanQuery(plan.slug, viewer?.id ?? null).queryKey, plan),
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

  function renderList(viewer: SessionUser | null) {
    renderWith(<PlanList />, viewer, (c) =>
      c.setQueryData(studyPlansQuery(viewer?.id ?? null).queryKey, plans),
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

  // Catches: a meaningless 0-of-n progress bar shown to visitors.
  it("shows visitors the problem count without a progress bar", () => {
    renderList(null);
    expect(screen.getByText("6 problems")).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });
});
