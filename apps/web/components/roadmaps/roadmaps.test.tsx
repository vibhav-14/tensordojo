import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, within } from "@testing-library/react";
import type { RoadmapDto, RoadmapSummaryDto } from "@tensordojo/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SESSION_QUERY_KEY, type SessionUser } from "@/lib/session";
import { roadmapQuery, roadmapsQuery } from "./queries";
import { RoadmapDetail } from "./roadmap-detail";
import { RoadmapList } from "./roadmap-list";

const alice: SessionUser = {
  id: "alice",
  email: "alice@example.com",
  name: "Alice",
  username: "alice",
  plan: "free",
};

/** "pending" is the session while hydrating: the browser's own query has not answered. */
type Viewer = SessionUser | null | "pending";

afterEach(() => {
  vi.unstubAllGlobals();
});

const lesson = (courseSlug: string, slug: string, title: string, completed: string[]) => ({
  courseSlug,
  slug,
  title,
  completed: completed.includes(slug),
});

function roadmapWith(completed: string[], emptyStep = false): RoadmapDto {
  const steps = [
    {
      title: "Sets",
      description: "Read **membership**.",
      lessons: [
        lesson("maths", "reading-sets", "Reading sets", completed),
        lesson("maths", "functions", "Functions", completed),
      ],
    },
    {
      title: "Production",
      description: "Ship it.",
      lessons: emptyStep ? [] : [lesson("production", "serving", "Serving", completed)],
    },
  ];
  const all = steps.flatMap((s) => s.lessons);
  return {
    slug: "maths-for-ml",
    title: "Maths for ML",
    summary: "From notation to models.",
    section: "both",
    lessonCount: all.length,
    completedCount: all.filter((l) => l.completed).length,
    steps,
  };
}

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

function renderDetail(viewer: Viewer, roadmap: RoadmapDto, serverViewer = viewer) {
  const serverViewerId = typeof serverViewer === "object" ? (serverViewer?.id ?? null) : null;
  return renderWith(
    <RoadmapDetail slug={roadmap.slug} serverViewerId={serverViewerId} />,
    viewer,
    (c) => c.setQueryData(roadmapQuery(roadmap.slug, serverViewerId).queryKey, roadmap),
  );
}

describe("RoadmapDetail", () => {
  // Catches: "Next up" pointing at a completed lesson or at the first lesson, or lesson links
  // not going to the lesson page under /learn.
  it("sends the viewer to the first incomplete lesson, across steps", () => {
    renderDetail(alice, roadmapWith(["reading-sets", "functions"]));
    expect(screen.getByRole("link", { name: "Continue" })).toHaveAttribute(
      "href",
      "/learn/production/serving",
    );
    expect(screen.getByText(/Next up:/)).toHaveTextContent("Next up: Serving");
    expect(screen.getByRole("link", { name: "Reading sets" })).toHaveAttribute(
      "href",
      "/learn/maths/reading-sets",
    );
    expect(screen.getByRole("progressbar", { name: "Maths for ML progress" })).toHaveAttribute(
      "aria-valuetext",
      "2 of 3 lessons done",
    );
  });

  // Catches: steps out of order, a finished step not marked, or completion readable only
  // from colour.
  it("shows the steps in order with completed lessons and finished steps marked in text", () => {
    renderDetail(alice, roadmapWith(["reading-sets", "functions"]));
    const steps = screen.getAllByRole("region");
    expect(steps.map((s) => within(s).getByRole("heading").textContent)).toEqual([
      "Sets",
      "Production",
    ]);
    expect(within(steps[0]!).getByText("Step 1 · 2/2 completed")).toBeInTheDocument();
    expect(screen.getByText("Step 1, completed")).toBeInTheDocument();
    expect(within(steps[1]!).getByRole("listitem")).toHaveTextContent("Not completed");
    expect(within(steps[0]!).getAllByRole("listitem")[0]).toHaveTextContent("Completed");
  });

  // Catches: a step emptied by archived lessons rendered as a blank box or dropped.
  it("keeps a step with no lessons and says why it is empty", () => {
    renderDetail(alice, roadmapWith(["reading-sets", "functions"], true));
    const steps = screen.getAllByRole("region");
    expect(steps).toHaveLength(2);
    expect(within(steps[1]!).queryByRole("list")).not.toBeInTheDocument();
    expect(within(steps[1]!).getByText(/being rewritten/)).toBeInTheDocument();
    expect(screen.getByText("Roadmap completed")).toBeInTheDocument();
  });

  // Catches: a hydration mismatch while the browser's session query is pending.
  it("renders the server's viewer while the browser's session is still loading", () => {
    renderDetail("pending", roadmapWith(["reading-sets"]), alice);
    expect(screen.getByRole("progressbar", { name: "Maths for ML progress" })).toHaveAttribute(
      "aria-valuetext",
      "1 of 3 lessons done",
    );
  });

  // Catches: the server viewer's progress left on screen after the browser's session says this
  // is someone else (a sign-out in another tab, say) while their copy loads.
  it("shows a skeleton, not the previous viewer's progress, while a new viewer's copy loads", async () => {
    const client = renderDetail("pending", roadmapWith(["reading-sets"]), alice);
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    act(() => client.setQueryData(SESSION_QUERY_KEY, null));
    expect(await screen.findByText("Loading roadmap")).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  // Catches: a roadmap retired after the page rendered shown as a load failure with a retry
  // that can never succeed, instead of as not found.
  it("says the roadmap is not found when the client's fetch answers 404", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(
        Response.json(
          { status: "error", code: "NOT_FOUND", message: "Roadmap not found" },
          { status: 404 },
        ),
      ),
    );
    renderWith(<RoadmapDetail slug="retired" serverViewerId={null} />, null, () => {});
    expect(
      await screen.findByRole("heading", { name: "We could not find that roadmap" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
  });

  // Catches: a 0-of-n progress bar shown to visitors instead of a way to sign in.
  it("offers visitors a start button and sign-in instead of progress", () => {
    renderDetail(null, roadmapWith([]));
    expect(screen.queryByText("Not completed")).not.toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Start the roadmap" })).toHaveAttribute(
      "href",
      "/learn/maths/reading-sets",
    );
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/auth?redirect=%2Froadmaps%2Fmaths-for-ml",
    );
  });
});

describe("RoadmapList", () => {
  const roadmaps: RoadmapSummaryDto[] = [
    {
      slug: "maths-for-ml",
      title: "Maths for ML",
      summary: "Notation first.\n\nThen **models**.",
      section: "learn",
      lessonCount: 3,
      completedCount: 1,
    },
  ];

  function renderList(viewer: Viewer, serverViewer = viewer) {
    const serverViewerId = typeof serverViewer === "object" ? (serverViewer?.id ?? null) : null;
    return renderWith(<RoadmapList serverViewerId={serverViewerId} />, viewer, (c) =>
      c.setQueryData(roadmapsQuery(serverViewerId).queryKey, roadmaps),
    );
  }

  // Catches: the summary shown as raw Markdown, a missing section, or no progress.
  it("shows each roadmap with its section, lesson count and the viewer's progress", () => {
    renderList(alice);
    const card = screen.getByRole("article", { name: "Maths for ML" });
    expect(within(card).getByRole("link", { name: "Maths for ML" })).toHaveAttribute(
      "href",
      "/roadmaps/maths-for-ml",
    );
    expect(within(card).getByText("models").tagName).toBe("STRONG");
    expect(within(card).getByText("Learn")).toBeInTheDocument();
    expect(within(card).getByText("1 of 3 lessons done")).toBeInTheDocument();
    expect(within(card).getByRole("progressbar")).toHaveAttribute(
      "aria-valuetext",
      "1 of 3 lessons done",
    );
  });

  // Catches: the previous viewer's progress left on screen while the new viewer's list loads.
  it("shows a skeleton, not the previous viewer's progress, while a new viewer's list loads", async () => {
    const client = renderList("pending", alice);
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    act(() => client.setQueryData(SESSION_QUERY_KEY, null));
    await vi.waitFor(() => expect(screen.queryByRole("article")).not.toBeInTheDocument());
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  // Catches: a meaningless progress bar for visitors.
  it("shows visitors the lesson count without a progress bar", () => {
    renderList(null);
    expect(screen.getByText("3 lessons")).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });
});
