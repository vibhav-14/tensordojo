import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The notation library became inline "Symbols used here" panels on lessons and problems;
  // old links land on the courses that explain the symbols.
  redirects: async () => [{ source: "/notation", destination: "/learn", permanent: true }],
};

export default nextConfig;
