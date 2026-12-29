import type { Difficulty, ProblemSummaryDto, TagDto } from "@tensordojo/shared";
import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { fetchProblems, loadCatalogue } from "@/components/problems/static-catalogue";

/** One problem, as one block of the city. */
export interface CityBlock {
  slug: string;
  title: string;
  difficulty: Difficulty;
  solved: boolean;
}

/** One topic's problems, stacked. `tag` is null for the tower of all the smaller topics. */
export interface Tower {
  tag: string | null;
  name: string;
  color: string;
  /** Every problem with the tag, which may be more than the blocks: some stand elsewhere. */
  total: number;
  solved: number;
  /** Ground floor first. Solved ones come last: the top of a tower is never hidden. */
  blocks: CityBlock[];
}

/** One for each topic with a tower of its own. */
const COLORS = [
  "#ffd34d",
  "#ff7d92",
  "#5fe0c0",
  "#8ab4ff",
  "#ff9d5c",
  "#c79bff",
  "#7fe37a",
  "#ffaee4",
] as const;
export const OTHER_COLOR = "#4cc9ee";

/** The one tower a problem with these tags stands in; undefined means the last, shared one. */
export const towerFor = <T extends { tag: string | null }>(
  towers: readonly T[],
  tags: readonly string[],
): T | undefined => towers.findLast(({ tag }) => tag !== null && tags.includes(tag));

/**
 * Sorts every problem into exactly one tower. The most used tags get a tower each, and a problem
 * with several of them stands in the smallest, its most specific topic: otherwise one broad tag
 * would swallow the city. Problems with none of them share the last tower.
 */
export function buildTowers(
  problems: readonly ProblemSummaryDto[],
  tags: readonly TagDto[],
): Tower[] {
  const topics = tags
    .filter((tag) => tag.problemCount > 0)
    .sort((a, b) => b.problemCount - a.problemCount || (a.slug < b.slug ? -1 : 1))
    .slice(0, COLORS.length);
  const towers: Tower[] = topics.map(({ slug, name }, i) => {
    const tagged = problems.filter((problem) => problem.tags.includes(slug));
    return {
      tag: slug,
      name,
      color: COLORS[i]!,
      total: tagged.length,
      solved: tagged.filter((problem) => problem.solved).length,
      blocks: [],
    };
  });
  const others: CityBlock[] = [];
  for (const { slug, title, difficulty, solved, tags: own } of problems) {
    const tower = towerFor(towers, own);
    (tower?.blocks ?? others).push({ slug, title, difficulty, solved });
  }
  if (others.length > 0) {
    towers.push({
      tag: null,
      name: "Other topics",
      color: OTHER_COLOR,
      total: others.length,
      solved: others.filter((block) => block.solved).length,
      blocks: others,
    });
  }
  for (const tower of towers) tower.blocks.sort((a, b) => Number(a.solved) - Number(b.solved));
  return towers;
}

/** The topics are this build's for everyone; only the solved marks need the API. */
async function loadTowers(
  viewerId: string | null,
  client: QueryClient,
  signal: AbortSignal,
): Promise<Tower[]> {
  const [catalogue, own] = await Promise.all([
    loadCatalogue(client),
    viewerId === null ? undefined : fetchProblems({}, signal),
  ]);
  return buildTowers(own ?? catalogue.problems.map(({ summary }) => summary), catalogue.tags);
}

/**
 * Every problem, as towers. The solved marks are the viewer's own, so their id is in the key:
 * after a sign-out the city is a visitor's again.
 */
export function cityQuery(viewerId: string | null) {
  return queryOptions({
    queryKey: ["problems", "city", viewerId],
    queryFn: ({ client, signal }) => loadTowers(viewerId, client, signal),
  });
}

/** A topic's counts, without its problems. */
export type TopicTower = Omit<Tower, "tag" | "blocks"> & { tag: string };

/**
 * The topics that have a tower of their own, with only what a filter needs: the page that shows
 * them must not carry every problem of the catalogue in its HTML.
 */
export function topicTowersQuery(viewerId: string | null) {
  return queryOptions({
    queryKey: ["problems", "topic-towers", viewerId],
    queryFn: async ({ client, signal }) =>
      (await loadTowers(viewerId, client, signal)).flatMap(({ tag, name, color, total, solved }) =>
        tag === null ? [] : [{ tag, name, color, total, solved } satisfies TopicTower],
      ),
  });
}
