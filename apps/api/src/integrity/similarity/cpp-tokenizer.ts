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
  countNewlines,
  isCalledOrMember,
  matchOperator,
  normaliseNumber,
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
const DIRECTIVE = /#\s*([A-Za-z_]+)/y;
const INCLUDE_TARGET = /\s*(<[^>\n]*>|"[^"\n]*")/y;

/** The index just past a quoted literal starting at `quoteAt`; stops at an unescaped newline. */
function skipQuoted(source: string, quoteAt: number): number {
  const quote = source[quoteAt];
  let i = quoteAt + 1;
  while (i < source.length) {
    const ch = source[i];
    if (ch === "\\") i += 2;
    else if (ch === quote) return i + 1;
    else if (ch === "\n") return i;
    else i++;
  }
  return source.length;
}

/** The index just past a raw string `R"delim( ... )delim"` whose `"` is at `quoteAt`. */
function skipRawString(source: string, quoteAt: number): number {
  const open = source.indexOf("(", quoteAt);
  if (open === -1) return source.length;
  const terminator = `)${source.slice(quoteAt + 1, open)}"`;
  const close = source.indexOf(terminator, open + 1);
  return close === -1 ? source.length : close + terminator.length;
}

/** Normalises C++ source into tokens; see the file comment for what is kept. */
export function tokenizeCpp(source: string, options: TokenizeOptions = {}): Token[] {
  const tokens: Token[] = [];
  const renamer = new IdentifierRenamer(KNOWN);
  let pos = 0;
  let line = 1;
  let atLineStart = true;
  let inDirective = false;

  const push = (text: string) => tokens.push({ text, line });

  /** Pushes STR for the literal from `start` to `end` and moves past it. */
  const pushLiteral = (start: number, end: number) => {
    push(STR);
    line += countNewlines(source, start, end);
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
    if (ch === " " || ch === "\t" || ch === "\r" || ch === "\f" || ch === "\v") {
      pos++;
      continue;
    }
    if (ch === "\\" && (source[pos + 1] === "\n" || source.startsWith("\r\n", pos + 1))) {
      // Line splice: the next physical line continues this one, in a macro or anywhere.
      pos = source.indexOf("\n", pos) + 1;
      line++;
      continue;
    }
    if (source.startsWith("//", pos)) {
      while (pos < source.length && source[pos] !== "\n") pos++;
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
    } else if (ch === '"' || ch === "'") {
      pushLiteral(pos, skipQuoted(source, pos));
    } else if (/\d/.test(ch) || (ch === "." && /\d/.test(source[pos + 1] ?? ""))) {
      const lexeme = readSticky(NUMBER, source, pos)!;
      push(normaliseNumber(lexeme, options));
      pos += lexeme.length;
    } else if (readSticky(IDENTIFIER, source, pos) !== undefined) {
      const word = readSticky(IDENTIFIER, source, pos)!;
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
        push(
          renamer.rename(word, isCalledOrMember(source, after, tokens.at(-1), MEMBER_OPERATORS)),
        );
        pos = after;
      }
    } else {
      const op = matchOperator(source, pos, OPERATORS) ?? ch;
      push(op);
      pos += op.length;
    }
  }
  if (inDirective) push(";");
  return tokens;

  /** Handles a directive at `at`; returns where tokenising continues. */
  function directive(at: number): number {
    const name = readSticky(DIRECTIVE, source, at);
    if (name === undefined) {
      push("#");
      return at + 1;
    }
    const keyword = `#${name.replace(/^#\s*/, "")}`;
    push(keyword);
    let next = at + name.length;
    if (keyword === "#include" || keyword === "#import") {
      // The header is one token: renaming `bits/stdc++.h` would only add noise.
      const target = readSticky(INCLUDE_TARGET, source, next);
      if (target !== undefined) {
        push(target.trim());
        next += target.length;
      }
    }
    inDirective = true;
    return next;
  }
}
