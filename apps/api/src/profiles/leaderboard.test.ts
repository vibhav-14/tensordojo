import type { LeaderboardDto, LeaderboardEntryDto } from "@tensordojo/shared";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { authClient, createAuthApp } from "../auth/testing.js";
import { solved, user, type Db } from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";
import {
  dataOf,
  insertProblems,
  NON_UTC_ZONES,
  profilesApp,
  setTimeZone,
  signedInUser,
} from "./testing.js";

const SETUP_TIMEOUT_MS = 60_000;
const PAGE_SIZE = 50;
// Users with one solve each, enough to push the leaderboard onto a second page.
const FILLER_COUNT = 52;
const SLUGS = ["p1", "p2", "p3", "p4"];
const ARCHIVED = "gone";

let t: TestDb;
let db: Db;
let ids: Map<string, string>;
let client: ReturnType<typeof authClient>;
/** A signed-in user with a username and two solves, ranked on page 2. */
let viewer: Awaited<ReturnType<typeof signedInUser>>;

const day = (n: number) => new Date(Date.UTC(2026, 0, n, 12));

interface Fixture {
  id: string;
  username: string | null;
  /** Slugs solved, the i-th one on day(firstDay + i). */
  solves: string[];
  firstDay: number;
}

/**
 * carol: 4 solves                          -> rank 1
 * alpha, bravo: 3 solves, last on the same day -> rank 2, 2 (alpha first by username)
 * delta: 3 solves, reached later           -> rank 4 (standard competition ranking)
 * echo: 2 solves but one is archived       -> counts 1
 * nameless: no username                    -> never listed
 * zero: a username and no solves           -> never listed
 * ghost: only an archived problem solved   -> never listed
 */
const FIXTURES: Fixture[] = [
  { id: "carol", username: "carol", solves: SLUGS, firstDay: 1 },
  { id: "bravo", username: "bravo", solves: ["p1", "p2", "p3"], firstDay: 2 },
  { id: "alpha", username: "alpha", solves: ["p2", "p3", "p4"], firstDay: 2 },
  { id: "delta", username: "delta", solves: ["p1", "p2", "p3"], firstDay: 3 },
  { id: "echo", username: "echo", solves: ["p1", ARCHIVED], firstDay: 1 },
  { id: "nameless", username: null, solves: SLUGS, firstDay: 1 },
  { id: "zero", username: "zero", solves: [], firstDay: 1 },
  { id: "ghost", username: "ghost", solves: [ARCHIVED], firstDay: 1 },
];

const entry = (
  rank: number,
  username: string,
  solvedCount: number,
  lastDay: number,
  name = `Name of ${username}`,
) => ({
  rank,
  username,
  name,
  solved: solvedCount,
  lastSolvedAt: day(lastDay).toISOString(),
});

const TOP: LeaderboardEntryDto[] = [
  entry(1, "carol", 4, 4),
  entry(2, "alpha", 3, 4),
  entry(2, "bravo", 3, 4),
  entry(4, "delta", 3, 5),
];

// The viewer signs up through the real auth flow, which names every test user "Ada Learner".
const VIEWER_ENTRY = entry(5, "viewer", 2, 6, "Ada Learner");

const fillerName = (i: number) => `filler-${String(i).padStart(2, "0")}`;

beforeAll(async () => {
  t = await createTestDb();
  db = t.db;
  ids = await insertProblems(db, [
    ...SLUGS.map((slug) => ({ slug, difficulty: "easy" as const })),
    { slug: ARCHIVED, difficulty: "hard", archived: true },
  ]);
  const fillers: Fixture[] = Array.from({ length: FILLER_COUNT }, (_, i) => ({
    id: fillerName(i),
    username: fillerName(i),
    solves: ["p1"],
    firstDay: 10 + i,
  }));
  const all = [...FIXTURES, ...fillers];
  await db.insert(user).values(
    all.map((f) => ({
      id: f.id,
      name: `Name of ${f.username ?? f.id}`,
      email: `${f.id}@example.com`,
      username: f.username,
    })),
  );
  await db.insert(solved).values(
    all.flatMap((f) =>
      f.solves.map((slug, i) => ({
        userId: f.id,
        problemId: ids.get(slug)!,
        firstSolvedAt: day(f.firstDay + i),
        verifiedAt: day(f.firstDay + i),
      })),
    ),
  );

  client = authClient(profilesApp(db));
  viewer = await signedInUser(client);
  await db.update(user).set({ username: "viewer" }).where(eq(user.id, viewer.id));
  await db.insert(solved).values([
    { userId: viewer.id, problemId: ids.get("p1")!, firstSolvedAt: day(4), verifiedAt: day(5) },
    { userId: viewer.id, problemId: ids.get("p2")!, firstSolvedAt: day(4), verifiedAt: day(6) },
    // A practice solve: on the viewer's own profile, but not counted here.
    { userId: viewer.id, problemId: ids.get("p3")!, firstSolvedAt: day(7), verifiedAt: null },
  ]);
}, SETUP_TIMEOUT_MS);

afterAll(async () => {
  await t?.close();
});

async function board(query = "", cookie?: string): Promise<LeaderboardDto> {
  const res = await client.get(`/api/leaderboard${query}`, cookie);
  expect(res.status).toBe(200);
  return dataOf<LeaderboardDto>(res);
}

// Ranked: carol, alpha, bravo, delta, viewer (2 solves), echo (1, day 1), then the fillers.
const RANKED_TOTAL = 4 + 2 + FILLER_COUNT;

describe("GET /api/leaderboard", () => {
  // Catches: wrong ordering or tie-breaking, dense instead of standard ranks, archived solves
  // counted, or users without a username or without solves listed.
  it("ranks users by solved count, then by who got there first", async () => {
    const page = await board();
    expect(page.items.slice(0, 6)).toEqual([...TOP, VIEWER_ENTRY, entry(6, "echo", 1, 1)]);
    expect(page.items[6]).toEqual(entry(7, fillerName(0), 1, 10));
    expect(page).toMatchObject({ page: 1, pageSize: PAGE_SIZE, total: RANKED_TOTAL, viewer: null });
    const listed = page.items.map((i) => i.username);
    for (const hidden of ["nameless", "zero", "ghost"]) expect(listed).not.toContain(hidden);
  });

  // Catches: an off-by-one offset, overlapping pages, or ranks restarting on page 2.
  it("pages by 50 with ranks continuing", async () => {
    const [first, second, third] = await Promise.all([
      board("?page=1"),
      board("?page=2"),
      board("?page=3"),
    ]);
    expect(first.items).toHaveLength(PAGE_SIZE);
    expect(second.items.map((i) => i.rank)).toEqual(
      Array.from({ length: RANKED_TOTAL - PAGE_SIZE }, (_, i) => PAGE_SIZE + 1 + i),
    );
    expect(second.items.at(-1)).toEqual(entry(RANKED_TOTAL, fillerName(FILLER_COUNT - 1), 1, 61));
    const seen = new Set([...first.items, ...second.items].map((i) => i.username));
    expect(seen.size).toBe(RANKED_TOTAL);
    expect(third).toMatchObject({ items: [], page: 3, total: RANKED_TOTAL });
  });

  // Catches: the viewer row missing, wrong, or shown to someone else.
  it("includes the signed-in caller's own entry", async () => {
    expect((await board("?page=2", viewer.cookie)).viewer).toEqual(VIEWER_ENTRY);
    const unranked = await signedInUser(client);
    expect((await board("", unranked.cookie)).viewer).toBeNull();
  });

  // Catches: private fields (email, id, plan) leaking into leaderboard entries or the
  // viewer's own entry through a mapper or a widened query.
  it("contains only public fields", async () => {
    const res = await client.get("/api/leaderboard", viewer.cookie);
    const text = await res.text();
    expect(text).not.toContain(viewer.email);
    expect(text).not.toContain(viewer.id);
    expect(text).not.toContain("@example.com");
    const { data } = JSON.parse(text) as { data: LeaderboardDto };
    const keys = (value: object) => Object.keys(value).sort();
    expect(keys(data)).toEqual(["items", "page", "pageSize", "total", "viewer"]);
    const entryKeys = ["lastSolvedAt", "name", "rank", "solved", "username"];
    for (const item of data.items) expect(keys(item)).toEqual(entryKeys);
    expect(keys(data.viewer!)).toEqual(entryKeys);
  });

  // Catches: one visitor's answer (with their viewer row) cached and served to another, or the
  // public board never cacheable.
  it("is cacheable briefly for visitors and never for signed-in callers", async () => {
    const anonymous = await client.get("/api/leaderboard");
    expect(anonymous.headers.get("Cache-Control")).toBe("public, max-age=30");
    expect(anonymous.headers.get("Vary")).toContain("Cookie");
    const signedIn = await client.get("/api/leaderboard", viewer.cookie);
    expect(signedIn.headers.get("Cache-Control")).toBe("private, no-store");
    expect(signedIn.headers.get("Vary")).toContain("Cookie");
    const invalid = await client.get("/api/leaderboard?page=0");
    expect(invalid.headers.get("Cache-Control")).toBe("no-store");
  });

  // Catches: an unbounded or nonsensical page reaching the database.
  it.each(["0", "-1", "10001", "1.5", "abc"])("refuses page=%s", async (page) => {
    const res = await client.get(`/api/leaderboard?page=${page}`);
    expect(res.status).toBe(400);
    expect(((await res.json()) as { code: string }).code).toBe("VALIDATION");
  });
});

describe.each(NON_UTC_ZONES)("with the database session in %s", (zone) => {
  beforeAll(() => setTimeZone(db, zone));
  afterAll(() => setTimeZone(db, "UTC"));

  // Catches: ranking or last-solved times shifted by the session time zone.
  it("ranks and times entries the same", async () => {
    const page = await board("", viewer.cookie);
    expect(page.items.slice(0, 6)).toEqual([...TOP, VIEWER_ENTRY, entry(6, "echo", 1, 1)]);
    expect(page.viewer).toEqual(VIEWER_ENTRY);
  });
});

describe("mounted in createApp", () => {
  // Catches: the router not mounted in app.ts, so the web app's calls would 404.
  it("serves the leaderboard and profiles through the real app", async () => {
    const real = authClient(createAuthApp(db));
    expect((await dataOf<LeaderboardDto>(await real.get("/api/leaderboard"))).total).toBe(
      RANKED_TOTAL,
    );
    expect((await real.get("/api/profiles/carol")).status).toBe(200);
    expect((await real.get("/api/profiles/nameless")).status).toBe(404);
  });
});
