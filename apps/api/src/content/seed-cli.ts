// Loads content/ (or CONTENT_DIR) and syncs its problems and study plans into DATABASE_URL.
// Lives in src so it is compiled to dist: production runs `node dist/content/seed-cli.js`,
// needing only DATABASE_URL (and CONTENT_DIR when content is not at the repo's content/).
// Pass --allow-empty-study-plans to archive every plan when the content has none.
import { createDb } from "../db/index.js";
import { getDatabaseUrl } from "../env.js";
import { loadContentFromDisk } from "./loader.js";
import { syncContent, type ContentSyncSummary } from "./sync.js";

function formatSummary({ problems: p, studyPlans: s }: ContentSyncSummary): string {
  return (
    `problems: ${p.created} created, ${p.updated} updated, ${p.unchanged} unchanged, ` +
    `${p.archived} archived; test case rows written: ${p.testCases}\n` +
    `study plans: ${s.created} created, ${s.updated} updated, ${s.unchanged} unchanged, ` +
    `${s.archived} archived`
  );
}

const allowEmptyStudyPlans = process.argv.includes("--allow-empty-study-plans");
const content = await loadContentFromDisk();
const { db, close } = createDb(getDatabaseUrl());
try {
  console.log(formatSummary(await syncContent(db, content, { allowEmptyStudyPlans })));
} finally {
  await close();
}
