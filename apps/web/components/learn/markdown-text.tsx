import ReactMarkdown, { type Components } from "react-markdown";
import { mathsComponents, safeMarkdownProps } from "@/components/markdown/markdown";

const inlineComponents: Components = {
  ...mathsComponents,
  // Choice labels and table-of-contents links hold phrasing content only.
  p: ({ children }) => <>{children}</>,
};

/**
 * A short Markdown string (a question, a choice, a heading) with its maths, under the shared
 * safety rules. Unlike Markdown it adds no wrapper; `inline` unwraps paragraphs, for places
 * that allow only phrasing content.
 */
export function MarkdownText({ children, inline = false }: { children: string; inline?: boolean }) {
  return (
    <ReactMarkdown {...safeMarkdownProps} components={inline ? inlineComponents : mathsComponents}>
      {children}
    </ReactMarkdown>
  );
}
