import { cn } from "@/lib/cn";

interface PlanProgressProps {
  solved: number;
  total: number;
  /** Names what the bar measures for screen readers, e.g. "NumPy Foundations progress". */
  label: string;
  className?: string;
}

/**
 * "x of y solved" with a bar; the bar is a labelled progressbar that reads the same text.
 * Renders nothing for a plan with no problems.
 */
export function PlanProgress({ solved, total, label, className }: PlanProgressProps) {
  // A plan whose problems were all archived has nothing to measure.
  if (total === 0) return null;
  const percent = Math.round((solved / total) * 100);
  const text = `${solved} of ${total} solved`;
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-baseline justify-between gap-3 text-sm tabular-nums">
        <span className="font-medium text-fg">{text}</span>
        <span aria-hidden="true" className="text-fg-muted">
          {percent}%
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={solved}
        aria-valuetext={text}
        className="h-1.5 overflow-hidden rounded-full bg-surface-2"
      >
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-500"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
