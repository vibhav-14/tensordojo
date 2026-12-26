// Adds contests that are running right now to DATABASE_URL, for the end-to-end suite only: an
// unrated one, and a rated one for the integrity notice and log. Real contests come from
// content/ with fixed dates; these are placed around the moment they are created, so the suite
// never depends on the calendar. They are not content: the next seed archives them.
// Development only, and only for a database on this machine.
import { eq, inArray } from "drizzle-orm";
import { createDb } from "../src/db/index.js";
import { contest, contestProblem, problem } from "../src/db/schema/index.js";
import { getDatabaseUrl, isLocalUrl } from "../src/env.js";

const E2E_CONTESTS = [
  {
    slug: "e2e-running-round",
    title: "E2E Running Round",
    rated: false,
    problemSlugs: ["sigmoid", "leaky-relu"],
  },
  {
    slug: "e2e-rated-round",
    title: "E2E Rated Round",
    rated: true,
    problemSlugs: ["sigmoid", "leaky-relu"],
  },
];
const STARTED_MINUTES_AGO = 10;
const RUNS_FOR_HOURS = 6;
const MINUTE_MS = 60_000;

if (process.env.NODE_ENV === "production") {
  console.error("e2e-contest refuses to run with NODE_ENV=production");
  process.exit(1);
}
const url = getDatabaseUrl();
if (!isLocalUrl(url)) {
  console.error("e2e-contest refuses a DATABASE_URL that is not on this machine");
  process.exit(1);
}

const now = Date.now();
const { db, close } = createDb(url);
try {
  await db.transaction(async (tx) => {
    for (const e2e of E2E_CONTESTS) {
      await tx.delete(contest).where(eq(contest.slug, e2e.slug));
      const [row] = await tx
        .insert(contest)
        .values({
          slug: e2e.slug,
          title: e2e.title,
          summary: "A contest the end-to-end suite creates, running while the suite runs.",
          startsAt: new Date(now - STARTED_MINUTES_AGO * MINUTE_MS),
          endsAt: new Date(now + RUNS_FOR_HOURS * 60 * MINUTE_MS),
          format: "icpc",
          rated: e2e.rated,
          contentHash: "e2e",
        })
        .returning({ id: contest.id });
      const problems = await tx
        .select({ id: problem.id, slug: problem.slug })
        .from(problem)
        .where(inArray(problem.slug, e2e.problemSlugs));
      const idOf = new Map(problems.map((p) => [p.slug, p.id]));
      await tx.insert(contestProblem).values(
        e2e.problemSlugs.map((slug, position) => ({
          contestId: row!.id,
          problemId: idOf.get(slug)!,
          label: String.fromCharCode("A".charCodeAt(0) + position),
          position,
        })),
      );
    }
  });
  console.log(`e2e contests ${E2E_CONTESTS.map((c) => c.slug).join(", ")} are running`);
} finally {
  await close();
}
