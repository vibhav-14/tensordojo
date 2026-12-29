import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import type { ProblemSummaryDto } from "@tensordojo/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { topicTowersQuery } from "@/components/city/towers";
import { LitBlock } from "./lit-block";

const problem = (slug: string, tags: string[], solved: boolean): ProblemSummaryDto => ({
  slug,
  title: slug,
  difficulty: "easy",
  tags,
  isPremium: false,
  solved,
});
const PROBLEMS = [
  problem("a", ["metrics"], true),
  problem("b", ["metrics"], true),
  problem("c", ["metrics"], false),
];
const TAGS = [{ slug: "metrics", name: "Metrics", problemCount: 3 }];

function stubApi(reply: (path: string) => unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const path = new URL(String(input), "http://site.test").pathname;
      const data = reply(path);
      if (path.startsWith("/data/") && data !== undefined) return Response.json(data);
      return data === undefined
        ? Response.json({ status: "error", code: "INTERNAL", message: "No" }, { status: 500 })
        : Response.json({ status: "success", data });
    }),
  );
}
const catalogue = (path: string) =>
  path === "/data/catalogue.json"
    ? { problems: PROBLEMS.map((summary) => ({ summary, company: null })), tags: TAGS }
    : { items: PROBLEMS, total: 3, page: 1, pageSize: 100 };

function renderBlock(tags: string[], firstSolve = true) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } });
  const show = () =>
    render(
      <QueryClientProvider client={client}>
        <LitBlock tags={tags} viewerId="u1" firstSolve={firstSolve} />
      </QueryClientProvider>,
    );
  return { client, show };
}

afterEach(() => vi.unstubAllGlobals());

describe("LitBlock", () => {
  // Catches: the count from before the solve, already in the cache from the Problems page.
  it("shows the topic's fresh count and drops one block", async () => {
    stubApi(catalogue);
    const { client, show } = renderBlock(["metrics"]);
    const { queryKey } = topicTowersQuery("u1");
    client.setQueryData(queryKey, [
      { tag: "metrics", name: "Metrics", color: "#ffffff", total: 3, solved: 1 },
    ]);
    await client.invalidateQueries({ queryKey });
    const { container } = show();
    expect(screen.queryByText("1 / 3 lit")).not.toBeInTheDocument();
    expect(await screen.findByText("2 / 3 lit")).toBeVisible();
    expect(screen.queryByText("1 / 3 lit")).not.toBeInTheDocument();
    // One block, three faces.
    expect(container.querySelectorAll(".iso-drop")).toHaveLength(3);
  });

  // Catches: an empty space after a look at another tab, when the count needs no new request.
  it("is still there when the results are shown again", async () => {
    stubApi(catalogue);
    const { show } = renderBlock(["metrics"]);
    const first = show();
    expect(await screen.findByText("2 / 3 lit")).toBeVisible();
    first.unmount();
    show();
    expect(screen.getByText("2 / 3 lit")).toBeVisible();
  });

  // Catches: solving a problem again celebrated as a new block.
  it("drops nothing when the problem was solved before", async () => {
    stubApi(catalogue);
    const { container } = renderBlock(["metrics"], false).show();
    expect(await screen.findByText("2 / 3 lit")).toBeVisible();
    expect(container.querySelector(".iso-drop")).toBeNull();
  });

  // Catches: an empty space beside "Accepted" for a small topic, or when the count fails.
  it.each([
    ["a topic without a tower", ["rare"], catalogue],
    ["a failed count", ["metrics"], () => undefined],
  ])("shows the block alone for %s", async (_, tags, reply) => {
    stubApi(reply);
    const { container } = renderBlock(tags).show();
    await waitFor(() => expect(container.querySelectorAll(".iso-drop")).toHaveLength(3));
    expect(screen.queryByText(/lit$/)).not.toBeInTheDocument();
  });
});
