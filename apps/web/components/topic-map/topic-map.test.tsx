import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { TopicMapDto } from "@tensordojo/shared";
import { describe, expect, it } from "vitest";
import { SESSION_QUERY_KEY } from "@/lib/session";
import { topicMapQuery } from "./queries";
import { TopicMap } from "./topic-map";

const node = (courseSlug: string, slug: string, title: string, completed = false) => ({
  id: `${courseSlug}/${slug}`,
  courseSlug,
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

function renderMap() {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  client.setQueryData(SESSION_QUERY_KEY, null);
  client.setQueryData(topicMapQuery(null).queryKey, MAP);
  render(
    <QueryClientProvider client={client}>
      <TopicMap serverViewerId={null} />
    </QueryClientProvider>,
  );
}

const graph = () => screen.getByRole("group", { name: /^Prerequisite graph of 4 lessons/ });
const nodeButton = (title: string) =>
  within(graph()).getByRole("button", { name: new RegExp(`^${title}\\.`) });
const panel = () => screen.queryByRole("complementary", { name: /./ });

describe("TopicMap", () => {
  // Catches: lessons or edges missing from the drawing, or completion shown by colour alone.
  it("draws every lesson and every prerequisite edge, with completion in the label", () => {
    renderMap();
    expect(within(graph()).getAllByRole("button")).toHaveLength(4);
    expect(document.querySelectorAll("[data-edge]")).toHaveLength(4);
    expect(nodeButton("Sets")).toHaveAccessibleName(
      "Sets. Maths, Sets. completed. no prerequisites",
    );
    expect(nodeButton("Sums")).toHaveAccessibleName(/2 prerequisites$/);
    expect(screen.getByRole("list", { name: "Courses" })).toHaveTextContent("MMaths (3)");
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
    // Everything is related to Functions here, so nothing is dimmed and its edges light up.
    expect(document.querySelectorAll("g.opacity-35")).toHaveLength(0);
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
    expect(nodeButton("Sums")).toHaveClass("opacity-35");
    expect(nodeButton("Sets")).not.toHaveClass("opacity-35");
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
    // Reading order: Functions is alone in its column, so Down goes on to the next column.
    expect(
      nodeButton("Sums").matches(":focus") || nodeButton("Deploying a model").matches(":focus"),
    ).toBe(true);
    await user.keyboard("{Home}");
    expect(nodeButton("Sets")).toHaveFocus();

    await user.keyboard("{Enter}");
    expect(within(panel()!).getByRole("heading", { name: "Sets" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(panel()).toBeNull();
    await waitFor(() => expect(nodeButton("Sets")).toHaveFocus());
  });

  // Catches: the course filter leaving other courses' lessons or edges into them on screen.
  it("filters the graph to one course", async () => {
    const user = userEvent.setup();
    renderMap();
    await user.selectOptions(screen.getByLabelText("Course"), "production-ai");
    const filtered = screen.getByRole("group", { name: /^Prerequisite graph of 1 lesson\./ });
    expect(within(filtered).getAllByRole("button")).toHaveLength(1);
    expect(document.querySelectorAll("[data-edge]")).toHaveLength(0);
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
