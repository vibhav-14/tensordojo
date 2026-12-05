import Link from "next/link";
import type { TopicMapNodeDto } from "@tensordojo/shared";
import { CheckIcon, ChevronRightIcon, CrossIcon } from "@/components/icons";
import { LESSON_PREFETCH, lessonHref } from "@/components/roadmaps/queries";
import { Button } from "@/components/ui/button";
import { courseInitials, courseName } from "./graph";

interface LessonPanelProps {
  lesson: TopicMapNodeDto;
  colour: string;
  prerequisites: TopicMapNodeDto[];
  dependants: TopicMapNodeDto[];
  /** Selects another lesson on the map. */
  onPick: (id: string) => void;
  onClose: () => void;
}

function Related({
  title,
  empty,
  lessons,
  onPick,
}: {
  title: string;
  empty: string;
  lessons: TopicMapNodeDto[];
  onPick: (id: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold text-fg">{title}</h3>
      {lessons.length === 0 ? (
        <p className="text-sm text-fg-muted">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {lessons.map((l) => (
            <li key={l.id}>
              <button
                type="button"
                onClick={() => onPick(l.id)}
                className="w-full rounded-md px-2 py-1 text-left text-sm text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
              >
                {l.title}
                <span className="sr-only">, show on the map</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The selected lesson: where it sits, what it needs, what builds on it, and a link to it. */
export function LessonPanel({
  lesson,
  colour,
  prerequisites,
  dependants,
  onPick,
  onClose,
}: LessonPanelProps) {
  return (
    <aside
      aria-labelledby="topic-panel-title"
      className="flex w-full shrink-0 flex-col gap-5 rounded-lg border border-border bg-surface p-5 shadow-sm lg:w-80"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <p className="flex items-center gap-2 text-xs text-fg-muted">
            <span
              aria-hidden="true"
              className="rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-bold"
              style={{ background: colour, color: "var(--bg)" }}
            >
              {courseInitials(lesson.courseSlug)}
            </span>
            {courseName(lesson.courseSlug)}
          </p>
          <h2 id="topic-panel-title" className="text-lg font-semibold tracking-tight text-balance">
            {lesson.title}
          </h2>
          <p className="text-sm text-fg-muted">Module: {lesson.moduleTitle}</p>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close lesson details">
          <CrossIcon />
        </Button>
      </div>
      {lesson.completed ? (
        <p className="flex items-center gap-2 text-sm font-medium text-accepted">
          <CheckIcon width={16} height={16} strokeWidth={2.5} />
          Completed
        </p>
      ) : null}
      <Button asChild>
        <Link href={lessonHref(lesson)} prefetch={LESSON_PREFETCH}>
          Open the lesson
          <ChevronRightIcon />
        </Link>
      </Button>
      <Related
        title="Prerequisites"
        empty="None: a good place to start."
        lessons={prerequisites}
        onPick={onPick}
      />
      <Related
        title="Lessons that build on it"
        empty="None yet."
        lessons={dependants}
        onPick={onPick}
      />
    </aside>
  );
}
