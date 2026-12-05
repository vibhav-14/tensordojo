"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { NotationEntryDto } from "@tensordojo/shared";
import { AlertIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/visualizations/controls";
import { cn } from "@/lib/cn";
import { NotationCard } from "./notation-card";
import {
  MAX_SEARCH_LENGTH,
  categoriesOf,
  humanize,
  notationQuery,
  notationSearch,
  parseNotationFilters,
  type NotationFilters,
} from "./queries";

const SEARCH_DEBOUNCE_MS = 300;
const ALL = "all";

/** The slug the URL's hash points at, or null, also for a malformed escape such as "#%". */
function readHash(): string | null {
  try {
    return decodeURIComponent(window.location.hash.slice(1)) || null;
  } catch {
    return null;
  }
}

/** Scrolls to and focuses the card for this slug; false while it is not on the page. */
function focusCard(slug: string): boolean {
  const card = document.getElementById(slug);
  if (card?.tagName !== "ARTICLE") return false;
  card.scrollIntoView({ block: "start" });
  card.focus({ preventScroll: true });
  return true;
}

/** Entries grouped by category, keeping the API's order. */
function byCategory(entries: NotationEntryDto[]): [string, NotationEntryDto[]][] {
  const groups = new Map<string, NotationEntryDto[]>();
  for (const entry of entries)
    groups.set(entry.category, [...(groups.get(entry.category) ?? []), entry]);
  return [...groups];
}

/**
 * The searchable notation library. Filters live in the URL: a typed search goes through
 * history.replaceState once typing pauses, a category through pushState, and Next.js syncs
 * both into useSearchParams without a server round trip. /notation#<slug> scrolls to that
 * card, focuses it and highlights it.
 */
export function NotationLibrary() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const filters = useMemo(() => parseNotationFilters(searchParams), [searchParams]);
  const list = useQuery({ ...notationQuery(filters), placeholderData: keepPreviousData });
  // Every category, whatever the search, so the chips do not come and go while typing.
  const everything = useQuery(notationQuery({}));
  const categories = useMemo(() => categoriesOf(everything.data ?? []), [everything.data]);
  const searchId = useId();

  const [text, setText] = useState(filters.q ?? "");
  // A URL change from elsewhere (back/forward, a category) shows its own search text and
  // drops any search still waiting on the debounce.
  const url = notationSearch(filters);
  const [shownUrl, setShownUrl] = useState(url);
  if (url !== shownUrl) {
    setShownUrl(url);
    if (text.trim() !== (filters.q ?? "")) setText(filters.q ?? "");
  }

  const navigate = useCallback(
    (next: NotationFilters, replace: boolean) => {
      const search = notationSearch(next);
      const href = search ? `${pathname}?${search}` : pathname;
      if (replace) window.history.replaceState(null, "", href);
      else window.history.pushState(null, "", href);
    },
    [pathname],
  );

  useEffect(() => {
    const q = text.trim() || undefined;
    if (q === filters.q) return;
    const timer = setTimeout(() => navigate({ ...filters, q }, true), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text, filters, navigate]);

  // Enter searches straight away instead of waiting for the debounce.
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const q = text.trim() || undefined;
    if (q !== filters.q) navigate({ ...filters, q }, false);
  };

  const [highlighted, setHighlighted] = useState<string | null>(null);
  // A hash whose card was not on the page yet (the server prefetch failed and the list is
  // still loading) gets one more try when the list first arrives, never later, so it cannot
  // pull focus out of the search box.
  const pendingFocus = useRef<string | null>(null);
  useEffect(() => {
    const follow = () => {
      const slug = readHash();
      setHighlighted(slug);
      pendingFocus.current = slug && !focusCard(slug) ? slug : null;
    };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);
  const listLoaded = list.data !== undefined;
  useEffect(() => {
    if (!listLoaded) return;
    const slug = pendingFocus.current;
    pendingFocus.current = null;
    if (slug) focusCard(slug);
  }, [listLoaded]);

  // Clears the search only; the category chosen stays.
  const clear = () => {
    setText("");
    navigate({ category: filters.category }, false);
  };

  let body;
  if (list.data) {
    const entries = list.data;
    body =
      entries.length === 0 ? (
        <EmptyState
          title={filters.q ? `No notation matches “${filters.q}”` : "No notation here yet"}
          description="Search by name, by how a symbol is read, or by its LaTeX, such as \sum."
          action={
            filters.q ? (
              <Button variant="secondary" onClick={clear}>
                Clear search
              </Button>
            ) : (
              // No search to clear: an unknown category in the URL is all that can be empty.
              <Button variant="secondary" onClick={() => navigate({}, false)}>
                Show all notation
              </Button>
            )
          }
        />
      ) : (
        <div
          aria-busy={list.isPlaceholderData}
          className={cn(
            "flex flex-col gap-10 transition-opacity",
            list.isPlaceholderData && "opacity-60",
          )}
        >
          {byCategory(entries).map(([category, group]) => (
            <section
              key={category}
              aria-labelledby={`category-${category}`}
              className="flex flex-col gap-4"
            >
              <h2 id={`category-${category}`} className="text-xl font-semibold tracking-tight">
                {humanize(category)}
              </h2>
              <div className="grid gap-4 lg:grid-cols-2">
                {group.map((entry) => (
                  <NotationCard
                    key={entry.slug}
                    entry={entry}
                    highlighted={entry.slug === highlighted}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      );
  } else if (list.isError) {
    body = (
      <div role="alert">
        <EmptyState
          icon={<AlertIcon width={28} height={28} />}
          title="The notation library did not load"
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
    body = <p className="text-sm text-fg-muted">Loading notation…</p>;
  }

  const count = list.data?.length;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <form role="search" onSubmit={submit} className="flex max-w-xl flex-col gap-1.5">
          <label htmlFor={searchId} className="text-sm font-medium text-fg">
            Search notation
          </label>
          <Input
            id={searchId}
            type="search"
            value={text}
            maxLength={MAX_SEARCH_LENGTH}
            placeholder="subset, sum of, or \sum"
            onChange={(event) => setText(event.target.value)}
          />
        </form>
        {categories.length > 1 ? (
          <SegmentedControl
            legend="Category"
            value={filters.category ?? ALL}
            options={[
              { value: ALL, label: "All" },
              ...categories.map((c) => ({ value: c, label: humanize(c) })),
            ]}
            onChange={(next) =>
              navigate({ ...filters, category: next === ALL ? undefined : next }, false)
            }
          />
        ) : null}
        <p aria-live="polite" className="text-sm text-fg-muted tabular-nums">
          {count === undefined ? "" : `${count} ${count === 1 ? "entry" : "entries"}`}
        </p>
      </div>
      {body}
    </div>
  );
}
