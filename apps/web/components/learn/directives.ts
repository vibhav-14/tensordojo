import { parse } from "yaml";

// The two TensorDojo directives a lesson may use, written as fenced code blocks (see
// content/README.md, "Lessons"). The validator has checked them before they are seeded; these
// parsers stay defensive anyway, so a block the page cannot read renders a note, never a crash.

export type CheckQuestion =
  | {
      kind: "choice";
      question: string;
      choices: string[];
      answer: number;
      explanation: string;
    }
  | {
      kind: "free";
      question: string;
      answer: string;
      /** Other answers that also count as right. */
      accept: string[];
      explanation: string;
    };

const isText = (value: unknown): value is string =>
  typeof value === "string" && value.trim() !== "";

function parseYaml(source: string): Record<string, unknown> | null {
  try {
    const value: unknown = parse(source);
    return typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** The lab key of a ```lab block, or null when the block does not name one. */
export function parseLabBlock(source: string): string | null {
  const key = parseYaml(source)?.key;
  return isText(key) ? key.trim() : null;
}

/** A ```check block as a question, or null when it is not a well-formed one. */
export function parseCheckBlock(source: string): CheckQuestion | null {
  const block = parseYaml(source);
  if (!block || !isText(block.question) || !isText(block.explanation)) return null;
  const { question, explanation, choices, answer } = block;
  if (choices !== undefined) {
    if (!Array.isArray(choices) || choices.length < 2 || !choices.every(isText)) return null;
    if (typeof answer !== "number" || !Number.isInteger(answer)) return null;
    if (answer < 0 || answer >= choices.length) return null;
    return { kind: "choice", question, choices, answer, explanation };
  }
  if (!isText(answer)) return null;
  // `accept` is optional; anything but a list of strings is ignored rather than fatal.
  const accept = Array.isArray(block.accept) ? block.accept.filter(isText) : [];
  return { kind: "free", question, answer, accept, explanation };
}

/** Trimmed, inner whitespace collapsed and case-folded, so "  A  b" matches "a B". */
export function normalizeAnswer(value: string): string {
  return value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

/** Whether a free-response attempt matches the answer or one of the accepted alternatives. */
export function isAccepted(attempt: string, question: Extract<CheckQuestion, { kind: "free" }>) {
  const given = normalizeAnswer(attempt);
  return (
    given !== "" && [question.answer, ...question.accept].some((a) => normalizeAnswer(a) === given)
  );
}

export interface TocEntry {
  level: 2 | 3;
  /** The heading's Markdown source, for rendering its maths in the table of contents. */
  text: string;
  id: string;
  /** 1-based line where the heading starts, matched against the rendered heading's node. */
  line: number;
}

// The page title is the lesson's only h1, so a body h1 (written `#` or underlined with `=`)
// renders and is listed as an h2. h4 and below stay out of the table of contents.
const ATX_HEADING = /^ {0,3}(#{1,3})[ \t]+(.+?)[ \t#]*$/;
const SETEXT_UNDERLINE = /^ {0,3}(=+|-+)[ \t]*$/;
const FENCE = /^ {0,3}(`{3,}|~{3,})/;
// Blocks other than a paragraph. An underline after one, or after its lazy continuation
// lines, is a thematic break, not a heading.
const BLOCK_START = /^ {0,3}(?:>|[-+*][ \t]|\d{1,9}[.)][ \t]|#{4,6}(?:[ \t]|$)|\$\$)/;
const INDENTED_CODE = /^ {4,}/;
/** Heading ids share the page with the reader's own ids (lesson-title, lesson-notation, ...). */
const ID_PREFIX = "section-";

function slugify(text: string): string {
  const slug = text
    .replace(/\$[^$]*\$/g, " ")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug === "" ? "section" : `${ID_PREFIX}${slug}`;
}

/** The body's h1 to h3 headings (ATX or setext), outside code blocks, with unique anchor ids. */
export function tableOfContents(markdown: string): TocEntry[] {
  const entries: TocEntry[] = [];
  const used = new Map<string, number>();
  const add = (level: number, text: string, line: number) => {
    const base = slugify(text);
    const seen = used.get(base) ?? 0;
    used.set(base, seen + 1);
    entries.push({
      level: level === 3 ? 3 : 2,
      text,
      id: seen === 0 ? base : `${base}-${seen + 1}`,
      line,
    });
  };

  let fence: string | null = null;
  let block: "none" | "paragraph" | "other" = "none";
  let paragraph = { start: 0, lines: [] as string[] };
  markdown.split("\n").forEach((source, index) => {
    const marker = FENCE.exec(source)?.[1];
    if (fence !== null) {
      if (marker && marker[0] === fence[0] && marker.length >= fence.length) fence = null;
      return;
    }
    if (marker) {
      fence = marker;
      block = "none";
      return;
    }
    if (source.trim() === "") {
      block = "none";
      return;
    }
    const atx = ATX_HEADING.exec(source);
    if (atx) {
      add(atx[1]!.length, atx[2]!, index + 1);
      block = "none";
      return;
    }
    const underline = SETEXT_UNDERLINE.exec(source);
    if (underline) {
      if (block === "paragraph") {
        add(underline[1]![0] === "=" ? 1 : 2, paragraph.lines.join(" "), paragraph.start);
      }
      block = "none";
      return;
    }
    if (BLOCK_START.test(source) || (block === "none" && INDENTED_CODE.test(source))) {
      block = "other";
    } else if (block === "paragraph") {
      paragraph.lines.push(source.trim());
    } else if (block === "none") {
      block = "paragraph";
      paragraph = { start: index + 1, lines: [source.trim()] };
    }
  });
  return entries;
}
