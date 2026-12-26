import {
  fail,
  ok,
  type ApiSuccess,
  type ContestDetailDto,
  type ContestListDto,
  type ContestProblemDto,
  type ContestRegistrationDto,
  type ContestScoreboardDto,
  type ContestStatus,
  type ContestSummaryDto,
  type IntegrityEventsStoredDto,
  type SubmitResultDto,
} from "@tensordojo/shared";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { etag } from "hono/etag";
import type { Db } from "../db/index.js";
import type { AppEnv } from "../env.js";
import { createRateLimiter, type RateLimit } from "../execution/rate-limit.js";
import { cacheByViewer } from "../middleware/public-cache.js";
import { requireUser } from "../middleware/session.js";
import { type IcpcAttempt, icpcStandings, type IcpcStanding } from "./icpc.js";
import {
  DEFAULT_INTEGRITY_EVENT_LIMIT,
  insertIntegrityEvents,
  integrityBatchSchema,
  MAX_INTEGRITY_BODY_BYTES,
} from "./integrity.js";
import { createResultsCache } from "./results-cache.js";
import {
  type ContestProblemRow,
  type ContestRow,
  findContest,
  findRegistration,
  findSubmissionOwner,
  listContestAttempts,
  listContestProblems,
  listContests,
  listEntrants,
  type ListedContestRow,
  recordContestAttempt,
  register,
} from "./queries.js";

/** How long computed results are served from memory, and a scoreboard may sit in a cache. */
export const SCOREBOARD_MAX_AGE_SECONDS = 5;

export const CHOOSE_USERNAME_MESSAGE = "Choose a username first";

const contestNotFound = () => fail("Contest not found", "NOT_FOUND", 404);

/** Where `now` falls against the contest's window: [startsAt, endsAt). */
export function contestStatus(
  c: Pick<ContestRow, "startsAt" | "endsAt">,
  now: Date,
): ContestStatus {
  if (now < c.startsAt) return "upcoming";
  return now < c.endsAt ? "running" : "ended";
}

function toSummary(row: ListedContestRow, now: Date): ContestSummaryDto {
  return {
    slug: row.slug,
    title: row.title,
    format: row.format,
    rated: row.rated,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    status: contestStatus(row, now),
    problemCount: row.problemCount,
    registrantCount: row.registrantCount,
    registered: row.registered,
  };
}

interface ContestResults {
  problems: ContestProblemRow[];
  standings: IcpcStanding[];
  /** Attempts by label, compile errors included, for each entrant's problem status. */
  attempts: IcpcAttempt[];
}

/** The contest's problems and its attempts scored by its format's rules. */
async function computeResults(db: Db, row: ContestRow): Promise<ContestResults> {
  const [problems, rawAttempts, entrants] = await Promise.all([
    listContestProblems(db, row.id),
    listContestAttempts(db, row.id),
    listEntrants(db, row.id),
  ]);
  const labelOf = new Map(problems.map((p) => [p.problemId, p.label]));
  const attempts = rawAttempts.flatMap((a) => {
    const label = labelOf.get(a.problemId);
    return label === undefined ? [] : [{ ...a, label }];
  });
  const standings = icpcStandings({
    startsAt: row.startsAt,
    labels: problems.map((p) => p.label),
    entrants: new Map(entrants.map((e) => [e.userId, e])),
    attempts,
  });
  return { problems, standings, attempts };
}

function toScoreboard({ problems, standings }: ContestResults): ContestScoreboardDto {
  return {
    labels: problems.map((p) => p.label),
    rows: standings.map((s) => ({
      rank: s.rank,
      username: s.entrant.username,
      solved: s.solved,
      penalty: s.penalty,
      cells: s.cells,
    })),
  };
}

/** Before the start only labels and points: a title or slug would give the problem away. */
function problemDtos(
  started: boolean,
  { problems, standings, attempts }: ContestResults,
  viewerId: string | null,
): ContestProblemDto[] {
  const viewer = standings.find((s) => s.entrant.userId === viewerId);
  const tried = new Set(attempts.filter((a) => a.userId === viewerId).map((a) => a.label));
  return problems.map((p, i) => {
    const solved = viewer?.cells[i]?.solved ?? false;
    return {
      label: p.label,
      title: started ? p.title : null,
      points: p.points,
      slug: started ? p.slug : null,
      solvedCount: standings.filter((s) => s.cells[i]?.solved).length,
      viewerStatus: solved ? "solved" : tried.has(p.label) ? "attempted" : "none",
    };
  });
}

/**
 * The forwarded response without its Set-Cookie: the inner pass refreshes the same session the
 * outer one already handles, so passing both on would send the cookie twice.
 */
function withoutCookies(res: Response): Response {
  const headers = new Headers(res.headers);
  headers.delete("set-cookie");
  return new Response(res.body, { status: res.status, headers });
}

export interface ContestsDeps {
  /**
   * Handles a request as the app does. A contest submit is forwarded through it to
   * POST /api/problems/:slug/submit, so it gets that route's validation, judging, storage and
   * rate limit unchanged.
   */
  submit: (req: Request) => Response | Promise<Response>;
  /** Per-user limit on integrity-event batches (tests shorten it). */
  integrityEventLimit?: RateLimit;
}

const limitIntegrityBody = bodyLimit({
  maxSize: MAX_INTEGRITY_BODY_BYTES,
  onError: () => fail("Request body is too large", "VALIDATION", 413),
});

/**
 * Contests, mounted under /api. Every time comes from the request's clock (`c.get("clock")`),
 * never from the client.
 *  - GET  /contests                                upcoming, running and past contests;
 *  - GET  /contests/:slug                          detail, problems and the caller's registration;
 *  - POST /contests/:slug/register                 signed in, before the end;
 *  - POST /contests/:slug/problems/:label/submit   registered, while running;
 *  - GET  /contests/:slug/scoreboard               ICPC standings, cached for a few seconds;
 *  - POST /contests/:slug/integrity-events         a rated contest's focus and fullscreen log,
 *                                                  registered, while running. Write-only.
 *
 * Integrity batches are rate-limited per user in this process's memory, like the run/submit
 * limits: each API process counts on its own, so move it to shared storage before scaling out.
 */
export function contestsRouter({
  submit,
  integrityEventLimit = DEFAULT_INTEGRITY_EVENT_LIMIT,
}: ContestsDeps): Hono<AppEnv> {
  const router = new Hono<AppEnv>();
  const integrityLimiter = createRateLimiter(integrityEventLimit);
  // Results by contest id, computed at most once per SCOREBOARD_MAX_AGE_SECONDS and shared
  // by the scoreboard and the detail; a recorded attempt invalidates its contest's entry so
  // the submitter sees it at once.
  const resultsCache = createResultsCache<ContestResults>(SCOREBOARD_MAX_AGE_SECONDS * 1000);
  const contestResults = (db: Db, row: ContestRow, now: Date) =>
    resultsCache.get(row.id, now.getTime(), () => computeResults(db, row));

  router.get("/contests", async (c) => {
    const now = c.get("clock")();
    const rows = await listContests(c.get("db"), c.get("user")?.id ?? null);
    const list: ContestListDto = {
      serverTime: now.toISOString(),
      upcoming: [],
      running: [],
      past: [],
    };
    for (const row of rows) {
      const summary = toSummary(row, now);
      const bucket = { upcoming: list.upcoming, running: list.running, ended: list.past };
      bucket[summary.status].push(summary);
    }
    list.running.sort((a, b) => a.endsAt.localeCompare(b.endsAt));
    list.past.reverse();
    return ok(list);
  });

  router.get("/contests/:slug", async (c) => {
    const db = c.get("db");
    const now = c.get("clock")();
    const viewerId = c.get("user")?.id ?? null;
    const row = await findContest(db, c.req.param("slug"), viewerId);
    if (!row) return contestNotFound();
    const [results, registeredAt] = await Promise.all([
      contestResults(db, row, now),
      viewerId === null ? null : findRegistration(db, row.id, viewerId),
    ]);
    const summary = toSummary(row, now);
    return ok<ContestDetailDto>({
      ...summary,
      summaryMd: row.summary,
      serverTime: now.toISOString(),
      registration: registeredAt ? { registeredAt: registeredAt.toISOString() } : null,
      problems: problemDtos(summary.status !== "upcoming", results, viewerId),
    });
  });

  router.post("/contests/:slug/register", requireUser, async (c) => {
    const db = c.get("db");
    const now = c.get("clock")();
    const row = await findContest(db, c.req.param("slug"));
    if (!row) return contestNotFound();
    if (contestStatus(row, now) === "ended") {
      return fail("This contest has ended", "VALIDATION", 409);
    }
    // The scoreboard shows entrants by username only, never by their real name.
    if (c.get("user").username === null) {
      return fail(CHOOSE_USERNAME_MESSAGE, "VALIDATION", 409);
    }
    const registeredAt = await register(db, row.id, c.get("user").id, now);
    return ok<ContestRegistrationDto>({ registeredAt: registeredAt.toISOString() });
  });

  router.post("/contests/:slug/problems/:label/submit", requireUser, async (c) => {
    const db = c.get("db");
    // The attempt's time is when it arrived, not when the judge finished with it.
    const submittedAt = c.get("clock")();
    const userId = c.get("user").id;
    const row = await findContest(db, c.req.param("slug"));
    if (!row) return contestNotFound();
    if (contestStatus(row, submittedAt) !== "running") {
      return fail("This contest is not running", "VALIDATION", 409);
    }
    if (!(await findRegistration(db, row.id, userId))) {
      return fail("Register for this contest to submit", "VALIDATION", 403);
    }
    const label = c.req.param("label");
    const target = (await listContestProblems(db, row.id)).find((p) => p.label === label);
    if (!target) return fail("Problem not found", "NOT_FOUND", 404);

    const url = new URL(`/api/problems/${encodeURIComponent(target.slug)}/submit`, c.req.url);
    const init: RequestInit & { duplex: "half" } = {
      method: "POST",
      headers: c.req.raw.headers,
      body: c.req.raw.body,
      duplex: "half",
      signal: c.req.raw.signal,
    };
    const res = withoutCookies(await submit(new Request(url, init)));
    if (!res.ok) return res;
    const { data } = (await res.clone().json()) as ApiSuccess<SubmitResultDto>;
    // A judge-side failure stores nothing, so there is no attempt to record. The owner check
    // keeps a forwarded request that resolved to someone else from scoring for them.
    if (data.submissionId && (await findSubmissionOwner(db, data.submissionId)) === userId) {
      await recordContestAttempt(db, {
        submissionId: data.submissionId,
        contestId: row.id,
        submittedAt,
      });
      resultsCache.invalidate(row.id);
    }
    return res;
  });

  router.post("/contests/:slug/integrity-events", requireUser, limitIntegrityBody, async (c) => {
    const db = c.get("db");
    // Every event's time is worked out from this; the client's own clock is only context.
    const serverTs = c.get("clock")();
    const userId = c.get("user").id;
    const slot = integrityLimiter.take(userId);
    if (!slot.ok) {
      const res = fail(
        `Too many requests. Try again in ${slot.retryAfterSeconds} s.`,
        "RATE_LIMITED",
        429,
      );
      res.headers.set("Retry-After", String(slot.retryAfterSeconds));
      return res;
    }
    const row = await findContest(db, c.req.param("slug"));
    if (!row) return contestNotFound();
    // Unrated contests are not monitored, so there is nothing to store for them.
    if (!row.rated) return fail("This contest is not monitored", "VALIDATION", 409);
    if (contestStatus(row, serverTs) !== "running") {
      return fail("This contest is not running", "VALIDATION", 409);
    }
    if (!(await findRegistration(db, row.id, userId))) {
      return fail("Register for this contest first", "VALIDATION", 403);
    }
    // A JSON content type makes a cross-site request preflight, so only our origin can send one.
    if (!c.req.header("content-type")?.startsWith("application/json")) {
      return fail("Request body must be JSON", "VALIDATION", 415);
    }
    let raw: unknown;
    try {
      raw = await c.req.json();
    } catch {
      return fail("Request body must be JSON", "VALIDATION", 400);
    }
    const parsed = integrityBatchSchema.safeParse(raw);
    if (!parsed.success) {
      const detail = parsed.error.issues
        .map((i) => `${i.path.join(".") || "body"}: ${i.message}`)
        .join("; ");
      return fail(`Invalid request: ${detail}`, "VALIDATION", 400);
    }
    if (parsed.data.userId !== userId) {
      return fail("Another account has signed in", "VALIDATION", 409);
    }
    const { id: contestId, startsAt } = row;
    const stored = await insertIntegrityEvents(
      db,
      { contestId, userId, startsAt, serverTs },
      parsed.data,
    );
    return ok<IntegrityEventsStoredDto>({ stored });
  });

  router.get(
    "/contests/:slug/scoreboard",
    cacheByViewer(SCOREBOARD_MAX_AGE_SECONDS),
    etag(),
    async (c) => {
      const db = c.get("db");
      const row = await findContest(db, c.req.param("slug"));
      if (!row) return contestNotFound();
      return ok(toScoreboard(await contestResults(db, row, c.get("clock")())));
    },
  );

  return router;
}
