import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { sql } from "drizzle-orm";
import type { Pool } from "pg";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createDb,
  MIGRATIONS_DIR,
  note,
  problem,
  solved,
  star,
  studyPlan,
  studyPlanItem,
  studyPlanSection,
  submission,
  testCase,
  user,
} from "./index.js";
import { createTestDb, type TestDb } from "./testing.js";

let t: TestDb;
beforeEach(async () => {
  t = await createTestDb();
});
afterEach(async () => {
  await t.close();
});

// Both node-postgres and PGlite results carry `rows`; the shared Db type leaves them untyped.
async function rows<T>(query: ReturnType<typeof sql>): Promise<T[]> {
  return ((await t.db.execute(query)) as unknown as { rows: T[] }).rows;
}

async function insertProblem(slug = "p") {
  const [row] = await t.db
    .insert(problem)
    .values({
      slug,
      title: "P",
      difficulty: "easy",
      statementMd: "s",
      starterCode: "c",
      referenceSolution: "r",
      functionMetadata: { name: "f", parameters: [], returns: { type: "float", description: "d" } },
      rtol: 1e-6,
      atol: 1e-8,
      isPremium: false,
      relatedSlugs: [],
      contentHash: "h",
    })
    .returning();
  return row!;
}

async function insertUser(id = "u1") {
  await t.db.insert(user).values({ id, name: "U", email: `${id}@example.com` });
}

describe("migrations", () => {
  // Catches: a migration that PGlite or Postgres cannot run, or one missing a table.
  it("create every table on an empty database", async () => {
    const tables = await rows<{ table_name: string }>(
      sql`select table_name from information_schema.tables where table_schema = 'public' order by 1`,
    );
    expect(tables.map((r) => r.table_name)).toEqual([
      "account",
      "contest",
      "contest_integrity_event",
      "contest_problem",
      "contest_registration",
      "contest_submission",
      "course",
      "course_module",
      "lab",
      "lesson",
      "lesson_lab",
      "lesson_notation",
      "lesson_prerequisite",
      "lesson_problem",
      "lesson_progress",
      "notation",
      "note",
      "problem",
      "problem_tag",
      "rate_limit",
      "roadmap",
      "roadmap_step",
      "roadmap_step_lesson",
      "session",
      "solved",
      "star",
      "study_plan",
      "study_plan_item",
      "study_plan_section",
      "submission",
      "tag",
      "test_case",
      "user",
      "verification",
    ]);
  });

  // Catches: a deploy re-running migrations and failing or duplicating work.
  it("applying them again is a no-op", async () => {
    const handle = createDb("pglite://memory");
    const applied = sql`select * from drizzle.__drizzle_migrations order by id`;
    const read = async () =>
      ((await handle.db.execute(applied)) as unknown as { rows: unknown[] }).rows;
    try {
      await handle.migrate();
      const before = await read();
      await handle.migrate();
      expect(await read()).toEqual(before);
      // Every committed migration ran once, so each applied cleanly on top of the previous.
      const journal = JSON.parse(
        await readFile(path.join(MIGRATIONS_DIR, "meta", "_journal.json"), "utf8"),
      ) as { entries: unknown[] };
      expect(before).toHaveLength(journal.entries.length);
      expect(before.length).toBeGreaterThanOrEqual(3);
    } finally {
      await handle.close();
    }
    // Builds and migrates its own PGlite database, which can take over 5 s under load.
  }, 60_000);
});

describe("migration 0009", () => {
  // Catches: everyone who solved a problem before it dropping off the leaderboard.
  it("counts the solves made before it as verified when they were made", async () => {
    const migration = await readFile(
      path.join(MIGRATIONS_DIR, "0009_practice_results.sql"),
      "utf8",
    );
    const backfill = migration.split("--> statement-breakpoint").at(-1)!;
    await insertUser();
    const { id: problemId } = await insertProblem();
    const firstSolvedAt = new Date("2026-02-03T04:05:06Z");
    await t.db.insert(solved).values({ userId: "u1", problemId, firstSolvedAt });
    await t.db.execute(sql.raw(backfill));
    expect(await t.db.select().from(solved)).toMatchObject([
      { firstSolvedAt, verifiedAt: firstSolvedAt },
    ]);
  });
});

describe("createDb with a postgres:// URL", () => {
  // Catches: an idle connection dropped by the server crashing the whole API process
  // (an EventEmitter "error" with no listener throws), and requests hanging forever
  // when the database is unreachable. No connection is opened here.
  it("survives pool errors and bounds connection attempts", async () => {
    const handle = createDb("postgresql://u:p@127.0.0.1:1/none");
    const pool = (handle.db as unknown as { $client: Pool }).$client;
    try {
      expect(() => pool.emit("error", new Error("terminating connection"))).not.toThrow();
      expect(pool.options.connectionTimeoutMillis).toBeGreaterThan(0);
    } finally {
      await handle.close();
    }
  });
});

describe("createDb with a pglite:// URL", () => {
  // Catches: the documented DATABASE_URL=pglite://./.data/dev failing on a fresh checkout
  // because PGlite does not create missing parent directories.
  it("creates a file-backed database in a directory that does not exist yet", async () => {
    const base = await mkdtemp(path.join(tmpdir(), "tensordojo-pglite-"));
    const handle = createDb(`pglite://${path.join(base, "nested", "dev")}`);
    try {
      await handle.migrate();
      expect(await handle.db.$count(problem)).toBe(0);
    } finally {
      await handle.close();
      await rm(base, { recursive: true, force: true });
    }
    // Initialising a file-backed PGlite writes a whole data directory; on a loaded Windows
    // machine, with the other workspace suites running in parallel, it has taken over 35 s.
  }, 120_000);
});

describe("constraints", () => {
  // Catches: a user getting two "first solved" rows for one problem.
  it("rejects a duplicate (user_id, problem_id) in solved", async () => {
    await insertUser();
    const p = await insertProblem();
    await t.db.insert(solved).values({ userId: "u1", problemId: p.id });
    await expect(t.db.insert(solved).values({ userId: "u1", problemId: p.id })).rejects.toThrow();
  });

  // Catches: a deleted account leaving orphan rows, or blocking the delete.
  it("deleting a user cascades to their submissions and solved rows", async () => {
    await insertUser("u1");
    await insertUser("u2");
    const p = await insertProblem();
    const sub = { problemId: p.id, code: "x", verdict: "accepted" as const, passed: 1, total: 1 };
    await t.db.insert(submission).values([
      { ...sub, userId: "u1" },
      { ...sub, userId: "u2" },
    ]);
    await t.db.insert(solved).values([
      { userId: "u1", problemId: p.id },
      { userId: "u2", problemId: p.id },
    ]);

    await t.db.delete(user).where(sql`${user.id} = 'u1'`);

    expect(await t.db.$count(submission)).toBe(1);
    expect(await t.db.$count(solved)).toBe(1);
    expect(await t.db.$count(problem)).toBe(1);
  });

  // Catches: hard-deleting a problem wiping users' submission history.
  it("refuses to delete a problem that has submissions", async () => {
    await insertUser();
    const p = await insertProblem();
    await t.db.insert(submission).values({
      userId: "u1",
      problemId: p.id,
      code: "x",
      verdict: "wrong_answer",
      passed: 0,
      total: 1,
    });
    await expect(t.db.delete(problem).where(sql`${problem.id} = ${p.id}`)).rejects.toThrow();
  });

  // Catches: "Alice" and "alice" registering as two different usernames.
  it("rejects a username that is not lowercase", async () => {
    await expect(
      t.db.insert(user).values({ id: "u1", name: "A", email: "a@example.com", username: "Alice" }),
    ).rejects.toThrow();
  });

  // Catches: new users created without a plan, breaking plan checks.
  it("defaults a new user's plan to free", async () => {
    await insertUser();
    const [row] = await t.db.select().from(user);
    expect(row!.plan).toBe("free");
  });
});

describe("jsonb round trip", () => {
  // Catches: test data changing on the way through Postgres, so the judge compares against a
  // different expected value than the content file holds.
  it.each([
    [
      "nested arrays",
      [
        [
          [1.5, -2],
          [3, 4],
        ],
        [
          [5, 6],
          [7, 8],
        ],
      ],
    ],
    ["ragged [weights, bias]", [[0.86, 0.010000000000000009], 1.15]],
    ["large and small floats", [1e300, -1.7976931348623157e308, 5e-324, 1.8666666666666665, 3e-9]],
    // Catches: a correct answer marked wrong because the stored string was read as a number.
    ["a string of digits", "101"],
    ["a long string of digits", "1".repeat(60)],
    ["the string true", "true"],
    ["a string in quotes", '"a"'],
    ["an empty string", ""],
    ["strings, booleans and objects", { a: "x", b: true, c: { d: [1, "2"] } }],
  ])("keeps %s exactly", async (_label, value) => {
    const p = await insertProblem();
    await t.db.insert(testCase).values({
      problemId: p.id,
      caseKey: "test-1",
      name: "n",
      inputs: { x: value },
      expected: value,
      isPublic: true,
      position: 0,
    });
    const [row] = await t.db.select().from(testCase);
    expect(row!.expected).toEqual(value);
    expect(row!.inputs).toEqual({ x: value });
  });

  // Catches: an assumption that -0.0 survives. jsonb stores numbers as numeric, which has no
  // negative zero, so it comes back as 0; numeric comparison under any tolerance is unaffected.
  it("turns negative zero into zero", async () => {
    const p = await insertProblem();
    await t.db.insert(testCase).values({
      problemId: p.id,
      caseKey: "test-1",
      name: "n",
      inputs: {},
      expected: [-0, 1],
      isPublic: true,
      position: 0,
    });
    const [row] = await t.db.select().from(testCase);
    expect(row!.expected).toEqual([0, 1]);
  });
});

async function insertPlanWithItem(problemId: string) {
  const [plan] = await t.db
    .insert(studyPlan)
    .values({ slug: "plan", title: "Plan", description: "d", position: 0, contentHash: "h" })
    .returning();
  const [section] = await t.db
    .insert(studyPlanSection)
    .values({ planId: plan!.id, title: "S", position: 0 })
    .returning();
  await t.db.insert(studyPlanItem).values({ sectionId: section!.id, problemId, position: 0 });
  return { plan: plan!, section: section! };
}

const NOTE_DOC = { type: "doc", content: [{ type: "paragraph" }] };

describe("engagement and study plan constraints", () => {
  // Catches: a double click on the star button storing two stars, inflating counts.
  it("rejects a second star or note for the same user and problem", async () => {
    await insertUser();
    const p = await insertProblem();
    await t.db.insert(star).values({ userId: "u1", problemId: p.id });
    await expect(t.db.insert(star).values({ userId: "u1", problemId: p.id })).rejects.toThrow();
    await t.db.insert(note).values({ userId: "u1", problemId: p.id, content: NOTE_DOC });
    await expect(
      t.db.insert(note).values({ userId: "u1", problemId: p.id, content: NOTE_DOC }),
    ).rejects.toThrow();
  });

  // Catches: a deleted account leaving its stars and private notes behind.
  it("deleting a user cascades to their stars and notes only", async () => {
    await insertUser("u1");
    await insertUser("u2");
    const p = await insertProblem();
    for (const userId of ["u1", "u2"]) {
      await t.db.insert(star).values({ userId, problemId: p.id });
      await t.db.insert(note).values({ userId, problemId: p.id, content: NOTE_DOC });
    }

    await t.db.delete(user).where(sql`${user.id} = 'u1'`);

    expect(await t.db.select({ userId: star.userId }).from(star)).toEqual([{ userId: "u2" }]);
    expect(await t.db.select({ userId: note.userId }).from(note)).toEqual([{ userId: "u2" }]);
  });

  // Catches: hard-deleting a problem silently dropping stars, notes or plan entries.
  it.each<[string, (problemId: string) => Promise<unknown>]>([
    ["a star", async (problemId) => t.db.insert(star).values({ userId: "u1", problemId })],
    [
      "a note",
      async (problemId) => t.db.insert(note).values({ userId: "u1", problemId, content: NOTE_DOC }),
    ],
    ["a study plan item", insertPlanWithItem],
  ])("refuses to delete a problem referenced by %s", async (_label, reference) => {
    await insertUser();
    const p = await insertProblem();
    await reference(p.id);
    await expect(t.db.delete(problem).where(sql`${problem.id} = ${p.id}`)).rejects.toThrow();
  });

  // Catches: replacing a plan's sections leaving orphan items behind.
  it("deleting a section or plan cascades to its items", async () => {
    const p = await insertProblem();
    const first = await insertPlanWithItem(p.id);
    await t.db.delete(studyPlanSection).where(sql`${studyPlanSection.id} = ${first.section.id}`);
    expect(await t.db.$count(studyPlanItem)).toBe(0);

    await t.db
      .insert(studyPlanSection)
      .values({ planId: first.plan.id, title: "S2", position: 0 })
      .returning();
    await t.db.delete(studyPlan).where(sql`${studyPlan.id} = ${first.plan.id}`);
    expect(await t.db.$count(studyPlanSection)).toBe(0);
  });

  // Catches: two sections claiming the same slot, making section order ambiguous.
  it("rejects two sections at the same position in one plan", async () => {
    const p = await insertProblem();
    const { plan } = await insertPlanWithItem(p.id);
    await expect(
      t.db.insert(studyPlanSection).values({ planId: plan.id, title: "Again", position: 0 }),
    ).rejects.toThrow();
  });

  // Catches: the activity heatmap and streak queries (one user's submissions over a date
  // range) having no index that leads with (user_id, created_at).
  it("serves a user's submissions over a date range from an index", async () => {
    await t.db.execute(sql`set enable_seqscan = off`);
    const plan = await rows<{ "QUERY PLAN": string }>(sql`
      explain select created_at from submission
      where user_id = 'u1' and created_at >= now() - interval '365 days'
      order by created_at`);
    expect(plan.map((r) => r["QUERY PLAN"]).join("\n")).toMatch(/submission_user_created_idx/);
  });
});
