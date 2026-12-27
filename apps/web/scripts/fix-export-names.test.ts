// @vitest-environment node
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { fixExportNames } from "./fix-export-names";

let out: string;
beforeEach(async () => {
  out = await mkdtemp(join(tmpdir(), "export-names-"));
});
afterEach(() => rm(out, { recursive: true }));

async function files(): Promise<string[]> {
  const entries = await readdir(out, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(out.length + 1))
    .map((path) => path.replaceAll("\\", "/"))
    .sort();
}

// Catches: a site built on Windows whose pages ask for prefetch files that are not there.
it("names nested prefetch files as the browser asks for them, and leaves the rest", async () => {
  for (const path of [
    "learn.html",
    "learn/__next._tree.txt",
    "learn/__next.learn/__PAGE__.txt",
    "learn/maths/__next.learn/$d$course/__PAGE__.txt",
    "learn/maths/__next.learn/$d$course.txt",
  ]) {
    await mkdir(dirname(join(out, path)), { recursive: true });
    await writeFile(join(out, path), path);
  }
  const fixed = [
    "learn.html",
    "learn/__next._tree.txt",
    "learn/__next.learn.__PAGE__.txt",
    "learn/maths/__next.learn.$d$course.__PAGE__.txt",
    "learn/maths/__next.learn.$d$course.txt",
  ].sort();
  await fixExportNames(out);
  expect(await files()).toEqual(fixed);
  await fixExportNames(out);
  expect(await files()).toEqual(fixed);
});
