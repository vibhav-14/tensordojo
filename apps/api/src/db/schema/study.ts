// The study section: courses -> modules -> lessons, with labs, notation and roadmaps around
// them. All of it is content synced from content/ like problems: matched by slug (or key),
// archived (never deleted) when it leaves the content tree, so progress and links survive.
// User references cascade; references to content rows restrict, because content rows are
// archived rather than deleted.
//
// Archived modules and lessons keep their old position, so "position unique per parent" is
// enforced only among live rows (partial unique indexes). That also lets a sync reorder a
// course by archiving the rows it rewrites and restoring them at their new positions.
import type { ReadingDto } from "@tensordojo/shared";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth.js";
import { problem } from "./problems.js";

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });
const LIVE = sql`is_archived = false`;

export const studySectionEnum = pgEnum("study_section", ["learn", "build"]);
export const roadmapSectionEnum = pgEnum("roadmap_section", ["learn", "build", "both"]);

export const course = pgTable("course", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  /** Markdown. */
  summary: text("summary").notNull(),
  section: studySectionEnum("section").notNull(),
  /** Sort key of the course list; ties are broken by slug. */
  position: integer("position").notNull(),
  contentHash: text("content_hash").notNull(),
  isArchived: boolean("is_archived").notNull().default(false),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
});

export const courseModule = pgTable(
  "course_module",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => course.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    /** Markdown. */
    summary: text("summary").notNull(),
    position: integer("position").notNull(),
    isArchived: boolean("is_archived").notNull().default(false),
  },
  (t) => [
    unique("course_module_course_id_slug_unique").on(t.courseId, t.slug),
    // The target of lesson's (module_id, course_id) key, which keeps lesson.course_id honest.
    unique("course_module_id_course_id_unique").on(t.id, t.courseId),
    uniqueIndex("course_module_live_position_unique").on(t.courseId, t.position).where(LIVE),
  ],
);

export const lesson = pgTable(
  "lesson",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Denormalised from the module so lesson slugs can be unique per course. */
    courseId: uuid("course_id")
      .notNull()
      .references(() => course.id, { onDelete: "cascade" }),
    moduleId: uuid("module_id").notNull(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    /** Markdown. */
    summary: text("summary").notNull(),
    /** Markdown with lab and check directives, without the front matter. */
    bodyMd: text("body_md").notNull(),
    estimatedMinutes: integer("estimated_minutes").notNull(),
    /** Further readings in file order; part of the lesson file, so no table of their own. */
    readings: jsonb("readings").$type<ReadingDto[]>().notNull().default([]),
    position: integer("position").notNull(),
    contentHash: text("content_hash").notNull(),
    isArchived: boolean("is_archived").notNull().default(false),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: "lesson_module_id_course_id_fk",
      columns: [t.moduleId, t.courseId],
      foreignColumns: [courseModule.id, courseModule.courseId],
    }).onDelete("cascade"),
    unique("lesson_course_id_slug_unique").on(t.courseId, t.slug),
    unique("lesson_module_id_slug_unique").on(t.moduleId, t.slug),
    // Also the index that lists a module's live lessons in order.
    uniqueIndex("lesson_module_live_position_unique").on(t.moduleId, t.position).where(LIVE),
  ],
);

export const lessonProblem = pgTable(
  "lesson_problem",
  {
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lesson.id, { onDelete: "cascade" }),
    problemId: uuid("problem_id")
      .notNull()
      .references(() => problem.id, { onDelete: "restrict" }),
    position: integer("position").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.lessonId, t.problemId] }),
    index("lesson_problem_problem_id_idx").on(t.problemId),
  ],
);

/** An edge of the topic map: `lessonId` needs `prerequisiteId` first. May cross courses. */
export const lessonPrerequisite = pgTable(
  "lesson_prerequisite",
  {
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lesson.id, { onDelete: "cascade" }),
    prerequisiteId: uuid("prerequisite_id")
      .notNull()
      .references(() => lesson.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.lessonId, t.prerequisiteId] }),
    index("lesson_prerequisite_prerequisite_id_idx").on(t.prerequisiteId),
    check("lesson_prerequisite_not_self", sql`${t.lessonId} <> ${t.prerequisiteId}`),
  ],
);

/** The labs index. `key` is the web visualisation registry key. */
export const lab = pgTable("lab", {
  key: text("key").primaryKey(),
  title: text("title").notNull(),
  /** Markdown. */
  summary: text("summary").notNull(),
  category: text("category").notNull(),
  position: integer("position").notNull(),
  contentHash: text("content_hash").notNull(),
  isArchived: boolean("is_archived").notNull().default(false),
});

export const lessonLab = pgTable(
  "lesson_lab",
  {
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lesson.id, { onDelete: "cascade" }),
    labKey: text("lab_key")
      .notNull()
      .references(() => lab.key, { onDelete: "restrict" }),
    position: integer("position").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.lessonId, t.labKey] }),
    index("lesson_lab_lab_key_idx").on(t.labKey),
  ],
);

export const notation = pgTable(
  "notation",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    symbolLatex: text("symbol_latex").notNull(),
    /** How to say the symbol out loud. */
    reading: text("reading").notNull(),
    /** Markdown. */
    meaningMd: text("meaning_md").notNull(),
    exampleLatex: text("example_latex"),
    /** The notation file the entry comes from, such as `sets` or `sums`. */
    category: text("category").notNull(),
    position: integer("position").notNull(),
    contentHash: text("content_hash").notNull(),
    isArchived: boolean("is_archived").notNull().default(false),
  },
  (t) => [index("notation_category_position_idx").on(t.category, t.position)],
);

export const lessonNotation = pgTable(
  "lesson_notation",
  {
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lesson.id, { onDelete: "cascade" }),
    notationId: uuid("notation_id")
      .notNull()
      .references(() => notation.id, { onDelete: "restrict" }),
    position: integer("position").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.lessonId, t.notationId] }),
    index("lesson_notation_notation_id_idx").on(t.notationId),
  ],
);

export const lessonProgress = pgTable(
  "lesson_progress",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lesson.id, { onDelete: "restrict" }),
    completedAt: timestamptz("completed_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.lessonId] }),
    index("lesson_progress_user_completed_idx").on(t.userId, t.completedAt.desc()),
  ],
);

export const roadmap = pgTable("roadmap", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  /** Markdown. */
  summary: text("summary").notNull(),
  section: roadmapSectionEnum("section").notNull(),
  position: integer("position").notNull(),
  contentHash: text("content_hash").notNull(),
  isArchived: boolean("is_archived").notNull().default(false),
});

/** Steps hold no user data, so a changed roadmap replaces them wholesale. */
export const roadmapStep = pgTable(
  "roadmap_step",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    roadmapId: uuid("roadmap_id")
      .notNull()
      .references(() => roadmap.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    title: text("title").notNull(),
    /** Markdown. */
    description: text("description").notNull(),
  },
  (t) => [unique("roadmap_step_roadmap_id_position_unique").on(t.roadmapId, t.position)],
);

export const roadmapStepLesson = pgTable(
  "roadmap_step_lesson",
  {
    stepId: uuid("step_id")
      .notNull()
      .references(() => roadmapStep.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lesson.id, { onDelete: "restrict" }),
    position: integer("position").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.stepId, t.lessonId] }),
    index("roadmap_step_lesson_lesson_id_idx").on(t.lessonId),
  ],
);
