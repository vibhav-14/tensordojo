import {
  checkUsername,
  fail,
  ok,
  type LeaderboardDto,
  type UserStatsDto,
} from "@tensordojo/shared";
import type { Context } from "hono";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { createMiddleware } from "hono/factory";
import { z } from "zod";
import type { Db } from "../db/index.js";
import type { AppEnv } from "../env.js";
import { createRateLimiter } from "../execution/rate-limit.js";
import { requireUser } from "../middleware/session.js";
import { toActivityDay, toLeaderboardEntry, toPublicProfile, toUserStats } from "./mappers.js";
import {
  activity,
  availableByDifficulty,
  findPublicUser,
  leaderboard,
  recentSolves,
  setUsername,
  solvedByDifficulty,
  streaks,
  submissionTotals,
} from "./queries.js";

const DAY_MS = 86_400_000;
const DEFAULT_ACTIVITY_DAYS = 365;
// A leap year plus today's partial day never needs more.
const MAX_ACTIVITY_DAYS = 366;
const PROFILE_ACTIVITY_DAYS = 365;
const RECENT_SOLVES_LIMIT = 10;
const LEADERBOARD_PAGE_SIZE = 50;
// Far past any real leaderboard; keeps the OFFSET a small, safe integer (as in the catalogue).
const MAX_PAGE = 10_000;
// A username body is a few dozen bytes; larger ones are not read.
const MAX_USERNAME_BODY_BYTES = 1024;

const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === "" ? undefined : v), schema.optional());

const activityQuerySchema = z.object({
  days: optional(z.coerce.number().int().min(1).max(MAX_ACTIVITY_DAYS)).transform(
    (v) => v ?? DEFAULT_ACTIVITY_DAYS,
  ),
});

const leaderboardQuerySchema = z.object({
  page: optional(z.coerce.number().int().min(1).max(MAX_PAGE)).transform((v) => v ?? 1),
});

const usernameBodySchema = z.object({ username: z.string() });

function invalidQuery(error: z.ZodError): Response {
  const issues = error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
  return fail(`Invalid query: ${issues.join("; ")}`, "VALIDATION", 400);
}

// The caller's own data must not be cached anywhere.
const noStore = createMiddleware(async (c, next) => {
  await next();
  c.res.headers.set("Cache-Control", "no-store");
});

// How long shared caches may keep a public answer (a profile, the leaderboard for a visitor).
const PUBLIC_MAX_AGE_SECONDS = 30;

/**
 * Public pages: a visitor's successful answer is the same for everyone, so caches may keep it
 * briefly; a signed-in caller's (the leaderboard holds their own row) and any error may not.
 * Vary: Cookie keeps a cache from mixing the two.
 */
const publicWhenAnonymous = createMiddleware<AppEnv>(async (c, next) => {
  await next();
  const cacheControl =
    c.res.status !== 200
      ? "no-store"
      : c.get("user")
        ? "private, no-store"
        : `public, max-age=${PUBLIC_MAX_AGE_SECONDS}`;
  c.res.headers.set("Cache-Control", cacheControl);
  c.res.headers.append("Vary", "Cookie");
});

const limitUsernameBody = bodyLimit({
  maxSize: MAX_USERNAME_BODY_BYTES,
  onError: () => fail("Request body is too large", "VALIDATION", 413),
});

async function readUsernameBody(c: Context): Promise<string | Response> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    return fail("Request body must be JSON", "VALIDATION", 400);
  }
  const parsed = usernameBodySchema.safeParse(raw);
  if (!parsed.success) return fail("Send a username as a string", "VALIDATION", 400);
  return parsed.data.username;
}

/**
 * The stats behind GET /me/stats and every public profile:
 *  - solved: distinct non-archived problems with a row in `solved`, per difficulty;
 *  - available: non-archived problems per difficulty;
 *  - submissions / acceptedSubmissions: the user's submission rows, all and accepted;
 *  - currentStreakDays / longestStreakDays: runs of consecutive UTC days with an accepted
 *    submission (see `streaks` in queries.ts).
 */
async function userStats(db: Db, userId: string, now: Date): Promise<UserStatsDto> {
  const [solvedRows, available, totals, streakRow] = await Promise.all([
    solvedByDifficulty(db, userId),
    availableByDifficulty(db),
    submissionTotals(db, userId),
    streaks(db, userId, now),
  ]);
  return toUserStats({ solved: solvedRows, available, totals, streaks: streakRow });
}

export interface ProfilesDeps {
  /** The clock for UTC days, streaks and the username change limit (tests pin it). */
  now?: () => Date;
}

/**
 * Profiles, stats and the leaderboard, mounted under /api:
 *  - PATCH /me/username         choose or change the caller's public username;
 *  - GET   /me/stats            the caller's stats;
 *  - GET   /me/activity?days=   the caller's submissions per UTC day;
 *  - GET   /profiles/:username  a user's public profile;
 *  - GET   /leaderboard?page=   users with a username, ranked by problems solved.
 *
 * Setting a username is limited to once per 24 hours so handles cannot churn: after choosing
 * one, the next change is possible a day later. The limit lives in this process's memory (a
 * restart forgets it and several API processes would each allow a change); the conditional
 * update in setUsername still keeps racing requests from one user to a single change.
 * A released username can be claimed by anyone at once (accepted for Phase B).
 */
export function profilesRouter({ now = () => new Date() }: ProfilesDeps = {}): Hono<AppEnv> {
  const changeLimiter = createRateLimiter({ max: 1, windowMs: DAY_MS }, () => now().getTime());
  const router = new Hono<AppEnv>();
  router.use("/me/*", noStore);
  router.use("/profiles/*", publicWhenAnonymous);
  router.use("/leaderboard", publicWhenAnonymous);

  router.patch("/me/username", requireUser, limitUsernameBody, async (c) => {
    const raw = await readUsernameBody(c);
    if (raw instanceof Response) return raw;
    const checked = checkUsername(raw);
    if (!checked.ok) return fail(checked.message, "VALIDATION", 400);
    const { username } = checked;
    const caller = c.get("user");
    if (caller.username === username) return ok({ username });

    // Every set takes the day's slot, the first claim included, so parallel requests cannot
    // each slip a name through; a set that does not happen gives the slot back.
    const db = c.get("db");
    const slot = changeLimiter.take(caller.id);
    if (!slot.ok) {
      const res = fail(
        "You can change your username once a day. Please try again later.",
        "RATE_LIMITED",
        429,
      );
      res.headers.set("Retry-After", String(slot.retryAfterSeconds));
      return res;
    }
    let outcome: Awaited<ReturnType<typeof setUsername>>;
    try {
      outcome = await setUsername(db, caller.id, username, caller.username);
    } catch (error) {
      changeLimiter.refund(caller.id, slot.at);
      throw error;
    }
    if (outcome !== "ok") changeLimiter.refund(caller.id, slot.at);
    if (outcome === "taken") {
      return fail("That username is taken. Please choose another.", "VALIDATION", 409);
    }
    if (outcome === "stale") {
      return fail(
        "Your username changed while this request was on its way. Reload and try again.",
        "VALIDATION",
        409,
      );
    }
    return ok({ username });
  });

  router.get("/me/stats", requireUser, async (c) =>
    ok(await userStats(c.get("db"), c.get("user").id, now())),
  );

  router.get("/me/activity", requireUser, async (c) => {
    const parsed = activityQuerySchema.safeParse(c.req.query());
    if (!parsed.success) return invalidQuery(parsed.error);
    const rows = await activity(c.get("db"), c.get("user").id, now(), parsed.data.days);
    return ok(rows.map(toActivityDay));
  });

  router.get("/profiles/:username", async (c) => {
    const db = c.get("db");
    const found = await findPublicUser(db, c.req.param("username"));
    if (!found) return fail("Profile not found", "NOT_FOUND", 404);
    const at = now();
    const [stats, days, recent] = await Promise.all([
      userStats(db, found.id, at),
      activity(db, found.id, at, PROFILE_ACTIVITY_DAYS),
      recentSolves(db, found.id, RECENT_SOLVES_LIMIT),
    ]);
    return ok(toPublicProfile(found, stats, days, recent));
  });

  router.get("/leaderboard", async (c) => {
    const parsed = leaderboardQuerySchema.safeParse(c.req.query());
    if (!parsed.success) return invalidQuery(parsed.error);
    const { page } = parsed.data;
    const result = await leaderboard(c.get("db"), {
      page,
      pageSize: LEADERBOARD_PAGE_SIZE,
      viewerId: c.get("user")?.id ?? null,
    });
    return ok<LeaderboardDto>({
      items: result.rows.map(toLeaderboardEntry),
      page,
      pageSize: LEADERBOARD_PAGE_SIZE,
      total: result.total,
      viewer: result.viewer ? toLeaderboardEntry(result.viewer) : null,
    });
  });

  return router;
}
