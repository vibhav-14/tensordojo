// Read-side queries for the problem catalogue. Every query selects only the columns a DTO
// needs and maps rows to DTOs field by field: reference solutions, expected outputs and
// hidden test cases are never read here, so no later change to a table can leak them.
import type {
  CompanyDto,
  ProblemDetailDto,
  ProblemKind,
  ProblemListDto,
  TagDto,
} from "@tensordojo/shared";
import {
  and,
  asc,
  count,
  eq,
  exists,
  inArray,
  isNotNull,
  not,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import type { Db } from "../db/index.js";
import { inUnfinishedContest, notHiddenByContest } from "../contests/visibility.js";
import { problem, problemTag, solved, tag, testCase } from "../db/schema/index.js";
import { notationNotes } from "../notation/notes.js";

export interface ListParams {
  page: number;
  pageSize: number;
  difficulty?: "easy" | "medium" | "hard";
  tag?: string;
  company?: string;
  q?: string;
  status?: "solved" | "unsolved";
}

/**
 * The catalogue order: difficulty (enum order easy, medium, hard), then title ignoring case,
 * with the unique slug as a tiebreaker so pages never overlap. Shared by the list and
 * prev/next. The "C" collation makes the order the same on every Postgres build and PGlite;
 * its limit is that letters outside ASCII sort by code point, so "Évaluer" comes after "Z".
 */
const CATALOGUE_ORDER = sql`${problem.difficulty} asc, lower(${problem.title}) collate "C" asc, ${problem.slug} collate "C" asc`;

const notArchived = eq(problem.isArchived, false);

/** The problems the public catalogue shows at `now`: live, and in no contest still to start. */
const listed = (db: Db, now: Date): SQL => and(notArchived, notHiddenByContest(db, now))!;

/** True when `userId` has solved the outer query's problem; constant false when anonymous. */
export function solvedBy(db: Db, userId: string | null): SQL<boolean> {
  if (userId === null) return sql<boolean>`false`;
  const row = db
    .select({ one: sql`1` })
    .from(solved)
    .where(and(eq(solved.userId, userId), eq(solved.problemId, problem.id)));
  return sql<boolean>`${exists(row)}`;
}

/** Escapes LIKE wildcards so user input matches literally (paired with `escape '\'`). */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

function hasTag(db: Db, tagSlug: string): SQL {
  return exists(
    db
      .select({ one: sql`1` })
      .from(problemTag)
      .innerJoin(tag, eq(tag.id, problemTag.tagId))
      .where(and(eq(problemTag.problemId, problem.id), eq(tag.slug, tagSlug))),
  );
}

function matchesText(q: string): SQL {
  const pattern = `%${escapeLike(q)}%`;
  return or(
    sql`${problem.title} ilike ${pattern} escape '\\'`,
    sql`${problem.slug} ilike ${pattern} escape '\\'`,
  )!;
}

/** Tag slugs per problem id, each list sorted by slug. */
export async function tagSlugsByProblem(
  db: Db,
  problemIds: string[],
): Promise<Map<string, string[]>> {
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

/**
 * One page of listed problems at `now`. `status` filters only when `userId` is set. `counts`
 * covers every filter except difficulty, and `total` is derived from it, because difficulty
 * is the only filter the counts leave out.
 */
export async function listProblems(
  db: Db,
  params: ListParams,
  userId: string | null,
  now: Date,
): Promise<ProblemListDto> {
  const isSolved = solvedBy(db, userId);
  const filters: SQL[] = [listed(db, now)];
  if (params.tag !== undefined) filters.push(hasTag(db, params.tag));
  if (params.company !== undefined) filters.push(eq(problem.company, params.company));
  if (params.q !== undefined) filters.push(matchesText(params.q));
  if (params.status !== undefined && userId !== null) {
    filters.push(params.status === "solved" ? isSolved : not(isSolved));
  }
  const exceptDifficulty = and(...filters);
  const all = params.difficulty
    ? and(exceptDifficulty, eq(problem.difficulty, params.difficulty))
    : exceptDifficulty;

  const countWhere = (condition: SQL) => sql<number>`count(*) filter (where ${condition})`;
  const [[countsRow], rows] = await Promise.all([
    db
      .select({
        easy: countWhere(eq(problem.difficulty, "easy")).mapWith(Number),
        medium: countWhere(eq(problem.difficulty, "medium")).mapWith(Number),
        hard: countWhere(eq(problem.difficulty, "hard")).mapWith(Number),
        solved: countWhere(isSolved).mapWith(Number),
      })
      .from(problem)
      .where(exceptDifficulty),
    db
      .select({
        id: problem.id,
        slug: problem.slug,
        title: problem.title,
        difficulty: problem.difficulty,
        isPremium: problem.isPremium,
        solved: isSolved,
      })
      .from(problem)
      .where(all)
      .orderBy(CATALOGUE_ORDER)
      .limit(params.pageSize)
      .offset((params.page - 1) * params.pageSize),
  ]);
  const counts = countsRow ?? { easy: 0, medium: 0, hard: 0, solved: 0 };
  const tags = await tagSlugsByProblem(
    db,
    rows.map((r) => r.id),
  );

  return {
    items: rows.map((r) => ({
      slug: r.slug,
      title: r.title,
      difficulty: r.difficulty,
      tags: tags.get(r.id) ?? [],
      isPremium: r.isPremium,
      solved: r.solved,
    })),
    page: params.page,
    pageSize: params.pageSize,
    total: params.difficulty
      ? counts[params.difficulty]
      : counts.easy + counts.medium + counts.hard,
    counts,
  };
}

/**
 * Tags used by at least one problem listed at `now`, with that count, sorted by name. With
 * `problemId`, only that problem's tags (the counts still span the whole catalogue).
 */
export async function listTags(db: Db, now: Date, problemId?: string): Promise<TagDto[]> {
  const ofProblem =
    problemId === undefined
      ? undefined
      : inArray(
          tag.id,
          db
            .select({ id: problemTag.tagId })
            .from(problemTag)
            .where(eq(problemTag.problemId, problemId)),
        );
  return db
    .select({ slug: tag.slug, name: tag.name, problemCount: count(problem.id) })
    .from(tag)
    .innerJoin(problemTag, eq(problemTag.tagId, tag.id))
    .innerJoin(problem, and(eq(problem.id, problemTag.problemId), listed(db, now)))
    .where(ofProblem)
    .groupBy(tag.id)
    .orderBy(asc(tag.name), asc(tag.slug));
}

/** Companies behind at least one problem listed at `now`, with that count, sorted by name. */
export async function listCompanies(db: Db, now: Date): Promise<CompanyDto[]> {
  const name = sql<string>`${problem.company}`;
  return db
    .select({ name, problemCount: count() })
    .from(problem)
    .where(and(isNotNull(problem.company), listed(db, now)))
    .groupBy(problem.company)
    .orderBy(sql`lower(${problem.company}) collate "C"`);
}

async function neighbours(
  db: Db,
  slug: string,
  now: Date,
): Promise<{ prevSlug: string | null; nextSlug: string | null }> {
  const ordered = db
    .select({
      slug: problem.slug,
      prevSlug: sql<string | null>`lag(${problem.slug}) over (order by ${CATALOGUE_ORDER})`.as(
        "prev_slug",
      ),
      nextSlug: sql<string | null>`lead(${problem.slug}) over (order by ${CATALOGUE_ORDER})`.as(
        "next_slug",
      ),
    })
    .from(problem)
    .where(listed(db, now))
    .as("ordered");
  const [row] = await db
    .select({ prevSlug: ordered.prevSlug, nextSlug: ordered.nextSlug })
    .from(ordered)
    .where(eq(ordered.slug, slug));
  return row ?? { prevSlug: null, nextSlug: null };
}

async function relatedProblems(
  db: Db,
  slugs: string[],
  now: Date,
): Promise<ProblemDetailDto["related"]> {
  if (slugs.length === 0) return [];
  const rows = await db
    .select({ slug: problem.slug, title: problem.title, difficulty: problem.difficulty })
    .from(problem)
    .where(and(inArray(problem.slug, slugs), listed(db, now)));
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  // Keep the order the author listed them in; archived and hidden ones simply drop out.
  return slugs.flatMap((s) => {
    const r = bySlug.get(s);
    return r ? [{ slug: r.slug, title: r.title, difficulty: r.difficulty }] : [];
  });
}

/** Where a problem's code runs: see ProblemDetailDto. */
export function runsIn(kind: ProblemKind, inContest: boolean): ProblemDetailDto["runsIn"] {
  return kind === "function" && !inContest ? "browser" : "judge";
}

/** A problem listed at `now` with its public test cases only, or null when there is none. */
export async function getProblemDetail(
  db: Db,
  slug: string,
  userId: string | null,
  now: Date,
): Promise<ProblemDetailDto | null> {
  const [row] = await db
    .select({
      id: problem.id,
      slug: problem.slug,
      title: problem.title,
      difficulty: problem.difficulty,
      isPremium: problem.isPremium,
      statementMd: problem.statementMd,
      kind: problem.kind,
      starterCode: problem.starterCode,
      visualizationKey: problem.visualizationKey,
      functionMetadata: problem.functionMetadata,
      program: problem.program,
      relatedSlugs: problem.relatedSlugs,
      notationSlugs: problem.notationSlugs,
      solved: solvedBy(db, userId),
      inContest: sql<boolean>`${inUnfinishedContest(db, now)}`,
    })
    .from(problem)
    .where(and(eq(problem.slug, slug), listed(db, now)));
  if (!row) return null;

  const [tags, cases, related, notation, around] = await Promise.all([
    listTags(db, now, row.id),
    db
      .select({ caseKey: testCase.caseKey, name: testCase.name, inputs: testCase.inputs })
      .from(testCase)
      .where(and(eq(testCase.problemId, row.id), eq(testCase.isPublic, true)))
      .orderBy(asc(testCase.position)),
    relatedProblems(db, row.relatedSlugs, now),
    notationNotes(db, row.notationSlugs),
    neighbours(db, row.slug, now),
  ]);
  const common = {
    slug: row.slug,
    title: row.title,
    difficulty: row.difficulty,
    tags,
    isPremium: row.isPremium,
    statementMd: row.statementMd,
    visualizationKey: row.visualizationKey,
    publicTestCases: cases.map((c) => ({ id: c.caseKey, name: c.name, inputs: c.inputs })),
    runsIn: runsIn(row.kind, row.inContest),
    related,
    notation,
    solved: row.solved,
    prevSlug: around.prevSlug,
    nextSlug: around.nextSlug,
  };
  // The problem_kind_fields check keeps program (or functionMetadata) set for its kind.
  if (row.kind === "program") {
    const p = row.program!;
    return {
      ...common,
      kind: "program",
      languages: p.languages,
      starterCodes: p.starters,
      limits: { timeMs: p.timeMs, memoryMb: p.memoryMb },
      checker: p.checker,
    };
  }
  const fn = row.functionMetadata!;
  return {
    ...common,
    kind: "function",
    starterCode: row.starterCode,
    functionName: fn.name,
    parameters: fn.parameters.map((p) => ({
      name: p.name,
      type: p.type,
      description: p.description,
      example: p.example,
    })),
    returns: { type: fn.returns.type, description: fn.returns.description },
  };
}
