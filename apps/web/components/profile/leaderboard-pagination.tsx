"use client";

import { useRouter } from "next/navigation";
import { Pagination } from "@/components/ui/pagination";

/** The shared pagination control, moving between leaderboard pages through the URL. */
export function LeaderboardPagination({ page, pageCount }: { page: number; pageCount: number }) {
  const router = useRouter();
  return (
    <Pagination
      page={page}
      pageCount={pageCount}
      onPageChange={(next) =>
        router.push(next === 1 ? "/leaderboard" : `/leaderboard?page=${next}`)
      }
      className="justify-center"
    />
  );
}
