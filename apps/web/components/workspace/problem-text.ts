import type { ProblemDetailDto } from "@tensordojo/shared";

/** Letters and digits only, so layout, Markdown and JSON punctuation make no difference. */
const squash = (text: string) => text.replace(/[^\p{L}\p{N}]+/gu, "");

/**
 * Whether `text` could have been copied from the problem's own page: its statement, starter
 * code, examples or public test cases. Rendered formulas may not be recognised.
 */
export function isProblemText(problem: ProblemDetailDto, text: string): boolean {
  const needle = squash(text);
  if (needle === "") return false;
  return squash(JSON.stringify(problem).replace(/\\[nrt"\\]/g, " ")).includes(needle);
}
