import { cp, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { asc, eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { contest, contestProblem, problem, submission, user } from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";
import { parseUtcTime } from "./contest-loader.js";
import { ContentError, loadContentFromDisk } from "./loader.js";
import { syncContent } from "./sync.js";
import { REPO_ROOT, validatePy } from "./validate-py.js";

const VALID_FIXTURE = fileURLToPath(new URL("./__fixtures__/valid", import.meta.url));
const CONTEST = "fixture-round.yaml";
const TARGET = `contests/${CONTEST}`;

let t: TestDb;
let root: string;

beforeEach(async () => {
  t = await createTestDb();
  root = await mkdtemp(path.join(tmpdir(), "tensordojo-contests-"));
  await cp(VALID_FIXTURE, root, { recursive: true });
});
afterEach(async () => {
  await t.close();
  await rm(root, { recursive: true, force: true });
});

const seed = async () => syncContent(t.db, await loadContentFromDisk(root));
const contestPath = (file = CONTEST) => path.join(root, "contests", file);

async function edit(file: string, change: (text: string) => string) {
  const target = path.join(root, file);
  await writeFile(target, change(await readFile(target, "utf8")));
}

async function editProblem(slug: string, change: (text: string) => string) {
  const file = path.join(root, "problems", slug, "problem.yaml");
  await writeFile(file, change(await readFile(file, "utf8")));
}

async function editContest(change: (text: string) => string, file = CONTEST) {
  await writeFile(contestPath(file), change(await readFile(contestPath(file), "utf8")));
}

/** Every contest and contest problem row, with its xmin (it changes on every rewrite). */
async function snapshot() {
  const res = (await t.db.execute(sql`
    select 'contest' as t, slug as k, xmin::text as x, is_archived::text as v from contest
    union all select 'problem', contest_id || '/' || label, xmin::text, problem_id::text
      from contest_problem
    order by 1, 2`)) as unknown as { rows: Record<string, string>[] };
  return res.rows;
}

async function storedContest(slug: string) {
  const [row] = await t.db.select().from(contest).where(eq(contest.slug, slug));
  const problems = await t.db
    .select({ label: contestProblem.label, slug: problem.slug, points: contestProblem.points })
    .from(contestProblem)
    .innerJoin(problem, eq(problem.id, contestProblem.problemId))
    .where(eq(contestProblem.contestId, row!.id))
    .orderBy(asc(contestProblem.position));
  return { row: row!, problems };
}

describe("parseUtcTime", () => {
  // Catches: a contest window read differently from validate.py (local time, rolled-over
  // dates, fractional seconds), so the two validators disagree on when a contest runs.
  it.each([
    ["2027-01-31T18:00:00Z", "2027-01-31T18:00:00.000Z"],
    ["2028-02-29T00:00:00Z", "2028-02-29T00:00:00.000Z"],
    ["2027-02-29T00:00:00Z", null],
    ["2027-01-31T24:00:00Z", null],
    ["2027-01-31T18:00:00", null],
    ["2026-01-31T18:00:00+01:00", null],
    ["2027-01-31T18:00:00.500Z", null],
    ["1999-01-31T18:00:00Z", null],
  ])("%s", (input, expected) => {
    expect(parseUtcTime(input)?.toISOString() ?? null).toBe(expected);
  });
});

describe("the real content tree", () => {
  // Catches: the loader dropping a real contest file, or a sample contest naming a problem
  // that no longer exists.
  it("loads every contest file with problems that exist", async () => {
    const { problems, contests } = await loadContentFromDisk();
    const files = (await readdir(path.join(REPO_ROOT, "content", "contests"))).sort();
    expect(contests.map((c) => `${c.slug}.yaml`)).toEqual(files);
    const slugs = new Set(problems.map((p) => p.slug));
    for (const c of contests) {
      expect(c.problems.filter((p) => !slugs.has(p.slug))).toEqual([]);
    }
  });
});

describe("rejecting malformed contests", () => {
  // Each case breaks the fixture contest. The loader and validate.py must both reject it,
  // naming the same file and cause, and a seed must abort before writing anything.
  it.each<[string, (s: string) => string, RegExp]>([
    ["unknown top-level key", (s) => `${s}author: me\n`, /unknown key "author"/],
    [
      "a missing required key",
      (s) => s.replace(/^rated: true\n/m, ""),
      /rated: is required[\s\S]*rated: must be true or false/,
    ],
    [
      "a start that is not UTC",
      (s) => s.replace("starts_at: 2026-01-31T18:00:00Z", 'starts_at: "2026-01-31T18:00:00+01:00"'),
      /starts_at: must be a UTC time such as "2027-01-31T18:00:00Z"/,
    ],
    [
      "a date that does not exist",
      (s) => s.replace("ends_at: 2026-01-31T20:00:00Z", "ends_at: 2026-02-30T20:00:00Z"),
      /ends_at: must be a UTC time such as/,
    ],
    [
      "an end before the start",
      (s) => s.replace("ends_at: 2026-01-31T20:00:00Z", "ends_at: 2026-01-31T17:00:00Z"),
      /ends_at: must be after starts_at/,
    ],
    [
      "an end equal to the start",
      (s) => s.replace("ends_at: 2026-01-31T20:00:00Z", "ends_at: 2026-01-31T18:00:00Z"),
      /ends_at: must be after starts_at/,
    ],
    [
      "a contest longer than the bound",
      (s) => s.replace("ends_at: 2026-01-31T20:00:00Z", "ends_at: 2026-02-07T18:00:01Z"),
      /ends_at: a contest may last at most 7 days/,
    ],
    [
      "an unknown format",
      (s) => s.replace("format: icpc", "format: ioi"),
      /format: must be one of icpc/,
    ],
    [
      "rated as a string",
      (s) => s.replace("rated: true", 'rated: "yes"'),
      /rated: must be true or false/,
    ],
    [
      "no problems",
      (s) => s.replace(/problems:\n[\s\S]*$/, "problems: []\n"),
      /problems: needs at least one problem/,
    ],
    [
      "an unknown problem slug",
      (s) => s.replace("slug: beta", "slug: gamma"),
      /problems\.1\.slug: unknown problem slug "gamma"/,
    ],
    [
      "a problem listed twice",
      (s) => s.replace("slug: beta", "slug: alpha"),
      /problems\.1\.slug: problem "alpha" appears more than once in the contest/,
    ],
    [
      "a duplicate label",
      (s) => s.replace("label: B", "label: A"),
      /problems\.1\.label: label "A" appears more than once/,
    ],
    [
      "a label that is not one capital letter",
      (s) => s.replace("label: B", "label: b2"),
      /problems\.1\.label: must be one capital letter, A to Z/,
    ],
    [
      "zero points",
      (s) => s.replace("points: 100", "points: 0"),
      /problems\.0\.points: must be a positive integer/,
    ],
    [
      "points written as a float",
      (s) => s.replace("points: 100", "points: 100.0"),
      /problems\.0\.points: must be a positive integer/,
    ],
    [
      "an unknown problem key",
      (s) => s.replace("points: 100", "weight: 100"),
      /problems\.0: unknown key "weight"/,
    ],
    [
      "slug not matching the file name",
      (s) => s.replace("slug: fixture-round", "slug: other-round"),
      /slug "other-round" must equal the file name "fixture-round"/,
    ],
    [
      // The fixture's plan, lessons and beta's `related` all link to alpha and beta.
      "a contest still to start whose problems other content links to",
      (s) => s.replace(/2026-01-31/g, "2099-01-31"),
      /problems\.0\.slug: problem "alpha" is in a contest that has not started, so study-plans\/starter-plan\.yaml may not link to it/,
    ],
    [
      "raw HTML in the summary",
      (s) => s.replace('summary: "A fixture contest.', 'summary: "A <b>fixture</b> contest.'),
      /summary: .*HTML/,
    ],
  ])(
    "%s",
    async (_label, change, cause) => {
      await seed();
      const before = await snapshot();
      await editContest(change);

      const error = await seed().catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ContentError);
      const issues = (error as ContentError).issues;
      expect(issues.map((i) => i.problem)).toEqual(issues.map(() => TARGET));
      expect(issues.map((i) => i.message).join("\n")).toMatch(cause);
      expect(await snapshot()).toEqual(before);

      const py = await validatePy(root);
      expect(py.code).toBe(1);
      expect(py.stdout.match(/^FAIL .*$/gm)).toEqual([`FAIL ${TARGET}`]);
      expect(py.stdout).toMatch(cause);
      expect(py.stdout).not.toMatch(/validator crashed|Traceback/);
      // Same messages, same order: the two validators are one rule set.
      const pyMessages = py.stdout
        .split(/\r?\n/)
        .filter((line) => line.startsWith("  - "))
        .map((line) => line.slice(4));
      expect(pyMessages).toEqual(issues.map((i) => i.message));
    },
    60_000,
  );

  // Catches: a hidden problem reachable through a Markdown link in prose, which the list
  // fields above do not cover.
  it("rejects Markdown links to a problem of a contest still to start, in both validators", async () => {
    // A future contest with beta alone, and no list or related field linking to beta.
    await editContest((s) =>
      s
        .replace(/2026-01-31/g, "2099-01-31")
        .replace(/problems:\n[\s\S]*$/, "problems:\n  - label: A\n    slug: beta\n"),
    );
    await edit("problems/alpha/problem.yaml", (s) => s.replace(/^related: .*$/m, "related: []"));
    await edit("courses/fixture-course/more/third-lesson.md", (s) =>
      s.replace("problems: [beta]\n", "").concat("\nThen try [beta](/problems/beta).\n"),
    );
    await edit("problems/alpha/statement.md", (s) =>
      s.replace(
        "Add one to every element.",
        "Add one to every element, like [beta](/problems/beta).",
      ),
    );
    await writeFile(
      path.join(root, "study-plans", "starter-plan.yaml"),
      [
        "slug: starter-plan",
        'title: "Starter Plan"',
        'description: "Start here, then see [beta](/problems/beta#examples)."',
        "position: 1",
        "sections:",
        '  - title: "First steps"',
        "    problems: [alpha]",
        "",
      ].join("\n"),
    );
    const labels = [
      "courses/fixture-course/more/third-lesson.md",
      "problems/alpha/statement.md",
      "study-plans/starter-plan.yaml",
    ];
    const messages = labels.map(
      (label) =>
        `problems.0.slug: problem "beta" is in a contest that has not started, so ${label} may not link to it`,
    );
    const error = (await loadContentFromDisk(root).catch((e: unknown) => e)) as ContentError;
    expect(error).toBeInstanceOf(ContentError);
    expect(error.issues).toEqual(messages.map((message) => ({ problem: TARGET, message })));
    const py = await validatePy(root);
    expect(py.stdout.match(/^FAIL .*$/gm)).toEqual([`FAIL ${TARGET}`]);
    const pyMessages = py.stdout
      .split(/\r?\n/)
      .filter((line) => line.startsWith("  - "))
      .map((line) => line.slice(4));
    expect(pyMessages).toEqual(messages);
  }, 60_000);

  // Catches: one problem in two contests, which would hide and reveal it on two schedules.
  it("rejects a problem that is already in another contest, in both validators", async () => {
    await writeFile(
      contestPath("second-round.yaml"),
      (await readFile(contestPath(), "utf8")).replace("slug: fixture-round", "slug: second-round"),
    );
    const error = (await loadContentFromDisk(root).catch((e: unknown) => e)) as ContentError;
    const messages = [
      'problems.0.slug: problem "alpha" is already in contests/fixture-round.yaml',
      'problems.1.slug: problem "beta" is already in contests/fixture-round.yaml',
    ];
    expect(error.issues).toEqual(
      messages.map((message) => ({ problem: "contests/second-round.yaml", message })),
    );
    const py = await validatePy(root);
    expect(py.stdout.match(/^FAIL .*$/gm)).toEqual(["FAIL contests/second-round.yaml"]);
    for (const message of messages) expect(py.stdout).toContain(message);
  }, 60_000);

  // Catches: a file with the wrong extension silently ignored by one validator.
  it("rejects a file that is not <slug>.yaml in both validators", async () => {
    await cp(contestPath(), contestPath("fixture-round.yml"));
    const error = (await loadContentFromDisk(root).catch((e: unknown) => e)) as ContentError;
    expect(error.issues).toEqual([
      { problem: "contests/fixture-round.yml", message: "not a <slug>.yaml file" },
    ]);
    const py = await validatePy(root);
    expect(py.stdout.match(/^FAIL .*$/gm)).toEqual(["FAIL contests/fixture-round.yml"]);
  }, 60_000);

  // Catches: validate.py and the loader disagreeing on the valid fixture itself, which would
  // make every case above pass for the wrong reason.
  it("both accept the valid fixture", async () => {
    const { contests } = await loadContentFromDisk(root);
    expect(contests.map((c) => c.slug)).toEqual(["fixture-round"]);
    const py = await validatePy(root);
    expect(py).toMatchObject({ code: 0 });
    expect(py.stdout).toContain("1/1 contests OK");
  }, 60_000);
});

describe("syncing contests", () => {
  // Catches: contest fields lost between YAML and the row, or problems stored out of order.
  it("stores every contest field and its problems in order", async () => {
    await seed();
    const { row, problems } = await storedContest("fixture-round");
    expect(row).toMatchObject({
      title: "Fixture Round",
      summary: "A fixture contest.\n\nIt has two problems.",
      startsAt: new Date("2026-01-31T18:00:00Z"),
      endsAt: new Date("2026-01-31T20:00:00Z"),
      format: "icpc",
      rated: true,
      isArchived: false,
    });
    expect(problems).toEqual([
      { label: "A", slug: "alpha", points: 100 },
      { label: "B", slug: "beta", points: null },
    ]);
  });

  // Catches: a re-seed rewriting unchanged contests, or an edit appending to the old problem
  // list instead of replacing it.
  it("leaves an unchanged contest alone and replaces an edited one's problems", async () => {
    expect((await seed()).contests).toEqual({ created: 1, updated: 0, unchanged: 0, archived: 0 });
    const before = await snapshot();
    expect((await seed()).contests).toEqual({ created: 0, updated: 0, unchanged: 1, archived: 0 });
    expect(await snapshot()).toEqual(before);

    const id = (await storedContest("fixture-round")).row.id;
    await editContest((s) =>
      s.replace(/problems:\n[\s\S]*$/, "problems:\n  - label: A\n    slug: beta\n"),
    );
    expect((await seed()).contests).toEqual({ created: 0, updated: 1, unchanged: 0, archived: 0 });
    const edited = await storedContest("fixture-round");
    expect(edited.row.id).toBe(id);
    expect(edited.problems).toEqual([{ label: "A", slug: "beta", points: null }]);
  });

  // Catches: a new contest silently hiding a problem people already practise, instead of the
  // seed stopping and saying why.
  it("refuses a contest still to start whose problem already has submissions", async () => {
    await seed();
    const before = await snapshot();
    const [alpha] = await t.db.select().from(problem).where(eq(problem.slug, "alpha"));
    await t.db.insert(user).values({ id: "u1", name: "U", email: "u1@example.com" });
    await t.db.insert(submission).values({
      userId: "u1",
      problemId: alpha!.id,
      code: "x",
      verdict: "wrong_answer",
      passed: 0,
      total: 1,
    });
    // Move the fixture contest to the future, and drop the plan and lesson links that the
    // validators would otherwise reject first.
    await editContest((s) => s.replace(/2026-01-31/g, "2099-01-31"));
    await rm(path.join(root, "study-plans"), { recursive: true });
    await rm(path.join(root, "courses"), { recursive: true });
    await rm(path.join(root, "roadmaps"), { recursive: true });
    await editProblem("alpha", (s) => s.replace(/^related: .*$/m, "related: []"));

    const error = await syncContent(t.db, await loadContentFromDisk(root), {
      allowEmptyStudyPlans: true,
      allowEmptyCourses: true,
      allowEmptyRoadmaps: true,
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ContentError);
    expect((error as ContentError).issues).toEqual([
      {
        problem: TARGET,
        message: expect.stringMatching(
          /^problems\.0\.slug: problem "alpha" already has submissions/,
        ),
      },
    ]);
    expect(await snapshot()).toEqual(before);
  });

  // Catches: entrants holding the tests and solution of a problem that anyone could practise
  // before, though nobody submitted it.
  it("refuses an unfinished contest whose problem was already open", async () => {
    await rm(path.join(root, "study-plans"), { recursive: true });
    await rm(path.join(root, "courses"), { recursive: true });
    await rm(path.join(root, "roadmaps"), { recursive: true });
    await editProblem("alpha", (s) => s.replace(/^related: .*$/m, "related: []"));
    const sync = async (now: string) =>
      syncContent(t.db, await loadContentFromDisk(root), {
        allowEmptyStudyPlans: true,
        allowEmptyCourses: true,
        allowEmptyRoadmaps: true,
        now: new Date(now),
      });
    const refusal = async (now: string) => {
      const error = await sync(now).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ContentError);
      return (error as ContentError).issues[0]!.message;
    };
    // New problems with their contest, then changes to it before its end.
    await sync("2026-01-01T00:00:00Z");
    await editContest((s) => s.replace("20:00:00Z", "21:00:00Z"));
    expect((await sync("2026-01-31T19:59:00Z")).contests.updated).toBe(1);

    // Over at 21:00, so the problems opened; extending it now comes too late.
    await editContest((s) => s.replace("21:00:00Z", "22:00:00Z"));
    expect(await refusal("2026-01-31T21:30:00Z")).toMatch(/"alpha" is already open for practice/);
    // Nor may a later contest use them.
    await editContest((s) => s.replace(/2026-01-31/g, "2026-03-01"));
    expect(await refusal("2026-02-10T00:00:00Z")).toMatch(/"alpha" is already open for practice/);
  });

  // Catches: a contest that leaves the content tree being deleted (taking its registrations
  // and attempts with it) instead of archived, and coming back as a new row.
  it("archives a removed contest and revives it under the same id", async () => {
    await seed();
    const id = (await storedContest("fixture-round")).row.id;
    await rm(contestPath());

    const refused = await seed().catch((e: unknown) => e);
    expect(refused).toBeInstanceOf(ContentError);
    expect((refused as ContentError).issues[0]!.message).toContain("--allow-empty-contests");

    const content = await loadContentFromDisk(root);
    expect((await syncContent(t.db, content, { allowEmptyContests: true })).contests).toEqual({
      created: 0,
      updated: 0,
      unchanged: 0,
      archived: 1,
    });
    expect((await storedContest("fixture-round")).row.isArchived).toBe(true);

    await cp(path.join(VALID_FIXTURE, "contests", CONTEST), contestPath());
    expect((await seed()).contests).toMatchObject({ updated: 1, archived: 0 });
    const revived = await storedContest("fixture-round");
    expect(revived.row).toMatchObject({ id, isArchived: false });
  });
});
