// Contests are content, synced from content/contests like study plans: matched by slug and
// archived (never deleted) when they leave the content tree. A contest's problem list is
// replaced wholesale when its file changes, so nothing references contest_problem rows.
//
// Attempts live in contest_submission, a side table keyed by the submission it tags, rather
// than in a contest_id column on submission: the submit pipeline (apps/api/src/execution)
// writes submission rows and stays unaware of contests, and the scoreboard reads only the
// attempts made through a contest's own submit route.
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth.js";
import { problem } from "./problems.js";
import { submission } from "./submissions.js";

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

export const contestFormatEnum = pgEnum("contest_format", ["icpc"]);

export const contest = pgTable(
  "contest",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    /** Markdown. */
    summary: text("summary").notNull(),
    startsAt: timestamptz("starts_at").notNull(),
    endsAt: timestamptz("ends_at").notNull(),
    format: contestFormatEnum("format").notNull(),
    rated: boolean("rated").notNull(),
    contentHash: text("content_hash").notNull(),
    isArchived: boolean("is_archived").notNull().default(false),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (t) => [
    // The hidden-problem check looks up contests that have not started yet.
    index("contest_starts_at_idx").on(t.startsAt),
    check("contest_window", sql`${t.endsAt} > ${t.startsAt}`),
  ],
);

// Problems are archived, never deleted, so a contest problem restricts like a plan item does.
export const contestProblem = pgTable(
  "contest_problem",
  {
    contestId: uuid("contest_id")
      .notNull()
      .references(() => contest.id, { onDelete: "cascade" }),
    problemId: uuid("problem_id")
      .notNull()
      .references(() => problem.id, { onDelete: "restrict" }),
    /** A to Z. */
    label: text("label").notNull(),
    position: integer("position").notNull(),
    points: integer("points"),
  },
  (t) => [
    primaryKey({ columns: [t.contestId, t.problemId] }),
    unique("contest_problem_contest_id_label_unique").on(t.contestId, t.label),
    unique("contest_problem_contest_id_position_unique").on(t.contestId, t.position),
    index("contest_problem_problem_id_idx").on(t.problemId),
    check("contest_problem_label", sql`${t.label} ~ '^[A-Z]$'`),
    check("contest_problem_points", sql`${t.points} >= 1`),
    check("contest_problem_position", sql`${t.position} >= 0`),
  ],
);

// User references cascade: see the note in auth.ts.
export const contestRegistration = pgTable(
  "contest_registration",
  {
    contestId: uuid("contest_id")
      .notNull()
      .references(() => contest.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    registeredAt: timestamptz("registered_at").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.contestId, t.userId] }),
    index("contest_registration_user_id_idx").on(t.userId),
  ],
);

/**
 * One row per submission made through a contest's submit route. `submittedAt` is the server
 * time the attempt was accepted, before judging, so ICPC minutes never include judge time.
 */
export const contestSubmission = pgTable(
  "contest_submission",
  {
    submissionId: uuid("submission_id")
      .primaryKey()
      .references(() => submission.id, { onDelete: "cascade" }),
    contestId: uuid("contest_id")
      .notNull()
      .references(() => contest.id, { onDelete: "cascade" }),
    submittedAt: timestamptz("submitted_at").notNull(),
  },
  (t) => [index("contest_submission_contest_id_idx").on(t.contestId)],
);
