import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Leaderboard } from "@/components/profile/leaderboard";

export const metadata: Metadata = {
  title: "Leaderboard",
  description:
    "TensorDojo learners ranked by the problems they have solved, as checked on our server.",
};

export default function LeaderboardPage() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-10 sm:px-6">
      <PageHeader title="Leaderboard">
        Ranked by problems solved and checked on our server, as every contest submission is.
        Practice runs in your own browser, so those solves count on your profile but not here. When
        two people have solved the same number, whoever got there first ranks higher; people level
        on both share a rank.
      </PageHeader>
      <Leaderboard />
    </div>
  );
}
