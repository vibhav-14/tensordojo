import { render, screen, within } from "@testing-library/react";
import type { ReadingDto } from "@tensordojo/shared";
import { describe, expect, it } from "vitest";
import { GoDeeper } from "./go-deeper";

const reading = (over: Partial<ReadingDto>): ReadingDto => ({
  kind: "paper",
  title: "A Paper",
  authors: ["Ada Lovelace"],
  year: 2019,
  where: "Section 3",
  url: "https://example.org/paper",
  level: "core",
  why: "Says why.",
  ...over,
});

describe("Go deeper", () => {
  // Catches: an empty "Go deeper" heading on every lesson without readings.
  it("renders nothing when the lesson lists no readings", () => {
    const { container } = render(<GoDeeper readings={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  // Catches: levels shown in file order instead of easiest first, a level with no readings
  // shown empty, or a reading filed under the wrong level.
  it("groups readings by level, easiest first, keeping the lesson's order within a level", () => {
    render(
      <GoDeeper
        readings={[
          reading({ title: "New", level: "frontier", url: "https://example.org/n" }),
          reading({ title: "Hard", level: "advanced", url: "https://example.org/h" }),
          reading({ title: "Easy one", level: "intro", url: "https://example.org/e1" }),
          reading({ title: "Easy two", level: "intro", url: "https://example.org/e2" }),
        ]}
      />,
    );
    const section = screen.getByRole("region", { name: "Go deeper" });
    const levels = within(section).getAllByRole("region");
    expect(levels.map((l) => l.getAttribute("aria-labelledby"))).toEqual([
      "go-deeper-intro",
      "go-deeper-advanced",
      "go-deeper-frontier",
    ]);
    expect(
      within(levels[0]!)
        .getAllByRole("heading", { level: 4 })
        .map((h) => h.textContent),
    ).toEqual(["PaperEasy one, opens in a new tab", "PaperEasy two, opens in a new tab"]);
    expect(within(levels[1]!).getByRole("heading", { level: 4 })).toHaveTextContent("Hard");
  });

  // Catches: a link that hands the lesson page to the opened site (window.opener) or leaks it
  // as the referrer, a reader not told the link opens a new tab, or the byline and why lost.
  it("shows each reading's kind, title, byline and why, linking out safely", () => {
    render(
      <GoDeeper
        readings={[
          reading({
            kind: "book",
            title: "A Book",
            authors: ["A. One", "B. Two", "C. Three"],
            year: 2020,
            where: "Chapter 2",
            url: "https://example.org/book",
            why: "A gentle start.",
          }),
        ]}
      />,
    );
    expect(screen.getByRole("link", { name: "Library" })).toHaveAttribute("href", "/library");
    const link = screen.getByRole("link", { name: "A Book, opens in a new tab" });
    expect(link).toHaveAttribute("href", "https://example.org/book");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByText("Book")).toBeInTheDocument();
    expect(screen.getByText("A. One, B. Two and C. Three, 2020. Chapter 2")).toBeInTheDocument();
    expect(screen.getByText("A gentle start.")).toBeInTheDocument();
  });

  // Catches: a book without a URL rendered as a link to nowhere.
  it("shows a book without a URL as plain text", () => {
    render(<GoDeeper readings={[reading({ kind: "book", title: "Offline Book", url: null })]} />);
    expect(screen.queryByRole("link", { name: /Offline Book/ })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 4 })).toHaveTextContent("Offline Book");
  });
});
