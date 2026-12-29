import type { ProblemSummaryDto } from "@tensordojo/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchProblems,
  listForVisitor,
  readCatalogue,
  type StaticCatalogue,
} from "./static-catalogue";

const problem = (
  slug: string,
  difficulty: ProblemSummaryDto["difficulty"] = "easy",
  tags: string[] = [],
): ProblemSummaryDto => ({
  slug,
  title: `The ${slug.toUpperCase()} problem`,
  difficulty,
  tags,
  isPremium: false,
  solved: false,
});

afterEach(() => vi.unstubAllGlobals());

describe("listForVisitor", () => {
  const catalogue: StaticCatalogue = {
    problems: [
      { summary: problem("relu", "easy", ["metrics"]), company: null },
      { summary: problem("auc", "medium", ["metrics"]), company: "Netflix" },
      { summary: problem("kv-cache", "medium", ["llm"]), company: "Netflix" },
    ],
    tags: [],
    companies: [],
  };
  const slugs = (filters: Partial<Parameters<typeof listForVisitor>[1]>) =>
    listForVisitor(catalogue, { page: 1, ...filters }).items.map((p) => p.slug);

  // Catches: a visitor's filters answering otherwise than the API does for a learner's.
  it("filters by topic, company and words, as the API does", () => {
    expect(slugs({})).toEqual(["relu", "auc", "kv-cache"]);
    expect(slugs({ tag: "metrics", company: "Netflix" })).toEqual(["auc"]);
    expect(slugs({ q: "RELU prob" })).toEqual(["relu"]);
    expect(slugs({ q: "kv-" })).toEqual(["kv-cache"]);
    expect(slugs({ q: "%" })).toEqual([]);
    // Nobody to have solved anything.
    expect(slugs({ status: "solved" })).toHaveLength(3);
  });

  // Catches: the difficulty buttons losing their totals once one of them is chosen.
  it("counts every difficulty of what the other filters leave", () => {
    const list = listForVisitor(catalogue, { page: 1, difficulty: "easy", tag: "metrics" });
    expect(list.total).toBe(1);
    expect(list.counts).toEqual({ easy: 1, medium: 1, hard: 0, solved: 0 });
  });

  it("cuts the list into the API's pages", () => {
    const many = Array.from({ length: 120 }, (_, i) => ({
      summary: problem(`p${i}`),
      company: null,
    }));
    const page = (n: number) => listForVisitor({ ...catalogue, problems: many }, { page: n });
    expect(page(3)).toMatchObject({ page: 3, pageSize: 50, total: 120 });
    expect(page(3).items.map((p) => p.slug)).toEqual(many.slice(100).map((p) => p.summary.slug));
    expect(page(4).items).toEqual([]);
  });
});

describe("reading the whole catalogue", () => {
  const all = Array.from({ length: 230 }, (_, i) => problem(`p${i}`));

  function stubApi() {
    vi.stubGlobal("fetch", async (input: string) => {
      const { pathname, searchParams } = new URL(input);
      const reply = () => {
        if (pathname === "/api/tags") return [];
        if (pathname === "/api/companies") return [{ name: "R&D Co", problemCount: 1 }];
        const mine = searchParams.has("company") ? all.slice(7, 8) : all;
        const [page, size] = [
          Number(searchParams.get("page")),
          Number(searchParams.get("pageSize")),
        ];
        return { items: mine.slice((page - 1) * size, page * size), total: mine.length };
      };
      return Response.json({ status: "success", data: reply() });
    });
  }

  // Catches: problems past the API's first page missing from the site.
  it("reads every page, in order", async () => {
    stubApi();
    expect((await fetchProblems()).map((p) => p.slug)).toEqual(all.map((p) => p.slug));
  });

  it("notes which company a problem is from", async () => {
    stubApi();
    const { problems } = await readCatalogue();
    const from = problems.filter((p) => p.company !== null);
    expect(from.map((p) => [p.summary.slug, p.company])).toEqual([["p7", "R&D Co"]]);
  });
});
