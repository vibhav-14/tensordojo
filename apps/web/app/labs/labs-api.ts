import type { LabDetailDto, LabSummaryDto } from "@tensordojo/shared";
import { apiFetch } from "@/lib/api";

// Both pages render on the server for every request; the API's own cache headers let the
// browser and any proxy keep the answers for a few minutes.
export function fetchLabs(): Promise<LabSummaryDto[]> {
  return apiFetch<LabSummaryDto[]>("/api/labs", { cache: "no-store" });
}

export function fetchLab(key: string): Promise<LabDetailDto> {
  return apiFetch<LabDetailDto>(`/api/labs/${encodeURIComponent(key)}`, { cache: "no-store" });
}

/** "linear-algebra" -> "Linear algebra": a category slug as a heading. */
export function humanize(slug: string): string {
  const words = slug.replaceAll("-", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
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
