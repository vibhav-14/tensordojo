import Link from "next/link";
import type { TopicMapNodeDto } from "@tensordojo/shared";
import { LESSON_PREFETCH, lessonHref } from "@/components/roadmaps/queries";
import { cn } from "@/lib/cn";
import { courseName } from "./graph";

interface LessonListProps {
  /** Lessons in curriculum order. */
  lessons: readonly TopicMapNodeDto[];
  nodes: ReadonlyMap<string, TopicMapNodeDto>;
  /** Every lesson's prerequisites, including ones in courses the filter hides. */
  preds: ReadonlyMap<string, readonly string[]>;
  /** Shown on screen; otherwise only screen readers get it, and its links leave the tab order. */
  visible: boolean;
}

/**
 * The topic map as text: each course's lessons in curriculum order, each with what it needs
 * first. It is the accessible equivalent of the graph, so it is always in the page; while the
 * graph is shown it is visually hidden and its links skip the tab order, so screen reader
 * users meet it first and keyboard users are not sent through links they cannot see.
 */
export function LessonList({ lessons, nodes, preds, visible }: LessonListProps) {
  const courses: { slug: string; lessons: TopicMapNodeDto[] }[] = [];
  for (const lesson of lessons) {
    const last = courses.at(-1);
    if (last?.slug === lesson.courseSlug) last.lessons.push(lesson);
    else courses.push({ slug: lesson.courseSlug, lessons: [lesson] });
  }
  const tabIndex = visible ? undefined : -1;

  return (
    <section aria-labelledby="topic-list-heading" className={cn(!visible && "sr-only")}>
      <h2 id="topic-list-heading" className="sr-only">
        Lessons and their prerequisites
      </h2>
      <div className="flex flex-col gap-8">
        {courses.map((course) => (
          <section key={course.slug} aria-labelledby={`topic-list-${course.slug}`}>
            <h3
              id={`topic-list-${course.slug}`}
              className="mb-3 text-lg font-semibold tracking-tight"
            >
              {courseName(course.slug)}
            </h3>
            <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
              {course.lessons.map((lesson) => {
                const needs = (preds.get(lesson.id) ?? []).map((id) => nodes.get(id)!);
                return (
                  <li key={lesson.id} className="flex flex-col gap-1 px-4 py-3">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <Link
                        href={lessonHref(lesson)}
                        prefetch={LESSON_PREFETCH}
                        tabIndex={tabIndex}
                        className="rounded-sm font-medium text-fg hover:text-accent"
                      >
                        {lesson.title}
                      </Link>
                      <span className="text-xs text-fg-subtle">{lesson.moduleTitle}</span>
                      {lesson.completed ? (
                        <span className="text-xs font-medium text-accepted">Completed</span>
                      ) : null}
                    </div>
                    <p className="text-sm text-fg-muted">
                      {needs.length === 0
                        ? "No prerequisites"
                        : `Needs: ${needs.map((n) => n.title).join(", ")}`}
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </section>
  );
}
