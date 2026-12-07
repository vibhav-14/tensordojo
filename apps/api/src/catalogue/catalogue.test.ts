import type { ProblemDetailDto, ProblemListDto, TagDto } from "@tensordojo/shared";
import { Hono } from "hono";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { loadProblemsFromDisk, type LoadedProblem } from "../content/loader.js";
import { syncProblems } from "../content/sync.js";
import { problem, solved, testCase, user, type Db } from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";
import type { AppEnv, SessionUser } from "../env.js";
import { catalogueRouter } from "./router.js";

// Seeding PGlite from the real content tree can be slow while the whole suite runs in parallel.
const SETUP_TIMEOUT_MS = 60_000;

const config = { webOrigin: "http://localhost:3000", exposeErrorDetails: false };

/** The catalogue in its documented order: difficulty, then title. */
const ALL_SLUGS = [
  "accuracy-score",
  "matrix-transpose",
  "mean-squared-error",
  "min-max-normalize",
  "leaky-relu",
  "sigmoid",
  "binary-cross-entropy",
  "stable-softmax",
  "linear-regression-gd-step",
  "cosine-similarity-matrix",
];

const ALL_TAGS: TagDto[] = [
  { slug: "activation-functions", name: "Activation functions", problemCount: 3 },
  { slug: "data-processing", name: "Data processing", problemCount: 1 },
  { slug: "linear-algebra", name: "Linear algebra", problemCount: 3 },
  { slug: "loss-functions", name: "Loss functions", problemCount: 3 },
  { slug: "metrics", name: "Metrics", problemCount: 3 },
  { slug: "neural-networks", name: "Neural networks", problemCount: 3 },
  { slug: "optimization", name: "Optimization", problemCount: 1 },
  { slug: "probability", name: "Probability", problemCount: 2 },
];

function sessionUser(id: string): SessionUser {
  return { id, email: `${id}@example.com`, name: id, username: id, plan: "free" };
}

/** The catalogue routes behind a stand-in for the auth slice's session middleware. */
function appAs(db: Db, viewer: SessionUser) {
  const app = new Hono<AppEnv>();
  app.use("/api/*", async (c, next) => {
    c.set("db", db);
    c.set("user", viewer);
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

let content: LoadedProblem[];
let t: TestDb;
let anonymous: Requester;
let alice: Requester;

beforeAll(async () => {
  content = await loadProblemsFromDisk();
  t = await createTestDb();
  await syncProblems(t.db, content);
  // Alice solved sigmoid and stable-softmax; Bob solved accuracy-score, which Alice must not see.
  await t.db.insert(user).values([
    { id: "alice", name: "Alice", email: "alice@example.com" },
    { id: "bob", name: "Bob", email: "bob@example.com" },
  ]);
  const ids = new Map((await t.db.select().from(problem)).map((p) => [p.slug, p.id]));
  await t.db.insert(solved).values([
    { userId: "alice", problemId: ids.get("sigmoid")! },
    { userId: "alice", problemId: ids.get("stable-softmax")! },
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
    expect(slugsOf(list)).toEqual(ALL_SLUGS);
    expect(list).toMatchObject({
      page: 1,
      pageSize: 50,
      total: 10,
      counts: { easy: 6, medium: 4, hard: 0, solved: 0 },
    });
    expect(list.items.find((i) => i.slug === "stable-softmax")).toEqual({
      slug: "stable-softmax",
      title: "Numerically Stable Softmax",
      difficulty: "medium",
      tags: ["activation-functions", "neural-networks", "probability"],
      isPremium: false,
      solved: false,
    });
  });

  // Catches: a filter ignored, applied to the counts when it should not be (difficulty) or not
  // applied when it should (tag, q), or a case-sensitive or title-only search.
  it.each([
    {
      query: "difficulty=medium",
      slugs: ALL_SLUGS.slice(6),
      counts: { easy: 6, medium: 4, hard: 0, solved: 0 },
    },
    {
      query: "difficulty=hard",
      slugs: [],
      counts: { easy: 6, medium: 4, hard: 0, solved: 0 },
    },
    {
      query: "tag=probability",
      slugs: ["binary-cross-entropy", "stable-softmax"],
      counts: { easy: 0, medium: 2, hard: 0, solved: 0 },
    },
    {
      query: "tag=no-such-tag",
      slugs: [],
      counts: { easy: 0, medium: 0, hard: 0, solved: 0 },
    },
    {
      query: "q=soft",
      slugs: ["stable-softmax"],
      counts: { easy: 0, medium: 1, hard: 0, solved: 0 },
    },
    { query: "q=SIGMOID", slugs: ["sigmoid"], counts: { easy: 1, medium: 0, hard: 0, solved: 0 } },
    {
      query: "q=gd-step",
      slugs: ["linear-regression-gd-step"],
      counts: { easy: 0, medium: 1, hard: 0, solved: 0 },
    },
    {
      query: "q=%20%20soft%20%20",
      slugs: ["stable-softmax"],
      counts: { easy: 0, medium: 1, hard: 0, solved: 0 },
    },
    {
      query: "difficulty=easy&tag=metrics",
      slugs: ["accuracy-score", "mean-squared-error"],
      counts: { easy: 2, medium: 1, hard: 0, solved: 0 },
    },
    {
      query: "difficulty=medium&q=soft",
      slugs: ["stable-softmax"],
      counts: { easy: 0, medium: 1, hard: 0, solved: 0 },
    },
    {
      query: "difficulty=&tag=&q=&status=",
      slugs: ALL_SLUGS,
      counts: { easy: 6, medium: 4, hard: 0, solved: 0 },
    },
  ])("filters by $query", async ({ query, slugs, counts }) => {
    const list = await getData<ProblemListDto>(anonymous, `/api/problems?${query}`);
    expect(slugsOf(list)).toEqual(slugs);
    expect(list.counts).toEqual(counts);
    expect(list.total).toBe(slugs.length);
  });

  // Catches: an off-by-one offset, overlapping pages, or a total that shrinks past the end.
  it.each([
    { page: 1, slugs: ALL_SLUGS.slice(0, 4) },
    { page: 3, slugs: ALL_SLUGS.slice(8) },
    { page: 4, slugs: [] },
  ])("returns page $page of size 4 with the full total", async ({ page, slugs }) => {
    const list = await getData<ProblemListDto>(anonymous, `/api/problems?page=${page}&pageSize=4`);
    expect(slugsOf(list)).toEqual(slugs);
    expect(list).toMatchObject({ page, pageSize: 4, total: 10 });
  });

  // Catches: unescaped LIKE wildcards, where "%" or "_" would match every problem.
  it.each(["%25", "_", "%5C", "soft%25max"])("treats q=%s literally", async (q) => {
    const list = await getData<ProblemListDto>(anonymous, `/api/problems?q=${q}`);
    expect(list.items).toEqual([]);
    expect(list.total).toBe(0);
  });

  // Catches: an anonymous status filter erroring or emptying the list.
  it("ignores status for an anonymous caller", async () => {
    const list = await getData<ProblemListDto>(anonymous, "/api/problems?status=solved");
    expect(slugsOf(list)).toEqual(ALL_SLUGS);
  });

  // Catches: solved flags read for the wrong user, or not at all.
  it("marks the signed-in user's solved problems and counts them", async () => {
    const list = await getData<ProblemListDto>(alice, "/api/problems");
    expect(list.items.filter((i) => i.solved).map((i) => i.slug)).toEqual([
      "sigmoid",
      "stable-softmax",
    ]);
    expect(list.counts).toEqual({ easy: 6, medium: 4, hard: 0, solved: 2 });
  });

  // Catches: status inverted, or the solved count computed over the wrong set.
  it.each([
    {
      query: "status=solved",
      slugs: ["sigmoid", "stable-softmax"],
      counts: { easy: 1, medium: 1, hard: 0, solved: 2 },
    },
    {
      query: "status=unsolved",
      slugs: ALL_SLUGS.filter((s) => s !== "sigmoid" && s !== "stable-softmax"),
      counts: { easy: 5, medium: 3, hard: 0, solved: 0 },
    },
    {
      query: "status=solved&difficulty=easy",
      slugs: ["sigmoid"],
      counts: { easy: 1, medium: 1, hard: 0, solved: 2 },
    },
    {
      query: "tag=probability",
      slugs: ["binary-cross-entropy", "stable-softmax"],
      counts: { easy: 0, medium: 2, hard: 0, solved: 1 },
    },
  ])("filters a signed-in user's list by $query", async ({ query, slugs, counts }) => {
    const list = await getData<ProblemListDto>(alice, `/api/problems?${query}`);
    expect(slugsOf(list)).toEqual(slugs);
    expect(list.counts).toEqual(counts);
    expect(list.total).toBe(slugs.length);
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
      slug: "stable-softmax",
      title: source.title,
      difficulty: "medium",
      tags: ALL_TAGS.filter((tag) => source.tags.includes(tag.slug)),
      isPremium: false,
      statementMd: source.statementMd,
      starterCode: source.starterCode,
      visualizationKey: "softmax-temperature",
      functionName: "stable_softmax",
      parameters: source.functionMetadata.parameters,
      returns: source.functionMetadata.returns,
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
      prevSlug: "binary-cross-entropy",
      nextSlug: "linear-regression-gd-step",
    });
    expect(detail.publicTestCases.map((c) => c.id)).toEqual(["test-1", "test-2", "test-3"]);
  });

  // Catches: lag/lead wrapping around or reading past the ends of the catalogue.
  it.each([
    { slug: ALL_SLUGS[0]!, prevSlug: null, nextSlug: ALL_SLUGS[1] },
    { slug: ALL_SLUGS[9]!, prevSlug: ALL_SLUGS[8], nextSlug: null },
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

describe("title order", () => {
  let orderDb: TestDb;
  let app: Requester;

  beforeAll(async () => {
    orderDb = await createTestDb();
    // Under a byte-order ("C") collation, uppercase letters sort before every lowercase one.
    const sigmoid = content.find((p) => p.slug === "sigmoid")!;
    await syncProblems(orderDb.db, [
      ...content,
      {
        ...sigmoid,
        slug: "lowercase-title",
        title: "an unusual lowercase title",
        relatedSlugs: [],
      },
    ]);
    app = createApp(config, { db: orderDb.db });
  }, SETUP_TIMEOUT_MS);

  afterAll(async () => {
    await orderDb?.close();
  });

  // Catches: the list and prev/next ordering titles by case (and so by database collation).
  it("ignores letter case in the list and in prev/next", async () => {
    const list = await getData<ProblemListDto>(app, "/api/problems?difficulty=easy");
    expect(list.items.map((i) => i.title)[0]).toBe("an unusual lowercase title");
    const first = await getData<ProblemDetailDto>(app, "/api/problems/lowercase-title");
    expect({ prevSlug: first.prevSlug, nextSlug: first.nextSlug }).toEqual({
      prevSlug: null,
      nextSlug: "accuracy-score",
    });
  });
});

describe("archived problems", () => {
  let archivedDb: TestDb;
  let app: Requester;

  beforeAll(async () => {
    archivedDb = await createTestDb();
    await syncProblems(archivedDb.db, content);
    // Removing a problem from the content tree archives it; min-max-normalize is the only
    // problem tagged data-processing, so that tag must vanish from /api/tags as well.
    const removed = new Set(["sigmoid", "min-max-normalize"]);
    await syncProblems(
      archivedDb.db,
      content.filter((p) => !removed.has(p.slug)),
    );
    app = createApp(config, { db: archivedDb.db });
  }, SETUP_TIMEOUT_MS);

  afterAll(async () => {
    await archivedDb?.close();
  });

  // Catches: archived problems shown in the list or counted.
  it("are left out of the list and its counts", async () => {
    const list = await getData<ProblemListDto>(app, "/api/problems");
    expect(slugsOf(list)).toEqual(
      ALL_SLUGS.filter((s) => s !== "sigmoid" && s !== "min-max-normalize"),
    );
    expect(list.counts).toEqual({ easy: 4, medium: 4, hard: 0, solved: 0 });
  });

  // Catches: an archived problem still reachable by URL, linked as related, or used as prev/next.
  it("are not served, linked or stepped to from detail", async () => {
    expect((await app.request("/api/problems/sigmoid")).status).toBe(404);
    const leaky = await getData<ProblemDetailDto>(app, "/api/problems/leaky-relu");
    expect(leaky.related).toEqual([]);
    expect(leaky.nextSlug).toBe("binary-cross-entropy");
    const softmax = await getData<ProblemDetailDto>(app, "/api/problems/stable-softmax");
    expect(softmax.related.map((r) => r.slug)).toEqual(["binary-cross-entropy"]);
  });

  // Catches: tag counts including archived problems, or zero-count tags listed.
  it("are not counted in tags", async () => {
    const tags = await getData<TagDto[]>(app, "/api/tags");
    expect(tags.map((tag) => tag.slug)).not.toContain("data-processing");
    expect(tags.find((tag) => tag.slug === "activation-functions")?.problemCount).toBe(2);
    expect(tags.find((tag) => tag.slug === "neural-networks")?.problemCount).toBe(2);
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
      expect(keysOf(detail)).toEqual([
        "difficulty",
        "functionName",
        "isPremium",
        "nextSlug",
        "notation",
        "parameters",
        "prevSlug",
        "publicTestCases",
        "related",
        "returns",
        "slug",
        "solved",
        "starterCode",
        "statementMd",
        "tags",
        "title",
        "visualizationKey",
      ]);
      for (const tag of detail.tags) expect(keysOf(tag)).toEqual(tagKeys);
      for (const c of detail.publicTestCases) expect(keysOf(c)).toEqual(["id", "inputs", "name"]);
      for (const param of detail.parameters) {
        expect(keysOf(param)).toEqual(["description", "example", "name", "type"]);
      }
      expect(keysOf(detail.returns)).toEqual(["description", "type"]);
      for (const r of detail.related) expect(keysOf(r)).toEqual(["difficulty", "slug", "title"]);
    }
  });
});
