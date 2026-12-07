import type { NotationNoteDto } from "@tensordojo/shared";
import { ChevronDownIcon } from "@/components/icons";
import { MarkdownText } from "@/components/learn/markdown-text";

const math = (latex: string) => `$${latex}$`;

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
            <span key={entry.slug} className="whitespace-nowrap">
              <MarkdownText inline>{math(entry.symbolLatex)}</MarkdownText>
            </span>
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
              <span className="text-lg text-fg">
                <MarkdownText inline>{math(entry.symbolLatex)}</MarkdownText>
              </span>
              <span className="text-sm text-fg-muted">
                read as <span className="font-medium text-fg">&ldquo;{entry.reading}&rdquo;</span>
              </span>
            </dt>
            <dd className="flex min-w-0 flex-col gap-2 text-sm text-fg-muted">
              <MarkdownText>{entry.meaning}</MarkdownText>
              {entry.exampleLatex ? (
                <p className="flex min-w-0 items-baseline gap-2">
                  <span className="shrink-0 text-xs font-semibold tracking-wide uppercase">
                    Example
                  </span>
                  <span className="min-w-0 overflow-x-auto text-fg">
                    <MarkdownText inline>{math(entry.exampleLatex)}</MarkdownText>
                  </span>
                </p>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
