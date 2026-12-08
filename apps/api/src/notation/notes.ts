// The symbol explainers lessons and problems carry: each live entry's reading, meaning and
// example. Archived entries drop out, like any other archived content.
import type { NotationNoteDto } from "@tensordojo/shared";
import { and, eq, inArray } from "drizzle-orm";
import { notation, type Db } from "../db/index.js";

export const notationNoteColumns = {
  slug: notation.slug,
  symbolLatex: notation.symbolLatex,
  reading: notation.reading,
  meaningMd: notation.meaningMd,
  exampleLatex: notation.exampleLatex,
};

export function toNotationNote(row: {
  slug: string;
  symbolLatex: string;
  reading: string;
  meaningMd: string;
  exampleLatex: string | null;
}): NotationNoteDto {
  return {
    slug: row.slug,
    symbolLatex: row.symbolLatex,
    reading: row.reading,
    meaning: row.meaningMd,
    exampleLatex: row.exampleLatex,
  };
}

/** The live entries named by `slugs`, in that order. */
export async function notationNotes(db: Db, slugs: string[]): Promise<NotationNoteDto[]> {
  if (slugs.length === 0) return [];
  const rows = await db
    .select(notationNoteColumns)
    .from(notation)
    .where(and(inArray(notation.slug, slugs), eq(notation.isArchived, false)));
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  return slugs.flatMap((s) => {
    const r = bySlug.get(s);
    return r ? [toNotationNote(r)] : [];
  });
}
