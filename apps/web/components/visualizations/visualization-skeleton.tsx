import { Skeleton } from "@/components/ui/skeleton";

/** Stands in while a visualisation's code loads; roughly the height of a plot and its controls. */
export function VisualizationSkeleton() {
  return (
    <div className="relative flex flex-col gap-3" aria-busy="true">
      <span className="sr-only">Loading visualisation</span>
      <Skeleton className="aspect-[36/23] w-full" />
      <Skeleton className="h-4 w-3/5" />
      <Skeleton className="h-4 w-2/5" />
    </div>
  );
}
