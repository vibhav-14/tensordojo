import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { potdIndex, utcDate } from "@tensordojo/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cityQuery, type Tower } from "@/components/city/towers";
import { SESSION_QUERY_KEY } from "@/lib/session";
import { problemOfTheDay, TodaysProblem } from "./potd-card";

const towers = (solved: string[] = []): Tower[] => {
  const tower = (tag: string | null, slugs: string[]): Tower => ({
    tag,
    name: tag ?? "Other topics",
    color: "#ffd34d",
    total: slugs.length,
    solved: 0,
    blocks: slugs.map((slug) => ({
      slug,
      title: `Title of ${slug}`,
      difficulty: "easy",
      solved: solved.includes(slug),
    })),
  });
  return [tower("metrics", ["relu", "a-b", "auc"]), tower(null, ["ab", "zscore"])];
};
/** In the order the database sorts them: "-" before every letter. */
const SLUGS = ["a-b", "ab", "auc", "relu", "zscore"];

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("problemOfTheDay", () => {
  // Catches: the site naming another problem than the API, whose order is by plain character
  // codes over the whole catalogue and not tower by tower.
  it("picks from all problems in the API's order", () => {
    const days = Array.from({ length: 30 }, (_, i) => utcDate(new Date(Date.UTC(2026, 11, i + 1))));
    for (const day of days) {
      expect(problemOfTheDay(towers(), day)?.slug).toBe(SLUGS[potdIndex(day, SLUGS.length)]);
    }
    expect(problemOfTheDay([], days[0]!)).toBeNull();
  });
});

describe("TodaysProblem", () => {
  const today = problemOfTheDay(towers(), utcDate(new Date()))!;

  function setup() {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    client.setQueryData(cityQuery(null).queryKey, towers());
    client.setQueryData(cityQuery("alice").queryKey, towers([today.slug]));
    client.setQueryData(SESSION_QUERY_KEY, null);
    const ui = (
      <QueryClientProvider client={client}>
        <TodaysProblem />
      </QueryClientProvider>
    );
    return { client, ui };
  }

  // Catches: the day of the build shown as today's in the page's HTML for weeks.
  it("names no problem in the built page", () => {
    expect(renderToString(setup().ui)).not.toContain("Title of");
  });

  // Catches: a visitor shown somebody's tick, or a learner not shown their own.
  it("links to the problem, with a tick for a learner who solved it", async () => {
    const { client, ui } = setup();
    render(ui);
    const link = screen.getByRole("link", { name: new RegExp(`Title of ${today.slug}`) });
    expect(link).toHaveAttribute("href", `/problems/${today.slug}`);
    expect(screen.queryByText("Solved")).not.toBeInTheDocument();
    client.setQueryData(SESSION_QUERY_KEY, { id: "alice" });
    expect(await screen.findByText("Solved")).toBeInTheDocument();
  });
});
