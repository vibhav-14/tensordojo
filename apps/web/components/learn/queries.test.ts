import { createElement, type ReactNode } from "react";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { plainSummary, prefetchViewerId, sameViewerPlaceholder } from "./queries";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("sameViewerPlaceholder", () => {
  function renderLesson(initial: { lesson: string; viewerId: string | null }) {
    const client = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children);
    return renderHook(
      ({ lesson, viewerId }: { lesson: string; viewerId: string | null }) =>
        useQuery({
          queryKey: ["learn", "lesson", "course", lesson, viewerId],
          // Only the first copy answers; every later one stays loading.
          queryFn: () =>
            lesson === "first" && viewerId === "u1"
              ? Promise.resolve(`${lesson} for ${viewerId}`)
              : new Promise(() => {}),
          placeholderData: sameViewerPlaceholder(viewerId),
        }),
      { initialProps: initial, wrapper },
    );
  }

  // Catches: the last viewer's progress staying on screen, under the new viewer's controls,
  // after a sign-in or sign-out.
  it("shows nothing from another viewer while the new viewer's copy loads", async () => {
    const { result, rerender } = renderLesson({ lesson: "first", viewerId: "u1" });
    await waitFor(() => expect(result.current.data).toBe("first for u1"));

    rerender({ lesson: "first", viewerId: null });
    expect(result.current.data).toBeUndefined();
  });

  // Catches: moving to the next lesson flashing a skeleton instead of keeping the page.
  it("keeps the same viewer's last copy while the next lesson loads", async () => {
    const { result, rerender } = renderLesson({ lesson: "first", viewerId: "u1" });
    await waitFor(() => expect(result.current.data).toBe("first for u1"));

    rerender({ lesson: "second", viewerId: "u1" });
    expect(result.current.data).toBe("first for u1");
    expect(result.current.isPlaceholderData).toBe(true);
  });
});

describe("prefetchViewerId", () => {
  // Catches: a failed session lookup read as "visitor", so a page caches the signed-in copy it
  // fetched with the cookie under the visitor's key.
  it.each([
    ["a signed-in viewer", () => Response.json({ status: "success", data: { id: "u1" } }), "u1"],
    ["a visitor", () => Response.json({ status: "success", data: null }), null],
    [
      "a failed lookup",
      () => Response.json({ status: "error", code: "INTERNAL", message: "down" }, { status: 500 }),
      undefined,
    ],
  ])("answers %s", async (_, reply, expected) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => reply()),
    );
    expect(await prefetchViewerId(new QueryClient(), "session=abc")).toBe(expected);
  });
});

describe("plainSummary", () => {
  // Catches: link and image targets ("(https://...)", "(/learn/...)") leaking into the meta
  // description search results show.
  it.each([
    ["See [the notation library](/notation) first.", "See the notation library first."],
    ["A plot: ![sigmoid](https://example.com/s.png) and **more**.", "A plot: sigmoid and more."],
    ["Uses $x$ and $y$.\n\nSecond paragraph.", "Uses x and y."],
  ])("reads %j as plain text", (markdown, expected) => {
    expect(plainSummary(markdown)).toBe(expected);
  });
});
