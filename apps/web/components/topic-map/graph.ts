// Pure helpers behind the topic map: neighbour lookups, the selected lesson's ancestry, and
// the course labels the legend and nodes show.
import type { TopicMapDto } from "@tensordojo/shared";

export interface Neighbours {
  /** Prerequisite ids of each node, in the API's order. */
  preds: ReadonlyMap<string, string[]>;
  /** Ids of the lessons that need each node. */
  succs: ReadonlyMap<string, string[]>;
}

export function neighbours({ nodes, edges }: TopicMapDto): Neighbours {
  const preds = new Map(nodes.map((n) => [n.id, [] as string[]]));
  const succs = new Map(nodes.map((n) => [n.id, [] as string[]]));
  for (const { from, to } of edges) {
    if (!preds.has(to) || !succs.has(from)) continue;
    preds.get(to)!.push(from);
    succs.get(from)!.push(to);
  }
  return { preds, succs };
}

/** Every node reachable from `start` along `next`, not counting `start` itself. */
export function reachable(start: string, next: ReadonlyMap<string, string[]>): Set<string> {
  const seen = new Set<string>();
  const stack = [...(next.get(start) ?? [])];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (seen.has(id) || id === start) continue;
    seen.add(id);
    stack.push(...(next.get(id) ?? []));
  }
  return seen;
}

// Small words stay lower case in a course name; other short words are acronyms (AI, ML).
const MINOR_WORDS = new Set([
  "a",
  "an",
  "and",
  "as",
  "at",
  "by",
  "for",
  "in",
  "of",
  "on",
  "or",
  "the",
  "to",
]);
const ACRONYM_MAX_LENGTH = 2;
const MAX_INITIALS = 3;

/**
 * A readable course name from its slug ("production-ai-systems" -> "Production AI systems").
 * The topic map API names courses by slug only.
 */
export function courseName(slug: string): string {
  return slug
    .split("-")
    .map((word, i) => {
      if (MINOR_WORDS.has(word) && i > 0) return word;
      if (word.length <= ACRONYM_MAX_LENGTH && !MINOR_WORDS.has(word)) return word.toUpperCase();
      return i === 0 ? word[0]!.toUpperCase() + word.slice(1) : word;
    })
    .join(" ");
}

/**
 * Up to three initials for a course, skipping small words ("mathematics-for-machine-learning"
 * -> "MML"). Nodes show them so courses can be told apart without colour.
 */
export function courseInitials(slug: string): string {
  const words = slug.split("-").filter((w) => !MINOR_WORDS.has(w));
  return words
    .slice(0, MAX_INITIALS)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

/** How node labels wrap: characters per line and lines per node. */
export const LABEL_CHARS = 19;
export const LABEL_LINES = 2;

/**
 * Splits a title into at most `maxLines` lines of about `maxChars` characters, breaking at
 * spaces, with an ellipsis when it does not fit. The full title stays in the node's label.
 */
export function wrapLabel(title: string, maxChars: number, maxLines: number): string[] {
  const lines: string[] = [];
  let current = "";
  for (const word of title.split(/\s+/).filter(Boolean)) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  // Leaves room for the ellipsis, cutting at a space when the line has one.
  const clip = (line: string) => {
    let cut = line.slice(0, maxChars - 1);
    const space = cut.lastIndexOf(" ");
    if (line.length > cut.length && line[cut.length] !== " " && space > 0)
      cut = cut.slice(0, space);
    return `${cut.trimEnd()}…`;
  };
  return lines
    .slice(0, maxLines)
    .map((line, i) =>
      line.length > maxChars || (i === maxLines - 1 && lines.length > maxLines) ? clip(line) : line,
    );
}
