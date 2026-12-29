import type { NextConfig } from "next";
import { contestSolveCsp, pythonWorkerCsp } from "./csp";

// How the site is served, besides its files: `next dev` does it itself, and in production Cloudflare
// reads it from two files next to the pages (developers.cloudflare.com/workers/static-assets).

interface HostingOptions {
  /** The API's origin, or null when it answers on the site's own address. */
  apiOrigin: string | null;
  dev: boolean;
  /** The site's host with its port. */
  host: string;
}

/** Headers per path. A * at the end stands for any rest, and every rule that fits applies. */
function headerRules({ apiOrigin, dev, host }: HostingOptions) {
  // The names hold a hash or a version, so what is there never changes. Not "immutable" for a year:
  // the rule also covers a 404, which must not outlive the release that lacked the file.
  const longLived = { "Cache-Control": "public, max-age=86400, stale-while-revalidate=2592000" };
  return [
    {
      path: "/*",
      headers: {
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Referrer-Policy": "strict-origin-when-cross-origin",
      },
    },
    { path: "/pyodide/*", headers: longLived },
    ...(dev ? [] : [{ path: "/_next/static/*", headers: longLived }]),
    {
      path: "/python/python.worker.js",
      headers: { "Content-Security-Policy": pythonWorkerCsp(host) },
    },
    // A contest problem's page may only talk to us and the API (docs/contest-integrity.md).
    {
      path: "/compete/:slug/:label",
      headers: { "Content-Security-Policy": contestSolveCsp({ apiOrigin, dev }) },
    },
  ];
}

// The notation library became inline "Symbols used here" panels on lessons and problems; old links
// land on the courses that explain the symbols.
const REDIRECT = { from: "/notation", to: "/learn" };
/** One built page shows every profile: people join between two builds (app/profiles). */
const REWRITE = { from: "/profiles/:username", to: "/profiles/_" };

/** For `next dev`. A static build must not have these settings. */
export function devHosting(apiOrigin: string | null): NextConfig {
  return {
    redirects: async () => [{ source: REDIRECT.from, destination: REDIRECT.to, permanent: true }],
    rewrites: async () => [{ source: REWRITE.from, destination: REWRITE.to }],
    headers: async () =>
      // :host is what the browser called us, taken from the request.
      headerRules({ apiOrigin, dev: true, host: ":host" }).map(({ path, headers }) => ({
        source: path.replace(/\*$/, ":path*"),
        has: [{ type: "header" as const, key: "host", value: "(?<host>.*)" }],
        headers: Object.entries(headers).map(([key, value]) => ({ key, value })),
      })),
  };
}

/** The files Cloudflare reads, by name. */
export function hostingFiles(options: Omit<HostingOptions, "dev">): Record<string, string> {
  const headers = headerRules({ ...options, dev: false }).map(({ path, headers: values }) =>
    [path, ...Object.entries(values).map(([name, value]) => `  ${name}: ${value}`)].join("\n"),
  );
  return {
    _headers: headers.join("\n\n") + "\n",
    // Neither address has a file, so the host does not take a slash at the end off by itself.
    _redirects: ["", "/"]
      .flatMap((slash) => [
        `${REDIRECT.from}${slash} ${REDIRECT.to} 301\n`,
        `${REWRITE.from}${slash} ${REWRITE.to} 200\n`,
      ])
      .join(""),
  };
}
