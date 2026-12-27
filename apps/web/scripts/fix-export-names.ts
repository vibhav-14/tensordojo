// Runs after `next build`. A page's prefetch files belong next to it with dots in their names
// (`__next.learn.__PAGE__.txt`), which is how the browser asks for them. On Windows, Next 16.4
// writes folders instead (`__next.learn/__PAGE__.txt`), so every prefetch would be a 404. This
// moves them to the right names; elsewhere there is nothing to move.
import { readdir, rename, rmdir } from "node:fs/promises";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const PREFIX = "__next.";

/** Moves every file below `folder` up beside it, and removes the folders that leaves empty. */
async function flatten(folder: string, top = folder): Promise<void> {
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) await flatten(path, top);
    else await rename(path, `${top}.${relative(top, path).replaceAll(sep, ".")}`);
  }
  await rmdir(folder);
}

export async function fixExportNames(folder: string): Promise<void> {
  const entries = await readdir(folder, { withFileTypes: true });
  await Promise.all(
    entries
      .filter((entry) => entry.isDirectory())
      .map(({ name }) => (name.startsWith(PREFIX) ? flatten : fixExportNames)(join(folder, name))),
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await fixExportNames(join(dirname(import.meta.dirname), "out"));
}
