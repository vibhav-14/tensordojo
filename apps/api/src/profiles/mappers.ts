// Rows to DTOs, field by field: a column added to a query never reaches a client by accident.
import type {
  ActivityDayDto,
  DifficultyCounts,
  LeaderboardEntryDto,
  PublicProfileDto,
  RecentSolveDto,
  UserStatsDto,
} from "@tensordojo/shared";
import type {
  ActivityRow,
  DifficultyCountRow,
  LeaderboardRow,
  PublicUserRow,
  RecentSolveRow,
  StreakRow,
  SubmissionTotalsRow,
} from "./queries.js";

/** Per-difficulty counts with a total; a difficulty with no rows counts 0. */
export function toDifficultyCounts(rows: DifficultyCountRow[]): DifficultyCounts {
  const of = (difficulty: DifficultyCountRow["difficulty"]) =>
    rows.find((r) => r.difficulty === difficulty)?.count ?? 0;
  const easy = of("easy");
  const medium = of("medium");
  const hard = of("hard");
  return { easy, medium, hard, total: easy + medium + hard };
}

export interface StatsRows {
  solved: DifficultyCountRow[];
  available: DifficultyCountRow[];
  totals: SubmissionTotalsRow;
  streaks: StreakRow;
}

export function toUserStats(rows: StatsRows): UserStatsDto {
  return {
    solved: toDifficultyCounts(rows.solved),
    available: toDifficultyCounts(rows.available),
    submissions: rows.totals.submissions,
    acceptedSubmissions: rows.totals.accepted,
    currentStreakDays: rows.streaks.current,
    longestStreakDays: rows.streaks.longest,
  };
}

export function toActivityDay(row: ActivityRow): ActivityDayDto {
  return { date: row.date, submissions: row.submissions, accepted: row.accepted };
}

export function toRecentSolve(row: RecentSolveRow): RecentSolveDto {
  return {
    slug: row.slug,
    title: row.title,
    difficulty: row.difficulty,
    solvedAt: row.solvedAt.toISOString(),
  };
}

/** The public profile: the user's id is deliberately not part of it. */
export function toPublicProfile(
  user: PublicUserRow,
  stats: UserStatsDto,
  activity: ActivityRow[],
  recent: RecentSolveRow[],
): PublicProfileDto {
  return {
    username: user.username,
    name: user.name,
    joinedAt: user.createdAt.toISOString(),
    stats,
    activity: activity.map(toActivityDay),
    recentSolves: recent.map(toRecentSolve),
  };
}

export function toLeaderboardEntry(row: LeaderboardRow): LeaderboardEntryDto {
  return {
    rank: row.rank,
    username: row.username,
    name: row.name,
    solved: row.solved,
    lastSolvedAt: row.lastSolvedAt.toISOString(),
  };
}
