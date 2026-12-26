import { CheckIcon } from "@/components/icons";
import { cn } from "@/lib/cn";

/**
 * A lesson's block in its course: its number, or lit in the course's colour with a tick once
 * done. `completed` is null for a visitor, who has no progress to announce.
 */
export function LessonMark({
  step,
  completed,
  color,
}: {
  step: number;
  completed: boolean | null;
  color: string;
}) {
  return (
    <span
      style={completed ? { background: color } : undefined}
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-sm border text-xs font-semibold tabular-nums",
        completed ? "border-ink/30 text-ink" : "border-border-strong text-fg-muted",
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
