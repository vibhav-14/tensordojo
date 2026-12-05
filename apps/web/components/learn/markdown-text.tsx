import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex, { type Options as KatexOptions } from "rehype-katex";
import "katex/dist/katex.min.css";

// The same pipeline and safety settings as components/markdown/markdown.tsx: GFM, maths with
// KaTeX's limits (and its `trust: false` default), no raw HTML (skipHtml, no rehype-raw) and
// react-markdown's URL transform for links and images. Lesson rendering adds components on
// top of it but never loosens it.
export const remarkPlugins = [remarkGfm, remarkMath];
const katexOptions: KatexOptions = { maxSize: 10, maxExpand: 1000 };
export const rehypePlugins: [[typeof rehypeKatex, KatexOptions]] = [[rehypeKatex, katexOptions]];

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
    <ReactMarkdown
      remarkPlugins={remarkPlugins}
      rehypePlugins={rehypePlugins}
      components={inline ? inlineComponents : undefined}
      skipHtml
    >
      {children}
    </ReactMarkdown>
  );
}
