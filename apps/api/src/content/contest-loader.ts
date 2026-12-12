// Reads and validates contests/<slug>.yaml as documented in content/README.md. It mirrors
// content/tools/contest_content.py rule for rule and message for message, and contests.test.ts
// runs both on the same broken files. Everything is validated before anything is returned.
import { createHash } from "node:crypto";
import path from "node:path";
import { ContentError, type ContentIssue, SYNC_FORMAT_VERSION } from "./format.js";
import {
  type Checker,
  checkKeys,
  checkMarkdownFields,
  checkSlug,
  checkTextFields,
  has,
  isInt,
  isMapping,
  Issues,
  type KeySpec,
  type Mapping,
  parseMappingFile,
  visible,
  YAML_SUFFIX,
} from "./study-loader.js";

export const CONTESTS_DIR = "contests";
const CONTEST_KEYS: KeySpec = {
  slug: true,
  title: true,
  summary: true,
  starts_at: true,
  ends_at: true,
  format: true,
  rated: true,
  problems: true,
};
const CONTEST_PROBLEM_KEYS: KeySpec = { label: true, slug: true, points: false };
export const CONTEST_FORMATS = ["icpc"] as const;
export const MAX_CONTEST_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
// Whole seconds in UTC, written with a Z, in this century: the one spelling both validators
// read identically, so a contest starts at the same instant whatever parses it.
const UTC_TIME_RE = /^20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$/;
const UTC_TIME_EXAMPLE = "2027-01-31T18:00:00Z";
const LABEL_RE = /^[A-Z]$/;

export type ContestFormat = (typeof CONTEST_FORMATS)[number];

export interface LoadedContestProblem {
  /** A to Z, unique in the contest. */
  label: string;
  slug: string;
  points: number | null;
}

export interface LoadedContest {
  slug: string;
  title: string;
  /** Markdown. */
  summary: string;
  startsAt: Date;
  endsAt: Date;
  format: ContestFormat;
  rated: boolean;
  /** sha256 of the contest file and the sync format version, used to skip unchanged contests. */
  contentHash: string;
  /** In contest order. */
  problems: LoadedContestProblem[];
}

/** sha256 over the sync format version and a contest file's text. */
export function contestHash(source: string, formatVersion = SYNC_FORMAT_VERSION): string {
  return createHash("sha256").update(`format ${formatVersion}\0contest\0${source}`).digest("hex");
}

/** The instant `value` names, or null unless it is a real time in the UTC_TIME_RE form. */
export function parseUtcTime(value: unknown): Date | null {
  if (typeof value !== "string" || !UTC_TIME_RE.test(value)) return null;
  const date = new Date(value);
  // Date rolls a day that does not exist (February 30) over into the next month.
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().replace(".000Z", "Z") === value ? date : null;
}

function checkWindow(c: Checker, meta: Mapping): void {
  const times: Record<string, Date | null> = {};
  for (const key of ["starts_at", "ends_at"]) {
    times[key] = parseUtcTime(meta[key]);
    c.check(times[key] !== null, `${key}: must be a UTC time such as "${UTC_TIME_EXAMPLE}"`);
  }
  const start = times.starts_at;
  const end = times.ends_at;
  if (!start || !end) return;
  if (c.check(end > start, "ends_at: must be after starts_at")) {
    c.check(
      end.getTime() - start.getTime() <= MAX_CONTEST_DAYS * DAY_MS,
      `ends_at: a contest may last at most ${MAX_CONTEST_DAYS} days`,
    );
  }
}

function checkProblems(
  c: Checker,
  problems: unknown,
  problemSlugs: ReadonlySet<string>,
  file: string,
  contestOf: Map<string, string>,
): void {
  if (!c.check(Array.isArray(problems), "problems: must be a list")) return;
  const entries = problems as unknown[];
  c.check(entries.length > 0, "problems: needs at least one problem");
  const labels = new Set<string>();
  const slugs = new Set<string>();
  entries.forEach((entry, i) => {
    const at = `problems.${i}`;
    if (!c.check(isMapping(entry), `${at}: must be a mapping`)) return;
    const e = entry as Mapping;
    checkKeys(c, e, CONTEST_PROBLEM_KEYS, `${at}.`);
    const label = e.label;
    const labelOk = typeof label === "string" && LABEL_RE.test(label);
    if (c.check(labelOk, `${at}.label: must be one capital letter, A to Z`)) {
      const l = label as string;
      c.check(!labels.has(l), `${at}.label: label "${l}" appears more than once`);
      labels.add(l);
    }
    const slug = e.slug;
    const slugOk = typeof slug === "string" && slug.length > 0;
    if (c.check(slugOk, `${at}.slug: must be a non-empty string`)) {
      const s = slug as string;
      if (c.check(problemSlugs.has(s), `${at}.slug: unknown problem slug "${s}"`)) {
        const once = !slugs.has(s);
        if (c.check(once, `${at}.slug: problem "${s}" appears more than once in the contest`)) {
          // A problem belongs to one contest: two would hide and reveal it on two schedules.
          if (!contestOf.has(s)) contestOf.set(s, file);
          const other = contestOf.get(s)!;
          c.check(other === file, `${at}.slug: problem "${s}" is already in ${other}`);
        }
        slugs.add(s);
      }
    }
    if (has(e, "points")) {
      c.check(isInt(e.points) && e.points >= 1n, `${at}.points: must be a positive integer`);
    }
  });
}

function buildContest(meta: Mapping, source: string): LoadedContest {
  return {
    slug: meta.slug as string,
    title: meta.title as string,
    summary: meta.summary as string,
    startsAt: parseUtcTime(meta.starts_at)!,
    endsAt: parseUtcTime(meta.ends_at)!,
    format: meta.format as ContestFormat,
    rated: meta.rated as boolean,
    contentHash: contestHash(source),
    problems: (meta.problems as Mapping[]).map((p) => ({
      label: p.label as string,
      slug: p.slug as string,
      points: has(p, "points") ? Number(p.points as bigint) : null,
    })),
  };
}

/**
 * Reads every `<contentDir>/contests/<slug>.yaml` and validates it, including that each listed
 * problem has a folder under `problems/` (`problemSlugs`). A missing `contests/` directory means
 * no contests. Throws a ContentError listing every issue, or returns all contests sorted by file
 * name. Touches no database.
 */
export async function loadContestsFromDisk(
  contentDir: string,
  problemSlugs: ReadonlySet<string>,
): Promise<LoadedContest[]> {
  const out = new Issues();
  const contests: LoadedContest[] = [];
  const contestOf = new Map<string, string>();
  const dir = path.join(contentDir, CONTESTS_DIR);
  for (const entry of await visible(dir)) {
    const label = `${CONTESTS_DIR}/${entry.name}`;
    const c = out.at(label);
    const isYaml = entry.kind === "file" && entry.name.endsWith(YAML_SUFFIX);
    if (!c.check(isYaml, "not a <slug>.yaml file")) continue;
    const parsed = await parseMappingFile(c, path.join(dir, entry.name));
    if (!parsed) continue;
    const { meta, source } = parsed;
    checkKeys(c, meta, CONTEST_KEYS, "");
    checkSlug(c, meta, entry.name.slice(0, -YAML_SUFFIX.length), "file name");
    checkTextFields(c, meta, ["title", "summary"]);
    checkMarkdownFields(c, meta, ["summary"]);
    checkWindow(c, meta);
    c.check(
      (CONTEST_FORMATS as readonly unknown[]).includes(meta.format),
      `format: must be one of ${CONTEST_FORMATS.join(", ")}`,
    );
    c.check(typeof meta.rated === "boolean", "rated: must be true or false");
    checkProblems(c, meta.problems, problemSlugs, label, contestOf);
    if (c.errors.length === 0) contests.push(buildContest(meta, source));
  }
  const issues = out.list();
  if (issues.length > 0) throw new ContentError(issues);
  return contests;
}

// A Markdown link to a problem page, as lesson bodies, statements and plan descriptions write it.
const PROBLEM_LINK_RE = /\]\(\/problems\/([a-z0-9]+(?:-[a-z0-9]+)*)/g;

/** Problem slugs a Markdown text links to with ](/problems/<slug>. */
export function linkedProblems(text: string | null): string[] {
  return text === null ? [] : [...text.matchAll(PROBLEM_LINK_RE)].map((m) => m[1]!);
}

/** Where each problem is linked from, the way problem_referencers in contest_content.py reads it. */
export interface ProblemLinks {
  /** Each plan's listed problems and the problems its descriptions link to. */
  studyPlans: { slug: string; problemSlugs: string[] }[];
  /** `courses/<course>/<module>/<lesson>.md` with its practice problems and body links. */
  lessons: { label: string; problemSlugs: string[] }[];
  problems: { slug: string; relatedSlugs: string[]; statementLinks: string[] }[];
}

/**
 * A contest still to start hides its problems, so nothing may link to them until then: no
 * study plan, lesson practice list or other problem's `related`, and no Markdown link to
 * `/problems/<slug>` in a plan description, lesson body or problem statement. Checked against the loaded
 * content once everything else is valid; `now` is the time of the check.
 */
export function unlinkedContestIssues(
  contests: LoadedContest[],
  links: ProblemLinks,
  now: Date,
): ContentIssue[] {
  const refs = new Map<string, Set<string>>();
  const add = (slugs: string[], label: string) => {
    for (const slug of slugs) refs.set(slug, (refs.get(slug) ?? new Set()).add(label));
  };
  for (const plan of links.studyPlans) {
    add(plan.problemSlugs, `study-plans/${plan.slug}${YAML_SUFFIX}`);
  }
  for (const lesson of links.lessons) add(lesson.problemSlugs, lesson.label);
  for (const p of links.problems) {
    add(p.relatedSlugs, `problems/${p.slug}/problem.yaml`);
    add(p.statementLinks, `problems/${p.slug}/statement.md`);
  }
  return contests
    .filter((contest) => contest.startsAt > now)
    .flatMap((contest) =>
      contest.problems.flatMap((p, i) =>
        [...(refs.get(p.slug) ?? [])].sort().map((label) => ({
          problem: `${CONTESTS_DIR}/${contest.slug}${YAML_SUFFIX}`,
          message:
            `problems.${i}.slug: problem "${p.slug}" is in a contest that has not started, ` +
            `so ${label} may not link to it`,
        })),
      ),
    );
}
