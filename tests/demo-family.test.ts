import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { SEED_REFERENCE_YEAR, demoFamily, shiftDate } from "../lib/demo-family.ts";

const gedcom = readFileSync(new URL("../seed/ukazkova-rodina.ged", import.meta.url), "utf8");
let n = 0;
const newId = () => `id-${++n}`;

test("posun data o roky, 29. 2. v nepřestupném roce → 28. 2.", () => {
  assert.equal(shiftDate("1950-02-14", 3), "1953-02-14");
  assert.equal(shiftDate("1952-02-29", 1), "1953-02-28");
  assert.equal(shiftDate("1952-02-29", 4), "1956-02-29");
  assert.equal(shiftDate(null, 5), null);
});

test("v referenčním roce se data nemění, o rok později jsou o rok posunutá", () => {
  const base = demoFamily(gedcom, new Date(SEED_REFERENCE_YEAR, 5, 1), newId);
  const later = demoFamily(gedcom, new Date(SEED_REFERENCE_YEAR + 1, 5, 1), newId);
  assert.equal(base.persons.length, later.persons.length);
  base.persons.forEach((p, i) => {
    const q = later.persons[i];
    if (p.birthDate) assert.equal(Number(q.birthDate!.slice(0, 4)), Number(p.birthDate.slice(0, 4)) + 1);
    assert.equal(q.birthPrecision, p.birthPrecision);
  });
  base.partnerships.forEach((p, i) => {
    if (p.weddingDate) assert.equal(Number(later.partnerships[i].weddingDate!.slice(0, 4)), Number(p.weddingDate.slice(0, 4)) + 1);
  });
});

test("nikdo není narozený v budoucnosti", () => {
  const today = new Date();
  const family = demoFamily(gedcom, today, newId);
  const iso = today.toISOString().slice(0, 10);
  for (const p of family.persons) if (p.birthDate) assert.ok(p.birthDate <= iso, `${p.givenName} ${p.birthDate}`);
});

test("výchozí sada neobsahuje testovací zbytky", () => {
  const family = demoFamily(gedcom, new Date(), newId);
  assert.equal(family.persons.length, 27);
  for (const p of family.persons) {
    const text = [p.givenName, p.surname, p.birthSurname, p.birthPlace, p.deathPlace, p.occupation, p.notes].filter(Boolean).join(" ");
    assert.doesNotMatch(text, /\b(test|e2e|lorem|asdf)\b/i, text);
    assert.doesNotMatch(text, /[A-Za-z0-9]{16,}/, text);
  }
});
