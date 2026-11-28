import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex, { type Options as KatexOptions } from "rehype-katex";
import "katex/dist/katex.min.css";
import { cn } from "@/lib/cn";

const remarkPlugins = [remarkGfm, remarkMath];

// KaTeX's `trust: false` default keeps \href and \url from emitting javascript: links. The
// limits stop untrusted input from drawing page-sized boxes or expanding macros without end.
const katexOptions: KatexOptions = { maxSize: 10, maxExpand: 1000 };
const rehypePlugins: [[typeof rehypeKatex, KatexOptions]] = [[rehypeKatex, katexOptions]];

const components: Components = {
  // A code block wider than its pane scrolls sideways; focusable so keyboard users can too.
  pre: ({ children, className }) => (
    <pre tabIndex={0} className={className}>
      {children}
    </pre>
  ),
  // Wide tables scroll inside their own box instead of widening the page.
  table: ({ children, className }) => (
    <div className="table-scroll">
      <table className={className}>{children}</table>
    </div>
  ),
};

/**
 * Renders a problem statement: GitHub-flavoured Markdown with $inline$ and $$display$$ maths.
 * Safe for untrusted input: raw HTML is never rendered (react-markdown drops it without
 * rehype-raw), and link and image URLs with unsafe protocols are blanked by its URL transform.
 */
export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cn("prose-dojo", className)}>
      <ReactMarkdown
        remarkPlugins={remarkPlugins}
        rehypePlugins={rehypePlugins}
        components={components}
        skipHtml
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
