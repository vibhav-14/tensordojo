// Per-user engagement data: stars, notes and the problem of the day. Like the catalogue, every
// query selects only the columns a DTO needs and maps rows field by field, and archived
// problems are invisible: they cannot be starred, noted or picked, and drop out of lists. So
// are problems hidden by a contest that has not started, at the request's `now`.
import type { NoteDto, ProblemSummaryDto, StarredProblemDto } from "@tensordojo/shared";
import { and, asc, count, desc, eq, exists, inArray, sql, type SQL } from "drizzle-orm";
import type { Db } from "../db/index.js";
import { notHiddenByContest } from "../contests/visibility.js";
import { note, problem, problemTag, solved, star, tag } from "../db/schema/index.js";
import { potdIndex } from "@tensordojo/shared";

/** GET /api/me/stars returns at most this many, newest first. */
export const MAX_STARS_LISTED = 200;

const notArchived = eq(problem.isArchived, false);

/** Problems a user may see at `now`: live, and not hidden by a contest. */
const visible = (db: Db, now: Date): SQL => and(notArchived, notHiddenByContest(db, now))!;

/** True when `userId` solved the outer query's problem; constant false when anonymous. */
function solvedBy(db: Db, userId: string | null): SQL<boolean> {
  if (userId === null) return sql<boolean>`false`;
  const row = db
    .select({ one: sql`1` })
    .from(solved)
    .where(and(eq(solved.userId, userId), eq(solved.problemId, problem.id)));
  return sql<boolean>`${exists(row)}`;
}

/** Tag slugs per problem id, each list sorted by slug. */
async function tagSlugsByProblem(db: Db, problemIds: string[]): Promise<Map<string, string[]>> {
  const byProblem = new Map<string, string[]>(problemIds.map((id) => [id, []]));
  if (problemIds.length === 0) return byProblem;
  const rows = await db
    .select({ problemId: problemTag.problemId, slug: tag.slug })
    .from(problemTag)
    .innerJoin(tag, eq(tag.id, problemTag.tagId))
    .where(inArray(problemTag.problemId, problemIds))
    .orderBy(asc(tag.slug));
  for (const row of rows) byProblem.get(row.problemId)?.push(row.slug);
  return byProblem;
}

/** The columns a ProblemSummaryDto needs, for the viewer `userId`. */
function summaryColumns(db: Db, userId: string | null) {
  return {
    id: problem.id,
    slug: problem.slug,
    title: problem.title,
    difficulty: problem.difficulty,
    isPremium: problem.isPremium,
    solved: solvedBy(db, userId),
  };
}

type SummaryRow = {
  id: string;
  slug: string;
  title: string;
  difficulty: ProblemSummaryDto["difficulty"];
  isPremium: boolean;
  solved: boolean;
};

function toProblemSummary(row: SummaryRow, tags: string[]): ProblemSummaryDto {
  return {
    slug: row.slug,
    title: row.title,
    difficulty: row.difficulty,
    tags,
    isPremium: row.isPremium,
    solved: row.solved,
  };
}

/** The id of the problem `slug` visible at `now`, or null when there is none. */
export async function findProblemId(db: Db, slug: string, now: Date): Promise<string | null> {
  const [row] = await db
    .select({ id: problem.id })
    .from(problem)
    .where(and(eq(problem.slug, slug), visible(db, now)));
  return row?.id ?? null;
}

// --- Stars --------------------------------------------------------------------------------

/** Stars the problem; starring it again keeps the original time. */
export async function addStar(db: Db, userId: string, problemId: string): Promise<void> {
  await db.insert(star).values({ userId, problemId }).onConflictDoNothing();
}

export async function removeStar(db: Db, userId: string, problemId: string): Promise<void> {
  await db.delete(star).where(and(eq(star.userId, userId), eq(star.problemId, problemId)));
}

export async function isStarred(db: Db, userId: string, problemId: string): Promise<boolean> {
  const [row] = await db
    .select({ one: sql`1` })
    .from(star)
    .where(and(eq(star.userId, userId), eq(star.problemId, problemId)));
  return row !== undefined;
}

/** The user's starred problems visible at `now`, newest star first (slug breaks ties). */
export async function listStars(db: Db, userId: string, now: Date): Promise<StarredProblemDto[]> {
  const rows = await db
    .select({ ...summaryColumns(db, userId), starredAt: star.createdAt })
    .from(star)
    .innerJoin(problem, eq(problem.id, star.problemId))
    .where(and(eq(star.userId, userId), visible(db, now)))
    .orderBy(desc(star.createdAt), sql`${problem.slug} collate "C" asc`)
    .limit(MAX_STARS_LISTED);
  const tags = await tagSlugsByProblem(
    db,
    rows.map((r) => r.id),
  );
  return rows.map((r) => ({
    ...toProblemSummary(r, tags.get(r.id) ?? []),
    starredAt: r.starredAt.toISOString(),
  }));
}

// --- Notes --------------------------------------------------------------------------------

export async function getNote(
  db: Db,
  userId: string,
  problemId: string,
  slug: string,
): Promise<NoteDto> {
  const [row] = await db
    .select({ content: note.content, updatedAt: note.updatedAt })
    .from(note)
    .where(and(eq(note.userId, userId), eq(note.problemId, problemId)));
  return {
    slug,
    content: row?.content ?? null,
    updatedAt: row ? row.updatedAt.toISOString() : null,
  };
}

/** Creates or replaces the note; `content` must already be validated. */
export async function saveNote(
  db: Db,
  userId: string,
  problemId: string,
  slug: string,
  content: unknown,
): Promise<NoteDto> {
  const [row] = await db
    .insert(note)
    .values({ userId, problemId, content })
    .onConflictDoUpdate({
      target: [note.userId, note.problemId],
      set: { content, updatedAt: sql`now()` },
    })
    .returning({ content: note.content, updatedAt: note.updatedAt });
  return { slug, content: row!.content, updatedAt: row!.updatedAt.toISOString() };
}

export async function deleteNote(db: Db, userId: string, problemId: string): Promise<void> {
  await db.delete(note).where(and(eq(note.userId, userId), eq(note.problemId, problemId)));
}

// --- Problem of the day -------------------------------------------------------------------

/**
 * The problem of `date`, picked from the free problems visible at `now`, ordered by slug, or
 * null when there are none. The pick depends only on the date and that ordered set, so the
 * day's pick can change when a contest starts and its problems join the set.
 */
export async function problemOfTheDay(
  db: Db,
  date: string,
  userId: string | null,
  now: Date,
): Promise<ProblemSummaryDto | null> {
  const candidates = and(visible(db, now), eq(problem.isPremium, false));
  const [counted] = await db.select({ n: count() }).from(problem).where(candidates);
  const total = counted?.n ?? 0;
  if (total === 0) return null;
  const [row] = await db
    .select(summaryColumns(db, userId))
    .from(problem)
    .where(candidates)
    .orderBy(sql`${problem.slug} collate "C" asc`)
    .limit(1)
    .offset(potdIndex(date, total));
  if (!row) return null;
  const tags = await tagSlugsByProblem(db, [row.id]);
  return toProblemSummary(row, tags.get(row.id) ?? []);
}
