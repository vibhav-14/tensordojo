// @vitest-environment node
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";

function katexVersionFrom(fromFile: string): string {
  const require = createRequire(fromFile);
  const entry = require.resolve("katex");
  // Walk up from the resolved entry to the katex package root.
  let dir = dirname(entry);
  while (!dir.endsWith("katex")) dir = dirname(dir);
  return (JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as { version: string })
    .version;
}

describe("KaTeX", () => {
  // HTML from one KaTeX version styled with another's CSS and fonts misplaces glyphs.
  it("renders with the same version whose CSS the app imports", () => {
    const app = katexVersionFrom(import.meta.filename);
    const rehypeKatexEntry = createRequire(import.meta.filename).resolve("rehype-katex");
    expect(katexVersionFrom(rehypeKatexEntry)).toBe(app);
  });
});
