// Writes the study section inside syncContent's transaction, after problems and study plans.
// Rows are matched by slug (labs by key, lessons by course and slug) and never deleted: one
// that leaves the content tree is archived, so progress, roadmap steps and links survive.
// A row whose content hash is unchanged (and that is not archived) is not touched.
import { and, eq, inArray, notInArray, sql } from "drizzle-orm";
import type { Db } from "../db/index.js";
import {
  course,
  courseModule,
  lab,
  lesson,
  lessonLab,
  lessonNotation,
  lessonPrerequisite,
  lessonProblem,
  notation,
  problem,
  roadmap,
  roadmapStep,
  roadmapStepLesson,
} from "../db/schema/index.js";
import type {
  LessonRef,
  LoadedCourse,
  LoadedLab,
  LoadedLesson,
  LoadedNotation,
  LoadedRoadmap,
} from "./study-loader.js";

export interface RowCounts {
  created: number;
  updated: number;
  unchanged: number;
  archived: number;
}

export interface CourseSyncSummary {
  courses: RowCounts;
  lessons: RowCounts;
}

const zero = (): RowCounts => ({ created: 0, updated: 0, unchanged: 0, archived: 0 });
const refKey = (r: LessonRef) => `${r.courseSlug}/${r.slug}`;

/** True when a row can be left alone: it exists, is live and has the same content hash. */
function isUnchanged(
  row: { contentHash: string; isArchived: boolean } | undefined,
  contentHash: string,
): boolean {
  return row !== undefined && row.contentHash === contentHash && !row.isArchived;
}

/** Ids by slug for `slugs` in `table`; throws naming any slug with no row. */
async function idsBySlug(
  tx: Db,
  table: typeof problem | typeof notation,
  slugs: string[],
  what: string,
): Promise<Map<string, string>> {
  const wanted = [...new Set(slugs)];
  if (wanted.length === 0) return new Map();
  const rows = await tx
    .select({ id: table.id, slug: table.slug })
    .from(table)
    .where(inArray(table.slug, wanted));
  const ids = new Map(rows.map((r) => [r.slug, r.id]));
  const missing = wanted.filter((s) => !ids.has(s));
  if (missing.length > 0)
    throw new Error(`lessons reference ${what} that do not exist: ${missing}`);
  return ids;
}

export async function writeLabs(tx: Db, labs: LoadedLab[]): Promise<RowCounts> {
  const summary = zero();
  const existing = new Map(
    (
      await tx
        .select({ key: lab.key, contentHash: lab.contentHash, isArchived: lab.isArchived })
        .from(lab)
    ).map((r) => [r.key, r]),
  );
  for (const l of labs) {
    const row = existing.get(l.key);
    if (isUnchanged(row, l.contentHash)) {
      summary.unchanged++;
      continue;
    }
    const values = { ...l, isArchived: false };
    if (row) {
      await tx.update(lab).set(values).where(eq(lab.key, l.key));
      summary.updated++;
    } else {
      await tx.insert(lab).values(values);
      summary.created++;
    }
  }
  const archived = await tx
    .update(lab)
    .set({ isArchived: true })
    .where(
      and(
        eq(lab.isArchived, false),
        notInArray(
          lab.key,
          labs.map((l) => l.key),
        ),
      ),
    )
    .returning({ key: lab.key });
  summary.archived = archived.length;
  return summary;
}

export async function writeNotation(tx: Db, entries: LoadedNotation[]): Promise<RowCounts> {
  const summary = zero();
  const existing = new Map(
    (
      await tx
        .select({
          id: notation.id,
          slug: notation.slug,
          contentHash: notation.contentHash,
          isArchived: notation.isArchived,
        })
        .from(notation)
    ).map((r) => [r.slug, r]),
  );
  for (const n of entries) {
    const row = existing.get(n.slug);
    if (isUnchanged(row, n.contentHash)) {
      summary.unchanged++;
      continue;
    }
    const values = { ...n, isArchived: false };
    if (row) {
      await tx.update(notation).set(values).where(eq(notation.id, row.id));
      summary.updated++;
    } else {
      await tx.insert(notation).values(values);
      summary.created++;
    }
  }
  const archived = await tx
    .update(notation)
    .set({ isArchived: true })
    .where(
      and(
        eq(notation.isArchived, false),
        notInArray(
          notation.slug,
          entries.map((n) => n.slug),
        ),
      ),
    )
    .returning({ id: notation.id });
  summary.archived = archived.length;
  return summary;
}

/**
 * Upserts a changed course's row and its modules. Modules hold no hash of their own: the
 * course hash covers every module.yaml, so a changed course archives all its modules and
 * restores the listed ones at their new positions (archived rows do not hold a position).
 */
async function writeCourseRow(
  tx: Db,
  c: LoadedCourse,
  existingId: string | undefined,
): Promise<string> {
  const values = {
    slug: c.slug,
    title: c.title,
    summary: c.summary,
    section: c.section,
    position: c.position,
    contentHash: c.contentHash,
    isArchived: false,
  };
  let courseId: string;
  if (existingId) {
    await tx
      .update(course)
      .set({ ...values, updatedAt: sql`now()` })
      .where(eq(course.id, existingId));
    courseId = existingId;
  } else {
    const [inserted] = await tx.insert(course).values(values).returning({ id: course.id });
    courseId = inserted!.id;
  }
  await tx
    .update(courseModule)
    .set({ isArchived: true })
    .where(eq(courseModule.courseId, courseId));
  for (const m of c.modules) {
    const moduleValues = {
      title: m.title,
      summary: m.summary,
      position: m.position,
      isArchived: false,
    };
    await tx
      .insert(courseModule)
      .values({ courseId, slug: m.slug, ...moduleValues })
      .onConflictDoUpdate({
        target: [courseModule.courseId, courseModule.slug],
        set: moduleValues,
      });
  }
  return courseId;
}

interface ContentLesson {
  key: string;
  courseSlug: string;
  moduleSlug: string;
  lesson: LoadedLesson;
}

/** Replaces the problem, prerequisite, lab and notation links of the given lessons. */
async function replaceLessonLinks(
  tx: Db,
  changed: { id: string; lesson: LoadedLesson }[],
  lessonIds: ReadonlyMap<string, string>,
): Promise<void> {
  if (changed.length === 0) return;
  const ids = changed.map((c) => c.id);
  await tx.delete(lessonProblem).where(inArray(lessonProblem.lessonId, ids));
  await tx.delete(lessonPrerequisite).where(inArray(lessonPrerequisite.lessonId, ids));
  await tx.delete(lessonLab).where(inArray(lessonLab.lessonId, ids));
  await tx.delete(lessonNotation).where(inArray(lessonNotation.lessonId, ids));

  const lessons = changed.map((c) => c.lesson);
  const problemIds = await idsBySlug(
    tx,
    problem,
    lessons.flatMap((l) => l.problemSlugs),
    "problems",
  );
  const notationIds = await idsBySlug(
    tx,
    notation,
    lessons.flatMap((l) => l.notationSlugs),
    "notation",
  );
  for (const { id: lessonId, lesson: l } of changed) {
    const rows = <T, V extends object>(items: T[], value: (item: T) => V) =>
      items.map((item, position) => ({ lessonId, position, ...value(item) }));
    if (l.problemSlugs.length > 0) {
      await tx
        .insert(lessonProblem)
        .values(rows(l.problemSlugs, (s) => ({ problemId: problemIds.get(s)! })));
    }
    if (l.prerequisites.length > 0) {
      await tx.insert(lessonPrerequisite).values(
        rows(l.prerequisites, (r) => {
          const prerequisiteId = lessonIds.get(refKey(r));
          if (!prerequisiteId) throw new Error(`lesson prerequisite ${refKey(r)} does not exist`);
          return { prerequisiteId };
        }),
      );
    }
    if (l.labKeys.length > 0) {
      await tx.insert(lessonLab).values(rows(l.labKeys, (labKey) => ({ labKey })));
    }
    if (l.notationSlugs.length > 0) {
      await tx
        .insert(lessonNotation)
        .values(rows(l.notationSlugs, (s) => ({ notationId: notationIds.get(s)! })));
    }
  }
}

async function writeLessons(tx: Db, courses: LoadedCourse[]): Promise<RowCounts> {
  const summary = zero();
  const modules = new Map(
    (
      await tx
        .select({
          id: courseModule.id,
          courseId: course.id,
          key: sql<string>`${course.slug} || '/' || ${courseModule.slug}`,
        })
        .from(courseModule)
        .innerJoin(course, eq(course.id, courseModule.courseId))
        .where(eq(courseModule.isArchived, false))
    ).map((r) => [r.key, r]),
  );
  const existing = new Map(
    (
      await tx
        .select({
          id: lesson.id,
          key: sql<string>`${course.slug} || '/' || ${lesson.slug}`,
          contentHash: lesson.contentHash,
          isArchived: lesson.isArchived,
        })
        .from(lesson)
        .innerJoin(course, eq(course.id, lesson.courseId))
    ).map((r) => [r.key, r]),
  );
  const content: ContentLesson[] = courses.flatMap((c) =>
    c.modules.flatMap((m) =>
      m.lessons.map((l) => ({
        key: `${c.slug}/${l.slug}`,
        courseSlug: c.slug,
        moduleSlug: m.slug,
        lesson: l,
      })),
    ),
  );
  const contentKeys = new Set(content.map((c) => c.key));
  const changed = content.filter((c) => !isUnchanged(existing.get(c.key), c.lesson.contentHash));
  summary.unchanged = content.length - changed.length;
  const absent = [...existing.values()].filter((r) => !r.isArchived && !contentKeys.has(r.key));
  summary.archived = absent.length;

  // Archive every lesson that is leaving or being rewritten first, so a rewritten lesson can
  // take a position another lesson held until now without tripping the live-position index.
  const park = [
    ...absent.map((r) => r.id),
    ...changed.flatMap((c) => existing.get(c.key)?.id ?? []),
  ];
  if (park.length > 0) {
    await tx.update(lesson).set({ isArchived: true }).where(inArray(lesson.id, park));
  }

  const lessonIds = new Map([...existing].map(([key, r]) => [key, r.id]));
  const written: { id: string; lesson: LoadedLesson }[] = [];
  for (const { key, courseSlug, moduleSlug, lesson: l } of changed) {
    const m = modules.get(`${courseSlug}/${moduleSlug}`);
    if (!m) throw new Error(`lesson ${key} belongs to module ${moduleSlug}, which is not live`);
    const values = {
      courseId: m.courseId,
      moduleId: m.id,
      slug: l.slug,
      title: l.title,
      summary: l.summary,
      bodyMd: l.bodyMd,
      estimatedMinutes: l.estimatedMinutes,
      readings: l.readings,
      position: l.position,
      contentHash: l.contentHash,
      isArchived: false,
    };
    const row = existing.get(key);
    let id: string;
    if (row) {
      await tx
        .update(lesson)
        .set({ ...values, updatedAt: sql`now()` })
        .where(eq(lesson.id, row.id));
      id = row.id;
      summary.updated++;
    } else {
      const [inserted] = await tx.insert(lesson).values(values).returning({ id: lesson.id });
      id = inserted!.id;
      summary.created++;
    }
    lessonIds.set(key, id);
    written.push({ id, lesson: l });
  }
  await replaceLessonLinks(tx, written, lessonIds);
  return summary;
}

/** Courses with their modules, then lessons with their links. */
export async function writeCourses(tx: Db, courses: LoadedCourse[]): Promise<CourseSyncSummary> {
  const summary = zero();
  const existing = new Map(
    (
      await tx
        .select({
          id: course.id,
          slug: course.slug,
          contentHash: course.contentHash,
          isArchived: course.isArchived,
        })
        .from(course)
    ).map((r) => [r.slug, r]),
  );
  for (const c of courses) {
    const row = existing.get(c.slug);
    if (isUnchanged(row, c.contentHash)) {
      summary.unchanged++;
      continue;
    }
    await writeCourseRow(tx, c, row?.id);
    if (row) summary.updated++;
    else summary.created++;
  }
  const archived = await tx
    .update(course)
    .set({ isArchived: true, updatedAt: sql`now()` })
    .where(
      and(
        eq(course.isArchived, false),
        notInArray(
          course.slug,
          courses.map((c) => c.slug),
        ),
      ),
    )
    .returning({ id: course.id });
  summary.archived = archived.length;
  if (archived.length > 0) {
    await tx
      .update(courseModule)
      .set({ isArchived: true })
      .where(
        inArray(
          courseModule.courseId,
          archived.map((r) => r.id),
        ),
      );
  }
  return { courses: summary, lessons: await writeLessons(tx, courses) };
}

/** Live lesson ids by `course/lesson` key for every lesson the roadmaps list. */
async function roadmapLessonIds(tx: Db, roadmaps: LoadedRoadmap[]): Promise<Map<string, string>> {
  const keys = new Set(roadmaps.flatMap((r) => r.steps.flatMap((s) => s.lessons.map(refKey))));
  if (keys.size === 0) return new Map();
  const rows = await tx
    .select({ id: lesson.id, key: sql<string>`${course.slug} || '/' || ${lesson.slug}` })
    .from(lesson)
    .innerJoin(course, eq(course.id, lesson.courseId))
    .where(eq(lesson.isArchived, false));
  const ids = new Map(rows.filter((r) => keys.has(r.key)).map((r) => [r.key, r.id]));
  const missing = [...keys].filter((k) => !ids.has(k));
  if (missing.length > 0) {
    throw new Error(`roadmaps reference lessons that do not exist: ${missing.join(", ")}`);
  }
  return ids;
}

/** Upserts roadmaps by slug; a changed roadmap has its steps replaced wholesale. */
export async function writeRoadmaps(tx: Db, roadmaps: LoadedRoadmap[]): Promise<RowCounts> {
  const summary = zero();
  const lessonIds = await roadmapLessonIds(tx, roadmaps);
  const existing = new Map(
    (
      await tx
        .select({
          id: roadmap.id,
          slug: roadmap.slug,
          contentHash: roadmap.contentHash,
          isArchived: roadmap.isArchived,
        })
        .from(roadmap)
    ).map((r) => [r.slug, r]),
  );
  for (const r of roadmaps) {
    const row = existing.get(r.slug);
    if (isUnchanged(row, r.contentHash)) {
      summary.unchanged++;
      continue;
    }
    const values = {
      slug: r.slug,
      title: r.title,
      summary: r.summary,
      section: r.section,
      position: r.position,
      contentHash: r.contentHash,
      isArchived: false,
    };
    let roadmapId: string;
    if (row) {
      await tx.update(roadmap).set(values).where(eq(roadmap.id, row.id));
      roadmapId = row.id;
      summary.updated++;
    } else {
      const [inserted] = await tx.insert(roadmap).values(values).returning({ id: roadmap.id });
      roadmapId = inserted!.id;
      summary.created++;
    }
    // Step lessons go with their steps (on delete cascade).
    await tx.delete(roadmapStep).where(eq(roadmapStep.roadmapId, roadmapId));
    for (const [position, step] of r.steps.entries()) {
      const [inserted] = await tx
        .insert(roadmapStep)
        .values({ roadmapId, position, title: step.title, description: step.description })
        .returning({ id: roadmapStep.id });
      await tx.insert(roadmapStepLesson).values(
        step.lessons.map((ref, lessonPosition) => ({
          stepId: inserted!.id,
          lessonId: lessonIds.get(refKey(ref))!,
          position: lessonPosition,
        })),
      );
    }
  }
  const archived = await tx
    .update(roadmap)
    .set({ isArchived: true })
    .where(
      and(
        eq(roadmap.isArchived, false),
        notInArray(
          roadmap.slug,
          roadmaps.map((r) => r.slug),
        ),
      ),
    )
    .returning({ id: roadmap.id });
  summary.archived = archived.length;
  return summary;
}
