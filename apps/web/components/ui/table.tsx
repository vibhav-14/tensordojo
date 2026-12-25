import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/**
 * A plain semantic table; the wrapper scrolls horizontally on narrow screens. Give a table that
 * can be wider than a phone a `scrollLabel`: the wrapper then becomes a named, focusable region,
 * so keyboard users can scroll it too. The wrapper is `relative` so screen-reader-only labels
 * (absolutely positioned) inside cells past the edge are clipped with the table instead of
 * widening the whole page.
 */
export function Table({
  className,
  scrollLabel,
  ...props
}: ComponentProps<"table"> & { scrollLabel?: string }) {
  const scrollable = scrollLabel
    ? { role: "region", "aria-label": scrollLabel, tabIndex: 0 }
    : undefined;
  return (
    <div
      className="relative w-full overflow-x-auto rounded-lg border border-border"
      {...scrollable}
    >
      <table className={cn("w-full border-collapse text-sm", className)} {...props} />
    </div>
  );
}

export function TableHeader({ className, ...props }: ComponentProps<"thead">) {
  return <thead className={cn("bg-surface-2 text-left", className)} {...props} />;
}

export function TableBody({ className, ...props }: ComponentProps<"tbody">) {
  return <tbody className={cn("divide-y divide-border", className)} {...props} />;
}

export function TableRow({ className, ...props }: ComponentProps<"tr">) {
  return <tr className={cn("transition-colors hover:bg-surface-2/60", className)} {...props} />;
}

export function TableHead({ className, ...props }: ComponentProps<"th">) {
  return (
    <th
      scope="col"
      className={cn(
        "px-4 py-2.5 text-xs font-semibold tracking-wide text-fg-muted uppercase",
        className,
      )}
      {...props}
    />
  );
}

export function TableCell({ className, ...props }: ComponentProps<"td">) {
  return <td className={cn("px-4 py-3 text-fg", className)} {...props} />;
}
