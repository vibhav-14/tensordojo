import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { asc, eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { problem, studyPlan, studyPlanItem, studyPlanSection } from "../db/index.js";
import { createTestDb, type TestDb } from "../db/testing.js";
import {
  ContentError,
  loadContentFromDisk,
  loadStudyPlansFromDisk,
  studyPlanHash,
  SYNC_FORMAT_VERSION,
} from "./loader.js";
import { syncContent, syncProblems } from "./sync.js";

const run = promisify(execFile);
const VALID_FIXTURE = fileURLToPath(new URL("./__fixtures__/valid", import.meta.url));
const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url));
const VALIDATE_PY = path.join(REPO_ROOT, "content", "tools", "validate.py");
// The judge's virtualenv has NumPy, which validate.py needs; CI installs it globally instead.
const JUDGE_VENV_PYTHON = path.join(
  REPO_ROOT,
  "apps",
  "judge",
  ".venv",
  ...(process.platform === "win32" ? ["Scripts", "python.exe"] : ["bin", "python"]),
);
const PYTHON = existsSync(JUDGE_VENV_PYTHON) ? JUDGE_VENV_PYTHON : "python";
const PLAN = "starter-plan.yaml";

let t: TestDb;
let root: string;

beforeEach(async () => {
  t = await createTestDb();
  root = await mkdtemp(path.join(tmpdir(), "tensordojo-plans-"));
  await cp(VALID_FIXTURE, root, { recursive: true });
});
afterEach(async () => {
  await t.close();
  await rm(root, { recursive: true, force: true });
});

const seed = async () => syncContent(t.db, await loadContentFromDisk(root));
const planPath = (file = PLAN) => path.join(root, "study-plans", file);

async function editPlan(change: (text: string) => string, file = PLAN) {
  await writeFile(planPath(file), change(await readFile(planPath(file), "utf8")));
}

/** Every problem and plan row a sync can write, with its xmin (it changes on every rewrite). */
async function snapshot() {
  const res = (await t.db.execute(sql`
    select 'problem' as t, slug as k, xmin::text as x, '' as v from problem
    union all select 'study_plan', slug, xmin::text, is_archived::text from study_plan
    union all select 'section', plan_id || '/' || position, xmin::text, title
      from study_plan_section
    union all select 'item', section_id || '/' || problem_id, xmin::text, position::text
      from study_plan_item
    order by 1, 2`)) as unknown as { rows: Record<string, string>[] };
  return res.rows;
}

/** The plan as stored: sections in order, each with its problem slugs in order. */
async function storedPlan(slug: string) {
  const [plan] = await t.db.select().from(studyPlan).where(eq(studyPlan.slug, slug));
  const sections = await t.db
    .select()
    .from(studyPlanSection)
    .where(eq(studyPlanSection.planId, plan!.id))
    .orderBy(asc(studyPlanSection.position));
  const withItems = [];
  for (const s of sections) {
    const items = await t.db
      .select({ slug: problem.slug })
      .from(studyPlanItem)
      .innerJoin(problem, eq(problem.id, studyPlanItem.problemId))
      .where(eq(studyPlanItem.sectionId, s.id))
      .orderBy(asc(studyPlanItem.position));
    withItems.push({
      id: s.id,
      title: s.title,
      description: s.description,
      problems: items.map((i) => i.slug),
    });
  }
  return { plan: plan!, sections: withItems };
}

/** Runs content/tools/validate.py on a content root and returns its exit code and output. */
async function validatePy(contentRoot: string): Promise<{ code: number; stdout: string }> {
  try {
    const { stdout } = await run(PYTHON, [VALIDATE_PY, "--root", contentRoot]);
    return { code: 0, stdout };
  } catch (err) {
    const failed = err as { code?: unknown; stdout?: string };
    // A non-numeric code (ENOENT) means Python itself could not run: that is a test failure.
    if (typeof failed.code !== "number") throw err;
    return { code: failed.code, stdout: failed.stdout ?? "" };
  }
}

describe("the real content tree", () => {
  // Catches: the loader disagreeing with content/README.md or validate.py on the real plans.
  it("loads both study plans with every section and problem", async () => {
    const { studyPlans } = await loadContentFromDisk();
    expect(studyPlans.map((p) => [p.slug, p.position, p.isPremium])).toEqual([
      ["neural-network-building-blocks", 2, false],
      ["numpy-foundations", 1, false],
    ]);
    expect(studyPlans.map((p) => p.sections.map((s) => s.problemSlugs.length))).toEqual([
      [2, 2, 1],
      [2, 2, 2],
    ]);
  });

  // Catches: a re-seed rewriting plan rows or replacing sections when nothing changed.
  it("seeds problems and plans once and is a no-op the second time", async () => {
    const content = await loadContentFromDisk();
    expect((await syncContent(t.db, content)).studyPlans).toEqual({
      created: 2,
      updated: 0,
      unchanged: 0,
      archived: 0,
    });
    const before = await snapshot();
    expect(await syncContent(t.db, await loadContentFromDisk())).toEqual({
      problems: { created: 0, updated: 0, unchanged: 10, archived: 0, testCases: 0 },
      studyPlans: { created: 0, updated: 0, unchanged: 2, archived: 0 },
    });
    expect(await snapshot()).toEqual(before);
    expect(await t.db.$count(studyPlanItem)).toBe(11);
  });
});

describe("rejecting malformed study plans", () => {
  // Each case breaks one plan file. The loader and validate.py must both reject it for the
  // same cause, and a seed must abort before writing anything (including the valid problems).
  it.each<[string, () => Promise<void>, RegExp, string?]>([
    ["unknown top-level key", () => editPlan((s) => `${s}author: me\n`), /unknown key "author"/],
    [
      "unknown section key",
      () => editPlan((s) => s.replace('    description: "Add one."', "    notes: x")),
      /sections\.0: unknown key "notes"/,
    ],
    [
      "no sections",
      () => editPlan((s) => s.replace(/sections:\n[\s\S]*$/, "sections: []\n")),
      /sections: needs at least one section/,
    ],
    [
      "a section with no problems",
      () => editPlan((s) => s.replace("problems: [beta]", "problems: []")),
      /sections\.1\.problems: needs at least one problem/,
    ],
    [
      "unknown problem slug",
      () => editPlan((s) => s.replace("problems: [beta]", "problems: [beta, gamma]")),
      /sections\.1\.problems\.1: unknown problem slug "gamma"/,
    ],
    [
      "a problem listed twice in one plan",
      () => editPlan((s) => s.replace("problems: [beta]", "problems: [beta, alpha]")),
      /sections\.1\.problems\.1: problem "alpha" appears more than once in the plan/,
    ],
    [
      "slug not matching the file name",
      () => editPlan((s) => s.replace("slug: starter-plan", "slug: other-plan")),
      /slug "other-plan" must equal the file name "starter-plan"/,
    ],
    [
      "a file that is not <slug>.yaml",
      () => cp(planPath(), planPath("starter-plan.yml")),
      /not a <slug>\.yaml file/,
      "starter-plan.yml",
    ],
  ])(
    "%s",
    async (_label, breakPlan, cause, file = PLAN) => {
      await seed();
      const before = await snapshot();
      await breakPlan();

      const error = await seed().catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ContentError);
      const issues = (error as ContentError).issues;
      expect(issues.map((i) => i.problem)).toEqual(issues.map(() => `study-plans/${file}`));
      expect(issues.map((i) => i.message).join("\n")).toMatch(cause);
      expect(await snapshot()).toEqual(before);

      const py = await validatePy(root);
      expect(py.code).toBe(1);
      expect(py.stdout).toContain(`FAIL study-plans/${file}`);
      expect(py.stdout).toMatch(cause);
      expect(py.stdout).toContain("2/2 problems OK");
    },
    60_000,
  );

  // Catches: validate.py and the loader disagreeing on the valid fixture itself, which would
  // make every case above pass for the wrong reason.
  it("both accept the valid fixture", async () => {
    const plans = await loadStudyPlansFromDisk(root);
    expect(plans.map((p) => p.slug)).toEqual(["starter-plan"]);
    const py = await validatePy(root);
    expect(py).toMatchObject({ code: 0 });
    expect(py.stdout).toContain("1/1 study plans OK");
  }, 60_000);

  // Catches: a broken problem hiding a broken plan (or the reverse) until the next fix round.
  it("reports problem and plan issues together", async () => {
    await rm(path.join(root, "problems", "beta", "solution.py"));
    await editPlan((s) => `${s}author: me\n`);
    const error = (await loadContentFromDisk(root).catch((e: unknown) => e)) as ContentError;
    expect(error.issues.map((i) => i.problem)).toEqual(["beta", `study-plans/${PLAN}`]);
  });
});

describe("syncing study plans", () => {
  // Catches: plan fields lost between YAML and the row, or sections and items out of order.
  it("stores every plan field, with is_premium defaulting to false", async () => {
    await seed();
    const { plan, sections } = await storedPlan("starter-plan");
    expect(plan).toMatchObject({
      title: "Starter Plan",
      description: "A fixture plan.\n\nIt has two sections.",
      isPremium: false,
      position: 1,
      isArchived: false,
    });
    expect(plan.contentHash).toMatch(/^[0-9a-f]{64}$/);
    expect(
      sections.map(({ title, description, problems }) => [title, description, problems]),
    ).toEqual([
      ["First steps", "Add one.", ["alpha"]],
      ["Next steps", null, ["beta"]],
    ]);
  });

  // Catches: an edit appending to the old sections instead of replacing them, or rewriting
  // plans that did not change.
  it("replaces the sections of an edited plan and leaves other plans untouched", async () => {
    await cp(planPath(), planPath("second-plan.yaml"));
    await editPlan((s) => s.replace("slug: starter-plan", "slug: second-plan"), "second-plan.yaml");
    await seed();
    const old = await storedPlan("starter-plan");
    const secondBefore = (await snapshot()).filter((r) => r.k === "second-plan");

    await editPlan((s) =>
      s
        .replace(/sections:\n[\s\S]*$/, "sections:\n")
        .concat('  - title: "Everything"\n    problems: [beta, alpha]\n'),
    );
    expect((await seed()).studyPlans).toEqual({
      created: 0,
      updated: 1,
      unchanged: 1,
      archived: 0,
    });

    const edited = await storedPlan("starter-plan");
    expect(edited.plan.id).toBe(old.plan.id);
    expect(edited.sections.map(({ title, problems }) => [title, problems])).toEqual([
      ["Everything", ["beta", "alpha"]],
    ]);
    expect(edited.sections.map((s) => s.id)).not.toContain(old.sections[0]!.id);
    expect(await t.db.$count(studyPlanSection)).toBe(3);
    expect((await snapshot()).filter((r) => r.k === "second-plan")).toEqual(secondBefore);
  });

  // Catches: a plan removed from content staying listed (or being deleted, losing its id
  // for anyone who bookmarked it), and a returning plan staying hidden.
  it("archives a removed plan and restores it when it returns", async () => {
    await seed();
    const { plan } = await storedPlan("starter-plan");
    const saved = await readFile(planPath(), "utf8");
    await rm(planPath());

    expect((await seed()).studyPlans).toEqual({
      created: 0,
      updated: 0,
      unchanged: 0,
      archived: 1,
    });
    expect((await storedPlan("starter-plan")).plan.isArchived).toBe(true);

    await writeFile(planPath(), saved);
    expect((await seed()).studyPlans).toEqual({
      created: 0,
      updated: 1,
      unchanged: 0,
      archived: 0,
    });
    const restored = await storedPlan("starter-plan");
    expect(restored.plan).toMatchObject({ id: plan.id, isArchived: false });
    expect(restored.sections.map((s) => s.problems)).toEqual([["alpha"], ["beta"]]);
  });

  // Catches: a plan write failing after the problems were written, leaving the two halves of
  // one seed out of step. The input bypasses the loader so the failure comes from the sync.
  it("rolls back the problem writes when a plan cannot be written", async () => {
    await seed();
    const before = await snapshot();
    const content = await loadContentFromDisk(root);
    const [alpha, beta] = content.problems;
    const [plan] = content.studyPlans;
    const broken = {
      problems: [{ ...alpha!, title: "Changed", contentHash: "changed" }, beta!],
      studyPlans: [
        {
          ...plan!,
          contentHash: "changed",
          sections: [{ title: "S", description: null, problemSlugs: ["gamma"] }],
        },
      ],
    };

    await expect(syncContent(t.db, broken)).rejects.toThrow(/gamma/);
    expect(await snapshot()).toEqual(before);
  });

  // Catches: syncProblems, kept for existing callers, archiving or rewriting study plans.
  it("syncProblems leaves study plans alone", async () => {
    await seed();
    const before = (await snapshot()).filter((r) => r.t !== "problem");
    await syncProblems(t.db, (await loadContentFromDisk(root)).problems);
    expect((await snapshot()).filter((r) => r.t !== "problem")).toEqual(before);
  });
});

describe("study plan hash", () => {
  // Catches: a change to how plans map to rows never reaching plans whose files did not change.
  it("depends on the file text and the sync format version", () => {
    expect(studyPlanHash("a")).toBe(studyPlanHash("a", SYNC_FORMAT_VERSION));
    expect(studyPlanHash("a", SYNC_FORMAT_VERSION + 1)).not.toBe(studyPlanHash("a"));
    expect(studyPlanHash("b")).not.toBe(studyPlanHash("a"));
  });
});
