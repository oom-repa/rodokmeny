// Statistiky rodiny (čistý modul).

import { yearsBetween } from "./dates.ts";
import { ageAt, index, type Family, type Person } from "./family.ts";

/** Generace: kdo nemá rodiče, je 1, jinak 1 + nejvyšší generace rodiče; přiženění dostanou generaci partnera. */
export function generations(family: Family) {
  const ix = index(family);
  const gen = new Map<string, number>();
  const visit = (id: string, guard = 0): number => {
    if (gen.has(id)) return gen.get(id)!;
    const parents = ix.parents(id);
    const g = parents.length && guard < 100 ? 1 + Math.max(...parents.map((p) => visit(p.id, guard + 1))) : 1;
    gen.set(id, g);
    return g;
  };
  family.persons.forEach((p) => visit(p.id));
  for (const p of family.persons) {
    if (ix.parents(p.id).length) continue;
    const partnerGens = ix.partnerships(p.id).map((ps) => gen.get(ix.partnerOf(ps, p.id).id) ?? 1);
    if (partnerGens.length) gen.set(p.id, Math.max(gen.get(p.id)!, ...partnerGens));
  }
  // Po posunu přiženěných přepočítat jejich potomky.
  const fix = (id: string) => {
    for (const c of ix.children(id)) {
      const g = 1 + Math.max(...ix.parents(c.id).map((p) => gen.get(p.id)!));
      if (g > gen.get(c.id)!) {
        gen.set(c.id, g);
        fix(c.id);
      }
    }
  };
  family.persons.forEach((p) => fix(p.id));
  return gen;
}

const avg = (values: number[]) => (values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10 : null);

function top(values: (string | null | undefined)[], n = 8) {
  const counts = new Map<string, number>();
  for (const v of values) if (v?.trim()) counts.set(v.trim(), (counts.get(v.trim()) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "cs")).slice(0, n);
}

export function computeStats(family: Family, today = new Date()) {
  const ix = index(family);
  const gen = generations(family);
  const lifespan = (p: Person) => (p.birthDate && p.deathDate ? yearsBetween(p.birthDate, p.deathDate) : null);

  const genCount = Math.max(0, ...gen.values());
  const byGeneration = Array.from({ length: genCount }, (_, i) => {
    const people = family.persons.filter((p) => gen.get(p.id) === i + 1);
    const spans = people.map(lifespan).filter((v): v is number => v !== null);
    return { generation: i + 1, persons: people.length, avgLifespan: avg(spans), counted: spans.length };
  });

  const weddingAges: number[] = [];
  for (const ps of family.partnerships)
    for (const id of [ps.person1Id, ps.person2Id]) {
      const age = ix.get(id) && ageAt(ix.get(id)!, ps.weddingDate);
      if (typeof age === "number") weddingAges.push(age);
    }
  const firstChildAges = family.persons
    .map((p) => {
      const first = ix.children(p.id).find((c) => c.birthDate);
      return first ? ageAt(p, first.birthDate) : null;
    })
    .filter((v): v is number => v !== null);

  const month = today.getMonth() + 1;
  const birthdays = family.persons
    .filter((p) => !p.deathDate && p.birthDate && p.birthPrecision === "exact" && Number(p.birthDate.slice(5, 7)) === month)
    .sort((a, b) => a.birthDate!.slice(8).localeCompare(b.birthDate!.slice(8)));

  return {
    persons: family.persons.length,
    generations: genCount,
    byGeneration,
    avgLifespan: avg(family.persons.map(lifespan).filter((v): v is number => v !== null)),
    givenNames: top(family.persons.map((p) => p.givenName)),
    surnames: top(family.persons.flatMap((p) => [p.birthSurname || p.surname])),
    places: top([
      ...family.persons.flatMap((p) => [p.birthPlace, p.deathPlace]),
      ...family.partnerships.map((ps) => ps.weddingPlace),
    ]),
    avgWeddingAge: avg(weddingAges),
    avgFirstChildAge: avg(firstChildAges),
    living: family.persons.filter((p) => !p.deathDate).length,
    deceased: family.persons.filter((p) => p.deathDate).length,
    birthdays,
  };
}
