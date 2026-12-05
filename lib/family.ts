// Rodina jednoho uživatele v paměti: osoby a vztahy. Nad ní pracují stromy, statistiky i GEDCOM.
// Čistý modul (bez DB), aby šel testovat přes node --test.

import { yearOf, yearsBetween } from "./dates.ts";

export type Person = {
  id: string;
  givenName: string;
  surname: string;
  birthSurname: string | null;
  sex: string; // M | F | U
  birthDate: string | null;
  birthPrecision: string;
  birthPlace: string | null;
  deathDate: string | null;
  deathPrecision: string;
  deathPlace: string | null;
  occupation: string | null;
  notes: string | null;
};

export type Partnership = {
  id: string;
  person1Id: string;
  person2Id: string;
  type: string; // marriage | partnership
  weddingDate: string | null;
  weddingPrecision: string;
  weddingPlace: string | null;
  divorceDate: string | null;
  divorcePrecision: string;
};

export type ParentLink = { parentId: string; childId: string; partnershipId: string | null; type: string };
export type GodparentLink = { godparentId: string; godchildId: string };

export type Family = {
  persons: Person[];
  partnerships: Partnership[];
  links: ParentLink[];
  godparents: GodparentLink[];
};

export function fullName(p: Pick<Person, "givenName" | "surname">) {
  return `${p.givenName} ${p.surname}`.trim() || "(bez jména)";
}

/** Rychlé dotazy nad rodinou. */
export function index(family: Family) {
  const byId = new Map(family.persons.map((p) => [p.id, p]));
  const get = (id: string) => byId.get(id);
  const parentLinks = (id: string) => family.links.filter((l) => l.childId === id);
  const parents = (id: string) => parentLinks(id).map((l) => byId.get(l.parentId)!).filter(Boolean);
  const childLinks = (id: string) => family.links.filter((l) => l.parentId === id);
  const children = (id: string) => sortByBirth(childLinks(id).map((l) => byId.get(l.childId)!).filter(Boolean));
  const partnerships = (id: string) =>
    family.partnerships
      .filter((p) => p.person1Id === id || p.person2Id === id)
      .sort((a, b) => (a.weddingDate ?? "9999").localeCompare(b.weddingDate ?? "9999"));
  const partnerOf = (ps: Partnership, id: string) => byId.get(ps.person1Id === id ? ps.person2Id : ps.person1Id)!;
  /** [otec, matka] – u neznámého pohlaví doplní, co zbývá. */
  const parentPair = (id: string): [Person | undefined, Person | undefined] => {
    const ps = parents(id);
    const f = ps.find((p) => p.sex === "M");
    const m = ps.find((p) => p.sex === "F");
    const rest = ps.filter((p) => p !== f && p !== m);
    return [f ?? rest.shift(), m ?? rest.shift()];
  };
  return { byId, get, parents, parentLinks, children, childLinks, partnerships, partnerOf, parentPair };
}

export function sortByBirth(list: Person[]) {
  return [...list].sort((a, b) => (a.birthDate ?? "9999").localeCompare(b.birthDate ?? "9999"));
}

/** Byl by `parentId` po přidání vazby svým vlastním předkem? (tj. je potomkem `childId` nebo jím samým) */
export function wouldCreateCycle(links: Pick<ParentLink, "parentId" | "childId">[], parentId: string, childId: string) {
  const stack = [childId];
  const seen = new Set<string>();
  while (stack.length) {
    const id = stack.pop()!;
    if (id === parentId) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const l of links) if (l.parentId === id) stack.push(l.childId);
  }
  return false;
}

/** Varování k osobě: podezřelá data a možné duplicity. */
export function warnings(family: Family, personId: string) {
  const ix = index(family);
  const p = ix.get(personId);
  if (!p) return [];
  const out: { text: string; personId?: string }[] = [];
  const add = (text: string, personId?: string) => out.push({ text, personId });
  const by = yearOf(p.birthDate);
  if (p.birthDate && p.deathDate && p.deathDate < p.birthDate) add("Datum úmrtí je před narozením.");
  for (const parent of ix.parents(p.id)) {
    const py = yearOf(parent.birthDate);
    if (by !== null && py !== null && by - py < 12)
      add(`Rodič ${fullName(parent)} (*${py}) je jen o ${by - py} let starší – nebo dokonce mladší.`);
    if (p.birthDate && parent.deathDate && parent.sex === "F" && parent.deathDate < p.birthDate)
      add(`Matka ${fullName(parent)} zemřela před narozením dítěte.`);
  }
  for (const child of ix.children(p.id)) {
    const cy = yearOf(child.birthDate);
    if (by !== null && cy !== null && cy - by < 12) add(`Dítě ${fullName(child)} (*${cy}) je skoro stejně staré nebo starší.`);
  }
  for (const other of family.persons) {
    if (other.id === p.id) continue;
    if (other.givenName === p.givenName && other.surname === p.surname && yearOf(other.birthDate) === by && by !== null)
      add(`Nejde o tutéž osobu? Stejné jméno a rok narození má i jiný záznam ${fullName(other)} *${by}.`, other.id);
  }
  return out;
}

/** Věk při události (pro statistiky). */
export function ageAt(p: Person, date: string | null) {
  return p.birthDate && date ? yearsBetween(p.birthDate, date) : null;
}
