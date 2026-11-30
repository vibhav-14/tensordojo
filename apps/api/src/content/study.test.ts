import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { and, asc, eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  course,
  courseModule,
  lab,
  lesson,
  lessonLab,
  lessonNotation,
  lessonProblem,
  lessonProgress,
  notation,
  problem,
  roadmap,
  roadmapStep,
  roadmapStepLesson,
  user,
} from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";
import { ContentError, loadContentFromDisk, type LoadedContent } from "./loader.js";
import { findCycles } from "./study-loader.js";
import { ALLOW_EMPTY_FLAGS, syncContent, type SyncContentOptions } from "./sync.js";
import { REPO_ROOT, validatePy } from "./validate-py.js";

const VALID_FIXTURE = fileURLToPath(new URL("./__fixtures__/valid", import.meta.url));
const COURSE = "courses/fixture-course";
const FIRST = `${COURSE}/basics/first-lesson.md`;
const SECOND = `${COURSE}/basics/second-lesson.md`;
const THIRD = `${COURSE}/more/third-lesson.md`;
const BASICS = `${COURSE}/basics/module.yaml`;
const ROADMAP = "roadmaps/fixture-roadmap.yaml";

let root: string;
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "tensordojo-study-"));
  await cp(VALID_FIXTURE, root, { recursive: true });
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

const file = (rel: string) => path.join(root, ...rel.split("/"));
const read = (rel: string) => readFile(file(rel), "utf8");
async function edit(rel: string, change: (text: string) => string) {
  const before = await read(rel);
  const after = change(before);
  // A replace that matched nothing would make a case test the valid fixture.
  if (after === before) throw new Error(`edit of ${rel} changed nothing`);
  await writeFile(file(rel), after);
}
async function write(rel: string, text: string) {
  await mkdir(path.dirname(file(rel)), { recursive: true });
  await writeFile(file(rel), text);
}

describe("the real content tree", () => {
  // Catches: the labs index naming a lab the web app cannot render, or the web registry
  // shipping a lab the labs index never lists.
  it("lists exactly the labs the web visualisation registry registers", async () => {
    const registry = await readFile(
      path.join(REPO_ROOT, "apps/web/components/visualizations/registry.ts"),
      "utf8",
    );
    const registered = [...registry.matchAll(/^\s*"([a-z0-9-]+)": \(\) => import\(/gm)].map(
      (m) => m[1],
    );
    expect(registered.length).toBeGreaterThan(0);
    const { labs } = await loadContentFromDisk();
    expect(labs.map((l) => l.key).sort()).toEqual(registered.sort());
  });

  // Catches: real lessons, notation or roadmaps the loader drops or reads wrongly, and a
  // re-seed of them rewriting rows.
  it("loads the study section and seeds it once, then as a no-op", async () => {
    const t = await createTestDb();
    try {
      const content = await loadContentFromDisk();
      const lessons = content.courses.flatMap((c) => c.modules.flatMap((m) => m.lessons));
      expect(content.courses.map((c) => c.section).sort()).toEqual(["build", "learn"]);
      expect(lessons.length).toBeGreaterThanOrEqual(4);
      expect(content.notation.length).toBeGreaterThanOrEqual(16);
      expect(content.roadmaps.length).toBeGreaterThanOrEqual(1);
      const first = await syncContent(t.db, content);
      expect(first.lessons).toMatchObject({ created: lessons.length });
      const second = await syncContent(t.db, await loadContentFromDisk());
      const unchanged = (n: number) => ({ created: 0, updated: 0, unchanged: n, archived: 0 });
      expect(second).toMatchObject({
        labs: unchanged(content.labs.length),
        notation: unchanged(content.notation.length),
        courses: unchanged(content.courses.length),
        lessons: unchanged(lessons.length),
        roadmaps: unchanged(content.roadmaps.length),
      });
    } finally {
      await t.close();
    }
    // Builds its own PGlite database in the test body, which can take over 5 s under load.
  }, 60_000);
});

describe("loading the valid fixture", () => {
  // Catches: the loader losing order, positions, resolved references or the lesson body.
  it("returns courses, modules and lessons in order with resolved references", async () => {
    const content = await loadContentFromDisk(root);
    expect(content.labs.map((l) => [l.key, l.category, l.position])).toEqual([
      ["demo-lab", "functions", 1],
    ]);
    expect(content.notation.map((n) => [n.slug, n.category, n.exampleLatex])).toEqual([
      ["element-of", "sets", "2 \\in \\{1, 2, 3\\}"],
      ["union", "sets", null],
    ]);
    expect(
      content.courses.map((c) => [
        c.slug,
        c.section,
        c.modules.map((m) => [m.slug, m.position, m.lessons.map((l) => [l.slug, l.position])]),
      ]),
    ).toEqual([
      [
        "fixture-course",
        "learn",
        [
          [
            "basics",
            0,
            [
              ["first-lesson", 0],
              ["second-lesson", 1],
            ],
          ],
          ["more", 1, [["third-lesson", 0]]],
        ],
      ],
      ["other-course", "build", [["only", 0, [["cross-lesson", 0]]]]],
    ]);
    const [fixture, other] = content.courses;
    const first = fixture!.modules[0]!.lessons[0]!;
    expect(first).toMatchObject({
      title: "First Lesson",
      estimatedMinutes: 10,
      problemSlugs: ["alpha"],
      labKeys: ["demo-lab"],
      notationSlugs: ["element-of"],
      prerequisites: [],
    });
    expect(first.bodyMd).toMatch(/^The set \$/);
    expect(first.bodyMd).toContain("```lab\nkey: demo-lab\n```");
    expect(fixture!.modules[0]!.lessons[1]!.prerequisites).toEqual([
      { courseSlug: "fixture-course", slug: "first-lesson" },
    ]);
    expect(other!.modules[0]!.lessons[0]!.prerequisites).toEqual([
      { courseSlug: "fixture-course", slug: "third-lesson" },
    ]);
    expect(content.roadmaps[0]!.steps.map((s) => s.lessons.map((l) => l.slug))).toEqual([
      ["first-lesson", "second-lesson"],
      ["third-lesson", "cross-lesson"],
    ]);
  });

  // Catches: validate.py and the loader disagreeing on the valid fixture itself, which would
  // make every rejection case below pass for the wrong reason.
  it("is accepted by validate.py", async () => {
    const py = await validatePy(root);
    expect(py).toMatchObject({ code: 0 });
    for (const line of [
      "1/1 lab files OK",
      "1/1 notation files OK",
      "9/9 course files OK",
      "1/1 roadmap files OK",
    ]) {
      expect(py.stdout).toContain(line);
    }
  }, 60_000);
});

describe("rejecting malformed study content", () => {
  // Each case breaks one thing. The loader and validate.py must both reject it, naming the
  // same file (and only that file) and the same cause.
  it.each<[string, () => Promise<unknown>, string, RegExp]>([
    [
      "an unknown front matter key",
      () =>
        edit(FIRST, (s) => s.replace("estimated_minutes: 10", "estimated_minutes: 10\nauthor: me")),
      FIRST,
      /unknown key "author"/,
    ],
    [
      "an unknown course key",
      () => edit(`${COURSE}/course.yaml`, (s) => `${s}level: 1\n`),
      `${COURSE}/course.yaml`,
      /unknown key "level"/,
    ],
    [
      "an unknown lab key",
      () => edit("labs/labs.yaml", (s) => `${s}  icon: x\n`),
      "labs/labs.yaml",
      /0: unknown key "icon"/,
    ],
    [
      "an orphan module directory",
      () =>
        write(
          `${COURSE}/extra/module.yaml`,
          'slug: extra\ntitle: "X"\nsummary: "X"\nlessons: [x]\n',
        ),
      `${COURSE}/course.yaml`,
      /orphan module directory "extra" is not listed in modules/,
    ],
    [
      "an orphan lesson file",
      () => write(`${COURSE}/basics/stray.md`, "---\nslug: stray\n---\n\nStray.\n"),
      BASICS,
      /orphan lesson file "stray.md" is not listed in lessons/,
    ],
    [
      "a listed lesson file that is missing",
      () => edit(BASICS, (s) => s.replace("second-lesson]", "second-lesson, ghost]")),
      BASICS,
      /lessons\.2: missing lesson file "ghost.md"/,
    ],
    [
      "a listed module directory that is missing",
      () =>
        edit(`${COURSE}/course.yaml`, (s) => s.replace("[basics, more]", "[basics, more, ghost]")),
      `${COURSE}/course.yaml`,
      /modules\.2: missing module directory "ghost"/,
    ],
    [
      "a lesson slug used twice in one course",
      async () => {
        await cp(file(FIRST), file(`${COURSE}/more/first-lesson.md`));
        await edit(`${COURSE}/more/module.yaml`, (s) =>
          s.replace("[third-lesson]", "[third-lesson, first-lesson]"),
        );
      },
      `${COURSE}/more/module.yaml`,
      /lessons\.1: lesson "first-lesson" is already in module "basics"/,
    ],
    [
      "a lesson slug that does not match its file",
      () => edit(FIRST, (s) => s.replace("slug: first-lesson", "slug: other-lesson")),
      FIRST,
      /slug "other-lesson" must equal the file name "first-lesson"/,
    ],
    [
      "a course slug that does not match its folder",
      () => edit(`${COURSE}/course.yaml`, (s) => s.replace("slug: fixture-course", "slug: other")),
      `${COURSE}/course.yaml`,
      /slug "other" must equal the folder name "fixture-course"/,
    ],
    [
      "a course section that does not exist",
      () => edit(`${COURSE}/course.yaml`, (s) => s.replace("section: learn", "section: middle")),
      `${COURSE}/course.yaml`,
      /section: must be one of learn, build/,
    ],
    [
      "estimated minutes out of range",
      () => edit(FIRST, (s) => s.replace("estimated_minutes: 10", "estimated_minutes: 121")),
      FIRST,
      /estimated_minutes: must be an integer from 1 to 120/,
    ],
    [
      "a lab block naming a lab the lesson does not list",
      () => edit(SECOND, (s) => `${s}\n\`\`\`lab\nkey: demo-lab\n\`\`\`\n`),
      SECOND,
      /line 11: lab block: lab "demo-lab" is not listed in this lesson's labs/,
    ],
    [
      "a malformed lab block",
      () => edit(FIRST, (s) => s.replace("key: demo-lab", "lab: demo-lab")),
      FIRST,
      /line 13: lab block: must hold exactly one line "key: <lab-key>"/,
    ],
    [
      "a check block without an explanation",
      () => edit(FIRST, (s) => s.replace('explanation: "A set only records membership."\n', "")),
      FIRST,
      /line 17: check block: explanation: is required/,
    ],
    [
      "a check answer index out of range",
      () => edit(FIRST, (s) => s.replace("answer: 1", "answer: 2")),
      FIRST,
      /line 17: check block: answer: must be the index of the right choice, from 0 to 1/,
    ],
    [
      "a check answer written as a float",
      () => edit(FIRST, (s) => s.replace("answer: 1", "answer: 1.0")),
      FIRST,
      /check block: answer: must be the index of the right choice/,
    ],
    [
      "a check block with one choice",
      () => edit(FIRST, (s) => s.replace('  - "An ordered list"\n', "")),
      FIRST,
      /check block: choices: must be a list of 2 to 6 non-empty strings/,
    ],
    [
      "a free-response check without a string answer",
      () => edit(FIRST, (s) => s.replace('answer: "cup"', "answer: 7")),
      FIRST,
      /line 26: check block: answer: must be a non-empty string of at most 100 characters/,
    ],
    [
      "a code fence that is never closed",
      () => edit(SECOND, (s) => `${s}\n\`\`\`python\nx = 1\n`),
      SECOND,
      /line 11: code fence is never closed/,
    ],
    [
      "raw HTML",
      () => edit(SECOND, (s) => `${s}\nA <span>tag</span>.\n`),
      SECOND,
      /line 11: raw HTML is not allowed/,
    ],
    [
      "an HTML comment",
      () => edit(SECOND, (s) => `${s}\n<!-- note -->\n`),
      SECOND,
      /line 11: raw HTML is not allowed/,
    ],
    [
      "an unknown problem",
      () => edit(FIRST, (s) => s.replace("problems: [alpha]", "problems: [alpha, gamma]")),
      FIRST,
      /problems\.1: unknown problem slug "gamma"/,
    ],
    [
      "an unknown lab",
      () => edit(FIRST, (s) => s.replace("labs: [demo-lab]", "labs: [demo-lab, ghost-lab]")),
      FIRST,
      /labs\.1: unknown lab key "ghost-lab"/,
    ],
    [
      "an unknown notation entry",
      () =>
        edit(FIRST, (s) => s.replace("notation: [element-of]", "notation: [element-of, ghost]")),
      FIRST,
      /notation\.1: unknown notation slug "ghost"/,
    ],
    [
      "an unknown prerequisite",
      () =>
        edit(SECOND, (s) => s.replace("prerequisites: [first-lesson]", "prerequisites: [ghost]")),
      SECOND,
      /prerequisites\.0: unknown lesson "fixture-course\/ghost"/,
    ],
    [
      "a prerequisite cycle",
      () =>
        edit(FIRST, (s) =>
          s.replace(
            "estimated_minutes: 10",
            "estimated_minutes: 10\nprerequisites: [third-lesson]",
          ),
        ),
      FIRST,
      /prerequisites form a cycle: fixture-course\/first-lesson -> fixture-course\/third-lesson -> fixture-course\/second-lesson -> fixture-course\/first-lesson/,
    ],
    [
      "a lesson that is its own prerequisite",
      () => edit(SECOND, (s) => s.replace("[first-lesson]", "[fixture-course/second-lesson]")),
      SECOND,
      /prerequisites\.0: a lesson cannot be its own prerequisite/,
    ],
    [
      "a roadmap naming a lesson that does not exist",
      () => edit(ROADMAP, (s) => s.replace("other-course/cross-lesson", "other-course/ghost")),
      ROADMAP,
      /steps\.1\.lessons\.1: unknown lesson "other-course\/ghost"/,
    ],
    [
      "a roadmap naming a lesson without its course",
      () => edit(ROADMAP, (s) => s.replace("other-course/cross-lesson", "cross-lesson")),
      ROADMAP,
      /steps\.1\.lessons\.1: must be a "course\/lesson" reference/,
    ],
    [
      "a notation slug used twice",
      () =>
        edit(
          "notation/sets.yaml",
          (s) =>
            `${s}- slug: union\n  symbol_latex: 'x'\n  reading: "x"\n  meaning: "x"\n  position: 3\n`,
        ),
      "notation/sets.yaml",
      /2\.slug: duplicate notation slug "union"/,
    ],
    [
      "a lab position written as a float",
      () => edit("labs/labs.yaml", (s) => s.replace("position: 1", "position: 1.0")),
      "labs/labs.yaml",
      /0\.position: must be a non-negative integer/,
    ],
    [
      "a block scalar in front matter",
      () => edit(FIRST, (s) => s.replace('summary: "Starts the course."', "summary: |\n  Starts.")),
      FIRST,
      /first-lesson\.md: line 4: block scalars \(\| and >\) are not supported/,
    ],
    [
      "a file that is not a course directory",
      () => write("courses/notes.txt", "x\n"),
      "courses/notes.txt",
      /not a course directory/,
    ],
  ])(
    "%s",
    async (_label, breakContent, target, cause) => {
      await breakContent();

      const error = await loadContentFromDisk(root).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ContentError);
      const issues = (error as ContentError).issues;
      expect(issues.map((i) => i.problem)).toEqual(issues.map(() => target));
      expect(issues.map((i) => i.message).join("\n")).toMatch(cause);

      const py = await validatePy(root);
      expect(py.code).toBe(1);
      expect(py.stdout.match(/^FAIL .*$/gm)).toEqual([`FAIL ${target}`]);
      expect(py.stdout).toMatch(cause);
      expect(py.stdout).not.toMatch(/validator crashed|Traceback/);
    },
    60_000,
  );

  // Catches: a broken lesson hiding a broken problem (or the reverse) until the next round.
  it("reports problem and study issues together", async () => {
    await rm(file("problems/beta/solution.py"));
    await edit(FIRST, (s) =>
      s.replace("estimated_minutes: 10", "estimated_minutes: 10\nauthor: me"),
    );
    const error = (await loadContentFromDisk(root).catch((e: unknown) => e)) as ContentError;
    expect(error.issues.map((i) => i.problem)).toEqual(["beta", FIRST]);
  });
});

describe("finding prerequisite cycles", () => {
  // Catches: a cycle reported from wherever the search entered it, so validate.py and the
  // loader (or two runs) could name different files for the same cycle.
  it("reports each cycle once, starting at its smallest lesson", () => {
    const edges = new Map([
      ["c/b", ["c/c"]],
      ["c/c", ["c/a"]],
      ["c/a", ["c/b"]],
      ["c/d", ["c/a"]],
    ]);
    expect(findCycles(edges)).toEqual([["c/a", "c/b", "c/c"]]);
    expect(findCycles(new Map([["c/a", ["c/b"]]]))).toEqual([]);
  });
});

describe("syncing the study section", () => {
  let t: TestDb;
  beforeEach(async () => {
    t = await createTestDb();
  });
  afterEach(async () => {
    await t.close();
  });

  const seed = async (options: SyncContentOptions = {}) =>
    syncContent(t.db, await loadContentFromDisk(root), options);

  /** Every study row a sync can write, with its xmin (it changes on every rewrite). */
  async function snapshot() {
    const res = (await t.db.execute(sql`
      select 'lab' as t, key as k, xmin::text as x, is_archived::text as a from lab
      union all select 'notation', slug, xmin::text, is_archived::text from notation
      union all select 'course', slug, xmin::text, is_archived::text from course
      union all select 'module', course_id || '/' || slug, xmin::text, is_archived::text
        from course_module
      union all select 'lesson', course_id || '/' || slug, xmin::text, is_archived::text
        from lesson
      union all select 'lesson_problem', lesson_id || '/' || problem_id, xmin::text, ''
        from lesson_problem
      union all select 'lesson_prerequisite', lesson_id || '/' || prerequisite_id, xmin::text, ''
        from lesson_prerequisite
      union all select 'lesson_lab', lesson_id || '/' || lab_key, xmin::text, '' from lesson_lab
      union all select 'lesson_notation', lesson_id || '/' || notation_id, xmin::text, ''
        from lesson_notation
      union all select 'roadmap', slug, xmin::text, is_archived::text from roadmap
      union all select 'roadmap_step', roadmap_id || '/' || position, xmin::text, title
        from roadmap_step
      union all select 'roadmap_step_lesson', step_id || '/' || lesson_id, xmin::text, ''
        from roadmap_step_lesson
      union all select 'problem', slug, xmin::text, '' from problem
      order by 1, 2`)) as unknown as { rows: Record<string, string>[] };
    return res.rows;
  }

  async function lessonRow(slug: string) {
    const [row] = await t.db.select().from(lesson).where(eq(lesson.slug, slug));
    return row!;
  }

  /** Lesson slugs of a module's live lessons, in order. */
  async function moduleLessons(moduleSlug: string) {
    const rows = await t.db
      .select({ slug: lesson.slug })
      .from(lesson)
      .innerJoin(courseModule, eq(courseModule.id, lesson.moduleId))
      .where(and(eq(courseModule.slug, moduleSlug), eq(lesson.isArchived, false)))
      .orderBy(asc(lesson.position));
    return rows.map((r) => r.slug);
  }

  /** `lesson -> prerequisite` slugs for every prerequisite row. */
  async function prerequisiteEdges() {
    const res = (await t.db.execute(sql`
      select l.slug || ' -> ' || p.slug as edge from lesson_prerequisite lp
      join lesson l on l.id = lp.lesson_id join lesson p on p.id = lp.prerequisite_id
      order by 1`)) as unknown as { rows: { edge: string }[] };
    return res.rows.map((r) => r.edge);
  }

  // Catches: fields or links lost between the files and the rows.
  it("stores every course, lesson, link, lab, notation entry and roadmap", async () => {
    expect(await seed()).toMatchObject({
      labs: { created: 1 },
      notation: { created: 2 },
      courses: { created: 2 },
      lessons: { created: 4 },
      roadmaps: { created: 1 },
    });
    const [c] = await t.db.select().from(course).where(eq(course.slug, "fixture-course"));
    expect(c).toMatchObject({
      title: "Fixture Course",
      summary: "A course for tests.\n\nIt has two modules.",
      section: "learn",
      position: 1,
      isArchived: false,
    });
    expect(await moduleLessons("basics")).toEqual(["first-lesson", "second-lesson"]);
    const first = await lessonRow("first-lesson");
    expect(first).toMatchObject({ title: "First Lesson", estimatedMinutes: 10, position: 0 });
    expect(first.bodyMd).toMatch(/^The set/);
    expect(await prerequisiteEdges()).toEqual([
      "cross-lesson -> third-lesson",
      "second-lesson -> first-lesson",
      "third-lesson -> second-lesson",
    ]);
    const links = await t.db
      .select({ problem: problem.slug })
      .from(lessonProblem)
      .innerJoin(problem, eq(problem.id, lessonProblem.problemId));
    expect(links.map((l) => l.problem).sort()).toEqual(["alpha", "beta"]);
    expect(await t.db.select({ key: lessonLab.labKey }).from(lessonLab)).toEqual([
      { key: "demo-lab" },
    ]);
    expect(await t.db.$count(lessonNotation)).toBe(1);
    const [n] = await t.db.select().from(notation).where(eq(notation.slug, "element-of"));
    expect(n).toMatchObject({
      symbolLatex: "\\in",
      reading: "is an element of",
      category: "sets",
      exampleLatex: "2 \\in \\{1, 2, 3\\}",
    });
    expect(await t.db.select({ key: lab.key, title: lab.title }).from(lab)).toEqual([
      { key: "demo-lab", title: "Demo Lab" },
    ]);
    const [r] = await t.db.select().from(roadmap);
    expect(r).toMatchObject({ slug: "fixture-roadmap", section: "both" });
    expect(await t.db.$count(roadmapStep)).toBe(2);
    expect(await t.db.$count(roadmapStepLesson)).toBe(4);
  });

  // Catches: a re-seed rewriting study rows or replacing links when nothing changed.
  it("is a no-op the second time", async () => {
    await seed();
    const before = await snapshot();
    const unchanged = (n: number) => ({ created: 0, updated: 0, unchanged: n, archived: 0 });
    expect(await seed()).toMatchObject({
      labs: unchanged(1),
      notation: unchanged(2),
      courses: unchanged(2),
      lessons: unchanged(4),
      roadmaps: unchanged(1),
    });
    expect(await snapshot()).toEqual(before);
  });

  // Catches: an edit to one lesson rewriting its siblings, its course or other links.
  it("rewrites only the edited lesson and its own links", async () => {
    await seed();
    const before = await snapshot();
    const third = await lessonRow("third-lesson");
    await edit(THIRD, (s) => s.replace("The third lesson.", "The third lesson, revised."));

    expect(await seed()).toMatchObject({
      courses: { updated: 0, unchanged: 2 },
      lessons: { created: 0, updated: 1, unchanged: 3, archived: 0 },
    });
    const after = await snapshot();
    const changed = after.filter(
      (row) => !before.some((b) => JSON.stringify(b) === JSON.stringify(row)),
    );
    expect(changed.map((r) => r.t).sort()).toEqual([
      "lesson",
      "lesson_prerequisite",
      "lesson_problem",
    ]);
    expect(changed.find((r) => r.t === "lesson")!.k).toBe(`${third.courseId}/third-lesson`);
    expect((await lessonRow("third-lesson")).bodyMd).toContain("revised");
  });

  // Catches: reordering lessons tripping the live-position index, or creating new rows (and
  // so losing progress) instead of moving the existing ones.
  it("reorders lessons in place", async () => {
    await seed();
    const ids = [(await lessonRow("first-lesson")).id, (await lessonRow("second-lesson")).id];
    await edit(BASICS, (s) =>
      s.replace("[first-lesson, second-lesson]", "[second-lesson, first-lesson]"),
    );

    expect(await seed()).toMatchObject({
      courses: { updated: 1, unchanged: 1 },
      lessons: { updated: 2, unchanged: 2 },
    });
    expect(await moduleLessons("basics")).toEqual(["second-lesson", "first-lesson"]);
    expect([(await lessonRow("first-lesson")).id, (await lessonRow("second-lesson")).id]).toEqual(
      ids,
    );
  });

  // Catches: a lesson removed from content being deleted (taking users' progress with it) or
  // staying listed, and a returning lesson coming back as a new row.
  it("archives a removed lesson, keeps its progress, and restores it when it returns", async () => {
    await seed();
    await t.db.insert(user).values({ id: "u1", name: "U", email: "u1@example.com" });
    const second = await lessonRow("second-lesson");
    await t.db.insert(lessonProgress).values({ userId: "u1", lessonId: second.id });
    const saved = {
      lesson: await read(SECOND),
      basics: await read(BASICS),
      third: await read(THIRD),
      roadmap: await read(ROADMAP),
    };

    await rm(file(SECOND));
    await edit(BASICS, (s) => s.replace("[first-lesson, second-lesson]", "[first-lesson]"));
    await edit(THIRD, (s) => s.replace("[second-lesson]", "[first-lesson]"));
    await edit(ROADMAP, (s) => s.replace(", fixture-course/second-lesson", ""));
    expect((await seed()).lessons).toEqual({ created: 0, updated: 1, unchanged: 2, archived: 1 });
    expect(await lessonRow("second-lesson")).toMatchObject({ id: second.id, isArchived: true });
    expect(await moduleLessons("basics")).toEqual(["first-lesson"]);
    expect(await t.db.select({ lessonId: lessonProgress.lessonId }).from(lessonProgress)).toEqual([
      { lessonId: second.id },
    ]);

    await writeFile(file(SECOND), saved.lesson);
    await writeFile(file(BASICS), saved.basics);
    await writeFile(file(THIRD), saved.third);
    await writeFile(file(ROADMAP), saved.roadmap);
    expect((await seed()).lessons).toEqual({ created: 0, updated: 2, unchanged: 2, archived: 0 });
    expect(await lessonRow("second-lesson")).toMatchObject({ id: second.id, isArchived: false });
    expect(await moduleLessons("basics")).toEqual(["first-lesson", "second-lesson"]);
    expect(await t.db.$count(lessonProgress)).toBe(1);
  });

  // Catches: a removed course leaving its modules or lessons live (still listed, still on the
  // topic map), or being deleted.
  it("archives a removed course with its modules and lessons", async () => {
    await seed();
    await rm(file("courses/other-course"), { recursive: true });
    await edit(ROADMAP, (s) => s.replace(", other-course/cross-lesson", ""));

    expect(await seed()).toMatchObject({
      courses: { archived: 1, unchanged: 1 },
      lessons: { archived: 1, unchanged: 3 },
      roadmaps: { updated: 1 },
    });
    const [other] = await t.db.select().from(course).where(eq(course.slug, "other-course"));
    expect(other!.isArchived).toBe(true);
    const [only] = await t.db.select().from(courseModule).where(eq(courseModule.slug, "only"));
    expect(only!.isArchived).toBe(true);
    expect((await lessonRow("cross-lesson")).isArchived).toBe(true);
  });

  // Catches: an edited roadmap appending to its old steps instead of replacing them.
  it("replaces the steps of an edited roadmap", async () => {
    await seed();
    await edit(ROADMAP, (s) =>
      s.replace(
        /steps:\n[\s\S]*$/,
        'steps:\n  - title: "All"\n    description: "Everything."\n    lessons: [other-course/cross-lesson]\n',
      ),
    );
    expect((await seed()).roadmaps).toEqual({ created: 0, updated: 1, unchanged: 0, archived: 0 });
    const steps = await t.db.select().from(roadmapStep);
    expect(steps.map((s) => [s.title, s.position])).toEqual([["All", 0]]);
    expect(await t.db.$count(roadmapStepLesson)).toBe(1);
  });

  // Catches: a missing or empty content directory (usually a mis-pointed CONTENT_DIR)
  // archiving every live row of that kind. The content bypasses the loader so each kind can
  // be emptied alone.
  it.each<[keyof LoadedContent, string]>([
    ["labs", "labs"],
    ["notation", "notation"],
    ["courses", "courses"],
    ["roadmaps", "roadmaps"],
  ])("refuses to archive every live %s when the content has none", async (kind, dir) => {
    await seed();
    const before = await snapshot();
    const content = { ...(await loadContentFromDisk(root)), [kind]: [] };

    const error = await syncContent(t.db, content).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ContentError);
    expect((error as ContentError).issues).toEqual([
      { problem: dir, message: expect.stringMatching(/CONTENT_DIR/) as string },
    ]);
    expect(await snapshot()).toEqual(before);
  });

  // Catches: the guard making it impossible to retire the last roadmap on purpose, and the
  // flag named in the guard's message not being one the seed CLI accepts.
  it("archives every roadmap when that is explicitly allowed", async () => {
    await seed();
    await rm(file("roadmaps"), { recursive: true });
    const refused = (await seed().catch((e: unknown) => e)) as ContentError;
    expect(refused.issues[0]!.message).toContain(ALLOW_EMPTY_FLAGS.allowEmptyRoadmaps);
    expect((await seed({ allowEmptyRoadmaps: true })).roadmaps).toEqual({
      created: 0,
      updated: 0,
      unchanged: 0,
      archived: 1,
    });
  });

  // Catches: the guard blocking a first seed of content that has no study section yet.
  it("seeds content without a study section into an empty database", async () => {
    for (const dir of ["labs", "notation", "courses", "roadmaps"]) {
      await rm(file(dir), { recursive: true });
    }
    expect(await seed()).toMatchObject({
      labs: { created: 0, archived: 0 },
      courses: { created: 0, archived: 0 },
      roadmaps: { created: 0, archived: 0 },
    });
  });

  // Catches: a roadmap write failing after problems, plans and courses were written, leaving
  // one seed half applied. The input bypasses the loader so the failure comes from the sync.
  it("rolls back every write when a roadmap cannot be written", async () => {
    await seed();
    const before = await snapshot();
    const content = await loadContentFromDisk(root);
    const [fixture] = content.courses;
    const broken: LoadedContent = {
      ...content,
      courses: [
        { ...fixture!, title: "Changed", contentHash: "changed" },
        ...content.courses.slice(1),
      ],
      roadmaps: [
        {
          ...content.roadmaps[0]!,
          contentHash: "changed",
          steps: [{ title: "S", description: "D", lessons: [{ courseSlug: "x", slug: "y" }] }],
        },
      ],
    };
    await expect(syncContent(t.db, broken)).rejects.toThrow(/x\/y/);
    expect(await snapshot()).toEqual(before);
  });
});
