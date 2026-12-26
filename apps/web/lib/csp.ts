// The Content-Security-Policy for a contest problem (/compete/:slug/:label), sent by
// next.config.ts. See docs/contest-integrity.md for why each source is allowed.

export interface ContestCspOptions {
  /** The API's origin, the only place besides our own the page may connect to. */
  apiOrigin: string;
  /** `next dev`: React's dev build needs eval, and hot reload a websocket. */
  dev: boolean;
}

export function contestSolveCsp({ apiOrigin, dev }: ContestCspOptions): string {
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    // Next's App Router streams its payload in inline scripts, and the theme script runs
    // before paint; there are no remote scripts.
    "script-src": ["'self'", "'unsafe-inline'", ...(dev ? ["'unsafe-eval'"] : [])],
    // CodeMirror and KaTeX set inline styles.
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:"],
    "font-src": ["'self'", "data:"],
    "connect-src": ["'self'", apiOrigin, ...(dev ? ["ws:"] : [])],
    "object-src": ["'none'"],
    "frame-src": ["'none'"],
    "frame-ancestors": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
  };
  return Object.entries(directives)
    .map(([name, sources]) => `${name} ${sources.join(" ")}`)
    .join("; ");
}
