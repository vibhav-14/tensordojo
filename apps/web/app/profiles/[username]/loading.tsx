import { Skeleton } from "@/components/ui/skeleton";

/** The profile's shape, so the real page replaces it without a jump. */
export default function Loading() {
  return (
    <div
      aria-busy="true"
      className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-10 sm:px-6"
    >
      <span className="sr-only">Loading profile</span>
      <div className="flex items-center gap-4">
        <Skeleton className="size-14 rounded-full" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-36" />
        </div>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <Skeleton className="h-56" />
        <Skeleton className="h-56" />
      </div>
      <Skeleton className="h-44" />
    </div>
  );
}
