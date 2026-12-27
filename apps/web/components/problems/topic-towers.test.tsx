import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { topicTowersQuery, type TopicTower } from "@/components/city/towers";
import { SESSION_QUERY_KEY, type SessionUser } from "@/lib/session";
import { towerBoxes } from "@/components/city/tower-boxes";
import { TopicTowers } from "./topic-towers";

vi.mock("next/navigation", () => ({
  usePathname: () => "/problems",
  useSearchParams: () => new URLSearchParams(),
}));

const tower = (total: number, solved: number): TopicTower => ({
  tag: "metrics",
  name: "Metrics",
  color: "#ffd34d",
  total,
  solved,
});
/** Without the plate it stands on. */
const blocks = (total: number, solved: number, side: number, signedIn: boolean) =>
  towerBoxes(tower(total, solved), side, signedIn).slice(1);
const lit = (boxes: ReturnType<typeof blocks>) => boxes.filter((box) => box.color === "#ffd34d");

describe("towerBoxes", () => {
  // Catches: a visitor shown a dark tower, or progress that is not theirs.
  it("shows a visitor every block in colour", () => {
    const boxes = blocks(8, 3, 2, false);
    expect(boxes).toHaveLength(8 - 1);
    expect(lit(boxes)).toHaveLength(boxes.length);
  });

  // Catches: a learner's solved problems lost at the bottom of a tower, or miscounted.
  it("lights a learner's solved blocks from the top", () => {
    const boxes = blocks(8, 3, 2, true);
    expect(lit(boxes)).toHaveLength(3);
    expect(lit(boxes).every((box) => box.at[1] === 1)).toBe(true);
    expect(lit(blocks(8, 0, 2, true))).toHaveLength(0);
  });

  // Catches: holes in a tower once the catalogue is big enough to leave out buried blocks.
  it("leaves out only blocks that others cover", () => {
    const drawn = new Set(blocks(100, 0, 4, false).map((box) => box.at.join()));
    for (let i = 0; i < 100; i++) {
      const [x, y, z] = [i % 4, Math.floor(i / 16), Math.floor(i / 4) % 4];
      const onSurface = x === 3 || z === 3 || i + 16 >= 100;
      expect(drawn.has([x, y, z].join())).toBe(onSurface);
    }
  });
});

const user = (id: string): SessionUser => ({
  id,
  email: `${id}@example.com`,
  name: id,
  username: id,
  plan: "free",
});

describe("TopicTowers", () => {
  afterEach(() => vi.unstubAllGlobals());

  function renderTowers(serverViewerId: string | null | undefined) {
    const client = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    });
    client.setQueryData(topicTowersQuery(null).queryKey, [tower(8, 0)]);
    client.setQueryData(topicTowersQuery("alice").queryKey, [tower(8, 5)]);
    client.setQueryData(topicTowersQuery("bob").queryKey, [tower(8, 1)]);
    const view = () =>
      render(
        <QueryClientProvider client={client}>
          <TopicTowers serverViewerId={serverViewerId} />
        </QueryClientProvider>,
      );
    return { client, view };
  }

  // Catches: progress fetched with someone's cookie before anyone knows whose it is.
  it("asks for no towers until the viewer is known", async () => {
    const asked: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        asked.push(String(input));
        return new Promise<Response>(() => {});
      }),
    );
    const { client, view } = renderTowers(undefined);
    client.removeQueries({ queryKey: topicTowersQuery(null).queryKey });
    view();
    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]).not.toContain("/api/problems");
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  // Catches: the previous user's progress left standing after an account change or a sign-out.
  it("shows each viewer their own progress and a visitor none", async () => {
    const { client, view } = renderTowers("alice");
    client.setQueryData(SESSION_QUERY_KEY, user("alice"));
    view();
    expect(screen.getByRole("link", { name: /5 \/ 8\s*solved$/ })).toBeInTheDocument();
    act(() => client.setQueryData(SESSION_QUERY_KEY, user("bob")));
    expect(await screen.findByRole("link", { name: /1 \/ 8\s*solved$/ })).toBeInTheDocument();
    act(() => client.setQueryData(SESSION_QUERY_KEY, null));
    expect(await screen.findByRole("link", { name: /8\s*problems$/ })).toBeInTheDocument();
  });

  // Catches: an error in the picture taking the page with it, or an empty gap left for good.
  it("gives up its room when the towers cannot load", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({ status: "error", code: "INTERNAL", message: "Down" }, { status: 500 }),
      ),
    );
    const { client, view } = renderTowers(null);
    client.setQueryData(SESSION_QUERY_KEY, null);
    client.removeQueries({ queryKey: topicTowersQuery(null).queryKey });
    const { container } = view();
    expect(container).not.toBeEmptyDOMElement();
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });
});
