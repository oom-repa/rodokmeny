// Výchozí ukázková rodina pro demo účty a nové uživatele (seed/ukazkova-rodina.ged, celá vymyšlená).
// Čistý modul: data se posouvají o celé roky relativně k dnešku, aby ukázka nikdy nevypadala zastarale
// (věk žijících osob i odstup posledních událostí zůstávají stejné jako v roce, kdy seed vznikl).

import type { Family } from "./family.ts";
import { parseGedcom, toFamily } from "./gedcom.ts";

/** Rok, ke kterému jsou data v seed/ukazkova-rodina.ged napsaná. */
export const SEED_REFERENCE_YEAR = 2026;

/** Posune ISO datum (YYYY-MM-DD) o celé roky; 29. 2. v nepřestupném roce → 28. 2. */
export function shiftDate(date: string | null, years: number): string | null {
  if (!date || years === 0) return date;
  const [y, m, d] = date.split("-").map(Number);
  const year = y + years;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const day = m === 2 && d === 29 && !leap ? 28 : d;
  return `${String(year).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Celá rodina posunutá o `years` let (osoby: narození, úmrtí; partnerství: svatba, rozvod). */
export function shiftFamily(family: Family, years: number): Family {
  return {
    ...family,
    persons: family.persons.map((p) => ({
      ...p,
      birthDate: shiftDate(p.birthDate, years),
      deathDate: shiftDate(p.deathDate, years),
    })),
    partnerships: family.partnerships.map((p) => ({
      ...p,
      weddingDate: shiftDate(p.weddingDate, years),
      divorceDate: shiftDate(p.divorceDate, years),
    })),
  };
}

/** Ukázková rodina z textu GEDCOM, s novými id a daty posunutými k roku `today`. */
export function demoFamily(gedcom: string, today: Date, newId: () => string): Family {
  const family = toFamily(parseGedcom(gedcom), {}, newId);
  return shiftFamily(family, today.getFullYear() - SEED_REFERENCE_YEAR);
}
