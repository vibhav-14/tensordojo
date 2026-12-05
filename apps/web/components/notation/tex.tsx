import katex from "katex";
import "katex/dist/katex.min.css";
import { cn } from "@/lib/cn";

// Same limits as the Markdown renderer: trust stays off, and nothing can draw a page-sized
// box or expand macros without end.
const OPTIONS = { throwOnError: false, maxSize: 10, maxExpand: 1000 } as const;

/**
 * KaTeX source rendered to HTML with MathML beside it, so screen readers read the maths.
 * A source KaTeX cannot parse is shown as the source in red rather than throwing.
 */
export function Tex({
  latex,
  display = false,
  className,
}: {
  latex: string;
  display?: boolean;
  className?: string;
}) {
  const html = katex.renderToString(latex, { ...OPTIONS, displayMode: display });
  return (
    <span
      className={cn("block max-w-full", className)}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
