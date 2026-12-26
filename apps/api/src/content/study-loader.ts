// Reads and validates the study section (labs, notation, courses with their modules and
// lessons, roadmaps) as documented in content/README.md. It mirrors
// content/tools/study_content.py rule for rule and message for message, and study.test.ts
// runs both on the same broken files. Everything is validated before anything is returned.
import { createHash } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import {
  READING_KINDS,
  READING_LEVELS,
  type ReadingDto,
  type ReadingKind,
  type ReadingLevel,
} from "@tensordojo/shared";
import { LineCounter, parseDocument } from "yaml";
import { ContentError, type ContentIssue, subsetErrors, SYNC_FORMAT_VERSION } from "./format.js";

const LABS_DIR = "labs";
const LABS_FILE = "labs.yaml";
const NOTATION_DIR = "notation";
const COURSES_DIR = "courses";
const COURSE_FILE = "course.yaml";
const MODULE_FILE = "module.yaml";
const ROADMAPS_DIR = "roadmaps";
export const YAML_SUFFIX = ".yaml";
const LESSON_SUFFIX = ".md";
const FRONT_MATTER_FENCE = "---";

export type KeySpec = Record<string, boolean>;
const LAB_KEYS: KeySpec = { key: true, title: true, summary: true, category: true, position: true };
const NOTATION_KEYS: KeySpec = {
  slug: true,
  symbol_latex: true,
  reading: true,
  meaning: true,
  example_latex: false,
  position: true,
};
const COURSE_KEYS: KeySpec = {
  slug: true,
  title: true,
  summary: true,
  section: true,
  position: true,
  modules: true,
};
const MODULE_KEYS: KeySpec = { slug: true, title: true, summary: true, lessons: true };
const LESSON_KEYS: KeySpec = {
  slug: true,
  title: true,
  summary: true,
  estimated_minutes: true,
  prerequisites: false,
  problems: false,
  labs: false,
  notation: false,
  readings: false,
};
const READING_KEYS: KeySpec = {
  kind: true,
  title: true,
  authors: true,
  year: true,
  where: true,
  url: false,
  level: true,
  why: true,
};
const CHECK_KEYS: KeySpec = {
  question: true,
  choices: false,
  answer: true,
  accept: false,
  explanation: true,
};
const ROADMAP_KEYS: KeySpec = {
  slug: true,
  title: true,
  summary: true,
  section: true,
  position: true,
  steps: true,
};
const STEP_KEYS: KeySpec = { title: true, description: true, lessons: true };
const COURSE_SECTIONS = ["learn", "build"] as const;
const ROADMAP_SECTIONS = ["learn", "build", "both"] as const;
const MIN_MINUTES = 1;
const MAX_MINUTES = 120;
const MIN_CHOICES = 2;
const MAX_CHOICES = 6;
const MAX_SHORT_ANSWER = 100;
const MAX_ACCEPTED = 10;
const MAX_POSITION = 1_000_000;
const MAX_READINGS = 8;
const MAX_READING_TEXT = 200;
const MIN_AUTHORS = 1;
const MAX_AUTHORS = 20;
const MAX_AUTHOR = 100;
const MIN_YEAR = 1700;
const MAX_YEAR = 2100;
const MAX_URL = 500;

const SLUG = "[a-z0-9]+(?:-[a-z0-9]+)*";
const KEBAB_RE = new RegExp(`^${SLUG}$`);
const LESSON_REF_RE = new RegExp(`^${SLUG}(?:/${SLUG})?$`);
const FULL_REF_RE = new RegExp(`^${SLUG}/${SLUG}$`);
const LAB_LINE_RE = new RegExp(`^key: *(${SLUG})$`);
const FENCE_RE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
// Raw HTML is any "<" followed by a tag name, "/", "!" or "?", outside code and maths, except
// the "<" that opens an angle-bracket link destination right after "](".
const HTML_RE = /(?<!\]\()<[A-Za-z/!?]/;
// Code spans and maths never cross a blank line, so a stray delimiter cannot blank later
// paragraphs. A code span closes on a backtick run of exactly its opening length.
const CODE_SPAN_RE = /(?<![`\\])(`+)(?!`)(?:(?!\n[ \t]*\n)[\s\S])*?(?<!`)\1(?!`)/g;
const DISPLAY_MATH_RE = /\$\$(?:(?!\n[ \t]*\n)[\s\S])*?\$\$/g;
// Inline maths is stricter than any renderer: the opening "$" is not followed by a space, the
// closing "$" is not preceded by a space or followed by a digit, so "$5 ... $6" is not maths.
const INLINE_MATH_RE = /(?<![\\$])\$(?![\s$])(?:[^$\n]*?[^\s\\$])?\$(?![\d$])/g;
const IMAGE_RE = /(?<!\\)!\[/;
const LINK_RE = /\]\(\s*(<[^>\n]*>|[^\s)]*)/g;
const REFERENCE_RE = /^ {0,3}\[[^\]\n]+\]:[ \t]*(<[^>\n]*>|\S+)/;
const ALLOWED_SCHEME_RE = /^(?:https?|mailto):/i;
// An https URL of a dotted host, an optional port, and RFC 3986 characters only, so no
// whitespace, quotes, angle brackets or backslashes; ASCII classes read the same in Python and JS.
const HTTPS_URL_RE =
  /^https:\/\/[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+(?::[0-9]{1,5})?(?:[/?#][A-Za-z0-9\-._~:/?#[\]@!$&'()*+,;=%]*)?$/;
// Every character that either Python's split() or JS's \s takes for whitespace, spelt out in
// both validators because the two sets differ (U+0085, U+001C to U+001F and U+FEFF).
const WHITESPACE_RE =
  // eslint-disable-next-line no-control-regex
  /[\t-\r\x1c-\x20\x85\xa0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]+/;
// What reading text may not hold: control characters (jsonb cannot store U+0000), lone
// surrogates, any space but U+0020, and invisible or direction-changing characters.
const BAD_TEXT_CHAR_RE =
  // eslint-disable-next-line no-control-regex
  /[\x00-\x1f\x7f-\xa0\xad\u061c\u1680\u2000-\u200b\u200e\u200f\u2028-\u202f\u205f\u2060\u2066-\u2069\u3000\ufeff\ud800-\udfff]/u;
// Markup a reader would see as typed, since reading text is shown as plain text: an HTML tag or
// comment, a Markdown link, or maths ("P<NP?" and "$5 or $6" are none of these).
const MARKUP_RE =
  /<(?:\/?[A-Za-z]|!--)[^<>]*>|\]\(|\$\$|(?<![\\$])\$(?![ $])(?:[^$]*[^ \\$])?\$(?![0-9$])/;

export type StudySectionValue = (typeof COURSE_SECTIONS)[number];
export type RoadmapSectionValue = (typeof ROADMAP_SECTIONS)[number];
/** A further reading a lesson recommends, exactly as the API serves it. */
export type LoadedReading = ReadingDto;

/** A lesson named by its course and its slug, unique across the study section. */
export interface LessonRef {
  courseSlug: string;
  slug: string;
}

export interface LoadedLab {
  key: string;
  title: string;
  summary: string;
  category: string;
  position: number;
  contentHash: string;
}

export interface LoadedNotation {
  slug: string;
  symbolLatex: string;
  reading: string;
  meaningMd: string;
  exampleLatex: string | null;
  /** The file stem: `notation/<category>.yaml`. */
  category: string;
  position: number;
  contentHash: string;
}

export interface LoadedLesson {
  slug: string;
  title: string;
  summary: string;
  /** The Markdown after the front matter. */
  bodyMd: string;
  estimatedMinutes: number;
  /** Position in its module. */
  position: number;
  prerequisites: LessonRef[];
  problemSlugs: string[];
  labKeys: string[];
  notationSlugs: string[];
  readings: LoadedReading[];
  /** sha256 of the file, its course, module and position, and the sync format version. */
  contentHash: string;
}

export interface LoadedCourseModule {
  slug: string;
  title: string;
  summary: string;
  /** Position in its course. */
  position: number;
  lessons: LoadedLesson[];
}

export interface LoadedCourse {
  slug: string;
  title: string;
  summary: string;
  section: StudySectionValue;
  position: number;
  /** sha256 of course.yaml and every module.yaml, so it changes when modules do. */
  contentHash: string;
  modules: LoadedCourseModule[];
}

export interface LoadedRoadmapStep {
  title: string;
  description: string;
  lessons: LessonRef[];
}

export interface LoadedRoadmap {
  slug: string;
  title: string;
  summary: string;
  section: RoadmapSectionValue;
  position: number;
  contentHash: string;
  steps: LoadedRoadmapStep[];
}

export interface LoadedStudyContent {
  labs: LoadedLab[];
  notation: LoadedNotation[];
  courses: LoadedCourse[];
  roadmaps: LoadedRoadmap[];
}

export type Mapping = Record<string, unknown>;

export class Checker {
  readonly errors: string[] = [];
  check(ok: boolean, message: string): boolean {
    if (!ok) this.errors.push(message);
    return ok;
  }
}

/** One Checker per content file label, in the order the files were visited. */
export class Issues {
  private readonly byLabel = new Map<string, Checker>();
  at(label: string): Checker {
    let checker = this.byLabel.get(label);
    if (!checker) {
      checker = new Checker();
      this.byLabel.set(label, checker);
    }
    return checker;
  }
  list(): ContentIssue[] {
    return [...this.byLabel].flatMap(([problem, c]) =>
      c.errors.map((message) => ({ problem, message })),
    );
  }
}

export const isMapping = (v: unknown): v is Mapping =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === "string" && v.length > 0;
// YAML is parsed with integers as BigInt, so `1.0` (a float to YAML) is not an integer.
export const isInt = (v: unknown): v is bigint => typeof v === "bigint";
const isPosition = (v: unknown): v is bigint => isInt(v) && v >= 0n && v <= BigInt(MAX_POSITION);
const isShortAnswer = (v: unknown): v is string => isText(v) && [...v].length <= MAX_SHORT_ANSWER;

/** How a free-response answer is compared: trimmed, inner whitespace collapsed, lower-cased. */
function normalizeAnswer(text: string): string {
  return text.split(WHITESPACE_RE).filter(Boolean).join(" ").toLowerCase();
}

/**
 * http(s) and mailto URLs, #anchors and relative paths. A relative path may not hide a scheme
 * behind an entity or a backslash escape before its first "/", "?" or "#".
 */
function linkDestinationOk(destination: string): boolean {
  let d = destination;
  if (d.startsWith("<") && d.endsWith(">")) d = d.slice(1, -1);
  if (d.startsWith("#") || ALLOWED_SCHEME_RE.test(d)) return true;
  if (d.startsWith("//")) return false;
  const head = d.split(/[/?#]/, 1)[0]!;
  return ![":", "&", "\\"].some((ch) => head.includes(ch));
}
const isKebab = (v: unknown): v is string => typeof v === "string" && KEBAB_RE.test(v);
export const has = (m: object, key: string) => Object.hasOwn(m, key);

function sha256(...parts: (string | number)[]): string {
  const hash = createHash("sha256");
  for (const part of parts) hash.update(`${part}\0`);
  return hash.digest("hex");
}

type EntryKind = "dir" | "file" | "other";

async function kindOf(target: string): Promise<EntryKind | null> {
  try {
    const s = await stat(target);
    return s.isDirectory() ? "dir" : s.isFile() ? "file" : "other";
  } catch {
    return null;
  }
}

/** Non-hidden entries of a directory with their kind, sorted; none when it does not exist. */
export async function visible(dir: string): Promise<{ name: string; kind: EntryKind | null }[]> {
  let names: string[];
  try {
    names = await readdir(dir);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }
  const shown = names
    .filter((n) => !n.startsWith("."))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return Promise.all(
    shown.map(async (name) => ({ name, kind: await kindOf(path.join(dir, name)) })),
  );
}

/**
 * Reads a study file and checks validate.py's text format rules on it: UTF-8, no byte order
 * mark, LF line endings, no trailing whitespace, exactly one trailing newline. Returns the text
 * with line endings normalised, so the other checks still run on a file that breaks them.
 */
async function readText(c: Checker, file: string): Promise<string> {
  const name = path.basename(file);
  const raw = await readFile(file);
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(raw);
  } catch {
    c.check(false, `${name}: not valid UTF-8`);
    text = raw.toString("utf8");
  }
  c.check(!text.startsWith("﻿"), `${name}: remove the byte order mark`);
  c.check(!text.includes("\r"), `${name}: use LF line endings`);
  c.check(
    text.endsWith("\n") && !text.endsWith("\n\n"),
    `${name}: must end with exactly one newline`,
  );
  const trailing = text.split("\n").flatMap((line, i) => (line !== line.trimEnd() ? [i + 1] : []));
  c.check(
    trailing.length === 0,
    `${name}: trailing whitespace on line(s) [${trailing.slice(0, 5).join(", ")}]`,
  );
  return text.replace(/\r\n?/g, "\n");
}

/** Parses YAML as validate.py's subset parser would; `prefix` starts every error message. */
function parseYamlSubset(
  c: Checker,
  prefix: string,
  source: string,
): { ok: true; value: unknown } | { ok: false } {
  const lines = new LineCounter();
  const doc = parseDocument(source, { intAsBigInt: true, lineCounter: lines });
  if (doc.errors.length > 0) {
    // A YAML-only escape such as "\i" is a parse error here but a subset error to validate.py;
    // report it in validate.py's words when that is the cause.
    const unsupported = subsetErrors(prefix, source, doc, lines);
    const messages =
      unsupported.length > 0
        ? unsupported
        : doc.errors.map((e) => `${prefix}: invalid YAML: ${e.message}`);
    for (const message of messages) c.check(false, message);
    return { ok: false };
  }
  if (doc.contents === null) {
    c.check(false, `${prefix}: file is empty`);
    return { ok: false };
  }
  const unsupported = subsetErrors(prefix, source, doc, lines);
  for (const message of unsupported) c.check(false, message);
  return unsupported.length > 0 ? { ok: false } : { ok: true, value: doc.toJS() };
}

export function checkKeys(c: Checker, m: Mapping, spec: KeySpec, at: string): void {
  for (const [key, required] of Object.entries(spec)) {
    if (required) c.check(has(m, key), `${at}${key}: is required`);
  }
  const where = at ? `${at.replace(/\.+$/, "")}: ` : "";
  for (const key of Object.keys(m)) c.check(has(spec, key), `${where}unknown key "${key}"`);
}

export function checkSlug(c: Checker, m: Mapping, expected: string, what: string): void {
  c.check(isKebab(m.slug), "slug: must be kebab-case");
  if (typeof m.slug === "string") {
    c.check(m.slug === expected, `slug "${m.slug}" must equal the ${what} "${expected}"`);
  }
}

export function checkTextFields(c: Checker, m: Mapping, keys: string[], at = ""): void {
  for (const key of keys) c.check(isText(m[key]), `${at}${key}: must be a non-empty string`);
}

/** The lesson body's Markdown rules, for text fields the web app renders as Markdown. */
export function checkMarkdownFields(c: Checker, m: Mapping, keys: string[], at = ""): void {
  for (const key of keys) {
    const value = m[key];
    if (typeof value === "string") checkMarkdownText(c, value, `${at}${key}`);
  }
}

function checkMarkdownText(c: Checker, text: string, where: string): void {
  for (const problem of markdownFieldProblems(text)) c.check(false, `${where}: ${problem}`);
}

/** The body's Markdown problems in one text field, each once and without line numbers. */
export function markdownFieldProblems(text: string): string[] {
  return [...new Set([...markdownProblems(text, "use Markdown")].map(([, p]) => p))];
}

function checkPosition(c: Checker, m: Mapping, at = ""): void {
  c.check(isPosition(m.position), `${at}position: must be an integer from 0 to ${MAX_POSITION}`);
}

async function parseListFile(c: Checker, file: string, what: string): Promise<unknown[] | null> {
  const parsed = parseYamlSubset(c, path.basename(file), await readText(c, file));
  if (!parsed.ok || !c.check(Array.isArray(parsed.value), `top level must be a list of ${what}`)) {
    return null;
  }
  const data = parsed.value as unknown[];
  c.check(data.length > 0, "needs at least one entry");
  return data;
}

export async function parseMappingFile(
  c: Checker,
  file: string,
): Promise<{ meta: Mapping; source: string } | null> {
  const source = await readText(c, file);
  const parsed = parseYamlSubset(c, path.basename(file), source);
  if (!parsed.ok || !c.check(isMapping(parsed.value), "top level must be a mapping")) return null;
  return { meta: parsed.value as Mapping, source };
}

// ---------------------------------------------------------------------------
// Labs and notation
// ---------------------------------------------------------------------------

async function validateLabs(root: string, out: Issues): Promise<Mapping[]> {
  const base = path.join(root, LABS_DIR);
  for (const entry of await visible(base)) {
    if (entry.name !== LABS_FILE || entry.kind !== "file") {
      out
        .at(`${LABS_DIR}/${entry.name}`)
        .check(false, `unexpected entry; list every lab in ${LABS_DIR}/${LABS_FILE}`);
    }
  }
  const file = path.join(base, LABS_FILE);
  if ((await kindOf(file)) !== "file") return [];
  const c = out.at(`${LABS_DIR}/${LABS_FILE}`);
  const entries = (await parseListFile(c, file, "labs")) ?? [];
  const keys: string[] = [];
  const labs: Mapping[] = [];
  entries.forEach((entry, i) => {
    if (!c.check(isMapping(entry), `${i}: must be a mapping`)) return;
    const e = entry as Mapping;
    labs.push(e);
    checkKeys(c, e, LAB_KEYS, `${i}.`);
    if (c.check(isKebab(e.key), `${i}.key: must be kebab-case`)) {
      c.check(!keys.includes(e.key as string), `${i}.key: duplicate lab key "${e.key as string}"`);
    }
    if (typeof e.key === "string") keys.push(e.key);
    checkTextFields(c, e, ["title", "summary"], `${i}.`);
    checkMarkdownFields(c, e, ["summary"], `${i}.`);
    c.check(isKebab(e.category), `${i}.category: must be kebab-case`);
    checkPosition(c, e, `${i}.`);
  });
  return labs;
}

async function validateNotation(
  root: string,
  out: Issues,
): Promise<{ category: string; entry: Mapping }[]> {
  const slugs: string[] = [];
  const all: { category: string; entry: Mapping }[] = [];
  for (const file of await visible(path.join(root, NOTATION_DIR))) {
    const c = out.at(`${NOTATION_DIR}/${file.name}`);
    const stem = file.name.slice(0, -YAML_SUFFIX.length);
    const nameOk = file.name.endsWith(YAML_SUFFIX) && KEBAB_RE.test(stem);
    if (!c.check(file.kind === "file" && nameOk, "not a <category>.yaml file")) continue;
    const items = await parseListFile(
      c,
      path.join(root, NOTATION_DIR, file.name),
      "notation entries",
    );
    (items ?? []).forEach((item, i) => {
      if (!c.check(isMapping(item), `${i}: must be a mapping`)) return;
      const e = item as Mapping;
      all.push({ category: stem, entry: e });
      checkKeys(c, e, NOTATION_KEYS, `${i}.`);
      if (c.check(isKebab(e.slug), `${i}.slug: must be kebab-case`)) {
        const slug = e.slug as string;
        c.check(!slugs.includes(slug), `${i}.slug: duplicate notation slug "${slug}"`);
      }
      if (typeof e.slug === "string") slugs.push(e.slug);
      checkTextFields(c, e, ["symbol_latex", "reading", "meaning"], `${i}.`);
      checkMarkdownFields(c, e, ["meaning"], `${i}.`);
      if (has(e, "example_latex")) {
        c.check(isText(e.example_latex), `${i}.example_latex: must be a non-empty string`);
      }
      checkPosition(c, e, `${i}.`);
    });
  }
  return all;
}

// ---------------------------------------------------------------------------
// Courses: structure first, so lessons can reference any lesson file that exists
// ---------------------------------------------------------------------------

interface LessonFile {
  course: string;
  module: string;
  slug: string;
  file: string;
  label: string;
  key: string;
}

interface ModuleScan {
  slug: string;
  meta: Mapping;
  source: string;
  lessons: LessonFile[];
}

interface CourseScan {
  slug: string;
  meta: Mapping;
  source: string;
  modules: ModuleScan[];
}

interface Scan {
  courses: CourseScan[];
  lessons: LessonFile[];
}

/** The valid, distinct slugs of a course's modules or a module's lessons, in order. */
async function listedSlugs(
  c: Checker,
  meta: Mapping,
  key: string,
  what: string,
  missing: (slug: string) => Promise<string | null>,
): Promise<string[]> {
  const value = meta[key];
  if (!c.check(Array.isArray(value), `${key}: must be a list of ${what} slugs`)) return [];
  const items = value as unknown[];
  c.check(items.length > 0, `${key}: needs at least one ${what}`);
  const listed: string[] = [];
  for (const [j, slug] of items.entries()) {
    const at = `${key}.${j}`;
    if (!c.check(isKebab(slug), `${at}: must be kebab-case`)) continue;
    const s = slug as string;
    if (!c.check(!listed.includes(s), `${at}: ${what} "${s}" is listed more than once`)) continue;
    listed.push(s);
    const reason = await missing(s);
    c.check(reason === null, `${at}: ${reason}`);
  }
  return listed;
}

async function scanCourses(root: string, out: Issues): Promise<Scan> {
  const scan: Scan = { courses: [], lessons: [] };
  const base = path.join(root, COURSES_DIR);
  for (const entry of await visible(base)) {
    const label = `${COURSES_DIR}/${entry.name}`;
    const dir = path.join(base, entry.name);
    if (entry.kind !== "dir") {
      out.at(label).check(false, "not a course directory");
      continue;
    }
    if ((await kindOf(path.join(dir, COURSE_FILE))) !== "file") {
      out.at(label).check(false, `missing ${COURSE_FILE}`);
      continue;
    }
    const c = out.at(`${label}/${COURSE_FILE}`);
    const parsed = await parseMappingFile(c, path.join(dir, COURSE_FILE));
    if (!parsed) continue;
    const { meta } = parsed;
    checkKeys(c, meta, COURSE_KEYS, "");
    checkSlug(c, meta, entry.name, "folder name");
    checkTextFields(c, meta, ["title", "summary"]);
    checkMarkdownFields(c, meta, ["summary"]);
    c.check(
      (COURSE_SECTIONS as readonly unknown[]).includes(meta.section),
      `section: must be one of ${COURSE_SECTIONS.join(", ")}`,
    );
    checkPosition(c, meta);
    const modules = await listedSlugs(c, meta, "modules", "module", async (m) =>
      (await kindOf(path.join(dir, m))) === "dir" ? null : `missing module directory "${m}"`,
    );
    for (const child of await visible(dir)) {
      if (child.name === COURSE_FILE) continue;
      if (child.kind === "dir") {
        c.check(
          modules.includes(child.name),
          `orphan module directory "${child.name}" is not listed in modules`,
        );
      } else {
        c.check(false, `unexpected file "${child.name}"`);
      }
    }
    const course: CourseScan = { slug: entry.name, meta, source: parsed.source, modules: [] };
    scan.courses.push(course);
    const courseLessons = new Map<string, string>();
    for (const module of modules) {
      if ((await kindOf(path.join(dir, module))) === "dir") {
        await scanModule(out, root, course, module, courseLessons, scan);
      }
    }
  }
  return scan;
}

async function scanModule(
  out: Issues,
  root: string,
  course: CourseScan,
  module: string,
  courseLessons: Map<string, string>,
  scan: Scan,
): Promise<void> {
  const label = `${COURSES_DIR}/${course.slug}/${module}`;
  const dir = path.join(root, COURSES_DIR, course.slug, module);
  if ((await kindOf(path.join(dir, MODULE_FILE))) !== "file") {
    out.at(label).check(false, `missing ${MODULE_FILE}`);
    return;
  }
  const c = out.at(`${label}/${MODULE_FILE}`);
  const parsed = await parseMappingFile(c, path.join(dir, MODULE_FILE));
  if (!parsed) return;
  const { meta } = parsed;
  checkKeys(c, meta, MODULE_KEYS, "");
  checkSlug(c, meta, module, "folder name");
  checkTextFields(c, meta, ["title", "summary"]);
  checkMarkdownFields(c, meta, ["summary"]);
  const lessons = await listedSlugs(c, meta, "lessons", "lesson", async (s) =>
    (await kindOf(path.join(dir, `${s}${LESSON_SUFFIX}`))) === "file"
      ? null
      : `missing lesson file "${s}${LESSON_SUFFIX}"`,
  );
  const raw = Array.isArray(meta.lessons) ? (meta.lessons as unknown[]) : [];
  raw.forEach((slug, j) => {
    if (typeof slug === "string" && lessons.includes(slug) && courseLessons.has(slug)) {
      c.check(
        false,
        `lessons.${j}: lesson "${slug}" is already in module "${courseLessons.get(slug)}"; ` +
          "lesson slugs are unique per course",
      );
    }
  });
  for (const child of await visible(dir)) {
    if (child.name === MODULE_FILE) continue;
    if (child.kind === "file" && child.name.endsWith(LESSON_SUFFIX)) {
      const stem = child.name.slice(0, -LESSON_SUFFIX.length);
      c.check(
        lessons.includes(stem),
        `orphan lesson file "${child.name}" is not listed in lessons`,
      );
    } else {
      c.check(false, `unexpected entry "${child.name}"`);
    }
  }
  const scanned: ModuleScan = { slug: module, meta, source: parsed.source, lessons: [] };
  course.modules.push(scanned);
  for (const slug of lessons) {
    const file = path.join(dir, `${slug}${LESSON_SUFFIX}`);
    if (courseLessons.has(slug) || (await kindOf(file)) !== "file") continue;
    courseLessons.set(slug, module);
    const lesson: LessonFile = {
      course: course.slug,
      module,
      slug,
      file,
      label: `${label}/${slug}${LESSON_SUFFIX}`,
      key: `${course.slug}/${slug}`,
    };
    scanned.lessons.push(lesson);
    scan.lessons.push(lesson);
  }
}

// ---------------------------------------------------------------------------
// Lessons
// ---------------------------------------------------------------------------

interface Known {
  lessons: ReadonlySet<string>;
  problems: ReadonlySet<string>;
  labs: ReadonlySet<string>;
  notation: ReadonlySet<string>;
}

interface ParsedLesson {
  meta: Mapping;
  source: string;
  body: string[];
  /** Resolved `course/lesson` keys, in the order the front matter lists them. */
  prerequisites: string[];
  /** The well-formed readings, for the checks across lessons. */
  readings: CitedReading[];
}

/** A reading and where its lesson lists it, such as `readings.0`. */
interface CitedReading {
  at: string;
  reading: LoadedReading;
}

async function validateLesson(
  c: Checker,
  lesson: LessonFile,
  known: Known,
): Promise<ParsedLesson | null> {
  const source = await readText(c, lesson.file);
  const lines = source.split("\n");
  if (!c.check(lines[0] === FRONT_MATTER_FENCE, 'must start with a "---" front matter line')) {
    return null;
  }
  const end = lines.indexOf(FRONT_MATTER_FENCE, 1);
  if (!c.check(end !== -1, 'front matter is never closed with a "---" line')) return null;
  // The leading newline keeps the parser's line numbers equal to the file's.
  const parsed = parseYamlSubset(
    c,
    path.basename(lesson.file),
    `\n${lines.slice(1, end).join("\n")}`,
  );
  if (!parsed.ok) return null;
  if (!c.check(isMapping(parsed.value), "front matter must be a mapping")) return null;
  const meta = parsed.value as Mapping;

  checkKeys(c, meta, LESSON_KEYS, "");
  checkSlug(c, meta, lesson.slug, "file name");
  checkTextFields(c, meta, ["title", "summary"]);
  checkMarkdownFields(c, meta, ["summary"]);
  const minutes = meta.estimated_minutes;
  c.check(
    isInt(minutes) && minutes >= BigInt(MIN_MINUTES) && minutes <= BigInt(MAX_MINUTES),
    `estimated_minutes: must be an integer from ${MIN_MINUTES} to ${MAX_MINUTES}`,
  );
  const value = (key: string) => (has(meta, key) ? meta[key] : []);
  const prerequisites = checkPrerequisites(c, value("prerequisites"), lesson, known.lessons);
  checkRefs(c, value("problems"), "problems", known.problems, "unknown problem slug");
  const labs = checkRefs(c, value("labs"), "labs", known.labs, "unknown lab key");
  checkRefs(c, value("notation"), "notation", known.notation, "unknown notation slug");
  const readings = checkReadings(c, value("readings"));
  const body = lines.slice(end + 1);
  checkBody(c, body, end + 2, labs);
  return { meta, source, body, prerequisites, readings };
}

function checkPrerequisites(
  c: Checker,
  value: unknown,
  lesson: LessonFile,
  known: ReadonlySet<string>,
): string[] {
  if (!c.check(Array.isArray(value), "prerequisites: must be a list")) return [];
  const resolved: string[] = [];
  for (const [j, ref] of (value as unknown[]).entries()) {
    const at = `prerequisites.${j}`;
    const ok = typeof ref === "string" && LESSON_REF_RE.test(ref);
    if (!c.check(ok, `${at}: must be "course/lesson" or a lesson slug of this course`)) continue;
    const r = ref as string;
    const key = r.includes("/") ? r : `${lesson.course}/${r}`;
    if (!c.check(known.has(key), `${at}: unknown lesson "${key}"`)) continue;
    if (!c.check(key !== lesson.key, `${at}: a lesson cannot be its own prerequisite`)) continue;
    if (!c.check(!resolved.includes(key), `${at}: lesson "${key}" is listed more than once`)) {
      continue;
    }
    resolved.push(key);
  }
  return resolved;
}

function checkRefs(
  c: Checker,
  value: unknown,
  key: string,
  known: ReadonlySet<string>,
  unknown: string,
): string[] {
  if (!c.check(Array.isArray(value), `${key}: must be a list`)) return [];
  const seen: string[] = [];
  for (const [j, ref] of (value as unknown[]).entries()) {
    const ok = typeof ref === "string" && known.has(ref);
    if (!c.check(ok, `${key}.${j}: ${unknown} "${String(ref)}"`)) continue;
    const r = ref as string;
    if (!c.check(!seen.includes(r), `${key}.${j}: "${r}" is listed more than once`)) continue;
    seen.push(r);
  }
  return seen;
}

/**
 * The lesson's further readings: at most MAX_READINGS, each a distinct, well-formed work.
 * Returns the ones without errors.
 */
function checkReadings(c: Checker, value: unknown): CitedReading[] {
  if (!c.check(Array.isArray(value), "readings: must be a list")) return [];
  const sound: CitedReading[] = [];
  const items = value as unknown[];
  c.check(
    items.length <= MAX_READINGS,
    `readings: a lesson may list at most ${MAX_READINGS} readings`,
  );
  const seen = new Map<string, number>();
  for (const [i, item] of items.entries()) {
    const at = `readings.${i}`;
    const errorsBefore = c.errors.length;
    if (!c.check(isMapping(item), `${at}: must be a mapping`)) continue;
    const m = item as Mapping;
    checkKeys(c, m, READING_KEYS, `${at}.`);
    const kindOk = (READING_KINDS as readonly unknown[]).includes(m.kind);
    c.check(kindOk, `${at}.kind: must be one of ${READING_KINDS.join(", ")}`);
    for (const key of ["title", "where", "why"]) {
      checkReadingText(c, m[key], `${at}.${key}`, MAX_READING_TEXT);
    }
    const authors = m.authors;
    const valid =
      Array.isArray(authors) && authors.length >= MIN_AUTHORS && authors.length <= MAX_AUTHORS;
    if (
      c.check(
        valid,
        `${at}.authors: must be a list of ${MIN_AUTHORS} to ${MAX_AUTHORS} names, ` +
          `each a non-empty string of at most ${MAX_AUTHOR} characters`,
      )
    ) {
      for (const [j, author] of (authors as unknown[]).entries()) {
        checkReadingText(c, author, `${at}.authors.${j}`, MAX_AUTHOR);
      }
    }
    const year = m.year;
    c.check(
      isInt(year) && year >= BigInt(MIN_YEAR) && year <= BigInt(MAX_YEAR),
      `${at}.year: must be an integer from ${MIN_YEAR} to ${MAX_YEAR}`,
    );
    if (has(m, "url")) {
      const url = m.url;
      c.check(
        typeof url === "string" && [...url].length <= MAX_URL && HTTPS_URL_RE.test(url),
        `${at}.url: must be an https URL of at most ${MAX_URL} characters`,
      );
    } else if (kindOk) {
      c.check(m.kind === "book", `${at}.url: is required unless kind is book`);
    }
    c.check(
      (READING_LEVELS as readonly unknown[]).includes(m.level),
      `${at}.level: must be one of ${READING_LEVELS.join(", ")}`,
    );
    // Like validate.py, only a string URL, or a string title with an integer year, has one.
    const cited = typeof m.url === "string" ? m.url : null;
    if (cited === null && !(typeof m.title === "string" && isInt(year))) continue;
    const identity = readingIdentity({ url: cited, title: m.title as string, year: year as bigint });
    const earlier = seen.get(identity);
    if (!c.check(earlier === undefined, `${at}: cites the same work as readings.${earlier}`)) {
      continue;
    }
    seen.set(identity, i);
    if (c.errors.length === errorsBefore) sound.push({ at, reading: buildReading(m) });
  }
  return sound;
}

/** A reading field, shown as plain text: bounded, one line, and free of markup. */
function checkReadingText(c: Checker, value: unknown, where: string, limit: number): void {
  const ok = isText(value) && /[^ ]/.test(value) && [...value].length <= limit;
  if (!c.check(ok, `${where}: must be a non-empty string of at most ${limit} characters`)) return;
  const text = value as string;
  c.check(
    !BAD_TEXT_CHAR_RE.test(text),
    `${where}: must not contain control or invisible characters, or any space but a plain one`,
  );
  c.check(
    !MARKUP_RE.test(text),
    `${where}: is shown as plain text, so HTML, Markdown links and $maths$ are not allowed`,
  );
}

/**
 * Lessons must agree on a work, since the Library shows it once: the same identity means the
 * same kind, title, authors and year, and the same title, authors and year mean the same URL.
 */
function checkSameWorks(out: Issues, lessons: ReadonlyMap<string, CitedReading[]>): void {
  const first = new Map<string, CitedReading & { label: string }>();
  for (const [label, cited] of lessons) {
    for (const { at, reading } of cited) {
      const details = JSON.stringify([titleKey(reading.title), reading.authors, reading.year]);
      const rules: [string, readonly (keyof LoadedReading)[]][] = [
        [readingIdentity(reading), ["kind", "title", "authors", "year"]],
        [`details ${details}`, ["url"]],
      ];
      for (const [key, fields] of rules) {
        const earlier = first.get(key);
        if (!earlier) {
          first.set(key, { at, reading, label });
          continue;
        }
        const differing = fields.filter(
          (f) => JSON.stringify(reading[f]) !== JSON.stringify(earlier.reading[f]),
        );
        out
          .at(label)
          .check(
            differing.length === 0,
            `${at}: is the same work as ${earlier.at} in ${earlier.label}, ` +
              `but with a different ${differing.join(", ")}`,
          );
      }
    }
  }
}

/** ASCII lower-casing only: full case mapping depends on the runtime's Unicode version. */
const titleKey = (title: string) =>
  title
    .split(WHITESPACE_RE)
    .filter(Boolean)
    .join(" ")
    .replace(/[A-Z]/g, (ch) => ch.toLowerCase());

/** What makes two readings the same work: the URL, else the normalised title and the year. */
export function readingIdentity(
  r: Pick<ReadingDto, "url" | "title"> & { year: number | bigint },
): string {
  return r.url === null ? `title ${titleKey(r.title)} ${r.year}` : `url ${r.url}`;
}

/** Checks the Markdown after the front matter; `first` is the file line of body[0]. */
function checkBody(c: Checker, body: string[], first: number, labs: string[]): void {
  c.check(
    body.some((line) => line.trim() !== ""),
    "body: is empty",
  );
  let prose = [...body];
  let i = 0;
  while (i < body.length) {
    const match = FENCE_RE.exec(body[i]!);
    if (!match) {
      i++;
      continue;
    }
    const marker = match[1]!;
    const info = match[2]!.trim();
    if (marker[0] === "`" && info.includes("`")) {
      // Not a fence (CommonMark): "```x```" is an inline code span on one line.
      i++;
      continue;
    }
    const closing = new RegExp(`^ {0,3}(?:\\${marker[0]}){${marker.length},}[ \\t]*$`);
    let close = -1;
    for (let j = i + 1; j < body.length; j++) {
      if (closing.test(body[j]!)) {
        close = j;
        break;
      }
    }
    const lineno = first + i;
    if (!c.check(close !== -1, `line ${lineno}: code fence is never closed`)) {
      prose = prose.slice(0, i);
      break;
    }
    const kind = info === "" ? "" : info.split(/\s+/)[0];
    if (kind === "lab") checkLabBlock(c, body.slice(i + 1, close), lineno, labs);
    else if (kind === "check") checkCheckBlock(c, body.slice(i + 1, close), lineno);
    for (let j = i; j <= close; j++) prose[j] = "";
    i = close + 1;
  }
  checkProse(c, prose, first);
}

function checkLabBlock(c: Checker, block: string[], lineno: number, labs: string[]): void {
  const content = block.map((line) => line.trim()).filter((line) => line !== "");
  const match = content.length === 1 ? LAB_LINE_RE.exec(content[0]!) : null;
  if (
    !c.check(
      match !== null,
      `line ${lineno}: lab block: must hold exactly one line "key: <lab-key>"`,
    )
  ) {
    return;
  }
  const key = match![1]!;
  c.check(
    labs.includes(key),
    `line ${lineno}: lab block: lab "${key}" is not listed in this lesson's labs`,
  );
}

function checkCheckBlock(c: Checker, block: string[], lineno: number): void {
  const at = `line ${lineno}: check block`;
  const parsed = parseYamlSubset(c, at, block.join("\n"));
  if (!parsed.ok) return;
  if (
    !c.check(
      isMapping(parsed.value),
      `${at}: must be a mapping with question, answer and explanation`,
    )
  ) {
    return;
  }
  const spec = parsed.value as Mapping;
  for (const [key, required] of Object.entries(CHECK_KEYS)) {
    if (required) c.check(has(spec, key), `${at}: ${key}: is required`);
  }
  for (const key of Object.keys(spec)) c.check(has(CHECK_KEYS, key), `${at}: unknown key "${key}"`);
  checkTextFields(c, spec, ["question", "explanation"], `${at}: `);
  checkMarkdownFields(c, spec, ["question", "explanation"], `${at}: `);
  (Array.isArray(spec.choices) ? spec.choices : []).forEach((choice: unknown, j) => {
    if (typeof choice === "string") checkMarkdownText(c, choice, `${at}: choices.${j}`);
  });
  const answer = spec.answer;
  if (has(spec, "choices")) {
    c.check(!has(spec, "accept"), `${at}: accept: only allowed when there are no choices`);
    const choices = spec.choices;
    const valid =
      Array.isArray(choices) &&
      choices.length >= MIN_CHOICES &&
      choices.length <= MAX_CHOICES &&
      choices.every(isText);
    const choicesMessage = `${at}: choices: must be a list of ${MIN_CHOICES} to ${MAX_CHOICES} non-empty strings`;
    if (!c.check(valid, choicesMessage)) return;
    const normalized = (choices as string[]).map(normalizeAnswer);
    normalized.forEach((choice, j) => {
      c.check(
        !normalized.slice(0, j).includes(choice),
        `${at}: choices.${j}: repeats an earlier choice`,
      );
    });
    c.check(
      isInt(answer) && answer >= 0n && answer < BigInt(normalized.length),
      `${at}: answer: must be the index of the right choice, from 0 to ${normalized.length - 1}`,
    );
    return;
  }
  const answerMessage =
    `${at}: answer: must be a non-empty string of at most ${MAX_SHORT_ANSWER} characters ` +
    "when there are no choices";
  if (!c.check(isShortAnswer(answer), answerMessage)) return;
  if (!has(spec, "accept")) return;
  const accept = spec.accept;
  const valid =
    Array.isArray(accept) &&
    accept.length >= 1 &&
    accept.length <= MAX_ACCEPTED &&
    accept.every(isShortAnswer);
  const acceptMessage =
    `${at}: accept: must be a list of 1 to ${MAX_ACCEPTED} non-empty strings of at most ` +
    `${MAX_SHORT_ANSWER} characters`;
  if (!c.check(valid, acceptMessage)) return;
  const seen = [normalizeAnswer(answer as string)];
  (accept as string[]).forEach((extra, j) => {
    c.check(
      !seen.includes(normalizeAnswer(extra)),
      `${at}: accept.${j}: repeats the answer or an earlier accepted answer`,
    );
    seen.push(normalizeAnswer(extra));
  });
}

/** Raw HTML, images and link destinations in the Markdown outside fenced blocks. */
function checkProse(c: Checker, prose: string[], first: number): void {
  const advice = "use Markdown and the lab and check blocks";
  for (const [k, problem] of markdownProblems(prose.join("\n"), advice)) {
    c.check(false, `line ${first + k}: ${problem}`);
  }
}

/** [line index, problem] for raw HTML, images and disallowed link destinations in Markdown. */
function* markdownProblems(text: string, htmlAdvice: string): Generator<[number, string]> {
  // Code spans and maths may hold "<" legitimately; blank them, keeping line numbers.
  for (const pattern of [CODE_SPAN_RE, DISPLAY_MATH_RE, INLINE_MATH_RE]) {
    text = text.replace(pattern, (m) => "\n".repeat(m.split("\n").length - 1));
  }
  for (const [k, line] of text.split("\n").entries()) {
    if (HTML_RE.test(line)) yield [k, `raw HTML is not allowed; ${htmlAdvice}`];
    if (IMAGE_RE.test(line)) yield [k, "images are not allowed"];
    const reference = REFERENCE_RE.exec(line);
    const destinations = [
      ...[...line.matchAll(LINK_RE)].map((m) => m[1]!),
      ...(reference ? [reference[1]!] : []),
    ];
    for (const destination of destinations) {
      if (!linkDestinationOk(destination)) {
        yield [
          k,
          `link destination "${destination}" is not allowed; use an http(s) or mailto URL, ` +
            "a relative path or a #anchor",
        ];
      }
    }
  }
}

/** Prerequisite cycles, each rotated to start at its smallest key, in discovery order. */
export function findCycles(edges: ReadonlyMap<string, string[]>): string[][] {
  const state = new Map<string, 1 | 2>();
  const stack: string[] = [];
  const cycles: string[][] = [];
  const byKey = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  const visit = (node: string) => {
    state.set(node, 1);
    stack.push(node);
    for (const next of [...(edges.get(node) ?? [])].sort(byKey)) {
      if (state.get(next) === 1) {
        let cycle = stack.slice(stack.indexOf(next));
        const smallest = [...cycle].sort(byKey)[0]!;
        const k = cycle.indexOf(smallest);
        cycle = [...cycle.slice(k), ...cycle.slice(0, k)];
        if (!cycles.some((seen) => seen.join("\0") === cycle.join("\0"))) cycles.push(cycle);
      } else if (!state.has(next)) {
        visit(next);
      }
    }
    stack.pop();
    state.set(node, 2);
  };
  for (const node of [...edges.keys()].sort(byKey)) if (!state.has(node)) visit(node);
  return cycles;
}

// ---------------------------------------------------------------------------
// Roadmaps
// ---------------------------------------------------------------------------

async function validateRoadmaps(
  root: string,
  out: Issues,
  lessons: ReadonlySet<string>,
): Promise<{ stem: string; meta: Mapping; source: string }[]> {
  const roadmaps: { stem: string; meta: Mapping; source: string }[] = [];
  for (const entry of await visible(path.join(root, ROADMAPS_DIR))) {
    const c = out.at(`${ROADMAPS_DIR}/${entry.name}`);
    const isYaml = entry.kind === "file" && entry.name.endsWith(YAML_SUFFIX);
    if (!c.check(isYaml, "not a <slug>.yaml file")) continue;
    const parsed = await parseMappingFile(c, path.join(root, ROADMAPS_DIR, entry.name));
    if (!parsed) continue;
    const { meta } = parsed;
    const stem = entry.name.slice(0, -YAML_SUFFIX.length);
    roadmaps.push({ stem, meta, source: parsed.source });
    checkKeys(c, meta, ROADMAP_KEYS, "");
    checkSlug(c, meta, stem, "file name");
    checkTextFields(c, meta, ["title", "summary"]);
    checkMarkdownFields(c, meta, ["summary"]);
    c.check(
      (ROADMAP_SECTIONS as readonly unknown[]).includes(meta.section),
      `section: must be one of ${ROADMAP_SECTIONS.join(", ")}`,
    );
    checkPosition(c, meta);
    if (!c.check(Array.isArray(meta.steps), "steps: must be a list")) continue;
    const steps = meta.steps as unknown[];
    c.check(steps.length > 0, "steps: needs at least one step");
    const seen = new Set<string>();
    steps.forEach((step, i) => {
      const at = `steps.${i}`;
      if (!c.check(isMapping(step), `${at}: must be a mapping`)) return;
      const s = step as Mapping;
      checkKeys(c, s, STEP_KEYS, `${at}.`);
      checkTextFields(c, s, ["title", "description"], `${at}.`);
      checkMarkdownFields(c, s, ["description"], `${at}.`);
      if (
        !c.check(
          Array.isArray(s.lessons),
          `${at}.lessons: must be a list of "course/lesson" references`,
        )
      ) {
        return;
      }
      const refs = s.lessons as unknown[];
      c.check(refs.length > 0, `${at}.lessons: needs at least one lesson`);
      refs.forEach((ref, j) => {
        const where = `${at}.lessons.${j}`;
        const ok = typeof ref === "string" && FULL_REF_RE.test(ref);
        if (!c.check(ok, `${where}: must be a "course/lesson" reference`)) return;
        const r = ref as string;
        if (!c.check(lessons.has(r), `${where}: unknown lesson "${r}"`)) return;
        c.check(!seen.has(r), `${where}: lesson "${r}" appears more than once in the roadmap`);
        seen.add(r);
      });
    });
  }
  return roadmaps;
}

// ---------------------------------------------------------------------------
// Building the loaded content once everything is valid
// ---------------------------------------------------------------------------

const num = (v: unknown) => Number(v as bigint);
const strings = (m: Mapping, key: string) => (has(m, key) ? (m[key] as string[]) : []);

function toRef(key: string): LessonRef {
  const [courseSlug, slug] = key.split("/") as [string, string];
  return { courseSlug, slug };
}

function buildReading(r: Mapping): LoadedReading {
  return {
    kind: r.kind as ReadingKind,
    title: r.title as string,
    authors: r.authors as string[],
    year: num(r.year),
    where: r.where as string,
    url: has(r, "url") ? (r.url as string) : null,
    level: r.level as ReadingLevel,
    why: r.why as string,
  };
}

function buildLab(e: Mapping): LoadedLab {
  const lab = {
    key: e.key as string,
    title: e.title as string,
    summary: e.summary as string,
    category: e.category as string,
    position: num(e.position),
  };
  return {
    ...lab,
    contentHash: sha256(`format ${SYNC_FORMAT_VERSION}`, "lab", JSON.stringify(lab)),
  };
}

function buildNotation({
  category,
  entry: e,
}: {
  category: string;
  entry: Mapping;
}): LoadedNotation {
  const entry = {
    slug: e.slug as string,
    symbolLatex: e.symbol_latex as string,
    reading: e.reading as string,
    meaningMd: e.meaning as string,
    exampleLatex: has(e, "example_latex") ? (e.example_latex as string) : null,
    category,
    position: num(e.position),
  };
  const hash = sha256(`format ${SYNC_FORMAT_VERSION}`, "notation", JSON.stringify(entry));
  return { ...entry, contentHash: hash };
}

function buildCourse(course: CourseScan, lessons: ReadonlyMap<string, ParsedLesson>): LoadedCourse {
  const hashParts = course.modules.flatMap((m) => [m.slug, m.source]);
  return {
    slug: course.slug,
    title: course.meta.title as string,
    summary: course.meta.summary as string,
    section: course.meta.section as StudySectionValue,
    position: num(course.meta.position),
    contentHash: sha256(`format ${SYNC_FORMAT_VERSION}`, "course", course.source, ...hashParts),
    modules: course.modules.map((m, modulePosition) => ({
      slug: m.slug,
      title: m.meta.title as string,
      summary: m.meta.summary as string,
      position: modulePosition,
      lessons: m.lessons.map((file, position) => {
        const { meta, source, body, prerequisites } = lessons.get(file.key)!;
        return {
          slug: file.slug,
          title: meta.title as string,
          summary: meta.summary as string,
          bodyMd: body.join("\n").replace(/^\n+/, ""),
          estimatedMinutes: num(meta.estimated_minutes),
          position,
          prerequisites: prerequisites.map(toRef),
          problemSlugs: strings(meta, "problems"),
          labKeys: strings(meta, "labs"),
          notationSlugs: strings(meta, "notation"),
          readings: has(meta, "readings") ? (meta.readings as Mapping[]).map(buildReading) : [],
          contentHash: sha256(
            `format ${SYNC_FORMAT_VERSION}`,
            "lesson",
            file.course,
            file.module,
            position,
            source,
          ),
        };
      }),
    })),
  };
}

function buildRoadmap({ meta, source }: { meta: Mapping; source: string }): LoadedRoadmap {
  return {
    slug: meta.slug as string,
    title: meta.title as string,
    summary: meta.summary as string,
    section: meta.section as RoadmapSectionValue,
    position: num(meta.position),
    contentHash: sha256(`format ${SYNC_FORMAT_VERSION}`, "roadmap", source),
    steps: (meta.steps as Mapping[]).map((s) => ({
      title: s.title as string,
      description: s.description as string,
      lessons: (s.lessons as string[]).map(toRef),
    })),
  };
}

const bySortKey =
  <T extends { position: number }>(key: (t: T) => string) =>
  (a: T, b: T) =>
    a.position - b.position || (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);

/**
 * Reads `labs/`, `notation/`, `courses/` and `roadmaps/` under `contentDir` and validates
 * them against the content format; `problemSlugs` are the problems lessons may link. A
 * missing directory means none of that kind. Throws a ContentError listing every issue by
 * file, or returns everything sorted by position (ties by slug or key). Touches no database.
 */
export async function loadStudyContentFromDisk(
  contentDir: string,
  problemSlugs: ReadonlySet<string>,
): Promise<LoadedStudyContent> {
  const out = new Issues();
  const labs = await validateLabs(contentDir, out);
  const notation = await validateNotation(contentDir, out);
  const scan = await scanCourses(contentDir, out);
  const known: Known = {
    lessons: new Set(scan.lessons.map((l) => l.key)),
    problems: problemSlugs,
    labs: new Set(labs.map((l) => l.key).filter((k) => typeof k === "string") as string[]),
    notation: new Set(
      notation.map((n) => n.entry.slug).filter((s) => typeof s === "string") as string[],
    ),
  };
  const parsed = new Map<string, ParsedLesson>();
  const edges = new Map<string, string[]>();
  const labels = new Map<string, string>();
  for (const lesson of scan.lessons) {
    labels.set(lesson.key, lesson.label);
    const result = await validateLesson(out.at(lesson.label), lesson, known);
    if (result) {
      parsed.set(lesson.key, result);
      edges.set(lesson.key, result.prerequisites);
    }
  }
  checkSameWorks(out, new Map([...parsed].map(([key, p]) => [labels.get(key)!, p.readings])));
  for (const cycle of findCycles(edges)) {
    out
      .at(labels.get(cycle[0]!)!)
      .check(false, `prerequisites form a cycle: ${[...cycle, cycle[0]].join(" -> ")}`);
  }
  const roadmaps = await validateRoadmaps(contentDir, out, known.lessons);

  const issues = out.list();
  if (issues.length > 0) throw new ContentError(issues);
  return {
    labs: labs.map(buildLab).sort(bySortKey((l) => l.key)),
    notation: notation.map(buildNotation).sort(bySortKey((n) => `${n.category}/${n.slug}`)),
    courses: scan.courses.map((c) => buildCourse(c, parsed)).sort(bySortKey((c) => c.slug)),
    roadmaps: roadmaps.map(buildRoadmap).sort(bySortKey((r) => r.slug)),
  };
}
