"use client";

import { useSearchParams } from "next/navigation";
import {
  createContext,
  Suspense,
  useContext,
  useLayoutEffect,
  useState,
  type ReactNode,
} from "react";

const NONE = new URLSearchParams();
const UrlSearchContext = createContext<URLSearchParams | null>(NONE);

function Follow({ onChange }: { onChange: (search: URLSearchParams) => void }) {
  const search = useSearchParams();
  // Before the browser paints, so a link to a filtered list never shows the unfiltered one.
  useLayoutEffect(() => onChange(search), [onChange, search]);
  return null;
}

/**
 * The URL's query for pages that are built once for everybody. useSearchParams would leave
 * whatever uses it out of the built HTML; this gives an empty query there and during hydration,
 * and the real one from then on.
 */
export function UrlSearchProvider({ children }: { children: ReactNode }) {
  const [search, setSearch] = useState<URLSearchParams | null>(null);
  return (
    <UrlSearchContext value={search}>
      <Suspense fallback={null}>
        <Follow onChange={setSearch} />
      </Suspense>
      {children}
    </UrlSearchContext>
  );
}

export const useUrlSearch = () => useContext(UrlSearchContext) ?? NONE;

/** Whether useUrlSearch gives the real query yet. */
export const useUrlSearchKnown = () => useContext(UrlSearchContext) !== null;
