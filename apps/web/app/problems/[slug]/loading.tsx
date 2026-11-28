import { Skeleton } from "@/components/ui/skeleton";

const LINES = ["w-full", "w-11/12", "w-4/5", "w-full", "w-2/3"] as const;

/** The workspace's shape, so the real page replaces it without a jump. */
export default function Loading() {
  return (
    <div
      aria-busy="true"
      data-full-height
      className="flex h-[calc(100dvh-3.5rem-1px)] min-h-[30rem] flex-col md:flex-row"
    >
      <span className="sr-only">Loading problem</span>
      <div className="flex flex-col gap-4 px-5 py-6 sm:px-6 md:basis-[42%]">
        <Skeleton className="h-8 w-2/3" />
        <div className="flex gap-2">
          <Skeleton className="h-6 w-16" />
          <Skeleton className="h-6 w-24" />
        </div>
        {LINES.map((width, index) => (
          <Skeleton key={index} className={`h-4 ${width}`} />
        ))}
      </div>
      <div className="hidden flex-1 flex-col border-l border-border md:flex">
        <div className="flex justify-end gap-2 border-b border-border px-3 py-2">
          <Skeleton className="h-8 w-16" />
          <Skeleton className="h-8 w-20" />
        </div>
        <div className="flex-1 bg-code" />
        <Skeleton className="h-[45%] rounded-none" />
      </div>
    </div>
  );
}
