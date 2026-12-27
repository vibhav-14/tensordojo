import type {
  CompanyDto,
  ContestDetailDto,
  ContestListDto,
  ContestRegistrationDto,
  ContestScoreboardDto,
  JudgeExecuteRequest,
  JudgeExecuteResponse,
  JudgeVerdict,
  LessonDto,
  ProblemDetailDto,
  ProblemListDto,
  ProblemOfTheDayDto,
  StudyPlanDto,
  SubmitResultDto,
  TagDto,
} from "@tensordojo/shared";
import { and, eq, inArray, like } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { createAuth } from "../auth/auth.js";
import { authClient, TEST_ENV } from "../auth/testing.js";
import { loadContentFromDisk } from "../content/loader.js";
import { syncContent } from "../content/sync.js";
import {
  contest,
  contestProblem,
  contestSubmission,
  problem,
  submission,
  type Db,
} from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";
import type { JudgeClient } from "../execution/judge-client.js";
import type { ExecutionRateLimits } from "../execution/router.js";
import { SCOREBOARD_MAX_AGE_SECONDS } from "./router.js";

const SETUP_TIMEOUT_MS = 60_000;
const MINUTE_MS = 60_000;
const GENEROUS_LIMITS: ExecutionRateLimits = {
  run: { max: 1000, windowMs: MINUTE_MS },
  submit: { max: 1000, windowMs: MINUTE_MS },
};
const T0 = new Date("2027-03-01T12:00:00Z");
const at = (minutes: number) => new Date(T0.getTime() + minutes * MINUTE_MS);
const SIGMOID_CODE = "def sigmoid(x):\n    return x\n";
const RELU_CODE = "def leaky_relu(x, alpha):\n    return x\n";

let t: TestDb;
let db: Db;
let now = T0;
let verdict: JudgeVerdict = "accepted";
const judged: JudgeExecuteRequest[] = [];

function judgeResult(req: JudgeExecuteRequest): JudgeExecuteResponse {
  const status =
    verdict === "accepted" ? "passed" : verdict === "wrong_answer" ? "failed" : "not_run";
  const cases = req.cases.map((c) => ({
    id: c.id,
    status,
    actual: null,
    expected: null,
    stdout: "",
    error: null,
    runtime_ms: 1,
  })) as JudgeExecuteResponse["cases"];
  const passed = status === "passed" ? cases.length : 0;
  return { verdict, passed, total: cases.length, runtime_ms: 1, cases, stderr: "" };
}

const fakeJudge: JudgeClient = {
  async execute(req) {
    judged.push(req);
    return judgeResult(req);
  },
  async health() {
    return { ok: true, docker: true, runner_image: true, sandbox: "docker" };
  },
};

function buildApp(rateLimits = GENEROUS_LIMITS, originSecret?: string) {
  const auth = createAuth({ db, env: TEST_ENV });
  return createApp(
    { webOrigin: TEST_ENV.WEB_ORIGIN, exposeErrorDetails: true, originSecret },
    { db, auth, judge: fakeJudge, rateLimits, clock: () => now },
  );
}

let client: ReturnType<typeof authClient>;

beforeAll(async () => {
  t = await createTestDb();
  db = t.db;
  await syncContent(db, await loadContentFromDisk());
  client = authClient(buildApp());
}, SETUP_TIMEOUT_MS);

afterAll(async () => {
  await t.close();
});

beforeEach(() => {
  now = T0;
  verdict = "accepted";
  judged.length = 0;
});

const TEST_CONTEST_PREFIX = "test-contest-";

// Each test's contests are archived after it, so none hides a problem from the next test.
afterEach(async () => {
  await db
    .update(contest)
    .set({ isArchived: true })
    .where(like(contest.slug, `${TEST_CONTEST_PREFIX}%`));
});

let contestCounter = 0;

/** A live contest over `slugs` (labelled A, B, ...) running from `start` to `end` minutes. */
async function insertContest(slugs: string[], start: number, end: number) {
  contestCounter += 1;
  const slug = `${TEST_CONTEST_PREFIX}${contestCounter}`;
  const [row] = await db
    .insert(contest)
    .values({
      slug,
      title: `Test Contest ${contestCounter}`,
      summary: "A test contest.",
      startsAt: at(start),
      endsAt: at(end),
      format: "icpc",
      rated: false,
      contentHash: "test",
    })
    .returning({ id: contest.id });
  const problems = await db
    .select({ id: problem.id, slug: problem.slug })
    .from(problem)
    .where(inArray(problem.slug, slugs));
  const idOf = new Map(problems.map((p) => [p.slug, p.id]));
  await db.insert(contestProblem).values(
    slugs.map((s, position) => ({
      contestId: row!.id,
      problemId: idOf.get(s)!,
      label: String.fromCharCode(65 + position),
      position,
    })),
  );
  return { slug, id: row!.id };
}

let usernameCounter = 0;

/** A signed-in user with a unique username starting with `handle` (registering needs one). */
async function newUser(handle = "ada", c = client, { withUsername = true } = {}) {
  const { cookie } = await c.signUp(undefined, { name: `Real Name of ${handle}` });
  const me = (await (await c.get("/api/me", cookie)).json()) as { data: { id: string } };
  usernameCounter += 1;
  const username = `${handle}-${usernameCounter}`;
  if (withUsername) {
    const res = await c.patch("/api/me/username", { username }, cookie);
    expect(res.status, await res.clone().text()).toBe(200);
  }
  return { cookie, id: me.data.id, username };
}

async function dataOf<T>(res: Response): Promise<T> {
  const body = (await res.json()) as { status: string; data: T };
  expect(body.status, JSON.stringify(body)).toBe("success");
  return body.data;
}

const register = (slug: string, cookie?: string, c = client) =>
  c.post(`/api/contests/${slug}/register`, {}, { cookie });

const contestSubmit = (
  slug: string,
  label: string,
  cookie: string,
  code = SIGMOID_CODE,
  c = client,
) => c.post(`/api/contests/${slug}/problems/${label}/submit`, { code }, { cookie });

const detail = async (slug: string, cookie?: string) =>
  dataOf<ContestDetailDto>(await client.get(`/api/contests/${slug}`, cookie));

const scoreboard = async (slug: string) =>
  dataOf<ContestScoreboardDto>(await client.get(`/api/contests/${slug}/scoreboard`));

describe("hidden problems of upcoming contests", () => {
  const HIDDEN = "leaky-relu";
  /** Given to HIDDEN alone. */
  const COMPANY = "Test Company";
  // Content that points at HIDDEN: a study plan, a lesson's practice list, sigmoid's related.
  const PLAN = "neural-network-building-blocks";
  const LESSON = "mathematics-for-machine-learning/lessons/derivatives";
  const slugsOf = (problems: { slug: string }[]) => problems.map((p) => p.slug);

  /** Whether each public route still shows the problem to a signed-in user at `now`. */
  async function publicView(cookie: string) {
    const list = await dataOf<ProblemListDto>(
      await client.get(`/api/problems?q=${HIDDEN}`, cookie),
    );
    const tags = await dataOf<TagDto[]>(await client.get("/api/tags"));
    const companies = await dataOf<CompanyDto[]>(await client.get("/api/companies"));
    const res = {
      catalogue: list.items.some((p) => p.slug === HIDDEN),
      detail: (await client.get(`/api/problems/${HIDDEN}`, cookie)).status,
      run: (await client.post(`/api/problems/${HIDDEN}/run`, { code: RELU_CODE }, { cookie }))
        .status,
      submit: (await client.post(`/api/problems/${HIDDEN}/submit`, { code: RELU_CODE }, { cookie }))
        .status,
      submissions: (await client.get(`/api/problems/${HIDDEN}/submissions`, cookie)).status,
      tagCount: tags.reduce((n, tag) => n + tag.problemCount, 0),
      company: companies.some((c) => c.name === COMPANY),
      star: (await client.put(`/api/problems/${HIDDEN}/star`, {}, cookie)).status,
      note: (await client.get(`/api/problems/${HIDDEN}/note`, cookie)).status,
      starredList: (await dataOf<{ slug: string }[]>(await client.get("/api/me/stars", cookie)))
        .map((p) => p.slug)
        .includes(HIDDEN),
      studyPlan: slugsOf(
        (
          await dataOf<StudyPlanDto>(await client.get(`/api/study-plans/${PLAN}`, cookie))
        ).sections.flatMap((section) => section.problems),
      ).includes(HIDDEN),
      lesson: slugsOf(
        (await dataOf<LessonDto>(await client.get(`/api/courses/${LESSON}`, cookie))).problems,
      ).includes(HIDDEN),
      related: slugsOf(
        (await dataOf<ProblemDetailDto>(await client.get("/api/problems/sigmoid", cookie))).related,
      ).includes(HIDDEN),
    };
    return res;
  }

  // Catches: a contest problem leaking before the start through any public route (the
  // catalogue, its detail page, tag counts, companies, running and submitting code, its star and note
  // routes, the starred list, a study plan, a lesson or a related link), or staying hidden
  // once the contest has started or ended.
  it("hides the problem from the catalogue, detail, run and submit until the start", async () => {
    const { cookie } = await newUser();
    await db.update(problem).set({ company: COMPANY }).where(eq(problem.slug, HIDDEN));
    now = at(-1);
    const before = await publicView(cookie);
    const ownTags = await tagsOf(HIDDEN);
    const hidden = await insertContest([HIDDEN], 0, 60);
    judged.length = 0;
    const blocked = await publicView(cookie);
    expect(blocked).toEqual({
      catalogue: false,
      detail: 404,
      run: 404,
      submit: 404,
      submissions: 404,
      tagCount: before.tagCount - ownTags,
      company: false,
      star: 404,
      note: 404,
      starredList: false,
      studyPlan: false,
      lesson: false,
      related: false,
    });
    expect(judged).toEqual([]);

    now = at(0);
    expect(await publicView(cookie)).toMatchObject({
      catalogue: true,
      detail: 200,
      run: 200,
      submit: 200,
      submissions: 200,
      tagCount: before.tagCount,
      company: true,
      star: 200,
      note: 200,
      starredList: true,
      studyPlan: true,
      lesson: true,
      related: true,
    });
    now = at(61);
    expect(await publicView(cookie)).toMatchObject({ catalogue: true, detail: 200 });

    // An archived contest hides nothing.
    now = at(-1);
    await db.update(contest).set({ isArchived: true }).where(eq(contest.id, hidden.id));
    expect(await publicView(cookie)).toMatchObject({ catalogue: true, detail: 200, run: 200 });
  });

  // Catches: a problem hidden again by a later contest after an earlier one made it public,
  // which would pull a known, practised problem out of everyone's catalogue.
  it("keeps a problem public once any contest holding it has started", async () => {
    const { cookie } = await newUser();
    await insertContest([HIDDEN], -100, -40);
    await insertContest([HIDDEN], 10, 70);
    now = at(0);
    expect(await publicView(cookie)).toMatchObject({ catalogue: true, detail: 200, run: 200 });
  });

  // Catches: the problem of the day picking a hidden problem and so revealing it.
  it("never picks a hidden problem as the problem of the day", async () => {
    const free = await db
      .select({ slug: problem.slug })
      .from(problem)
      .where(and(eq(problem.isArchived, false), eq(problem.isPremium, false)));
    // The seeded warm-up round has started, so its problems stay public whatever comes later.
    const PUBLIC_FOR_GOOD = ["sigmoid", "mean-squared-error", "stable-softmax"];
    const others = free.map((p) => p.slug).filter((s) => !PUBLIC_FOR_GOOD.includes(s));
    // Labels run A to Z, so hide the rest in as many contests as that takes.
    for (let i = 0; i < others.length; i += 26) {
      await insertContest(others.slice(i, i + 26), 10, 70);
    }
    now = at(0);
    const potd = await dataOf<ProblemOfTheDayDto>(await client.get("/api/potd"));
    expect(PUBLIC_FOR_GOOD).toContain(potd.problem.slug);
  });

  async function tagsOf(slug: string) {
    return (await dataOf<{ tags: TagDto[] }>(await client.get(`/api/problems/${slug}`))).tags
      .length;
  }
});

describe("contest constraints", () => {
  // Catches: a row written around the validators (a script, a bad migration) storing a window
  // or a problem entry the scoring and hiding logic do not expect.
  it("refuses a window that ends before it starts, and bad problem entries", async () => {
    const c = await insertContest(["sigmoid"], 0, 60);
    await expect(
      db
        .update(contest)
        .set({ endsAt: at(-1) })
        .where(eq(contest.id, c.id)),
    ).rejects.toThrow();
    const [relu] = await db.select().from(problem).where(eq(problem.slug, "leaky-relu"));
    const entry = { contestId: c.id, problemId: relu!.id, label: "B", position: 1 };
    for (const bad of [{ label: "b" }, { points: 0 }, { position: -1 }, { position: 0 }]) {
      await expect(db.insert(contestProblem).values({ ...entry, ...bad })).rejects.toThrow();
    }
  });
});

describe("registration", () => {
  // Catches: anonymous registration, double registration changing the time, or registering
  // after the end.
  it("registers a signed-in user before the end, once", async () => {
    const c = await insertContest(["sigmoid"], 10, 70);
    const { cookie } = await newUser();
    expect((await register(c.slug)).status).toBe(401);

    now = at(0);
    const first = await dataOf<ContestRegistrationDto>(await register(c.slug, cookie));
    expect(first.registeredAt).toBe(at(0).toISOString());
    now = at(20);
    const again = await dataOf<ContestRegistrationDto>(await register(c.slug, cookie));
    expect(again).toEqual(first);

    const seen = await detail(c.slug, cookie);
    expect(seen).toMatchObject({ registered: true, registrantCount: 1, registration: first });
    expect((await detail(c.slug)).registration).toBeNull();

    now = at(70);
    const { cookie: late } = await newUser();
    const refused = await register(c.slug, late);
    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({ message: "This contest has ended" });
  });

  // Catches: an entrant without a username registering, whose real name would then be the
  // only thing a scoreboard could show.
  it("asks for a username before registering", async () => {
    const c = await insertContest(["sigmoid"], 10, 70);
    const { cookie } = await newUser("nameless", client, { withUsername: false });
    const refused = await register(c.slug, cookie);
    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({ message: "Choose a username first" });
    expect((await detail(c.slug, cookie)).registration).toBeNull();
  });

  // Catches: registering for a contest that does not exist or was archived.
  it("answers 404 for an unknown or archived contest", async () => {
    const { cookie } = await newUser();
    expect((await register("no-such-contest", cookie)).status).toBe(404);
    const c = await insertContest(["sigmoid"], 10, 70);
    await db.update(contest).set({ isArchived: true }).where(eq(contest.id, c.id));
    expect((await register(c.slug, cookie)).status).toBe(404);
    expect((await client.get(`/api/contests/${c.slug}`)).status).toBe(404);
  });
});

describe("contest submit", () => {
  // Catches: submissions accepted outside the window or from someone not registered, judged
  // and recorded anyway.
  it.each([
    ["before the start", -1, true, 409, "This contest is not running"],
    ["at the end", 60, true, 409, "This contest is not running"],
    ["unregistered while running", 30, false, 403, "Register for this contest to submit"],
  ])("refuses a submit %s", async (_label, minute, registered, status, message) => {
    const c = await insertContest(["sigmoid"], 0, 60);
    const { cookie } = await newUser();
    now = at(-5);
    if (registered) await register(c.slug, cookie);
    now = at(minute);
    const res = await contestSubmit(c.slug, "A", cookie);
    expect(res.status).toBe(status);
    expect(await res.json()).toMatchObject({ message });
    expect(judged).toEqual([]);
    expect(await db.$count(contestSubmission, eq(contestSubmission.contestId, c.id))).toBe(0);
  });

  // Catches: the contest route not running the normal pipeline (no judging, no stored
  // submission), or the attempt timed at judge completion instead of arrival.
  it("judges through the normal pipeline and records the attempt at arrival time", async () => {
    const c = await insertContest(["sigmoid"], 0, 60);
    const { cookie, id } = await newUser();
    await register(c.slug, cookie);
    now = at(17.5);
    const result = await dataOf<SubmitResultDto>(await contestSubmit(c.slug, "A", cookie));
    expect(result).toMatchObject({ verdict: "accepted", firstSolve: true });
    expect(judged.length).toBeGreaterThan(0);

    const [stored] = await db
      .select({
        userId: submission.userId,
        verdict: submission.verdict,
        submittedAt: contestSubmission.submittedAt,
        contestId: contestSubmission.contestId,
      })
      .from(contestSubmission)
      .innerJoin(submission, eq(submission.id, contestSubmission.submissionId))
      .where(eq(contestSubmission.submissionId, result.submissionId));
    expect(stored).toEqual({
      userId: id,
      verdict: "accepted",
      submittedAt: at(17.5),
      contestId: c.id,
    });
  });

  // Catches: a program problem in a contest judged in the wrong language (the forwarded body
  // dropping `language`), so a C++ entry is run as Python.
  it("forwards the chosen language for a program problem", async () => {
    const c = await insertContest(["count-distinct-lines"], 0, 60);
    const { cookie } = await newUser();
    await register(c.slug, cookie);
    now = at(2);
    const code = "#include <iostream>\nint main() { return 0; }\n";
    const result = await dataOf<SubmitResultDto>(
      await client.post(
        `/api/contests/${c.slug}/problems/A/submit`,
        { code, language: "cpp" },
        { cookie },
      ),
    );
    expect(judged.length).toBeGreaterThan(0);
    expect(judged.every((r) => r.kind === "program" && r.language === "cpp")).toBe(true);
    const [stored] = await db
      .select({ language: submission.language, contestId: contestSubmission.contestId })
      .from(contestSubmission)
      .innerJoin(submission, eq(submission.id, contestSubmission.submissionId))
      .where(eq(contestSubmission.submissionId, result.submissionId));
    expect(stored).toEqual({ language: "cpp", contestId: c.id });
  });

  // Catches: a judge failure (nothing stored) recorded as an attempt, or a label outside the
  // contest reaching the judge.
  it("records nothing for a judge failure and 404s an unknown label", async () => {
    const c = await insertContest(["sigmoid"], 0, 60);
    const { cookie } = await newUser();
    await register(c.slug, cookie);
    now = at(5);
    verdict = "internal_error";
    expect(await dataOf<SubmitResultDto>(await contestSubmit(c.slug, "A", cookie))).toMatchObject({
      verdict: "internal_error",
      submissionId: "",
    });
    expect(await db.$count(contestSubmission, eq(contestSubmission.contestId, c.id))).toBe(0);

    judged.length = 0;
    expect((await contestSubmit(c.slug, "B", cookie)).status).toBe(404);
    expect(judged).toEqual([]);
  });

  // Catches: the submission's second pass through the app losing the edge's secret and being refused.
  it("works behind the edge", async () => {
    const guarded = buildApp(GENEROUS_LIMITS, "edge-secret");
    const c = await insertContest(["sigmoid"], 0, 60);
    const { cookie } = await newUser();
    await register(c.slug, cookie);
    now = at(1);
    const res = await guarded.request(`/api/contests/${c.slug}/problems/A/submit`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie, "x-origin-secret": "edge-secret" },
      body: JSON.stringify({ code: SIGMOID_CODE }),
    });
    expect(res.status, await res.clone().text()).toBe(200);
  });

  // Catches: the contest route bypassing the submit rate limit, letting a user flood the judge
  // by alternating between the two routes.
  it("shares the normal submit rate limit", async () => {
    const limited = authClient(
      buildApp({ run: GENEROUS_LIMITS.run, submit: { max: 1, windowMs: MINUTE_MS } }),
    );
    const c = await insertContest(["sigmoid"], 0, 60);
    const { cookie } = await newUser("ada", limited);
    await register(c.slug, cookie, limited);
    now = at(1);
    const normal = await limited.post(
      "/api/problems/sigmoid/submit",
      { code: SIGMOID_CODE },
      {
        cookie,
      },
    );
    expect(normal.status).toBe(200);
    const res = await contestSubmit(c.slug, "A", cookie, SIGMOID_CODE, limited);
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).not.toBeNull();
    expect(await db.$count(contestSubmission, eq(contestSubmission.contestId, c.id))).toBe(0);
  });
});

describe("contest detail and list", () => {
  // Catches: problem titles or slugs (and so statements) handed out before the start, or
  // solve counts and the viewer's status missing once it runs.
  it("shows only labels before the start, and titles and progress once running", async () => {
    const c = await insertContest(["sigmoid", "mean-squared-error"], 0, 60);
    const { cookie } = await newUser();
    now = at(-1);
    await register(c.slug, cookie);
    const before = await detail(c.slug, cookie);
    expect(before).toMatchObject({ status: "upcoming", serverTime: at(-1).toISOString() });
    expect(before.problems).toEqual([
      expect.objectContaining({ label: "A", title: null, slug: null }),
      expect.objectContaining({ label: "B", title: null, slug: null }),
    ]);
    expect(JSON.stringify(before)).not.toMatch(/Sigmoid|Squared|sigmoid/);

    now = at(3);
    await contestSubmit(c.slug, "A", cookie);
    verdict = "compile_error";
    await contestSubmit(c.slug, "B", cookie, "def mean_squared_error(:\n");
    const running = await detail(c.slug, cookie);
    expect(running.status).toBe("running");
    expect(running.problems.map((p) => [p.label, p.slug, p.solvedCount, p.viewerStatus])).toEqual([
      ["A", "sigmoid", 1, "solved"],
      ["B", "mean-squared-error", 0, "attempted"],
    ]);
    expect((await detail(c.slug)).problems.map((p) => p.viewerStatus)).toEqual(["none", "none"]);
  });

  // Catches: contests in the wrong bucket for the server's clock, or a bucket out of order.
  it("lists contests as upcoming, running and past by the server clock", async () => {
    now = at(1000);
    const soon = await insertContest(["sigmoid"], 1100, 1200);
    const later = await insertContest(["sigmoid"], 1050, 1300);
    const live = await insertContest(["sigmoid"], 900, 1010);
    const done = await insertContest(["sigmoid"], 800, 900);
    const list = await dataOf<ContestListDto>(await client.get("/api/contests"));
    expect(list.serverTime).toBe(at(1000).toISOString());
    const slugs = (xs: { slug: string }[]) => xs.map((x) => x.slug);
    expect(slugs(list.upcoming).filter((s) => [soon.slug, later.slug].includes(s))).toEqual([
      later.slug,
      soon.slug,
    ]);
    expect(slugs(list.running)).toContain(live.slug);
    expect(slugs(list.past).indexOf(done.slug)).toBeLessThan(
      slugs(list.past).indexOf("warm-up-round-1"),
    );
    expect(list.upcoming.find((x) => x.slug === soon.slug)).toMatchObject({
      status: "upcoming",
      problemCount: 1,
      registrantCount: 0,
      registered: false,
    });
  });
});

describe("scoreboard", () => {
  // Catches: the API not applying ICPC rules to stored attempts (penalty, compile errors,
  // minutes from the contest start), or ranking entrants wrongly.
  it("ranks entrants by ICPC rules from their contest attempts", async () => {
    const c = await insertContest(["sigmoid", "mean-squared-error"], 0, 120);
    const ada = await newUser("ada");
    const bob = await newUser("bob");
    now = at(-10);
    await register(c.slug, ada.cookie);
    await register(c.slug, bob.cookie);
    await newUser("cy").then((cy) => register(c.slug, cy.cookie));

    const attempt = async (
      who: { cookie: string },
      label: string,
      minute: number,
      v: JudgeVerdict,
    ) => {
      now = at(minute);
      verdict = v;
      expect((await contestSubmit(c.slug, label, who.cookie)).status).toBe(200);
    };
    await attempt(ada, "A", 5.5, "wrong_answer");
    await attempt(ada, "A", 9, "compile_error");
    await attempt(ada, "A", 12.9, "accepted");
    await attempt(ada, "A", 14, "wrong_answer");
    await attempt(bob, "A", 30, "accepted");
    await attempt(bob, "B", 40, "accepted");

    now = at(41);
    const board = await scoreboard(c.slug);
    expect(board.labels).toEqual(["A", "B"]);
    // Usernames only: no entrant's real name is ever on the board.
    expect(Object.keys(board.rows[0]!).sort()).toEqual(
      ["cells", "penalty", "rank", "solved", "username"].sort(),
    );
    expect(JSON.stringify(board)).not.toMatch(/Real Name/);
    expect(board.rows.map((r) => [r.rank, r.username, r.solved, r.penalty])).toEqual([
      [1, bob.username, 2, 70],
      [2, ada.username, 1, 32],
    ]);
    expect(board.rows[1]!.cells).toEqual([
      { label: "A", attempts: 2, solved: true, minutes: 12 },
      { label: "B", attempts: 0, solved: false, minutes: null },
    ]);
  });

  // Catches: every poll recomputing the scoreboard (or never refreshing it), and polls that
  // cannot be answered with 304 Not Modified.
  it("serves a cached scoreboard for a few seconds, with an ETag", async () => {
    const c = await insertContest(["sigmoid"], 0, 60);
    const ada = await newUser("ada");
    await register(c.slug, ada.cookie);
    now = at(1);
    const first = await client.get(`/api/contests/${c.slug}/scoreboard`);
    const tag = first.headers.get("etag");
    expect(tag).not.toBeNull();
    expect(first.headers.get("cache-control")).toBe(
      `public, max-age=${SCOREBOARD_MAX_AGE_SECONDS}`,
    );
    const notModified = await buildApp().request(`/api/contests/${c.slug}/scoreboard`, {
      headers: { "if-none-match": tag! },
    });
    expect(notModified.status).toBe(304);
    expect(notModified.headers.get("cache-control")).toBe(
      `public, max-age=${SCOREBOARD_MAX_AGE_SECONDS}`,
    );

    // An attempt stored behind the route's back shows only once the cache expires.
    const { submissionId } = await dataOf<SubmitResultDto>(
      await client.post(
        "/api/problems/sigmoid/submit",
        { code: SIGMOID_CODE },
        {
          cookie: ada.cookie,
        },
      ),
    );
    await db
      .insert(contestSubmission)
      .values({ submissionId, contestId: c.id, submittedAt: at(1) });
    now = new Date(at(1).getTime() + SCOREBOARD_MAX_AGE_SECONDS * 1000 - 1);
    expect((await scoreboard(c.slug)).rows).toEqual([]);
    now = new Date(at(1).getTime() + SCOREBOARD_MAX_AGE_SECONDS * 1000);
    expect((await scoreboard(c.slug)).rows.map((r) => r.username)).toEqual([ada.username]);
  });

  // Catches: a submitter not seeing their own attempt right after submitting, because the
  // cached board outlives it.
  it("drops the cached scoreboard when an attempt is recorded", async () => {
    const c = await insertContest(["sigmoid"], 0, 60);
    const ada = await newUser("ada");
    await register(c.slug, ada.cookie);
    now = at(1);
    expect((await scoreboard(c.slug)).rows).toEqual([]);
    await contestSubmit(c.slug, "A", ada.cookie);
    expect((await scoreboard(c.slug)).rows.map((r) => [r.username, r.solved])).toEqual([
      [ada.username, 1],
    ]);
  });
});
