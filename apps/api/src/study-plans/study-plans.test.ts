import type { ProblemSummaryDto, StudyPlanDto, StudyPlanSummaryDto } from "@tensordojo/shared";
import { and, eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import { authClient, createAuthApp } from "../auth/testing.js";
import { loadContentFromDisk, type LoadedContent } from "../content/loader.js";
import { syncContent, syncProblems } from "../content/sync.js";
import {
  problem,
  solved,
  studyPlan,
  studyPlanItem,
  studyPlanSection,
  type Db,
} from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";

// These tests take about a second alone but can exceed vitest's 5 s default when several
// suites run at once on a loaded machine, so each test gets more room.
vi.setConfig({ testTimeout: 30_000 });

// Seeding PGlite from the real content tree can be slow while the whole suite runs in parallel.
const SETUP_TIMEOUT_MS = 60_000;

const NUMPY = "numpy-foundations";
const NEURAL = "neural-network-building-blocks";

/** content/study-plans/*.yaml as the API must present it: sections and problems in order. */
const PLAN_SECTIONS: Record<string, { title: string; problems: string[] }[]> = {
  [NUMPY]: [
    { title: "Working with arrays", problems: ["matrix-transpose", "min-max-normalize"] },
    { title: "Measuring error", problems: ["mean-squared-error", "binary-cross-entropy"] },
    {
      title: "Scoring and comparing",
      problems: ["accuracy-score", "cosine-similarity-matrix"],
    },
  ],
  [NEURAL]: [
    { title: "Activations", problems: ["sigmoid", "leaky-relu"] },
    {
      title: "From scores to probabilities",
      problems: ["stable-softmax", "binary-cross-entropy"],
    },
    { title: "Learning from the gradient", problems: ["linear-regression-gd-step"] },
  ],
};

const SUMMARY_KEYS = [
  "description",
  "isPremium",
  "problemCount",
  "slug",
  "solvedCount",
  "title",
].sort();
const DETAIL_KEYS = [...SUMMARY_KEYS, "sections"].sort();
const SECTION_KEYS = ["description", "problems", "title"];
const PROBLEM_KEYS = ["difficulty", "isPremium", "slug", "solved", "tags", "title"];

type App = ReturnType<typeof createAuthApp>;

/** Every "Cookie" in Vary: a shared cache must key study plan answers on the session cookie. */
const varyCookie = (res: Response) => res.headers.get("vary")?.match(/\bCookie\b/gi);

async function getData<T>(app: App, path: string, cookie?: string): Promise<T> {
  const res = await app.request(path, { headers: cookie ? { cookie } : {} });
  expect(res.status, `${path} status`).toBe(200);
  const body = (await res.json()) as { status: string; data: T };
  expect(body.status).toBe("success");
  return body.data;
}

const counts = (plans: StudyPlanSummaryDto[]) =>
  plans.map((p) => ({ slug: p.slug, problemCount: p.problemCount, solvedCount: p.solvedCount }));

/** Counts for the two plans these tests are written about, ignoring any plans content adds. */
const knownCounts = (plans: StudyPlanSummaryDto[]) =>
  counts(plans).filter((p) => p.slug === NUMPY || p.slug === NEURAL);

const sectionSlugs = (plan: StudyPlanDto) =>
  plan.sections.map((s) => ({ title: s.title, problems: s.problems.map((p) => p.slug) }));

/** A database seeded with the real content and an app wired like index.ts (real auth). */
async function seededApp(): Promise<{ t: TestDb; app: App; content: LoadedContent }> {
  const content = await loadContentFromDisk();
  const t = await createTestDb();
  await syncContent(t.db, content);
  return { t, app: createAuthApp(t.db), content };
}

/** Signs a new user up; returns their cookie and id. */
async function signedInViewer(app: App): Promise<{ cookie: string; id: string }> {
  const client = authClient(app);
  const { res, cookie } = await client.signUp();
  expect(res.status).toBe(200);
  const me = (await (await client.get("/api/me", cookie)).json()) as { data: { id: string } };
  return { cookie, id: me.data.id };
}

describe("study plans read API", () => {
  let t: TestDb;
  let app: App;

  beforeAll(async () => {
    ({ t, app } = await seededApp());
  }, SETUP_TIMEOUT_MS);
  afterAll(async () => {
    await t?.close();
  });

  async function recordSolve(userId: string, slug: string) {
    const [row] = await t.db.select({ id: problem.id }).from(problem).where(eq(problem.slug, slug));
    await t.db.insert(solved).values({ userId, problemId: row!.id });
  }

  // Catches: plans listed by title or slug instead of position (alphabetical order would put
  // "neural-..." first), or counts that miss a section or count items twice across joins.
  it("lists the plans by position with their problem counts and nothing solved", async () => {
    const plans = await getData<StudyPlanSummaryDto[]>(app, "/api/study-plans");
    // The two seed plans come first, in position order; later content may add more after them.
    expect(counts(plans).slice(0, 2)).toEqual([
      { slug: NUMPY, problemCount: 6, solvedCount: 0 },
      { slug: NEURAL, problemCount: 5, solvedCount: 0 },
    ]);
    expect(plans[0]).toMatchObject({
      title: "NumPy Foundations",
      isPremium: false,
      description: expect.stringMatching(/^Get comfortable turning formulas into vectorised NumPy/),
    });
    expect(plans[0]!.description).toContain("\n\nNo prior machine learning is needed");
  });

  // Catches: a column added to the plan or problem tables reaching clients through a
  // spread instead of the explicit mapper.
  it("sends exactly the DTO fields and nothing else", async () => {
    const [summary] = await getData<StudyPlanSummaryDto[]>(app, "/api/study-plans");
    expect(Object.keys(summary!).sort()).toEqual(SUMMARY_KEYS);

    const plan = await getData<StudyPlanDto>(app, `/api/study-plans/${NEURAL}`);
    expect(Object.keys(plan).sort()).toEqual(DETAIL_KEYS);
    for (const section of plan.sections) {
      expect(Object.keys(section).sort()).toEqual(SECTION_KEYS);
      for (const p of section.problems) expect(Object.keys(p).sort()).toEqual(PROBLEM_KEYS);
    }
  });

  // Catches: sections or problems out of content order, or a plan's problems leaking into
  // another plan's sections.
  it.each([NUMPY, NEURAL])(
    "returns %s with the sections and problems of its YAML",
    async (slug) => {
      const plan = await getData<StudyPlanDto>(app, `/api/study-plans/${slug}`);
      expect(plan.slug).toBe(slug);
      expect(sectionSlugs(plan)).toEqual(PLAN_SECTIONS[slug]);
    },
  );

  // Catches: wrong problem fields, tags unsorted or missing, a section without a description
  // sent as "" instead of null.
  it("maps each problem to a ProblemSummaryDto and keeps missing descriptions null", async () => {
    const plan = await getData<StudyPlanDto>(app, `/api/study-plans/${NEURAL}`);
    expect(plan.sections[0]!.description).toBe(
      "The element-wise non-linearities that let stacked layers model more than a straight line.",
    );
    expect(plan.sections[2]!.description).toBeNull();
    expect(plan.sections[1]!.problems[0]).toEqual<ProblemSummaryDto>({
      slug: "stable-softmax",
      title: "Numerically Stable Softmax",
      difficulty: "medium",
      tags: ["activation-functions", "neural-networks", "probability"],
      isPremium: false,
      solved: false,
    });
    expect(plan).toMatchObject({ problemCount: 5, solvedCount: 0, isPremium: false });
  });

  // Catches: solved data computed for the wrong user, or not at all, in either endpoint.
  it("counts and marks the viewer's own solves, and only theirs", async () => {
    const viewer = await signedInViewer(app);
    const other = await signedInViewer(app);
    // binary-cross-entropy is in both plans; accuracy-score belongs to someone else.
    await recordSolve(viewer.id, "binary-cross-entropy");
    await recordSolve(viewer.id, "sigmoid");
    await recordSolve(other.id, "accuracy-score");

    const plans = await getData<StudyPlanSummaryDto[]>(app, "/api/study-plans", viewer.cookie);
    expect(knownCounts(plans)).toEqual([
      { slug: NUMPY, problemCount: 6, solvedCount: 1 },
      { slug: NEURAL, problemCount: 5, solvedCount: 2 },
    ]);
    const plan = await getData<StudyPlanDto>(app, `/api/study-plans/${NEURAL}`, viewer.cookie);
    expect(plan.solvedCount).toBe(2);
    const solvedSlugs = plan.sections.flatMap((s) => s.problems.filter((p) => p.solved));
    expect(solvedSlugs.map((p) => p.slug)).toEqual(["sigmoid", "binary-cross-entropy"]);

    // Anonymous callers still see nothing solved.
    const anonymous = await getData<StudyPlanSummaryDto[]>(app, "/api/study-plans");
    expect(anonymous.every((p) => p.solvedCount === 0)).toBe(true);
  });

  // Catches: an unknown slug answered as 500 or an empty plan instead of 404.
  it("answers 404 NOT_FOUND for an unknown plan", async () => {
    const res = await app.request("/api/study-plans/no-such-plan");
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      status: "error",
      code: "NOT_FOUND",
      message: "Study plan not found",
    });
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(varyCookie(res)).toEqual(["Cookie"]);
  });

  // Catches: a signed-in caller's 404 made cacheable, or missing Vary.
  it("never lets anyone cache a signed-in caller's 404", async () => {
    const { cookie } = await signedInViewer(app);
    const res = await app.request("/api/study-plans/no-such-plan", { headers: { cookie } });
    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(varyCookie(res)).toEqual(["Cookie"]);
  });

  // Catches: a forged or expired session cookie answered with solved data or a Set-Cookie
  // in a publicly cacheable response. It is a visitor, keyed on that cookie by Vary.
  it("treats an invalid session cookie as a visitor", async () => {
    const { cookie } = await signedInViewer(app);
    const forged = cookie.replace(/=([^;]+)/, "=forged.token");
    const res = await app.request("/api/study-plans", { headers: { cookie: forged } });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { data: StudyPlanSummaryDto[] };
    expect(body.data.every((p) => p.solvedCount === 0)).toBe(true);
    expect(res.headers.get("cache-control")).toBe("public, max-age=60");
    expect(varyCookie(res)).toEqual(["Cookie"]);
    expect(res.headers.getSetCookie()).toEqual([]);
  });

  // Catches: a signed-in user's solved counts stored by a shared cache, or served to them
  // from a visitor's cached copy.
  it.each(["/api/study-plans", `/api/study-plans/${NUMPY}`])(
    "lets shared caches keep %s briefly for visitors and never for a signed-in user",
    async (path) => {
      const anonymous = await app.request(path);
      expect(anonymous.headers.get("cache-control")).toBe("public, max-age=60");
      // Exactly once: a middleware that runs twice on a path appends the header twice.
      expect(varyCookie(anonymous)).toEqual(["Cookie"]);

      const { cookie } = await signedInViewer(app);
      const signedIn = await app.request(path, { headers: { cookie } });
      expect(signedIn.status).toBe(200);
      expect(signedIn.headers.get("cache-control")).toBe("private, no-store");
    },
  );
});

describe("study plans after content changes", () => {
  let t: TestDb;
  let app: App;
  let content: LoadedContent;

  beforeAll(async () => {
    ({ t, app, content } = await seededApp());
  }, SETUP_TIMEOUT_MS);
  afterAll(async () => {
    await t?.close();
  });

  // Catches: archived problems still listed or counted, or a section left with no problems
  // sent as an empty group.
  it(
    "drops an archived problem from its plans and omits a section it leaves empty",
    async () => {
      const viewer = await signedInViewer(app);
      const [gd] = await t.db
        .select({ id: problem.id })
        .from(problem)
        .where(eq(problem.slug, "linear-regression-gd-step"));
      await t.db.insert(solved).values({ userId: viewer.id, problemId: gd!.id });
      // The only problem of NEURAL's last section; archived the way a seed without it would.
      await syncProblems(
        t.db,
        content.problems.filter((p) => p.slug !== "linear-regression-gd-step"),
      );

      const plans = await getData<StudyPlanSummaryDto[]>(app, "/api/study-plans", viewer.cookie);
      expect(knownCounts(plans)).toEqual([
        { slug: NUMPY, problemCount: 6, solvedCount: 0 },
        { slug: NEURAL, problemCount: 4, solvedCount: 0 },
      ]);
      const plan = await getData<StudyPlanDto>(app, `/api/study-plans/${NEURAL}`, viewer.cookie);
      expect(sectionSlugs(plan)).toEqual(PLAN_SECTIONS[NEURAL]!.slice(0, 2));
      expect(plan).toMatchObject({ problemCount: 4, solvedCount: 0 });
    },
    SETUP_TIMEOUT_MS,
  );

  // Catches: an archived plan still listed or still reachable by its URL.
  it(
    "hides an archived plan from the list and answers 404 for it",
    async () => {
      await syncContent(t.db, {
        ...content,
        studyPlans: content.studyPlans.filter((p) => p.slug !== NUMPY),
      });

      const plans = await getData<StudyPlanSummaryDto[]>(app, "/api/study-plans");
      const listed = plans.map((p) => p.slug);
      expect(listed).toContain(NEURAL);
      expect(listed).not.toContain(NUMPY);
      const res = await app.request(`/api/study-plans/${NUMPY}`);
      expect(res.status).toBe(404);
    },
    SETUP_TIMEOUT_MS,
  );

  // Catches: problems in a section shown in whatever order Postgres returns them when two
  // items share a position (the schema does not forbid it), so the page reorders on reload.
  it("orders problems that share a position by slug", async () => {
    const [activations] = await t.db
      .select({ id: studyPlanSection.id })
      .from(studyPlanSection)
      .innerJoin(studyPlan, eq(studyPlan.id, studyPlanSection.planId))
      .where(and(eq(studyPlan.slug, NEURAL), eq(studyPlanSection.title, "Activations")));
    // Content order is sigmoid, leaky-relu; with equal positions slug order must win.
    await t.db
      .update(studyPlanItem)
      .set({ position: 0 })
      .where(inArray(studyPlanItem.sectionId, [activations!.id]));

    const plan = await getData<StudyPlanDto>(app, `/api/study-plans/${NEURAL}`);
    expect(plan.sections[0]!.problems.map((p) => p.slug)).toEqual(["leaky-relu", "sigmoid"]);
  });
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
  for (const path of ["/api/study-plans", `/api/study-plans/${NUMPY}`]) {
    const res = await app.request(path);
    expect(res.status, path).toBe(500);
    expect(await res.json()).toEqual({
      status: "error",
      code: "INTERNAL",
      message: "Internal server error",
    });
    expect(res.headers.get("cache-control"), path).toBe("private, no-store");
    expect(varyCookie(res), path).toEqual(["Cookie"]);
  }
  expect(logged).toHaveBeenCalledTimes(2);
  logged.mockRestore();
});
