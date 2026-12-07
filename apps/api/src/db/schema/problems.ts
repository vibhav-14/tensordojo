import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

export const difficultyEnum = pgEnum("difficulty", ["easy", "medium", "hard"]);

/** Any JSON value, as stored in jsonb test inputs and expected outputs. */
export type JsonValue =
  null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

export interface FunctionParameter {
  name: string;
  type: string;
  description: string;
  example: string;
}

/** The function contract a problem asks the user to implement. */
export interface FunctionMetadata {
  name: string;
  parameters: FunctionParameter[];
  returns: { type: string; description: string };
}

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

export const problem = pgTable(
  "problem",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    difficulty: difficultyEnum("difficulty").notNull(),
    statementMd: text("statement_md").notNull(),
    starterCode: text("starter_code").notNull(),
    referenceSolution: text("reference_solution").notNull(),
    functionMetadata: jsonb("function_metadata").$type<FunctionMetadata>().notNull(),
    rtol: doublePrecision("rtol").notNull(),
    atol: doublePrecision("atol").notNull(),
    isPremium: boolean("is_premium").notNull(),
    visualizationKey: text("visualization_key"),
    relatedSlugs: jsonb("related_slugs").$type<string[]>().notNull(),
    /** Notation entries the statement uses, in reading order; resolved by slug when read. */
    notationSlugs: jsonb("notation_slugs").$type<string[]>().notNull().default([]),
    contentHash: text("content_hash").notNull(),
    isArchived: boolean("is_archived").notNull().default(false),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (t) => [index("problem_difficulty_idx").on(t.difficulty)],
);

export const tag = pgTable("tag", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
});

export const problemTag = pgTable(
  "problem_tag",
  {
    problemId: uuid("problem_id")
      .notNull()
      .references(() => problem.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tag.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.problemId, t.tagId] }),
    index("problem_tag_tag_id_idx").on(t.tagId),
  ],
);

export const testCase = pgTable(
  "test_case",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    problemId: uuid("problem_id")
      .notNull()
      .references(() => problem.id, { onDelete: "cascade" }),
    caseKey: text("case_key").notNull(),
    name: text("name").notNull(),
    inputs: jsonb("inputs").$type<Record<string, JsonValue>>().notNull(),
    expected: jsonb("expected").$type<JsonValue>().notNull(),
    isPublic: boolean("is_public").notNull(),
    position: integer("position").notNull(),
  },
  (t) => [unique("test_case_problem_id_case_key_unique").on(t.problemId, t.caseKey)],
);
