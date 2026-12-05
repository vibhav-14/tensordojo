// The lesson body's Markdown rules (no raw HTML, no images, only safe link destinations) also
// hold for the YAML and front matter fields the web app renders as Markdown. The loader and
// validate.py must agree, so every case runs through both.
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ContentError, loadContentFromDisk } from "./loader.js";
import { validatePy } from "./validate-py.js";

const VALID_FIXTURE = fileURLToPath(new URL("./__fixtures__/valid", import.meta.url));
const LABS = "labs/labs.yaml";
const NOTATION = "notation/sets.yaml";
const COURSE = "courses/fixture-course/course.yaml";
const MODULE = "courses/fixture-course/basics/module.yaml";
const LESSON = "courses/fixture-course/basics/first-lesson.md";
const ROADMAP = "roadmaps/fixture-roadmap.yaml";
const PLAN = "study-plans/starter-plan.yaml";
// Both validators run per case, and validate.py starts a Python process each time.
const CASE_TIMEOUT_MS = 60_000;

let root: string;
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "tensordojo-md-fields-"));
  await cp(VALID_FIXTURE, root, { recursive: true });
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

async function replaceIn(rel: string, from: string, to: string) {
  const target = path.join(root, ...rel.split("/"));
  const before = await readFile(target, "utf8");
  // A replace that matched nothing would make a case test the valid fixture.
  if (!before.includes(from)) throw new Error(`${rel} does not contain ${from}`);
  await writeFile(target, before.replace(from, to));
}

/** The loader's messages for `target`, after checking it is the only broken file. */
async function loaderMessages(target: string): Promise<string[]> {
  const error = await loadContentFromDisk(root).catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ContentError);
  const issues = (error as ContentError).issues;
  expect(issues.map((i) => i.problem)).toEqual(issues.map(() => target));
  return issues.map((i) => i.message);
}

/** validate.py's output, after checking it failed on `target` alone. */
async function pythonOutput(target: string): Promise<string> {
  const py = await validatePy(root);
  expect(py.code).toBe(1);
  expect(py.stdout.match(/^FAIL .*$/gm)).toEqual([`FAIL ${target}`]);
  expect(py.stdout).not.toMatch(/validator crashed|Traceback/);
  return py.stdout;
}

describe("Markdown in content fields", () => {
  // Catches: HTML, an image or a script link reaching a page through a summary, a check block
  // or a roadmap step, where the lesson body would have been rejected.
  it.each<[string, string, string, string, RegExp]>([
    [
      "raw HTML in a lab summary",
      LABS,
      '"A fixture lab."',
      '"A <b>fixture</b> lab."',
      /0\.summary: raw HTML is not allowed; use Markdown/,
    ],
    [
      "an image in a notation meaning",
      NOTATION,
      '"Everything that is in either set."',
      '"See ![union](union.png)."',
      /1\.meaning: images are not allowed/,
    ],
    [
      "a javascript link in a course summary",
      COURSE,
      '"A course for tests.',
      '"A [course](javascript:alert(1)) for tests.',
      /summary: link destination "javascript:alert\(1" is not allowed/,
    ],
    [
      "raw HTML in a module summary",
      MODULE,
      '"The first module."',
      '"The <i>first</i> module."',
      /summary: raw HTML is not allowed/,
    ],
    [
      "raw HTML in a lesson's front matter summary",
      LESSON,
      '"Starts the course."',
      '"Starts <script>x</script>."',
      /summary: raw HTML is not allowed/,
    ],
    [
      "raw HTML in a check question",
      LESSON,
      '"Which describes a set?"',
      '"Which <u>describes</u> a set?"',
      /check block: question: raw HTML is not allowed/,
    ],
    [
      "a data link in a check explanation",
      LESSON,
      '"A set only records membership."',
      '"See [this](data:text/html,hi)."',
      /check block: explanation: link destination "data:text\/html,hi" is not allowed/,
    ],
    [
      "an image in a check choice",
      LESSON,
      '"An ordered list"',
      '"An ![ordered](x.png) list"',
      /check block: choices\.0: images are not allowed/,
    ],
    [
      "raw HTML in a study plan description",
      PLAN,
      '"A fixture plan.',
      '"A <b>fixture</b> plan.',
      /description: raw HTML is not allowed; use Markdown/,
    ],
    [
      "a javascript link in a study plan section description",
      PLAN,
      '"Add one."',
      '"Add [one](javascript:alert(1))."',
      /sections\.0\.description: link destination "javascript:alert\(1" is not allowed/,
    ],
    [
      "raw HTML in a roadmap summary",
      ROADMAP,
      '"Walks through both courses."',
      '"Walks <em>through</em> both courses."',
      /summary: raw HTML is not allowed/,
    ],
    [
      "a vbscript link in a roadmap step description",
      ROADMAP,
      '"The basics."',
      '"The [basics](vbscript:x)."',
      /steps\.0\.description: link destination "vbscript:x" is not allowed/,
    ],
  ])(
    "rejects %s",
    async (_label, target, from, to, cause) => {
      await replaceIn(target, from, to);

      expect((await loaderMessages(target)).join("\n")).toMatch(cause);
      expect(await pythonOutput(target)).toMatch(cause);
    },
    CASE_TIMEOUT_MS,
  );

  // Catches: a multi-line field flooding the report with one copy of a problem per line.
  it(
    "reports a problem once per field however many lines repeat it",
    async () => {
      await replaceIn(
        COURSE,
        '"A course for tests.\\n\\nIt has two modules."',
        '"<b>A</b>\\n\\n<b>B</b>"',
      );
      const message = "summary: raw HTML is not allowed; use Markdown";

      expect((await loaderMessages(COURSE)).filter((m) => m === message)).toHaveLength(1);
      expect((await pythonOutput(COURSE)).split(message)).toHaveLength(2);
    },
    CASE_TIMEOUT_MS,
  );

  // Catches: the field rules rejecting ordinary Markdown (code spans and maths holding "<",
  // safe links), which would push authors towards workarounds.
  it(
    "accepts code, maths and safe links in fields",
    async () => {
      await replaceIn(
        LABS,
        '"A fixture lab."',
        '"Uses `<b>` and $x<y$; see [docs](https://example.com)."',
      );
      await replaceIn(ROADMAP, '"The basics."', '"The [basics](/learn) and [top](#top)."');

      await expect(loadContentFromDisk(root)).resolves.toBeDefined();
      expect(await validatePy(root)).toMatchObject({ code: 0 });
    },
    CASE_TIMEOUT_MS,
  );
});
