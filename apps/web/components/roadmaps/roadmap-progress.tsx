import { cn } from "@/lib/cn";

interface RoadmapProgressProps {
  completed: number;
  total: number;
  /** Names what the bar measures for screen readers, e.g. "Maths for ML progress". */
  label: string;
  className?: string;
}

/**
 * "x of y lessons completed" with a bar; the bar is a labelled progressbar that reads the
 * same text. Renders nothing for a roadmap with no lessons.
 */
export function RoadmapProgress({ completed, total, label, className }: RoadmapProgressProps) {
  if (total === 0) return null;
  const percent = Math.round((completed / total) * 100);
  const text = `${completed} of ${total} lessons completed`;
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
        aria-valuenow={completed}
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
