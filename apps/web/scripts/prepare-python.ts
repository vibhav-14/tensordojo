// Puts what the browser needs to run Python into public/ (git-ignored): Pyodide from its npm
// package, the NumPy wheel that Pyodide's lock file names, the Python files that run and check a
// solution, and the worker around them. Called by next.config.ts (`next dev`, `next build`) and
// before the unit tests. The wheel is not in the npm package, so it is downloaded once, and kept
// only if its hash is the one in the lock file.
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { copyFile, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const web = fileURLToPath(new URL("..", import.meta.url));

export async function preparePython() {
  const pyodide = dirname(createRequire(import.meta.url).resolve("pyodide/package.json"));
  const { version } = JSON.parse(await readFile(join(pyodide, "package.json"), "utf8"));
  const { packages } = JSON.parse(await readFile(join(pyodide, "pyodide-lock.json"), "utf8"));

  const runtime = join(web, "public", "pyodide", version);
  const sources = join(web, "public", "python");
  await Promise.all([mkdir(runtime, { recursive: true }), mkdir(sources, { recursive: true })]);

  const RUNTIME_FILES = [
    "pyodide.mjs",
    "pyodide.asm.mjs",
    "pyodide.asm.wasm",
    "python_stdlib.zip",
    "pyodide-lock.json",
  ];
  const SOURCE_FILES = [
    join(web, "python", "browser_runner.py"),
    join(web, "..", "judge", "judge", "harness.py"),
    join(web, "..", "judge", "judge", "compare.py"),
  ];
  await Promise.all([
    ...RUNTIME_FILES.map((name) => copyFile(join(pyodide, name), join(runtime, name))),
    ...SOURCE_FILES.map((path) => copyFile(path, join(sources, basename(path)))),
  ]);

  const runner = join(web, "components", "workspace", "runner");
  for (const name of ["engine", "python.worker"]) {
    const source = await readFile(join(runner, `${name}.ts`), "utf8");
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
    });
    const constant = `const PYODIDE_VERSION = ${JSON.stringify(version)};\n`;
    await writeFile(join(sources, `${name}.js`), constant + outputText);
  }

  const { file_name: wheel, sha256 } = packages.numpy;
  const target = join(runtime, wheel);
  const hashOf = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
  if (!existsSync(target) || hashOf(await readFile(target)) !== sha256) {
    const url = `https://cdn.jsdelivr.net/pyodide/v${version}/full/${wheel}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url} answered ${response.status}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (hashOf(bytes) !== sha256) throw new Error(`${url} does not have the expected hash`);
    // Renamed into place, so an interrupted run never leaves half a file.
    await writeFile(`${target}.part`, bytes);
    await rename(`${target}.part`, target);
  }
}
