import type { LabDetailDto, LabSummaryDto } from "@tensordojo/shared";
import { apiFetch } from "@/lib/api";

// For pages that are written while the site is built.
export function fetchLabs(): Promise<LabSummaryDto[]> {
  return apiFetch<LabSummaryDto[]>("/api/labs");
}

export function fetchLab(key: string): Promise<LabDetailDto> {
  return apiFetch<LabDetailDto>(`/api/labs/${encodeURIComponent(key)}`);
}

/** "linear-algebra" -> "Linear algebra": a category slug as words. */
export function humanize(slug: string): string {
  const words = slug.replaceAll("-", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** A Markdown summary as plain text, for meta descriptions and other text-only places. */
export function plainText(markdown: string): string {
  return markdown
    .replace(/\$([^$]*)\$/g, "$1")
    .replace(/[*_`#>[\]]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
