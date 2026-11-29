// Per-user state attached to problems: stars and notes.
// User references cascade and problem references restrict: see the note in auth.ts.
import { index, jsonb, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth.js";
import { problem } from "./problems.js";

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

export const star = pgTable(
  "star",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    problemId: uuid("problem_id")
      .notNull()
      .references(() => problem.id, { onDelete: "restrict" }),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.problemId] }),
    index("star_user_created_idx").on(t.userId, t.createdAt.desc()),
  ],
);

/** One private note per user and problem. The API caps the document's size, not the database. */
export const note = pgTable(
  "note",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    problemId: uuid("problem_id")
      .notNull()
      .references(() => problem.id, { onDelete: "restrict" }),
    /** A Tiptap/ProseMirror JSON document. */
    content: jsonb("content").notNull(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.problemId] })],
);
