import { readCatalogue } from "@/components/problems/static-catalogue";

export const dynamic = "force-static";

/** The whole catalogue, which a visitor's browser filters by itself. */
export async function GET() {
  return Response.json(await readCatalogue());
}
