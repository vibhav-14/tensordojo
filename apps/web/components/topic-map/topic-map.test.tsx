import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { TopicMapDto } from "@tensordojo/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SESSION_QUERY_KEY } from "@/lib/session";
import { topicMapQuery } from "./queries";
import { TopicMap } from "./topic-map";

const node = (courseSlug: string, slug: string, title: string, completed = false) => ({
  id: `${courseSlug}/${slug}`,
  courseSlug,
  courseTitle: courseSlug === "maths" ? "Maths for ML" : "Production AI",
  slug,
  title,
  moduleTitle: courseSlug === "maths" ? "Sets" : "Serving",
  completed,
});

// sets -> functions -> sums, sets -> sums, and a cross-course edge functions -> deploy.
const MAP: TopicMapDto = {
  nodes: [
    node("maths", "sets", "Sets", true),
    node("maths", "functions", "Functions"),
    node("maths", "sums", "Sums"),
    node("production-ai", "deploy", "Deploying a model"),
  ],
  edges: [
    { from: "maths/sets", to: "maths/functions" },
    { from: "maths/sets", to: "maths/sums" },
    { from: "maths/functions", to: "maths/sums" },
    { from: "maths/functions", to: "production-ai/deploy" },
  ],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

/**
 * Renders the map with the server's copy cached under `serverViewerId`. The browser's session
 * is a visitor's unless `sessionPending`, when it stays loading until the test answers it.
 */
function renderMap({ serverViewerId = null as string | null, sessionPending = false } = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  if (sessionPending) vi.stubGlobal("fetch", () => new Promise(() => {}));
  else client.setQueryData(SESSION_QUERY_KEY, null);
  client.setQueryData(topicMapQuery(serverViewerId).queryKey, MAP);
  render(
    <QueryClientProvider client={client}>
      <TopicMap serverViewerId={serverViewerId} />
    </QueryClientProvider>,
  );
  return client;
}

const graph = () => screen.getByRole("group", { name: /^Prerequisite graph of 4 lessons/ });
const nodeButton = (title: string) =>
  within(graph()).getByRole("button", { name: new RegExp(`^${title}\\.`) });
const panel = () => screen.queryByRole("complementary", { name: /./ });

describe("TopicMap", () => {
  // Catches: lessons or edges missing from the drawing, completion shown by colour alone, or a
  // course named from its slug instead of its title.
  it("draws every lesson and every prerequisite edge, with completion in the label", () => {
    renderMap();
    expect(within(graph()).getAllByRole("button")).toHaveLength(4);
    expect(document.querySelectorAll("[data-edge]")).toHaveLength(4);
    expect(nodeButton("Sets")).toHaveAccessibleName(
      "Sets. Maths for ML, Sets. completed. no prerequisites",
    );
    expect(nodeButton("Sums")).toHaveAccessibleName(/2 prerequisites$/);
    expect(screen.getByRole("list", { name: "Courses" })).toHaveTextContent("MMaths for ML (3)");
  });

  // Catches: the panel showing the wrong lesson's links, a cross-course dependant left out,
  // or highlighting that misses the selected lesson's ancestry.
  it("opens a panel for the clicked lesson and highlights its ancestors and descendants", async () => {
    const user = userEvent.setup();
    renderMap();
    await user.click(nodeButton("Functions"));

    const details = panel()!;
    expect(within(details).getByRole("heading", { name: "Functions" })).toBeInTheDocument();
    expect(within(details).getByText("Module: Sets")).toBeInTheDocument();
    expect(within(details).getByRole("link", { name: "Open the lesson" })).toHaveAttribute(
      "href",
      "/learn/maths/functions",
    );
    const lists = within(details).getAllByRole("list");
    expect(
      within(lists[0]!)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["Sets, show on the map"]);
    expect(
      within(lists[1]!)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["Sums, show on the map", "Deploying a model, show on the map"]);
    expect(nodeButton("Functions")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Functions: details shown");
    // Everything is related to Functions here, so nothing is dimmed and its edges light up.
    expect(document.querySelectorAll("[data-dimmed]")).toHaveLength(0);
    expect(document.querySelector('[data-edge="maths/sets>maths/functions"]')).toHaveAttribute(
      "marker-end",
      "url(#topic-map-arrow-on)",
    );
  });

  // Catches: unrelated lessons left bright when one is selected.
  it("dims lessons outside the selected lesson's chain", async () => {
    const user = userEvent.setup();
    renderMap();
    await user.click(nodeButton("Deploying a model"));
    // Sums neither leads to nor follows from Deploying a model.
    expect(nodeButton("Sums")).toHaveAttribute("data-dimmed", "true");
    expect(nodeButton("Sets")).not.toHaveAttribute("data-dimmed");
    // Dimming must not fade the title below a readable contrast (WCAG 1.4.3).
    expect(nodeButton("Sums")).not.toHaveClass("opacity-35");
    expect(
      within(nodeButton("Sums")).getByText("Sums").closest("text")!.getAttribute("style"),
    ).toBe("fill: var(--fg-subtle);");
  });

  // Catches: a graph with many tab stops, arrow keys that do not move focus, Enter not
  // opening the panel, or Escape leaving it open or dropping focus.
  it("is one tab stop moved by arrow keys, opened with Enter and closed with Escape", async () => {
    const user = userEvent.setup();
    renderMap();
    const buttons = within(graph()).getAllByRole("button");
    expect(buttons.filter((b) => b.getAttribute("tabindex") === "0")).toHaveLength(1);

    nodeButton("Sets").focus();
    await user.keyboard("{ArrowRight}");
    expect(nodeButton("Functions")).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    // Reading order: Functions is alone in its column, so Down goes on to the top of the next,
    // where Sums comes first (both hang off Functions; curriculum order breaks the tie).
    expect(nodeButton("Sums")).toHaveFocus();
    await user.keyboard("{Home}");
    expect(nodeButton("Sets")).toHaveFocus();

    await user.keyboard("{Enter}");
    expect(within(panel()!).getByRole("heading", { name: "Sets" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(panel()).toBeNull();
    await waitFor(() => expect(nodeButton("Sets")).toHaveFocus());
  });

  // Catches: browser shortcuts (Alt + Left is "back", Ctrl + Home) swallowed by the graph.
  it.each(["{Alt>}{ArrowRight}{/Alt}", "{Control>}{End}{/Control}", "{Meta>}{ArrowDown}{/Meta}"])(
    "leaves %s to the browser",
    async (keys) => {
      const user = userEvent.setup();
      renderMap();
      nodeButton("Sets").focus();
      await user.keyboard(keys);
      expect(nodeButton("Sets")).toHaveFocus();
    },
  );

  // Catches: the course filter leaving other courses' lessons or edges into them on screen,
  // or hiding a lesson's prerequisites in other courses from its label and the list.
  it("filters the graph to one course, still naming prerequisites in other courses", async () => {
    const user = userEvent.setup();
    renderMap();
    await user.selectOptions(screen.getByLabelText("Course"), "production-ai");
    const filtered = screen.getByRole("group", { name: /^Prerequisite graph of 1 lesson\./ });
    expect(within(filtered).getAllByRole("button")).toHaveLength(1);
    expect(document.querySelectorAll("[data-edge]")).toHaveLength(0);
    expect(within(filtered).getByRole("button")).toHaveAccessibleName(/1 prerequisite$/);
    const list = screen.getByRole("region", { name: "Lessons and their prerequisites" });
    expect(list).toHaveTextContent("Needs: Functions");
  });

  // Catches: another viewer's completions left on screen while this viewer's map loads (after
  // a sign-out, say), as a placeholder from the previous query key would.
  it("shows a skeleton, not the server viewer's map, while a new viewer's map loads", async () => {
    const client = renderMap({ serverViewerId: "alice", sessionPending: true });
    expect(graph()).toBeInTheDocument();
    // The browser's session answers: this is a visitor now, whose map is still loading.
    act(() => client.setQueryData(SESSION_QUERY_KEY, null));
    expect(await screen.findByText("Loading the topic map")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: /^Prerequisite graph/ })).not.toBeInTheDocument();
  });

  // Catches: the list fallback missing lessons or prerequisites, or hidden links staying in
  // the tab order while the graph is shown.
  it("keeps an accessible list, out of the tab order until 'View as list' shows it", async () => {
    const user = userEvent.setup();
    renderMap();
    const list = screen.getByRole("region", { name: "Lessons and their prerequisites" });
    expect(within(list).getByRole("link", { name: "Sums" })).toHaveAttribute("tabindex", "-1");
    expect(list).toHaveTextContent("Needs: Sets, Functions");

    await user.click(screen.getByRole("button", { name: "View as list" }));
    expect(screen.getByRole("button", { name: "View as list" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.queryByRole("group", { name: /^Prerequisite graph/ })).not.toBeInTheDocument();
    const shown = screen.getByRole("region", { name: "Lessons and their prerequisites" });
    expect(within(shown).getByRole("link", { name: "Sums" })).not.toHaveAttribute("tabindex");
    expect(within(shown).getByRole("link", { name: "Deploying a model" })).toHaveAttribute(
      "href",
      "/learn/production-ai/deploy",
    );
  });
});
