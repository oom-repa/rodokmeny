import { readFile } from "node:fs/promises";
import path from "node:path";
import { eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { DEMO_ACCOUNTS } from "@/lib/demo-account";
import { demoFamily } from "@/lib/demo-family";
import { godparents, parentChild, partnerships, persons, photos } from "@/lib/schema";
import { deleteObjects } from "@/lib/storage";

// Ukázková data pro každého uživatele: kdo ještě nemá žádnou osobu, dostane vymyšlenou
// ukázkovou rodinu ze seed/ukazkova-rodina.ged (stejnou jako demo účty), ať nezačíná s prázdnou appkou.

type Tx = Parameters<Parameters<ReturnType<typeof db>["transaction"]>[0]>[0];

async function loadDemoFamily() {
  const text = await readFile(path.join(process.cwd(), "seed/ukazkova-rodina.ged"), "utf8");
  return demoFamily(text, new Date(), () => crypto.randomUUID());
}

async function insertFamily(tx: Tx, userId: string, family: Awaited<ReturnType<typeof loadDemoFamily>>) {
  const withUser = <T,>(rows: T[]) => rows.map((r) => ({ ...r, userId }));
  await tx.insert(persons).values(withUser(family.persons));
  if (family.partnerships.length) await tx.insert(partnerships).values(withUser(family.partnerships));
  if (family.links.length) await tx.insert(parentChild).values(withUser(family.links));
  if (family.godparents.length) await tx.insert(godparents).values(withUser(family.godparents));
}

/** Idempotentní: zámek podle uživatele + kontrola v jedné transakci, takže ani souběžné načtení nezdvojí data. */
export async function ensureDemoData(userId: string) {
  const [own] = await db().select({ id: persons.id }).from(persons).where(eq(persons.userId, userId)).limit(1);
  if (own) return;

  const family = await loadDemoFamily();
  await db().transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${userId}))`);
    const [again] = await tx.select({ id: persons.id }).from(persons).where(eq(persons.userId, userId)).limit(1);
    if (again) return;
    await insertFamily(tx, userId, family);
  });
}

/** Id existujících demo účtů (všech rolí) podle e-mailu v Neon Auth. */
async function demoUserIds(): Promise<string[]> {
  const emails = DEMO_ACCOUNTS.map((a) => a.email);
  const result = await db().execute<{ id: string }>(
    sql`SELECT id::text AS id FROM neon_auth."user" WHERE lower(email) IN (${sql.join(emails.map((e) => sql`${e}`), sql`, `)})`,
  );
  return result.rows.map((r) => r.id);
}

/**
 * Přegenerování dema: u všech demo účtů smaže všechna data (osoby a s nimi kaskádou vztahy, kmotry
 * a portréty) a nahraje výchozí ukázkovou rodinu s daty k dnešku. Účty samotné zůstávají; chybějící
 * demo účet se založí sám při prvním kliknutí na „Vyzkoušet jako …“ a ukázková data dostane hned.
 * Vrací počet přegenerovaných účtů.
 */
export async function resetDemoData(): Promise<number> {
  const userIds = await demoUserIds();
  if (userIds.length === 0) return 0;

  const keys = await db().select({ key: photos.storageKey }).from(photos).where(inArray(photos.userId, userIds));
  for (const userId of userIds) {
    const family = await loadDemoFamily();
    await db().transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${userId}))`);
      await tx.delete(photos).where(eq(photos.userId, userId));
      await tx.delete(godparents).where(eq(godparents.userId, userId));
      await tx.delete(parentChild).where(eq(parentChild.userId, userId));
      await tx.delete(partnerships).where(eq(partnerships.userId, userId));
      await tx.delete(persons).where(eq(persons.userId, userId));
      await insertFamily(tx, userId, family);
    });
  }
  // Portréty v úložišti mažeme až po úspěšném přegenerování; když se to nepovede, zůstanou jen neodkázané soubory.
  await deleteObjects(keys.map((k) => k.key)).catch((error) => console.error("demo: mazání portrétů selhalo", error));
  return userIds.length;
}
