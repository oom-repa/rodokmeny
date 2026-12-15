"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { loadFamily, ownedPerson } from "@/lib/data";
import { parseDateInput } from "@/lib/dates";
import { resetDemoData } from "@/lib/demo-data";
import { isDemoEmail } from "@/lib/demo-account";
import { db } from "@/lib/db";
import { fullName, wouldCreateCycle, type Family } from "@/lib/family";
import { importSummary } from "@/lib/feedback-format";
import { parseGedcom, toFamily } from "@/lib/gedcom";
import { godparents, parentChild, partnerships, persons, photos } from "@/lib/schema";
import { portraitKey, uploadUrl } from "@/lib/storage";

// Server actions. Každá si ověří přihlášení a vlastnictví (ownedPerson → 404 u cizí osoby).

const str = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const opt = (form: FormData, key: string) => str(form, key) || null;

function personValues(form: FormData) {
  const birth = parseDateInput(str(form, "birth"));
  const death = parseDateInput(str(form, "death"));
  return {
    givenName: str(form, "givenName"),
    surname: str(form, "surname"),
    birthSurname: opt(form, "birthSurname"),
    sex: ["M", "F"].includes(str(form, "sex")) ? str(form, "sex") : "U",
    birthDate: birth?.date ?? null,
    birthPrecision: birth?.precision ?? "exact",
    birthPlace: opt(form, "birthPlace"),
    deathDate: death?.date ?? null,
    deathPrecision: death?.precision ?? "exact",
    deathPlace: opt(form, "deathPlace"),
    occupation: opt(form, "occupation"),
    notes: opt(form, "notes"),
  };
}

function partnershipValues(form: FormData) {
  const wedding = parseDateInput(str(form, "wedding"));
  const divorce = parseDateInput(str(form, "divorce"));
  return {
    type: str(form, "partnershipType") === "partnership" ? "partnership" : "marriage",
    weddingDate: wedding?.date ?? null,
    weddingPrecision: wedding?.precision ?? "exact",
    weddingPlace: opt(form, "weddingPlace"),
    divorceDate: divorce?.date ?? null,
    divorcePrecision: divorce?.precision ?? "exact",
  };
}

async function linkParent(userId: string, parentId: string, childId: string, partnershipId: string | null, type = "biological") {
  const links = await db().select().from(parentChild).where(eq(parentChild.userId, userId));
  if (wouldCreateCycle(links, parentId, childId)) throw new Error("Osoba nemůže být svým vlastním předkem.");
  await db().insert(parentChild).values({ userId, parentId, childId, partnershipId, type }).onConflictDoNothing();
}

/**
 * Nová osoba. S `rel` + `of` rovnou založí vazbu k existující osobě (rychlá tlačítka z detailu):
 * father | mother | sibling | partner | child | godparent.
 */
export async function createPerson(form: FormData) {
  const user = await requireUser();
  const rel = str(form, "rel");
  const ofId = str(form, "of");
  const of = ofId ? (await ownedPerson(ofId)).person : null;
  const [person] = await db().insert(persons).values({ ...personValues(form), userId: user.id }).returning();

  if (of && (rel === "father" || rel === "mother")) {
    const [other] = await db()
      .select({ parentId: parentChild.parentId })
      .from(parentChild)
      .where(and(eq(parentChild.childId, of.id), eq(parentChild.userId, user.id)));
    let partnershipId: string | null = null;
    if (other && form.get("marry")) {
      const [ps] = await db()
        .insert(partnerships)
        .values({ userId: user.id, person1Id: rel === "father" ? person.id : other.parentId, person2Id: rel === "father" ? other.parentId : person.id })
        .returning();
      partnershipId = ps.id;
      await db().update(parentChild).set({ partnershipId }).where(and(eq(parentChild.childId, of.id), eq(parentChild.parentId, other.parentId)));
    }
    await linkParent(user.id, person.id, of.id, partnershipId);
  } else if (of && rel === "sibling") {
    const parents = await db().select().from(parentChild).where(and(eq(parentChild.childId, of.id), eq(parentChild.userId, user.id)));
    for (const p of parents) await linkParent(user.id, p.parentId, person.id, p.partnershipId);
  } else if (of && rel === "partner") {
    await db().insert(partnerships).values({ userId: user.id, person1Id: of.id, person2Id: person.id, ...partnershipValues(form) });
  } else if (of && rel === "child") {
    const type = str(form, "linkType") === "adoptive" ? "adoptive" : "biological";
    const psId = str(form, "partnershipId");
    const [ps] = psId
      ? await db().select().from(partnerships).where(and(eq(partnerships.id, psId), eq(partnerships.userId, user.id)))
      : [];
    await linkParent(user.id, of.id, person.id, ps?.id ?? null, type);
    if (ps) await linkParent(user.id, ps.person1Id === of.id ? ps.person2Id : ps.person1Id, person.id, ps.id, type);
  } else if (of && rel === "godparent") {
    await db().insert(godparents).values({ userId: user.id, godparentId: person.id, godchildId: of.id });
  }

  // Po rychlém přidání zpět na osobu, ze které uživatel vyšel.
  redirect(`/osoby/${of && form.get("back") ? of.id : person.id}`);
}

export async function updatePerson(id: string, form: FormData) {
  const { person } = await ownedPerson(id);
  await db().update(persons).set(personValues(form)).where(eq(persons.id, person.id));
  revalidatePath(`/osoby/${person.id}`);
  redirect(`/osoby/${person.id}`);
}

export async function deletePerson(id: string) {
  const { person } = await ownedPerson(id);
  await db().delete(persons).where(eq(persons.id, person.id));
  redirect("/");
}

/** Propojení dvou už existujících osob. */
export async function linkExisting(id: string, form: FormData) {
  const { user, person } = await ownedPerson(id);
  const { person: other } = await ownedPerson(str(form, "otherId"));
  const relation = str(form, "relation");
  if (other.id === person.id) throw new Error("Osobu nelze propojit se sebou samou.");
  if (relation === "parent") await linkParent(user.id, other.id, person.id, null);
  if (relation === "child") await linkParent(user.id, person.id, other.id, null);
  if (relation === "partner") await db().insert(partnerships).values({ userId: user.id, person1Id: person.id, person2Id: other.id });
  if (relation === "godparent") await db().insert(godparents).values({ userId: user.id, godparentId: other.id, godchildId: person.id }).onConflictDoNothing();
  if (relation === "godchild") await db().insert(godparents).values({ userId: user.id, godparentId: person.id, godchildId: other.id }).onConflictDoNothing();
  revalidatePath(`/osoby/${person.id}`);
}

export async function updatePartnership(partnershipId: string, personId: string, form: FormData) {
  const user = await requireUser();
  await db()
    .update(partnerships)
    .set(partnershipValues(form))
    .where(and(eq(partnerships.id, partnershipId), eq(partnerships.userId, user.id)));
  revalidatePath(`/osoby/${personId}`);
}

export async function removePartnership(partnershipId: string, personId: string) {
  const user = await requireUser();
  await db().delete(partnerships).where(and(eq(partnerships.id, partnershipId), eq(partnerships.userId, user.id)));
  revalidatePath(`/osoby/${personId}`);
}

export async function removeParentLink(parentId: string, childId: string, personId: string) {
  const user = await requireUser();
  await db()
    .delete(parentChild)
    .where(and(eq(parentChild.userId, user.id), eq(parentChild.parentId, parentId), eq(parentChild.childId, childId)));
  revalidatePath(`/osoby/${personId}`);
}

export async function removeGodparent(godparentId: string, godchildId: string, personId: string) {
  const user = await requireUser();
  await db()
    .delete(godparents)
    .where(and(eq(godparents.userId, user.id), eq(godparents.godparentId, godparentId), eq(godparents.godchildId, godchildId)));
  revalidatePath(`/osoby/${personId}`);
}

// ---------- portrét ----------

export async function preparePortraitUpload(personId: string) {
  const { user, person } = await ownedPerson(personId);
  const key = portraitKey(user.id, person.id);
  return { key, url: await uploadUrl(key) };
}

export async function savePortrait(personId: string, key: string) {
  const { user, person } = await ownedPerson(personId);
  if (!key.startsWith(`${user.id}/${person.id}/`)) throw new Error("Neplatný klíč");
  await db().insert(photos).values({ userId: user.id, personId: person.id, storageKey: key });
  revalidatePath(`/osoby/${person.id}`);
}

// ---------- GEDCOM import ----------

export type ImportPreview = {
  persons: { xref: string; name: string; years: string; match?: { id: string; name: string } }[];
  families: number;
  report: string[];
};

const yearKey = (name: string, date: string | null) => `${name.toLowerCase()}|${date?.slice(0, 4) ?? ""}`;

export async function previewGedcom(text: string): Promise<ImportPreview> {
  const user = await requireUser();
  const parsed = parseGedcom(text);
  const existing = await loadFamily(user.id);
  const byKey = new Map(existing.persons.map((p) => [yearKey(fullName(p), p.birthDate), p]));
  return {
    persons: parsed.persons.map((p) => {
      const match = byKey.get(yearKey(fullName(p), p.birthDate));
      return {
        xref: p.xref,
        name: fullName(p),
        years: [p.birthDate?.slice(0, 4), p.deathDate?.slice(0, 4)].filter(Boolean).join("–"),
        match: match && { id: match.id, name: fullName(match) },
      };
    }),
    families: parsed.families.length,
    report: parsed.report,
  };
}

/** Import podle mapování z náhledu: xref → id existující osoby (sloučit), "skip", nebo nic = nová osoba. */
export async function importGedcom(text: string, decisions: Record<string, string>) {
  const user = await requireUser();
  const parsed = parseGedcom(text);
  const existing = await loadFamily(user.id);
  const ownIds = new Set(existing.persons.map((p) => p.id));
  const mapping: Record<string, string | null> = {};
  for (const [xref, d] of Object.entries(decisions)) {
    if (d === "skip") mapping[xref] = null;
    else if (ownIds.has(d)) mapping[xref] = d;
  }
  const family = toFamily(parsed, mapping, () => crypto.randomUUID());
  const report = [...parsed.report];
  const skippedLinks = await insertFamily(user.id, family, existing);
  if (skippedLinks) report.push(`Vazby rodič–dítě vytvářející cyklus přeskočeny: ${skippedLinks}.`);
  revalidatePath("/");
  const counts = { persons: family.persons.length, partnerships: family.partnerships.length, links: family.links.length - skippedLinks };
  const choices = Object.values(mapping);
  // Hlášení importu pro zpětnou vazbu: jen počty a varování bez jmen.
  const feedbackReport = importSummary({
    personsInFile: parsed.persons.length,
    familiesInFile: parsed.families.length,
    created: counts.persons,
    merged: choices.filter(Boolean).length,
    skipped: choices.filter((c) => c === null).length,
    partnerships: counts.partnerships,
    links: counts.links,
    cycleLinksSkipped: skippedLinks,
    warnings: parsed.anonReport,
  });
  return { ...counts, report, feedbackReport };
}

async function insertFamily(userId: string, family: Family, existing: Family) {
  const withUser = <T,>(rows: T[]) => rows.map((r) => ({ ...r, userId }));
  let skipped = 0;
  const links = [...existing.links];
  const okLinks = family.links.filter((l) => {
    if (wouldCreateCycle(links, l.parentId, l.childId)) {
      skipped++;
      return false;
    }
    links.push(l);
    return true;
  });
  await db().transaction(async (tx) => {
    if (family.persons.length) await tx.insert(persons).values(withUser(family.persons));
    if (family.partnerships.length) await tx.insert(partnerships).values(withUser(family.partnerships));
    if (okLinks.length) await tx.insert(parentChild).values(withUser(okLinks)).onConflictDoNothing();
    if (family.godparents.length) await tx.insert(godparents).values(withUser(family.godparents)).onConflictDoNothing();
  });
  return skipped;
}

/** Přegenerovat demo data: jen pro přihlášený demo účet; vrátí všechny demo účty do výchozího stavu. */
export async function resetDemo() {
  const user = await requireUser();
  if (!isDemoEmail(user.email)) throw new Error("Přegenerovat jde jen demo data.");
  await resetDemoData();
  revalidatePath("/", "layout");
  redirect("/?demo=obnoveno");
}
