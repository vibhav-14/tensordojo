import type { LibraryCitationDto, LibraryReadingDto } from "@tensordojo/shared";
import { describe, expect, it } from "vitest";
import { citingCourses, filterLibrary, parseLibraryFilters, type LibraryFilters } from "./readings";

const cite = (over: Partial<LibraryCitationDto>): LibraryCitationDto => ({
  courseSlug: "maths",
  courseTitle: "Maths",
  lessonSlug: "vectors",
  lessonTitle: "Vectors",
  where: "Chapter 2",
  level: "intro",
  why: "A gentle start.",
  ...over,
});

const work = (over: Partial<LibraryReadingDto>): LibraryReadingDto => ({
  kind: "book",
  title: "A Book",
  authors: ["Ada Lovelace"],
  year: 2020,
  url: null,
  citations: [cite({})],
  ...over,
});

const MML = work({
  title: "Mathematics for Machine Learning",
  authors: ["Marc Peter Deisenroth", "A. Aldo Faisal", "Cheng Soon Ong"],
  citations: [
    cite({}),
    cite({ courseSlug: "ml", courseTitle: "ML", lessonSlug: "pca", level: "advanced" }),
  ],
});
const ADAM = work({
  kind: "paper",
  title: "Adam: A Method for Stochastic Optimization",
  authors: ["Diederik P. Kingma", "Jimmy Ba"],
  year: 2014,
  url: "https://arxiv.org/abs/1412.6980",
  citations: [
    cite({
      courseSlug: "ml",
      courseTitle: "ML",
      lessonSlug: "optimisers",
      level: "core",
      where: "ICLR 2015",
      why: "The optimiser most training loops use.",
    }),
  ],
});
const WORKS = [MML, ADAM];
const ANY: LibraryFilters = { course: null, level: null, kind: null, q: "" };
const titles = (works: LibraryReadingDto[]) => works.map((w) => w.title);

describe("library filters", () => {
  // Catches: a hand-edited or stale URL value (an unknown level, a repeated parameter) hiding
  // every reading or crashing the page instead of meaning "any".
  it.each<[string, Record<string, string | string[] | undefined>, LibraryFilters]>([
    ["no query", {}, ANY],
    [
      "every filter",
      { course: "ml", level: "core", kind: "paper", q: "  adam " },
      { course: "ml", level: "core", kind: "paper", q: "adam" },
    ],
    ["unknown level and kind", { level: "expert", kind: "podcast" }, ANY],
    ["empty values", { course: "", level: "", kind: "", q: "" }, ANY],
    ["a repeated parameter", { kind: ["paper", "book"] }, { ...ANY, kind: "paper" }],
  ])("reads %s from the URL", (_label, params, expected) => {
    expect(parseLibraryFilters(params)).toEqual(expected);
  });

  // Catches: a filter ignored, or course and level matched on different citations (MML is
  // introductory in maths and advanced in ML, so it is not an introductory ML reading).
  it.each<[string, Partial<LibraryFilters>, string[]]>([
    ["no filter", {}, titles(WORKS)],
    ["a course", { course: "ml" }, titles(WORKS)],
    ["another course", { course: "maths" }, [MML.title]],
    ["a level", { level: "core" }, [ADAM.title]],
    ["a kind", { kind: "paper" }, [ADAM.title]],
    ["course and level on one citation", { course: "ml", level: "advanced" }, [MML.title]],
    ["course and level on different citations", { course: "ml", level: "intro" }, []],
    ["an unknown course", { course: "nope" }, []],
    ["a title word, any case", { q: "MATHEMATICS" }, [MML.title]],
    ["an author", { q: "kingma" }, [ADAM.title]],
    ["the year", { q: "2014" }, [ADAM.title]],
    ["what a lesson says about it", { q: "training  loops" }, [ADAM.title]],
    ["a search and a kind together", { q: "a", kind: "book" }, [MML.title]],
  ])("filters by %s", (_label, filters, expected) => {
    expect(titles(filterLibrary(WORKS, { ...ANY, ...filters }))).toEqual(expected);
  });

  // Catches: a course listed twice in the course filter, or one that cites nothing offered.
  it("offers each citing course once, in library order", () => {
    expect(citingCourses(WORKS)).toEqual([
      { slug: "maths", title: "Maths" },
      { slug: "ml", title: "ML" },
    ]);
  });
});
