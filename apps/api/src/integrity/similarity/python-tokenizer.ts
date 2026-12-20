// Python source to the normalised token stream.
//
// Blocks come out the way C++ writes them: an indented block is `{ ... }` (the header's
// trailing `:` is dropped) and the end of a logical line is `;`. Comments, blank lines and
// lone string statements (docstrings) leave no token. Lines joined by a backslash or by open
// brackets are one logical line, as in Python itself.
import {
  IDENTIFIER,
  IdentifierRenamer,
  type KnownNames,
  NEWLINE,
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
  False None True and as assert async await break class
  continue def del elif else except finally for from global if
  import in is lambda nonlocal not or pass raise return try
  while with yield self __name__ __main__
`);

/** Builtins and standard library names that are rarely a variable's name. */
const LIBRARY_NAMES = words(`
  print input range len int float str bool list dict set tuple enumerate zip map sorted
  reversed isinstance ord chr divmod frozenset object super sys stdin stdout math collections
  heapq bisect itertools functools deque defaultdict Counter OrderedDict lru_cache
  setrecursionlimit inf Exception ValueError IndexError KeyError StopIteration RecursionError
`);

/** Library functions and methods whose names double as variable names. */
const CALLED_NAMES = words(`
  abs all any bin filter format hex iter max min next oct open pow repr round slice sum type
  readline readlines read write gcd lcm sqrt isqrt floor ceil log log2 comb perm heappush
  heappop heapify heappushpop bisect_left bisect_right insort accumulate permutations
  combinations product chain cache reduce cmp_to_key append appendleft pop popleft extend
  insert remove index count sort reverse copy clear add discard update get items keys values
  setdefault split strip rstrip lstrip join replace find startswith endswith lower upper
  isdigit isalpha encode decode
`);

const KNOWN: KnownNames = {
  always: new Set([...KEYWORDS, ...LIBRARY_NAMES]),
  whenCalledOrMember: new Set(CALLED_NAMES),
};
const MEMBER_OPERATORS = new Set(["."]);

const OPERATORS = sortLongestFirst(
  words(`
  **= //= >>= <<= ... -> := ** // == != <= >= << >>
  += -= *= /= %= &= |= ^= @= + - * / % @ & |
  ^ ~ < > ( ) [ ] { } , : . ; =
`),
);

const OPENING = new Set(["(", "[", "{"]);
const CLOSING = new Set([")", "]", "}"]);

const NUMBER =
  /0[xXoObB][0-9a-fA-F_]+|(?:\d[\d_]*(?:\.[\d_]*)?|\.\d[\d_]*)(?:[eE][+-]?\d[\d_]*)?[jJ]?/y;
/** r, b, u, f, t and their two-letter mixes, in either case. */
const STRING_PREFIX = /^(?:[rRbBuUfFtT]|[rR][bBfFtT]|[bBfFtT][rR])$/;
const TAB_STOP = 8;

const isQuote = (ch: string | undefined): ch is "'" | '"' => ch === "'" || ch === '"';
const isNewline = (ch: string | undefined): boolean => ch === "\n" || ch === "\r";

/**
 * The index just past a string literal whose prefix (possibly empty) ends at `quoteAt`.
 * An unterminated single-quoted string stops at the end of its line, as the reader of a
 * broken submission would; an unterminated triple-quoted one runs to the end of the file.
 */
function skipString(source: string, quoteAt: number, prefix: string): number {
  const quote = source[quoteAt]!;
  const triple = source.startsWith(quote.repeat(3), quoteAt);
  const isFormat = /[fFtT]/.test(prefix);
  let i = quoteAt + (triple ? 3 : 1);
  while (i < source.length) {
    const ch = source[i];
    if (ch === "\\") {
      i += 2;
    } else if (isFormat && ch === "{") {
      i = source[i + 1] === "{" ? i + 2 : skipFormatField(source, i + 1);
    } else if (triple ? source.startsWith(quote.repeat(3), i) : ch === quote) {
      return i + (triple ? 3 : 1);
    } else if (!triple && isNewline(ch)) {
      return i;
    } else {
      i++;
    }
  }
  return source.length;
}

/** Skips an f-string replacement field from just past its `{`; fields may hold strings. */
function skipFormatField(source: string, from: number): number {
  let depth = 1;
  let i = from;
  while (i < source.length && depth > 0) {
    const ch = source[i];
    if (isQuote(ch)) {
      const prefix = /[A-Za-z]{0,2}$/.exec(source.slice(from, i))?.[0] ?? "";
      i = skipString(source, i, STRING_PREFIX.test(prefix) ? prefix : "");
      continue;
    }
    if (ch === "{") depth++;
    else if (ch === "}") depth--;
    i++;
  }
  return i;
}

/** Normalises Python source into tokens; see the file comment for the block rules. */
export function tokenizePython(source: string, options: TokenizeOptions = {}): Token[] {
  const tokens: Token[] = [];
  const renamer = new IdentifierRenamer(KNOWN);
  const indents = [0];
  let pos = 0;
  let line = 1;
  let bracketDepth = 0;
  let atLineStart = true;
  let logicalLineStart = 0;

  const lastLine = () => tokens.at(-1)?.line ?? line;
  const push = (text: string, at = line) => tokens.push({ text, line: at });

  const endLogicalLine = () => {
    const length = tokens.length - logicalLineStart;
    if (length === 0) return;
    // A lone string statement is a docstring or a commented-out block: drop it like a comment.
    if (length === 1 && tokens.at(-1)!.text === STR) tokens.pop();
    else push(";", lastLine());
    logicalLineStart = tokens.length;
  };

  const openBlock = () => {
    // `header: ;` before a block becomes `header {`, the C++ shape.
    if (tokens.at(-1)?.text === ";" && tokens.at(-2)?.text === ":") tokens.splice(-2, 2);
    push("{", lastLine());
  };

  /** Reads indentation at the start of a physical line; false if the line holds no code. */
  const startLine = (): boolean => {
    let column = 0;
    for (; pos < source.length; pos++) {
      const ch = source[pos];
      if (ch === " " || ch === "\f") column++;
      else if (ch === "\t") column = (Math.floor(column / TAB_STOP) + 1) * TAB_STOP;
      else break;
    }
    const ch = source[pos];
    if (ch === undefined || isNewline(ch) || ch === "#") return false;
    if (column > indents.at(-1)!) {
      indents.push(column);
      openBlock();
    }
    while (column < indents.at(-1)!) {
      indents.pop();
      push("}", lastLine());
    }
    logicalLineStart = tokens.length;
    return true;
  };

  while (pos < source.length) {
    if (atLineStart && bracketDepth === 0) {
      atLineStart = false;
      if (!startLine()) {
        // Blank or comment-only line: skip to its end and start over on the next one.
        while (pos < source.length && source.charCodeAt(pos) !== NEWLINE) pos++;
        pos++;
        line++;
        atLineStart = true;
        continue;
      }
    }

    const ch = source[pos]!;
    if (ch === "\n") {
      if (bracketDepth === 0) {
        endLogicalLine();
        atLineStart = true;
      }
      pos++;
      line++;
    } else if (ch === " " || ch === "\t" || ch === "\r" || ch === "\f") {
      pos++;
    } else if (ch === "#") {
      while (pos < source.length && source[pos] !== "\n") pos++;
    } else if (ch === "\\" && isNewline(source[pos + 1])) {
      // Explicit line joining: the next physical line continues this logical one.
      pos = source.indexOf("\n", pos) + 1 || source.length;
      line++;
    } else if (isQuote(ch)) {
      pos = pushString(pos, pos);
    } else if (/\d/.test(ch) || (ch === "." && /\d/.test(source[pos + 1] ?? ""))) {
      const lexeme = readSticky(NUMBER, source, pos)!;
      push(normaliseNumber(lexeme, options));
      pos += lexeme.length;
    } else if (readSticky(IDENTIFIER, source, pos) !== undefined) {
      const word = readSticky(IDENTIFIER, source, pos)!;
      const after = pos + word.length;
      if (STRING_PREFIX.test(word) && isQuote(source[after])) {
        pos = pushString(pos, after);
      } else {
        push(
          renamer.rename(word, isCalledOrMember(source, after, tokens.at(-1), MEMBER_OPERATORS)),
        );
        pos = after;
      }
    } else {
      const op = matchOperator(source, pos, OPERATORS) ?? ch;
      if (OPENING.has(op)) bracketDepth++;
      else if (CLOSING.has(op)) bracketDepth = Math.max(0, bracketDepth - 1);
      push(op);
      pos += op.length;
    }
  }

  function pushString(start: number, quoteAt: number): number {
    const end = skipString(source, quoteAt, source.slice(start, quoteAt));
    push(STR);
    line += countNewlines(source, start, end);
    return end;
  }

  endLogicalLine();
  while (indents.length > 1) {
    indents.pop();
    push("}", lastLine());
  }
  return tokens;
}
