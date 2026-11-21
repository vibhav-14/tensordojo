"use client";

import { cn } from "@/lib/cn";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import { buttonClasses } from "./button";

interface PaginationProps {
  /** 1-based current page. */
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  className?: string;
}

type PageSlot = number | "gap";

/** First, last, and the current page with one neighbour each side; gaps collapse to an ellipsis. */
function pageSlots(page: number, pageCount: number): PageSlot[] {
  const wanted = new Set([1, pageCount, page - 1, page, page + 1]);
  const pages = [...wanted].filter((p) => p >= 1 && p <= pageCount).sort((a, b) => a - b);
  const slots: PageSlot[] = [];
  for (const p of pages) {
    const previous = slots.at(-1);
    if (typeof previous === "number" && p - previous === 2) slots.push(previous + 1);
    else if (typeof previous === "number" && p - previous > 2) slots.push("gap");
    slots.push(p);
  }
  return slots;
}

export function Pagination({ page, pageCount, onPageChange, className }: PaginationProps) {
  if (pageCount <= 1) return null;
  const pageButton = "min-w-9 px-2 tabular-nums";

  return (
    <nav aria-label="Pagination" className={cn("flex items-center gap-1", className)}>
      <button
        type="button"
        className={buttonClasses("ghost", "sm")}
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
      >
        <ChevronLeftIcon />
      </button>
      {pageSlots(page, pageCount).map((slot, index) =>
        slot === "gap" ? (
          <span key={`gap-${index}`} className="px-1 text-fg-subtle" aria-hidden="true">
            …
          </span>
        ) : (
          <button
            key={slot}
            type="button"
            onClick={() => onPageChange(slot)}
            aria-label={`Page ${slot}`}
            aria-current={slot === page ? "page" : undefined}
            className={cn(
              buttonClasses(slot === page ? "secondary" : "ghost", "sm"),
              pageButton,
              slot === page && "border-accent text-fg",
            )}
          >
            {slot}
          </button>
        ),
      )}
      <button
        type="button"
        className={buttonClasses("ghost", "sm")}
        onClick={() => onPageChange(page + 1)}
        disabled={page >= pageCount}
        aria-label="Next page"
      >
        <ChevronRightIcon />
      </button>
    </nav>
  );
}
