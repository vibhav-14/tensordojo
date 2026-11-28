// Loads content/problems (or CONTENT_DIR) and syncs it into DATABASE_URL. Lives in src so
// it is compiled to dist: production runs `node dist/content/seed-cli.js`, needing only
// DATABASE_URL (and CONTENT_DIR when content is not at the repo's content/).
import { createDb } from "../db/index.js";
import { getDatabaseUrl } from "../env.js";
import { loadProblemsFromDisk } from "./loader.js";
import { syncProblems, type SyncSummary } from "./sync.js";

function formatSummary(s: SyncSummary): string {
  return (
    `problems: ${s.created} created, ${s.updated} updated, ${s.unchanged} unchanged, ` +
    `${s.archived} archived; test case rows written: ${s.testCases}`
  );
}

const problems = await loadProblemsFromDisk();
const { db, close } = createDb(getDatabaseUrl());
try {
  console.log(formatSummary(await syncProblems(db, problems)));
} finally {
  await close();
}
