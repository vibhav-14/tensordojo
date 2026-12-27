import type { Metadata } from "next";
import type { LibraryCourseDto } from "@tensordojo/shared";
import { PageHeader } from "@/components/layout/page-header";
import { Library } from "@/components/readings/library";
import { apiFetch } from "@/lib/api";

export const metadata: Metadata = {
  title: "Library",
  description:
    "The books, papers and course notes TensorDojo lessons recommend, with the lessons that cite each one.",
};

export default async function LibraryPage() {
  const library = await apiFetch<LibraryCourseDto[]>("/api/library");
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-10 sm:px-6">
      <PageHeader title="Library">
        The books, papers and course notes our lessons point to for going deeper, each with the
        lessons that cite it and the chapter to read.
      </PageHeader>
      <Library library={library} />
    </div>
  );
}
