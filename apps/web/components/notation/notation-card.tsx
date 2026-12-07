import { memo } from "react";
import Link from "next/link";
import type { NotationEntryDto } from "@tensordojo/shared";
import { Markdown } from "@/components/markdown/markdown";
import { LESSON_PREFETCH } from "@/components/roadmaps/queries";
import { cn } from "@/lib/cn";
import { CopyLatex } from "./copy-latex";
import { humanize } from "./queries";
import { Tex } from "./tex";

/**
 * One notation entry. Its id is the slug, so /notation#<slug> lands on it; tabIndex -1 lets
 * the library move focus here when it does. A symbol alone has no words, so the card is
 * named after its slug. Memoized so typing in the library's search box does not re-render
 * every card; an entry keeps its identity across refetches through structural sharing.
 */
export const NotationCard = memo(function NotationCard({
  entry,
  highlighted,
}: {
  entry: NotationEntryDto;
  highlighted: boolean;
}) {
  const headingId = `${entry.slug}-name`;
  const name = humanize(entry.slug);
  return (
    <article
      id={entry.slug}
      tabIndex={-1}
      aria-labelledby={headingId}
      data-highlighted={highlighted || undefined}
      className={cn(
        "flex min-w-0 scroll-mt-24 flex-col gap-3 rounded-lg border border-border bg-surface p-5 shadow-sm outline-none",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        "data-[highlighted]:border-accent data-[highlighted]:ring-2 data-[highlighted]:ring-accent/40",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 id={headingId} className="text-base font-semibold text-fg">
          {name}
        </h3>
        <a
          href={`#${entry.slug}`}
          className="rounded-sm font-mono text-xs text-fg-subtle hover:text-fg"
          aria-label={`Link to ${name}`}
        >
          #{entry.slug}
        </a>
      </div>
      {/* Focusable so a keyboard user can scroll a wide formula (WCAG scrollable-region). */}
      <div
        className="overflow-x-auto rounded-sm text-2xl text-fg"
        tabIndex={0}
        role="region"
        aria-label={`Symbol for ${name}`}
      >
        <Tex latex={entry.symbolLatex} display className="[&_.katex-display]:my-1" />
      </div>
      <p className="text-sm text-fg-muted">
        Read as <span className="font-medium text-fg">&ldquo;{entry.reading}&rdquo;</span>
      </p>
      <Markdown className="text-sm">{entry.meaning}</Markdown>
      {entry.exampleLatex ? (
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-xs font-semibold tracking-wide text-fg-muted uppercase">Example</p>
          <div
            className="overflow-x-auto rounded-md bg-surface-2 px-3 text-fg"
            tabIndex={0}
            role="region"
            aria-label={`Example for ${name}`}
          >
            <Tex latex={entry.exampleLatex} display className="[&_.katex-display]:my-2" />
          </div>
        </div>
      ) : null}
      <CopyLatex latex={entry.symbolLatex} label={name} />
      {entry.lessons.length > 0 ? (
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
          <span className="text-fg-muted">Introduced in</span>
          <ul className="flex flex-wrap gap-x-3 gap-y-1">
            {entry.lessons.map((lesson) => (
              <li key={`${lesson.courseSlug}/${lesson.slug}`}>
                <Link
                  href={`/learn/${lesson.courseSlug}/${lesson.slug}`}
                  // The library lists every entry, so its lesson links are not prefetched on sight either.
                  prefetch={LESSON_PREFETCH}
                  className="font-medium text-accent underline-offset-2 hover:underline"
                >
                  {lesson.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </article>
  );
});
