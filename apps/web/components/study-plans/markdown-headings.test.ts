import { describe, expect, it } from "vitest";
import { demoteHeadings } from "./markdown-headings";

describe("demoteHeadings", () => {
  // Catches: headings left at their authored level, levels past h6, or code and non-heading
  // text rewritten.
  it.each([
    ["# A", "### A"],
    ["## B", "#### B"],
    ["##### E", "###### E"],
    ["###### F", "###### F"],
    ["   # Indented", "### Indented"],
    ["#not-a-heading", "#not-a-heading"],
    ["Text with # inside", "Text with # inside"],
    ["```\n# comment in code\n```", "```\n# comment in code\n```"],
    ["~~~python\n# comment\n~~~\n# After", "~~~python\n# comment\n~~~\n### After"],
  ])("demotes %j to %j", (input, expected) => {
    expect(demoteHeadings(input)).toBe(expected);
  });

  // Catches: underlined (setext) headings slipping through at h1 and h2.
  it("turns underlined headings into demoted ATX headings", () => {
    expect(demoteHeadings("Title\n=====\n\nSub\n---")).toBe("### Title\n\n#### Sub");
  });

  // Catches: a thematic break after a blank line, a heading or a list item mistaken for a
  // heading underline.
  it.each(["Para.\n\n---\n\nMore.", "###### A\n---", "- item\n---", "> quote\n---"])(
    "leaves the thematic break in %j alone",
    (input) => {
      expect(demoteHeadings(input)).toBe(input);
    },
  );
});
