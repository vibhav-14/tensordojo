// Plan and section descriptions are author Markdown shown under the page's own headings (a
// card's h2 title, the plan's h1 and the section h2s). Their headings are pushed down two
// levels, so "#" renders as an h3 and the page outline stays intact.

const DEMOTE_BY = 2;
const MAX_LEVEL = 6;
const ATX_HEADING = /^ {0,3}(#{1,6})[ \t]+(.*)$/;
const FENCE = /^ {0,3}(`{3,}|~{3,})/;
// A setext underline: "=" lines make an h1 and "-" lines an h2 when they follow paragraph text.
const SETEXT_UNDERLINE = /^ {0,3}(=+|-+)[ \t]*$/;
// Lines that cannot be the text of a setext heading (a "---" after them is a thematic break).
const NOT_PARAGRAPH = /^\s*$|^ {0,3}([-*+]|\d+[.)])[ \t]|^ {0,3}>/;

const heading = (level: number, text: string) =>
  `${"#".repeat(Math.min(level + DEMOTE_BY, MAX_LEVEL))} ${text.trim()}`;

/** `markdown` with every heading two levels lower (capped at h6); code blocks are untouched. */
export function demoteHeadings(markdown: string): string {
  const out: string[] = [];
  let fence: string | null = null;
  // Whether the last line pushed is plain paragraph text, the only thing a setext underline
  // turns into a heading.
  let afterParagraph = false;
  for (const line of markdown.split("\n")) {
    const fenceMarker = FENCE.exec(line)?.[1];
    if (fence !== null) {
      // Inside a code block until a closing fence of the same character, at least as long.
      if (fenceMarker && fenceMarker[0] === fence[0] && fenceMarker.length >= fence.length) {
        fence = null;
      }
      out.push(line);
      continue;
    }
    if (fenceMarker) {
      fence = fenceMarker;
      afterParagraph = false;
      out.push(line);
      continue;
    }
    const atx = ATX_HEADING.exec(line);
    if (atx) {
      afterParagraph = false;
      out.push(heading(atx[1]!.length, atx[2]!));
      continue;
    }
    const underline = SETEXT_UNDERLINE.exec(line)?.[1];
    if (underline && afterParagraph) {
      out[out.length - 1] = heading(underline.startsWith("=") ? 1 : 2, out.at(-1)!);
      afterParagraph = false;
      continue;
    }
    afterParagraph = !NOT_PARAGRAPH.test(line);
    out.push(line);
  }
  return out.join("\n");
}
