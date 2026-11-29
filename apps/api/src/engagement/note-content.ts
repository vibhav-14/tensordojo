// Validation for a note: a Tiptap/ProseMirror JSON document restricted to exactly what the web
// editor (apps/web/components/engagement/notes-editor.tsx) can produce. Anything else is
// rejected rather than cleaned, so stored content can never carry a script URL, an unknown node
// a future renderer might trust, or attributes the editor would not set.

export const MAX_NOTE_BYTES = 64 * 1024;
/** Node levels, the doc itself being level 1. */
export const MAX_NOTE_DEPTH = 32;

const MAX_TEXT_ATTR_LENGTH = 2048;
const MAX_LANGUAGE_LENGTH = 32;
const MAX_LIST_START = 1_000_000;
const LANGUAGE_NAME = new RegExp(`^[A-Za-z0-9+#._-]{1,${MAX_LANGUAGE_LENGTH}}$`);

type AttrCheck = (value: unknown) => boolean;

const isNull: AttrCheck = (v) => v === null;
const nullOr =
  (check: AttrCheck): AttrCheck =>
  (v) =>
    v === null || check(v);
const shortString =
  (max: number): AttrCheck =>
  (v) =>
    typeof v === "string" && v.length <= max;

/** An absolute http(s) URL; the only kind of link the editor accepts. */
export function isHttpUrl(value: unknown): boolean {
  if (typeof value !== "string" || value.length > MAX_TEXT_ATTR_LENGTH) return false;
  if (!URL.canParse(value)) return false;
  const { protocol } = new URL(value);
  return protocol === "http:" || protocol === "https:";
}

// Allowed attributes per node and mark type, as the editor's schema defines them. A type
// missing from a map is not allowed at all; an empty object means "no attributes".
const NODE_ATTRS: Record<string, Record<string, AttrCheck>> = {
  doc: {},
  paragraph: {},
  text: {},
  heading: { level: (v) => v === 2 || v === 3 },
  bulletList: {},
  orderedList: {
    start: (v) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= MAX_LIST_START,
    type: nullOr((v) => typeof v === "string" && ["1", "a", "A", "i", "I"].includes(v)),
  },
  listItem: {},
  codeBlock: {
    language: nullOr((v) => typeof v === "string" && LANGUAGE_NAME.test(v)),
  },
  blockquote: {},
  hardBreak: {},
};

const MARK_ATTRS: Record<string, Record<string, AttrCheck>> = {
  bold: {},
  italic: {},
  code: {},
  link: {
    href: isHttpUrl,
    target: nullOr((v) => v === "_blank"),
    rel: nullOr((v) => typeof v === "string" && /^[a-z ]{0,64}$/.test(v)),
    class: isNull,
    title: nullOr(shortString(MAX_TEXT_ATTR_LENGTH)),
  },
};

const NODE_KEYS = new Set(["type", "attrs", "content", "marks", "text"]);
const MARK_KEYS = new Set(["type", "attrs"]);

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Null when `attrs` fits `allowed`, else why not. A required attribute must be present. */
function attrsError(
  where: string,
  attrs: unknown,
  allowed: Record<string, AttrCheck>,
): string | null {
  if (attrs === undefined) return null;
  if (!isRecord(attrs)) return `${where}: attrs must be an object`;
  for (const [key, value] of Object.entries(attrs)) {
    const check = Object.hasOwn(allowed, key) ? allowed[key] : undefined;
    if (!check) return `${where}: attribute "${key}" is not allowed`;
    if (!check(value)) return `${where}: attribute "${key}" has a value that is not allowed`;
  }
  return null;
}

function marksError(where: string, marks: unknown): string | null {
  if (!Array.isArray(marks)) return `${where}: marks must be an array`;
  for (const [i, mark] of marks.entries()) {
    const at = `${where}.marks.${i}`;
    if (!isRecord(mark) || typeof mark.type !== "string") return `${at}: must be a mark`;
    const allowed = Object.hasOwn(MARK_ATTRS, mark.type) ? MARK_ATTRS[mark.type] : undefined;
    if (!allowed) return `${at}: mark type "${mark.type}" is not allowed`;
    if (Object.keys(mark).some((k) => !MARK_KEYS.has(k))) return `${at}: unexpected field`;
    // A link without an href would render as a link to nowhere; the editor never makes one.
    if (mark.type === "link" && !(isRecord(mark.attrs) && "href" in mark.attrs)) {
      return `${at}: a link needs an href`;
    }
    const error = attrsError(at, mark.attrs, allowed);
    if (error) return error;
  }
  return null;
}

/** Null when `node` (at `depth`) is an allowed node by itself; its children are not checked. */
function nodeError(where: string, node: unknown, depth: number): string | null {
  if (depth > MAX_NOTE_DEPTH) return `content nests deeper than ${MAX_NOTE_DEPTH} levels`;
  if (!isRecord(node) || typeof node.type !== "string") return `${where}: must be a node`;
  const allowed = Object.hasOwn(NODE_ATTRS, node.type) ? NODE_ATTRS[node.type] : undefined;
  if (!allowed) return `${where}: node type "${node.type}" is not allowed`;
  if (Object.keys(node).some((k) => !NODE_KEYS.has(k))) return `${where}: unexpected field`;
  if (node.type === "doc" && depth !== 1) return `${where}: a doc may only be the root`;
  const attrs = attrsError(where, node.attrs, allowed);
  if (attrs) return attrs;
  if (node.type === "text") {
    if (typeof node.text !== "string" || node.text.length === 0) {
      return `${where}: text must be a non-empty string`;
    }
    if (node.content !== undefined) return `${where}: text cannot have content`;
    return node.marks === undefined ? null : marksError(where, node.marks);
  }
  if (node.text !== undefined || node.marks !== undefined) {
    return `${where}: only text nodes carry text or marks`;
  }
  if (node.content !== undefined && !Array.isArray(node.content)) {
    return `${where}: content must be an array`;
  }
  return null;
}

export type NoteCheck = { ok: true; empty: boolean } | { ok: false; message: string };

/**
 * Checks a note document against the editor's allow-list and the depth limit. Iterative, so a
 * deeply nested body cannot overflow the stack. `empty` is true when the doc holds no text
 * (what an editor cleared of everything sends), which the API treats as deleting the note.
 * The size limit is checked separately, on the serialised document.
 */
export function checkNoteContent(content: unknown): NoteCheck {
  if (!isRecord(content) || content.type !== "doc") {
    return { ok: false, message: 'content must be a document ({"type": "doc", ...})' };
  }
  let empty = true;
  const stack: [unknown, string, number][] = [[content, "content", 1]];
  while (stack.length > 0) {
    const [node, where, depth] = stack.pop()!;
    const error = nodeError(where, node, depth);
    if (error) return { ok: false, message: error };
    const { type, content: children } = node as { type: string; content?: unknown[] };
    if (type === "text") empty = false;
    for (const [i, child] of (children ?? []).entries()) {
      stack.push([child, `${where}.content.${i}`, depth + 1]);
    }
  }
  return { ok: true, empty };
}

/** Bytes of `content` as stored (compact JSON, UTF-8). */
export function serializedSize(content: unknown): number {
  return Buffer.byteLength(JSON.stringify(content), "utf8");
}
