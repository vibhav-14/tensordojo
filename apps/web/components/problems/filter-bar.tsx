"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { TagDto } from "@tensordojo/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { DIFFICULTIES, MAX_SEARCH_LENGTH, type CatalogueFilters } from "./filters";

const SEARCH_DEBOUNCE_MS = 300;
// Radix Select needs a non-empty value for "no filter"; not a valid slug, so it cannot collide.
const ANY = "__any";

export type FilterPatch = Partial<Omit<CatalogueFilters, "page">>;

interface FilterBarProps {
  filters: CatalogueFilters;
  onChange: (patch: FilterPatch) => void;
  onClear: () => void;
  tags: TagDto[];
  /** The status filter needs a signed-in user. */
  showStatus: boolean;
}

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const orAny = <T extends string>(value: string): T | undefined =>
  value === ANY ? undefined : (value as T);

export function FilterBar({ filters, onChange, onClear, tags, showStatus }: FilterBarProps) {
  const [text, setText] = useState(filters.q ?? "");
  // Back/forward changes the URL under us: show the search text that belongs to it.
  const [shownQ, setShownQ] = useState(filters.q);
  if (filters.q !== shownQ) {
    setShownQ(filters.q);
    setText(filters.q ?? "");
  }

  useEffect(() => {
    const q = text.trim() || undefined;
    if (q === filters.q) return;
    const timer = setTimeout(() => onChange({ q }), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text, filters.q, onChange]);

  // Enter searches straight away instead of waiting for the debounce.
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const q = text.trim() || undefined;
    if (q !== filters.q) onChange({ q });
  };

  const filtered = Boolean(
    filters.q || filters.difficulty || filters.tag || (showStatus && filters.status),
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
        id="problem-search"
        type="search"
        placeholder="Search by title"
        autoComplete="off"
        maxLength={MAX_SEARCH_LENGTH}
        value={text}
        onChange={(event) => setText(event.target.value)}
        className="col-span-2 sm:w-auto sm:min-w-56 sm:flex-1"
      />
      <Select
        aria-label="Difficulty"
        value={filters.difficulty ?? ANY}
        onValueChange={(value) => onChange({ difficulty: orAny(value) })}
        options={[
          { value: ANY, label: "All difficulties" },
          ...DIFFICULTIES.map((d) => ({ value: d, label: capitalise(d) })),
        ]}
        className="sm:w-40"
      />
      <Select
        aria-label="Topic"
        value={filters.tag ?? ANY}
        onValueChange={(value) => onChange({ tag: orAny(value) })}
        options={[
          { value: ANY, label: "All topics" },
          ...tags.map((tag) => ({ value: tag.slug, label: `${tag.name} (${tag.problemCount})` })),
        ]}
        className="sm:w-52"
      />
      {showStatus ? (
        <Select
          aria-label="Status"
          value={filters.status ?? ANY}
          onValueChange={(value) => onChange({ status: orAny(value) })}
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
