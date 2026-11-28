import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { sql } from "drizzle-orm";
import type { Pool } from "pg";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, problem, solved, submission, testCase, user } from "./index.js";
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
      "problem",
      "problem_tag",
      "session",
      "solved",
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
      expect(before.length).toBeGreaterThan(0);
    } finally {
      await handle.close();
    }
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
