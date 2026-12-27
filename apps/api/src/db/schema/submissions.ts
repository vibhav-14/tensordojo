import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth.js";
import { problem } from "./problems.js";

export const verdictEnum = pgEnum("verdict", [
  "accepted",
  "wrong_answer",
  "runtime_error",
  "time_limit_exceeded",
  "memory_limit_exceeded",
  "compile_error",
  "internal_error",
]);

export const languageEnum = pgEnum("programming_language", ["python", "cpp"]);

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

// User references cascade and problem references restrict: see the note in auth.ts.
export const submission = pgTable(
  "submission",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    problemId: uuid("problem_id")
      .notNull()
      .references(() => problem.id, { onDelete: "restrict" }),
    code: text("code").notNull(),
    language: languageEnum("language").notNull().default("python"),
    verdict: verdictEnum("verdict").notNull(),
    passed: integer("passed").notNull(),
    total: integer("total").notNull(),
    runtimeMs: integer("runtime_ms"),
    details: jsonb("details"),
    /** Checked by the judge; false when the learner's browser checked it (practice). */
    verified: boolean("verified").notNull().default(true),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("submission_user_problem_created_idx").on(t.userId, t.problemId, t.createdAt.desc()),
    // A user's submissions over a date range (activity heatmap, streaks); the index above
    // leads with problem_id after user_id, so it cannot serve that range scan.
    index("submission_user_created_idx").on(t.userId, t.createdAt),
    index("submission_problem_id_idx").on(t.problemId),
  ],
);

export const solved = pgTable(
  "solved",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    problemId: uuid("problem_id")
      .notNull()
      .references(() => problem.id, { onDelete: "restrict" }),
    firstSolvedAt: timestamptz("first_solved_at").notNull().defaultNow(),
    /**
     * The first solve the judge checked, the only kind the leaderboard counts; else null. The
     * default is for the API version before this column, whose every solve the judge checked.
     */
    verifiedAt: timestamptz("verified_at").defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.problemId] }),
    index("solved_problem_id_idx").on(t.problemId),
  ],
);
