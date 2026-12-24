// C++ source to the normalised token stream.
//
// Comments vanish, every string or character literal is STR (raw strings included), and a
// preprocessor line is kept as a short token run: `#include` and its header, or `#define`
// and the macro's normalised body, ended by `;`. Macros are kept because a copied template's
// macros are part of what was copied.
import {
  IDENTIFIER,
  IdentifierRenamer,
  type KnownNames,
  STR,
  type Token,
  type TokenizeOptions,
  codePointAt,
  countNewlines,
  isCalledOrMember,
  matchOperator,
  normaliseNumber,
  normaliseSource,
  readSticky,
  sortLongestFirst,
  words,
} from "./tokens.js";

const KEYWORDS = words(`
  alignas alignof asm auto bool break case catch char char8_t char16_t char32_t class const
  consteval constexpr constinit const_cast continue co_await co_return co_yield decltype
  default delete do double dynamic_cast else enum explicit export extern false float for
  friend goto if inline int long mutable namespace new noexcept nullptr operator private
  protected public register reinterpret_cast requires return short signed sizeof static
  static_assert static_cast struct switch template this thread_local throw true try typedef
  typeid typename union unsigned using virtual void volatile wchar_t while main
`);

/** Standard library names that are rarely a variable's name. */
const LIBRARY_NAMES = words(`
  std cin cout cerr endl ios ios_base sync_with_stdio printf scanf puts getchar putchar
  freopen stdin stdout string vector array deque list map multimap set multiset unordered_map
  unordered_set priority_queue queue stack pair tuple bitset greater less make_pair make_tuple
  numeric_limits size_t int64_t uint64_t int32_t uint32_t INT_MAX INT_MIN LLONG_MAX LLONG_MIN
  memset push_back emplace_back pop_back lower_bound upper_bound
`);

/** Library functions and members whose names double as variable names. */
const CALLED_NAMES = words(`
  tie get first second push emplace pop top front back insert erase find count size empty
  clear begin end rbegin rend sort stable_sort reverse unique fill min max swap abs accumulate
  iota gcd lcm sqrt pow llabs fabs floor ceil log2 to_string stoi stoll getline
`);

const KNOWN: KnownNames = {
  always: new Set([...KEYWORDS, ...LIBRARY_NAMES]),
  whenCalledOrMember: new Set(CALLED_NAMES),
};
const MEMBER_OPERATORS = new Set([".", "->", "::"]);

const OPERATORS = sortLongestFirst(
  words(`
  <<= >>= <=> ... ->* -> :: ++ -- << >> <= >= == != && || += -= *= /= %= &= |= ^= .*
  + - * / % & | ^ ~ ! < > = ( ) [ ] { } , ; : ? .
`),
);

const NUMBER =
  /(?:0[xX][0-9a-fA-F']*(?:\.[0-9a-fA-F']*)?(?:[pP][+-]?\d+)?|0[bB][01']+|(?:\d[\d']*(?:\.[\d']*)?|\.\d[\d']*)(?:[eE][+-]?\d+)?)[uUlLfFzZ]*/y;
/** Encoding prefixes, with R for a raw string: u8"", L"", R"()", u8R"()" and so on. */
const LITERAL_PREFIX = /^(?:u8|u|U|L)?R?$/;
const DIRECTIVE = /#[ \t]*([A-Za-z_]+)/y;
const INCLUDE_TARGET = /[ \t]*(<[^>\n]*>|"[^"\n]*")/y;
/** A line splice: a backslash, optional trailing blanks (GCC accepts them), a newline. */
const SPLICE = /\\[ \t]*\n/y;
/** The standard caps a raw string's delimiter at 16 characters from a restricted set. */
const RAW_DELIMITER = /[^\s()\\]{0,16}\(/y;

/** The length of a line splice starting at `pos`, or 0. */
const spliceLength = (source: string, pos: number): number =>
  readSticky(SPLICE, source, pos)?.length ?? 0;

/** The index just past a quoted literal starting at `quoteAt`; stops at an unescaped newline. */
function skipQuoted(source: string, quoteAt: number): number {
  const quote = source[quoteAt];
  let i = quoteAt + 1;
  while (i < source.length) {
    const ch = source[i];
    if (ch === "\\") i += spliceLength(source, i) || 2;
    else if (ch === quote) return i + 1;
    else if (ch === "\n") return i;
    else i++;
  }
  return source.length;
}

/**
 * The index just past a raw string `R"delim( ... )delim"` whose `"` is at `quoteAt`. A
 * malformed delimiter is read as an ordinary string, so no stray `(` far away is mistaken
 * for one.
 */
function skipRawString(source: string, quoteAt: number): number {
  const opening = readSticky(RAW_DELIMITER, source, quoteAt + 1);
  if (opening === undefined) return skipQuoted(source, quoteAt);
  const terminator = `)${opening.slice(0, -1)}"`;
  const close = source.indexOf(terminator, quoteAt + 1 + opening.length);
  return close === -1 ? source.length : close + terminator.length;
}

/** Normalises C++ source into tokens; see the file comment for what is kept. */
export function tokenizeCpp(input: string, options: TokenizeOptions = {}): Token[] {
  const source = normaliseSource(input);
  const tokens: Token[] = [];
  const renamer = new IdentifierRenamer(KNOWN);
  let pos = 0;
  let line = 1;
  let atLineStart = true;
  let inDirective = false;

  const push = (text: string) => tokens.push({ text, line });

  /** Pushes STR for the literal from `start` to `end` and moves past it. */
  const pushLiteral = (start: number, end: number) => {
    const startLine = line;
    line += countNewlines(source, start, end);
    tokens.push(
      line === startLine ? { text: STR, line } : { text: STR, line: startLine, endLine: line },
    );
    pos = end;
  };

  while (pos < source.length) {
    const ch = source[pos]!;
    if (ch === "\n") {
      if (inDirective) push(";");
      inDirective = false;
      atLineStart = true;
      pos++;
      line++;
      continue;
    }
    if (ch === " " || ch === "\t" || ch === "\f" || ch === "\v") {
      pos++;
      continue;
    }
    const splice = spliceLength(source, pos);
    if (splice > 0) {
      // The next physical line continues this one, in a macro or anywhere.
      pos += splice;
      line++;
      continue;
    }
    if (source.startsWith("//", pos)) {
      // A splice at the end of a line comment carries the comment onto the next line.
      while (pos < source.length && source[pos] !== "\n") {
        const commentSplice = spliceLength(source, pos);
        if (commentSplice > 0) line++;
        pos += commentSplice || 1;
      }
      continue;
    }
    if (source.startsWith("/*", pos)) {
      const close = source.indexOf("*/", pos + 2);
      const end = close === -1 ? source.length : close + 2;
      line += countNewlines(source, pos, end);
      pos = end;
      continue;
    }

    const wasAtLineStart = atLineStart;
    atLineStart = false;
    if (ch === "#" && wasAtLineStart) {
      pos = directive(pos);
      continue;
    }
    if (ch === '"' || ch === "'") {
      pushLiteral(pos, skipQuoted(source, pos));
      continue;
    }
    if (/\d/.test(ch) || (ch === "." && /\d/.test(source[pos + 1] ?? ""))) {
      const lexeme = readSticky(NUMBER, source, pos)!;
      push(normaliseNumber(lexeme, options));
      pos += lexeme.length;
      continue;
    }
    const word = readSticky(IDENTIFIER, source, pos);
    if (word === undefined) {
      const op = matchOperator(source, pos, OPERATORS) ?? codePointAt(source, pos);
      push(op);
      pos += op.length;
      continue;
    }
    const after = pos + word.length;
    const next = source[after];
    if (LITERAL_PREFIX.test(word) && next === '"') {
      pushLiteral(
        pos,
        word.endsWith("R") ? skipRawString(source, after) : skipQuoted(source, after),
      );
    } else if (LITERAL_PREFIX.test(word) && !word.endsWith("R") && next === "'") {
      pushLiteral(pos, skipQuoted(source, after));
    } else {
      push(renamer.rename(word, isCalledOrMember(source, after, tokens.at(-1), MEMBER_OPERATORS)));
      pos = after;
    }
  }
  if (inDirective) push(";");
  return tokens;

  /** Handles a directive at `at`; returns where tokenising continues. */
  function directive(at: number): number {
    DIRECTIVE.lastIndex = at;
    const match = DIRECTIVE.exec(source);
    if (match === null) {
      push("#");
      return at + 1;
    }
    const keyword = `#${match[1]}`;
    push(keyword);
    let next = at + match[0].length;
    if (keyword === "#include" || keyword === "#import") {
      // The header is one token: renaming `bits/stdc++.h` would only add noise.
      INCLUDE_TARGET.lastIndex = next;
      const target = INCLUDE_TARGET.exec(source);
      if (target !== null) {
        push(target[1]!);
        next += target[0].length;
      }
    }
    inDirective = true;
    return next;
  }
}
