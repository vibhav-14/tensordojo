import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from "next/constants.js";
import { DEFAULT_API_URL } from "./lib/api";
import { devHosting, hostingFiles } from "./lib/hosting";
import { preparePython } from "./scripts/prepare-python";

/** As in the pages' code: empty means the API answers on the site's own address. */
function apiOrigin(): string | null {
  const url = process.env.NEXT_PUBLIC_API_URL ?? DEFAULT_API_URL;
  return url ? new URL(url).origin : null;
}

/**
 * `next build` writes the whole site as files (out/), with the content the API at API_URL has at
 * that moment; `next dev` renders the same pages for every request.
 */
export default async function config(phase: string): Promise<NextConfig> {
  if (phase === PHASE_DEVELOPMENT_SERVER) {
    await preparePython();
    // agentRules: without this Next writes an AGENTS.md into the source.
    return { ...devHosting(apiOrigin()), agentRules: false };
  }
  // `next typegen` comes with the same phase, but builds nothing.
  if (phase === PHASE_PRODUCTION_BUILD && process.argv.includes("build")) {
    const site = process.env.SITE_URL;
    if (!site) throw new Error("Set SITE_URL to the address the site will have, e.g. https://…");
    await preparePython();
    const files = hostingFiles({ apiOrigin: apiOrigin(), host: new URL(site).host });
    await Promise.all(
      Object.entries(files).map(([name, text]) =>
        writeFile(join(import.meta.dirname, "public", name), text),
      ),
    );
  }
  return { output: "export" };
}
