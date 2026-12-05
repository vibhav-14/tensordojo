import { eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../testing.js";
import {
  course,
  courseModule,
  lab,
  lesson,
  lessonLab,
  lessonNotation,
  lessonPrerequisite,
  lessonProblem,
  lessonProgress,
  notation,
  problem,
  roadmap,
  roadmapStep,
  roadmapStepLesson,
  user,
} from "./index.js";

let t: TestDb;
beforeEach(async () => {
  t = await createTestDb();
});
afterEach(async () => {
  await t.close();
});

async function insertCourse(slug = "c") {
  const [row] = await t.db
    .insert(course)
    .values({ slug, title: "C", summary: "s", section: "learn", position: 0, contentHash: "h" })
    .returning();
  return row!;
}

async function insertModule(courseId: string, slug = "m", position = 0) {
  const [row] = await t.db
    .insert(courseModule)
    .values({ courseId, slug, title: "M", summary: "s", position })
    .returning();
  return row!;
}

async function insertLesson(
  m: { id: string; courseId: string },
  slug = "l",
  extra: Partial<typeof lesson.$inferInsert> = {},
) {
  const [row] = await t.db
    .insert(lesson)
    .values({
      courseId: m.courseId,
      moduleId: m.id,
      slug,
      title: "L",
      summary: "s",
      bodyMd: "b",
      estimatedMinutes: 5,
      position: 0,
      contentHash: "h",
      ...extra,
    })
    .returning();
  return row!;
}

async function insertProblem() {
  const [row] = await t.db
    .insert(problem)
    .values({
      slug: "p",
      title: "P",
      difficulty: "easy",
      statementMd: "s",
      starterCode: "c",
      referenceSolution: "r",
      functionMetadata: { name: "f", parameters: [], returns: { type: "float", description: "d" } },
      rtol: 1e-6,
      atol: 1e-8,
      isPremium: false,
      relatedSlugs: [],
      contentHash: "h",
    })
    .returning();
  return row!;
}

async function insertUser(id = "u1") {
  await t.db.insert(user).values({ id, name: "U", email: `${id}@example.com` });
}

/** A course with one module, one lesson and every kind of link and user row attached. */
async function insertLinkedLesson() {
  const c = await insertCourse();
  const m = await insertModule(c.id);
  const first = await insertLesson(m, "first");
  const l = await insertLesson(m, "second", { position: 1 });
  const p = await insertProblem();
  await t.db
    .insert(lab)
    .values({ key: "k", title: "K", summary: "s", category: "c", position: 0, contentHash: "h" });
  const [n] = await t.db
    .insert(notation)
    .values({
      slug: "n",
      symbolLatex: "x",
      reading: "x",
      meaningMd: "m",
      category: "sets",
      position: 0,
      contentHash: "h",
    })
    .returning();
  await t.db.insert(lessonProblem).values({ lessonId: l.id, problemId: p.id, position: 0 });
  await t.db.insert(lessonLab).values({ lessonId: l.id, labKey: "k", position: 0 });
  await t.db.insert(lessonNotation).values({ lessonId: l.id, notationId: n!.id, position: 0 });
  await t.db
    .insert(lessonPrerequisite)
    .values({ lessonId: l.id, prerequisiteId: first.id, position: 0 });
  return { c, m, first, l, p, n: n! };
}

describe("study constraints", () => {
  // Catches: two lessons in one course sharing a slug, which would make /courses/:c/lessons/:l
  // ambiguous even when they sit in different modules.
  it("rejects a lesson slug used twice in one course, across modules", async () => {
    const c = await insertCourse();
    const a = await insertModule(c.id, "a", 0);
    const b = await insertModule(c.id, "b", 1);
    await insertLesson(a, "same");
    await expect(insertLesson(b, "same")).rejects.toThrow();
  });

  // Catches: a lesson whose course_id disagrees with its module's course, which would let it
  // be listed (and slug-checked) under the wrong course.
  it("rejects a lesson whose course_id is not its module's course", async () => {
    const c = await insertCourse("c");
    const other = await insertCourse("other");
    const m = await insertModule(c.id);
    await expect(insertLesson({ id: m.id, courseId: other.id })).rejects.toThrow();
  });

  // Catches: two live lessons or modules at one position (ambiguous order), while archived
  // rows keep their old position without blocking the live row that replaced them.
  it("keeps positions unique among live modules and lessons only", async () => {
    const c = await insertCourse();
    const m = await insertModule(c.id, "m", 0);
    await expect(insertModule(c.id, "m2", 0)).rejects.toThrow();
    await insertLesson(m, "a");
    await expect(insertLesson(m, "b")).rejects.toThrow();

    await t.db.update(lesson).set({ isArchived: true }).where(eq(lesson.slug, "a"));
    await t.db.update(courseModule).set({ isArchived: true }).where(eq(courseModule.slug, "m"));
    await expect(insertLesson(m, "b")).resolves.toBeDefined();
    await expect(insertModule(c.id, "m2", 0)).resolves.toBeDefined();
  });

  // Catches: a lesson listed as its own prerequisite, a one-node cycle in the topic map.
  it("rejects a lesson that is its own prerequisite", async () => {
    const c = await insertCourse();
    const l = await insertLesson(await insertModule(c.id));
    await expect(
      t.db.insert(lessonPrerequisite).values({ lessonId: l.id, prerequisiteId: l.id, position: 0 }),
    ).rejects.toThrow();
  });

  // Catches: a double click on "mark done" storing two progress rows for one lesson.
  it("rejects a second progress row for the same user and lesson", async () => {
    await insertUser();
    const c = await insertCourse();
    const l = await insertLesson(await insertModule(c.id));
    await t.db.insert(lessonProgress).values({ userId: "u1", lessonId: l.id });
    await expect(
      t.db.insert(lessonProgress).values({ userId: "u1", lessonId: l.id }),
    ).rejects.toThrow();
  });

  // Catches: a step at the same position twice, making roadmap order ambiguous.
  it("rejects two steps at the same position in one roadmap", async () => {
    const [r] = await t.db
      .insert(roadmap)
      .values({
        slug: "r",
        title: "R",
        summary: "s",
        section: "both",
        position: 0,
        contentHash: "h",
      })
      .returning();
    await t.db
      .insert(roadmapStep)
      .values({ roadmapId: r!.id, position: 0, title: "a", description: "d" });
    await expect(
      t.db
        .insert(roadmapStep)
        .values({ roadmapId: r!.id, position: 0, title: "b", description: "d" }),
    ).rejects.toThrow();
  });
});

describe("study cascades", () => {
  // Catches: a deleted account leaving its lesson progress behind, or taking lessons with it.
  it("deleting a user cascades to their progress only", async () => {
    await insertUser("u1");
    await insertUser("u2");
    const { l } = await insertLinkedLesson();
    await t.db.insert(lessonProgress).values([
      { userId: "u1", lessonId: l.id },
      { userId: "u2", lessonId: l.id },
    ]);
    await t.db.delete(user).where(eq(user.id, "u1"));
    expect(await t.db.select({ userId: lessonProgress.userId }).from(lessonProgress)).toEqual([
      { userId: "u2" },
    ]);
    expect(await t.db.$count(lesson)).toBe(2);
  });

  // Catches: hard-deleting a lesson, problem, lab or notation entry that users or content
  // still point at; content rows are archived instead.
  it.each<[string, (ids: Awaited<ReturnType<typeof insertLinkedLesson>>) => Promise<unknown>]>([
    [
      "a lesson with progress",
      async ({ l }) => {
        await insertUser();
        await t.db.insert(lessonProgress).values({ userId: "u1", lessonId: l.id });
        return t.db.delete(lesson).where(eq(lesson.id, l.id));
      },
    ],
    [
      "a lesson on a roadmap",
      async ({ l }) => {
        const [r] = await t.db
          .insert(roadmap)
          .values({
            slug: "r",
            title: "R",
            summary: "s",
            section: "learn",
            position: 0,
            contentHash: "h",
          })
          .returning();
        const [s] = await t.db
          .insert(roadmapStep)
          .values({ roadmapId: r!.id, position: 0, title: "a", description: "d" })
          .returning();
        await t.db.insert(roadmapStepLesson).values({ stepId: s!.id, lessonId: l.id, position: 0 });
        return t.db.delete(lesson).where(eq(lesson.id, l.id));
      },
    ],
    ["a problem linked from a lesson", ({ p }) => t.db.delete(problem).where(eq(problem.id, p.id))],
    ["a lab embedded in a lesson", () => t.db.delete(lab).where(eq(lab.key, "k"))],
    ["notation used by a lesson", ({ n }) => t.db.delete(notation).where(eq(notation.id, n.id))],
  ])("refuses to delete %s", async (_label, remove) => {
    const ids = await insertLinkedLesson();
    await expect(remove(ids)).rejects.toThrow();
  });

  // Catches: deleting a course (only ever done by hand) leaving modules, lessons or link rows
  // without a parent.
  it("deleting a course without progress cascades to modules, lessons and their links", async () => {
    const { c } = await insertLinkedLesson();
    await t.db.delete(course).where(eq(course.id, c.id));
    for (const table of [
      courseModule,
      lesson,
      lessonProblem,
      lessonLab,
      lessonNotation,
      lessonPrerequisite,
    ]) {
      expect(await t.db.$count(table)).toBe(0);
    }
    expect(await t.db.$count(problem)).toBe(1);
  });

  // Catches: replacing a roadmap's steps leaving orphan step-lesson rows.
  it("deleting a roadmap cascades to its steps and their lessons", async () => {
    const { l } = await insertLinkedLesson();
    const [r] = await t.db
      .insert(roadmap)
      .values({
        slug: "r",
        title: "R",
        summary: "s",
        section: "learn",
        position: 0,
        contentHash: "h",
      })
      .returning();
    const [s] = await t.db
      .insert(roadmapStep)
      .values({ roadmapId: r!.id, position: 0, title: "a", description: "d" })
      .returning();
    await t.db.insert(roadmapStepLesson).values({ stepId: s!.id, lessonId: l.id, position: 0 });
    await t.db.delete(roadmap).where(eq(roadmap.id, r!.id));
    expect(await t.db.$count(roadmapStep)).toBe(0);
    expect(await t.db.$count(roadmapStepLesson)).toBe(0);
  });
});

describe("study indexes", () => {
  // Catches: the pages' hot queries (a module's live lessons in order, a user's recent
  // progress, the lessons that need a given lesson, notation by category) scanning tables.
  it.each([
    [
      "a module's live lessons in order",
      sql`select id from lesson where module_id = '00000000-0000-0000-0000-000000000000' and is_archived = false order by position`,
      /lesson_module_live_position_unique/,
    ],
    [
      "a user's progress, newest first",
      sql`select lesson_id from lesson_progress where user_id = 'u1' order by completed_at desc`,
      /lesson_progress_user_completed_idx/,
    ],
    [
      "the lessons that need a lesson",
      sql`select lesson_id from lesson_prerequisite where prerequisite_id = '00000000-0000-0000-0000-000000000000'`,
      /lesson_prerequisite_prerequisite_id_idx/,
    ],
    [
      "the prerequisites of a lesson",
      sql`select prerequisite_id from lesson_prerequisite where lesson_id = '00000000-0000-0000-0000-000000000000'`,
      /lesson_prerequisite_lesson_id_prerequisite_id_pk/,
    ],
    [
      "notation in one category in order",
      sql`select slug from notation where category = 'sets' order by position`,
      /notation_category_position_idx/,
    ],
  ])("serves %s from an index", async (_label, query, index) => {
    await t.db.execute(sql`set enable_seqscan = off`);
    const res = (await t.db.execute(sql`explain ${query}`)) as unknown as {
      rows: { "QUERY PLAN": string }[];
    };
    expect(res.rows.map((r) => r["QUERY PLAN"]).join("\n")).toMatch(index);
  });
});
