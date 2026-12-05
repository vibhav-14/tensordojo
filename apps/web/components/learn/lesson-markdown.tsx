"use client";

import Link from "next/link";
import { Component, useMemo, useState, type ReactNode } from "react";
import ReactMarkdown, { type Components, type ExtraProps } from "react-markdown";
import type { LabSummaryDto } from "@tensordojo/shared";
import { ChevronRightIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { forgetVisualization, getVisualization } from "@/components/visualizations/registry";
import { cn } from "@/lib/cn";
import { CheckBlock } from "./check-block";
import { parseCheckBlock, parseLabBlock, tableOfContents, type TocEntry } from "./directives";
import { rehypePlugins, remarkPlugins } from "./markdown-text";

// Lesson bodies use markdown-text.tsx's pipeline (the safe settings of the shared Markdown
// component) plus the two lesson directives and heading anchors for the table of contents.
// Nothing here renders author HTML: directives become React components built from parsed,
// checked values.

/** The fenced block a <pre> holds: its info-string language and its text. */
function fencedBlock(node: ExtraProps["node"]): { lang: string | null; text: string } | null {
  const code = node?.children[0];
  if (!code || code.type !== "element" || code.tagName !== "code") return null;
  const classes = code.properties.className;
  const lang = Array.isArray(classes)
    ? (classes
        .map(String)
        .find((c) => c.startsWith("language-"))
        ?.slice(9) ?? null)
    : null;
  const text = code.children.map((child) => (child.type === "text" ? child.value : "")).join("");
  return { lang, text };
}

/** A short note in place of a directive the page cannot show. */
function DirectiveNote({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-md border border-dashed border-border-strong px-4 py-3 text-sm text-fg-muted">
      {children}
    </p>
  );
}

/** Catches a lab that fails to load or render, so only its card shows the failure. */
class LabBoundary extends Component<
  { onRetry: () => void; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-fg-muted">
        <p>Couldn&apos;t load the lab.</p>
        <Button variant="secondary" size="sm" onClick={this.props.onRetry}>
          Retry
        </Button>
      </div>
    );
  }
}

/** An embedded lab in a card, with a link to its full page. */
function LabEmbed({ lab }: { lab: LabSummaryDto }) {
  const [attempt, setAttempt] = useState(0);
  const Visualization = getVisualization(lab.key);
  if (!Visualization)
    return <DirectiveNote>The {lab.title} lab is unavailable right now.</DirectiveNote>;
  return (
    <figure className="flex flex-col overflow-hidden rounded-lg border border-border bg-surface">
      <figcaption className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-3">
        <span className="flex flex-col">
          <span className="font-mono text-xs tracking-wider text-fg-subtle uppercase">Lab</span>
          <span className="font-semibold">{lab.title}</span>
        </span>
        <Link
          href={`/labs/${lab.key}`}
          // The labs pages are their own slice; no prefetch until a reader asks for one.
          prefetch={false}
          className="inline-flex items-center gap-1 rounded-sm text-sm font-medium"
          aria-label={`Open the ${lab.title} lab full page`}
        >
          Open full page
          <ChevronRightIcon width={14} height={14} />
        </Link>
      </figcaption>
      <div className="p-4">
        <LabBoundary
          key={attempt}
          onRetry={() => {
            forgetVisualization(lab.key);
            setAttempt((n) => n + 1);
          }}
        >
          <Visualization />
        </LabBoundary>
      </div>
    </figure>
  );
}

function buildComponents(labs: LabSummaryDto[], toc: TocEntry[]): Components {
  const idAtLine = new Map(toc.map((entry) => [entry.line, entry.id]));
  const heading =
    (Tag: "h2" | "h3") =>
    ({ node, children, className }: { children?: ReactNode; className?: string } & ExtraProps) => (
      <Tag
        id={node?.position ? idAtLine.get(node.position.start.line) : undefined}
        className={cn("scroll-mt-20", className)}
      >
        {children}
      </Tag>
    );
  return {
    h2: heading("h2"),
    h3: heading("h3"),
    pre: ({ node, children, className }) => {
      const block = fencedBlock(node);
      if (block?.lang === "lab") {
        const key = parseLabBlock(block.text);
        const lab = labs.find((l) => l.key === key);
        return lab ? (
          <LabEmbed lab={lab} />
        ) : (
          <DirectiveNote>This lab is unavailable right now.</DirectiveNote>
        );
      }
      if (block?.lang === "check") {
        const question = parseCheckBlock(block.text);
        return question ? (
          <CheckBlock question={question} />
        ) : (
          <DirectiveNote>This self-check could not be shown.</DirectiveNote>
        );
      }
      // A code block wider than its pane scrolls sideways; focusable so keyboard users can too.
      return (
        <pre tabIndex={0} className={className}>
          {children}
        </pre>
      );
    },
    table: ({ children, className }) => (
      <div className="table-scroll">
        <table className={className}>{children}</table>
      </div>
    ),
  };
}

/** A lesson body: Markdown with maths, embedded labs and self-check questions. */
export function LessonMarkdown({
  children,
  labs,
  className,
}: {
  children: string;
  labs: LabSummaryDto[];
  className?: string;
}) {
  const components = useMemo(
    () => buildComponents(labs, tableOfContents(children)),
    [labs, children],
  );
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
