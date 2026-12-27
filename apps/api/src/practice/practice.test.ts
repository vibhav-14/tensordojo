import type {
  LeaderboardDto,
  PracticeSubmissionDto,
  PracticeSubmissionRequestDto,
  PracticeTestsDto,
  ProblemDetailDto,
  SubmissionSummaryDto,
} from "@tensordojo/shared";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { createAuth } from "../auth/auth.js";
import { authClient, TEST_ENV } from "../auth/testing.js";
import { loadProblemsFromDisk } from "../content/loader.js";
import { syncProblems } from "../content/sync.js";
import {
  contest,
  contestProblem,
  problem,
  solved,
  submission,
  user,
  type Db,
} from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";
import { recordSubmission } from "../execution/queries.js";
import { signedInUser } from "../profiles/testing.js";

const SETUP_TIMEOUT_MS = 60_000;
const SLUG = "sigmoid";
const CONTEST_SLUG = "matrix-transpose";
const PROGRAM_SLUG = "count-distinct-lines";
const STARTS = new Date("2030-01-01T10:00:00Z");
const ENDS = new Date("2030-01-01T12:00:00Z");

let t: TestDb;
let db: Db;
let client: ReturnType<typeof authClient>;
let me: Awaited<ReturnType<typeof signedInUser>>;
let clock: () => Date = () => new Date();

const data = async <T>(res: Response) => ((await res.json()) as { data: T }).data;
const testsOf = async (slug: string) =>
  data<PracticeTestsDto>(await client.get(`/api/problems/${slug}/tests`));
const problemId = async (slug: string) =>
  (await db.select({ id: problem.id }).from(problem).where(eq(problem.slug, slug)))[0]!.id;

/** A practice submission of `slug` with every case passed, or the first `failed` ones failed. */
async function submissionFor(slug: string, failed = 0): Promise<PracticeSubmissionRequestDto> {
  const { cases } = await testsOf(slug);
  return {
    code: "def sigmoid(x):\n    return x\n",
    verdict: failed > 0 ? "wrong_answer" : "accepted",
    cases: cases.map(({ id }, i) => ({
      id,
      status: i < failed ? "failed" : "passed",
      runtimeMs: 2,
    })),
  };
}
const send = (slug: string, body: unknown, cookie = me.cookie) =>
  client.post(`/api/problems/${slug}/practice`, body, { cookie });

beforeAll(async () => {
  t = await createTestDb();
  db = t.db;
  await syncProblems(db, await loadProblemsFromDisk());
  const auth = createAuth({ db, env: TEST_ENV });
  // No judge: practice must work where none is running.
  client = authClient(
    createApp(
      { webOrigin: TEST_ENV.WEB_ORIGIN, exposeErrorDetails: true },
      { db, auth, clock: () => clock() },
    ),
  );
  me = await signedInUser(client);
  await db.update(user).set({ username: "me" }).where(eq(user.id, me.id));
  const [row] = await db
    .insert(contest)
    .values({
      slug: "round",
      title: "Round",
      summary: "",
      startsAt: STARTS,
      endsAt: ENDS,
      format: "icpc",
      rated: true,
      contentHash: "x",
    })
    .returning({ id: contest.id });
  await db.insert(contestProblem).values({
    contestId: row!.id,
    problemId: await problemId(CONTEST_SLUG),
    label: "A",
    position: 0,
  });
}, SETUP_TIMEOUT_MS);

beforeEach(async () => {
  clock = () => new Date();
  await db.delete(submission);
  await db.delete(solved);
});

afterAll(async () => {
  await t?.close();
});

describe("GET /problems/:slug/tests", () => {
  it("gives a visitor everything needed to run the problem, public cases first", async () => {
    const res = await client.get(`/api/problems/${SLUG}/tests`);
    expect(res.headers.get("cache-control")).toBe("public, max-age=60");
    const tests = await data<PracticeTestsDto>(res);
    expect(tests.functionName).toBe("sigmoid");
    expect(tests.referenceSolution).toContain("def sigmoid");
    const publicFlags = tests.cases.map((c) => c.isPublic);
    expect(publicFlags).toEqual([...publicFlags].sort((a, b) => Number(b) - Number(a)));
    expect(publicFlags).toContain(false);
  });

  // Catches: a contest's tests or its reference solution reaching a browser before it has ended.
  it("stays closed for a contest problem until the contest has ended", async () => {
    const at = async (date: Date) => {
      clock = () => date;
      const tests = await client.get(`/api/problems/${CONTEST_SLUG}/tests`);
      const detail = await client.get(`/api/problems/${CONTEST_SLUG}`);
      const practice = await send(CONTEST_SLUG, {
        code: "x",
        verdict: "accepted",
        cases: [{ id: "a", status: "passed", runtimeMs: 1 }],
      });
      const runsIn = detail.ok ? (await data<ProblemDetailDto>(detail)).runsIn : null;
      return {
        tests: tests.status,
        practice: practice.status,
        runsIn,
        body: tests.ok ? "" : await tests.text(),
      };
    };
    expect(await at(new Date(STARTS.getTime() - 1))).toMatchObject({
      tests: 404,
      practice: 404,
      runsIn: null,
    });
    const running = await at(STARTS);
    expect(running).toMatchObject({ tests: 409, practice: 409, runsIn: "judge" });
    expect(running.body).not.toContain("def ");
    expect(await at(new Date(ENDS.getTime() - 1))).toMatchObject({ tests: 409, runsIn: "judge" });
    // 409 for practice here is about its made-up case, not the contest.
    expect(await at(ENDS)).toMatchObject({ tests: 200, runsIn: "browser" });
  });

  // Catches: a contest that is over opening a problem that an upcoming one still needs closed.
  it("stays closed while any one of its contests has not ended", async () => {
    const old = { slug: "old-round", title: "Old", summary: "", format: "icpc" as const };
    const [row] = await db
      .insert(contest)
      .values({
        ...old,
        startsAt: new Date("2029-01-01T10:00:00Z"),
        endsAt: new Date("2029-01-01T12:00:00Z"),
        rated: false,
        contentHash: "y",
      })
      .returning({ id: contest.id });
    const id = await problemId(CONTEST_SLUG);
    await db
      .insert(contestProblem)
      .values({ contestId: row!.id, problemId: id, label: "A", position: 0 });
    clock = () => new Date(STARTS.getTime() - 1);
    expect((await client.get(`/api/problems/${CONTEST_SLUG}/tests`)).status).toBe(409);
    await db.delete(contest).where(eq(contest.id, row!.id));
  });

  it("does not give out an archived problem", async () => {
    const archived = (isArchived: boolean) =>
      db.update(problem).set({ isArchived }).where(eq(problem.slug, "leaky-relu"));
    await archived(true);
    expect((await client.get("/api/problems/leaky-relu/tests")).status).toBe(404);
    await archived(false);
  });

  it("refuses a program problem and an unknown one", async () => {
    expect((await client.get(`/api/problems/${PROGRAM_SLUG}/tests`)).status).toBe(409);
    expect((await client.get("/api/problems/nope/tests")).status).toBe(404);
  });
});

describe("POST /problems/:slug/practice", () => {
  it("stores the result as not verified and marks the problem solved once", async () => {
    const body = await submissionFor(SLUG);
    const first = await data<PracticeSubmissionDto>(await send(SLUG, body));
    expect(first.firstSolve).toBe(true);
    expect((await data<PracticeSubmissionDto>(await send(SLUG, body))).firstSolve).toBe(false);

    const list = await data<SubmissionSummaryDto[]>(
      await client.get(`/api/problems/${SLUG}/submissions`, me.cookie),
    );
    expect(list.map((s) => s.verified)).toEqual([false, false]);
    const detail = await data<ProblemDetailDto>(
      await client.get(`/api/problems/${SLUG}`, me.cookie),
    );
    expect(detail.solved).toBe(true);
    const rows = await db.select().from(submission).where(eq(submission.userId, me.id));
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      verified: false,
      verdict: "accepted",
      passed: body.cases.length,
    });
  });

  // Catches: a made-up practice result earning a place on the leaderboard.
  it("does not count on the leaderboard until the judge has checked a solve", async () => {
    await send(SLUG, await submissionFor(SLUG));
    const board = async () => data<LeaderboardDto>(await client.get("/api/leaderboard", me.cookie));
    expect((await board()).total).toBe(0);
    const id = await problemId(SLUG);
    const judged = {
      code: "x",
      language: "python",
      verdict: "accepted",
      passed: 1,
      total: 1,
    } as const;
    const again = await recordSubmission(db, {
      ...judged,
      userId: me.id,
      problemId: id,
      runtimeMs: 1,
      details: [],
      verified: true,
    });
    expect(again.firstSolve).toBe(false);
    expect(await board()).toMatchObject({ total: 1, viewer: { solved: 1 } });
    const [row] = await db
      .select()
      .from(solved)
      .where(and(eq(solved.userId, me.id), eq(solved.problemId, id)));
    // A later practice solve leaves the verified time alone.
    await send(SLUG, await submissionFor(SLUG));
    expect(await db.select().from(solved).where(eq(solved.userId, me.id))).toEqual([row]);
  });

  it("stores a wrong answer without solving the problem", async () => {
    const res = await data<PracticeSubmissionDto>(await send(SLUG, await submissionFor(SLUG, 1)));
    expect(res.firstSolve).toBe(false);
    expect(await db.select().from(solved)).toEqual([]);
  });

  it("refuses visitors, results that contradict themselves and results of other tests", async () => {
    const body = await submissionFor(SLUG);
    expect((await client.post(`/api/problems/${SLUG}/practice`, body)).status).toBe(401);
    expect((await send(SLUG, { ...body, verdict: "wrong_answer" })).status).toBe(400);
    const oneFailed = await submissionFor(SLUG, 1);
    expect((await send(SLUG, { ...oneFailed, verdict: "accepted" })).status).toBe(400);
    expect((await send(SLUG, { ...body, verdict: "internal_error" })).status).toBe(400);
    expect((await send(SLUG, { ...body, cases: body.cases.slice(1) })).status).toBe(409);
    expect((await send(SLUG, { ...body, cases: [...body.cases].reverse() })).status).toBe(409);
    expect((await send(SLUG, { ...body, code: "x".repeat(64 * 1024 + 1) })).status).toBe(400);
    expect(await db.select().from(submission)).toEqual([]);
  });

  it("limits how many submissions a user can store in a minute", async () => {
    const body = await submissionFor(SLUG, 1);
    for (let i = 0; i < 10; i += 1) expect((await send(SLUG, body)).status).toBe(200);
    const res = await send(SLUG, body);
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("60");
    // Catches: parallel requests all being counted before any of them is stored.
    await db.delete(submission);
    const burst = await Promise.all(Array.from({ length: 25 }, () => send(SLUG, body)));
    expect(burst.filter((r) => r.status === 200)).toHaveLength(10);
    const now = Date.now();
    clock = () => new Date(now + 61_000);
    expect((await send(SLUG, body)).status).toBe(200);
  });
});
