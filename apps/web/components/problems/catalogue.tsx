"use client";

import { useCallback, useMemo } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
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
import { FilterBar, type ChangeOptions, type FilterPatch } from "./filter-bar";
import { filtersToSearch, parseFilters, type CatalogueFilters } from "./filters";
import { ProblemTable } from "./problem-table";
import { problemListQuery, tagsQuery } from "./queries";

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

/**
 * The filterable problem list. Filters live in the URL: changes go through history.pushState
 * (replaceState while a search is being typed), which Next.js syncs into useSearchParams
 * without a server round trip, so links are shareable and back/forward steps through
 * earlier filters.
 */
export function Catalogue({ serverViewerId = null }: { serverViewerId?: string | null }) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const filters = useMemo(() => parseFilters(searchParams), [searchParams]);
  // The viewer the server rendered for until the browser's session answers, so hydration
  // matches the server's HTML instead of flashing a signed-out list (see useViewerId).
  const viewerId = useViewerId(serverViewerId);
  const signedIn = viewerId !== null;
  const list = useQuery({
    ...problemListQuery(filters, viewerId),
    // Keep the old page on screen while the next loads, but never across users.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[2] === viewerId ? previous : undefined,
  });
  const tags = useQuery(tagsQuery());
  // One request for every row's star; the catalogue API itself knows nothing about stars.
  const stars = useQuery({ ...starListQuery(viewerId ?? ""), enabled: viewerId !== null });
  const starredSlugs = useMemo(
    () => (stars.data ? new Set(stars.data.map((s) => s.slug)) : undefined),
    [stars.data],
  );

  const navigate = useCallback(
    (next: CatalogueFilters, { replace = false }: ChangeOptions = {}) => {
      const search = filtersToSearch(next);
      const url = search ? `${pathname}?${search}` : pathname;
      if (replace) window.history.replaceState(null, "", url);
      else window.history.pushState(null, "", url);
    },
    [pathname],
  );
  // Any filter change starts again from the first page.
  const changeFilters = useCallback(
    (patch: FilterPatch, options?: ChangeOptions) =>
      navigate({ ...filters, ...patch, page: 1 }, options),
    [filters, navigate],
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
            description="Try a shorter search or a different topic."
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
        showStatus={signedIn}
      />
      {body}
    </div>
  );
}
