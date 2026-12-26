import type { ProblemDetailDto } from "@tensordojo/shared";
import { describe, expect, it } from "vitest";
import { isProblemText } from "./problem-text";

const PROBLEM = {
  slug: "two-sum",
  statementMd: "Return **the sum** of $a$ and `b`.\n\n    total = a + b",
  publicTestCases: [{ id: "test-1", name: "small", stdin: "3 4\n10 20\n" }],
} as unknown as ProblemDetailDto;

describe("isProblemText", () => {
  // Catches: an honest copy of the statement or a sample input not being recognised because of
  // Markdown, layout or JSON escapes, or unrelated code being excused.
  it.each([
    { text: "Return the sum of a and b.", expected: true },
    { text: "total = a + b", expected: true },
    { text: "3 4\r\n10 20", expected: true },
    { text: "def solve(): return 42", expected: false },
    { text: "  \n", expected: false },
  ])("answers $expected for $text", ({ text, expected }) => {
    expect(isProblemText(PROBLEM, text)).toBe(expected);
  });
});
