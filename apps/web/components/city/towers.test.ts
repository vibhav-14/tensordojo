import type { ProblemSummaryDto, TagDto } from "@tensordojo/shared";
import { describe, expect, it } from "vitest";
import { buildTowers } from "./towers";

const problem = (slug: string, tags: string[], solved = false): ProblemSummaryDto => ({
  slug,
  title: slug,
  difficulty: "easy",
  tags,
  isPremium: false,
  solved,
});

/** The tags as GET /api/tags counts them. */
const tagsOf = (problems: ProblemSummaryDto[]): TagDto[] =>
  [...new Set(problems.flatMap(({ tags }) => tags))].map((slug) => ({
    slug,
    name: slug.toUpperCase(),
    problemCount: problems.filter(({ tags }) => tags.includes(slug)).length,
  }));

const slugs = (tower: { blocks: { slug: string }[] } | undefined) =>
  tower?.blocks.map(({ slug }) => slug);

describe("buildTowers", () => {
  // Catches: a problem with two tags drawn twice, or one with a rare tag missing, either of
  // which makes "82 problems, one block each" false.
  it("gives every problem exactly one block, however it is tagged", () => {
    const problems = [
      ...Array.from({ length: 12 }, (_, i) => problem(`p${i}`, [`tag-${i}`, "common"])),
      problem("untagged", []),
      problem("rare-only", ["zebra"]),
    ];
    const towers = buildTowers(problems, tagsOf(problems));
    const placed = towers.flatMap(({ blocks }) => blocks.map(({ slug }) => slug));
    expect(placed.toSorted()).toEqual(problems.map(({ slug }) => slug).toSorted());
    expect(towers).toHaveLength(9);
    expect(towers.at(-1)).toMatchObject({ tag: null, name: "Other topics" });
    expect(slugs(towers.at(-1))).toEqual(expect.arrayContaining(["untagged", "rare-only"]));
  });

  // Catches: one broad tag taking every problem that also has a narrower topic, and its count
  // no longer matching the list its link opens.
  it("stands a problem in its most specific tower but counts it for every topic it has", () => {
    const problems = [
      problem("a", ["broad"]),
      problem("b", ["broad"]),
      problem("c", ["broad", "narrow"], true),
    ];
    const [broad, narrow] = buildTowers(problems, tagsOf(problems));
    expect(broad).toMatchObject({ tag: "broad", name: "BROAD", total: 3, solved: 1 });
    expect(slugs(broad)).toEqual(["a", "b"]);
    expect(narrow).toMatchObject({ tag: "narrow", total: 1, solved: 1 });
    expect(slugs(narrow)).toEqual(["c"]);
  });

  // Catches: the first problems a learner solves lighting blocks that nobody can see, inside or behind
  // a tower.
  it("puts solved problems at the top", () => {
    const problems = [problem("a", ["t"]), problem("b", ["t"], true), problem("c", ["t"])];
    expect(slugs(buildTowers(problems, tagsOf(problems))[0])).toEqual(["a", "c", "b"]);
  });
});
