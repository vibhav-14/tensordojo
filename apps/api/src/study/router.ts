import { fail, ok, type LessonProgressDto } from "@tensordojo/shared";
import { Hono } from "hono";
import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../env.js";
import { createRateLimiter, type RateLimit } from "../execution/rate-limit.js";
import { requireUser } from "../middleware/session.js";
import {
  clearComplete,
  findLessonId,
  getCourse,
  getLesson,
  listCourses,
  markComplete,
} from "./queries.js";

const ANONYMOUS_MAX_AGE_SECONDS = 60;
const MINUTE_MS = 60_000;
/** Far above anyone ticking lessons by hand; it only stops a script hammering the table. */
export const DEFAULT_PROGRESS_WRITE_LIMIT: RateLimit = { max: 120, windowMs: MINUTE_MS };

/**
 * Courses change only on a content seed, so a visitor's read may be cached briefly by anyone.
 * A signed-in answer carries that user's progress and must never be stored, and neither may a
 * write or an error. `Vary: Cookie` keeps a shared cache from serving the visitor copy to
 * someone signed in.
 */
const cacheByViewer = createMiddleware<AppEnv>(async (c, next) => {
  await next();
  const cacheable = c.req.method === "GET" && c.res.ok && c.get("user") === null;
  c.res.headers.set(
    "Cache-Control",
    cacheable ? `public, max-age=${ANONYMOUS_MAX_AGE_SECONDS}` : "private, no-store",
  );
  c.res.headers.append("Vary", "Cookie");
});

const lessonNotFound = () => fail("Lesson not found", "NOT_FOUND", 404);

export interface StudyDeps {
  /** Per-user limit on progress writes (tests shorten it). */
  progressWriteLimit?: RateLimit;
}

/**
 * Courses, lessons and lesson progress, mounted under /api.
 *  - GET /courses                                      live courses with the viewer's counts;
 *  - GET /courses/:course                              modules and lessons in order;
 *  - GET /courses/:course/lessons/:lesson              one lesson with its links and neighbours;
 *  - PUT/DELETE /courses/:course/lessons/:lesson/progress  mark or clear (signed in, idempotent).
 *
 * Progress writes are rate-limited per user in this process's memory, like note writes: each
 * API process counts on its own, so move it to shared storage before scaling out.
 */
export function studyRouter({
  progressWriteLimit = DEFAULT_PROGRESS_WRITE_LIMIT,
}: StudyDeps = {}): Hono<AppEnv> {
  const limiter = createRateLimiter(progressWriteLimit);
  const router = new Hono<AppEnv>();
  // Hono's "/courses/*" also matches "/courses" itself, so this covers every route here.
  router.use("/courses/*", cacheByViewer);

  router.get("/courses", async (c) =>
    ok(await listCourses(c.get("db"), c.get("user")?.id ?? null)),
  );

  router.get("/courses/:course", async (c) => {
    const found = await getCourse(c.get("db"), c.req.param("course"), c.get("user")?.id ?? null);
    return found ? ok(found) : fail("Course not found", "NOT_FOUND", 404);
  });

  router.get("/courses/:course/lessons/:lesson", async (c) => {
    const found = await getLesson(
      c.get("db"),
      c.req.param("course"),
      c.req.param("lesson"),
      c.get("user")?.id ?? null,
    );
    return found ? ok(found) : lessonNotFound();
  });

  const progressPath = "/courses/:course/lessons/:lesson/progress";
  for (const method of ["PUT", "DELETE"] as const) {
    router.on(method, progressPath, requireUser, async (c) => {
      const userId = c.get("user").id;
      const slot = limiter.take(userId);
      if (!slot.ok) {
        const res = fail(
          `Too many updates. Try again in ${slot.retryAfterSeconds} s.`,
          "RATE_LIMITED",
          429,
        );
        res.headers.set("Retry-After", String(slot.retryAfterSeconds));
        return res;
      }
      const db = c.get("db");
      const lessonId = await findLessonId(db, c.req.param("course"), c.req.param("lesson"));
      if (!lessonId) return lessonNotFound();
      const progress =
        method === "PUT"
          ? await markComplete(db, userId, lessonId)
          : await clearComplete(db, userId, lessonId);
      return ok<LessonProgressDto>(progress);
    });
  }

  return router;
}
