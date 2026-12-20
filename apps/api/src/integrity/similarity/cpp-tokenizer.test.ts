import { describe, expect, it } from "vitest";
import { tokenizeCpp } from "./cpp-tokenizer.js";

const texts = (source: string, options = {}) =>
  tokenizeCpp(source, options)
    .map((t) => t.text)
    .join(" ");

describe("tokenizeCpp", () => {
  // Each row is a disguise a copier uses, or a literal form a naive lexer splits wrongly
  // (which would leak the literal's contents into the token stream).
  it.each([
    [
      "line and block comments vanish",
      "int a = 1; // one\n/* two\n three */ a++;",
      "int $0 = NUM ; $0 ++ ;",
    ],
    ["comment markers inside strings are text", 's = "// not /* a comment";', "$0 = STR ;"],
    ["an escaped quote does not end a string", 's = "say \\"hi\\"";', "$0 = STR ;"],
    [
      "character literals, escaped ones too",
      "c = 'x'; d = '\\''; e = '\"';",
      "$0 = STR ; $1 = STR ; $2 = STR ;",
    ],
    ["encoding prefixes", 'a = u8"x"; b = L"y"; c = U\'z\';', "$0 = STR ; $1 = STR ; $2 = STR ;"],
    [
      "a raw string, whatever it holds, is one literal",
      's = R"xy(a)" "b\n)xy"; t = 1;',
      "$0 = STR ; $1 = NUM ;",
    ],
    [
      "numbers of every form are NUM",
      "x = 1'000'000ULL + 0x1F + 0b101 + 3.5e-2f + .5;",
      "$0 = NUM + NUM + NUM + NUM + NUM ;",
    ],
    [
      "an include is the directive and its header",
      '#include <bits/stdc++.h>\n#include "my.h"\n',
      '#include <bits/stdc++.h> ; #include "my.h" ;',
    ],
    [
      "a macro keeps its normalised body",
      "#define FOR(i, n) for (int i = 0; i < n; i++)\n",
      "#define $0 ( $1 , $2 ) for ( int $1 = NUM ; $1 < $2 ; $1 ++ ) ;",
    ],
    [
      "a spliced macro is one directive",
      "#define SQ(x) \\\n  ((x) * (x))\nint y;",
      "#define $0 ( $1 ) ( ( $1 ) * ( $1 ) ) ; int $2 ;",
    ],
    ["a # inside a line is not a directive", "a = b # c;", "$0 = $1 # $2 ;"],
    ["identifiers rename consistently", "int a = b; b = a;", "int $0 = $1 ; $1 = $0 ;"],
    [
      "library names are kept",
      "vector<int> v; sort(v.begin(), v.end()); cout << v.size();",
      "vector < int > $0 ; sort ( $0 . begin ( ) , $0 . end ( ) ) ; cout << $0 . size ( ) ;",
    ],
    [
      "a library name used as a variable is renamed",
      "int count = 0, first = p.first;",
      "int $0 = NUM , $1 = $2 . first ;",
    ],
    [
      "operators match longest first",
      "a <<= b >> c->d :: e <=> f;",
      "$0 <<= $1 >> $2 -> $3 :: $4 <=> $5 ;",
    ],
  ])("%s", (_name, source, expected) => {
    expect(texts(source)).toBe(expected);
  });

  it("keeps small integers only when asked, digit separators and suffixes included", () => {
    const source = "a = 0 + 1LL + 1'0 + 2.0;";
    expect(texts(source)).toBe("$0 = NUM + NUM + NUM + NUM ;");
    expect(texts(source, { keepIntegersUpTo: 10 })).toBe("$0 = 0 + 1 + 10 + NUM ;");
  });

  it("records each token's line, counting lines inside comments and raw strings", () => {
    const source = '/* a\nb */ int x;\nauto s = R"(\n)";\n#define Q \\\n 1\ny;';
    const lines = tokenizeCpp(source).map((t) => `${t.text}@${t.line}`);
    // prettier-ignore
    expect(lines).toEqual([
      "int@2", "$0@2", ";@2",
      "auto@3", "$1@3", "=@3", "STR@3", ";@4",
      "#define@5", "$2@5", "NUM@6", ";@6",
      "$3@7", ";@7",
    ]);
  });
});
