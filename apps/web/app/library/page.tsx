import type { Metadata } from "next";
import Link from "next/link";
import {
  READING_KINDS,
  READING_LEVELS,
  type LibraryCourseDto,
  type LibraryReadingDto,
} from "@tensordojo/shared";
import { ReadingTitle } from "@/components/readings/reading-title";
import {
  countWorks,
  filterLibrary,
  KIND_LABELS,
  LEVEL_LABELS,
  parseLibraryFilters,
  topicsOf,
  workKey,
  type LibraryFilters,
} from "@/components/readings/readings";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { fieldClasses } from "@/components/ui/input";
import { apiFetch } from "@/lib/api";

export const metadata: Metadata = {
  title: "Library",
  description:
    "The books, papers and course notes TensorDojo lessons recommend, with the lessons that cite each one.",
};

// Rendered per request on the server, so every view asks the API for the current list.
function fetchLibrary(): Promise<LibraryCourseDto[]> {
  return apiFetch<LibraryCourseDto[]>("/api/library", { cache: "no-store" });
}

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
    // A plain GET form: the filters live in the URL, so a filtered view can be shared.
    <form
      method="get"
      action="/library"
      role="search"
      aria-label="Filter readings"
      className="grid gap-4 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto] lg:items-end"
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
    </form>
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
    <article
      aria-labelledby={id}
      className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-5"
    >
      <ReadingTitle {...work} id={id} />
      <div className="flex flex-col gap-2">
        <p id={`${id}-cited`} className="font-mono text-xs tracking-wider text-fg-subtle uppercase">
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
      <h2 id={id} className="text-xl font-semibold tracking-tight">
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

/**
 * Every reading the lessons recommend, by course and topic, filtered by the URL's query on the
 * server. A failed fetch reaches the app's error boundary.
 */
export default async function LibraryPage({ searchParams }: PageProps<"/library">) {
  // Read first: this is what tells Next.js to render per request, not call the API at build time.
  const query = await searchParams;
  const library = await fetchLibrary();
  const filters = parseLibraryFilters(
    query,
    library.map((c) => c.slug),
  );
  const courses = filterLibrary(library, filters);
  const total = countWorks(library);
  const shown = countWorks(courses);
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-10 sm:px-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Library</h1>
        <p className="max-w-2xl text-pretty text-fg-muted">
          The books, papers and course notes our lessons point to for going deeper, each with the
          lessons that cite it and the chapter to read.
        </p>
      </header>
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
    </div>
  );
}
