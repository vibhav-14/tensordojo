import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import { cn } from "@/lib/cn";

const remarkPlugins = [remarkGfm, remarkMath];
// KaTeX's `trust: false` default keeps \href and \url from emitting javascript: links.
const rehypePlugins = [rehypeKatex];

/**
 * Renders a problem statement: GitHub-flavoured Markdown with $inline$ and $$display$$ maths.
 * Safe for untrusted input: raw HTML is never rendered (react-markdown drops it without
 * rehype-raw), and link and image URLs with unsafe protocols are blanked by its URL transform.
 */
export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cn("prose-dojo", className)}>
      <ReactMarkdown remarkPlugins={remarkPlugins} rehypePlugins={rehypePlugins} skipHtml>
        {children}
      </ReactMarkdown>
    </div>
  );
}
