// Loads content/problems (or CONTENT_DIR) and syncs it into DATABASE_URL.
import { loadProblemsFromDisk } from "../src/content/loader.js";
import { syncProblems, type SyncSummary } from "../src/content/sync.js";
import { createDb } from "../src/db/index.js";
import { getDatabaseUrl } from "../src/env.js";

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
