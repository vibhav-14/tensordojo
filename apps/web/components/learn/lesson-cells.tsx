import { cn } from "@/lib/cn";
import { plural } from "./queries";

export const lessonsDone = (completed: number, total: number) =>
  `${completed} of ${plural(total, "lesson", "lessons")} done`;

/**
 * One small square a lesson, for a course's or roadmap's coloured ground. With `label` it is the
 * viewer's progress, a labelled progressbar whose finished lessons are dark: show the same words
 * next to it with `lessonsDone`. Without it, the squares only picture the number of lessons.
 */
export function LessonCells({
  total,
  completed,
  label,
}: {
  total: number;
  completed: number;
  /** Names what the progressbar measures, e.g. "Mathematics for ML progress". */
  label: string | undefined;
}) {
  if (total === 0) return null;
  const progressbar = {
    role: "progressbar",
    "aria-label": label,
    "aria-valuemin": 0,
    "aria-valuemax": total,
    "aria-valuenow": completed,
    "aria-valuetext": lessonsDone(completed, total),
  };
  return (
    <div {...(label ? progressbar : { "aria-hidden": true })} className="flex flex-wrap gap-1">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={cn("size-2.5 rounded-[3px]", label && i < completed ? "bg-ink" : "bg-ink/25")}
        />
      ))}
    </div>
  );
}
