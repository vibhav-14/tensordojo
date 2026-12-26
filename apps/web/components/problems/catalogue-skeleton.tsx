import { Skeleton } from "@/components/ui/skeleton";

const ROWS = 8;
/** The room the topic towers take while they load, so the list below them does not jump. */
export const TOWERS_HEIGHT = "h-62 xl:h-57";

/** Stands in for the problem table while it loads, at roughly the table's size. */
export function ProblemTableSkeleton() {
  return (
    <div role="status" className="rounded-lg border border-border">
      <span className="sr-only">Loading problems</span>
      <div className="h-9 border-b border-border bg-surface-2" />
      <ul className="divide-y divide-border">
        {Array.from({ length: ROWS }, (_, row) => (
          <li key={row} className="flex h-13 items-center gap-4 px-4">
            <Skeleton className="size-4 rounded-full" />
            <Skeleton className="h-4 flex-1 sm:max-w-72" />
            <Skeleton className="h-5 w-18" />
            <Skeleton className="hidden h-5 w-40 md:block" />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The filter bar and table placeholders, for the route's loading state. */
export function CatalogueSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
        <Skeleton className="col-span-2 h-9 sm:flex-1" />
        <Skeleton className="col-span-2 h-8 sm:w-60" />
        <Skeleton className="h-9 sm:w-52" />
      </div>
      <Skeleton className="h-5 w-56" />
      <ProblemTableSkeleton />
    </div>
  );
}
