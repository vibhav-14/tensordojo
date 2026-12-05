import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { StarredProblemDto } from "@tensordojo/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { tagsQuery } from "@/components/problems/queries";
import { ToastProvider } from "@/components/ui/toast";
import { STARRED_LIST_LIMIT, starListKey } from "./queries";
import { StarredList } from "./starred-list";

// These tests take about a second alone but can exceed vitest's 5 s default when several
// suites run at once on a loaded machine, so each test gets more room.
vi.setConfig({ testTimeout: 30_000 });

const starred = (slug: string, title: string): StarredProblemDto => ({
  slug,
  title,
  difficulty: "easy",
  tags: [],
  isPremium: false,
  solved: false,
  starredAt: "2026-11-29T10:00:00.000Z",
});
const SIGMOID = starred("sigmoid", "Sigmoid Activation");
const SOFTMAX = starred("stable-softmax", "Numerically Stable Softmax");

let stored: StarredProblemDto[] = [];

beforeEach(() => {
  // The star API as the real one answers: DELETE removes, GET lists what is left.
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = new URL(String(input)).pathname;
      const match = /^\/api\/problems\/([^/]+)\/star$/.exec(path);
      if (match && init?.method === "DELETE") {
        stored = stored.filter((s) => s.slug !== match[1]);
        return Response.json({ status: "success", data: { starred: false } });
      }
      return Response.json({ status: "success", data: stored });
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderList(items: StarredProblemDto[]) {
  stored = items;
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } },
  });
  client.setQueryData(starListKey("alice"), items);
  client.setQueryData(tagsQuery().queryKey, []);
  render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <StarredList viewerId="alice" />
      </ToastProvider>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

const star = (title: string) => screen.getByRole("button", { name: `Star ${title}` });

describe("StarredList", () => {
  // Catches: unstarring removing the row and its focused button, dropping a keyboard user's
  // focus back to the top of the page.
  it("moves focus to the next star when a row is unstarred", async () => {
    const user = renderList([SOFTMAX, SIGMOID]);
    await user.click(star(SOFTMAX.title));
    await waitFor(() => expect(screen.queryByText(SOFTMAX.title)).not.toBeInTheDocument());
    expect(star(SIGMOID.title)).toHaveFocus();
  });

  it("moves focus to the way back to the catalogue when the last row goes", async () => {
    const user = renderList([SIGMOID]);
    await user.click(star(SIGMOID.title));
    expect(await screen.findByText("No starred problems yet")).toBeVisible();
    expect(screen.getByRole("link", { name: "Browse problems" })).toHaveFocus();
  });

  // Catches: a user with more stars than the API returns believing the oldest are gone.
  it("says when only the most recent stars are shown", () => {
    const many = Array.from({ length: STARRED_LIST_LIMIT }, (_, i) =>
      starred(`p-${i}`, `Problem ${i}`),
    );
    renderList(many);
    expect(
      screen.getByText(`Showing your ${STARRED_LIST_LIMIT} most recent stars.`, { exact: false }),
    ).toBeVisible();
  });

  it("does not say so below the limit", () => {
    renderList([SIGMOID]);
    expect(screen.queryByText(/most recent stars/)).not.toBeInTheDocument();
  });
});
