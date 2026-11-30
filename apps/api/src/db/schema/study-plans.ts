// Study plans are content, synced from content/study-plans like problems: matched by slug,
// archived (never deleted) when they leave the content tree. Sections and items belong to
// one plan and are replaced wholesale when the plan's content changes.
import {
  boolean,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { problem } from "./problems.js";

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

export const studyPlan = pgTable("study_plan", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  /** Markdown. */
  description: text("description").notNull(),
  isPremium: boolean("is_premium").notNull().default(false),
  /** Sort key of the plan list; ties are broken by slug. */
  position: integer("position").notNull(),
  contentHash: text("content_hash").notNull(),
  isArchived: boolean("is_archived").notNull().default(false),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
});

export const studyPlanSection = pgTable(
  "study_plan_section",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => studyPlan.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    position: integer("position").notNull(),
  },
  (t) => [unique("study_plan_section_plan_id_position_unique").on(t.planId, t.position)],
);

// Problems are archived, never deleted, so a plan item restricts like a submission does.
export const studyPlanItem = pgTable(
  "study_plan_item",
  {
    sectionId: uuid("section_id")
      .notNull()
      .references(() => studyPlanSection.id, { onDelete: "cascade" }),
    problemId: uuid("problem_id")
      .notNull()
      .references(() => problem.id, { onDelete: "restrict" }),
    position: integer("position").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.sectionId, t.problemId] }),
    index("study_plan_item_problem_id_idx").on(t.problemId),
  ],
);
