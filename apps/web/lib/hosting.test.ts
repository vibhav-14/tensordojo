import { describe, expect, it } from "vitest";
import { hostingFiles } from "./hosting";

const files = (apiOrigin: string | null = null) =>
  hostingFiles({ apiOrigin, host: "site.example:8443" });

describe("hostingFiles", () => {
  // Catches: the files going past what Cloudflare reads, which drops the rest without an error.
  it("stays within the host's limits", () => {
    const lines = files()._headers!.split("\n");
    expect(Math.max(...lines.map((line) => line.length))).toBeLessThanOrEqual(2_000);
    expect(lines.filter((line) => line.startsWith("/")).length).toBeLessThanOrEqual(100);
  });

  // Catches: a missing file remembered by browsers for a year, past a rollback that brings it back.
  it("lets no answer outlive a release for long", () => {
    expect(files()._headers).not.toContain("immutable");
  });

  it("covers the addresses without a file with and without a slash at the end", () => {
    expect(files()._redirects!.trim().split("\n")).toEqual([
      "/notation /learn 301",
      "/profiles/:username /profiles/_ 200",
      "/notation/ /learn 301",
      "/profiles/:username/ /profiles/_ 200",
    ]);
  });

  // Catches: Python's worker allowed to call our API as the learner whose browser it runs in,
  // or not allowed its own files.
  it("lets Python's worker load its files from the site's host only", () => {
    const rule = files()
      ._headers!.split("\n\n")
      .find((r) => r.startsWith("/python/python.worker.js"))!;
    expect(rule).toContain("connect-src site.example:8443/python/ site.example:8443/pyodide/");
    expect(rule).not.toContain("'self'");
  });

  // Catches: a contest page that cannot reach an API on another address, or a policy with a hole
  // where the address should be when it is the site's own.
  it("lets a contest page connect to us and the API", () => {
    const policy = (apiOrigin: string | null) =>
      files(apiOrigin)
        ._headers!.split("\n")
        .find((line) => line.includes("form-action"));
    expect(policy(null)).toContain("connect-src 'self';");
    expect(policy("https://api.example")).toContain("connect-src 'self' https://api.example;");
    expect(policy(null)).not.toContain("unsafe-eval");
  });
});
