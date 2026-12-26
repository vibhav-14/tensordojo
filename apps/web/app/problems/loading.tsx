import { CatalogueIntro } from "@/components/problems/catalogue-intro";
import { CatalogueSkeleton, TOWERS_HEIGHT } from "@/components/problems/catalogue-skeleton";

export default function Loading() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6">
      <CatalogueIntro />
      <div className={TOWERS_HEIGHT} />
      <CatalogueSkeleton />
    </div>
  );
}
