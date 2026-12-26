import { hashKey, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ProblemListDto, StarredProblemDto } from "@tensordojo/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Catalogue } from "./catalogue";
import { parseFilters } from "./filters";
import { companiesQuery, problemListQuery, tagsQuery } from "./queries";
import { starListKey, starStateKey } from "@/components/engagement/queries";
import { ToastProvider } from "@/components/ui/toast";
import { SESSION_QUERY_KEY, type SessionUser } from "@/lib/session";
import { sessionPrefetchQuery } from "./session-prefetch";

// The catalogue reads its filters from the URL; tests set the query string here.
const nav = vi.hoisted(() => ({ search: "" }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/problems",
  useSearchParams: () => new URLSearchParams(nav.search),
}));

const list: ProblemListDto = {
  items: [
    {
      slug: "sigmoid",
      title: "Sigmoid Activation",
      difficulty: "easy",
      tags: ["activation-functions"],
      isPremium: false,
      solved: true,
    },
    {
      slug: "stable-softmax",
      title: "Numerically Stable Softmax",
      difficulty: "medium",
      tags: ["probability"],
      isPremium: true,
      solved: false,
    },
  ],
  page: 1,
  pageSize: 50,
  total: 2,
  counts: { easy: 1, medium: 1, hard: 0, solved: 1 },
};

const alice: SessionUser = {
  id: "alice",
  email: "alice@example.com",
  name: "Alice",
  username: "alice",
  plan: "free",
};

/** Renders with the cache already holding what the server page would have prefetched. */
function renderWith(
  viewer: SessionUser | null,
  data: ProblemListDto = list,
  stars: StarredProblemDto[] = [],
) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  const filters = parseFilters(new URLSearchParams(nav.search));
  client.setQueryData(problemListQuery(filters, viewer?.id ?? null).queryKey, data);
  client.setQueryData(tagsQuery().queryKey, [
    { slug: "activation-functions", name: "Activation functions", problemCount: 1 },
    { slug: "probability", name: "Probability", problemCount: 1 },
  ]);
  client.setQueryData(companiesQuery().queryKey, [{ name: "Netflix", problemCount: 1 }]);
  client.setQueryData(SESSION_QUERY_KEY, viewer);
  if (viewer) client.setQueryData(starListKey(viewer.id), stars);
  render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <Catalogue serverViewerId={viewer?.id ?? null} />
      </ToastProvider>
    </QueryClientProvider>,
  );
  return client;
}

afterEach(() => {
  nav.search = "";
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("sessionPrefetchQuery", () => {
  // Catches: the server prefetch filling a cache entry useSession() never reads, so the
  // header and the status filter would flash signed out and refetch on every page load.
  it("uses the same query key as useSession", () => {
    expect(sessionPrefetchQuery().queryKey).toEqual(SESSION_QUERY_KEY);
  });
});

describe("problemListQuery", () => {
  // Catches: a list fetched while the session lookup failed, which carries the cookie owner's
  // solved ticks, being shown to the next visitor on the same tab.
  it("keeps an unknown viewer's list apart from a visitor's", () => {
    const hash = (viewerId: string | null | undefined) =>
      hashKey(problemListQuery(parseFilters(new URLSearchParams()), viewerId).queryKey);
    expect(hash(undefined)).not.toBe(hash(null));
  });
});

describe("Catalogue", () => {
  // Catches: the catalogue rendering signed out (no status filter, no solved marks) while the
  // browser's session lookup is still pending, over a page the server rendered signed in,
  // which is a hydration mismatch and a visible flash on every load.
  it("keeps the server's viewer while the browser session is still loading", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>(() => {})),
    );
    const client = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    });
    const filters = parseFilters(new URLSearchParams(nav.search));
    client.setQueryData(problemListQuery(filters, alice.id).queryKey, list);
    client.setQueryData(tagsQuery().queryKey, []);
    client.setQueryData(starListKey(alice.id), []);
    render(
      <QueryClientProvider client={client}>
        <ToastProvider>
          <Catalogue serverViewerId={alice.id} />
        </ToastProvider>
      </QueryClientProvider>,
    );
    expect(screen.getByRole("combobox", { name: "Status" })).toBeInTheDocument();
    expect(screen.getByText("1 / 2 solved")).toBeInTheDocument();
  });

  // Catches: signed-in users losing the status filter, solved count or solved marks.
  it("shows a signed-in user's progress and the status filter", () => {
    renderWith(alice);
    expect(screen.getByRole("combobox", { name: "Status" })).toBeInTheDocument();
    expect(screen.getByText("1 / 2 solved")).toBeInTheDocument();
    const table = within(screen.getByRole("table"));
    expect(table.getByText("Solved")).toBeInTheDocument();
    expect(table.getByText("Not solved")).toBeInTheDocument();
  });

  // Catches: anonymous visitors offered a filter the API ignores for them.
  it("hides the status filter and solved count from anonymous visitors", () => {
    renderWith(null);
    expect(screen.queryByRole("combobox", { name: "Status" })).not.toBeInTheDocument();
    expect(screen.queryByText(/\d+ \/ \d+ solved/)).not.toBeInTheDocument();
    expect(screen.getByText("1 easy · 1 medium · 0 hard")).toBeInTheDocument();
  });

  // Catches: tag slugs shown instead of names, or premium problems not marked.
  it("shows tag names, links each title and marks premium problems", () => {
    renderWith(null);
    expect(screen.getByRole("link", { name: "Numerically Stable Softmax" })).toHaveAttribute(
      "href",
      "/problems/stable-softmax",
    );
    expect(screen.getAllByText("Activation functions").length).toBeGreaterThan(0);
    expect(screen.getByText("Pro")).toBeInTheDocument();
  });

  // Catches: a second user on the same tab (sign out, sign in as someone else) seeing the
  // first user's cached solved ticks.
  it("never shows one user's solved ticks to another", async () => {
    let solved = true;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) =>
        Response.json({
          status: "success",
          data: String(input).endsWith("/api/me/stars")
            ? []
            : { ...list, items: [{ ...list.items[0]!, solved }], total: 1 },
        }),
      ),
    );
    const client = renderWith(alice);
    const table = within(screen.getByRole("table"));
    expect(table.getByText("Solved")).toBeInTheDocument();

    solved = false;
    act(() => client.setQueryData(SESSION_QUERY_KEY, { ...alice, id: "bob", name: "Bob" }));
    // Bob's list (one problem) has replaced Alice's (two): header row plus one.
    await waitFor(() => expect(screen.getAllByRole("row")).toHaveLength(2));
    const bobsTable = within(screen.getByRole("table"));
    expect(bobsTable.getByText("Not solved")).toBeInTheDocument();
    expect(bobsTable.queryByText("Solved")).not.toBeInTheDocument();
  });

  // Catches: rows not reflecting the viewer's stars, which the catalogue API does not carry.
  it("marks the rows the viewer starred and links to the starred list", () => {
    renderWith(alice, list, [{ ...list.items[1]!, starredAt: "2026-11-29T10:00:00.000Z" }]);
    const [sigmoid, softmax] = screen.getAllByRole("row").slice(1);
    expect(
      within(sigmoid!).getByRole("button", { name: "Star Sigmoid Activation" }),
    ).toHaveAttribute("aria-pressed", "false");
    expect(
      within(softmax!).getByRole("button", { name: "Star Numerically Stable Softmax" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("link", { name: "Starred problems" })).toHaveAttribute(
      "href",
      "/starred",
    );
  });

  // Catches: a visitor's star click sending a request that can only fail with 401.
  it("asks a visitor to sign in before starring", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    renderWith(null);
    fireEvent.click(screen.getByRole("button", { name: "Star Sigmoid Activation" }));
    expect(screen.getByRole("dialog", { name: "Sign in to star problems" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Starred problems" })).not.toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  // Catches: a failed star leaving behind the optimistic per-problem entry it created, so the
  // workspace later shows a star the server never stored.
  it("forgets the optimistic star state when starring fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          { status: "error", code: "INTERNAL", message: "Database down" },
          { status: 500 },
        ),
      ),
    );
    const client = renderWith(alice);
    fireEvent.click(screen.getByRole("button", { name: "Star Sigmoid Activation" }));
    expect(await screen.findByText("Couldn't update the star")).toBeVisible();
    expect(client.getQueryData(starStateKey(alice.id, "sigmoid"))).toBeUndefined();
    expect(screen.getByRole("button", { name: "Star Sigmoid Activation" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  // Catches: every pause while typing adding a history entry, so Back steps through
  // "s", "so", "sof" instead of returning to the previous filters.
  it("replaces the history entry for a debounced search instead of pushing one", () => {
    vi.useFakeTimers();
    const push = vi.spyOn(window.history, "pushState");
    const replace = vi.spyOn(window.history, "replaceState");
    renderWith(null);
    fireEvent.change(screen.getByRole("searchbox", { name: "Search problems" }), {
      target: { value: "soft" },
    });
    act(() => vi.advanceTimersByTime(300));
    expect(replace).toHaveBeenCalledWith(null, "", "/problems?q=soft");
    expect(push).not.toHaveBeenCalled();
  });

  // Catches: a search typed just before choosing another filter being thrown away.
  it("keeps a search still being typed when another filter changes", () => {
    const push = vi.spyOn(window.history, "pushState");
    renderWith(null);
    fireEvent.change(screen.getByRole("searchbox", { name: "Search problems" }), {
      target: { value: "soft" },
    });
    fireEvent.click(screen.getByRole("radio", { name: "Medium" }));
    expect(push).toHaveBeenCalledWith(null, "", "/problems?q=soft&difficulty=medium");
  });

  // Catches: the next page opening scrolled to the bottom, where the pagination was.
  it("scrolls back to the top when the page changes", () => {
    const scrollTo = vi.fn();
    vi.stubGlobal("scrollTo", scrollTo);
    const push = vi.spyOn(window.history, "pushState");
    renderWith(null, { ...list, total: 120 });
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(push).toHaveBeenCalledWith(null, "", "/problems?page=2");
    expect(scrollTo).toHaveBeenCalledWith({ top: 0 });
  });

  // Catches: "0 / 2 solved" under the Not solved filter, which reads as no progress at all.
  it.each([
    { search: "status=unsolved", solved: 0, text: "2 not solved" },
    { search: "status=solved", solved: 2, text: "2 solved" },
  ])("summarises progress sensibly under $search", ({ search, solved, text }) => {
    nav.search = search;
    renderWith(alice, { ...list, counts: { easy: 1, medium: 1, hard: 0, solved } });
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.queryByText(/\d+ \/ \d+ solved/)).not.toBeInTheDocument();
  });
});
