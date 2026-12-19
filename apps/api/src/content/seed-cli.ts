// Loads content/ (or CONTENT_DIR) and syncs it into DATABASE_URL: problems, study plans, labs,
// notation, courses with their lessons, roadmaps and contests. Lives in src so it is compiled
// to dist: production runs `node dist/content/seed-cli.js`, needing only DATABASE_URL (and
// CONTENT_DIR when content is not at the repo's content/). Pass --allow-empty-<kind> (see
// ALLOW_EMPTY_FLAGS) to archive every row of a kind when the content has none of it.
import { createDb } from "../db/index.js";
import { getDatabaseUrl } from "../env.js";
import { loadContentFromDisk } from "./loader.js";
import {
  ALLOW_EMPTY_FLAGS,
  syncContent,
  type ContentSyncSummary,
  type RowCounts,
  type SyncContentOptions,
} from "./sync.js";

const counts = (label: string, c: RowCounts) =>
  `${label}: ${c.created} created, ${c.updated} updated, ${c.unchanged} unchanged, ` +
  `${c.archived} archived`;

function formatSummary(s: ContentSyncSummary): string {
  return [
    `${counts("problems", s.problems)}; test case rows written: ${s.problems.testCases}`,
    counts("study plans", s.studyPlans),
    counts("labs", s.labs),
    counts("notation", s.notation),
    counts("courses", s.courses),
    counts("lessons", s.lessons),
    counts("roadmaps", s.roadmaps),
    counts("contests", s.contests),
  ].join("\n");
}

const options: SyncContentOptions = Object.fromEntries(
  Object.entries(ALLOW_EMPTY_FLAGS).map(([option, flag]) => [option, process.argv.includes(flag)]),
);
const content = await loadContentFromDisk();
const { db, close } = createDb(getDatabaseUrl());
try {
  console.log(formatSummary(await syncContent(db, content, options)));
} finally {
  await close();
}
