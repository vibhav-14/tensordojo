import {
  fail,
  ok,
  type NoteDto,
  type ProblemOfTheDayDto,
  type StarredProblemDto,
  type StarStateDto,
} from "@tensordojo/shared";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { createMiddleware } from "hono/factory";
import type { Db } from "../db/index.js";
import type { AppEnv } from "../env.js";
import { createRateLimiter, type RateLimit } from "../execution/rate-limit.js";
import { requireUser } from "../middleware/session.js";
import { checkNoteContent, MAX_NOTE_BYTES, serializedSize } from "./note-content.js";
import { utcDate } from "@tensordojo/shared";
import {
  addStar,
  deleteNote,
  findProblemId,
  getNote,
  isStarred,
  listStars,
  problemOfTheDay,
  removeStar,
  saveNote,
} from "./queries.js";

const MINUTE_MS = 60_000;
/** Autosave sends at most one write a second while typing, so 60 a minute never trips it. */
export const DEFAULT_NOTE_WRITE_LIMIT: RateLimit = { max: 60, windowMs: MINUTE_MS };
// Room for the largest valid note plus formatting whitespace; anything larger is not read.
const MAX_NOTE_BODY_BYTES = 2 * MAX_NOTE_BYTES;
const POTD_PUBLIC_MAX_AGE_S = 300;

const tooLarge = () => fail(`A note can be at most ${MAX_NOTE_BYTES / 1024} KB`, "VALIDATION", 413);

const limitNoteBody = bodyLimit({ maxSize: MAX_NOTE_BODY_BYTES, onError: tooLarge });

const problemNotFound = () => fail("Problem not found", "NOT_FOUND", 404);

/** Marks a per-user response so no shared cache stores it or serves it to someone else. */
const privateNoStore = createMiddleware<AppEnv>(async (c, next) => {
  await next();
  c.res.headers.set("Cache-Control", "private, no-store");
  c.res.headers.append("Vary", "Cookie");
});

/** The id of the problem `slug` visible at `now`, or a 404 response. */
async function problemIdOr404(db: Db, slug: string, now: Date): Promise<string | Response> {
  return (await findProblemId(db, slug, now)) ?? problemNotFound();
}

export interface EngagementDeps {
  /** The clock for the problem of the day (tests pin it). */
  now?: () => Date;
  /** Per-user limit on note writes (tests shorten it). */
  noteWriteLimit?: RateLimit;
}

/**
 * Stars, notes and the problem of the day, mounted under /api.
 *  - PUT/DELETE/GET /problems/:slug/star  star state, idempotent both ways (signed in);
 *  - GET /me/stars                         starred problems, newest first (signed in);
 *  - GET/PUT /problems/:slug/note          the caller's private note (signed in); an empty
 *                                          document deletes it;
 *  - GET /potd                             today's (UTC) problem, public.
 *
 * Note writes are rate-limited per user in this process's memory, like the run/submit limits:
 * each API process counts on its own, so move it to shared storage before scaling out.
 */
export function engagementRouter({
  now = () => new Date(),
  noteWriteLimit = DEFAULT_NOTE_WRITE_LIMIT,
}: EngagementDeps = {}): Hono<AppEnv> {
  const noteLimiter = createRateLimiter(noteWriteLimit);
  const router = new Hono<AppEnv>();
  for (const path of ["/problems/:slug/star", "/problems/:slug/note", "/me/stars"]) {
    router.use(path, privateNoStore);
  }

  router.put("/problems/:slug/star", requireUser, async (c) => {
    const problemId = await problemIdOr404(c.get("db"), c.req.param("slug"), c.get("clock")());
    if (problemId instanceof Response) return problemId;
    await addStar(c.get("db"), c.get("user").id, problemId);
    return ok<StarStateDto>({ starred: true });
  });

  router.delete("/problems/:slug/star", requireUser, async (c) => {
    const problemId = await problemIdOr404(c.get("db"), c.req.param("slug"), c.get("clock")());
    if (problemId instanceof Response) return problemId;
    await removeStar(c.get("db"), c.get("user").id, problemId);
    return ok<StarStateDto>({ starred: false });
  });

  router.get("/problems/:slug/star", requireUser, async (c) => {
    const problemId = await problemIdOr404(c.get("db"), c.req.param("slug"), c.get("clock")());
    if (problemId instanceof Response) return problemId;
    return ok<StarStateDto>({
      starred: await isStarred(c.get("db"), c.get("user").id, problemId),
    });
  });

  router.get("/me/stars", requireUser, async (c) =>
    ok<StarredProblemDto[]>(await listStars(c.get("db"), c.get("user").id, c.get("clock")())),
  );

  router.get("/problems/:slug/note", requireUser, async (c) => {
    const problemId = await problemIdOr404(c.get("db"), c.req.param("slug"), c.get("clock")());
    if (problemId instanceof Response) return problemId;
    const slug = c.req.param("slug");
    return ok<NoteDto>(await getNote(c.get("db"), c.get("user").id, problemId, slug));
  });

  router.put("/problems/:slug/note", requireUser, limitNoteBody, async (c) => {
    const userId = c.get("user").id;
    const slot = noteLimiter.take(userId);
    if (!slot.ok) {
      const res = fail(
        `Too many saves. Try again in ${slot.retryAfterSeconds} s.`,
        "RATE_LIMITED",
        429,
      );
      res.headers.set("Retry-After", String(slot.retryAfterSeconds));
      return res;
    }
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return fail("Request body must be JSON", "VALIDATION", 400);
    }
    const content =
      typeof body === "object" && body !== null
        ? (body as { content?: unknown }).content
        : undefined;
    const check = checkNoteContent(content);
    if (!check.ok) return fail(`Invalid note: ${check.message}`, "VALIDATION", 400);
    if (serializedSize(content) > MAX_NOTE_BYTES) return tooLarge();

    const problemId = await problemIdOr404(c.get("db"), c.req.param("slug"), c.get("clock")());
    if (problemId instanceof Response) return problemId;
    const db = c.get("db");
    const slug = c.req.param("slug");
    if (check.empty) {
      await deleteNote(db, userId, problemId);
      return ok<NoteDto>({ slug, content: null, updatedAt: null });
    }
    return ok<NoteDto>(await saveNote(db, userId, problemId, slug, content));
  });

  router.get("/potd", async (c) => {
    const date = utcDate(now());
    const viewer = c.get("user");
    const problem = await problemOfTheDay(c.get("db"), date, viewer?.id ?? null, c.get("clock")());
    if (!problem) {
      // Not cached: content seeded a moment later should show up straight away.
      const missing = fail("There is no problem of the day yet", "NOT_FOUND", 404);
      missing.headers.set("Cache-Control", "no-store");
      return missing;
    }
    const res = ok<ProblemOfTheDayDto>({ date, problem });
    // `solved` belongs to the viewer, so only an anonymous answer may sit in a shared cache.
    res.headers.set(
      "Cache-Control",
      viewer ? "private, no-store" : `public, max-age=${POTD_PUBLIC_MAX_AGE_S}`,
    );
    res.headers.set("Vary", "Cookie");
    return res;
  });

  return router;
}
