"use client";

import { useCallback, useMemo } from "react";
import Link from "next/link";
import { hashKey, useQuery } from "@tanstack/react-query";
import type { ProblemListDto } from "@tensordojo/shared";
import { starListQuery } from "@/components/engagement/queries";
import { StarIcon } from "@/components/engagement/star-button";
import { AlertIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { cn } from "@/lib/cn";
import { useViewerId } from "@/lib/use-viewer-id";
import { ProblemTableSkeleton } from "./catalogue-skeleton";
import { FilterBar } from "./filter-bar";
import type { CatalogueFilters } from "./filters";
import { ProblemTable } from "./problem-table";
import { companiesQuery, problemListQuery, tagsQuery } from "./queries";
import { useCatalogueFilters } from "./use-catalogue-filters";

/** "x / y solved", or under a status filter (where every row has that status) just "y solved". */
function progressText(counts: ProblemListDto["counts"], status: CatalogueFilters["status"]) {
  const all = counts.easy + counts.medium + counts.hard;
  if (status === "solved") return `${all} solved`;
  if (status === "unsolved") return `${all} not solved`;
  return `${counts.solved} / ${all} solved`;
}

function CountsSummary({
  list,
  signedIn,
  status,
}: {
  list: ProblemListDto;
  signedIn: boolean;
  status: CatalogueFilters["status"];
}) {
  const { easy, medium, hard } = list.counts;
  return (
    <p aria-live="polite" className="text-sm text-fg-muted tabular-nums">
      <span className="sr-only">
        {list.total} {list.total === 1 ? "problem" : "problems"} shown.{" "}
      </span>
      {easy} easy · {medium} medium · {hard} hard
      {signedIn ? (
        <>
          {" · "}
          <span className="text-fg">{progressText(list.counts, status)}</span>
        </>
      ) : null}
    </p>
  );
}

/** The filterable problem list. Its filters live in the URL (see useCatalogueFilters). */
export function Catalogue({ serverViewerId }: { serverViewerId: string | null | undefined }) {
  const { filters, navigate, changeFilters } = useCatalogueFilters();
  // The viewer the server rendered for until the browser's session answers, so hydration
  // matches the server's HTML instead of flashing a signed-out list (see useViewerId).
  // Undefined while neither could say who this is.
  const viewerId = useViewerId(serverViewerId);
  const signedIn = Boolean(viewerId);
  const listQuery = problemListQuery(filters, viewerId);
  const list = useQuery({
    ...listQuery,
    // Keep the old page on screen while the next loads, but never across users.
    placeholderData: (previous, previousQuery) =>
      hashKey([previousQuery?.queryKey[2]]) === hashKey([listQuery.queryKey[2]])
        ? previous
        : undefined,
  });
  const tags = useQuery(tagsQuery());
  const companies = useQuery(companiesQuery());
  // One request for every row's star; the catalogue API itself knows nothing about stars.
  const stars = useQuery({ ...starListQuery(viewerId ?? ""), enabled: signedIn });
  const starredSlugs = useMemo(
    () => (stars.data ? new Set(stars.data.map((s) => s.slug)) : undefined),
    [stars.data],
  );

  const clearFilters = useCallback(() => navigate({ page: 1 }), [navigate]);
  const tagNames = useMemo(
    () => new Map((tags.data ?? []).map((tag) => [tag.slug, tag.name])),
    [tags.data],
  );

  let body;
  if (list.data) {
    const data = list.data;
    const pageCount = Math.ceil(data.total / data.pageSize);
    body = (
      <>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <CountsSummary list={data} signedIn={signedIn} status={filters.status} />
          {signedIn ? (
            <Link
              href="/starred"
              className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-fg-muted transition-colors hover:text-fg"
            >
              <StarIcon filled={false} />
              Starred problems
            </Link>
          ) : null}
        </div>
        {data.items.length > 0 ? (
          <div
            aria-busy={list.isPlaceholderData}
            className={cn("transition-opacity", list.isPlaceholderData && "opacity-60")}
          >
            <ProblemTable
              items={data.items}
              tagNames={tagNames}
              viewerId={viewerId}
              starredSlugs={starredSlugs}
            />
          </div>
        ) : data.total > 0 ? (
          <EmptyState
            title="Nothing on this page"
            description={`These filters match ${data.total} problems, all on earlier pages.`}
            action={<Button onClick={() => navigate({ ...filters, page: 1 })}>First page</Button>}
          />
        ) : (
          <EmptyState
            title="No problems match"
            description="Try a shorter search, or a different topic or company."
            action={
              <Button variant="secondary" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        )}
        <Pagination
          page={filters.page}
          pageCount={pageCount}
          onPageChange={(page) => {
            navigate({ ...filters, page });
            // pushState keeps the scroll position, which is down at the pagination.
            window.scrollTo({ top: 0 });
          }}
          className="self-center"
        />
      </>
    );
  } else if (list.isError) {
    body = (
      <div role="alert">
        <EmptyState
          icon={<AlertIcon width={28} height={28} />}
          title="The problem list did not load"
          description={list.error.message}
          action={
            <Button loading={list.isFetching} onClick={() => void list.refetch()}>
              Try again
            </Button>
          }
        />
      </div>
    );
  } else {
    body = <ProblemTableSkeleton />;
  }

  return (
    <div className="flex flex-col gap-4">
      <FilterBar
        filters={filters}
        onChange={changeFilters}
        onClear={clearFilters}
        tags={tags.data ?? []}
        companies={companies.data ?? []}
        showStatus={signedIn}
      />
      {body}
    </div>
  );
}
