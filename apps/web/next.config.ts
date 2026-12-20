import type { NextConfig } from "next";
import { DEFAULT_API_URL } from "./lib/api";
import { contestSolveCsp } from "./lib/csp";

// Read when the config loads (at build time for `next build`), like the client's API URL.
const apiOrigin = new URL(process.env.NEXT_PUBLIC_API_URL ?? DEFAULT_API_URL).origin;

const nextConfig: NextConfig = {
  // The notation library became inline "Symbols used here" panels on lessons and problems;
  // old links land on the courses that explain the symbols.
  redirects: async () => [{ source: "/notation", destination: "/learn", permanent: true }],
  // A contest problem's page may only talk to us and the API (docs/contest-integrity.md).
  headers: async () => [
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

export default nextConfig;
