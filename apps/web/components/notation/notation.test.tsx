import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CopyLatex } from "./copy-latex";
import { categoriesOf, humanize, notationSearch, parseNotationFilters } from "./queries";

const parse = (search: string) => parseNotationFilters(new URLSearchParams(search));

afterEach(() => {
  vi.restoreAllMocks();
});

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
