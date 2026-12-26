import type { LibraryCitationDto, LibraryCourseDto, LibraryReadingDto } from "@tensordojo/shared";
import { describe, expect, it } from "vitest";
import {
  countWorks,
  filterLibrary,
  parseLibraryFilters,
  topicsOf,
  type LibraryFilters,
} from "./readings";

const cite = (over: Partial<LibraryCitationDto>): LibraryCitationDto => ({
  moduleSlug: "vectors",
  lessonSlug: "dot-product",
  lessonTitle: "Dot product",
  where: "Chapter 2",
  level: "intro",
  why: "A gentle start.",
  ...over,
});

const MML = {
  kind: "book" as const,
  title: "Mathematics for Machine Learning",
  authors: ["Marc Peter Deisenroth", "A. Aldo Faisal", "Cheng Soon Ong"],
  year: 2020,
  url: null,
};
const ADAM: LibraryReadingDto = {
  kind: "paper",
  title: "Adam: A Method for Stochastic Optimization",
  authors: ["Diederik P. Kingma", "Jimmy Ba"],
  year: 2015,
  url: "https://arxiv.org/abs/1412.6980",
  citations: [
    cite({
      moduleSlug: "training",
      lessonSlug: "optimisers",
      lessonTitle: "Optimisers",
      level: "core",
      where: "ICLR 2015",
      why: "The optimiser most training loops use.",
    }),
  ],
};
// Maths cites MML twice, in two topics and at two levels; ML cites it once more, and Adam.
const MATHS: LibraryCourseDto = {
  slug: "maths",
  title: "Maths",
  modules: [
    { slug: "vectors", title: "Vectors" },
    { slug: "matrices", title: "Matrices" },
  ],
  readings: [
    {
      ...MML,
      citations: [
        cite({}),
        cite({ moduleSlug: "matrices", lessonSlug: "svd", lessonTitle: "SVD", level: "core" }),
      ],
    },
  ],
};
const ML: LibraryCourseDto = {
  slug: "ml",
  title: "ML",
  modules: [
    { slug: "training", title: "Training" },
    { slug: "models", title: "Models" },
  ],
  readings: [
    ADAM,
    {
      ...MML,
      citations: [
        cite({
          moduleSlug: "models",
          lessonSlug: "pca",
          lessonTitle: "PCA",
          level: "advanced",
          why: "The full derivation.",
        }),
      ],
    },
  ],
};
const LIBRARY = [MATHS, ML];
const ANY: LibraryFilters = { course: null, level: null, kind: null, q: "" };
const lessons = (courses: LibraryCourseDto[]) =>
  courses.map((c) => [
    c.slug,
    ...c.readings.flatMap((r) => r.citations.map((x) => `${r.kind} ${x.lessonSlug}`)),
  ]);

describe("library filters", () => {
  // Catches: a hand-edited or stale URL value (an unknown course or level, a repeated parameter)
  // hiding every reading or crashing the page instead of meaning "any".
  it.each<[string, Record<string, string | string[] | undefined>, LibraryFilters]>([
    ["no query", {}, ANY],
    [
      "every filter",
      { course: "ml", level: "frontier", kind: "paper", q: "  adam " },
      { course: "ml", level: "frontier", kind: "paper", q: "adam" },
    ],
    ["unknown course, level and kind", { course: "gone", level: "expert", kind: "podcast" }, ANY],
    ["empty values", { course: "", level: "", kind: "", q: "" }, ANY],
    ["a repeated parameter", { kind: ["paper", "book"] }, { ...ANY, kind: "paper" }],
  ])("reads %s from the URL", (_label, params, expected) => {
    expect(parseLibraryFilters(params, ["maths", "ml"])).toEqual(expected);
  });

  // Catches: a filter ignored, a work kept under a course or lesson whose citation does not
  // match, or a course left with nothing still shown.
  it.each<[string, Partial<LibraryFilters>, string[][]]>([
    ["no filter", {}, lessons(LIBRARY)],
    ["a course", { course: "maths" }, [["maths", "book dot-product", "book svd"]]],
    ["a level", { level: "advanced" }, [["ml", "book pca"]]],
    [
      "a level cited in both courses",
      { level: "core" },
      [
        ["maths", "book svd"],
        ["ml", "paper optimisers"],
      ],
    ],
    ["a kind", { kind: "paper" }, [["ml", "paper optimisers"]]],
    ["course and level on different citations", { course: "ml", level: "intro" }, []],
    ["an author", { q: "kingma" }, [["ml", "paper optimisers"]]],
    ["the year", { q: "2015" }, [["ml", "paper optimisers"]]],
    [
      "a title word, any case",
      { q: "MATHEMATICS" },
      [
        ["maths", "book dot-product", "book svd"],
        ["ml", "book pca"],
      ],
    ],
    ["what a lesson says about it", { q: "full  derivation" }, [["ml", "book pca"]]],
    [
      "a search and a level together",
      { q: "ong", level: "intro" },
      [["maths", "book dot-product"]],
    ],
  ])("filters by %s", (_label, filters, expected) => {
    expect(lessons(filterLibrary(LIBRARY, { ...ANY, ...filters }))).toEqual(expected);
  });
});

describe("library topics", () => {
  const outline = (course: LibraryCourseDto) =>
    topicsOf(course).map((topic) => [topic.slug, ...topic.readings.map((r) => r.title)]);

  // Catches: a work listed under every topic that cites it, topics out of course order, or an
  // empty topic heading.
  it("lists each work once, under the first topic citing it, in course order", () => {
    expect(outline(MATHS)).toEqual([["vectors", MML.title]]);
    expect(outline(ML)).toEqual([
      ["training", ADAM.title],
      ["models", MML.title],
    ]);
  });

  // Catches: a filtered work filed under a topic none of its remaining lessons belong to.
  it("moves a work to the first topic still citing it after filtering", () => {
    const [maths] = filterLibrary([MATHS], { ...ANY, level: "core" });
    expect(outline(maths!)).toEqual([["matrices", MML.title]]);
  });

  // Catches: the page's count including a work once per course.
  it("counts a work cited in two courses once", () => {
    expect(countWorks(LIBRARY)).toBe(2);
  });
});
