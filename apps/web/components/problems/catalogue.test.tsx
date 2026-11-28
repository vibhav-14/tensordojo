import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import type { ProblemListDto } from "@tensordojo/shared";
import { describe, expect, it, vi } from "vitest";
import { Catalogue } from "./catalogue";
import { problemListQuery, tagsQuery } from "./queries";
import { viewerQuery, type Viewer } from "./use-viewer";

// The catalogue reads its filters from the URL; this page has none.
vi.mock("next/navigation", () => ({
  usePathname: () => "/problems",
  useSearchParams: () => new URLSearchParams(),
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

const alice: Viewer = {
  id: "alice",
  email: "alice@example.com",
  name: "Alice",
  username: "alice",
  plan: "free",
};

/** Renders with the cache already holding what the server page would have prefetched. */
function renderWith(viewer: Viewer | null) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(problemListQuery({ page: 1 }).queryKey, list);
  client.setQueryData(tagsQuery().queryKey, [
    { slug: "activation-functions", name: "Activation functions", problemCount: 1 },
    { slug: "probability", name: "Probability", problemCount: 1 },
  ]);
  client.setQueryData(viewerQuery().queryKey, viewer);
  render(
    <QueryClientProvider client={client}>
      <Catalogue />
    </QueryClientProvider>,
  );
}

describe("Catalogue", () => {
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
});
