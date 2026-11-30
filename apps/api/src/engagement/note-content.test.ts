import { describe, expect, it } from "vitest";
import { checkNoteContent, MAX_NOTE_DEPTH } from "./note-content.js";

const text = (t: string, marks?: unknown[]) =>
  marks ? { type: "text", text: t, marks } : { type: "text", text: t };
const para = (...content: unknown[]) => ({ type: "paragraph", content });
const doc = (...content: unknown[]) => ({ type: "doc", content });
const LINK_DEFAULTS = {
  target: "_blank",
  rel: "noopener noreferrer nofollow",
  class: null,
  title: null,
};
const link = (href: string, attrs: Record<string, unknown> = {}) => ({
  type: "link",
  attrs: { href, ...LINK_DEFAULTS, ...attrs },
});
const linked = (href: string, attrs?: Record<string, unknown>) =>
  doc(para(text("x", [link(href, attrs)])));
const heading = (level: unknown) =>
  doc({ type: "heading", attrs: { level }, content: [text("x")] });
const orderedList = (attrs: Record<string, unknown>) =>
  doc({
    type: "orderedList",
    attrs: { start: 1, type: null, ...attrs },
    content: [{ type: "listItem", content: [para(text("x"))] }],
  });
const codeBlock = (language: string) =>
  doc({ type: "codeBlock", attrs: { language }, content: [text("x")] });
/** The longest href the editor and the API accept. */
const MAX_HREF = 2048;
const hrefOfLength = (length: number) => {
  const base = "https://example.com/";
  return base + "a".repeat(length - base.length);
};

/** Every node and mark the editor can produce, with attributes as Tiptap's getJSON writes them. */
const EVERYTHING = doc(
  { type: "heading", attrs: { level: 2 }, content: [text("Idea")] },
  { type: "heading", attrs: { level: 3 }, content: [text("Detail")] },
  para(
    text("bold", [{ type: "bold" }]),
    text(" italic", [{ type: "italic" }]),
    text(" code", [{ type: "code" }]),
    { type: "hardBreak" },
    text("docs", [link("https://numpy.org/doc/")]),
    text(" plain", [link("http://example.com")]),
  ),
  { type: "bulletList", content: [{ type: "listItem", content: [para(text("one"))] }] },
  {
    type: "orderedList",
    attrs: { start: 1, type: null },
    content: [{ type: "listItem", content: [para(text("first"))] }],
  },
  { type: "codeBlock", attrs: { language: "python" }, content: [text("x = 1")] },
  { type: "codeBlock", attrs: { language: null }, content: [text("y")] },
  { type: "blockquote", content: [para(text("quoted"))] },
  { type: "paragraph" },
);

/** A doc whose text sits `levels` node levels deep (the doc is level 1). */
function nestedTo(levels: number) {
  let node: unknown = text("deep");
  for (let level = levels - 1; level > 1; level -= 1) {
    node = level % 2 === 0 ? { type: "blockquote", content: [node] } : para(node);
  }
  return doc(node);
}

describe("checkNoteContent", () => {
  // Catches: the allow-list rejecting something the editor really produces, which would make
  // the note fail to save with every keystroke.
  it("accepts every node, mark and attribute the editor emits", () => {
    expect(checkNoteContent(EVERYTHING)).toEqual({ ok: true, empty: false });
  });

  // Catches: ordinary whitespace in a note (tabs in pasted code, line breaks) being refused,
  // and a link at the documented length limit being refused.
  it.each([
    ["tabs, newlines and carriage returns", doc(para(text("a\tb\nc\rd")))],
    ["an emoji (a surrogate pair)", doc(para(text("done \u{1F389}")))],
    [`an href of exactly ${MAX_HREF} characters`, linked(hrefOfLength(MAX_HREF))],
    ["a link with target and rel unset", linked("https://a.b", { target: null, rel: null })],
  ])("accepts %s", (_, content) => {
    expect(checkNoteContent(content)).toEqual({ ok: true, empty: false });
  });

  // Catches: an editor cleared of everything being stored as a note instead of deleting it.
  it.each([
    ["an empty paragraph", doc({ type: "paragraph" })],
    ["no content at all", { type: "doc" }],
    [
      "an empty list item",
      doc({
        type: "bulletList",
        content: [{ type: "listItem", content: [{ type: "paragraph" }] }],
      }),
    ],
  ])("treats a doc with no text (%s) as empty", (_, content) => {
    expect(checkNoteContent(content)).toEqual({ ok: true, empty: true });
  });

  // Catches: stored content carrying a script URL, a node or mark a renderer might trust, or
  // attributes the editor never sets.
  it.each([
    ["a javascript: link", doc(para(text("x", [link("javascript:alert(1)")])))],
    ["a JavaScript: link in mixed case", doc(para(text("x", [link("JavaScript:alert(1)")])))],
    ["a data: link", doc(para(text("x", [link("data:text/html,<script>alert(1)</script>")])))],
    ["a relative link", doc(para(text("x", [link("/problems")])))],
    ["a link without an href", doc(para(text("x", [{ type: "link" }])))],
    ["an unknown node type", doc({ type: "iframe", attrs: { src: "https://example.com" } })],
    ["an image node", doc({ type: "image", attrs: { src: "https://example.com/x.png" } })],
    ["an unknown mark", doc(para(text("x", [{ type: "strike" }])))],
    ["a level 1 heading", doc({ type: "heading", attrs: { level: 1 }, content: [text("x")] })],
    ["an unknown attribute", doc({ type: "paragraph", attrs: { onclick: "alert(1)" } })],
    [
      "a link class",
      doc(para(text("x", [{ type: "link", attrs: { href: "https://a.b", class: "evil" } }]))),
    ],
    ["an extra field on a node", doc({ type: "paragraph", html: "<b>x</b>" })],
    ["an empty text node", doc(para({ type: "text", text: "" }))],
    ["text on a paragraph", doc({ type: "paragraph", text: "x" })],
    ["marks on a paragraph", doc({ type: "paragraph", marks: [{ type: "bold" }] })],
    ["a nested doc", doc(doc(para(text("x"))))],
    ["content that is not an array", doc({ type: "paragraph", content: "x" })],
    ["a root that is not a doc", para(text("x"))],
    ["a string", "hello"],
    ["null", null],
    [
      "a code block language with markup",
      doc({ type: "codeBlock", attrs: { language: "<script>" } }),
    ],
    // Strings Postgres jsonb cannot store (a NUL) or that are not valid Unicode, which would
    // otherwise pass validation and fail as a 500 on insert.
    ["text with a NUL", doc(para(text("a\u0000b")))],
    ["text with a control character", doc(para(text("bell\u0007")))],
    ["text with a lone surrogate", doc(para(text("half \uD800")))],
    ["a link title with a NUL", linked("https://a.b", { title: "t\u0000" })],
    ["a vbscript: link", linked("vbscript:msgbox(1)")],
    ["an ftp: link", linked("ftp://example.com/file")],
    ["a protocol-relative link", linked("//evil.com")],
    ["a link with leading whitespace", linked(" https://example.com")],
    ["a link with a control character", linked("https://exa\u0001mple.com")],
    [`an href over ${MAX_HREF} characters`, linked(hrefOfLength(MAX_HREF + 1))],
    ["an extra link attribute", linked("https://a.b", { onclick: "alert(1)" })],
    ['a link target of "_self"', linked("https://a.b", { target: "_self" })],
    ["a link rel the editor never sets", linked("https://a.b", { rel: "opener" })],
    ["a level 4 heading", heading(4)],
    ['a heading level given as the string "2"', heading("2")],
    ["an ordered list starting at -1", orderedList({ start: -1 })],
    ['an ordered list of type "x"', orderedList({ type: "x" })],
    ["a code block language over 32 characters", codeBlock("a".repeat(33))],
    [
      "a __proto__ key on a node",
      JSON.parse('{"type":"doc","content":[{"type":"paragraph","__proto__":{"x":1}}]}'),
    ],
    [
      "a __proto__ attribute",
      JSON.parse('{"type":"doc","content":[{"type":"paragraph","attrs":{"__proto__":{"x":1}}}]}'),
    ],
  ])("rejects %s", (_, content) => {
    expect(checkNoteContent(content)).toMatchObject({ ok: false });
  });

  // Catches: an off-by-one in the depth limit, either refusing a legal note or letting a
  // deeper one through.
  it("allows exactly the depth limit and refuses one level more", () => {
    expect(checkNoteContent(nestedTo(MAX_NOTE_DEPTH))).toEqual({ ok: true, empty: false });
    expect(checkNoteContent(nestedTo(MAX_NOTE_DEPTH + 1))).toEqual({
      ok: false,
      message: `content nests deeper than ${MAX_NOTE_DEPTH} levels`,
    });
  });

  // Catches: a recursive validator overflowing the stack on a hostile, very deep body.
  it("rejects a hostile 100 000-level document without overflowing the stack", () => {
    expect(checkNoteContent(nestedTo(100_000))).toMatchObject({ ok: false });
  });
});
