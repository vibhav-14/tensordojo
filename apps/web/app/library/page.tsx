import type { Metadata } from "next";
import Link from "next/link";
import { READING_KINDS, READING_LEVELS, type LibraryReadingDto } from "@tensordojo/shared";
import { ReadingTitle } from "@/components/readings/reading-title";
import {
  citingCourses,
  filterLibrary,
  KIND_LABELS,
  LEVEL_LABELS,
  parseLibraryFilters,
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

// Rendered per request; the API's own cache headers let browsers and proxies keep the list.
function fetchLibrary(): Promise<LibraryReadingDto[]> {
  return apiFetch<LibraryReadingDto[]>("/api/library", { cache: "no-store" });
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

function Work({ work, index }: { work: LibraryReadingDto; index: number }) {
  const titleId = `library-work-${index}`;
  return (
    <article
      aria-labelledby={titleId}
      className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-5"
    >
      <ReadingTitle {...work} as="h2" id={titleId} />
      <div className="flex flex-col gap-2">
        <h3 className="font-mono text-xs tracking-wider text-fg-subtle uppercase">Cited in</h3>
        <ul className="flex flex-col gap-3">
          {work.citations.map((c) => (
            <li key={`${c.courseSlug}/${c.lessonSlug}`} className="flex flex-col gap-1 text-sm">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <Link
                  href={`/learn/${c.courseSlug}/${c.lessonSlug}`}
                  className="rounded-sm font-medium text-accent underline underline-offset-3 hover:text-accent-hover"
                >
                  {c.lessonTitle}
                </Link>
                <span className="text-fg-muted">in {c.courseTitle}</span>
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

/**
 * Every reading the lessons recommend, one entry per work, filtered by the URL's query on the
 * server. A failed fetch reaches the app's error boundary.
 */
export default async function LibraryPage({ searchParams }: PageProps<"/library">) {
  const filters = parseLibraryFilters(await searchParams);
  const works = await fetchLibrary();
  const shown = filterLibrary(works, filters);
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-10 sm:px-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Library</h1>
        <p className="max-w-2xl text-pretty text-fg-muted">
          The books, papers and course notes our lessons point to for going deeper, each with the
          lessons that cite it and the chapter to read.
        </p>
      </header>
      <Filters filters={filters} courses={citingCourses(works)} />
      <p className="text-sm text-fg-muted tabular-nums">
        {shown.length === works.length
          ? `${works.length} ${works.length === 1 ? "reading" : "readings"}`
          : `Showing ${shown.length} of ${works.length} readings`}
      </p>
      {shown.length > 0 ? (
        <ul className="flex flex-col gap-4">
          {shown.map((work, index) => (
            <li key={work.url ?? `${work.title} ${work.year}`}>
              <Work work={work} index={index} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title={works.length === 0 ? "No readings yet" : "No reading matches these filters"}
          description={
            works.length === 0
              ? "Lessons will list books and papers here as they gain them."
              : "Try fewer filters or a shorter search."
          }
          action={
            works.length === 0 ? null : (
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
