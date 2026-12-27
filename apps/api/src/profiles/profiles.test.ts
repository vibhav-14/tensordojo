import type { ActivityDayDto, PublicProfileDto, UserStatsDto } from "@tensordojo/shared";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { authClient } from "../auth/testing.js";
import { solved, submission, user, type Db } from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";
import {
  dataOf,
  insertProblems,
  NON_UTC_ZONES,
  profilesApp,
  setTimeZone,
  signedInUser,
  titleOf,
} from "./testing.js";

const SETUP_TIMEOUT_MS = 60_000;
const NOW = new Date("2026-01-02T10:00:00Z");
const CODE_MARKER = "SECRET_CODE_MARKER";

const EASY = Array.from({ length: 10 }, (_, i) => `easy-${String(i + 1).padStart(2, "0")}`);
const MEDIUM = ["med-1", "med-2"];
const HARD = ["hard-1"];
const ARCHIVED = "old-1";
const AVAILABLE = { easy: 10, medium: 2, hard: 1, total: 13 };

let t: TestDb;
let db: Db;
let ids: Map<string, string>;
let app: ReturnType<typeof profilesApp>;
let client: ReturnType<typeof authClient>;
/** The user with the fixture history below, who chose the username "ada-stats". */
let ada: Awaited<ReturnType<typeof signedInUser>>;

const at = (iso: string) => new Date(iso);

/**
 * Ada's history. Accepted days run 2025-10-30..11-03 (5 days, across a month end), then a
 * gap, then 2025-12-30..2026-01-02 (4 days, across a year end, ending today). The days just
 * either side of midnight UTC on 12-31 must land on their own UTC days; a wrong answer on
 * 12-29 must not join the run. Two rows sit on the edge of the 365-day activity window.
 */
const HISTORY: { at: string; verdict: "accepted" | "wrong_answer" | "runtime_error" }[] = [
  { at: "2025-01-02T23:59:59Z", verdict: "wrong_answer" },
  { at: "2025-01-03T00:00:00Z", verdict: "wrong_answer" },
  { at: "2025-10-30T12:00:00Z", verdict: "accepted" },
  { at: "2025-10-31T12:00:00Z", verdict: "accepted" },
  { at: "2025-11-01T12:00:00Z", verdict: "accepted" },
  { at: "2025-11-02T12:00:00Z", verdict: "accepted" },
  { at: "2025-11-03T12:00:00Z", verdict: "accepted" },
  { at: "2025-12-29T09:00:00Z", verdict: "wrong_answer" },
  { at: "2025-12-30T08:00:00Z", verdict: "accepted" },
  { at: "2025-12-30T20:00:00Z", verdict: "accepted" },
  { at: "2025-12-31T23:30:00Z", verdict: "accepted" },
  { at: "2026-01-01T00:30:00Z", verdict: "accepted" },
  { at: "2026-01-02T09:00:00Z", verdict: "accepted" },
  { at: "2026-01-02T09:30:00Z", verdict: "runtime_error" },
];

const ADA_ACTIVITY_365: ActivityDayDto[] = [
  { date: "2025-01-03", submissions: 1, accepted: 0 },
  { date: "2025-10-30", submissions: 1, accepted: 1 },
  { date: "2025-10-31", submissions: 1, accepted: 1 },
  { date: "2025-11-01", submissions: 1, accepted: 1 },
  { date: "2025-11-02", submissions: 1, accepted: 1 },
  { date: "2025-11-03", submissions: 1, accepted: 1 },
  { date: "2025-12-29", submissions: 1, accepted: 0 },
  { date: "2025-12-30", submissions: 2, accepted: 2 },
  { date: "2025-12-31", submissions: 1, accepted: 1 },
  { date: "2026-01-01", submissions: 1, accepted: 1 },
  { date: "2026-01-02", submissions: 2, accepted: 1 },
];

const ADA_STATS: UserStatsDto = {
  solved: { easy: 2, medium: 1, hard: 0, total: 3 },
  available: AVAILABLE,
  submissions: 14,
  acceptedSubmissions: 10,
  currentStreakDays: 4,
  longestStreakDays: 5,
};

function patchUsername(cookie: string | undefined, body: unknown, target = app) {
  return target.request("/api/me/username", {
    method: "PATCH",
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function errorOf(res: Response) {
  return (await res.json()) as { status: string; code: string; message: string };
}

beforeAll(async () => {
  t = await createTestDb();
  db = t.db;
  ids = await insertProblems(db, [
    ...EASY.map((slug) => ({ slug, difficulty: "easy" as const })),
    ...MEDIUM.map((slug) => ({ slug, difficulty: "medium" as const })),
    ...HARD.map((slug) => ({ slug, difficulty: "hard" as const })),
    { slug: ARCHIVED, difficulty: "easy", archived: true },
  ]);
  app = profilesApp(db, () => NOW);
  client = authClient(app);
  ada = await signedInUser(client);
  expect((await patchUsername(ada.cookie, { username: "ada-stats" })).status).toBe(200);

  await db.insert(submission).values(
    HISTORY.map((h, i) => ({
      userId: ada.id,
      // One accepted row is on the archived problem: it still counts as a submission.
      problemId: ids.get(i === 2 ? ARCHIVED : EASY[0]!)!,
      code: CODE_MARKER,
      verdict: h.verdict,
      passed: h.verdict === "accepted" ? 3 : 1,
      total: 3,
      runtimeMs: 5,
      createdAt: at(h.at),
    })),
  );
  await db.insert(solved).values([
    { userId: ada.id, problemId: ids.get(EASY[0]!)!, firstSolvedAt: at("2025-10-30T12:00:00Z") },
    { userId: ada.id, problemId: ids.get(EASY[1]!)!, firstSolvedAt: at("2025-12-30T08:00:00Z") },
    { userId: ada.id, problemId: ids.get("med-1")!, firstSolvedAt: at("2026-01-01T00:30:00Z") },
    { userId: ada.id, problemId: ids.get(ARCHIVED)!, firstSolvedAt: at("2026-01-02T09:00:00Z") },
  ]);
}, SETUP_TIMEOUT_MS);

afterAll(async () => {
  await t?.close();
});

describe("PATCH /api/me/username", () => {
  // Catches: anyone without a session setting a username.
  it("needs a signed-in user", async () => {
    const res = await patchUsername(undefined, { username: "nobody-here" });
    expect(res.status).toBe(401);
    expect((await errorOf(res)).code).toBe("AUTH_REQUIRED");
  });

  // Catches: the stored name not being the normalised one, or the session (which the web app
  // reads for the menu and settings) not showing the new name.
  it("stores the trimmed, lowercased name and the session shows it", async () => {
    const { cookie } = await signedInUser(client);
    const res = await patchUsername(cookie, { username: "  Grace-Hopper " });
    expect(res.status).toBe(200);
    expect(await dataOf(res)).toEqual({ username: "grace-hopper" });
    const session = await dataOf<{ username: string }>(await client.get("/api/session", cookie));
    expect(session.username).toBe("grace-hopper");
  });

  // Catches: a rule enforced only in the web form, so a direct API call could set it.
  it.each([
    { body: { username: "ab" }, message: "3 to 24 characters" },
    { body: { username: "admin" }, message: "reserved" },
    { body: { username: "a--b" }, message: "two in a row" },
    { body: { username: "a_b_c" }, message: "only letters, numbers and hyphens" },
    { body: { username: 42 }, message: "Send a username as a string" },
    { body: {}, message: "Send a username as a string" },
    { body: "not json", message: "must be JSON" },
  ])("refuses $body with 400", async ({ body, message }) => {
    const res = await patchUsername(ada.cookie, body);
    expect(res.status).toBe(400);
    const error = await errorOf(res);
    expect(error.code).toBe("VALIDATION");
    expect(error.message).toContain(message);
  });

  // Catches: a large body being read and parsed before it is refused.
  it("refuses an oversized body with 413", async () => {
    const res = await patchUsername(ada.cookie, { username: "x".repeat(2000) });
    expect(res.status).toBe(413);
  });

  // Catches: two users ending up with one handle, or the clash surfacing as a 500.
  it("answers 409 when the name is taken, whatever its case", async () => {
    const { cookie } = await signedInUser(client);
    const res = await patchUsername(cookie, { username: "ADA-STATS" });
    expect(res.status).toBe(409);
    const error = await errorOf(res);
    expect(error.code).toBe("VALIDATION");
    expect(error.message).toContain("taken");
  });

  // Catches: check-then-update letting both of two simultaneous claims through.
  it("lets exactly one of two simultaneous claims win", async () => {
    const [first, second] = await Promise.all([signedInUser(client), signedInUser(client)]);
    const responses = await Promise.all([
      patchUsername(first.cookie, { username: "photo-finish" }),
      patchUsername(second.cookie, { username: "photo-finish" }),
    ]);
    expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
    const owners = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.username, "photo-finish"));
    expect(owners).toHaveLength(1);
  });

  // Catches: handles churning (a change per request), a refused change being counted, or the
  // limit never lifting.
  it("allows one change per 24 hours", async () => {
    let clock = new Date("2026-03-01T12:00:00Z");
    const timed = profilesApp(db, () => clock);
    const { cookie } = await signedInUser(authClient(timed));
    const patch = (username: string) => patchUsername(cookie, { username }, timed);

    expect((await patch("ada-stats")).status).toBe(409); // taken: not counted
    expect((await patch("first-claim")).status).toBe(200);
    expect((await patch("first-claim")).status).toBe(200); // unchanged: not a change

    const limited = await patch("second-name");
    expect(limited.status).toBe(429);
    expect((await errorOf(limited)).code).toBe("RATE_LIMITED");
    expect(Number(limited.headers.get("Retry-After"))).toBe(24 * 60 * 60);
    // Another copy of the API, or this one restarted, knows about the change too.
    const restarted = profilesApp(db, () => clock);
    expect((await patchUsername(cookie, { username: "second-name" }, restarted)).status).toBe(429);

    clock = new Date("2026-03-02T12:00:01Z");
    expect((await patch("second-name")).status).toBe(200);
    expect((await patch("third-name")).status).toBe(429);
  });

  // Catches: parallel "first" claims all skipping the change limit because each request saw
  // no username yet, letting one user cycle through any number of names at once.
  it("lets only one of several simultaneous first claims through", async () => {
    const { cookie, id } = await signedInUser(client);
    const names = ["burst-1", "burst-2", "burst-3", "burst-4", "burst-5"];
    const responses = await Promise.all(
      names.map((username) => patchUsername(cookie, { username })),
    );
    const statuses = responses.map((r) => r.status);
    expect(
      statuses.filter((s) => s === 200),
      statuses.join(","),
    ).toHaveLength(1);
    for (const s of statuses) expect([200, 409, 429]).toContain(s);
    const [row] = await db.select({ username: user.username }).from(user).where(eq(user.id, id));
    expect(names[statuses.indexOf(200)]).toBe(row!.username);
  });
});

describe("GET /api/me/stats", () => {
  // Catches: archived problems counted, duplicate solves counted twice, or streaks broken by
  // month or year ends, by a wrong answer, or computed in local time instead of UTC.
  it("returns the caller's stats", async () => {
    const res = await client.get("/api/me/stats", ada.cookie);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await dataOf(res)).toEqual(ADA_STATS);
  });

  // Catches: a streak dropped the moment a new UTC day starts, or kept after a whole empty day.
  it.each([
    { now: "2026-01-02T10:00:00Z", current: 4 },
    { now: "2026-01-03T23:59:59Z", current: 4 },
    { now: "2026-01-04T00:00:00Z", current: 0 },
  ])("counts the current streak as $current at $now", async ({ now, current }) => {
    const timed = authClient(profilesApp(db, () => new Date(now)));
    const stats = await dataOf<UserStatsDto>(await timed.get("/api/me/stats", ada.cookie));
    expect(stats.currentStreakDays).toBe(current);
    expect(stats.longestStreakDays).toBe(5);
  });

  // Catches: a new user's stats failing on empty aggregates (null streaks, missing rows).
  it("returns zeros for a user with no history", async () => {
    const { cookie } = await signedInUser(client);
    expect(await dataOf(await client.get("/api/me/stats", cookie))).toEqual({
      solved: { easy: 0, medium: 0, hard: 0, total: 0 },
      available: AVAILABLE,
      submissions: 0,
      acceptedSubmissions: 0,
      currentStreakDays: 0,
      longestStreakDays: 0,
    });
  });

  // Catches: a stats route readable without a session.
  it("needs a signed-in user", async () => {
    expect((await client.get("/api/me/stats")).status).toBe(401);
    expect((await client.get("/api/me/activity")).status).toBe(401);
  });
});

describe("GET /api/me/activity", () => {
  // Catches: days split at local midnight, empty days included, the window off by one day,
  // or days out of order.
  it.each([
    { query: "", days: ADA_ACTIVITY_365 },
    { query: "?days=365", days: ADA_ACTIVITY_365 },
    {
      query: "?days=366",
      days: [{ date: "2025-01-02", submissions: 1, accepted: 0 }, ...ADA_ACTIVITY_365],
    },
    { query: "?days=1", days: [{ date: "2026-01-02", submissions: 2, accepted: 1 }] },
  ])("aggregates by UTC day for '$query'", async ({ query, days }) => {
    const res = await client.get(`/api/me/activity${query}`, ada.cookie);
    expect(res.status).toBe(200);
    expect(await dataOf(res)).toEqual(days);
  });

  // Catches: an unbounded or nonsensical window reaching the database.
  it.each(["0", "367", "1.5", "abc"])("refuses days=%s", async (days) => {
    const res = await client.get(`/api/me/activity?days=${days}`, ada.cookie);
    expect(res.status).toBe(400);
    expect((await errorOf(res)).code).toBe("VALIDATION");
  });
});

describe("GET /api/profiles/:username", () => {
  // Catches: a wrong stat, activity or recent-solve list, archived solves shown, or a join date
  // that is not the account's creation.
  it("returns the public profile", async () => {
    const [row] = await db
      .select({ createdAt: user.createdAt })
      .from(user)
      .where(eq(user.id, ada.id));
    const res = await client.get("/api/profiles/ada-stats");
    expect(res.status).toBe(200);
    expect(await dataOf(res)).toEqual({
      username: "ada-stats",
      name: "Ada Learner",
      joinedAt: row!.createdAt.toISOString(),
      stats: ADA_STATS,
      activity: ADA_ACTIVITY_365,
      recentSolves: [
        {
          slug: "med-1",
          title: "Med-1",
          difficulty: "medium",
          solvedAt: "2026-01-01T00:30:00.000Z",
        },
        {
          slug: EASY[1]!,
          title: titleOf(EASY[1]!),
          difficulty: "easy",
          solvedAt: "2025-12-30T08:00:00.000Z",
        },
        {
          slug: EASY[0]!,
          title: titleOf(EASY[0]!),
          difficulty: "easy",
          solvedAt: "2025-10-30T12:00:00.000Z",
        },
      ],
    } satisfies PublicProfileDto);
  });

  // Catches: the recent list growing without bound.
  it("lists only the 10 most recent solves", async () => {
    const { cookie, id } = await signedInUser(client);
    await patchUsername(cookie, { username: "busy-solver" });
    const slugs = [...EASY, ...MEDIUM, ...HARD];
    await db.insert(solved).values(
      slugs.map((slug, i) => ({
        userId: id,
        problemId: ids.get(slug)!,
        firstSolvedAt: new Date(Date.UTC(2025, 5, 1 + i)),
      })),
    );
    const profile = await dataOf<PublicProfileDto>(await client.get("/api/profiles/busy-solver"));
    expect(profile.recentSolves.map((s) => s.slug)).toEqual(slugs.slice(-10).reverse());
    expect(profile.stats.solved).toEqual(AVAILABLE);
  });

  // Catches: profiles found by a near-miss (case, an id, a name), or users who never chose a
  // username being public.
  it("is 404 unless a user has exactly that username", async () => {
    const { id } = await signedInUser(client);
    for (const name of ["Ada-Stats", "nobody-at-all", id, "Ada Learner"]) {
      const res = await client.get(`/api/profiles/${encodeURIComponent(name)}`);
      expect(res.status, name).toBe(404);
      expect((await errorOf(res)).code).toBe("NOT_FOUND");
    }
  });

  // Catches: a profile fetched by a signed-in viewer cached for others, a public profile never
  // cacheable, or a 404 cached.
  it("is cacheable briefly for visitors and never for signed-in callers", async () => {
    const anonymous = await client.get("/api/profiles/ada-stats");
    expect(anonymous.headers.get("Cache-Control")).toBe("public, max-age=30");
    expect(anonymous.headers.get("Vary")).toContain("Cookie");
    const signedIn = await client.get("/api/profiles/ada-stats", ada.cookie);
    expect(signedIn.headers.get("Cache-Control")).toBe("private, no-store");
    const missing = await client.get("/api/profiles/nobody-at-all");
    expect(missing.headers.get("Cache-Control")).toBe("no-store");
  });

  // Catches: private fields (email, id, plan, code, submission details) leaking into the
  // public profile through a mapper or a widened query.
  it("contains only public fields", async () => {
    const res = await client.get("/api/profiles/ada-stats", ada.cookie);
    const text = await res.text();
    expect(text).not.toContain(ada.email);
    expect(text).not.toContain(ada.id);
    expect(text).not.toContain(CODE_MARKER);
    const { data } = JSON.parse(text) as { data: PublicProfileDto };
    const keys = (value: object) => Object.keys(value).sort();
    expect(keys(data)).toEqual(
      ["activity", "joinedAt", "name", "recentSolves", "stats", "username"].sort(),
    );
    expect(keys(data.stats)).toEqual(
      [
        "acceptedSubmissions",
        "available",
        "currentStreakDays",
        "longestStreakDays",
        "solved",
        "submissions",
      ].sort(),
    );
    expect(keys(data.stats.solved)).toEqual(["easy", "hard", "medium", "total"]);
    for (const day of data.activity) expect(keys(day)).toEqual(["accepted", "date", "submissions"]);
    for (const solve of data.recentSolves) {
      expect(keys(solve)).toEqual(["difficulty", "slug", "solvedAt", "title"]);
    }
  });
});

describe.each(NON_UTC_ZONES)("with the database session in %s", (zone) => {
  beforeAll(() => setTimeZone(db, zone));
  afterAll(() => setTimeZone(db, "UTC"));

  // Catches: days, streaks or the window following the session time zone instead of UTC, so
  // the 23:30 and 00:30 UTC submissions around New Year land on the wrong days.
  it("buckets activity and streaks by UTC day", async () => {
    expect(await dataOf(await client.get("/api/me/activity", ada.cookie))).toEqual(
      ADA_ACTIVITY_365,
    );
    expect(await dataOf(await client.get("/api/me/stats", ada.cookie))).toEqual(ADA_STATS);
    const profile = await dataOf<PublicProfileDto>(await client.get("/api/profiles/ada-stats"));
    expect(profile.activity).toEqual(ADA_ACTIVITY_365);
    expect(profile.recentSolves[0]!.solvedAt).toBe("2026-01-01T00:30:00.000Z");
  });
});
