import type { RoadmapDto, RoadmapSummaryDto, TopicMapDto } from "@tensordojo/shared";
import { and, eq, inArray } from "drizzle-orm";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import { authClient, createAuthApp } from "../auth/testing.js";
import { loadContentFromDisk, type LoadedContent } from "../content/loader.js";
import { syncContent } from "../content/sync.js";
import { course, lesson, lessonProgress, type Db } from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";

// Seeding PGlite can be slow while the whole suite runs in parallel.
const SETUP_TIMEOUT_MS = 60_000;

const FIXTURE_DIR = fileURLToPath(new URL("../content/__fixtures__/valid", import.meta.url));

const FIXTURE = "fixture-course";
const OTHER = "other-course";
const FIRST = `${FIXTURE}/first-lesson`;
const SECOND = `${FIXTURE}/second-lesson`;
const THIRD = `${FIXTURE}/third-lesson`;
const CROSS = `${OTHER}/cross-lesson`;

const SUMMARY_KEYS = [
  "completedCount",
  "lessonCount",
  "section",
  "slug",
  "summary",
  "title",
].sort();
const DETAIL_KEYS = [...SUMMARY_KEYS, "steps"].sort();
const STEP_KEYS = ["description", "lessons", "title"];
const STEP_LESSON_KEYS = ["completed", "courseSlug", "slug", "title"];
const TOPIC_MAP_KEYS = ["edges", "nodes"];
const NODE_KEYS = ["completed", "courseSlug", "courseTitle", "id", "moduleTitle", "slug", "title"];
const EDGE_KEYS = ["from", "to"];

type App = ReturnType<typeof createAuthApp>;

/** Every "Cookie" in Vary: a shared cache must key these answers on the session cookie. */
const varyCookie = (res: Response) => res.headers.get("vary")?.match(/\bCookie\b/gi);

async function getData<T>(app: App, path: string, cookie?: string): Promise<T> {
  const res = await app.request(path, { headers: cookie ? { cookie } : {} });
  expect(res.status, `${path} status`).toBe(200);
  const body = (await res.json()) as { status: string; data: T };
  expect(body.status).toBe("success");
  return body.data;
}

/** A database seeded with `content` and an app wired like index.ts (real auth). */
async function seededApp(content: LoadedContent): Promise<{ t: TestDb; app: App }> {
  const t = await createTestDb();
  await syncContent(t.db, content);
  return { t, app: createAuthApp(t.db) };
}

/** Signs a new user up; returns their cookie and id. */
async function signedInViewer(app: App): Promise<{ cookie: string; id: string }> {
  const client = authClient(app);
  const { res, cookie } = await client.signUp();
  expect(res.status).toBe(200);
  const me = (await (await client.get("/api/me", cookie)).json()) as { data: { id: string } };
  return { cookie, id: me.data.id };
}

/** Lesson ids by `course/lesson` key. */
async function lessonIds(db: Db, keys: string[]): Promise<string[]> {
  const ids: string[] = [];
  for (const key of keys) {
    const [courseSlug, slug] = key.split("/") as [string, string];
    const [row] = await db
      .select({ id: lesson.id })
      .from(lesson)
      .innerJoin(course, eq(course.id, lesson.courseId))
      .where(and(eq(course.slug, courseSlug), eq(lesson.slug, slug)));
    ids.push(row!.id);
  }
  return ids;
}

async function markDone(db: Db, userId: string, keys: string[]) {
  const ids = await lessonIds(db, keys);
  await db.insert(lessonProgress).values(ids.map((lessonId) => ({ userId, lessonId })));
}

const stepKeys = (r: RoadmapDto) =>
  r.steps.map((s) => ({
    title: s.title,
    lessons: s.lessons.map((l) => `${l.courseSlug}/${l.slug}`),
  }));

const sortedEdges = (map: TopicMapDto) => map.edges.map((e) => `${e.from} -> ${e.to}`).sort();

/** "C" collation order, as the API sorts slugs. */
const byCode = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const byPosition = <T extends { position: number; slug: string }>(a: T, b: T) =>
  a.position - b.position || byCode(a.slug, b.slug);

/** What the API should answer for `content`, derived from the content itself. */
function expected(content: LoadedContent) {
  const roadmaps = [...content.roadmaps].sort(byPosition);
  const lessons = [...content.courses].sort(byPosition).flatMap((c) =>
    [...c.modules].sort(byPosition).flatMap((m) =>
      [...m.lessons].sort(byPosition).map((l) => ({
        id: `${c.slug}/${l.slug}`,
        courseTitle: c.title,
        moduleTitle: m.title,
        prerequisites: l.prerequisites.map((p) => `${p.courseSlug}/${p.slug}`),
      })),
    ),
  );
  return {
    roadmaps,
    lessons,
    edges: lessons.flatMap((l) => l.prerequisites.map((p) => `${p} -> ${l.id}`)).sort(),
  };
}

// Asserts the API against whatever content/ holds, so it keeps passing as lessons and
// roadmaps are written; the fixture suites below pin the exact shapes.
describe("roadmaps and topic map over the real content", () => {
  let t: TestDb;
  let app: App;
  let want: ReturnType<typeof expected>;

  beforeAll(async () => {
    const content = await loadContentFromDisk();
    want = expected(content);
    ({ t, app } = await seededApp(content));
  }, SETUP_TIMEOUT_MS);
  afterAll(async () => {
    await t?.close();
  });

  // Catches: a roadmap missing, out of position order, counted wrongly, or carrying progress
  // for a visitor.
  it("lists every roadmap by position with its lesson count and nothing completed", async () => {
    expect(want.roadmaps.length).toBeGreaterThan(0);
    const roadmaps = await getData<RoadmapSummaryDto[]>(app, "/api/roadmaps");
    expect(roadmaps).toEqual(
      want.roadmaps.map((r) => ({
        slug: r.slug,
        title: r.title,
        summary: r.summary,
        section: r.section,
        lessonCount: r.steps.reduce((n, s) => n + s.lessons.length, 0),
        completedCount: 0,
      })),
    );
  });

  // Catches: steps or lessons out of content order, or lesson refs pointing at the wrong course.
  it("returns each roadmap with the steps and lessons of its YAML", async () => {
    for (const r of want.roadmaps) {
      const roadmap = await getData<RoadmapDto>(app, `/api/roadmaps/${r.slug}`);
      expect(stepKeys(roadmap), r.slug).toEqual(
        r.steps.map((s) => ({
          title: s.title,
          lessons: s.lessons.map((l) => `${l.courseSlug}/${l.slug}`),
        })),
      );
      expect(roadmap.steps.map((s) => s.description)).toEqual(r.steps.map((s) => s.description));
      expect(roadmap.steps.flatMap((s) => s.lessons).some((l) => l.completed)).toBe(false);
    }
  });

  // Catches: a real lesson or prerequisite the topic map leaves out, or lessons out of
  // curriculum order (course, module, lesson).
  it("maps every real lesson in curriculum order and every real prerequisite", async () => {
    const map = await getData<TopicMapDto>(app, "/api/topic-map");
    expect(map.nodes.map((n) => n.id)).toEqual(want.lessons.map((l) => l.id));
    expect(map.nodes.map((n) => n.moduleTitle)).toEqual(want.lessons.map((l) => l.moduleTitle));
    expect(map.nodes.map((n) => n.courseTitle)).toEqual(want.lessons.map((l) => l.courseTitle));
    expect(map.nodes.some((n) => n.completed)).toBe(false);
    expect(sortedEdges(map)).toEqual(want.edges);
  });

  // Catches: a column added to a table reaching clients through a spread instead of a mapper.
  it("sends exactly the DTO fields and nothing else", async () => {
    const [summary] = await getData<RoadmapSummaryDto[]>(app, "/api/roadmaps");
    expect(Object.keys(summary!).sort()).toEqual(SUMMARY_KEYS);

    const roadmap = await getData<RoadmapDto>(app, `/api/roadmaps/${summary!.slug}`);
    expect(Object.keys(roadmap).sort()).toEqual(DETAIL_KEYS);
    for (const step of roadmap.steps) {
      expect(Object.keys(step).sort()).toEqual(STEP_KEYS);
      for (const l of step.lessons) expect(Object.keys(l).sort()).toEqual(STEP_LESSON_KEYS);
    }

    const map = await getData<TopicMapDto>(app, "/api/topic-map");
    expect(Object.keys(map).sort()).toEqual(TOPIC_MAP_KEYS);
    for (const node of map.nodes) expect(Object.keys(node).sort()).toEqual(NODE_KEYS);
    for (const edge of map.edges) expect(Object.keys(edge).sort()).toEqual(EDGE_KEYS);
  });

  // Catches: an unknown slug answered as 500 or an empty roadmap instead of 404.
  it("answers 404 NOT_FOUND for an unknown roadmap, uncacheable", async () => {
    const res = await app.request("/api/roadmaps/no-such-roadmap");
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      status: "error",
      code: "NOT_FOUND",
      message: "Roadmap not found",
    });
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(varyCookie(res)).toEqual(["Cookie"]);
  });

  // Catches: a signed-in user's progress stored by a shared cache, or served to them from a
  // visitor's cached copy; a middleware mounted twice appending Vary twice.
  it.each([
    ["the roadmap list", () => "/api/roadmaps"],
    ["a roadmap", () => `/api/roadmaps/${want.roadmaps[0]!.slug}`],
    ["the topic map", () => "/api/topic-map"],
  ])(
    "lets shared caches keep %s briefly for visitors and never for a signed-in user",
    async (_, path) => {
      const anonymous = await app.request(path());
      expect(anonymous.status).toBe(200);
      expect(anonymous.headers.get("cache-control")).toBe("public, max-age=60");
      expect(varyCookie(anonymous)).toEqual(["Cookie"]);

      const { cookie } = await signedInViewer(app);
      const signedIn = await app.request(path(), { headers: { cookie } });
      expect(signedIn.status).toBe(200);
      expect(signedIn.headers.get("cache-control")).toBe("private, no-store");
      expect(varyCookie(signedIn)).toEqual(["Cookie"]);
    },
  );

  // Catches: a forged session cookie answered with progress or made publicly cacheable with a
  // Set-Cookie on it.
  it("treats an invalid session cookie as a visitor", async () => {
    const { cookie } = await signedInViewer(app);
    const forged = cookie.replace(/=([^;]+)/, "=forged.token");
    const res = await app.request("/api/topic-map", { headers: { cookie: forged } });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("public, max-age=60");
    expect(res.headers.getSetCookie()).toEqual([]);
  });
});

describe("roadmaps and topic map over fixture content with cross-course prerequisites", () => {
  let t: TestDb;
  let app: App;
  let content: LoadedContent;

  beforeAll(async () => {
    content = await loadContentFromDisk(FIXTURE_DIR);
    ({ t, app } = await seededApp(content));
  }, SETUP_TIMEOUT_MS);
  afterAll(async () => {
    await t?.close();
  });

  // Catches: a prerequisite edge pointed the wrong way (lesson to prerequisite), or one that
  // crosses courses being dropped by a same-course join.
  it("draws each edge from the prerequisite to the lesson, across courses too", async () => {
    const map = await getData<TopicMapDto>(app, "/api/topic-map");
    expect(map.nodes.map((n) => n.id)).toEqual([FIRST, SECOND, THIRD, CROSS]);
    expect(map.nodes.map((n) => n.moduleTitle)).toEqual(["Basics", "Basics", "More", "Only"]);
    expect(sortedEdges(map)).toEqual([
      `${FIRST} -> ${SECOND}`,
      `${SECOND} -> ${THIRD}`,
      `${THIRD} -> ${CROSS}`,
    ]);
  });

  // Catches: completion computed for the wrong user, or not at all, in any of the endpoints.
  it("marks and counts the viewer's own completed lessons, and only theirs", async () => {
    const viewer = await signedInViewer(app);
    const other = await signedInViewer(app);
    await markDone(t.db, viewer.id, [FIRST, CROSS]);
    await markDone(t.db, other.id, [SECOND, THIRD]);

    const [summary] = await getData<RoadmapSummaryDto[]>(app, "/api/roadmaps", viewer.cookie);
    expect(summary).toMatchObject({ slug: "fixture-roadmap", lessonCount: 4, completedCount: 2 });

    const roadmap = await getData<RoadmapDto>(app, "/api/roadmaps/fixture-roadmap", viewer.cookie);
    expect(roadmap).toMatchObject({ lessonCount: 4, completedCount: 2 });
    expect(roadmap.steps.map((s) => s.lessons.map((l) => l.completed))).toEqual([
      [true, false],
      [false, true],
    ]);

    const map = await getData<TopicMapDto>(app, "/api/topic-map", viewer.cookie);
    expect(map.nodes.filter((n) => n.completed).map((n) => n.id)).toEqual([FIRST, CROSS]);

    // Visitors still see nothing completed.
    const anonymous = await getData<TopicMapDto>(app, "/api/topic-map");
    expect(anonymous.nodes.some((n) => n.completed)).toBe(false);
    const [visitorSummary] = await getData<RoadmapSummaryDto[]>(app, "/api/roadmaps");
    expect(visitorSummary!.completedCount).toBe(0);
  });

  // Catches: roadmaps listed by slug or title instead of position, or ties on position in an
  // order that depends on the database's locale ("C" puts "-" before letters; a natural
  // language collation ignores it and would put "tie-ab" first).
  it(
    "lists roadmaps by position, then by slug in code-point order",
    async () => {
      const second = { ...content.roadmaps[0]!, slug: "a-later-roadmap", position: 2 };
      const first = { ...content.roadmaps[0]!, slug: "z-first-roadmap", position: 0 };
      const tieLetters = { ...content.roadmaps[0]!, slug: "tie-ab", position: 3 };
      const tieHyphen = { ...content.roadmaps[0]!, slug: "tie-a-c", position: 3 };
      await syncContent(t.db, {
        ...content,
        roadmaps: [second, tieLetters, ...content.roadmaps, tieHyphen, first],
      });
      const roadmaps = await getData<RoadmapSummaryDto[]>(app, "/api/roadmaps");
      expect(roadmaps.map((r) => r.slug)).toEqual([
        "z-first-roadmap",
        "fixture-roadmap",
        "a-later-roadmap",
        "tie-a-c",
        "tie-ab",
      ]);
      await syncContent(t.db, content);
    },
    SETUP_TIMEOUT_MS,
  );
});

describe("roadmaps and topic map after content is archived", () => {
  let t: TestDb;
  let app: App;
  let content: LoadedContent;

  beforeAll(async () => {
    content = await loadContentFromDisk(FIXTURE_DIR);
    ({ t, app } = await seededApp(content));
  }, SETUP_TIMEOUT_MS);
  // Each test archives from the full fixture content, whatever ran before it.
  beforeEach(async () => {
    await syncContent(t.db, content);
  }, SETUP_TIMEOUT_MS);
  afterAll(async () => {
    await t?.close();
  });

  // Catches: lessons of a course a seed retired still mapped, counted or linked from a
  // roadmap, or an edge left pointing at a lesson that is no longer a node.
  it(
    "drops the lessons of a retired course and the edges into them",
    async () => {
      const viewer = await signedInViewer(app);
      await markDone(t.db, viewer.id, [CROSS]);
      await syncContent(t.db, {
        ...content,
        courses: content.courses.filter((c) => c.slug !== OTHER),
        roadmaps: content.roadmaps.map((r) => ({
          ...r,
          steps: r.steps.map((s) => ({
            ...s,
            lessons: s.lessons.filter((l) => l.courseSlug !== OTHER),
          })),
        })),
      });

      const map = await getData<TopicMapDto>(app, "/api/topic-map", viewer.cookie);
      expect(map.nodes.map((n) => n.id)).toEqual([FIRST, SECOND, THIRD]);
      expect(sortedEdges(map)).toEqual([`${FIRST} -> ${SECOND}`, `${SECOND} -> ${THIRD}`]);

      const roadmap = await getData<RoadmapDto>(
        app,
        "/api/roadmaps/fixture-roadmap",
        viewer.cookie,
      );
      expect(roadmap).toMatchObject({ lessonCount: 3, completedCount: 0 });
      expect(stepKeys(roadmap)).toEqual([
        { title: "Begin", lessons: [FIRST, SECOND] },
        { title: "Go further", lessons: [THIRD] },
      ]);
    },
    SETUP_TIMEOUT_MS,
  );

  /** Archives lessons in place, the state a seed leaves them in while a roadmap names them. */
  async function archive(keys: string[]) {
    const ids = await lessonIds(t.db, keys);
    await t.db.update(lesson).set({ isArchived: true }).where(inArray(lesson.id, ids));
  }

  // Catches: an archived lesson still counted or listed, or an edge kept on either side of
  // it (SECOND is both a prerequisite and a lesson with a prerequisite).
  it("drops an archived lesson and every edge that touches it", async () => {
    await archive([SECOND]);

    const map = await getData<TopicMapDto>(app, "/api/topic-map");
    expect(map.nodes.map((n) => n.id)).toEqual([FIRST, THIRD, CROSS]);
    expect(sortedEdges(map)).toEqual([`${THIRD} -> ${CROSS}`]);

    const roadmap = await getData<RoadmapDto>(app, "/api/roadmaps/fixture-roadmap");
    expect(roadmap.lessonCount).toBe(3);
    expect(stepKeys(roadmap)).toEqual([
      { title: "Begin", lessons: [FIRST] },
      { title: "Go further", lessons: [THIRD, CROSS] },
    ]);
    const [summary] = await getData<RoadmapSummaryDto[]>(app, "/api/roadmaps");
    expect(summary!.lessonCount).toBe(3);
  });

  // Catches: a step whose lessons are all archived dropped, which would renumber the
  // milestones after it.
  it("keeps a step its archived lessons leave empty", async () => {
    await archive([THIRD, CROSS]);
    const roadmap = await getData<RoadmapDto>(app, "/api/roadmaps/fixture-roadmap");
    expect(stepKeys(roadmap)).toEqual([
      { title: "Begin", lessons: [FIRST, SECOND] },
      { title: "Go further", lessons: [] },
    ]);
    expect(roadmap.lessonCount).toBe(2);
  });

  // Catches: an archived roadmap still listed or still reachable by its URL.
  it(
    "hides an archived roadmap from the list and answers 404 for it",
    async () => {
      await syncContent(t.db, { ...content, roadmaps: [] }, { allowEmptyRoadmaps: true });
      expect(await getData<RoadmapSummaryDto[]>(app, "/api/roadmaps")).toEqual([]);
      const res = await app.request("/api/roadmaps/fixture-roadmap");
      expect(res.status).toBe(404);
    },
    SETUP_TIMEOUT_MS,
  );
});

// Catches: an unhandled error (here the database failing) answered with a publicly cacheable
// 500, so a shared cache would keep serving the outage after the database is back.
it("never lets anyone cache a 500 from the error handler", async () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  const failingDb = {
    select: () => {
      throw new Error("database is down");
    },
  } as unknown as Db;
  const app = createApp(
    { webOrigin: "http://localhost:3000", exposeErrorDetails: false },
    { db: failingDb },
  );
  const paths = ["/api/roadmaps", "/api/roadmaps/any-roadmap", "/api/topic-map"];
  for (const path of paths) {
    const res = await app.request(path);
    expect(res.status, path).toBe(500);
    expect(res.headers.get("cache-control"), path).toBe("private, no-store");
    expect(varyCookie(res), path).toEqual(["Cookie"]);
  }
  expect(logged).toHaveBeenCalledTimes(paths.length);
  logged.mockRestore();
});
