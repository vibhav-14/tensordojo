import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { asc, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { problem, testCase } from "../db/index.js";
import { createTestDb } from "../db/testing.js";
import { ContentError, loadContentFromDisk, loadProblemsFromDisk } from "./loader.js";
import { syncProblems } from "./sync.js";
import { validatePy } from "./validate-py.js";

// Program problems (`kind: program`): the API loader and content/tools/validate.py must accept
// the same problems and reject the same broken ones with the same message.

// validate.py runs every solution, which can exceed vitest's 5 s default under load.
vi.setConfig({ testTimeout: 60_000 });

const VALID_FIXTURE = fileURLToPath(new URL("./__fixtures__/valid", import.meta.url));
const PROGRAM_FIXTURE = fileURLToPath(new URL("./__fixtures__/program/gamma", import.meta.url));
const GAMMA = "problems/gamma";
const ALPHA = "problems/alpha";

let root: string;
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "tensordojo-program-"));
  await cp(VALID_FIXTURE, root, { recursive: true });
  await cp(PROGRAM_FIXTURE, path.join(root, GAMMA), { recursive: true });
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

const file = (rel: string) => path.join(root, ...rel.split("/"));
async function edit(rel: string, change: (text: string) => string) {
  const before = await readFile(file(rel), "utf8");
  const after = change(before);
  // A replace that matched nothing would make a case test the valid fixture.
  if (after === before) throw new Error(`edit of ${rel} changed nothing`);
  await writeFile(file(rel), after);
}
async function editCases(change: (cases: Record<string, unknown>[]) => unknown) {
  await edit(`${GAMMA}/tests.json`, (text) => {
    const cases = JSON.parse(text) as Record<string, unknown>[];
    return `${JSON.stringify(change(cases) ?? cases, null, 2)}\n`;
  });
}
const editYaml = (change: (text: string) => string) => edit(`${GAMMA}/problem.yaml`, change);

describe("a valid program problem", () => {
  // Catches: a validator rejecting the documented program format, or the loader dropping or
  // mis-mapping its languages, limits, checker, starters or stdin/stdout cases.
  it("loads with its spec and cases and passes validate.py", async () => {
    const gamma = (await loadProblemsFromDisk(root)).find((p) => p.slug === "gamma")!;

    expect(gamma).toMatchObject({
      kind: "program",
      functionMetadata: null,
      starterCode: "",
      program: {
        languages: ["python", "cpp"],
        timeMs: 2000,
        memoryMb: 256,
        checker: "tokens",
        starters: {
          python: await readFile(path.join(PROGRAM_FIXTURE, "starter.py"), "utf8"),
          cpp: await readFile(path.join(PROGRAM_FIXTURE, "starter.cpp"), "utf8"),
        },
      },
    });
    expect(gamma.testCases[0]).toEqual({
      key: "test-1",
      name: "case 1",
      inputs: { stdin: "1\n" },
      expected: { stdout: "2\n" },
      isPublic: true,
      position: 0,
    });
    expect(gamma.testCases.filter((c) => !c.isPublic)).toHaveLength(5);

    const py = await validatePy(root);
    expect(py.stdout).toContain("OK   gamma");
    expect(py).toMatchObject({ code: 0 });
  });

  it("reads explicit limits, a float checker and its tolerance", async () => {
    await editYaml((s) =>
      s.replace(
        "checker: tokens\n",
        "limits:\n  time_ms: 1500\n  memory_mb: 128\nchecker: float\ntolerance:\n  atol: 1.0e-3\n",
      ),
    );
    const gamma = (await loadProblemsFromDisk(root)).find((p) => p.slug === "gamma")!;
    expect(gamma.program).toMatchObject({ timeMs: 1500, memoryMb: 128, checker: "float" });
    expect(gamma).toMatchObject({ rtol: 1e-6, atol: 1e-3 });
    expect((await validatePy(root)).code).toBe(0);
  });

  // Catches (N3): a validator counting non-ASCII output as \uXXXX escapes (six bytes a
  // character) while the harness reports it as UTF-8 (two), rejecting output that fits.
  it("counts non-ASCII expected output as the UTF-8 the judge reports", async () => {
    await editCases((cases) =>
      cases.concat(
        Array.from({ length: 7 }, (_, i) => ({
          id: `accent-${i}`,
          name: "accents",
          stdin: "1\n",
          expected_stdout: "\u00e9".repeat(30_000), // 60 KB as UTF-8, 180 KB as \u escapes
          is_public: true,
        })),
      ),
    );
    const loaded = await loadProblemsFromDisk(root);
    expect(loaded.find((p) => p.slug === "gamma")!.testCases).toHaveLength(15);
    const py = await validatePy(root);
    expect(py.stdout).not.toMatch(/bytes of output as JSON/);
    expect(py.stdout).toMatch(/solution\.py does not match expected_stdout on accent-0/);
  });

  it("is seeded with its kind, spec and stdin/stdout cases", async () => {
    const t = await createTestDb();
    try {
      await syncProblems(t.db, await loadProblemsFromDisk(root));
      const [row] = await t.db.select().from(problem).where(eq(problem.slug, "gamma"));
      expect(row).toMatchObject({ kind: "program", functionMetadata: null, starterCode: "" });
      expect(row!.program?.languages).toEqual(["python", "cpp"]);
      const cases = await t.db
        .select({ inputs: testCase.inputs, expected: testCase.expected })
        .from(testCase)
        .where(eq(testCase.problemId, row!.id))
        .orderBy(asc(testCase.position));
      expect(cases[3]).toEqual({ inputs: { stdin: "-4\n" }, expected: { stdout: "-8\n" } });
      const [alpha] = await t.db.select().from(problem).where(eq(problem.slug, "alpha"));
      expect(alpha).toMatchObject({ kind: "function", program: null });
    } finally {
      await t.close();
    }
  });
});

describe("a problem from a company's published work", () => {
  // Catches: a company's work used without the section that credits it. Only validate.py reads
  // a statement's sections.
  it("needs a Source section", async () => {
    await editYaml((s) => `${s}company: Netflix\n`);
    const { code, stdout } = await validatePy(root);
    expect(code).not.toBe(0);
    expect(stdout).toContain("a problem with a company needs a '## Source' section");

    await edit(`${GAMMA}/statement.md`, (s) => `${s.trimEnd()}\n\n## Source\n\nNetflix.\n`);
    expect(await validatePy(root)).toMatchObject({ code: 0 });
  });
});

describe("rejecting a broken program problem", () => {
  // Each case breaks one thing. The loader and validate.py must both reject it, naming the same
  // problem (and only that problem) and the same cause, word for word.
  it.each<[string, () => Promise<unknown>, string, RegExp]>([
    [
      "an unknown kind",
      () => editYaml((s) => s.replace("kind: program", "kind: script")),
      GAMMA,
      /problem\.yaml: kind must be "function" or "program"/,
    ],
    [
      "a function contract on a program problem",
      () => editYaml((s) => `${s}function:\n  name: f\n`),
      GAMMA,
      /problem\.yaml: function is not allowed when kind is program/,
    ],
    [
      "program keys on a function problem",
      () => edit(`${ALPHA}/problem.yaml`, (s) => `${s}languages: [python]\n`),
      ALPHA,
      /problem\.yaml: languages is only allowed when kind is program/,
    ],
    [
      "a company name with stray characters",
      () => editYaml((s) => `${s}company: "Net/flix"\n`),
      GAMMA,
      /problem\.yaml: company: must be at most 40 letters, digits, spaces, & \. or -/,
    ],
    [
      "a blank company",
      () => editYaml((s) => `${s}company:\n`),
      GAMMA,
      /problem\.yaml: company: must be at most 40 letters, digits, spaces, & \. or -/,
    ],
    [
      "no languages",
      () => editYaml((s) => s.replace("languages: [python, cpp]\n", "")),
      GAMMA,
      /problem\.yaml: languages must be a non-empty list of python, cpp/,
    ],
    [
      "an unsupported language",
      () => editYaml((s) => s.replace("[python, cpp]", "[python, java]")),
      GAMMA,
      /problem\.yaml: languages must be a non-empty list of python, cpp/,
    ],
    [
      "a language listed twice",
      () => editYaml((s) => s.replace("[python, cpp]", "[python, cpp, python]")),
      GAMMA,
      /problem\.yaml: languages lists "python" more than once/,
    ],
    [
      "limits that are not a mapping",
      () => editYaml((s) => s.replace("checker:", "limits: [1000]\nchecker:")),
      GAMMA,
      /problem\.yaml: limits must be a mapping/,
    ],
    [
      "an unknown limit",
      () => editYaml((s) => s.replace("checker:", "limits:\n  stack_mb: 8\nchecker:")),
      GAMMA,
      /problem\.yaml: limits accepts only time_ms and memory_mb/,
    ],
    [
      "a time limit out of range",
      () => editYaml((s) => s.replace("checker:", "limits:\n  time_ms: 50\nchecker:")),
      GAMMA,
      /problem\.yaml: limits\.time_ms must be an integer from 500 to 10000/,
    ],
    [
      "a time limit too short for an interpreter to start",
      () => editYaml((s) => s.replace("checker:", "limits:\n  time_ms: 200\nchecker:")),
      GAMMA,
      /problem\.yaml: limits\.time_ms must be an integer from 500 to 10000/,
    ],
    [
      "a time limit written as a float",
      () => editYaml((s) => s.replace("checker:", "limits:\n  time_ms: 2000.0\nchecker:")),
      GAMMA,
      /problem\.yaml: limits\.time_ms must be an integer from 500 to 10000/,
    ],
    [
      "a memory limit out of range",
      () => editYaml((s) => s.replace("checker:", "limits:\n  memory_mb: 1024\nchecker:")),
      GAMMA,
      /problem\.yaml: limits\.memory_mb must be an integer from 64 to 512/,
    ],
    [
      "an unknown checker",
      () => editYaml((s) => s.replace("checker: tokens", "checker: regex")),
      GAMMA,
      /problem\.yaml: checker must be one of exact, tokens, float/,
    ],
    [
      "no checker",
      () => editYaml((s) => s.replace("checker: tokens\n", "")),
      GAMMA,
      /problem\.yaml: checker must be one of exact, tokens, float/,
    ],
    [
      "a tolerance without the float checker",
      () => editYaml((s) => `${s}tolerance:\n  rtol: 1.0e-3\n`),
      GAMMA,
      /problem\.yaml: tolerance is only allowed with checker float/,
    ],
    [
      "a listed language without its starter",
      () => rm(file(`${GAMMA}/starter.cpp`)),
      GAMMA,
      /starter\.cpp: required because languages lists cpp/,
    ],
    [
      "a starter for a language that is not listed",
      () => editYaml((s) => s.replace("[python, cpp]", "[python]")),
      GAMMA,
      /starter\.cpp: not allowed unless languages lists cpp/,
    ],
    [
      "a C++ starter on a function problem",
      () => cp(file(`${GAMMA}/starter.cpp`), file(`${ALPHA}/starter.cpp`)),
      ALPHA,
      /starter\.cpp: not allowed unless languages lists cpp/,
    ],
    [
      "tests.json that is not a list",
      () => editCases(() => ({ cases: [] })),
      GAMMA,
      /tests\.json: must be a non-empty array/,
    ],
    [
      "a function-style case",
      () =>
        editCases((cases) => {
          cases[0] = { id: "test-1", name: "x", inputs: { n: 1 }, expected: 2, is_public: true };
        }),
      GAMMA,
      /tests\.json: test-1 must have exactly the keys id, name, stdin, expected_stdout, is_public/,
    ],
    [
      "an expected output left for gen_expected.py",
      () =>
        editCases((cases) => {
          cases[0]!.expected_stdout = null;
        }),
      GAMMA,
      /tests\.json: test-1 expected_stdout is null \(run gen_expected\.py\)/,
    ],
    [
      "stdin that is not a string",
      () =>
        editCases((cases) => {
          cases[1]!.stdin = 5;
        }),
      GAMMA,
      /tests\.json: test-2 stdin must be a string/,
    ],
    [
      "stdin over the size cap",
      () =>
        editCases((cases) => {
          cases[1]!.stdin = "1".repeat(64 * 1024 + 1);
        }),
      GAMMA,
      /tests\.json: test-2 stdin must be at most 65536 bytes/,
    ],
    [
      "a case without an id",
      () =>
        editCases((cases) => {
          cases[2]!.id = "";
        }),
      GAMMA,
      /tests\.json: case 2 needs a string id/,
    ],
    [
      "a duplicate case id",
      () =>
        editCases((cases) => {
          cases[1]!.id = "test-1";
        }),
      GAMMA,
      /tests\.json: duplicate case id "test-1"/,
    ],
    [
      "is_public that is not a boolean",
      () =>
        editCases((cases) => {
          cases[0]!.is_public = "yes";
        }),
      GAMMA,
      /tests\.json: test-1 is_public must be true or false/,
    ],
    [
      "more test time in one judge call than the judge allows",
      () => editYaml((s) => s.replace("checker:", "limits:\n  time_ms: 5000\nchecker:")),
      GAMMA,
      /tests\.json: 5 hidden cases \* limits\.time_ms 5000 = 25000 ms, more than the 20000 ms one judge call may take/,
    ],
    [
      "more stdin and expected output in one judge call than a request may carry",
      () =>
        editCases((cases) =>
          cases.concat(
            Array.from({ length: 20 }, (_, i) => ({
              id: `big-${i}`,
              name: "big",
              stdin: "1".repeat(60_000),
              expected_stdout: "2".repeat(1_000),
              is_public: false,
            })),
          ),
        ),
      GAMMA,
      /tests\.json: the hidden cases hold \d+ bytes of stdin and expected_stdout as JSON, more than 1048576 for one judge call/,
    ],
    [
      "more expected output in one judge call than the judge reports",
      () =>
        editCases((cases) =>
          cases.concat(
            Array.from({ length: 10 }, (_, i) => ({
              id: `wide-${i}`,
              name: "wide",
              stdin: "1\n",
              expected_stdout: "\n".repeat(30_000), // escaped as \\n: two bytes each
              is_public: true,
            })),
          ),
        ),
      GAMMA,
      /tests\.json: the public cases expect \d+ bytes of output as JSON, more than 524288 for one judge call/,
    ],
    [
      // 9000 raw bytes each, but 54002 as the harness reports them: "<" is escaped as \u003c.
      "expected output that the judge's escaping of < pushes over its report",
      () =>
        editCases((cases) =>
          cases.concat(
            Array.from({ length: 10 }, (_, i) => ({
              id: `angle-${i}`,
              name: "angle brackets",
              stdin: "1\n",
              expected_stdout: "<".repeat(9_000),
              is_public: true,
            })),
          ),
        ),
      GAMMA,
      /tests\.json: the public cases expect \d+ bytes of output as JSON, more than 524288 for one judge call/,
    ],
    [
      "too few hidden cases",
      () =>
        editCases((cases) => {
          cases[3]!.is_public = true;
        }),
      GAMMA,
      /tests\.json: needs at least 5 hidden cases, has 4/,
    ],
  ])("%s", async (_label, breakContent, target, cause) => {
    await breakContent();
    const item = target.split("/")[1]!;

    const error = await loadContentFromDisk(root).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ContentError);
    const issues = (error as ContentError).issues;
    expect(issues.map((i) => i.problem)).toEqual(issues.map(() => item));
    expect(issues.map((i) => i.message).join("\n")).toMatch(cause);

    const py = await validatePy(root);
    expect(py.code).toBe(1);
    expect(py.stdout.match(/^FAIL .*$/gm)).toEqual([`FAIL ${item}`]);
    expect(py.stdout).toMatch(cause);
    expect(py.stdout).not.toMatch(/validator crashed|Traceback/);
  });
});
