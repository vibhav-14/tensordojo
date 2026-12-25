// Inputs a cheater, or a broken editor, could hand in. Each must neither throw nor stall,
// because one bad submission must never stop the check for a whole contest.
import { describe, expect, it } from "vitest";
import * as F from "./__fixtures__/solutions.js";
import { tokenizeCpp } from "./cpp-tokenizer.js";
import { tokenizePython } from "./python-tokenizer.js";
import {
  LIMITS,
  type Submission,
  UnscorableSubmissionError,
  comparePair,
  findSimilarPairs,
} from "./similarity.js";
import type { Token } from "./tokens.js";

/** Far above what any of these inputs needs when linear; a quadratic scan takes minutes. */
const FAST_MS = 2_000;

const texts = (tokens: Token[]) => tokens.map((t) => t.text).join(" ");

function timed<T>(run: () => T): T {
  const started = performance.now();
  const result = run();
  expect(performance.now() - started).toBeLessThan(FAST_MS);
  return result;
}

describe("hostile tokeniser input finishes fast without throwing", () => {
  it.each([
    [
      "python: an unterminated f-string field full of quotes",
      "python",
      `s = f"{${"'".repeat(60_000)}`,
    ],
    ["python: f-strings nested 20,000 deep", "python", `s = ${"f'{".repeat(20_000)}`],
    ["python: an unterminated triple-quoted string", "python", `s = """${"x\n".repeat(50_000)}`],
    ["python: one 200,000-character line", "python", `x = ${"a + ".repeat(50_000)}a`],
    ["c++: an unterminated block comment", "cpp", `int a; /*${" x\n".repeat(50_000)}`],
    ["c++: an unterminated string", "cpp", `s = "${"x".repeat(200_000)}`],
    ["c++: raw-string openers with no delimiter", "cpp", `R"${'R"'.repeat(50_000)}(`],
    ["c++: one 200,000-character line", "cpp", `x = ${"a + ".repeat(50_000)}a;`],
  ] as const)("%s", (_name, language, source) => {
    const tokenize = language === "python" ? tokenizePython : tokenizeCpp;
    expect(() => timed(() => tokenize(source))).not.toThrow();
  });
});

describe("evasions that must not change the tokens", () => {
  it.each([
    ["python", tokenizePython, F.PY_KADANE],
    ["c++", tokenizeCpp, F.CPP_WINDOW],
  ] as const)("%s: CR-only, CRLF and a byte order mark tokenise like LF", (_n, tokenize, src) => {
    // With CR-only endings a `//` comment would otherwise swallow the rest of the file.
    const expected = tokenize(src);
    expect(tokenize(src.replaceAll("\n", "\r"))).toEqual(expected);
    expect(tokenize(src.replaceAll("\n", "\r\n"))).toEqual(expected);
    expect(tokenize(`\uFEFF${src}`)).toEqual(expected);
  });

  it.each([
    ["python", tokenizePython, "x = 1\ny = x + 1\n", "𝐱 = 1\n𝐲 = 𝐱 + 1\n"],
    ["c++", tokenizeCpp, "int x = 1; int y = x + 1;", "int 𝐱 = 1; int 𝐲 = 𝐱 + 1;"],
  ] as const)(
    "%s: astral-plane letters are identifiers, renamed like any",
    (_n, tokenize, a, b) => {
      expect(texts(tokenize(b))).toBe(texts(tokenize(a)));
    },
  );
});

describe("c++ preprocessor and splice edges", () => {
  const lines = (source: string) => tokenizeCpp(source).map((t) => `${t.text}@${t.line}`);

  it("keeps a directive on its own line, so names and lines never drift", () => {
    // Directive patterns that crossed newlines made `#int` here and pulled `<x>` onto line 1.
    expect(lines("#\nint x;")).toEqual(["#@1", "int@2", "$0@2", ";@2"]);
    expect(lines("#include\n<x>\nint y;")).toEqual([
      "#include@1",
      ";@1",
      "<@2",
      "$0@2",
      ">@2",
      "int@3",
      "$1@3",
      ";@3",
    ]);
  });

  it("splices a backslash followed by blanks, inside strings and line comments too", () => {
    expect(lines("#define A 1 \\  \n + 2\nint z;")).toEqual([
      "#define@1",
      "$0@1",
      "NUM@1",
      "+@2",
      "NUM@2",
      ";@2",
      "int@3",
      "$1@3",
      ";@3",
    ]);
    expect(texts(tokenizeCpp('s = "a\\\r\nb"; t = 1;'))).toBe("$0 = STR ; $1 = NUM ;");
    expect(lines("// note \\\nstill comment\nint w;")).toEqual(["int@3", "$0@3", ";@3"]);
  });

  it("treats a stray $ as a symbol, never as a placeholder", () => {
    expect(texts(tokenizeCpp("a $ b;"))).toBe("$0 $ $1 ;");
  });
});

describe("unscorable submissions are listed and the batch goes on", () => {
  const kadane: Submission = { id: "kadane", language: "python", source: F.PY_KADANE };
  const copy: Submission = { id: "copy", language: "python", source: F.PY_KADANE_DISGUISED };
  const tooManyTokens = `${"a, ".repeat(30)}\n`.repeat(Math.ceil(LIMITS.tokens / 60) + 1);

  it.each([
    ["contains-nul", `x = 1\0\n`],
    ["too-large", "x = 1\n".repeat(LIMITS.sourceChars / 6 + 1)],
    ["line-too-long", `x = "${"y".repeat(LIMITS.lineChars)}"\n`],
    ["too-many-tokens", tooManyTokens],
  ])("%s", (reason, source) => {
    const bad: Submission = { id: "bad", language: "python", source };
    const report = findSimilarPairs([bad, kadane, copy]);
    expect(report.unscorable).toEqual([{ id: "bad", reason, detail: expect.any(String) }]);
    expect(report.pairs.map((p) => `${p.a}~${p.b}`)).toEqual(["kadane~copy"]);
  });

  it("makes comparePair throw a typed error naming the submission and reason", () => {
    const bad: Submission = { id: "bad", language: "cpp", source: "int\0 x;" };
    expect(() => comparePair(kadane, bad)).toThrow(UnscorableSubmissionError);
    expect(() => comparePair(kadane, bad)).toThrow(/bad.*contains-nul/);
  });
});
