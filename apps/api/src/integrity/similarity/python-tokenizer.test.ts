import { describe, expect, it } from "vitest";
import { tokenizePython } from "./python-tokenizer.js";

const texts = (source: string, options = {}) =>
  tokenizePython(source, options)
    .map((t) => t.text)
    .join(" ");

describe("tokenizePython", () => {
  // Each row is a disguise a copier uses, or a literal form a naive lexer splits wrongly
  // (which would leak the literal's contents into the token stream).
  it.each([
    [
      "comments and blank lines vanish",
      "x = 1  # set x\n\n# alone\ny = x\n",
      "$0 = NUM ; $1 = $0 ;",
    ],
    [
      "a docstring is dropped like a comment",
      'def f():\n    """Doc."""\n    return 1\n',
      "def $0 ( ) { return NUM ; }",
    ],
    ["a triple-quoted string is one literal", "s = '''a\n'b'\nc'''\n", "$0 = STR ;"],
    ["an escaped quote does not end a string", "s = 'it\\'s' + \"q\\\"\"\n", "$0 = STR + STR ;"],
    [
      "string prefixes",
      "a = rb'\\d' + Rb\"x\" + u'y' + br'''z'''\n",
      "$0 = STR + STR + STR + STR ;",
    ],
    [
      "an f-string with nested quotes is one literal",
      's = f"{d[\'k\']:>{w}} {x["a"]}"\n',
      "$0 = STR ;",
    ],
    ["an f-string's doubled braces are text", "s = f'{{x}} {y}'\n", "$0 = STR ;"],
    [
      "numbers of every form are NUM",
      "a = 0x1F + 1_000 + 3.5e-2 + .5 + 2j + 0o17\n",
      "$0 = NUM + NUM + NUM + NUM + NUM + NUM ;",
    ],
    ["a backslash joins lines", "total = a + \\\n    b\n", "$0 = $1 + $2 ;"],
    ["open brackets join lines", "total = f(a,\n          b)\n", "$0 = $1 ( $2 , $3 ) ;"],
    ["a block becomes braces", "if x:\n    y = 1\nz = 2\n", "if $0 { $1 = NUM ; } $2 = NUM ;"],
    [
      "nested blocks close together",
      "for i in r:\n  if i:\n    pass\nq = 1\n",
      "for $0 in $1 { if $0 { pass ; } } $2 = NUM ;",
    ],
    ["tabs and spaces indent alike", "if x:\n\ty = 1\n", "if $0 { $1 = NUM ; }"],
    ["identifiers rename consistently", "a = b\nb = a\n", "$0 = $1 ; $1 = $0 ;"],
    [
      "library names are kept",
      "n = int(input())\nprint(sorted(range(n)))\n",
      "$0 = int ( input ( ) ) ; print ( sorted ( range ( $0 ) ) ) ;",
    ],
    [
      "a library name used as a variable is renamed",
      "max = 0\ncount = max + 1\nx.count(1)\n",
      "$0 = NUM ; $1 = $0 + NUM ; $2 . count ( NUM ) ;",
    ],
    ["unicode identifiers", "café = 1\n", "$0 = NUM ;"],
    ["an unterminated string stops at its line", "s = 'oops\nt = 1\n", "$0 = STR ; $1 = NUM ;"],
  ])("%s", (_name, source, expected) => {
    expect(texts(source)).toBe(expected);
  });

  it("keeps small integers only when asked, so i + 1 and i + 2 can differ", () => {
    const source = "a = 0 + 1 + 2 + 3 + 10 + 1.0\n";
    expect(texts(source)).toBe("$0 = NUM + NUM + NUM + NUM + NUM + NUM ;");
    expect(texts(source, { keepIntegersUpTo: 2 })).toBe("$0 = 0 + 1 + 2 + NUM + NUM + NUM ;");
  });

  it("records each token's line, counting lines inside strings and joined lines", () => {
    const source = 'x = """a\nb"""\ny = (1,\n     2)\n\nz = 3\n';
    const lines = tokenizePython(source).map((t) => `${t.text}@${t.line}`);
    expect(lines).toEqual([
      "$0@1",
      "=@1",
      "STR@1",
      ";@1",
      "$1@3",
      "=@3",
      "(@3",
      "NUM@3",
      ",@3",
      "NUM@4",
      ")@4",
      ";@4",
      "$2@6",
      "=@6",
      "NUM@6",
      ";@6",
    ]);
  });
});
