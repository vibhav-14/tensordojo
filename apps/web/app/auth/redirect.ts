export const DEFAULT_REDIRECT = "/problems";

// Any origin works: only a path that stays on it survives the check below.
const PROBE_ORIGIN = "https://tensordojo.invalid";
const DELETE_CHAR_CODE = 0x7f;
const FIRST_PRINTABLE_CHAR_CODE = 0x20;

// Browsers treat "\" like "/" and strip tabs and newlines, so "/\evil.com" or "/<tab>/evil.com"
// can still leave the site.
function hasUnsafeCharacter(value: string): boolean {
  return [...value].some((ch) => {
    const code = ch.charCodeAt(0);
    return ch === "\\" || code < FIRST_PRINTABLE_CHAR_CODE || code === DELETE_CHAR_CODE;
  });
}

/**
 * Where to send someone after signing in: `value` when it is a path on this site, else the
 * default. Rejects absolute and protocol-relative URLs, other schemes such as javascript:,
 * and the auth page itself.
 */
export function safeRedirect(value: string | string[] | undefined): string {
  if (typeof value !== "string" || !value.startsWith("/") || hasUnsafeCharacter(value)) {
    return DEFAULT_REDIRECT;
  }
  const url = new URL(value, PROBE_ORIGIN);
  if (
    url.origin !== PROBE_ORIGIN ||
    url.pathname === "/auth" ||
    url.pathname.startsWith("/auth/")
  ) {
    return DEFAULT_REDIRECT;
  }
  return `${url.pathname}${url.search}${url.hash}`;
}
