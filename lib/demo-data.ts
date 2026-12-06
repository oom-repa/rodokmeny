import { readFile } from "node:fs/promises";
import path from "node:path";
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { parseGedcom, toFamily } from "@/lib/gedcom";
import { godparents, parentChild, partnerships, persons } from "@/lib/schema";

// Ukázková data pro každého uživatele: kdo ještě nemá žádnou osobu, dostane vymyšlenou
// ukázkovou rodinu ze seed/ukazkova-rodina.ged (stejnou jako demo účet), ať nezačíná s prázdnou appkou.

/** Idempotentní: zámek podle uživatele + kontrola v jedné transakci, takže ani souběžné načtení nezdvojí data. */
export async function ensureDemoData(userId: string) {
  const [own] = await db().select({ id: persons.id }).from(persons).where(eq(persons.userId, userId)).limit(1);
  if (own) return;

  const text = await readFile(path.join(process.cwd(), "seed/ukazkova-rodina.ged"), "utf8");
  const family = toFamily(parseGedcom(text), {}, () => crypto.randomUUID());
  const withUser = <T,>(rows: T[]) => rows.map((r) => ({ ...r, userId }));

  await db().transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${userId}))`);
    const [again] = await tx.select({ id: persons.id }).from(persons).where(eq(persons.userId, userId)).limit(1);
    if (again) return;
    await tx.insert(persons).values(withUser(family.persons));
    if (family.partnerships.length) await tx.insert(partnerships).values(withUser(family.partnerships));
    if (family.links.length) await tx.insert(parentChild).values(withUser(family.links));
    if (family.godparents.length) await tx.insert(godparents).values(withUser(family.godparents));
  });
}
