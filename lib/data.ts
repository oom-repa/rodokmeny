import { and, desc, eq, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Family } from "@/lib/family";
import { godparents, parentChild, partnerships, persons, photos } from "@/lib/schema";
import { downloadUrl } from "@/lib/storage";

// Čtení dat přihlášeného uživatele. Každý dotaz filtruje podle user_id (náhrada RLS).

/** Celá rodina uživatele (pro prototyp stačí načíst vše; stromy mají stovky osob, ne miliony). */
export async function loadFamily(userId: string): Promise<Family> {
  const [p, ps, links, gps] = await Promise.all([
    db().select().from(persons).where(eq(persons.userId, userId)).orderBy(persons.surname, persons.givenName),
    db().select().from(partnerships).where(eq(partnerships.userId, userId)).orderBy(partnerships.createdAt),
    db().select().from(parentChild).where(eq(parentChild.userId, userId)),
    db().select().from(godparents).where(eq(godparents.userId, userId)),
  ]);
  return { persons: p, partnerships: ps, links, godparents: gps };
}

/** Přihlášený uživatel + jeho rodina. */
export async function myFamily() {
  const user = await requireUser();
  return { user, family: await loadFamily(user.id) };
}

/** Osoba patřící přihlášenému uživateli, jinak 404. */
export async function ownedPerson(id: string) {
  const user = await requireUser();
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [person] = await db().select().from(persons).where(and(eq(persons.id, id), eq(persons.userId, user.id)));
  if (!person) notFound();
  return { user, person };
}

/** Klíč nejnovějšího portrétu každé osoby uživatele. */
export async function portraitKeys(userId: string) {
  const rows = await db()
    .selectDistinctOn([photos.personId], { personId: photos.personId, key: photos.storageKey })
    .from(photos)
    .where(eq(photos.userId, userId))
    .orderBy(photos.personId, desc(photos.createdAt));
  return new Map(rows.map((r) => [r.personId, r.key]));
}

/** Krátkodobé URL portrétů pro prohlížeč. */
export async function portraitUrls(userId: string, ids?: Set<string>) {
  const keys = await portraitKeys(userId);
  const entries = await Promise.all(
    [...keys].filter(([id]) => !ids || ids.has(id)).map(async ([id, key]) => [id, await downloadUrl(key)] as const),
  );
  return new Map(entries);
}

/** Našeptávání: už zadaná příjmení a místa. */
export async function suggestions(userId: string) {
  const { rows } = await db().execute<{ kind: string; value: string }>(sql`
    SELECT DISTINCT 'surname' AS kind, v AS value FROM persons, unnest(ARRAY[surname, birth_surname]) v
      WHERE user_id = ${userId} AND coalesce(v, '') <> ''
    UNION
    SELECT DISTINCT 'place', v FROM persons, unnest(ARRAY[birth_place, death_place]) v
      WHERE user_id = ${userId} AND coalesce(v, '') <> ''
    UNION
    SELECT DISTINCT 'place', wedding_place FROM partnerships WHERE user_id = ${userId} AND coalesce(wedding_place, '') <> ''
    ORDER BY 2`);
  return {
    surnames: rows.filter((r) => r.kind === "surname").map((r) => r.value),
    places: [...new Set(rows.filter((r) => r.kind === "place").map((r) => r.value))],
  };
}

/** Fulltext přes jména a místa, bez ohledu na diakritiku. */
export async function searchPersons(userId: string, q: string) {
  const like = `%${q.trim()}%`;
  return db()
    .select()
    .from(persons)
    .where(
      and(
        eq(persons.userId, userId),
        sql`unaccent(concat_ws(' ', given_name, surname, birth_surname, given_name || ' ' || surname, birth_place, death_place, occupation)) ILIKE unaccent(${like})`,
      ),
    )
    .orderBy(persons.surname, persons.givenName)
    .limit(100);
}
