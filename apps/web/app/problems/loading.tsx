import { CatalogueIntro } from "@/components/problems/catalogue-intro";
import { CatalogueSkeleton } from "@/components/problems/catalogue-skeleton";

export default function Loading() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6">
      <CatalogueIntro />
      <CatalogueSkeleton />
    </div>
  );
}
