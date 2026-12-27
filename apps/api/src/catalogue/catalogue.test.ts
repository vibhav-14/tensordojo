import type { CompanyDto, ProblemDetailDto, ProblemListDto, TagDto } from "@tensordojo/shared";
import { Hono } from "hono";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { loadProblemsFromDisk, type LoadedProblem } from "../content/loader.js";
import { syncProblems } from "../content/sync.js";
import { tagName } from "../content/tag-name.js";
import { problem, solved, testCase, user, type Db } from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";
import { systemClock, type AppEnv, type SessionUser } from "../env.js";
import { catalogueRouter } from "./router.js";

// Seeding PGlite from the real content tree can be slow while the whole suite runs in parallel.
const SETUP_TIMEOUT_MS = 60_000;

const config = { webOrigin: "http://localhost:3000", exposeErrorDetails: false };

// Expectations come from the content files through this small model of the documented
// catalogue rules, so a new problem or tag needs no edit here. Tests still name the real
// problems whose properties they rely on.
const content: LoadedProblem[] = await loadProblemsFromDisk();

const DIFFICULTIES = ["easy", "medium", "hard"] as const;
const byCode = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** The documented catalogue order: difficulty, then title ignoring case, then slug. */
const catalogueOrder = (problems: LoadedProblem[]) =>
  [...problems].sort(
    (a, b) =>
      DIFFICULTIES.indexOf(a.difficulty) - DIFFICULTIES.indexOf(b.difficulty) ||
      byCode(a.title.toLowerCase(), b.title.toLowerCase()) ||
      byCode(a.slug, b.slug),
  );

const ALL_SLUGS = catalogueOrder(content).map((p) => p.slug);
const DEFAULT_PAGE_SIZE = 50;
// Alice solved these; Bob solved accuracy-score, which Alice must not see.
const ALICE_SOLVED: ReadonlySet<string> = new Set(["sigmoid", "stable-softmax"]);

interface Filter {
  difficulty?: (typeof DIFFICULTIES)[number];
  tag?: string;
  company?: string;
  q?: string;
  status?: "solved" | "unsolved";
}

/**
 * The list a filter should return and its counts. Tag, company, search and status narrow the counts;
 * difficulty narrows only the items, so the difficulty tabs keep their totals.
 */
function expectedList(filter: Filter, solvedSlugs: ReadonlySet<string> = new Set()) {
  const q = filter.q?.trim().toLowerCase();
  const pool = catalogueOrder(content).filter(
    (p) =>
      (!filter.tag || p.tags.includes(filter.tag)) &&
      (!filter.company || p.company === filter.company) &&
      (!q || p.title.toLowerCase().includes(q) || p.slug.includes(q)) &&
      (!filter.status || (filter.status === "solved") === solvedSlugs.has(p.slug)),
  );
  const ofDifficulty = (d: string) => pool.filter((p) => p.difficulty === d).length;
  return {
    slugs: pool
      .filter((p) => !filter.difficulty || p.difficulty === filter.difficulty)
      .map((p) => p.slug),
    counts: {
      easy: ofDifficulty("easy"),
      medium: ofDifficulty("medium"),
      hard: ofDifficulty("hard"),
      solved: pool.filter((p) => solvedSlugs.has(p.slug)).length,
    },
  };
}

/** Every tag the given problems use, with how many use it, sorted by name. */
function expectedTags(problems: LoadedProblem[]): TagDto[] {
  const counts = new Map<string, number>();
  for (const p of problems) for (const s of p.tags) counts.set(s, (counts.get(s) ?? 0) + 1);
  return [...counts]
    .map(([slug, problemCount]) => ({ slug, name: tagName(slug), problemCount }))
    .sort((a, b) => byCode(a.name, b.name) || byCode(a.slug, b.slug));
}

const ALL_TAGS = expectedTags(content);

/** Every company the given problems name, with its number of problems, sorted ignoring case. */
function expectedCompanies(problems: LoadedProblem[]): CompanyDto[] {
  const names = problems.flatMap((p) => (p.company === null ? [] : [p.company]));
  return [...new Set(names)]
    .map((name) => ({ name, problemCount: names.filter((n) => n === name).length }))
    .sort((a, b) => byCode(a.name.toLowerCase(), b.name.toLowerCase()));
}

/** The slugs either side of `slug` in a catalogue order. */
function around(order: string[], slug: string) {
  const i = order.indexOf(slug);
  return { prevSlug: order[i - 1] ?? null, nextSlug: order[i + 1] ?? null };
}

function sessionUser(id: string): SessionUser {
  return { id, email: `${id}@example.com`, name: id, username: id, plan: "free" };
}

/** The catalogue routes behind a stand-in for the auth slice's session middleware. */
function appAs(db: Db, viewer: SessionUser) {
  const app = new Hono<AppEnv>();
  app.use("/api/*", async (c, next) => {
    c.set("db", db);
    c.set("user", viewer);
    c.set("clock", systemClock);
    await next();
  });
  app.route("/api", catalogueRouter);
  return app;
}

type Requester = { request: (path: string) => Response | Promise<Response> };

async function getData<T>(app: Requester, path: string): Promise<T> {
  const res = await app.request(path);
  expect(res.status, `${path} status`).toBe(200);
  const body = (await res.json()) as { status: string; data: T };
  expect(body.status).toBe("success");
  return body.data;
}

const slugsOf = (list: ProblemListDto) => list.items.map((i) => i.slug);

/**
 * Every page of `/api/problems?<query>` at the largest page size, joined. Tests that compare
 * a whole filtered list use this so they keep working as the catalogue grows past one page.
 */
async function listAll(
  app: Requester,
  query: string,
): Promise<{ slugs: string[]; items: ProblemListDto["items"]; first: ProblemListDto }> {
  const pages: ProblemListDto[] = [];
  for (let page = 1; ; page++) {
    const sep = query ? "&" : "";
    const list = await getData<ProblemListDto>(
      app,
      `/api/problems?${query}${sep}page=${page}&pageSize=100`,
    );
    pages.push(list);
    if (page * 100 >= list.total) break;
  }
  const items = pages.flatMap((list) => list.items);
  return { slugs: items.map((i) => i.slug), items, first: pages[0]! };
}

let t: TestDb;
let anonymous: Requester;
let alice: Requester;

beforeAll(async () => {
  t = await createTestDb();
  await syncProblems(t.db, content);
  await t.db.insert(user).values([
    { id: "alice", name: "Alice", email: "alice@example.com" },
    { id: "bob", name: "Bob", email: "bob@example.com" },
  ]);
  const ids = new Map((await t.db.select().from(problem)).map((p) => [p.slug, p.id]));
  await t.db
    .insert(solved)
    .values([
      ...[...ALICE_SOLVED].map((slug) => ({ userId: "alice", problemId: ids.get(slug)! })),
      { userId: "bob", problemId: ids.get("accuracy-score")! },
    ]);
  // Anonymous requests go through the real app, so the router mount in app.ts is covered.
  anonymous = createApp(config, { db: t.db });
  alice = appAs(t.db, sessionUser("alice"));
}, SETUP_TIMEOUT_MS);

afterAll(async () => {
  await t?.close();
});

describe("GET /api/problems", () => {
  // Catches: wrong default page size, ordering, archived/hidden filtering or count arithmetic.
  it("lists every problem in catalogue order with per-difficulty counts", async () => {
    const list = await getData<ProblemListDto>(anonymous, "/api/problems");
    expect(slugsOf(list)).toEqual(ALL_SLUGS.slice(0, DEFAULT_PAGE_SIZE));
    expect(list).toMatchObject({
      page: 1,
      pageSize: DEFAULT_PAGE_SIZE,
      total: ALL_SLUGS.length,
      counts: expectedList({}).counts,
    });
    const { items } = await listAll(anonymous, "");
    expect(items.find((i) => i.slug === "stable-softmax")).toEqual({
      slug: "stable-softmax",
      title: "Numerically Stable Softmax",
      difficulty: "medium",
      tags: ["activation-functions", "neural-networks", "probability"],
      isPremium: false,
      solved: false,
    });
  });

  // Catches: a filter ignored, applied to the counts when it should not be (difficulty) or not
  // applied when it should (tag, q), or a case-sensitive or title-only search. Each row names
  // real problems the filter must keep, so the expected list cannot be empty by accident.
  it.each<{ query: string; filter: Filter; keeps: string[] }>([
    { query: "difficulty=medium", filter: { difficulty: "medium" }, keeps: ["stable-softmax"] },
    { query: "difficulty=hard", filter: { difficulty: "hard" }, keeps: [] },
    {
      query: "tag=probability",
      filter: { tag: "probability" },
      keeps: ["binary-cross-entropy", "stable-softmax"],
    },
    { query: "tag=no-such-tag", filter: { tag: "no-such-tag" }, keeps: [] },
    { query: "company=NVIDIA", filter: { company: "NVIDIA" }, keeps: ["knorm-press"] },
    { query: "company=nvidia", filter: { company: "nvidia" }, keeps: [] },
    {
      query: "company=Netflix&tag=system-design",
      filter: { company: "Netflix", tag: "system-design" },
      keeps: ["vegas-limit"],
    },
    { query: "q=soft", filter: { q: "soft" }, keeps: ["stable-softmax"] },
    { query: "q=SIGMOID", filter: { q: "SIGMOID" }, keeps: ["sigmoid"] },
    // Only the slug contains "gd-step", so this proves search reads slugs as well as titles.
    { query: "q=gd-step", filter: { q: "gd-step" }, keeps: ["linear-regression-gd-step"] },
    { query: "q=%20%20soft%20%20", filter: { q: "  soft  " }, keeps: ["stable-softmax"] },
    {
      query: "difficulty=easy&tag=metrics",
      filter: { difficulty: "easy", tag: "metrics" },
      keeps: ["accuracy-score", "mean-squared-error"],
    },
    {
      query: "difficulty=medium&q=soft",
      filter: { difficulty: "medium", q: "soft" },
      keeps: ["stable-softmax"],
    },
    { query: "difficulty=&tag=&company=&q=&status=", filter: {}, keeps: ALL_SLUGS },
  ])("filters by $query", async ({ query, filter, keeps }) => {
    const { slugs, counts } = expectedList(filter);
    expect(slugs).toEqual(expect.arrayContaining(keeps));
    const all = await listAll(anonymous, query);
    expect(all.slugs).toEqual(slugs);
    expect(all.first.counts).toEqual(counts);
    expect(all.first.total).toBe(slugs.length);
  });

  // Catches: an off-by-one offset, overlapping pages, or a total that shrinks past the end.
  const PAGE_SIZE = 4;
  const lastPage = Math.ceil(ALL_SLUGS.length / PAGE_SIZE);
  it.each([1, lastPage, lastPage + 1])(
    `returns page %i of size ${PAGE_SIZE} with the full total`,
    async (page) => {
      const list = await getData<ProblemListDto>(
        anonymous,
        `/api/problems?page=${page}&pageSize=${PAGE_SIZE}`,
      );
      expect(slugsOf(list)).toEqual(ALL_SLUGS.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE));
      expect(list).toMatchObject({ page, pageSize: PAGE_SIZE, total: ALL_SLUGS.length });
    },
  );

  // Catches: unescaped LIKE wildcards, where "%" or "_" would match every problem.
  it.each(["%25", "_", "%5C", "soft%25max"])("treats q=%s literally", async (q) => {
    const list = await getData<ProblemListDto>(anonymous, `/api/problems?q=${q}`);
    expect(list.items).toEqual([]);
    expect(list.total).toBe(0);
  });

  // Catches: an anonymous status filter erroring or emptying the list.
  it("ignores status for an anonymous caller", async () => {
    const list = await getData<ProblemListDto>(anonymous, "/api/problems?status=solved");
    expect(slugsOf(list)).toEqual(expectedList({}).slugs.slice(0, DEFAULT_PAGE_SIZE));
  });

  // Catches: solved flags read for the wrong user, or not at all.
  it("marks the signed-in user's solved problems and counts them", async () => {
    const all = await listAll(alice, "");
    expect(all.items.filter((i) => i.solved).map((i) => i.slug)).toEqual(
      ALL_SLUGS.filter((s) => ALICE_SOLVED.has(s)),
    );
    expect(all.first.counts).toEqual(expectedList({}, ALICE_SOLVED).counts);
  });

  // Catches: status inverted, or the solved count computed over the wrong set.
  it.each<{ query: string; filter: Filter; keeps: string[] }>([
    { query: "status=solved", filter: { status: "solved" }, keeps: [...ALICE_SOLVED] },
    { query: "status=unsolved", filter: { status: "unsolved" }, keeps: ["accuracy-score"] },
    {
      query: "status=solved&difficulty=easy",
      filter: { status: "solved", difficulty: "easy" },
      keeps: ["sigmoid"],
    },
    {
      query: "tag=probability",
      filter: { tag: "probability" },
      keeps: ["binary-cross-entropy", "stable-softmax"],
    },
  ])("filters a signed-in user's list by $query", async ({ query, filter, keeps }) => {
    const { slugs, counts } = expectedList(filter, ALICE_SOLVED);
    expect(slugs).toEqual(expect.arrayContaining(keeps));
    const all = await listAll(alice, query);
    expect(all.slugs).toEqual(slugs);
    expect(all.first.counts).toEqual(counts);
    expect(all.first.total).toBe(slugs.length);
  });

  // Catches: a bad parameter reaching SQL, or a 500 / non-envelope reply instead of a 400.
  it.each([
    { query: "page=0", field: "page" },
    { query: "page=abc", field: "page" },
    { query: "page=1.5", field: "page" },
    { query: "page=10001", field: "page" },
    { query: "page=1e300", field: "page" },
    { query: "pageSize=101", field: "pageSize" },
    { query: "pageSize=0", field: "pageSize" },
    { query: "difficulty=extreme", field: "difficulty" },
    { query: "tag=Not%20A%20Slug", field: "tag" },
    { query: `q=${"x".repeat(101)}`, field: "q" },
    { query: "status=done", field: "status" },
    { query: "q=soft%00max", field: "q" },
    { query: `company=${"x".repeat(41)}`, field: "company" },
    { query: "company=Net%00flix", field: "company" },
  ])("rejects $query with a VALIDATION envelope naming $field", async ({ query, field }) => {
    const res = await anonymous.request(`/api/problems?${query}`);
    expect(res.status).toBe(400);
    const body = (await res.json()) as { status: string; code: string; message: string };
    expect(body).toEqual({ status: "error", code: "VALIDATION", message: expect.any(String) });
    expect(body.message).toMatch(new RegExp(`^Invalid query: ${field}: `));
  });
});

describe("GET /api/problems/:slug", () => {
  // Catches: a field mapped from the wrong column, cases out of order, hidden cases included,
  // or prev/next not following the list order.
  it("returns the problem as written in content/problems", async () => {
    const source = content.find((p) => p.slug === "stable-softmax")!;
    const detail = await getData<ProblemDetailDto>(anonymous, "/api/problems/stable-softmax");
    expect(detail).toEqual({
      kind: "function",
      runsIn: "browser",
      slug: "stable-softmax",
      title: source.title,
      difficulty: "medium",
      tags: ALL_TAGS.filter((tag) => source.tags.includes(tag.slug)),
      isPremium: false,
      statementMd: source.statementMd,
      starterCode: source.starterCode,
      visualizationKey: "softmax-temperature",
      functionName: "stable_softmax",
      parameters: source.functionMetadata!.parameters,
      returns: source.functionMetadata!.returns,
      publicTestCases: source.testCases
        .filter((c) => c.isPublic)
        .map((c) => ({ id: c.key, name: c.name, inputs: c.inputs })),
      related: [
        { slug: "sigmoid", title: "Sigmoid Activation", difficulty: "easy" },
        { slug: "binary-cross-entropy", title: "Binary Cross-Entropy Loss", difficulty: "medium" },
      ],
      // Only problems are synced here, so no notation entry exists to resolve; notes.test.ts
      // covers the symbols a problem explains.
      notation: [],
      solved: false,
      ...around(ALL_SLUGS, "stable-softmax"),
    });
    expect(detail.publicTestCases.map((c) => c.id)).toEqual(["test-1", "test-2", "test-3"]);
  });

  // Catches: lag/lead wrapping around or reading past the ends of the catalogue.
  it.each([
    { slug: ALL_SLUGS[0]!, prevSlug: null, nextSlug: ALL_SLUGS[1] },
    { slug: ALL_SLUGS.at(-1)!, prevSlug: ALL_SLUGS.at(-2), nextSlug: null },
  ])("gives $slug prev $prevSlug and next $nextSlug", async ({ slug, prevSlug, nextSlug }) => {
    const detail = await getData<ProblemDetailDto>(anonymous, `/api/problems/${slug}`);
    expect({ prevSlug: detail.prevSlug, nextSlug: detail.nextSlug }).toEqual({
      prevSlug,
      nextSlug,
    });
  });

  // Catches: the visualisation key dropped between the content row and the response, or a
  // problem without one answering with a stale or empty-string key instead of null.
  it.each([
    { slug: "sigmoid", key: "activation-explorer" },
    { slug: "leaky-relu", key: "activation-explorer" },
    { slug: "accuracy-score", key: null },
  ])("serves $slug's visualization key $key from content", async ({ slug, key }) => {
    expect(content.find((p) => p.slug === slug)?.visualizationKey).toBe(key);
    const detail = await getData<ProblemDetailDto>(anonymous, `/api/problems/${slug}`);
    expect(detail.visualizationKey).toBe(key);
  });

  // Catches: the detail page never showing a problem as solved.
  it("reports solved for the signed-in user", async () => {
    expect((await getData<ProblemDetailDto>(alice, "/api/problems/sigmoid")).solved).toBe(true);
    expect((await getData<ProblemDetailDto>(alice, "/api/problems/accuracy-score")).solved).toBe(
      false,
    );
  });

  // Catches: an unknown slug answering 200 with nulls, a 500, or Hono's plain-text 404.
  it("answers an unknown slug with the NOT_FOUND envelope", async () => {
    const res = await anonymous.request("/api/problems/no-such-problem");
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      status: "error",
      code: "NOT_FOUND",
      message: "Problem not found",
    });
  });
});

describe("GET /api/tags", () => {
  // Catches: wrong counts, unsorted tags, or a missing mount.
  it("lists every tag with its problem count, sorted by name", async () => {
    expect(await getData<TagDto[]>(anonymous, "/api/tags")).toEqual(ALL_TAGS);
  });
});

describe("GET /api/companies", () => {
  // Catches: wrong counts, a null entry for problems without a company, or a missing mount.
  it("lists every company with its problem count, sorted by name", async () => {
    const companies = await getData<CompanyDto[]>(anonymous, "/api/companies");
    expect(companies.map((c) => c.name)).toEqual(expect.arrayContaining(["Meta", "Netflix"]));
    expect(companies).toEqual(expectedCompanies(content));
  });

  // Catches: "Nvidia" beside "NVIDIA", which would split one company into two filter options.
  it("spells each company one way", () => {
    const names = expectedCompanies(content).map((c) => c.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
  });
});

describe("title order", () => {
  let orderDb: TestDb;
  let app: Requester;
  const LOWERCASE = "lowercase-title";
  const withLowercase = [
    ...content,
    {
      ...content.find((p) => p.slug === "sigmoid")!,
      slug: LOWERCASE,
      title: "an unusual lowercase title",
      relatedSlugs: [],
    },
  ];

  beforeAll(async () => {
    orderDb = await createTestDb();
    // Under a byte-order ("C") collation, uppercase letters sort before every lowercase one.
    await syncProblems(orderDb.db, withLowercase);
    app = createApp(config, { db: orderDb.db });
  }, SETUP_TIMEOUT_MS);

  afterAll(async () => {
    await orderDb?.close();
  });

  // Catches: the list and prev/next ordering titles by case (and so by database collation).
  it("ignores letter case in the list and in prev/next", async () => {
    const easy = catalogueOrder(withLowercase.filter((p) => p.difficulty === "easy"));
    // The case only matters if a capitalised title sorts after the lowercase one.
    expect(easy.slice(easy.findIndex((p) => p.slug === LOWERCASE)).map((p) => p.title)).toEqual(
      expect.arrayContaining(["Sigmoid Activation"]),
    );
    const all = await listAll(app, "difficulty=easy");
    expect(all.slugs).toEqual(easy.map((p) => p.slug));
    const detail = await getData<ProblemDetailDto>(app, `/api/problems/${LOWERCASE}`);
    expect({ prevSlug: detail.prevSlug, nextSlug: detail.nextSlug }).toEqual(
      around(
        catalogueOrder(withLowercase).map((p) => p.slug),
        LOWERCASE,
      ),
    );
  });
});

describe("archived problems", () => {
  let archivedDb: TestDb;
  let app: Requester;
  const GONE_TAG = "data-processing";
  const removed = new Set([
    "sigmoid",
    ...content.filter((p) => p.tags.includes(GONE_TAG)).map((p) => p.slug),
  ]);
  const remaining = content.filter((p) => !removed.has(p.slug));
  const remainingOrder = catalogueOrder(remaining).map((p) => p.slug);
  const relatedLeft = (slug: string) =>
    content.find((p) => p.slug === slug)!.relatedSlugs.filter((s) => !removed.has(s));

  beforeAll(async () => {
    archivedDb = await createTestDb();
    await syncProblems(archivedDb.db, content);
    // Removing a problem from the content tree archives it. Every data-processing problem goes,
    // so that tag must vanish from /api/tags as well.
    await syncProblems(archivedDb.db, remaining);
    app = createApp(config, { db: archivedDb.db });
  }, SETUP_TIMEOUT_MS);

  afterAll(async () => {
    await archivedDb?.close();
  });

  // Catches: archived problems shown in the list or counted.
  it("are left out of the list and its counts", async () => {
    expect(removed).toContain("min-max-normalize");
    const list = await getData<ProblemListDto>(app, "/api/problems");
    expect(slugsOf(list)).toEqual(remainingOrder.slice(0, DEFAULT_PAGE_SIZE));
    expect(list.total).toBe(remaining.length);
    const ofDifficulty = (d: string) => remaining.filter((p) => p.difficulty === d).length;
    expect(list.counts).toEqual({
      easy: ofDifficulty("easy"),
      medium: ofDifficulty("medium"),
      hard: ofDifficulty("hard"),
      solved: 0,
    });
  });

  // Catches: an archived problem still reachable by URL, linked as related, or used as prev/next.
  it("are not served, linked or stepped to from detail", async () => {
    expect((await app.request("/api/problems/sigmoid")).status).toBe(404);
    // Both link to sigmoid in content.
    for (const slug of ["leaky-relu", "stable-softmax"]) {
      expect(content.find((p) => p.slug === slug)!.relatedSlugs).toContain("sigmoid");
    }
    const leaky = await getData<ProblemDetailDto>(app, "/api/problems/leaky-relu");
    expect(leaky.related.map((r) => r.slug)).toEqual(relatedLeft("leaky-relu"));
    // The problem listed just before sigmoid must now step over it.
    const beforeSigmoid = around(ALL_SLUGS, "sigmoid").prevSlug!;
    expect(removed).not.toContain(beforeSigmoid);
    const before = await getData<ProblemDetailDto>(app, `/api/problems/${beforeSigmoid}`);
    expect(before.nextSlug).toBe(around(remainingOrder, beforeSigmoid).nextSlug);
    expect(before.nextSlug).not.toBe("sigmoid");
    const softmax = await getData<ProblemDetailDto>(app, "/api/problems/stable-softmax");
    expect(softmax.related.map((r) => r.slug)).toEqual(relatedLeft("stable-softmax"));
  });

  // Catches: tag counts including archived problems, or zero-count tags listed.
  it("are not counted in tags", async () => {
    const tags = await getData<TagDto[]>(app, "/api/tags");
    expect(tags.map((tag) => tag.slug)).not.toContain(GONE_TAG);
    expect(tags).toEqual(expectedTags(remaining));
  });

  // Catches: a company whose only problems are archived still offered as a filter.
  it("are not counted in companies", async () => {
    const companies = await getData<CompanyDto[]>(app, "/api/companies");
    expect(companies).toEqual(expectedCompanies(remaining));
  });
});

/** Every string leaf of a JSON value, so text inside escaped JSON strings is searched raw too. */
function stringLeaves(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (typeof value !== "object" || value === null) return [];
  return Object.values(value).flatMap(stringLeaves);
}

const searchable = (values: unknown[]) =>
  [...values.map((v) => JSON.stringify(v)), ...values.flatMap(stringLeaves)].join("\n");

// Shorter fragments (0.5, [1], true) occur by coincidence in any statement.
const MIN_FORBIDDEN_LENGTH = 6;

const keysOf = (value: object) => Object.keys(value).sort();

describe("secrecy", () => {
  // Catches: any response carrying a hidden case's inputs, an expected value or a line of the
  // reference solution, through a new field, a careless select or a mapper that spreads a row.
  it("no list, detail or tags response contains hidden inputs, expected values or solutions", async () => {
    const problems = await t.db.select().from(problem);
    const cases = await t.db.select().from(testCase);
    const list = await getData<ProblemListDto>(alice, "/api/problems");
    const tags = await getData<TagDto[]>(alice, "/api/tags");

    expect(searchable([list, tags])).not.toMatch(/"expected"|referenceSolution|"isPublic"/);
    for (const p of problems) {
      const own = cases.filter((c) => c.problemId === p.id);
      // What this problem may legitimately show, read straight from the database, so a
      // coincidence with its own public text (an example output in the statement) is not a
      // leak. Per problem, so another problem's public data cannot excuse a leak here.
      const allowed = searchable([
        p.title,
        p.statementMd,
        p.starterCode,
        p.functionMetadata,
        p.program, // a program problem's starters, languages and limits
        ...own.filter((c) => c.isPublic).map((c) => c.inputs),
      ]);
      const kinds = {
        hiddenInputs: own
          .filter((c) => !c.isPublic)
          .flatMap((c) => Object.values(c.inputs).map((v) => JSON.stringify(v))),
        expected: own.map((c) => JSON.stringify(c.expected)),
        solution: p.referenceSolution.split("\n").map((line) => line.trim()),
      };
      const detail = await getData<ProblemDetailDto>(alice, `/api/problems/${p.slug}`);
      const served = searchable([detail, list, tags]);
      expect(JSON.stringify(detail)).not.toMatch(/"expected"|referenceSolution|"isPublic"/);

      for (const [kind, strings] of Object.entries(kinds)) {
        const forbidden = strings.filter(
          (s) => s.length >= MIN_FORBIDDEN_LENGTH && !allowed.includes(s),
        );
        // Each kind must have something left to look for, or this test could pass vacuously.
        expect(forbidden.length, `${p.slug}: forbidden ${kind} strings`).toBeGreaterThan(0);
        expect(
          forbidden.filter((s) => served.includes(s)),
          `${p.slug}: ${kind} served`,
        ).toEqual([]);
      }
    }
  });

  // Catches: a field added to a DTO (or a row spread into one) without anyone deciding it may
  // be public; every new key has to be added here on purpose.
  it("every DTO has exactly its documented keys", async () => {
    const tagKeys = ["name", "problemCount", "slug"];
    const list = await getData<ProblemListDto>(alice, "/api/problems");
    expect(keysOf(list)).toEqual(["counts", "items", "page", "pageSize", "total"]);
    expect(keysOf(list.counts)).toEqual(["easy", "hard", "medium", "solved"]);
    for (const item of list.items) {
      expect(keysOf(item)).toEqual(["difficulty", "isPremium", "slug", "solved", "tags", "title"]);
    }
    for (const tag of await getData<TagDto[]>(alice, "/api/tags")) {
      expect(keysOf(tag)).toEqual(tagKeys);
    }
    for (const { slug } of list.items) {
      const detail = await getData<ProblemDetailDto>(alice, `/api/problems/${slug}`);
      const common = [
        "difficulty",
        "isPremium",
        "kind",
        "nextSlug",
        "notation",
        "prevSlug",
        "publicTestCases",
        "related",
        "runsIn",
        "slug",
        "solved",
        "statementMd",
        "tags",
        "title",
        "visualizationKey",
      ];
      for (const tag of detail.tags) expect(keysOf(tag)).toEqual(tagKeys);
      for (const c of detail.publicTestCases) expect(keysOf(c)).toEqual(["id", "inputs", "name"]);
      for (const r of detail.related) expect(keysOf(r)).toEqual(["difficulty", "slug", "title"]);
      if (detail.kind === "program") {
        expect(keysOf(detail)).toEqual(
          [...common, "checker", "languages", "limits", "starterCodes"].sort(),
        );
        expect(keysOf(detail.limits)).toEqual(["memoryMb", "timeMs"]);
        expect(keysOf(detail.starterCodes)).toEqual([...detail.languages].sort());
        for (const c of detail.publicTestCases) expect(keysOf(c.inputs)).toEqual(["stdin"]);
        continue;
      }
      expect(keysOf(detail)).toEqual(
        [...common, "functionName", "parameters", "returns", "starterCode"].sort(),
      );
      for (const param of detail.parameters) {
        expect(keysOf(param)).toEqual(["description", "example", "name", "type"]);
      }
      expect(keysOf(detail.returns)).toEqual(["description", "type"]);
    }
  });
});
