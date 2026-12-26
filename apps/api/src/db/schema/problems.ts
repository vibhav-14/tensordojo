import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  customType,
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
import type { OutputChecker, ProgrammingLanguage } from "@tensordojo/shared";

export const difficultyEnum = pgEnum("difficulty", ["easy", "medium", "hard"]);
export const problemKindEnum = pgEnum("problem_kind", ["function", "program"]);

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

/**
 * What a program problem asks for: the languages it accepts (the first is the default), the
 * per-test limits, the output checker (tolerance lives in the rtol/atol columns) and the
 * editor's starting code per language.
 */
export interface ProgramSpec {
  languages: ProgrammingLanguage[];
  timeMs: number;
  memoryMb: number;
  checker: OutputChecker;
  starters: Partial<Record<ProgrammingLanguage, string>>;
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
    kind: problemKindEnum("kind").notNull().default("function"),
    /** The Python starter of a function problem; "" for a program problem (see `program`). */
    starterCode: text("starter_code").notNull(),
    referenceSolution: text("reference_solution").notNull(),
    /** Set exactly when kind is "function". */
    functionMetadata: jsonb("function_metadata").$type<FunctionMetadata>(),
    /** Set exactly when kind is "program". */
    program: jsonb("program").$type<ProgramSpec>(),
    rtol: doublePrecision("rtol").notNull(),
    atol: doublePrecision("atol").notNull(),
    isPremium: boolean("is_premium").notNull(),
    /** The company whose published work the problem is built from, if any. */
    company: text("company"),
    visualizationKey: text("visualization_key"),
    relatedSlugs: jsonb("related_slugs").$type<string[]>().notNull(),
    /** Notation entries the statement uses, in reading order; resolved by slug when read. */
    notationSlugs: jsonb("notation_slugs").$type<string[]>().notNull().default([]),
    contentHash: text("content_hash").notNull(),
    isArchived: boolean("is_archived").notNull().default(false),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("problem_difficulty_idx").on(t.difficulty),
    check(
      "problem_kind_fields",
      sql`(${t.kind} = 'function') = (${t.functionMetadata} is not null) and (${t.kind} = 'program') = (${t.program} is not null)`,
    ),
  ],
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

/**
 * A jsonb value that may be a bare string. The drivers already parse jsonb, and Drizzle's own
 * `jsonb` parses a string a second time, which turns the answer "101" into the number 101.
 */
const jsonValue = customType<{ data: JsonValue; driverData: unknown }>({
  dataType: () => "jsonb",
  toDriver: (value) => JSON.stringify(value),
  fromDriver: (value) => value as JsonValue,
});

/**
 * A problem's test cases. A function problem's `inputs` are keyword arguments and `expected` the
 * return value; a program problem's `inputs` are `{ stdin }` and `expected` is `{ stdout }`.
 */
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
    expected: jsonValue("expected").notNull(),
    isPublic: boolean("is_public").notNull(),
    position: integer("position").notNull(),
  },
  (t) => [unique("test_case_problem_id_case_key_unique").on(t.problemId, t.caseKey)],
);
