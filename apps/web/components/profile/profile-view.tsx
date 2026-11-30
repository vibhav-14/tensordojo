import type { DifficultyCounts, PublicProfileDto } from "@tensordojo/shared";
import Link from "next/link";
import { DifficultyBadge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { ActivityHeatmap } from "./activity-heatmap";
import {
  acceptanceRate,
  displayName,
  formatDay,
  formatMonthYear,
  initialOf,
  pluralize,
} from "./format";

const DIFFICULTIES = [
  { key: "easy", label: "Easy", bar: "bg-easy", text: "text-easy" },
  { key: "medium", label: "Medium", bar: "bg-medium", text: "text-medium" },
  { key: "hard", label: "Hard", bar: "bg-hard", text: "text-hard" },
] as const;

function percent(part: number, whole: number): number {
  return whole === 0 ? 0 : Math.round((part / whole) * 100);
}

function SolvedCard({
  solved,
  available,
}: {
  solved: DifficultyCounts;
  available: DifficultyCounts;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Solved</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-sm text-fg-muted">
          <span className="text-3xl font-semibold text-fg tabular-nums">{solved.total}</span>
          <span className="tabular-nums"> / {available.total} problems</span>
        </p>
        <ul className="flex flex-col gap-3">
          {DIFFICULTIES.map(({ key, label, bar, text }) => (
            <li key={key} className="flex flex-col gap-1.5">
              <div className="flex justify-between text-sm">
                <span className={cn("font-medium", text)}>{label}</span>
                <span className="text-fg-muted tabular-nums">
                  {solved[key]} / {available[key]}
                </span>
              </div>
              <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-surface-2">
                <div
                  className={cn("h-full rounded-full", bar)}
                  style={{ width: `${percent(solved[key], available[key])}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-fg-muted">{label}</dt>
      <dd className="text-2xl font-semibold text-fg tabular-nums">{value}</dd>
    </div>
  );
}

function PracticeCard({ stats }: { stats: PublicProfileDto["stats"] }) {
  const rate = acceptanceRate(stats.acceptedSubmissions, stats.submissions);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Practice</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-5">
          <Figure value={String(stats.submissions)} label="Submissions" />
          <Figure value={rate === null ? "None yet" : `${rate}%`} label="Acceptance" />
          <Figure value={pluralize(stats.currentStreakDays, "day")} label="Current streak" />
          <Figure value={pluralize(stats.longestStreakDays, "day")} label="Longest streak" />
        </dl>
      </CardContent>
    </Card>
  );
}

function RecentSolves({ solves }: { solves: PublicProfileDto["recentSolves"] }) {
  if (solves.length === 0) {
    return <p className="text-sm text-fg-muted">No problems solved yet.</p>;
  }
  return (
    <ul className="divide-y divide-border">
      {solves.map((s) => (
        <li key={s.slug} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
          <Link
            href={`/problems/${s.slug}`}
            className="font-medium text-fg underline-offset-4 hover:text-accent hover:underline"
          >
            {s.title}
          </Link>
          <DifficultyBadge difficulty={s.difficulty} />
          <span className="ml-auto text-sm text-fg-muted">
            <time dateTime={s.solvedAt}>{formatDay(s.solvedAt)}</time>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** A user's public profile. `today` (YYYY-MM-DD, UTC) anchors the heatmap. */
export function ProfileView({ profile, today }: { profile: PublicProfileDto; today: string }) {
  const name = displayName(profile.name, profile.username);
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-10 sm:px-6">
      <header className="flex items-center gap-4">
        <div
          aria-hidden="true"
          data-testid="profile-initial"
          className="flex size-14 shrink-0 items-center justify-center rounded-full bg-accent-soft text-2xl font-semibold text-accent uppercase"
        >
          {initialOf(name)}
        </div>
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="truncate text-2xl font-semibold tracking-tight">
            <bdi>{name}</bdi>
          </h1>
          <p className="text-sm text-fg-muted">
            <span className="font-mono">@{profile.username}</span>
            <span aria-hidden="true"> · </span>
            <span>
              Joined <time dateTime={profile.joinedAt}>{formatMonthYear(profile.joinedAt)}</time>
            </span>
          </p>
        </div>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <SolvedCard solved={profile.stats.solved} available={profile.stats.available} />
        <PracticeCard stats={profile.stats} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <ActivityHeatmap activity={profile.activity} today={today} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent solves</CardTitle>
        </CardHeader>
        <CardContent className="pt-2">
          <RecentSolves solves={profile.recentSolves} />
        </CardContent>
      </Card>
    </div>
  );
}
