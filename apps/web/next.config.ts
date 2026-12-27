import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from "next/constants.js";
import { DEFAULT_API_URL } from "./lib/api";
import { contestSolveCsp, pythonWorkerCsp } from "./lib/csp";
import { preparePython } from "./scripts/prepare-python";

// Read when the config loads (at build time for `next build`), like the client's API URL.
const apiOrigin = new URL(process.env.NEXT_PUBLIC_API_URL ?? DEFAULT_API_URL).origin;

const nextConfig: NextConfig = {
  // The notation library became inline "Symbols used here" panels on lessons and problems;
  // old links land on the courses that explain the symbols.
  redirects: async () => [{ source: "/notation", destination: "/learn", permanent: true }],
  // A contest problem's page may only talk to us and the API (docs/contest-integrity.md).
  headers: async () => [
    {
      // The version is in the path, so what is there never changes.
      source: "/pyodide/:path*",
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    },
    {
      // :host is what the browser called us, taken from the request.
      source: "/python/python.worker.js",
      has: [{ type: "header", key: "host", value: "(?<host>.*)" }],
      headers: [{ key: "Content-Security-Policy", value: pythonWorkerCsp(":host") }],
    },
    {
      source: "/compete/:slug/:label",
      headers: [
        {
          key: "Content-Security-Policy",
          value: contestSolveCsp({ apiOrigin, dev: process.env.NODE_ENV !== "production" }),
        },
      ],
    },
  ],
};

export default async function config(phase: string): Promise<NextConfig> {
  if (phase === PHASE_DEVELOPMENT_SERVER || phase === PHASE_PRODUCTION_BUILD) {
    await preparePython();
  }
  return nextConfig;
}
