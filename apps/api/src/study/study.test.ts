import type {
  CourseDto,
  CourseSummaryDto,
  LessonDto,
  LessonProgressDto,
  ProblemSummaryDto,
} from "@tensordojo/shared";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createAuth } from "../auth/auth.js";
import { authClient, createAuthApp, TEST_ENV } from "../auth/testing.js";
import { loadContentFromDisk, type LoadedContent } from "../content/loader.js";
import type { LoadedCourse } from "../content/study-loader.js";
import { syncContent } from "../content/sync.js";
import { course, lesson, lessonProgress, problem, solved, type Db } from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";
import { systemClock, type AppEnv } from "../env.js";
import { sessionMiddleware } from "../middleware/session.js";
import { studyRouter, type StudyDeps } from "./router.js";

// Seeding PGlite from a content tree can be slow while the whole suite runs in parallel.
const SETUP_TIMEOUT_MS = 60_000;

const MATHS = "mathematics-for-machine-learning";
const PRODUCTION = "production-ai-systems";
const FUNCTIONS = "functions-and-mappings";

const SUMMARY_KEYS = [
  "completedCount",
  "estimatedMinutes",
  "lessonCount",
  "moduleCount",
  "nextLesson",
  "section",
  "slug",
  "summary",
  "title",
];
const COURSE_KEYS = [...SUMMARY_KEYS, "modules"].sort();
const MODULE_KEYS = ["lessons", "slug", "summary", "title"];
const LESSON_SUMMARY_KEYS = ["completed", "estimatedMinutes", "slug", "summary", "title"];
const LESSON_KEYS = [
  "bodyMd",
  "completed",
  "courseSlug",
  "courseTitle",
  "estimatedMinutes",
  "labs",
  "moduleSlug",
  "moduleTitle",
  "next",
  "notation",
  "prerequisites",
  "prev",
  "problems",
  "readings",
  "slug",
  "summary",
  "title",
];
const READING_KEYS = ["authors", "kind", "level", "title", "url", "where", "why", "year"];
const REF_KEYS = ["courseSlug", "slug", "title"];
const LAB_KEYS = ["category", "key", "summary", "title"];
const NOTE_KEYS = ["exampleLatex", "meaning", "reading", "slug", "symbolLatex"];
const PROBLEM_KEYS = ["difficulty", "isPremium", "slug", "solved", "tags", "title"];
const PROGRESS_KEYS = ["completed", "completedAt"];

type App = Pick<ReturnType<typeof createAuthApp>, "request">;

interface Reply<T> {
  status: number;
  body: { status: string; data?: T; code?: string; message?: string };
  headers: Headers;
}

async function send<T>(app: App, method: string, url: string, cookie?: string): Promise<Reply<T>> {
  const res = await app.request(url, { method, headers: cookie ? { cookie } : {} });
  return { status: res.status, body: (await res.json()) as Reply<T>["body"], headers: res.headers };
}

async function data<T>(app: App, method: string, url: string, cookie?: string): Promise<T> {
  const reply = await send<T>(app, method, url, cookie);
  expect(reply.status, `${method} ${url}: ${JSON.stringify(reply.body)}`).toBe(200);
  return reply.body.data as T;
}

const get = <T>(app: App, url: string, cookie?: string) => data<T>(app, "GET", url, cookie);
const lessonUrl = (courseSlug: string, lessonSlug: string) =>
  `/api/courses/${courseSlug}/lessons/${lessonSlug}`;
const progressUrl = (courseSlug: string, lessonSlug: string) =>
  `${lessonUrl(courseSlug, lessonSlug)}/progress`;

/** Every "Cookie" in Vary: a shared cache must key course answers on the session cookie. */
const varyCookie = (headers: Headers) => headers.get("vary")?.match(/\bCookie\b/gi);

interface Viewer {
  id: string;
  cookie: string;
}

async function signUp(app: ReturnType<typeof createAuthApp>): Promise<Viewer> {
  const { res, cookie } = await authClient(app).signUp();
  expect(res.status).toBe(200);
  const me = await get<{ id: string }>(app, "/api/me", cookie);
  return { id: me.id, cookie };
}

const lessonSlugs = (c: CourseDto) =>
  c.modules.map((m) => ({ module: m.slug, lessons: m.lessons.map((l) => l.slug) }));
const refSlug = (ref: { courseSlug: string; slug: string } | null) =>
  ref ? `${ref.courseSlug}/${ref.slug}` : null;

// Expectations for the real content come from the loaded content files, so a new batch of
// lessons or a renamed module needs no edit here.
const SECTION_ORDER = ["learn", "build"];
const byCode = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

const orderedModules = (c: LoadedCourse) => [...c.modules].sort((a, b) => a.position - b.position);
const orderedLessons = (c: LoadedCourse) =>
  orderedModules(c).flatMap((m) =>
    [...m.lessons].sort((a, b) => a.position - b.position).map((l) => ({ module: m, lesson: l })),
  );
const liveCourses = (content: LoadedContent) =>
  [...content.courses].sort(
    (a, b) =>
      SECTION_ORDER.indexOf(a.section) - SECTION_ORDER.indexOf(b.section) ||
      a.position - b.position ||
      byCode(a.slug, b.slug),
  );
const lessonRef = (c: LoadedCourse, l: { slug: string; title: string }) => ({
  courseSlug: c.slug,
  slug: l.slug,
  title: l.title,
});
const minutes = (c: LoadedCourse) =>
  orderedLessons(c).reduce((sum, { lesson: l }) => sum + l.estimatedMinutes, 0);

describe("course API over the real content", () => {
  let t: TestDb;
  let app: ReturnType<typeof createAuthApp>;
  let content: LoadedContent;

  beforeAll(async () => {
    t = await createTestDb();
    content = await loadContentFromDisk();
    await syncContent(t.db, content);
    app = createAuthApp(t.db);
  }, SETUP_TIMEOUT_MS);
  afterAll(async () => {
    await t?.close();
  });

  // Catches: courses listed by slug or title instead of section then position, totals that
  // miss a module or count lessons twice, or a next lesson that is not the first one.
  it("lists live courses by section then position with their totals", async () => {
    const courses = await get<CourseSummaryDto[]>(app, "/api/courses");
    const expected = liveCourses(content);
    expect(courses.map((c) => c.slug)).toEqual(expected.map((c) => c.slug));
    expect(courses.length).toBeGreaterThan(1);
    courses.forEach((summary, i) => {
      const c = expected[i]!;
      expect(summary).toEqual<CourseSummaryDto>({
        slug: c.slug,
        title: c.title,
        summary: c.summary,
        section: c.section,
        moduleCount: c.modules.length,
        lessonCount: orderedLessons(c).length,
        estimatedMinutes: minutes(c),
        completedCount: 0,
        nextLesson: lessonRef(c, orderedLessons(c)[0]!.lesson),
      });
    });
  });

  // Catches: a column added to a study table reaching clients through a spread instead of
  // the explicit mappers.
  it("sends exactly the DTO fields and nothing else", async () => {
    const [summary] = await get<CourseSummaryDto[]>(app, "/api/courses");
    expect(Object.keys(summary!).sort()).toEqual(SUMMARY_KEYS);

    const detail = await get<CourseDto>(app, `/api/courses/${MATHS}`);
    expect(Object.keys(detail).sort()).toEqual(COURSE_KEYS);
    expect(Object.keys(detail.modules[0]!).sort()).toEqual(MODULE_KEYS);
    expect(Object.keys(detail.modules[0]!.lessons[0]!).sort()).toEqual(LESSON_SUMMARY_KEYS);

    const one = await get<LessonDto>(app, lessonUrl(MATHS, FUNCTIONS));
    expect(Object.keys(one).sort()).toEqual(LESSON_KEYS);
    expect(Object.keys(one.prerequisites[0]!).sort()).toEqual(REF_KEYS);
    expect(Object.keys(one.prev!).sort()).toEqual(REF_KEYS);
    expect(Object.keys(one.labs[0]!).sort()).toEqual(LAB_KEYS);
    expect(Object.keys(one.notation[0]!).sort()).toEqual(NOTE_KEYS);
    expect(Object.keys(one.problems[0]!).sort()).toEqual(PROBLEM_KEYS);
  });

  // Catches: modules or lessons out of content order, or one course's lessons in another.
  it("returns a course with its modules and lessons in content order", async () => {
    const detail = await get<CourseDto>(app, `/api/courses/${MATHS}`);
    const c = content.courses.find((x) => x.slug === MATHS)!;
    expect(lessonSlugs(detail)).toEqual(
      orderedModules(c).map((m) => ({
        module: m.slug,
        lessons: [...m.lessons].sort((a, b) => a.position - b.position).map((l) => l.slug),
      })),
    );
    expect(detail.modules.map((m) => m.title)).toEqual(orderedModules(c).map((m) => m.title));
    expect(detail).toMatchObject({
      moduleCount: c.modules.length,
      lessonCount: orderedLessons(c).length,
      estimatedMinutes: minutes(c),
      completedCount: 0,
    });
    const lessons = detail.modules.flatMap((m) => m.lessons);
    expect(lessons.every((l) => !l.completed)).toBe(true);
    expect(lessons.map((l) => l.estimatedMinutes)).toEqual(
      orderedLessons(c).map(({ lesson: l }) => l.estimatedMinutes),
    );
  });

  // Catches: links read from the wrong lesson, out of front-matter order, or missing.
  it("returns a lesson with its body, links and neighbours", async () => {
    const one = await get<LessonDto>(app, lessonUrl(MATHS, FUNCTIONS));
    const functionsModule = content.courses
      .find((c) => c.slug === MATHS)!
      .modules.find((m) => m.lessons.some((l) => l.slug === FUNCTIONS))!;
    expect(one).toMatchObject({
      courseSlug: MATHS,
      courseTitle: "Mathematics for Machine Learning",
      moduleSlug: functionsModule.slug,
      moduleTitle: functionsModule.title,
      slug: FUNCTIONS,
      title: "Functions and mappings",
      estimatedMinutes: 25,
      completed: false,
    });
    expect(one.bodyMd).toMatch(/^A function is a rule/);
    expect(one.bodyMd).toContain("```lab\nkey: activation-explorer\n```");
    expect(one.prerequisites).toEqual([
      { courseSlug: MATHS, slug: "reading-set-notation", title: "Reading set notation" },
    ]);
    expect(one.problems.map((p) => p.slug)).toEqual(["sigmoid", "leaky-relu"]);
    expect(one.problems[0]).toEqual<ProblemSummaryDto>({
      slug: "sigmoid",
      title: "Sigmoid Activation",
      difficulty: "easy",
      tags: expect.arrayContaining(["activation-functions"]),
      isPremium: false,
      solved: false,
    });
    expect(one.labs).toEqual([
      expect.objectContaining({ key: "activation-explorer", title: "Activation Explorer" }),
    ]);
    expect(one.notation.map((n) => n.slug)).toEqual([
      "element-of",
      "set-builder",
      "cartesian-product",
      "real-numbers",
    ]);
    // The reader explains each symbol in place, so the entry's meaning and example come along.
    const elementOf = content.notation.find((n) => n.slug === "element-of")!;
    expect(one.notation[0]).toEqual({
      slug: "element-of",
      symbolLatex: "\\in",
      reading: elementOf.reading,
      meaning: elementOf.meaningMd,
      exampleLatex: elementOf.exampleLatex,
    });
    const ordered = orderedLessons(content.courses.find((c) => c.slug === MATHS)!);
    const at = ordered.findIndex((x) => x.lesson.slug === FUNCTIONS);
    expect(refSlug(one.prev)).toBe(`${MATHS}/${ordered[at - 1]!.lesson.slug}`);
    expect(refSlug(one.next)).toBe(`${MATHS}/${ordered[at + 1]!.lesson.slug}`);
  });

  // Catches: prev/next running past the course's ends into another course.
  it("has no prev on the first lesson and no next on the last, and links the rest in order", async () => {
    for (const c of content.courses) {
      const ordered = orderedLessons(c).map((x) => x.lesson);
      const first = await get<LessonDto>(app, lessonUrl(c.slug, ordered[0]!.slug));
      expect(first.prev, c.slug).toBeNull();
      const last = await get<LessonDto>(app, lessonUrl(c.slug, ordered.at(-1)!.slug));
      expect(last.next, c.slug).toBeNull();
      if (ordered.length > 1) {
        expect(refSlug(first.next), c.slug).toBe(`${c.slug}/${ordered[1]!.slug}`);
        expect(refSlug(last.prev), c.slug).toBe(`${c.slug}/${ordered.at(-2)!.slug}`);
      }
    }
  });

  // Catches: an unknown or mismatched slug answered as 500 or an empty object instead of 404.
  it.each([
    ["an unknown course", `/api/courses/no-such-course`, "Course not found"],
    ["an unknown lesson", lessonUrl(MATHS, "no-such-lesson"), "Lesson not found"],
    ["a lesson of another course", lessonUrl(PRODUCTION, FUNCTIONS), "Lesson not found"],
  ])("answers 404 NOT_FOUND for %s", async (_, url, message) => {
    const reply = await send(app, "GET", url);
    expect(reply.status).toBe(404);
    expect(reply.body).toEqual({ status: "error", code: "NOT_FOUND", message });
    expect(reply.headers.get("cache-control")).toBe("private, no-store");
    expect(varyCookie(reply.headers)).toEqual(["Cookie"]);
  });

  // Catches: a visitor's copy not cacheable, or a signed-in copy (with progress) cacheable.
  it.each(["/api/courses", `/api/courses/${MATHS}`, lessonUrl(MATHS, FUNCTIONS)])(
    "caches %s publicly for visitors and never for a signed-in viewer",
    async (url) => {
      const anonymous = await send(app, "GET", url);
      expect(anonymous.headers.get("cache-control")).toBe("public, max-age=60");
      expect(varyCookie(anonymous.headers)).toEqual(["Cookie"]);

      const viewer = await signUp(app);
      const signedIn = await send(app, "GET", url, viewer.cookie);
      expect(signedIn.status).toBe(200);
      expect(signedIn.headers.get("cache-control")).toBe("private, no-store");
      expect(varyCookie(signedIn.headers)).toEqual(["Cookie"]);
    },
  );

  // Catches: a visitor able to write progress, or the refusal made cacheable.
  it.each(["PUT", "DELETE"])("answers an anonymous %s on progress with 401", async (method) => {
    const reply = await send(app, method, progressUrl(MATHS, FUNCTIONS));
    expect(reply.status).toBe(401);
    expect(reply.body.code).toBe("AUTH_REQUIRED");
    expect(reply.headers.get("cache-control")).toBe("private, no-store");
  });

  // Catches: progress on an unknown lesson inserting a row or failing as 500.
  it("answers progress on an unknown lesson with 404", async () => {
    const viewer = await signUp(app);
    const reply = await send(app, "PUT", progressUrl(MATHS, "no-such-lesson"), viewer.cookie);
    expect(reply.status).toBe(404);
    expect(reply.body.code).toBe("NOT_FOUND");
  });

  // Catches: a repeated PUT failing on the primary key or moving the completion time, a
  // repeated DELETE failing, or progress showing for the wrong viewer.
  it("marks and clears a lesson idempotently, for that viewer only", async () => {
    const viewer = await signUp(app);
    const other = await signUp(app);
    const url = progressUrl(MATHS, FUNCTIONS);

    const marked = await data<LessonProgressDto>(app, "PUT", url, viewer.cookie);
    expect(Object.keys(marked).sort()).toEqual(PROGRESS_KEYS);
    expect(marked.completed).toBe(true);
    expect(Date.parse(marked.completedAt!)).not.toBeNaN();
    const again = await send<LessonProgressDto>(app, "PUT", url, viewer.cookie);
    expect(again.body.data).toEqual(marked);
    expect(again.headers.get("cache-control")).toBe("private, no-store");

    const [summary] = await get<CourseSummaryDto[]>(app, "/api/courses", viewer.cookie);
    expect(summary!.completedCount).toBe(1);
    // The first lesson is still unfinished, so it stays the next one, not the one after.
    const first = orderedLessons(content.courses.find((c) => c.slug === MATHS)!)[0]!.lesson;
    expect(summary!.nextLesson?.slug).toBe(first.slug);
    const detail = await get<CourseDto>(app, `/api/courses/${MATHS}`, viewer.cookie);
    expect(detail.completedCount).toBe(1);
    expect(
      detail.modules.flatMap((m) => m.lessons.filter((l) => l.completed).map((l) => l.slug)),
    ).toEqual([FUNCTIONS]);
    expect((await get<LessonDto>(app, lessonUrl(MATHS, FUNCTIONS), viewer.cookie)).completed).toBe(
      true,
    );
    // Neither the other viewer nor a visitor sees it.
    const [theirs] = await get<CourseSummaryDto[]>(app, "/api/courses", other.cookie);
    expect(theirs!.completedCount).toBe(0);
    expect((await get<LessonDto>(app, lessonUrl(MATHS, FUNCTIONS))).completed).toBe(false);

    const cleared = { completed: false, completedAt: null };
    expect(await data<LessonProgressDto>(app, "DELETE", url, viewer.cookie)).toEqual(cleared);
    expect(await data<LessonProgressDto>(app, "DELETE", url, viewer.cookie)).toEqual(cleared);
    const [after] = await get<CourseSummaryDto[]>(app, "/api/courses", viewer.cookie);
    expect(after!.completedCount).toBe(0);
  });

  // Catches: the lesson's practice problems ignoring the viewer's solves.
  it("marks the lesson's problems the viewer has solved", async () => {
    const viewer = await signUp(app);
    const [sigmoid] = await t.db
      .select({ id: problem.id })
      .from(problem)
      .where(eq(problem.slug, "sigmoid"));
    await t.db.insert(solved).values({ userId: viewer.id, problemId: sigmoid!.id });
    const one = await get<LessonDto>(app, lessonUrl(MATHS, FUNCTIONS), viewer.cookie);
    expect(one.problems.map((p) => [p.slug, p.solved])).toEqual([
      ["sigmoid", true],
      ["leaky-relu", false],
    ]);
  });

  /** The study routes alone, behind the real session middleware, with injected deps. */
  function routerApp(db: Db, deps: StudyDeps) {
    const auth = createAuth({ db, env: TEST_ENV });
    const limited = new Hono<AppEnv>();
    limited.use("/api/*", async (c, next) => {
      c.set("db", db);
      c.set("user", null);
      c.set("clock", systemClock);
      await next();
    });
    limited.use("/api/*", sessionMiddleware(auth));
    limited.route("/api", studyRouter(deps));
    return limited;
  }

  // Catches: a script hammering the progress table without limit, or one user's limit
  // blocking another.
  it("limits progress writes per user", async () => {
    const limited = routerApp(t.db, { progressWriteLimit: { max: 2, windowMs: 60_000 } });
    const [ada, bob] = [await signUp(app), await signUp(app)];
    const url = progressUrl(MATHS, FUNCTIONS);
    expect((await send(limited, "PUT", url, ada.cookie)).status).toBe(200);
    expect((await send(limited, "DELETE", url, ada.cookie)).status).toBe(200);
    const third = await send(limited, "PUT", url, ada.cookie);
    expect(third.status).toBe(429);
    expect(third.body.code).toBe("RATE_LIMITED");
    expect(Number(third.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await send(limited, "PUT", url, bob.cookie)).status).toBe(200);
  });
});

// The fixture tree has two modules in one course and a second course whose lesson needs a
// lesson of the first, which the real content does not have yet.
const VALID_FIXTURE = fileURLToPath(new URL("../content/__fixtures__/valid", import.meta.url));
const FIXTURE = "fixture-course";
const OTHER = "other-course";
const BASICS = `courses/${FIXTURE}/basics/module.yaml`;
const SECOND = `courses/${FIXTURE}/basics/second-lesson.md`;
const THIRD = `courses/${FIXTURE}/more/third-lesson.md`;
const ROADMAP = "roadmaps/fixture-roadmap.yaml";

describe("course API over the fixture content", () => {
  let root: string;
  let t: TestDb;
  let app: ReturnType<typeof createAuthApp>;

  const file = (rel: string) => path.join(root, ...rel.split("/"));
  async function edit(rel: string, change: (text: string) => string) {
    const before = await readFile(file(rel), "utf8");
    const after = change(before);
    if (after === before) throw new Error(`edit of ${rel} changed nothing`);
    await writeFile(file(rel), after);
  }
  const seed = async () => syncContent(t.db, await loadContentFromDisk(root));

  beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), "tensordojo-courses-"));
    await cp(VALID_FIXTURE, root, { recursive: true });
    t = await createTestDb();
    await seed();
    app = createAuthApp(t.db);
  }, SETUP_TIMEOUT_MS);
  afterEach(async () => {
    await t?.close();
    await rm(root, { recursive: true, force: true });
  });

  const neighbours = async (courseSlug: string, lessonSlug: string) => {
    const one = await get<LessonDto>(app, lessonUrl(courseSlug, lessonSlug));
    return [refSlug(one.prev), refSlug(one.next)];
  };

  // Catches: readings lost between the lesson file and the API, a book's missing URL sent as
  // something other than null, or a re-seed keeping a lesson's old readings.
  it("serves a lesson's readings in file order and replaces them on a re-seed", async () => {
    const third = await get<LessonDto>(app, lessonUrl(FIXTURE, "third-lesson"));
    expect(third.readings.map((r) => Object.keys(r).sort())).toEqual([READING_KEYS, READING_KEYS]);
    expect(third.readings).toEqual([
      {
        kind: "book",
        title: "Fixture Book",
        authors: ["A. Author", "B. Author"],
        year: 2020,
        where: "Chapter 2",
        url: null,
        level: "intro",
        why: "Explains the basics slowly.",
      },
      expect.objectContaining({ kind: "paper", url: "https://example.org/paper" }),
    ]);
    expect((await get<LessonDto>(app, lessonUrl(FIXTURE, "first-lesson"))).readings).toEqual([]);

    await edit(THIRD, (s) => s.replace('where: "Chapter 2"', 'where: "Chapter 3"'));
    expect((await seed()).lessons).toMatchObject({ updated: 1 });
    const after = await get<LessonDto>(app, lessonUrl(FIXTURE, "third-lesson"));
    expect(after.readings.map((r) => r.where)).toEqual(["Chapter 3", "arXiv"]);
  });

  // Catches: prev/next computed within a module only, or across courses.
  it("links prev and next across module boundaries and stops at the course's ends", async () => {
    expect(await neighbours(FIXTURE, "first-lesson")).toEqual([null, `${FIXTURE}/second-lesson`]);
    expect(await neighbours(FIXTURE, "second-lesson")).toEqual([
      `${FIXTURE}/first-lesson`,
      `${FIXTURE}/third-lesson`,
    ]);
    expect(await neighbours(FIXTURE, "third-lesson")).toEqual([`${FIXTURE}/second-lesson`, null]);
    expect(await neighbours(OTHER, "cross-lesson")).toEqual([null, null]);

    const cross = await get<LessonDto>(app, lessonUrl(OTHER, "cross-lesson"));
    expect(cross.prerequisites).toEqual([
      { courseSlug: FIXTURE, slug: "third-lesson", title: "Third Lesson" },
    ]);
    const third = await get<LessonDto>(app, lessonUrl(FIXTURE, "third-lesson"));
    expect(third).toMatchObject({ moduleSlug: "more", moduleTitle: "More" });
  });

  // Catches: a removed lesson still listed, counted or reachable, its stale progress counted,
  // or its progress rows deleted with it.
  it("hides a removed lesson but keeps its progress rows uncounted", async () => {
    const viewer = await signUp(app);
    await data(app, "PUT", progressUrl(FIXTURE, "first-lesson"), viewer.cookie);
    await data(app, "PUT", progressUrl(FIXTURE, "second-lesson"), viewer.cookie);

    await rm(file(SECOND));
    await edit(BASICS, (s) => s.replace("[first-lesson, second-lesson]", "[first-lesson]"));
    await edit(THIRD, (s) => s.replace("[second-lesson]", "[first-lesson]"));
    await edit(ROADMAP, (s) => s.replace(", fixture-course/second-lesson", ""));
    await seed();

    // The archived second lesson is skipped: the viewer continues at the third.
    const [summary] = await get<CourseSummaryDto[]>(app, "/api/courses", viewer.cookie);
    expect(summary).toMatchObject({
      slug: FIXTURE,
      lessonCount: 2,
      estimatedMinutes: 25,
      completedCount: 1,
      nextLesson: { courseSlug: FIXTURE, slug: "third-lesson" },
    });
    const detail = await get<CourseDto>(app, `/api/courses/${FIXTURE}`, viewer.cookie);
    expect(lessonSlugs(detail)).toEqual([
      { module: "basics", lessons: ["first-lesson"] },
      { module: "more", lessons: ["third-lesson"] },
    ]);
    expect(detail.completedCount).toBe(1);
    expect(await neighbours(FIXTURE, "first-lesson")).toEqual([null, `${FIXTURE}/third-lesson`]);
    expect((await send(app, "GET", lessonUrl(FIXTURE, "second-lesson"))).status).toBe(404);
    const write = await send(app, "PUT", progressUrl(FIXTURE, "second-lesson"), viewer.cookie);
    expect(write.status).toBe(404);

    const rows = await t.db
      .select({ slug: lesson.slug })
      .from(lessonProgress)
      .innerJoin(lesson, eq(lesson.id, lessonProgress.lessonId))
      .where(eq(lessonProgress.userId, viewer.id));
    expect(rows.map((r) => r.slug).sort()).toEqual(["first-lesson", "second-lesson"]);
  });

  // Catches: a module whose lessons are all archived still listed as an empty section of the
  // course page, or still counted in the course's module total.
  it("leaves out and does not count a module with no live lessons", async () => {
    await t.db.update(lesson).set({ isArchived: true }).where(eq(lesson.slug, "third-lesson"));

    const [summary] = await get<CourseSummaryDto[]>(app, "/api/courses");
    expect(summary).toMatchObject({ slug: FIXTURE, moduleCount: 1, lessonCount: 2 });
    const detail = await get<CourseDto>(app, `/api/courses/${FIXTURE}`);
    expect(detail.moduleCount).toBe(1);
    expect(lessonSlugs(detail)).toEqual([
      { module: "basics", lessons: ["first-lesson", "second-lesson"] },
    ]);
  });

  // Catches: courses sorted by position across sections, which would put a build course
  // with a low position ahead of the learn section.
  it("lists every learn course before any build course, whatever their positions", async () => {
    await edit(`courses/${OTHER}/course.yaml`, (s) => s.replace("position: 2", "position: 0"));
    await seed();
    const courses = await get<CourseSummaryDto[]>(app, "/api/courses");
    expect(courses.map((c) => [c.slug, c.section])).toEqual([
      [FIXTURE, "learn"],
      [OTHER, "build"],
    ]);
  });

  // Catches: an archived course still listed or reachable through its course or lesson URLs.
  it("hides a removed course and its lessons", async () => {
    await rm(file(`courses/${OTHER}`), { recursive: true });
    await edit(ROADMAP, (s) => s.replace(", other-course/cross-lesson", ""));
    await seed();

    const courses = await get<CourseSummaryDto[]>(app, "/api/courses");
    expect(courses.map((c) => c.slug)).toEqual([FIXTURE]);
    expect((await send(app, "GET", `/api/courses/${OTHER}`)).status).toBe(404);
    expect((await send(app, "GET", lessonUrl(OTHER, "cross-lesson"))).status).toBe(404);
  });

  // Catches: an archived prerequisite or problem still linked from a lesson that names it.
  it("drops archived prerequisites and problems from a lesson's links", async () => {
    await t.db.update(problem).set({ isArchived: true }).where(eq(problem.slug, "beta"));
    expect((await get<LessonDto>(app, lessonUrl(FIXTURE, "third-lesson"))).problems).toEqual([]);

    await t.db.update(course).set({ isArchived: true }).where(eq(course.slug, FIXTURE));
    const cross = await get<LessonDto>(app, lessonUrl(OTHER, "cross-lesson"));
    expect(cross.prerequisites).toEqual([]);
  });
});
