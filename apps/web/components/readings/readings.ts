import {
  READING_KINDS,
  READING_LEVELS,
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

export function parseLibraryFilters(params: SearchParams): LibraryFilters {
  const course = first(params.course).trim();
  return {
    course: course === "" ? null : course,
    level: oneOf(READING_LEVELS, first(params.level)),
    kind: oneOf(READING_KINDS, first(params.kind)),
    q: first(params.q).trim(),
  };
}

const normalise = (text: string) => text.toLowerCase().split(/\s+/).filter(Boolean).join(" ");

/**
 * The works that match every filter. Course and level must hold for the same citation (a work
 * cited as advanced in one course is not an introductory reading of another), and the search
 * matches the title, an author, the year, or what a citing lesson says about it.
 */
export function filterLibrary(
  works: LibraryReadingDto[],
  filters: LibraryFilters,
): LibraryReadingDto[] {
  const query = normalise(filters.q);
  return works.filter((work) => {
    if (filters.kind && work.kind !== filters.kind) return false;
    const cited = work.citations.some(
      (c) =>
        (!filters.course || c.courseSlug === filters.course) &&
        (!filters.level || c.level === filters.level),
    );
    if (!cited) return false;
    if (!query) return true;
    const haystack = [
      work.title,
      ...work.authors,
      String(work.year),
      ...work.citations.flatMap((c) => [c.where, c.why, c.lessonTitle]),
    ];
    return haystack.some((text) => normalise(text).includes(query));
  });
}

/** The courses that cite any reading, in the library's order, for the course filter. */
export function citingCourses(works: LibraryReadingDto[]): { slug: string; title: string }[] {
  const courses = new Map<string, string>();
  for (const work of works) {
    for (const c of work.citations) {
      if (!courses.has(c.courseSlug)) courses.set(c.courseSlug, c.courseTitle);
    }
  }
  return [...courses].map(([slug, title]) => ({ slug, title }));
}
