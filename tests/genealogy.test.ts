import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { formatDate, parseDateInput } from "../lib/dates.ts";
import { wouldCreateCycle } from "../lib/family.ts";
import { exportGedcom, parseGedcom, toFamily } from "../lib/gedcom.ts";
import { computeStats } from "../lib/stats.ts";
import { buildLayout, overlappingCards } from "../lib/tree-layout.ts";

const demo = readFileSync(new URL("../seed/ukazkova-rodina.ged", import.meta.url), "utf8");
let n = 0;
const family = () => toFamily(parseGedcom(demo), {}, () => `id${++n}`);
const byName = (f: ReturnType<typeof family>, given: string, surname: string) =>
  f.persons.find((p) => p.givenName === given && p.surname === surname)!;

test("neúplná data: přesné, jen rok, cca", () => {
  assert.deepEqual(parseDateInput("14. 5. 1932"), { date: "1932-05-14", precision: "exact" });
  assert.deepEqual(parseDateInput("1932"), { date: "1932-01-01", precision: "year" });
  assert.deepEqual(parseDateInput("cca 1850"), { date: "1850-01-01", precision: "circa" });
  assert.equal(parseDateInput(""), null);
  assert.throws(() => parseDateInput("31. 2. 1900"));
  assert.equal(formatDate("1850-01-01", "circa"), "cca 1850");
});

test("ukázková rodina se načte: 27 osob, druhé manželství, kmotři, adopce", () => {
  const parsed = parseGedcom(demo);
  assert.equal(parsed.persons.length, 27);
  assert.deepEqual(parsed.report, []);
  const f = family();
  const petr = byName(f, "Petr", "Vávra");
  assert.equal(f.partnerships.filter((p) => p.person1Id === petr.id).length, 2);
  assert.equal(f.godparents.length, 2);
  assert.equal(f.links.filter((l) => l.type === "adoptive").length, 2);
  assert.equal(byName(f, "Božena", "Vávrová").birthSurname, "Kubíčková");
});

test("GEDCOM export → import → export dá stejný výsledek", () => {
  const first = exportGedcom(family());
  const again = exportGedcom(toFamily(parseGedcom(first), {}, () => `x${++n}`));
  assert.equal(again, first);
});

test("vazba rodič–dítě nesmí vytvořit cyklus", () => {
  const f = family();
  const ema = byName(f, "Ema", "Vávrová");
  const josef = byName(f, "Josef", "Vávra");
  assert.equal(wouldCreateCycle(f.links, ema.id, josef.id), true);
  assert.equal(wouldCreateCycle(f.links, josef.id, josef.id), true);
  assert.equal(wouldCreateCycle(f.links, josef.id, ema.id), false);
});

test("stromy se vykreslí bez překryvů karet", () => {
  const f = family();
  const ema = byName(f, "Ema", "Vávrová");
  const pedigree = buildLayout(f, "predci", ema.id, 5);
  assert.equal(pedigree.cards.length, 1 + 2 + 2 + 2 + 4); // Lucie a Eva nemají rodiče
  assert.deepEqual(overlappingCards(pedigree), []);
  const root = byName(f, "Václav", "Vávra");
  const desc = buildLayout(f, "potomci", root.id, 6);
  assert.deepEqual(overlappingCards(desc), []);
  const petr = byName(f, "Petr", "Vávra");
  assert.deepEqual(overlappingCards(buildLayout(f, "rodina", petr.id, 3)), []);
});

test("statistiky: generace, délka života, nejčastější jména", () => {
  const s = computeStats(family(), new Date("2026-02-10"));
  assert.equal(s.persons, 27);
  assert.equal(s.generations, 6);
  assert.equal(s.surnames[0][0], "Vávra");
  assert.ok(s.avgLifespan! > 60);
  assert.deepEqual(s.birthdays.map((p) => p.givenName), ["Petr"]);
});
