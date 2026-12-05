import { myFamily } from "@/lib/data";
import { exportGedcom } from "@/lib/gedcom";

/** Stažení celé rodiny jako GEDCOM 5.5.1 (UTF-8). */
export async function GET() {
  const { family } = await myFamily();
  return new Response(exportGedcom(family), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Content-Disposition": 'attachment; filename="rodokmen.ged"' },
  });
}
