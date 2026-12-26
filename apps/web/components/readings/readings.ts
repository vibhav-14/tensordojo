import {
  READING_KINDS,
  READING_LEVELS,
  type LibraryCitationDto,
  type LibraryCourseDto,
  type LibraryReadingDto,
  type ReadingDto,
  type ReadingKind,
  type ReadingLevel,
} from "@tensordojo/shared";

export const KIND_LABELS: Record<ReadingKind, string> = {
  book: "Book",
  paper: "Paper",
  notes: "Notes",
  video: "Video",
};

export const LEVEL_LABELS: Record<ReadingLevel, string> = {
  intro: "Introductory",
  core: "Core",
  advanced: "Advanced",
  frontier: "Frontier",
};

/** "A", "A and B", "A, B and C": authors as a reader would write them. */
export function authorList(authors: string[]): string {
  if (authors.length <= 1) return authors.join("");
  return `${authors.slice(0, -1).join(", ")} and ${authors.at(-1)}`;
}

/** Readings grouped by level, easiest first, keeping the lesson's order within a level. */
export function groupByLevel(readings: ReadingDto[]): [ReadingLevel, ReadingDto[]][] {
  return READING_LEVELS.map(
    (level) => [level, readings.filter((r) => r.level === level)] as [ReadingLevel, ReadingDto[]],
  ).filter(([, group]) => group.length > 0);
}

/** The library's filters as the page URL carries them; an unknown value means "any". */
export interface LibraryFilters {
  course: string | null;
  level: ReadingLevel | null;
  kind: ReadingKind | null;
  q: string;
}

type SearchParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value) ?? "";
const oneOf = <T extends string>(values: readonly T[], value: string): T | null =>
  (values as readonly string[]).includes(value) ? (value as T) : null;

/** Reads the filters from the page's query; `courses` are the slugs the course filter offers. */
export function parseLibraryFilters(
  params: SearchParams,
  courses: readonly string[],
): LibraryFilters {
  return {
    course: oneOf(courses, first(params.course)),
    level: oneOf(READING_LEVELS, first(params.level)),
    kind: oneOf(READING_KINDS, first(params.kind)),
    q: first(params.q).trim(),
  };
}

const topicTitle = (course: LibraryCourseDto, { moduleSlug }: LibraryCitationDto) =>
  course.modules.find((m) => m.slug === moduleSlug)?.title ?? "";
const normalise = (text: string) => text.toLowerCase().split(/\s+/).filter(Boolean).join(" ");

/**
 * The library with only the citations that match every filter, and only the works and courses
 * that still have one. The search matches the work's title, an author or the year, or a citing
 * lesson, its topic, or what it says about the work.
 */
export function filterLibrary(
  courses: LibraryCourseDto[],
  filters: LibraryFilters,
): LibraryCourseDto[] {
  const query = normalise(filters.q);
  const found = (texts: string[]) => texts.some((text) => normalise(text).includes(query));
  return courses
    .filter((c) => !filters.course || c.slug === filters.course)
    .map((c) => ({
      ...c,
      readings: c.readings
        .filter((work) => !filters.kind || work.kind === filters.kind)
        .map((work) => {
          const workFound = found([work.title, ...work.authors, String(work.year)]);
          const citations = work.citations.filter(
            (x) =>
              (!filters.level || x.level === filters.level) &&
              (workFound || found([x.where, x.why, x.lessonTitle, topicTitle(c, x)])),
          );
          return { ...work, citations };
        })
        .filter((work) => work.citations.length > 0),
    }))
    .filter((c) => c.readings.length > 0);
}

export interface LibraryTopic {
  slug: string;
  title: string;
  readings: LibraryReadingDto[];
}

/**
 * A course's works by topic, in course order. A work is listed under every topic citing it, with
 * that topic's citations only; a topic with none is left out.
 */
export function topicsOf(course: LibraryCourseDto): LibraryTopic[] {
  return course.modules
    .map((m) => ({
      ...m,
      readings: course.readings
        .map((work) => ({
          ...work,
          citations: work.citations.filter((c) => c.moduleSlug === m.slug),
        }))
        .filter((work) => work.citations.length > 0),
    }))
    .filter((topic) => topic.readings.length > 0);
}

/** A work's identity on the page: the API has already merged works by the same rule. */
export const workKey = (work: LibraryReadingDto) => work.url ?? `${work.title} ${work.year}`;

/** How many different works the courses cite; one cited in two courses counts once. */
export function countWorks(courses: LibraryCourseDto[]): number {
  return new Set(courses.flatMap((c) => c.readings.map(workKey))).size;
}
