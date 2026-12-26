import Link from "next/link";
import type { CourseSummaryDto } from "@tensordojo/shared";
import { courseArt } from "@/components/art/course-art";
import { PictureCard } from "@/components/art/cover";
import { ChevronRightIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { LessonCells, lessonsDone } from "./lesson-cells";
import { MarkdownText } from "./markdown-text";
import { formatMinutes, lessonHref, plural } from "./queries";

/** The first sentence of a Markdown summary: the card has room for one. */
const firstSentence = (markdown: string) => /^[^]*?[.!?](?=\s|$)/.exec(markdown)?.[0] ?? markdown;

/** A wide card and a narrow one, then pairs; a last card without a partner takes the row. */
function columns(index: number, count: number): string {
  if (count > 1 && index === 0) return "lg:col-span-4";
  if (count > 1 && index === 1) return "lg:col-span-2";
  return count % 2 === 1 && index === count - 1 ? "sm:col-span-6" : "lg:col-span-3";
}

/** Where a course card sends the reader: the first unfinished lesson, or the course itself. */
function nextStep(course: CourseSummaryDto) {
  const next = course.nextLesson;
  if (course.lessonCount > 0 && course.completedCount === course.lessonCount) {
    return { label: "Review", href: `/learn/${course.slug}` };
  }
  const label = course.completedCount === 0 ? "Start" : "Continue";
  return { label, href: next ? lessonHref(next) : `/learn/${course.slug}` };
}

/** Courses as coloured cards with their pictures, one small square per lesson. */
export function CourseCards({
  courses,
  signedIn,
  withNextStep = false,
}: {
  courses: CourseSummaryDto[];
  signedIn: boolean;
  /** Also link straight to the first unfinished lesson. */
  withNextStep?: boolean;
}) {
  return (
    <ul className="grid grid-cols-6 gap-4">
      {courses.map((course, i) => {
        const step = nextStep(course);
        return (
          <li
            key={course.slug}
            className={cn("col-span-6 sm:col-span-3", columns(i, courses.length))}
          >
            <PictureCard
              art={courseArt(course.slug)}
              href={`/learn/${course.slug}`}
              title={course.title}
              heading="h3"
              id={`course-${course.slug}`}
            >
              <div className="mt-2 mb-5 max-w-[52ch] text-base leading-snug">
                <MarkdownText>{firstSentence(course.summary)}</MarkdownText>
              </div>
              <div className="mt-auto flex flex-col gap-3">
                <LessonCells
                  total={course.lessonCount}
                  completed={course.completedCount}
                  label={signedIn ? `${course.title} progress` : undefined}
                />
                <p className="text-sm font-semibold tabular-nums">
                  {signedIn
                    ? lessonsDone(course.completedCount, course.lessonCount)
                    : plural(course.lessonCount, "lesson", "lessons")}
                  , {formatMinutes(course.estimatedMinutes)}
                </p>
                {withNextStep ? (
                  <Button asChild variant="ink" className="relative self-start">
                    <Link href={step.href} aria-label={`${step.label} ${course.title}`}>
                      {step.label}
                      <ChevronRightIcon />
                    </Link>
                  </Button>
                ) : null}
              </div>
            </PictureCard>
          </li>
        );
      })}
    </ul>
  );
}
