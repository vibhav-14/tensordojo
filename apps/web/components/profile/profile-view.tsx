import type { DifficultyCounts, PublicProfileDto } from "@tensordojo/shared";
import Link from "next/link";
import { IsoPicture } from "@/components/art/iso-picture";
import { towerBoxes, towerSide } from "@/components/city/tower-boxes";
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
  { key: "easy", label: "Easy", color: "var(--easy)", text: "text-easy" },
  { key: "medium", label: "Medium", color: "var(--medium)", text: "text-medium" },
  { key: "hard", label: "Hard", color: "var(--hard)", text: "text-hard" },
] as const;

function SolvedCard({
  solved,
  available,
}: {
  solved: DifficultyCounts;
  available: DifficultyCounts;
}) {
  const side = towerSide(Math.max(available.easy, available.medium, available.hard));
  return (
    <Card>
      <CardHeader>
        <CardTitle>Solved</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-sm text-fg-muted">
          <span className="text-4xl font-extrabold text-fg tabular-nums">{solved.total}</span>
          <span className="tabular-nums"> / {available.total} problems</span>
        </p>
        <ul className="grid grid-cols-3 items-end gap-4">
          {DIFFICULTIES.map(({ key, label, color, text }) => (
            <li key={key} className="flex flex-col items-center gap-2 text-sm">
              <IsoPicture
                boxes={towerBoxes(
                  { color, total: available[key], solved: solved[key] },
                  side,
                  true,
                )}
                className="w-16"
              />
              <span className={cn("font-semibold", text)}>{label}</span>
              <span className="-mt-1.5 text-fg-muted tabular-nums">
                {solved[key]} / {available[key]}
              </span>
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
      <dd className="text-2xl font-bold text-fg tabular-nums">{value}</dd>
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
          className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-action text-3xl font-extrabold text-action-fg uppercase"
        >
          {initialOf(name)}
        </div>
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="truncate text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">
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
