// The parts of the content format every loader shares: how issues are reported, the sync
// format version hashed into every content_hash, and the YAML subset checks that keep the
// API's full YAML parser in step with validate.py's subset parser.
import {
  type Document,
  isAlias,
  isCollection,
  isMap,
  isScalar,
  isSeq,
  LineCounter,
  type Node,
  visit,
} from "yaml";

/**
 * Hashed into every content_hash. Bump it whenever the mapping from content files to
 * database rows changes, so the next sync rewrites every row instead of skipping the ones
 * whose files did not change.
 */
export const SYNC_FORMAT_VERSION = 2;

export interface ContentIssue {
  /**
   * The item the issue is about: a problem folder, or a path under the content directory
   * such as `study-plans/<file>` or `courses/<course>/<module>/<lesson>.md`.
   */
  problem: string;
  message: string;
}

/** Thrown when any content item is malformed; lists every issue by item and field. */
export class ContentError extends Error {
  override name = "ContentError";
  constructor(readonly issues: ContentIssue[]) {
    super(`Invalid content:\n${issues.map((i) => `  ${i.problem}: ${i.message}`).join("\n")}`);
  }
}

const BLOCK_SCALAR = "block scalars (| and >) are not supported; use a double-quoted string";
const BAD_DOUBLE_QUOTED =
  'invalid double-quoted string (only JSON escapes such as \\n, \\" and \\uXXXX are supported)';
const ANCHOR =
  "anchors, aliases and tags (&, * and !) are not supported; quote the value";
const NESTED_FLOW = "nested flow collections are not supported";
const FLOW_MAPPING = "flow mappings are not supported, use block style";
const MULTI_LINE_STRING = "a string must stay on one line; use a double-quoted string";

/** True when `raw`, a double-quoted scalar as written, is also a valid JSON string. */
function isJsonString(raw: string): boolean {
  try {
    return typeof JSON.parse(raw) === "string";
  } catch {
    return false;
  }
}

/** Why validate.py's YAML subset rejects `node`, in its words, or null when it does not. */
function subsetProblem(node: Node, parent: unknown, source: string): string | null {
  if (isAlias(node) || node.tag !== undefined || node.anchor !== undefined) return ANCHOR;
  if (isCollection(node)) {
    if (isSeq(parent) && parent.flow) return NESTED_FLOW;
    return isMap(node) && node.flow && node.items.length > 0 ? FLOW_MAPPING : null;
  }
  if (!isScalar(node) || !node.range) return null;
  if (node.type === "BLOCK_LITERAL" || node.type === "BLOCK_FOLDED") return BLOCK_SCALAR;
  const raw = source.slice(node.range[0], node.range[1]);
  if (node.type === "QUOTE_DOUBLE") return isJsonString(raw) ? null : BAD_DOUBLE_QUOTED;
  return raw.includes("\n") ? MULTI_LINE_STRING : null;
}

/**
 * YAML that validate.py's subset rejects but this full parser would accept: block scalars,
 * strings over several lines, double-quoted strings that are not valid JSON strings, anchors,
 * aliases, tags, and flow mappings or nested flow lists.
 */
export function subsetErrors(
  file: string,
  source: string,
  doc: Document,
  lines: LineCounter,
): string[] {
  const errors: string[] = [];
  visit(doc, {
    Node(_key, node, path) {
      const problem = subsetProblem(node, path.at(-1), source);
      if (problem === null) return;
      errors.push(`${file}: line ${lines.linePos(node.range?.[0] ?? 0).line}: ${problem}`);
      return visit.SKIP;
    },
  });
  return errors;
}
