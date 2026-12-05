// Neúplná data: v DB date + přesnost. exact = celé datum, year = jen rok, circa = přibližně rok.

export type Precision = "exact" | "year" | "circa";
export type PartialDate = { date: string; precision: Precision };

const pad = (n: number, len = 2) => String(n).padStart(len, "0");

/**
 * Datum z formuláře: „14. 5. 1932“, „14.5.1932“, „1932-05-14“, „1932“, „cca 1932“ / „~1932“.
 * Prázdné → null. Nesrozumitelné → vyhodí chybu.
 */
export function parseDateInput(input: string): PartialDate | null {
  const s = input.trim().toLowerCase();
  if (!s) return null;
  let m = s.match(/^(?:cca\.?|asi|~|kolem)\s*(\d{3,4})$/);
  if (m) return { date: `${pad(Number(m[1]), 4)}-01-01`, precision: "circa" };
  m = s.match(/^(\d{3,4})$/);
  if (m) return { date: `${pad(Number(m[1]), 4)}-01-01`, precision: "year" };
  m = s.match(/^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{3,4})$/);
  if (m) return exact(Number(m[3]), Number(m[2]), Number(m[1]), input);
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return exact(Number(m[1]), Number(m[2]), Number(m[3]), input);
  throw new Error(`Nerozumím datu „${input}“ (např. 14. 5. 1932, 1932 nebo cca 1932)`);
}

function exact(y: number, mo: number, d: number, input: string): PartialDate {
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) throw new Error(`Neplatné datum „${input}“`);
  return { date: `${pad(y, 4)}-${pad(mo)}-${pad(d)}`, precision: "exact" };
}

/** Zobrazení: „14. 5. 1932“, „1932“, „cca 1932“. */
export function formatDate(date: string | null, precision: string = "exact") {
  if (!date) return "";
  const [y, m, d] = date.split("-").map(Number);
  if (precision === "year") return String(y);
  if (precision === "circa") return `cca ${y}`;
  return `${d}. ${m}. ${y}`;
}

/** Hodnota pro editační pole (zpětně parsovatelná). */
export const dateInputValue = formatDate;

export function yearOf(date: string | null) {
  return date ? Number(date.slice(0, 4)) : null;
}

/** Celé roky mezi dvěma daty (u neúplných dat jen podle roků). */
export function yearsBetween(from: string, to: string) {
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = to.split("-").map(Number);
  return y2 - y1 - (m2 < m1 || (m2 === m1 && d2 < d1) ? 1 : 0);
}

/** Roky na kartičce: „*1932 †2001“. */
export function lifeYears(p: { birthDate: string | null; birthPrecision: string; deathDate: string | null; deathPrecision: string }) {
  const part = (sign: string, date: string | null, precision: string) =>
    date ? `${sign}${precision === "circa" ? "~" : ""}${yearOf(date)}` : "";
  return [part("*", p.birthDate, p.birthPrecision), part("†", p.deathDate, p.deathPrecision)].filter(Boolean).join(" ");
}
