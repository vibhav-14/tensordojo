// Reads and validates problem folders as documented in content/README.md.
// Everything is validated before anything is returned, so a sync never starts
// from a partially valid content tree.
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";
import { z } from "zod";
import type { FunctionMetadata, JsonValue } from "../db/schema/index.js";

/** The repo's `content/` directory; the same relative path from `src/content` and `dist/content`. */
export const DEFAULT_CONTENT_DIR = fileURLToPath(new URL("../../../../content", import.meta.url));

/** The content directory (the one holding `problems/`), overridable with `CONTENT_DIR`. */
export function defaultContentDir(): string {
  return process.env.CONTENT_DIR || DEFAULT_CONTENT_DIR;
}

/**
 * Hashed into every content_hash. Bump it whenever the mapping from content files to
 * database rows changes, so the next sync rewrites every problem instead of skipping
 * the ones whose files did not change.
 */
export const SYNC_FORMAT_VERSION = 1;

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
  /** sha256 of the problem's five source files, used to skip unchanged problems on sync. */
  contentHash: string;
  testCases: LoadedTestCase[];
}

export interface ContentIssue {
  problem: string;
  message: string;
}

/** Thrown when any problem is malformed; lists every issue by problem and field. */
export class ContentError extends Error {
  override name = "ContentError";
  constructor(readonly issues: ContentIssue[]) {
    super(`Invalid content:\n${issues.map((i) => `  ${i.problem}: ${i.message}`).join("\n")}`);
  }
}

function zodIssues(file: string, error: z.ZodError): string[] {
  return error.issues.map((i) => {
    const field = i.path.length > 0 ? `${i.path.join(".")}: ` : "";
    return `${file}: ${field}${i.message}`;
  });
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
  const folders = (await readdir(problemsDir, { withFileTypes: true }))
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();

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
