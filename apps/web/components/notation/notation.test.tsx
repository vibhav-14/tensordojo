import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { NotationEntryDto } from "@tensordojo/shared";
import katex from "katex";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CopyLatex } from "./copy-latex";
import { NotationCard } from "./notation-card";
import { NotationLibrary } from "./notation-library";
import { Tex } from "./tex";
import {
  categoriesOf,
  humanize,
  notationQuery,
  notationSearch,
  parseNotationFilters,
  type NotationFilters,
} from "./queries";

// The library reads its filters from the URL; tests set the query string here.
const nav = vi.hoisted(() => ({ search: "" }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/notation",
  useSearchParams: () => new URLSearchParams(nav.search),
}));

const parse = (search: string) => parseNotationFilters(new URLSearchParams(search));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  nav.search = "";
  window.history.replaceState(null, "", "/");
});

const entry = (slug: string, category: string): NotationEntryDto => ({
  slug,
  category,
  symbolLatex: "\\cup",
  reading: "union",
  meaning: "Everything in either set.",
  exampleLatex: null,
  lessons: [],
});

/** The library with these filters' answers already cached, as the server page leaves them. */
function renderLibrary(cached: [NotationFilters, NotationEntryDto[]][]) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  for (const [filters, data] of cached) client.setQueryData(notationQuery(filters).queryKey, data);
  render(
    <QueryClientProvider client={client}>
      <NotationLibrary />
    </QueryClientProvider>,
  );
  return client;
}

describe("notation filters in the URL", () => {
  // Catches: a hand-edited URL that the API would reject (400) breaking the page instead of
  // being cleaned up, and a LaTeX search losing its backslash on the way through.
  it.each([
    ["q=%5Csum", { q: "\\sum", category: undefined }],
    ["q=%20%20subset%20&category=sets", { q: "subset", category: "sets" }],
    ["q=&category=", { q: undefined, category: undefined }],
    ["category=Sets!", { q: undefined, category: undefined }],
    ["q=a%00b", { q: "ab", category: undefined }],
    [`q=${"x".repeat(150)}`, { q: "x".repeat(100), category: undefined }],
  ])("parses ?%s", (search, expected) => {
    expect(parse(search)).toEqual(expected);
  });

  // Catches: the page URL and the API request drifting apart, or an empty filter left in.
  it("writes the canonical search back", () => {
    expect(notationSearch({ q: "\\sum", category: "sums" })).toBe("q=%5Csum&category=sums");
    expect(notationSearch({})).toBe("");
  });

  it("names categories for people and keeps their order", () => {
    expect(humanize("linear-algebra")).toBe("Linear algebra");
    const entry = (category: string) =>
      ({ category }) as Parameters<typeof categoriesOf>[0][number];
    expect(categoriesOf([entry("sets"), entry("sets"), entry("sums")])).toEqual(["sets", "sums"]);
  });
});

describe("CopyLatex", () => {
  function stubClipboard(writeText: (text: string) => Promise<void>) {
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  }

  // Catches: the wrong text copied, or a silent copy a screen-reader user never hears about.
  it("copies the source and announces it", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    stubClipboard(writeText);
    render(<CopyLatex latex="\sum_{i=1}^{n} a_i" label="Summation" />);
    expect(screen.getByText("\\sum_{i=1}^{n} a_i")).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy LaTeX for Summation" }));
    });
    expect(writeText).toHaveBeenCalledWith("\\sum_{i=1}^{n} a_i");
    expect(screen.getByRole("status")).toHaveTextContent("Copied");
    // The name keeps the visible "Copied" first, for voice control.
    expect(screen.getByRole("button", { name: "Copied LaTeX for Summation" })).toBeVisible();
  });

  // Catches: a blocked clipboard throwing out of the click handler or claiming success.
  it("says so when the clipboard is blocked", async () => {
    stubClipboard(() => Promise.reject(new Error("denied")));
    render(<CopyLatex latex="\in" label="Element of" />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy LaTeX for Element of" }));
    });
    expect(screen.getByRole("status")).toHaveTextContent("Could not copy");
  });
});

describe("NotationLibrary", () => {
  // Catches: a hand-typed "#%" link throwing out of decodeURIComponent and crashing the page.
  it("survives a malformed hash", () => {
    window.history.replaceState(null, "", "/notation#%");
    renderLibrary([[{}, [entry("union", "sets")]]]);
    expect(screen.getByRole("article", { name: "Union" })).toBeInTheDocument();
  });

  // Catches: a /notation#slug link losing its focus when the server prefetch failed and the
  // list only arrives after the page has mounted.
  it("focuses the linked card once a late list arrives", async () => {
    vi.stubGlobal("fetch", () => new Promise<Response>(() => {}));
    window.history.replaceState(null, "", "/notation#union");
    const client = renderLibrary([]);
    expect(screen.getByText("Loading notation…")).toBeInTheDocument();
    act(() => client.setQueryData(notationQuery({}).queryKey, [entry("union", "sets")]));
    await waitFor(() => expect(screen.getByRole("article", { name: "Union" })).toHaveFocus());
  });

  // Catches: "Clear search" also throwing away the category the reader picked.
  it("keeps the category when the search is cleared", () => {
    nav.search = "q=nothing&category=sums";
    renderLibrary([
      [{ q: "nothing", category: "sums" }, []],
      [{}, [entry("union", "sets"), entry("summation", "sums")]],
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(window.location.search).toBe("?category=sums");
  });
});

describe("NotationCard", () => {
  // Catches: every card re-running KaTeX on each keystroke in the search box above it.
  it("does not render its maths again for the same entry", () => {
    const renderToString = vi.spyOn(katex, "renderToString");
    const union = entry("union", "sets");
    const { rerender } = render(<NotationCard entry={union} highlighted={false} />);
    const calls = renderToString.mock.calls.length;
    expect(calls).toBeGreaterThan(0);
    rerender(<NotationCard entry={union} highlighted={false} />);
    expect(renderToString).toHaveBeenCalledTimes(calls);
  });
});

describe("Tex", () => {
  // Catches: KaTeX's fixed dark red on a source it cannot parse, unreadable on the dark theme.
  it("colours a parse error with the theme's danger token", () => {
    const { container } = render(<Tex latex={"\\frac{"} />);
    const error = container.querySelector<HTMLElement>(".katex-error");
    expect(error?.style.color).toBe("var(--color-danger)");
  });
});
