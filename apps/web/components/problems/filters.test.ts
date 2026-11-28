import { describe, expect, it } from "vitest";
import { filtersToSearch, parseFilters, toSearchParams } from "./filters";

const parse = (search: string) => parseFilters(new URLSearchParams(search));

describe("parseFilters", () => {
  // Catches: a shared link losing a filter on the way from the URL to the API.
  it("reads every filter", () => {
    expect(parse("q=soft&difficulty=medium&tag=linear-algebra&status=solved&page=2")).toEqual({
      page: 2,
      q: "soft",
      difficulty: "medium",
      tag: "linear-algebra",
      status: "solved",
    });
  });

  // Catches: a hand-edited URL turning into a 400 from the API and an error page.
  it.each([
    "page=0",
    "page=-3",
    "page=2.5",
    "page=abc",
    "difficulty=extreme",
    "tag=Not%20A%20Slug",
    "status=done",
    `tag=${"a".repeat(65)}`,
    "q=%20%20%20",
  ])("drops the invalid value in %s", (search) => {
    expect(parse(search)).toEqual({ page: 1 });
  });

  // Catches: a long pasted search reaching the API's 100-character limit and failing.
  it("trims the search text and caps it at the API limit", () => {
    expect(parse(`q=${encodeURIComponent(`  ${"a".repeat(150)}  `)}`).q).toBe("a".repeat(100));
  });
});

describe("filtersToSearch", () => {
  // Catches: equal filters producing different URLs, which splits the query cache and makes
  // the server-rendered page miss its hydrated data.
  it("writes a canonical string that parses back to the same filters", () => {
    const search = "page=3&status=unsolved&tag=metrics&difficulty=easy&q=mean+squared";
    const canonical = filtersToSearch(parse(search));
    expect(canonical).toBe("q=mean+squared&difficulty=easy&tag=metrics&status=unsolved&page=3");
    expect(filtersToSearch(parse(canonical))).toBe(canonical);
  });

  it("leaves defaults out", () => {
    expect(filtersToSearch({ page: 1 })).toBe("");
  });
});

describe("toSearchParams", () => {
  // Catches: ?tag=a&tag=b reaching the server render as the string "a,b".
  it("keeps the first value of a repeated key and skips missing ones", () => {
    const params = toSearchParams({ tag: ["metrics", "probability"], q: "soft", page: undefined });
    expect(params.toString()).toBe("tag=metrics&q=soft");
  });
});
