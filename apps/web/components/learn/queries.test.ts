import { describe, expect, it } from "vitest";
import { plainSummary } from "./queries";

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
