import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { asc, eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parse as parseYaml } from "yaml";
import { problem, problemTag, submission, tag, testCase, user } from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";
import {
  ContentError,
  contentHash,
  defaultContentDir,
  loadProblemsFromDisk,
  SYNC_FORMAT_VERSION,
  type ProblemFiles,
} from "./loader.js";
import { syncProblems } from "./sync.js";
import { tagName } from "./tag-name.js";

const VALID_FIXTURE = fileURLToPath(new URL("./__fixtures__/valid", import.meta.url));

let t: TestDb;
let root: string;

beforeEach(async () => {
  t = await createTestDb();
  root = await mkdtemp(path.join(tmpdir(), "tensordojo-content-"));
  await cp(VALID_FIXTURE, root, { recursive: true });
});
afterEach(async () => {
  await t.close();
  await rm(root, { recursive: true, force: true });
});

const seed = async (dir = root) => syncProblems(t.db, await loadProblemsFromDisk(dir));

async function edit(slug: string, file: string, change: (text: string) => string) {
  const file_ = path.join(root, "problems", slug, file);
  await writeFile(file_, change(await readFile(file_, "utf8")));
}

async function editTests(slug: string, change: (cases: Record<string, unknown>[]) => void) {
  await edit(slug, "tests.json", (text) => {
    const cases = JSON.parse(text) as Record<string, unknown>[];
    change(cases);
    return JSON.stringify(cases, null, 2);
  });
}

/** Everything a sync can write, including each row's xmin (it changes whenever a row is rewritten). */
async function snapshot() {
  const res = (await t.db.execute(sql`
    select 'problem' as t, slug as k, xmin::text as x, updated_at::text as u, is_archived::text as a from problem
    union all select 'tag', slug, xmin::text, '', '' from tag
    union all select 'problem_tag', problem_id || '/' || tag_id, xmin::text, '', '' from problem_tag
    union all select 'test_case', problem_id || '/' || case_key, xmin::text, '', '' from test_case
    order by 1, 2`)) as unknown as { rows: Record<string, string>[] };
  return res.rows;
}

// JSON.stringify writes -0 as 0, matching what jsonb stores (see db.test.ts).
const asStored = (v: unknown) => JSON.parse(JSON.stringify(v)) as unknown;

/** The ten problems the catalogue launched with, and their documented difficulty. */
const SEED_PROBLEMS = {
  "accuracy-score": "easy",
  "matrix-transpose": "easy",
  "mean-squared-error": "easy",
  "min-max-normalize": "easy",
  "leaky-relu": "easy",
  sigmoid: "easy",
  "binary-cross-entropy": "medium",
  "stable-softmax": "medium",
  "linear-regression-gd-step": "medium",
  "cosine-similarity-matrix": "medium",
} as const;

const DEFAULT_TOLERANCE = { rtol: 1e-6, atol: 1e-8 };

/** What each real problem folder holds, read from the raw files rather than the loader under test. */
async function realProblemFiles() {
  const problemsDir = path.join(defaultContentDir(), "problems");
  const slugs = (await readdir(problemsDir, { withFileTypes: true }))
    .filter((d) => d.isDirectory())
    .map((d) => d.name);
  return Promise.all(
    slugs.map(async (slug) => {
      const dir = path.join(problemsDir, slug);
      const yaml = parseYaml(await readFile(path.join(dir, "problem.yaml"), "utf8")) as {
        difficulty: string;
        tolerance?: { rtol?: number; atol?: number };
      };
      const cases = JSON.parse(await readFile(path.join(dir, "tests.json"), "utf8")) as {
        is_public: boolean;
      }[];
      return {
        slug,
        difficulty: yaml.difficulty,
        tolerance: { ...DEFAULT_TOLERANCE, ...yaml.tolerance },
        publicCases: cases.filter((c) => c.is_public).length,
        hiddenCases: cases.filter((c) => !c.is_public).length,
      };
    }),
  );
}

describe("the real content tree", () => {
  // Catches: the loader disagreeing with content/README.md or with validate.py on real problems,
  // dropping a problem folder or a test case, or losing a seed problem.
  it("loads every problem folder, including the ten seed problems as documented", async () => {
    const problems = await loadProblemsFromDisk();
    const onDisk = await realProblemFiles();
    expect(problems.map((p) => p.slug).sort()).toEqual(onDisk.map((f) => f.slug).sort());
    const bySlug = new Map(problems.map((p) => [p.slug, p]));
    for (const [slug, difficulty] of Object.entries(SEED_PROBLEMS)) {
      expect(bySlug.get(slug)?.difficulty, slug).toBe(difficulty);
    }
    for (const f of onDisk) {
      const p = bySlug.get(f.slug)!;
      expect(p.difficulty, f.slug).toBe(f.difficulty);
      expect({ rtol: p.rtol, atol: p.atol }, f.slug).toEqual(f.tolerance);
      expect(
        p.testCases.filter((c) => c.isPublic),
        f.slug,
      ).toHaveLength(f.publicCases);
      expect(
        p.testCases.filter((c) => !c.isPublic),
        f.slug,
      ).toHaveLength(f.hiddenCases);
      expect(f.publicCases, f.slug).toBeGreaterThanOrEqual(3);
      expect(f.hiddenCases, f.slug).toBeGreaterThanOrEqual(5);
    }
    // sigmoid restates the documented defaults in its own tolerance block.
    expect(bySlug.get("sigmoid")).toMatchObject(DEFAULT_TOLERANCE);
  });

  // Catches: a re-seed rewriting rows (bumping updated_at) when nothing changed, or test data
  // drifting on its way through jsonb.
  it("seeds once and is a no-op the second time", async () => {
    const problems = await loadProblemsFromDisk();
    const caseCount = problems.reduce((sum, p) => sum + p.testCases.length, 0);
    expect(await syncProblems(t.db, problems)).toEqual({
      created: problems.length,
      updated: 0,
      unchanged: 0,
      archived: 0,
      testCases: caseCount,
    });
    const before = await snapshot();

    expect(await syncProblems(t.db, await loadProblemsFromDisk())).toEqual({
      created: 0,
      updated: 0,
      unchanged: problems.length,
      archived: 0,
      testCases: 0,
    });
    expect(await snapshot()).toEqual(before);
    expect(await t.db.$count(tag)).toBe(new Set(problems.flatMap((p) => p.tags)).size);

    const stored = await t.db
      .select({
        slug: problem.slug,
        key: testCase.caseKey,
        expected: testCase.expected,
        inputs: testCase.inputs,
      })
      .from(testCase)
      .innerJoin(problem, eq(problem.id, testCase.problemId));
    const bySlugKey = new Map(stored.map((r) => [`${r.slug}/${r.key}`, r]));
    for (const p of problems) {
      for (const c of p.testCases) {
        const row = bySlugKey.get(`${p.slug}/${c.key}`);
        expect(row?.expected).toEqual(asStored(c.expected));
        expect(row?.inputs).toEqual(asStored(c.inputs));
      }
    }
  });
});

describe("rejecting malformed content", () => {
  // Each case breaks problem "beta" and also makes a valid edit to "alpha", so a partial write
  // would show up in the snapshot.
  it.each<[string, () => Promise<void>, RegExp]>([
    [
      "missing file",
      () => rm(path.join(root, "problems/beta/solution.py")),
      /missing file solution\.py/,
    ],
    [
      "unknown yaml key",
      () => edit("beta", "problem.yaml", (s) => `${s}author: me\n`),
      /problem\.yaml: .*"author"/,
    ],
    [
      "bad difficulty",
      () =>
        edit("beta", "problem.yaml", (s) => s.replace("difficulty: medium", "difficulty: extreme")),
      /problem\.yaml: difficulty: /,
    ],
    [
      "slug/folder mismatch",
      () => edit("beta", "problem.yaml", (s) => s.replace("slug: beta", "slug: gamma")),
      /slug "gamma" must equal the folder name/,
    ],
    [
      "input key not a parameter",
      () =>
        editTests("beta", (c) => {
          const inputs = c[0]!.inputs as Record<string, unknown>;
          inputs.factor = inputs.k;
          delete inputs.k;
        }),
      /test-1 input keys \[factor, x\] must equal parameters \[k, x\]/,
    ],
    [
      "duplicate case id",
      () =>
        editTests("beta", (c) => {
          c[1]!.id = "test-1";
        }),
      /duplicate case id "test-1"/,
    ],
    [
      "too few hidden cases",
      () =>
        editTests("beta", (c) => {
          c[3]!.is_public = true;
        }),
      /at least 5 hidden cases, has 4/,
    ],
    [
      "NaN in tests",
      () => edit("beta", "tests.json", (s) => s.replace('"k": 2.0', '"k": NaN')),
      /tests\.json: invalid JSON \(NaN and Infinity/,
    ],
    [
      "number overflowing to Infinity",
      () => edit("beta", "tests.json", (s) => s.replace('"k": 2.0', '"k": 1e400')),
      /tests\.json: 0\.inputs\.k: NaN and Infinity are not allowed/,
    ],
    [
      "unknown related slug",
      () => edit("beta", "problem.yaml", (s) => s.replace("related: []", "related: [gamma]")),
      /related slug "gamma" does not exist/,
    ],
    [
      "related slug referring to itself",
      () => edit("beta", "problem.yaml", (s) => s.replace("related: []", "related: [beta]")),
      /related slug "beta" is the problem itself/,
    ],
    [
      "no parameters",
      () =>
        edit("beta", "problem.yaml", (s) =>
          s.replace(/ {2}parameters:\n[\s\S]*?(?= {2}returns:)/, "  parameters: []\n"),
        ),
      /problem\.yaml: function\.parameters: /,
    ],
    [
      "duplicate parameter name",
      () => edit("beta", "problem.yaml", (s) => s.replace("- name: k", "- name: x")),
      /duplicate parameter name "x"/,
    ],
  ])("%s aborts the sync naming the problem and the cause", async (_label, breakBeta, cause) => {
    await seed();
    const before = await snapshot();
    await edit("alpha", "statement.md", (s) => `${s}\nAn edit that must not be written.\n`);
    await breakBeta();

    const error = await seed().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ContentError);
    const issues = (error as ContentError).issues;
    expect(issues.map((i) => i.problem)).toEqual(issues.map(() => "beta"));
    expect(issues.map((i) => i.message).join("\n")).toMatch(cause);
    expect((error as Error).message).toMatch(/beta: /);
    expect(await snapshot()).toEqual(before);
  });
});

describe("all-or-nothing sync", () => {
  // Catches: a database error halfway through leaving some problems written and others not.
  // The input bypasses the loader so the failure comes from Postgres itself: beta's second
  // "test-99" violates unique (problem_id, case_key) after alpha has already been updated.
  it("rolls back every write when one fails partway through", async () => {
    await seed();
    const before = await snapshot();
    const [alpha, beta] = await loadProblemsFromDisk(root);
    const extra = { ...beta!.testCases[0]!, key: "test-99" };
    const problems = [
      { ...alpha!, title: "Changed", contentHash: "changed" },
      { ...beta!, contentHash: "changed", testCases: [...beta!.testCases, extra, extra] },
    ];

    await expect(syncProblems(t.db, problems)).rejects.toThrow();

    expect(await snapshot()).toEqual(before);
  });

  // Catches: an empty or mis-pointed CONTENT_DIR archiving the whole catalogue.
  it("refuses a content tree with no problems", async () => {
    await seed();
    await rm(path.join(root, "problems"), { recursive: true });
    await mkdir(path.join(root, "problems"));
    await expect(loadProblemsFromDisk(root)).rejects.toThrow(ContentError);
    await expect(syncProblems(t.db, [])).rejects.toThrow(/no problems/);
    expect(await t.db.$count(problem, eq(problem.isArchived, false))).toBe(2);
  });
});

describe("content hash", () => {
  // Catches: an edit to one source file not reaching the database because the hash ignores it.
  it.each(["problem.yaml", "statement.md", "starter.py", "solution.py", "tests.json"])(
    "changes when %s changes, for that problem only",
    async (file) => {
      const [alphaBefore, betaBefore] = await loadProblemsFromDisk(root);
      await edit("alpha", file, (s) => `${s}\n`);
      const [alphaAfter, betaAfter] = await loadProblemsFromDisk(root);
      expect(alphaAfter!.contentHash).not.toBe(alphaBefore!.contentHash);
      expect(betaAfter!.contentHash).toBe(betaBefore!.contentHash);
    },
  );

  // Catches: a change to how content maps to rows never reaching problems whose files did not
  // change, because their hashes still match.
  it("depends on the sync format version", () => {
    const files: ProblemFiles = {
      meta: "m",
      statement: "s",
      starter: "c",
      solution: "r",
      tests: "[]",
    };
    expect(contentHash(files)).toBe(contentHash(files, SYNC_FORMAT_VERSION));
    expect(contentHash(files, SYNC_FORMAT_VERSION + 1)).not.toBe(contentHash(files));
  });
});

describe("tolerance", () => {
  // Catches: a problem setting only rtol being rejected (validate.py accepts it) or losing
  // the default atol.
  it("merges a partial tolerance with the defaults", async () => {
    await edit("beta", "problem.yaml", (s) => s.replace("  atol: 0.0\n", ""));
    const beta = (await loadProblemsFromDisk(root)).find((p) => p.slug === "beta");
    expect(beta).toMatchObject({ rtol: 1e-5, atol: 1e-8 });
  });
});

describe("syncing edits", () => {
  // Catches: a problem that stays under a company after its `company` line is removed.
  it("stores a company and clears it again", async () => {
    const companyOf = async (slug: string) =>
      (await t.db.select().from(problem).where(eq(problem.slug, slug)))[0]!.company;
    await edit("alpha", "problem.yaml", (s) => `${s}company: Netflix\n`);
    await seed();
    expect([await companyOf("alpha"), await companyOf("beta")]).toEqual(["Netflix", null]);

    await edit("alpha", "problem.yaml", (s) => s.replace("company: Netflix\n", ""));
    await seed();
    expect(await companyOf("alpha")).toBeNull();
  });

  // Catches: an edit rewriting untouched rows, missing a changed expected value, or leaving
  // stale test cases and tag links behind.
  it("updates exactly the changed statement, edited and removed cases, and removed tag", async () => {
    await seed();
    const before = await snapshot();
    const [dataProcessing] = await t.db.select().from(tag).where(eq(tag.slug, "data-processing"));

    await edit("alpha", "statement.md", (s) =>
      s.replace("Add one to every element.", "Add 1 to each element."),
    );
    await editTests("alpha", (c) => {
      c[0]!.expected = 2.5;
      c.pop();
    });
    await edit("alpha", "problem.yaml", (s) =>
      s.replace("tags: [data-processing, linear-algebra]", "tags: [linear-algebra]"),
    );

    expect(await seed()).toEqual({
      created: 0,
      updated: 1,
      unchanged: 1,
      archived: 0,
      testCases: 2,
    });

    const after = await snapshot();
    const changed = (rows: typeof before, others: typeof before) =>
      rows.filter((r) => !others.some((o) => JSON.stringify(o) === JSON.stringify(r)));
    const [alpha] = await t.db.select().from(problem).where(eq(problem.slug, "alpha"));
    // Before: the alpha problem row, alpha's test-1 and test-9, the data-processing link, and
    // the data-processing tag, which no problem uses any more.
    expect(
      changed(before, after)
        .map((r) => `${r.t}:${r.k}`)
        .sort(),
    ).toEqual(
      [
        `problem:alpha`,
        `problem_tag:${alpha!.id}/${dataProcessing!.id}`,
        `tag:data-processing`,
        `test_case:${alpha!.id}/test-1`,
        `test_case:${alpha!.id}/test-9`,
      ].sort(),
    );
    // After: only the rewritten alpha problem row and test-1.
    expect(changed(after, before).map((r) => `${r.t}:${r.k}`)).toEqual([
      "problem:alpha",
      `test_case:${alpha!.id}/test-1`,
    ]);
    expect(alpha!.statementMd).toMatch(/^Add 1 to each element\./);
  });

  // Catches: a problem removed from content being deleted (taking submissions with it), or
  // staying visible in the catalogue; and a returning problem staying hidden.
  // Catches: a tag keeping a stale name after the naming rule changes, because its problems
  // are unchanged and so never re-synced.
  it("renames an existing tag whose stored name no longer follows the naming rule", async () => {
    await seed();
    const [first] = await t.db.select().from(tag).limit(1);
    await t.db.update(tag).set({ name: "stale name" }).where(eq(tag.id, first!.id));
    await seed();
    const [after] = await t.db.select().from(tag).where(eq(tag.id, first!.id));
    expect(after!.name).not.toBe("stale name");
    expect(after!.name).toBe(tagName(first!.slug));
  });

  it("archives a removed problem, keeps its submissions, and restores it when it returns", async () => {
    await seed();
    const [beta] = await t.db.select().from(problem).where(eq(problem.slug, "beta"));
    await t.db.insert(user).values({ id: "u1", name: "U", email: "u@example.com" });
    await t.db.insert(submission).values({
      userId: "u1",
      problemId: beta!.id,
      code: "x",
      verdict: "accepted",
      passed: 8,
      total: 8,
    });

    const saved = await mkdtemp(path.join(tmpdir(), "tensordojo-beta-"));
    await cp(path.join(root, "problems/beta"), saved, { recursive: true });
    await rm(path.join(root, "problems/beta"), { recursive: true });
    await edit("alpha", "problem.yaml", (s) => s.replace("related: [beta]", "related: []"));

    expect(await seed()).toEqual({
      created: 0,
      updated: 1,
      unchanged: 0,
      archived: 1,
      testCases: 0,
    });
    const archived = await t.db.select().from(problem).where(eq(problem.slug, "beta"));
    expect(archived[0]!.isArchived).toBe(true);
    expect(await t.db.$count(submission, eq(submission.problemId, beta!.id))).toBe(1);
    expect(await t.db.$count(testCase, eq(testCase.problemId, beta!.id))).toBe(8);

    await cp(saved, path.join(root, "problems/beta"), { recursive: true });
    await rm(saved, { recursive: true, force: true });
    expect(await seed()).toEqual({
      created: 0,
      updated: 1,
      unchanged: 1,
      archived: 0,
      testCases: 0,
    });
    const restored = await t.db.select().from(problem).where(eq(problem.slug, "beta"));
    expect(restored[0]!.isArchived).toBe(false);
    expect(restored[0]!.id).toBe(beta!.id);
  });

  // Catches: tags, tolerance, premium flag or visualization key lost between YAML and the row.
  it("stores every problem.yaml field", async () => {
    await seed();
    const [beta] = await t.db.select().from(problem).where(eq(problem.slug, "beta"));
    expect(beta).toMatchObject({
      title: "Scale a Vector",
      difficulty: "medium",
      rtol: 1e-5,
      atol: 0,
      isPremium: true,
      visualizationKey: "vector-scale",
      relatedSlugs: [],
      isArchived: false,
    });
    expect(beta!.functionMetadata!.parameters.map((p) => p.name)).toEqual(["x", "k"]);
    expect(beta!.contentHash).toMatch(/^[0-9a-f]{64}$/);
    const tags = await t.db
      .select({ slug: tag.slug, name: tag.name })
      .from(problemTag)
      .innerJoin(tag, eq(tag.id, problemTag.tagId))
      .where(eq(problemTag.problemId, beta!.id));
    expect(tags).toEqual([{ slug: "linear-algebra", name: "Linear algebra" }]);
    const cases = await t.db
      .select({ key: testCase.caseKey, isPublic: testCase.isPublic, position: testCase.position })
      .from(testCase)
      .where(eq(testCase.problemId, beta!.id))
      .orderBy(asc(testCase.position));
    expect(cases.map((c) => c.key)).toEqual(Array.from({ length: 8 }, (_, i) => `test-${i + 1}`));
    expect(cases.map((c) => c.isPublic)).toEqual([
      true,
      true,
      true,
      false,
      false,
      false,
      false,
      false,
    ]);
  });
});
