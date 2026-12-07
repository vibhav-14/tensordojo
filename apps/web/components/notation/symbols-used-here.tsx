import type { NotationNoteDto } from "@tensordojo/shared";
import { ChevronDownIcon } from "@/components/icons";
import { MarkdownText } from "@/components/learn/markdown-text";
import { cn } from "@/lib/cn";

/**
 * One formula. KaTeX cannot break a matrix across lines, so a formula wider than its row
 * scrolls inside its own box instead of widening the page on a phone. A scrolling box is
 * focusable so keyboard users can scroll it (WCAG scrollable-region). In the summary the
 * formula is clipped instead: a focus stop inside <summary> would nest interactive content,
 * and the full formula is one click away in the opened panel.
 */
function Formula({
  latex,
  label,
  className,
}: {
  latex: string;
  /** Accessible name for the scrollable box; omit to clip instead of scroll. */
  label?: string;
  className?: string;
}) {
  const scrollable = label !== undefined;
  return (
    <span
      className={cn(
        "inline-block max-w-full overflow-y-hidden rounded-sm align-middle",
        scrollable ? "overflow-x-auto" : "overflow-x-hidden",
        className,
      )}
      {...(scrollable ? { tabIndex: 0, role: "region", "aria-label": label } : {})}
    >
      <MarkdownText inline>{`$${latex}$`}</MarkdownText>
    </span>
  );
}

/**
 * The symbols a lesson or problem uses, explained in place. Collapsed by default so it costs
 * one line above the text; the summary already shows the symbols, so a reader who knows them
 * never opens it. A native <details> keeps it keyboard and screen-reader operable for free.
 */
export function SymbolsUsedHere({ notation }: { notation: NotationNoteDto[] }) {
  if (notation.length === 0) return null;
  return (
    <details className="group rounded-lg border border-border bg-surface">
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-lg px-4 py-3 transition-colors hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
        <span className="shrink-0 text-sm font-semibold text-fg">Symbols used here</span>
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 text-fg-muted">
          {notation.map((entry) => (
            <Formula key={entry.slug} latex={entry.symbolLatex} />
          ))}
        </span>
        <ChevronDownIcon
          aria-hidden="true"
          className="shrink-0 text-fg-subtle transition-transform group-open:rotate-180"
        />
      </summary>
      <dl className="flex flex-col divide-y divide-border border-t border-border">
        {notation.map((entry) => (
          <div key={entry.slug} className="flex min-w-0 flex-col gap-2 px-4 py-3">
            <dt className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <Formula
                latex={entry.symbolLatex}
                label={`Symbol: ${entry.reading}`}
                className="text-lg text-fg"
              />
              <span className="text-sm text-fg-muted">
                read as <span className="font-medium text-fg">&ldquo;{entry.reading}&rdquo;</span>
              </span>
            </dt>
            <dd className="flex min-w-0 flex-col gap-2 text-sm text-fg-muted">
              <MarkdownText>{entry.meaning}</MarkdownText>
              {entry.exampleLatex ? (
                <p className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="shrink-0 text-xs font-semibold tracking-wide uppercase">
                    Example
                  </span>
                  <Formula
                    latex={entry.exampleLatex}
                    label={`Example for ${entry.reading}`}
                    className="text-fg"
                  />
                </p>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
