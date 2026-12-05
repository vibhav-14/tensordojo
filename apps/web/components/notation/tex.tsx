"use client";

import { useMemo } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { cn } from "@/lib/cn";

// Same limits as the Markdown renderer: trust stays off, and nothing can draw a page-sized
// box or expand macros without end.
// KaTeX writes errorColor inline, so a theme token keeps an error readable in dark mode.
const OPTIONS = {
  throwOnError: false,
  maxSize: 10,
  maxExpand: 1000,
  errorColor: "var(--color-danger)",
} as const;

/**
 * KaTeX source rendered to HTML with MathML beside it, so screen readers read the maths.
 * A source KaTeX cannot parse is shown as the source in the danger colour rather than
 * throwing. The HTML is kept across renders: KaTeX is slow enough to lag typing in a search
 * box above a page of cards.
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
  const html = useMemo(
    () => katex.renderToString(latex, { ...OPTIONS, displayMode: display }),
    [latex, display],
  );
  return (
    <span
      className={cn("block max-w-full", className)}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
