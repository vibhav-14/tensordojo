"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { CompanyDto, TagDto } from "@tensordojo/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { DIFFICULTIES, filtersToSearch, MAX_SEARCH_LENGTH, type CatalogueFilters } from "./filters";
import type { ChangeOptions, FilterPatch } from "./use-catalogue-filters";

const SEARCH_DEBOUNCE_MS = 300;
// Radix Select needs a non-empty value for "no filter"; not a valid slug or company name, so it cannot collide.
const ANY = "__any";

interface FilterBarProps {
  filters: CatalogueFilters;
  onChange: (patch: FilterPatch, options?: ChangeOptions) => void;
  onClear: () => void;
  tags: TagDto[];
  companies: CompanyDto[];
  /** The status filter needs a signed-in user. */
  showStatus: boolean;
}

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const orAny = <T extends string>(value: string): T | undefined =>
  value === ANY ? undefined : (value as T);

export function FilterBar({
  filters,
  onChange,
  onClear,
  tags,
  companies,
  showStatus,
}: FilterBarProps) {
  const [text, setText] = useState(filters.q ?? "");
  // When the URL changes (back/forward, or another filter), show the search text that belongs
  // to it. That also drops any search still waiting on the debounce, which would otherwise
  // be applied on top of the restored page. Text that already matches is left alone, so a
  // trailing space being typed survives our own URL update.
  const url = filtersToSearch(filters);
  const [shownUrl, setShownUrl] = useState(url);
  if (url !== shownUrl) {
    setShownUrl(url);
    if (text.trim() !== (filters.q ?? "")) setText(filters.q ?? "");
  }

  // Text typed before the page's scripts loaded stays in the field without React reporting it. An
  // empty field says nothing: the built page has one whatever the URL asks for, and copying it here
  // would undo the search the URL brings in the meantime.
  const searchField = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (searchField.current?.value) setText(searchField.current.value);
  }, []);

  useEffect(() => {
    const q = text.trim() || undefined;
    if (q === filters.q) return;
    const timer = setTimeout(() => onChange({ q }, { replace: true }), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text, filters.q, onChange]);

  // Another filter takes along a search still waiting on the debounce, or typed before the
  // scripts loaded, instead of dropping it. An empty field only says something when there was a
  // search to clear.
  const change = (patch: FilterPatch) => {
    const q = searchField.current?.value.trim() || undefined;
    onChange(q !== undefined || filters.q !== undefined ? { q, ...patch } : patch);
  };

  // Enter searches straight away instead of waiting for the debounce.
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const q = text.trim() || undefined;
    if (q !== filters.q) onChange({ q });
  };

  const filtered = Boolean(
    filters.q ||
    filters.difficulty ||
    filters.tag ||
    filters.company ||
    (showStatus && filters.status),
  );

  return (
    <form
      role="search"
      aria-label="Filter problems"
      onSubmit={submit}
      className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center"
    >
      <label htmlFor="problem-search" className="sr-only">
        Search problems
      </label>
      <Input
        ref={searchField}
        id="problem-search"
        type="search"
        placeholder="Search by title"
        autoComplete="off"
        maxLength={MAX_SEARCH_LENGTH}
        value={text}
        onChange={(event) => setText(event.target.value)}
        className="col-span-2 sm:w-auto sm:min-w-44 sm:flex-1"
      />
      <div className="col-span-2">
        <SegmentedControl
          legend="Difficulty"
          hideLegend
          value={filters.difficulty ?? ANY}
          onChange={(value) => change({ difficulty: orAny(value) })}
          options={[
            { value: ANY, label: "Any" },
            ...DIFFICULTIES.map((d) => ({ value: d as string, label: capitalise(d) })),
          ]}
        />
      </div>
      <Select
        aria-label="Topic"
        value={filters.tag ?? ANY}
        onValueChange={(value) => change({ tag: orAny(value) })}
        options={[
          { value: ANY, label: "All topics" },
          ...tags.map((tag) => ({ value: tag.slug, label: `${tag.name} (${tag.problemCount})` })),
        ]}
        className="sm:w-52"
      />
      <Select
        aria-label="Company"
        value={filters.company ?? ANY}
        onValueChange={(value) => change({ company: orAny(value) })}
        options={[
          { value: ANY, label: "All companies" },
          ...companies.map((c) => ({ value: c.name, label: `${c.name} (${c.problemCount})` })),
        ]}
        className="sm:w-44"
      />
      {showStatus ? (
        <Select
          aria-label="Status"
          value={filters.status ?? ANY}
          onValueChange={(value) => change({ status: orAny(value) })}
          options={[
            { value: ANY, label: "Any status" },
            { value: "solved", label: "Solved" },
            { value: "unsolved", label: "Not solved" },
          ]}
          className="sm:w-36"
        />
      ) : null}
      {filtered ? (
        <Button
          variant="ghost"
          size="sm"
          className="col-span-2 justify-self-start"
          onClick={onClear}
        >
          Clear filters
        </Button>
      ) : null}
    </form>
  );
}
