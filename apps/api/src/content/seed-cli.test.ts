import { execFile } from "node:child_process";
import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const run = promisify(execFile);
const SRC = fileURLToPath(new URL("..", import.meta.url));
const FIXTURE = fileURLToPath(new URL("./__fixtures__/valid", import.meta.url));

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "tensordojo-cli-"));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

// Only what a process needs to start, plus DATABASE_URL and CONTENT_DIR: no app secrets.
function cli(file: string, { contentDir = FIXTURE, args = [] as string[] } = {}) {
  const env = {
    PATH: process.env.PATH,
    SYSTEMROOT: process.env.SYSTEMROOT,
    DATABASE_URL: `pglite://${path.join(dir, "db")}`,
    CONTENT_DIR: contentDir,
  };
  return run(process.execPath, ["--import", "tsx", path.join(SRC, file), ...args], { env });
}

describe("migrate and seed CLIs", () => {
  // Catches: a deploy unable to migrate or seed (missing entry point, or one that demands
  // auth and judge secrets it does not use), and a re-seed that rewrites rows.
  it("migrate, then seed twice, with only DATABASE_URL and CONTENT_DIR", async () => {
    expect((await cli("db/migrate-cli.ts")).stdout).toMatch(/migrations applied/);
    const first = (await cli("content/seed-cli.ts")).stdout;
    expect(first).toMatch(
      /problems: 2 created, 0 updated, 0 unchanged, 0 archived; test case rows written: 17/,
    );
    expect(first).toMatch(/study plans: 1 created, 0 updated, 0 unchanged, 0 archived/);
    const second = (await cli("content/seed-cli.ts")).stdout;
    expect(second).toMatch(
      /problems: 0 created, 0 updated, 2 unchanged, 0 archived; test case rows written: 0/,
    );
    expect(second).toMatch(/study plans: 0 created, 0 updated, 1 unchanged, 0 archived/);
  }, 60_000);

  // Catches: a seed pointed at content without study plans archiving every live plan, and
  // the documented flag failing to let an operator do that on purpose.
  it("refuses to archive every study plan unless --allow-empty-study-plans is passed", async () => {
    const content = path.join(dir, "content");
    await cp(FIXTURE, content, { recursive: true });
    await cli("db/migrate-cli.ts");
    await cli("content/seed-cli.ts", { contentDir: content });
    await rm(path.join(content, "study-plans"), { recursive: true });

    const refused = await cli("content/seed-cli.ts", { contentDir: content }).catch(
      (e: unknown) => e as { code: number; stderr: string },
    );
    expect(refused).toMatchObject({ code: 1 });
    expect((refused as { stderr: string }).stderr).toMatch(/CONTENT_DIR/);

    const allowed = await cli("content/seed-cli.ts", {
      contentDir: content,
      args: ["--allow-empty-study-plans"],
    });
    expect(allowed.stdout).toMatch(/study plans: 0 created, 0 updated, 0 unchanged, 1 archived/);
  }, 120_000);
});
