// Reads and validates problem folders as documented in content/README.md.
// Everything is validated before anything is returned, so a sync never starts
// from a partially valid content tree.
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LineCounter, parseDocument, parse as parseYaml } from "yaml";
import { z } from "zod";
import type { FunctionMetadata, JsonValue } from "../db/schema/index.js";
import {
  type LoadedContest,
  linkedProblems,
  loadContestsFromDisk,
  type ProblemLinks,
  unlinkedContestIssues,
} from "./contest-loader.js";
import { ContentError, type ContentIssue, subsetErrors, SYNC_FORMAT_VERSION } from "./format.js";
import {
  loadStudyContentFromDisk,
  markdownFieldProblems,
  type LoadedStudyContent,
} from "./study-loader.js";

export { ContentError, type ContentIssue, SYNC_FORMAT_VERSION } from "./format.js";

/** The repo's `content/` directory; the same relative path from `src/content` and `dist/content`. */
export const DEFAULT_CONTENT_DIR = fileURLToPath(new URL("../../../../content", import.meta.url));

/** The content directory (the one holding `problems/`), overridable with `CONTENT_DIR`. */
export function defaultContentDir(): string {
  return process.env.CONTENT_DIR || DEFAULT_CONTENT_DIR;
}

const PROBLEM_FILES = {
  meta: "problem.yaml",
  statement: "statement.md",
  starter: "starter.py",
  solution: "solution.py",
  tests: "tests.json",
} as const;

/** The five source files of one problem, keyed as in PROBLEM_FILES. */
export type ProblemFiles = Record<keyof typeof PROBLEM_FILES, string>;

const MIN_PUBLIC_CASES = 3;
const MIN_HIDDEN_CASES = 5;
const DEFAULT_TOLERANCE = { rtol: 1.0e-6, atol: 1.0e-8 };

const kebab = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "must be kebab-case");
const pythonName = z.string().regex(/^[A-Za-z_][A-Za-z0-9_]*$/, "must be a Python identifier");
const text = z.string().min(1);

const problemYamlSchema = z.strictObject({
  slug: kebab,
  title: text,
  difficulty: z.enum(["easy", "medium", "hard"]),
  tags: z.array(kebab).min(1),
  function: z.strictObject({
    name: pythonName,
    parameters: z
      .array(z.strictObject({ name: pythonName, type: text, description: text, example: text }))
      .min(1),
    returns: z.strictObject({ type: text, description: text }),
  }),
  tolerance: z
    .strictObject({
      rtol: z.number().nonnegative().optional(),
      atol: z.number().nonnegative().optional(),
    })
    .optional(),
  is_premium: z.boolean(),
  visualization: kebab.nullable(),
  related: z.array(kebab),
  notation: z.array(z.unknown(), { error: "must be a list" }).optional(),
});

const jsonValue: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.null(),
    z.boolean(),
    z.number(),
    z.string(),
    z.array(jsonValue),
    z.record(z.string(), jsonValue),
  ]),
);

const testsJsonSchema = z.array(
  z.strictObject({
    id: text,
    name: text,
    inputs: z.record(z.string(), jsonValue),
    expected: jsonValue.refine((v) => v !== null, "is null (run gen_expected.py)"),
    is_public: z.boolean(),
  }),
);

export interface LoadedTestCase {
  key: string;
  name: string;
  inputs: Record<string, JsonValue>;
  expected: JsonValue;
  isPublic: boolean;
  position: number;
}

export interface LoadedProblem {
  slug: string;
  title: string;
  difficulty: "easy" | "medium" | "hard";
  tags: string[];
  statementMd: string;
  starterCode: string;
  referenceSolution: string;
  functionMetadata: FunctionMetadata;
  rtol: number;
  atol: number;
  isPremium: boolean;
  visualizationKey: string | null;
  relatedSlugs: string[];
  /** Notation entries the statement uses, in the order the reader meets them. */
  notationSlugs: string[];
  /** sha256 of the problem's five source files, used to skip unchanged problems on sync. */
  contentHash: string;
  testCases: LoadedTestCase[];
}

/** "field.path: message" for each issue, the format validate.py uses for study plans. */
function fieldIssues(error: z.ZodError): string[] {
  return error.issues.map((i) => {
    const field = i.path.length > 0 ? `${i.path.join(".")}: ` : "";
    return `${field}${i.message}`;
  });
}

function zodIssues(file: string, error: z.ZodError): string[] {
  return fieldIssues(error).map((message) => `${file}: ${message}`);
}

async function readProblemFiles(dir: string): Promise<{
  files?: ProblemFiles;
  errors: string[];
}> {
  const entries = await Promise.all(
    Object.entries(PROBLEM_FILES).map(async ([key, name]) => {
      try {
        // Normalise line endings so the content hash does not depend on git's checkout settings.
        const content = (await readFile(path.join(dir, name), "utf8")).replace(/\r\n/g, "\n");
        return [key, content] as const;
      } catch {
        return [key, undefined] as const;
      }
    }),
  );
  const errors = entries
    .filter(([, content]) => content === undefined)
    .map(([key]) => `missing file ${PROBLEM_FILES[key as keyof typeof PROBLEM_FILES]}`);
  if (errors.length > 0) return { errors };
  return {
    files: Object.fromEntries(entries) as ProblemFiles,
    errors,
  };
}

/** The dotted path of the first NaN or infinite number in a parsed JSON value, if any. */
function findNonFinite(value: unknown, at: string[]): string | undefined {
  if (typeof value === "number") return Number.isFinite(value) ? undefined : at.join(".");
  if (typeof value !== "object" || value === null) return undefined;
  for (const [key, child] of Object.entries(value)) {
    const found = findNonFinite(child, [...at, key]);
    if (found !== undefined) return found;
  }
  return undefined;
}

/** sha256 over the sync format version and every source file. */
export function contentHash(files: ProblemFiles, formatVersion = SYNC_FORMAT_VERSION): string {
  const hash = createHash("sha256");
  hash.update(`format ${formatVersion}\0`);
  for (const key of Object.keys(PROBLEM_FILES) as (keyof typeof PROBLEM_FILES)[]) {
    hash.update(`${PROBLEM_FILES[key]}\0${files[key]}\0`);
  }
  return hash.digest("hex");
}

function parseProblem(
  folder: string,
  files: ProblemFiles,
): { problem?: LoadedProblem; errors: string[] } {
  let rawMeta: unknown;
  try {
    rawMeta = parseYaml(files.meta);
  } catch (err) {
    return { errors: [`problem.yaml: invalid YAML: ${(err as Error).message}`] };
  }
  let rawTests: unknown;
  try {
    rawTests = JSON.parse(files.tests);
  } catch (err) {
    return {
      errors: [
        `tests.json: invalid JSON (NaN and Infinity are not allowed): ${(err as Error).message}`,
      ],
    };
  }

  // JSON.parse turns an out-of-range literal such as 1e400 into Infinity.
  const nonFinite = findNonFinite(rawTests, []);
  if (nonFinite) return { errors: [`tests.json: ${nonFinite}: NaN and Infinity are not allowed`] };

  const meta = problemYamlSchema.safeParse(rawMeta);
  const tests = testsJsonSchema.safeParse(rawTests);
  const errors = [
    ...(meta.success ? [] : zodIssues("problem.yaml", meta.error)),
    ...(tests.success ? [] : zodIssues("tests.json", tests.error)),
  ];
  if (!meta.success || !tests.success) return { errors };

  const m = meta.data;
  if (m.slug !== folder) errors.push(`problem.yaml: slug "${m.slug}" must equal the folder name`);

  const paramNames = m.function.parameters.map((p) => p.name);
  for (const name of new Set(paramNames.filter((n, i) => paramNames.indexOf(n) !== i))) {
    errors.push(`problem.yaml: duplicate parameter name "${name}"`);
  }
  if (m.related.includes(m.slug)) {
    errors.push(`problem.yaml: related slug "${m.slug}" is the problem itself`);
  }
  // Any entry that is not a string naming a known slug is "unknown", as validate.py and a
  // lesson's notation list report it; known slugs are checked in loadContentFromDisk.
  const notation = m.notation ?? [];
  const notationSlugs = notation.filter((slug): slug is string => typeof slug === "string");
  notation.forEach((slug, j) => {
    if (typeof slug !== "string") {
      errors.push(`problem.yaml: notation.${j}: unknown notation slug "${String(slug)}"`);
    } else if (notation.indexOf(slug) !== j) {
      errors.push(`problem.yaml: notation.${j}: "${slug}" is listed more than once`);
    }
  });
  const params = [...paramNames].sort();
  const seen = new Set<string>();
  for (const c of tests.data) {
    if (seen.has(c.id)) errors.push(`tests.json: duplicate case id "${c.id}"`);
    seen.add(c.id);
    const keys = Object.keys(c.inputs).sort();
    if (keys.join(",") !== params.join(",")) {
      errors.push(
        `tests.json: ${c.id} input keys [${keys.join(", ")}] must equal parameters [${params.join(", ")}]`,
      );
    }
  }
  const publicCount = tests.data.filter((c) => c.is_public).length;
  const hiddenCount = tests.data.length - publicCount;
  if (publicCount < MIN_PUBLIC_CASES) {
    errors.push(`tests.json: needs at least ${MIN_PUBLIC_CASES} public cases, has ${publicCount}`);
  }
  if (hiddenCount < MIN_HIDDEN_CASES) {
    errors.push(`tests.json: needs at least ${MIN_HIDDEN_CASES} hidden cases, has ${hiddenCount}`);
  }
  if (errors.length > 0) return { errors };

  const tolerance = { ...DEFAULT_TOLERANCE, ...m.tolerance };
  return {
    errors,
    problem: {
      slug: m.slug,
      title: m.title,
      difficulty: m.difficulty,
      tags: m.tags,
      statementMd: files.statement,
      starterCode: files.starter,
      referenceSolution: files.solution,
      functionMetadata: m.function,
      rtol: tolerance.rtol,
      atol: tolerance.atol,
      isPremium: m.is_premium,
      visualizationKey: m.visualization,
      relatedSlugs: m.related,
      notationSlugs,
      contentHash: contentHash(files),
      testCases: tests.data.map((c, position) => ({
        key: c.id,
        name: c.name,
        inputs: c.inputs,
        expected: c.expected,
        isPublic: c.is_public,
        position,
      })),
    },
  };
}

/**
 * Reads every `<contentDir>/problems/<slug>/` folder and validates it against the
 * content format. Throws a ContentError listing every problem issue, or returns
 * all problems sorted by slug. Touches no database.
 */
export async function loadProblemsFromDisk(
  contentDir: string = defaultContentDir(),
): Promise<LoadedProblem[]> {
  const problemsDir = path.join(contentDir, "problems");
  const folders = await problemFolders(contentDir);

  if (folders.length === 0) {
    throw new ContentError([{ problem: problemsDir, message: "no problem folders found" }]);
  }

  const issues: ContentIssue[] = [];
  const problems: LoadedProblem[] = [];
  for (const folder of folders) {
    const read = await readProblemFiles(path.join(problemsDir, folder));
    const parsed = read.files ? parseProblem(folder, read.files) : { errors: read.errors };
    issues.push(...parsed.errors.map((message) => ({ problem: folder, message })));
    if (parsed.problem) problems.push(parsed.problem);
  }

  const slugs = new Set(folders);
  for (const p of problems) {
    for (const related of p.relatedSlugs.filter((s) => !slugs.has(s))) {
      issues.push({
        problem: p.slug,
        message: `problem.yaml: related slug "${related}" does not exist`,
      });
    }
  }

  if (issues.length > 0) throw new ContentError(issues);
  return problems;
}

const STUDY_PLANS_DIR = "study-plans";
const STUDY_PLAN_EXTENSION = ".yaml";

const unknownKeys = (iss: { code?: string; keys?: string[] }) =>
  iss.code === "unrecognized_keys"
    ? `unknown key ${(iss.keys ?? []).map((k) => `"${k}"`).join(", ")}`
    : undefined;

const NOT_A_STRING = "must be a non-empty string";
const planText = z.string({ error: NOT_A_STRING }).min(1, NOT_A_STRING);
const NOT_AN_INTEGER = "must be a non-negative integer";

// Mirrors validate_study_plan in content/tools/validate.py; both are documented in
// content/README.md and tested against the same broken plans. Plans are parsed with
// integers as BigInt, so `position: 1.0` (a float to YAML) is rejected as it is there.
const studyPlanYamlSchema = z.strictObject(
  {
    slug: kebab,
    title: planText,
    description: planText,
    is_premium: z.boolean().default(false),
    position: z
      .bigint({ error: NOT_AN_INTEGER })
      .nonnegative(NOT_AN_INTEGER)
      .transform((n) => Number(n)),
    sections: z
      .array(
        z.strictObject(
          {
            title: planText,
            description: planText.optional(),
            problems: z.array(z.string()).min(1, "needs at least one problem"),
          },
          { error: unknownKeys },
        ),
      )
      .min(1, "needs at least one section"),
  },
  { error: unknownKeys },
);

export interface LoadedStudyPlanSection {
  title: string;
  description: string | null;
  /** Problem slugs in plan order. */
  problemSlugs: string[];
}

export interface LoadedStudyPlan {
  slug: string;
  title: string;
  /** Markdown. */
  description: string;
  isPremium: boolean;
  position: number;
  /** sha256 of the plan file and the sync format version, used to skip unchanged plans. */
  contentHash: string;
  sections: LoadedStudyPlanSection[];
}

export interface LoadedContent extends LoadedStudyContent {
  problems: LoadedProblem[];
  studyPlans: LoadedStudyPlan[];
  contests: LoadedContest[];
}

/** sha256 over the sync format version and a study plan file's text. */
export function studyPlanHash(source: string, formatVersion = SYNC_FORMAT_VERSION): string {
  return createHash("sha256")
    .update(`format ${formatVersion}\0study-plan\0${source}`)
    .digest("hex");
}

/** The problem folder names under `<contentDir>/problems`, sorted. */
async function problemFolders(contentDir: string): Promise<string[]> {
  return (await readdir(path.join(contentDir, "problems"), { withFileTypes: true }))
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
}

function parseStudyPlan(
  file: string,
  source: string,
  problemSlugs: ReadonlySet<string>,
): { plan?: LoadedStudyPlan; errors: string[] } {
  const lines = new LineCounter();
  const doc = parseDocument(source, { intAsBigInt: true, lineCounter: lines });
  if (doc.errors.length > 0) {
    return { errors: doc.errors.map((e) => `${file}: invalid YAML: ${e.message}`) };
  }
  const unsupported = subsetErrors(file, source, doc, lines);
  if (unsupported.length > 0) return { errors: unsupported };
  const parsed = studyPlanYamlSchema.safeParse(doc.toJS());
  if (!parsed.success) return { errors: fieldIssues(parsed.error) };

  const p = parsed.data;
  const errors: string[] = [];
  const stem = file.slice(0, -STUDY_PLAN_EXTENSION.length);
  if (p.slug !== stem) errors.push(`slug "${p.slug}" must equal the file name "${stem}"`);
  // Plan descriptions are rendered as Markdown, so they follow the lesson body's rules.
  const markdown = (text: string | undefined, where: string) =>
    markdownFieldProblems(text ?? "").forEach((problem) => errors.push(`${where}: ${problem}`));
  markdown(p.description, "description");
  p.sections.forEach((section, i) => markdown(section.description, `sections.${i}.description`));
  const seen = new Set<string>();
  p.sections.forEach((section, i) =>
    section.problems.forEach((slug, j) => {
      const at = `sections.${i}.problems.${j}`;
      if (!problemSlugs.has(slug)) errors.push(`${at}: unknown problem slug "${slug}"`);
      else if (seen.has(slug))
        errors.push(`${at}: problem "${slug}" appears more than once in the plan`);
      seen.add(slug);
    }),
  );
  if (errors.length > 0) return { errors };

  return {
    errors,
    plan: {
      slug: p.slug,
      title: p.title,
      description: p.description,
      isPremium: p.is_premium,
      position: p.position,
      contentHash: studyPlanHash(source),
      sections: p.sections.map((s) => ({
        title: s.title,
        description: s.description ?? null,
        problemSlugs: s.problems,
      })),
    },
  };
}

/**
 * Reads every `<contentDir>/study-plans/<slug>.yaml` and validates it against the content
 * format, including that each listed problem has a folder under `problems/`. A missing
 * `study-plans/` directory means no plans. Throws a ContentError listing every issue, or
 * returns all plans sorted by file name. Touches no database.
 */
export async function loadStudyPlansFromDisk(
  contentDir: string = defaultContentDir(),
): Promise<LoadedStudyPlan[]> {
  const plansDir = path.join(contentDir, STUDY_PLANS_DIR);
  let entries;
  try {
    entries = await readdir(plansDir, { withFileTypes: true });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }
  const problemSlugs = new Set(await problemFolders(contentDir));
  const issues: ContentIssue[] = [];
  const plans: LoadedStudyPlan[] = [];
  const visible = entries
    .filter((e) => !e.name.startsWith("."))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of visible) {
    const where = `${STUDY_PLANS_DIR}/${entry.name}`;
    if (!entry.isFile() || !entry.name.endsWith(STUDY_PLAN_EXTENSION)) {
      issues.push({ problem: where, message: "not a <slug>.yaml file" });
      continue;
    }
    // Normalise line endings so the content hash does not depend on git's checkout settings.
    const source = (await readFile(path.join(plansDir, entry.name), "utf8")).replace(/\r\n/g, "\n");
    const parsed = parseStudyPlan(entry.name, source, problemSlugs);
    issues.push(...parsed.errors.map((message) => ({ problem: where, message })));
    if (parsed.plan) plans.push(parsed.plan);
  }
  if (issues.length > 0) throw new ContentError(issues);
  return plans;
}

/**
 * A problem's notation must name entries in `notation/`, like a lesson's. Checked only here,
 * on the seed's path, because loadProblemsFromDisk alone does not read the notation files;
 * validate.py checks it on every run.
 */
function unknownProblemNotation(
  problems: LoadedProblem[],
  study: LoadedStudyContent,
): ContentIssue[] {
  const known = new Set(study.notation.map((n) => n.slug));
  return problems.flatMap((p) =>
    p.notationSlugs.flatMap((slug, j) =>
      known.has(slug)
        ? []
        : [{ problem: p.slug, message: `problem.yaml: notation.${j}: unknown notation slug "${slug}"` }],
    ),
  );
}

/** Every link to a problem in the loaded content, for unlinkedContestIssues. */
function problemLinks(
  problems: LoadedProblem[],
  studyPlans: LoadedStudyPlan[],
  study: LoadedStudyContent,
): ProblemLinks {
  return {
    studyPlans: studyPlans.map((plan) => ({
      slug: plan.slug,
      problemSlugs: [
        ...linkedProblems(plan.description),
        ...plan.sections.flatMap((section) => [
          ...section.problemSlugs,
          ...linkedProblems(section.description),
        ]),
      ],
    })),
    lessons: study.courses.flatMap((course) =>
      course.modules.flatMap((module) =>
        module.lessons.map((lesson) => ({
          label: `courses/${course.slug}/${module.slug}/${lesson.slug}.md`,
          problemSlugs: [...lesson.problemSlugs, ...linkedProblems(lesson.bodyMd)],
        })),
      ),
    ),
    problems: problems.map((p) => ({
      slug: p.slug,
      relatedSlugs: p.relatedSlugs,
      statementLinks: linkedProblems(p.statementMd),
    })),
  };
}

/**
 * Loads problems, study plans, the study section and contests together, so a seed reports
 * every issue in all of them before writing anything. Throws one ContentError holding all of
 * them.
 */
export async function loadContentFromDisk(
  contentDir: string = defaultContentDir(),
): Promise<LoadedContent> {
  const [problems, studyPlans, study, contests] = await Promise.allSettled([
    loadProblemsFromDisk(contentDir),
    loadStudyPlansFromDisk(contentDir),
    problemFolders(contentDir).then((slugs) =>
      loadStudyContentFromDisk(contentDir, new Set(slugs)),
    ),
    problemFolders(contentDir).then((slugs) => loadContestsFromDisk(contentDir, new Set(slugs))),
  ]);
  const issues: ContentIssue[] = [];
  for (const result of [problems, studyPlans, study, contests]) {
    if (result.status === "rejected") {
      if (!(result.reason instanceof ContentError)) throw result.reason;
      issues.push(...result.reason.issues);
    }
  }
  if (problems.status === "fulfilled" && study.status === "fulfilled") {
    issues.push(...unknownProblemNotation(problems.value, study.value));
  }
  if (issues.length === 0) {
    issues.push(
      ...unlinkedContestIssues(
        (contests as PromiseFulfilledResult<LoadedContest[]>).value,
        problemLinks(
          (problems as PromiseFulfilledResult<LoadedProblem[]>).value,
          (studyPlans as PromiseFulfilledResult<LoadedStudyPlan[]>).value,
          (study as PromiseFulfilledResult<LoadedStudyContent>).value,
        ),
        new Date(),
      ),
    );
  }
  if (issues.length > 0) throw new ContentError(issues);
  return {
    problems: (problems as PromiseFulfilledResult<LoadedProblem[]>).value,
    studyPlans: (studyPlans as PromiseFulfilledResult<LoadedStudyPlan[]>).value,
    ...(study as PromiseFulfilledResult<LoadedStudyContent>).value,
    contests: (contests as PromiseFulfilledResult<LoadedContest[]>).value,
  };
}
