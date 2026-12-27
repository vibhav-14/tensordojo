import type { ComponentProps } from "react";
import ReactMarkdown, { type Components, type Options } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex, { type Options as KatexOptions } from "rehype-katex";
import "katex/dist/katex.min.css";
import { cn } from "@/lib/cn";
import { DisplayMaths } from "./display-maths";
import { remarkDisplayMath } from "./remark-display-math";

const remarkPlugins = [remarkGfm, remarkMath, remarkDisplayMath];

// KaTeX's `trust: false` default keeps \href and \url from emitting javascript: links. The
// limits stop untrusted input from drawing page-sized boxes or expanding macros without end.
// KaTeX writes errorColor inline, so a theme token keeps an error readable in dark mode.
const katexOptions: KatexOptions = {
  maxSize: 10,
  maxExpand: 1000,
  errorColor: "var(--color-danger)",
};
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

/**
 * The ReactMarkdown props every renderer shares: GFM, maths, no raw HTML (skipHtml, no
 * rehype-raw), no images (so rendering never loads a third-party URL) and only the link
 * protocols safeUrl keeps. Renderers add components on top of it but never loosen it.
 */
export const safeMarkdownProps = {
  remarkPlugins,
  rehypePlugins,
  skipHtml: true,
  disallowedElements: ["img"],
  urlTransform: safeUrl,
} satisfies Partial<Options>;

/** A code block wider than its pane scrolls sideways; focusable so keyboard users can too. */
export function ScrollablePre({ children, className }: ComponentProps<"pre">) {
  return (
    <pre tabIndex={0} className={className}>
      {children}
    </pre>
  );
}

/** Every renderer needs this one, or a wide formula cannot be scrolled from the keyboard. */
export const mathsComponents: Components = {
  span: ({ node, ...props }) => {
    void node; // The syntax tree's node, which must not reach the DOM.
    return props.className === "katex-display" ? <DisplayMaths {...props} /> : <span {...props} />;
  },
};

const defaultComponents: Components = {
  ...mathsComponents,
  pre: ({ children, className }) => <ScrollablePre className={className}>{children}</ScrollablePre>,
  // Wide tables scroll inside their own box, from the keyboard too, instead of widening the page.
  table: ({ children, className }) => (
    <div className="table-scroll" tabIndex={0}>
      <table className={className}>{children}</table>
    </div>
  ),
};

/**
 * Renders untrusted Markdown (problem statements, study content) with $inline$ and
 * $$display$$ maths under safeMarkdownProps. `components` overrides or adds element
 * renderers on top of the defaults (scrollable code blocks and tables).
 */
export function Markdown({
  children,
  className,
  components,
}: {
  children: string;
  className?: string;
  components?: Components;
}) {
  return (
    <div className={cn("prose-dojo", className)}>
      <ReactMarkdown
        {...safeMarkdownProps}
        components={components ? { ...defaultComponents, ...components } : defaultComponents}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
