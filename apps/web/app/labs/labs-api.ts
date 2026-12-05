import type { LabSummaryDto, LessonRefDto } from "@tensordojo/shared";
import { apiFetch } from "@/lib/api";

/** GET /api/labs/:key: a lab's summary plus the lessons that embed it. */
export type LabDetail = LabSummaryDto & { lessons: LessonRefDto[] };

// Both pages render on the server for every request; the API's own cache headers let the
// browser and any proxy keep the answers for a few minutes.
export function fetchLabs(): Promise<LabSummaryDto[]> {
  return apiFetch<LabSummaryDto[]>("/api/labs", { cache: "no-store" });
}

export function fetchLab(key: string): Promise<LabDetail> {
  return apiFetch<LabDetail>(`/api/labs/${encodeURIComponent(key)}`, { cache: "no-store" });
}

/** Labs grouped by category, keeping the API's order. */
export function groupByCategory(labs: LabSummaryDto[]): [string, LabSummaryDto[]][] {
  const groups = new Map<string, LabSummaryDto[]>();
  for (const lab of labs) groups.set(lab.category, [...(groups.get(lab.category) ?? []), lab]);
  return [...groups];
}

/** A Markdown summary as plain text, for meta descriptions and other text-only places. */
export function plainText(markdown: string): string {
  return markdown
    .replace(/\$([^$]*)\$/g, "$1")
    .replace(/[*_`#>[\]]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
