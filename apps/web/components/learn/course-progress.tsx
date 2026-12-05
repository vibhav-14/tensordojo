import { CheckIcon } from "@/components/icons";
import { cn } from "@/lib/cn";

/**
 * "x of y lessons done" with a bar; the bar is a labelled progressbar that reads the same
 * text. Renders nothing for a course with no lessons.
 */
export function CourseProgress({
  completed,
  total,
  label,
  className,
}: {
  completed: number;
  total: number;
  /** Names what the bar measures for screen readers, e.g. "Mathematics for ML progress". */
  label: string;
  className?: string;
}) {
  if (total === 0) return null;
  const percent = Math.round((completed / total) * 100);
  const text = `${completed} of ${total} ${total === 1 ? "lesson" : "lessons"} done`;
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

/**
 * A lesson's place in the course: a tick once done, otherwise its number. `completed` is null
 * for a visitor, who has no progress to announce.
 */
export function LessonMark({ step, completed }: { step: number; completed: boolean | null }) {
  return (
    <span
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums",
        completed
          ? "border-accepted/50 bg-accepted/15 text-accepted"
          : "border-border-strong text-fg-muted",
      )}
    >
      {completed ? (
        <CheckIcon width={14} height={14} strokeWidth={2.75} />
      ) : (
        <span aria-hidden="true">{step}</span>
      )}
      {completed === null ? null : (
        <span className="sr-only">{completed ? "Done" : "Not done"}</span>
      )}
    </span>
  );
}
