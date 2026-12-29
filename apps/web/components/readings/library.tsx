"use client";

import Form from "next/form";
import Link from "next/link";
import {
  READING_KINDS,
  READING_LEVELS,
  type LibraryCourseDto,
  type LibraryReadingDto,
} from "@tensordojo/shared";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { fieldClasses } from "@/components/ui/input";
import { useUrlSearch } from "@/lib/url-search";
import { ReadingTitle } from "./reading-title";
import {
  countWorks,
  filterLibrary,
  KIND_LABELS,
  LEVEL_LABELS,
  parseLibraryFilters,
  topicsOf,
  workKey,
  type LibraryFilters,
} from "./readings";

const LABEL_CLASSES = "text-sm font-medium text-fg";

function Filters({
  filters,
  courses,
}: {
  filters: LibraryFilters;
  courses: { slug: string; title: string }[];
}) {
  const active = filters.course || filters.level || filters.kind || filters.q;
  return (
    // The filters live in the URL, so a filtered view can be shared.
    <Form
      action="/library"
      role="search"
      aria-label="Filter readings"
      className="grid gap-4 rounded-xl bg-surface p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto] lg:items-end"
    >
      <div className="flex min-w-0 flex-col gap-1.5 sm:col-span-2 lg:col-span-1">
        <label htmlFor="library-q" className={LABEL_CLASSES}>
          Search
        </label>
        <input
          id="library-q"
          type="search"
          name="q"
          defaultValue={filters.q}
          placeholder="Title, author or topic"
          className={fieldClasses}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <label htmlFor="library-course" className={LABEL_CLASSES}>
          Course
        </label>
        <select
          id="library-course"
          name="course"
          defaultValue={filters.course ?? ""}
          className={fieldClasses}
        >
          <option value="">All courses</option>
          {courses.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.title}
            </option>
          ))}
        </select>
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <label htmlFor="library-level" className={LABEL_CLASSES}>
          Level
        </label>
        <select
          id="library-level"
          name="level"
          defaultValue={filters.level ?? ""}
          className={fieldClasses}
        >
          <option value="">All levels</option>
          {READING_LEVELS.map((level) => (
            <option key={level} value={level}>
              {LEVEL_LABELS[level]}
            </option>
          ))}
        </select>
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <label htmlFor="library-kind" className={LABEL_CLASSES}>
          Kind
        </label>
        <select
          id="library-kind"
          name="kind"
          defaultValue={filters.kind ?? ""}
          className={fieldClasses}
        >
          <option value="">All kinds</option>
          {READING_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {KIND_LABELS[kind]}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-1">
        <Button type="submit">Apply</Button>
        {active ? (
          <Link href="/library" className={buttonClasses("ghost")}>
            Clear
          </Link>
        ) : null}
      </div>
    </Form>
  );
}

function Work({
  work,
  course,
  id,
}: {
  work: LibraryReadingDto;
  course: LibraryCourseDto;
  id: string;
}) {
  return (
    <article aria-labelledby={id} className="flex flex-col gap-3 rounded-xl bg-surface p-5">
      <ReadingTitle {...work} id={id} />
      <div className="flex flex-col gap-2">
        <p id={`${id}-cited`} className="text-sm font-semibold text-fg-muted">
          Cited in
        </p>
        <ul aria-labelledby={`${id}-cited`} className="flex flex-col gap-3">
          {work.citations.map((c) => (
            <li key={c.lessonSlug} className="flex flex-col gap-1 text-sm">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <Link
                  href={`/learn/${course.slug}/${c.lessonSlug}`}
                  className="rounded-sm font-medium text-accent underline underline-offset-3 hover:text-accent-hover"
                >
                  {c.lessonTitle}
                </Link>
                <Badge>{LEVEL_LABELS[c.level]}</Badge>
              </p>
              <p className="break-words text-fg-muted">
                {c.where}. {c.why}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}

/** A course's readings, one block per topic. */
function CourseReadings({ course }: { course: LibraryCourseDto }) {
  const id = `library-${course.slug}`;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-6">
      <h2 id={id} className="text-2xl font-extrabold tracking-[-0.03em]">
        {course.title}
      </h2>
      {topicsOf(course).map((topic) => (
        <section
          key={topic.slug}
          aria-labelledby={`${id}-${topic.slug}`}
          className="flex flex-col gap-3"
        >
          <h3 id={`${id}-${topic.slug}`} className="text-base font-medium text-fg-muted">
            {topic.title}
          </h3>
          <ul className="flex flex-col gap-4">
            {topic.readings.map((work, index) => (
              <li key={workKey(work)}>
                <Work work={work} course={course} id={`${id}-${topic.slug}-work-${index}`} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}

/** Every reading the lessons recommend, by course and topic, filtered by the URL's query. */
export function Library({ library }: { library: LibraryCourseDto[] }) {
  const search = useUrlSearch();
  const filters = parseLibraryFilters(
    Object.fromEntries(search),
    library.map((c) => c.slug),
  );
  const courses = filterLibrary(library, filters);
  const total = countWorks(library);
  const shown = countWorks(courses);
  return (
    <>
      {/* The fields keep their own values, so a new set of filters needs new fields: without the
          key, Clear would empty the list's filters and leave the form's selections. */}
      <Filters key={JSON.stringify(filters)} filters={filters} courses={library} />
      <p className="text-sm text-fg-muted tabular-nums">
        {shown === total
          ? `${total} ${total === 1 ? "reading" : "readings"}`
          : `Showing ${shown} of ${total} readings`}
      </p>
      {shown > 0 ? (
        <div className="flex flex-col gap-12">
          {courses.map((course) => (
            <CourseReadings key={course.slug} course={course} />
          ))}
        </div>
      ) : (
        <EmptyState
          title={total === 0 ? "No readings yet" : "No reading matches these filters"}
          description={
            total === 0
              ? "Lessons will list books and papers here as they gain them."
              : "Try fewer filters or a shorter search."
          }
          action={
            total === 0 ? null : (
              <Link href="/library" className={buttonClasses("secondary")}>
                Clear filters
              </Link>
            )
          }
        />
      )}
    </>
  );
}
