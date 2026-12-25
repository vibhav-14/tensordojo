// The normalised token stream both tokenisers produce, and the pieces they share.
//
// A token keeps only what survives a copy-and-rename: keywords, operators, known library
// names, and placeholders for everything the author named. Every token remembers the line it
// started on, so a fingerprint match can be shown as line ranges in the original file.

export type Language = "python" | "cpp";

export interface Token {
  /** The normalised text: a keyword, operator, known name, NUM, STR or a placeholder. */
  text: string;
  /** 1-based line of the token's first character in the original source. */
  line: number;
  /** 1-based line of its last character, when that differs (a multi-line string). */
  endLine?: number;
}

export interface TokenizeOptions {
  /**
   * Keep integer literals from 0 up to this value as themselves instead of NUM, so `i + 1`
   * and `i + 2` differ. Unset (the default) turns every number into NUM.
   */
  keepIntegersUpTo?: number;
}

export const NUM = "NUM";
export const STR = "STR";
/** Starts every identifier placeholder; no keyword or known name starts with it. */
export const PLACEHOLDER_PREFIX = "$";

const PLACEHOLDER = /^\$\d+$/;

/** Only the renamer makes `$<n>`; a stray `$` in the source is an ordinary symbol. */
export const isPlaceholder = (text: string): boolean => PLACEHOLDER.test(text);

export interface KnownNames {
  /** Kept wherever they appear: keywords, and names nobody picks for a variable (`print`). */
  always: ReadonlySet<string>;
  /**
   * Kept only when called or used as a member (`max(`, `.count`), because the same word is
   * often a variable too (`count = 0`), and a variable must rename like any other.
   */
  whenCalledOrMember: ReadonlySet<string>;
}

/**
 * Renames identifiers to positional placeholders ($0, $1, ...) in order of first use, the
 * same identifier always getting the same placeholder within one file. Known library names
 * are kept, because renaming `print` or `cout` hides nothing and keeping them separates
 * unrelated code.
 */
export class IdentifierRenamer {
  private readonly placeholders = new Map<string, string>();

  constructor(private readonly known: KnownNames) {}

  rename(identifier: string, calledOrMember: boolean): string {
    if (this.known.always.has(identifier)) return identifier;
    if (calledOrMember && this.known.whenCalledOrMember.has(identifier)) return identifier;
    let placeholder = this.placeholders.get(identifier);
    if (placeholder === undefined) {
      placeholder = `${PLACEHOLDER_PREFIX}${this.placeholders.size}`;
      this.placeholders.set(identifier, placeholder);
    }
    return placeholder;
  }
}

/** Whether the identifier ending at `after` is called, or follows a member operator. */
export function isCalledOrMember(
  source: string,
  after: number,
  previous: Token | undefined,
  memberOperators: ReadonlySet<string>,
): boolean {
  if (previous !== undefined && memberOperators.has(previous.text)) return true;
  let i = after;
  while (source[i] === " " || source[i] === "\t") i++;
  return source[i] === "(";
}

const DECIMAL_INTEGER = /^(?:0|[1-9]\d*)$/;

/** NUM, or the literal's value when it is a small decimal integer the caller asked to keep. */
export function normaliseNumber(lexeme: string, options: TokenizeOptions): string {
  const { keepIntegersUpTo } = options;
  if (keepIntegersUpTo === undefined) return NUM;
  // Digit separators (Python `_`, C++ `'`) and C++ integer suffixes do not change the value.
  const digits = lexeme.replace(/['_]/g, "").replace(/[uUlLzZ]+$/, "");
  if (!DECIMAL_INTEGER.test(digits)) return NUM;
  const value = Number(digits);
  return value <= keepIntegersUpTo ? String(value) : NUM;
}

/** The longest operator in `operators` (sorted longest first) that starts at `pos`. */
export function matchOperator(
  source: string,
  pos: number,
  operators: readonly string[],
): string | undefined {
  return operators.find((op) => source.startsWith(op, pos));
}

/** Splits a whitespace-separated word list, so long name lists stay compact. */
export const words = (list: string): string[] => list.trim().split(/\s+/);

export const sortLongestFirst = (operators: readonly string[]): string[] =>
  [...operators].sort((a, b) => b.length - a.length);

export function countNewlines(source: string, from: number, to: number): number {
  let count = 0;
  for (let i = from; i < to; i++) if (source.charCodeAt(i) === NEWLINE) count++;
  return count;
}

export const NEWLINE = 0x0a;

/**
 * Identifiers in both languages: a letter or underscore, then letters, digits, underscores.
 * The `u` flag reads whole code points, so a letter outside the Basic Multilingual Plane
 * (`𝐱`) is a letter too, not two stray surrogates.
 */
export const IDENTIFIER = /[\p{L}_][\p{L}\p{N}_]*/uy;

/** The whole code point at `pos`, for a character no rule matched. */
export const codePointAt = (source: string, pos: number): string =>
  String.fromCodePoint(source.codePointAt(pos)!);

/**
 * One line-ending convention and no byte order mark, so a file saved with CR-only or CRLF
 * endings tokenises exactly like the same file with LF endings.
 */
export const normaliseSource = (source: string): string =>
  source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");

export function readSticky(pattern: RegExp, source: string, pos: number): string | undefined {
  pattern.lastIndex = pos;
  return pattern.exec(source)?.[0];
}
