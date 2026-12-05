import ReactMarkdown, { type Components, type Options } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex, { type Options as KatexOptions } from "rehype-katex";
import "katex/dist/katex.min.css";

// The study section's Markdown pipeline: GFM, maths with KaTeX's limits (and its `trust: false`
// default) and no raw HTML (skipHtml, no rehype-raw). It is stricter than
// components/markdown/markdown.tsx: images are dropped, so a lesson never loads a third-party
// URL as the reader opens it, and links keep only the protocols below. Lesson rendering adds
// components on top of it but never loosens it.
const remarkPlugins = [remarkGfm, remarkMath];
const katexOptions: KatexOptions = { maxSize: 10, maxExpand: 1000 };
const rehypePlugins: [[typeof rehypeKatex, KatexOptions]] = [[rehypeKatex, katexOptions]];

const SAFE_PROTOCOL = /^(https?|mailto)$/i;

/**
 * A URL with an http, https or mailto protocol, or none at all (a relative path or an
 * #anchor), passes unchanged; any other (javascript:, data:, vbscript:, ...) becomes "".
 */
export function safeUrl(url: string): string {
  const colon = url.indexOf(":");
  // A colon after the first "/", "?" or "#" belongs to the path, not to a protocol.
  const pathStart = url.search(/[/?#]/);
  const relative = colon === -1 || (pathStart !== -1 && colon > pathStart);
  return relative || SAFE_PROTOCOL.test(url.slice(0, colon)) ? url : "";
}

/** The ReactMarkdown props every study-section renderer shares. */
export const safeMarkdownProps = {
  remarkPlugins,
  rehypePlugins,
  skipHtml: true,
  disallowedElements: ["img"],
  urlTransform: safeUrl,
} satisfies Partial<Options>;

const inlineComponents: Components = {
  // Choice labels and table-of-contents links hold phrasing content only.
  p: ({ children }) => <>{children}</>,
};

/**
 * A short Markdown string (a question, a choice, a heading) with its maths. `inline` unwraps
 * paragraphs, for places that allow only phrasing content.
 */
export function MarkdownText({ children, inline = false }: { children: string; inline?: boolean }) {
  return (
    <ReactMarkdown {...safeMarkdownProps} components={inline ? inlineComponents : undefined}>
      {children}
    </ReactMarkdown>
  );
}
