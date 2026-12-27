// The Content-Security-Policies the site is served with (lib/hosting.ts): for a contest problem
// (/compete/:slug/:label; docs/contest-integrity.md says why each source is allowed) and for the
// worker that runs Python in the browser.

export interface ContestCspOptions {
  /** The API's origin, the only place besides our own the page may connect to; null if it is ours. */
  apiOrigin: string | null;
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
    "connect-src": ["'self'", ...(apiOrigin ? [apiOrigin] : []), ...(dev ? ["ws:"] : [])],
    "object-src": ["'none'"],
    "frame-src": ["'none'"],
    "frame-ancestors": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
  };
  return serialize(directives);
}

/**
 * The policy of the worker that runs a learner's Python (runner/python.worker.ts); a worker has
 * its own, not its page's. Pasted code may find a way from Python into JavaScript, so this is what
 * keeps it from calling our API as the signed-in learner or sending anything elsewhere: it can
 * load Python's own files and nothing else. `host` is the site's host, with its port. Not
 * 'self', because the API may share it.
 */
export function pythonWorkerCsp(host: string): string {
  const files = [`${host}/python/`, `${host}/pyodide/`];
  return serialize({
    "default-src": ["'none'"],
    "script-src": [...files, "'wasm-unsafe-eval'"],
    "connect-src": files,
  });
}

function serialize(directives: Record<string, string[]>): string {
  return Object.entries(directives)
    .map(([name, sources]) => `${name} ${sources.join(" ")}`)
    .join("; ");
}
