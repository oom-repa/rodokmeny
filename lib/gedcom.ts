// GEDCOM 5.5.1 (UTF-8): export rodiny a import s reportem přeskočených údajů.
// Čistý modul – parser vrací záznamy s xref (@I1@), převod na řádky DB dělá toFamily().

import type { Precision } from "./dates.ts";
import type { Family, GodparentLink, ParentLink, Partnership, Person } from "./family.ts";

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

export function formatGedDate(date: string | null, precision: string) {
  if (!date) return null;
  const [y, m, d] = date.split("-").map(Number);
  if (precision === "year") return String(y);
  if (precision === "circa") return `ABT ${y}`;
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function parseGedDate(value: string): { date: string; precision: Precision } | null {
  const s = value.trim().toUpperCase();
  let m = s.match(/^(?:ABT|ABOUT|EST|CAL|BEF|AFT)\.?\s+(?:\d{1,2}\s+)?(?:[A-Z]{3}\s+)?(\d{3,4})$/);
  if (m) return { date: `${m[1].padStart(4, "0")}-01-01`, precision: "circa" };
  m = s.match(/^(\d{1,2})\s+([A-Z]{3})\s+(\d{3,4})$/);
  if (m && MONTHS.includes(m[2])) {
    const month = String(MONTHS.indexOf(m[2]) + 1).padStart(2, "0");
    return { date: `${m[3].padStart(4, "0")}-${month}-${m[1].padStart(2, "0")}`, precision: "exact" };
  }
  m = s.match(/^(?:[A-Z]{3}\s+)?(\d{3,4})$/);
  if (m) return { date: `${m[1].padStart(4, "0")}-01-01`, precision: "year" };
  return null;
}

// ---------- export ----------

export function exportGedcom(family: Family) {
  const out: string[] = [];
  // value undefined = řádek bez hodnoty (např. „1 BIRT“); null nebo "" = řádek vynechat
  const line = (level: number, tag: string, value?: string | null) => {
    if (value === undefined) out.push(`${level} ${tag}`);
    else if (value) out.push(`${level} ${tag} ${value}`);
  };
  const xref = new Map(family.persons.map((p, i) => [p.id, `@I${i + 1}@`]));

  // Rodiny GEDCOM: každé partnerství + skupiny dětí, jejichž rodiče partnerství nemají.
  type Fam = { husb?: string; wife?: string; children: { id: string; adopted: boolean }[]; ps?: Partnership };
  const fams = new Map<string, Fam>();
  const sexOf = (id: string) => family.persons.find((p) => p.id === id)?.sex;
  const spouses = (a: string, b?: string) => {
    if (!b) return sexOf(a) === "F" ? { wife: a } : { husb: a };
    return sexOf(a) === "F" || sexOf(b) === "M" ? { husb: b, wife: a } : { husb: a, wife: b };
  };
  for (const ps of family.partnerships) fams.set(ps.id, { ...spouses(ps.person1Id, ps.person2Id), children: [], ps });
  const childIds = [...new Set(family.links.map((l) => l.childId))];
  for (const childId of childIds) {
    const links = family.links.filter((l) => l.childId === childId);
    const adopted = links.some((l) => l.type === "adoptive");
    const withPs = links.filter((l) => l.partnershipId && fams.has(l.partnershipId));
    for (const psId of new Set(withPs.map((l) => l.partnershipId!))) fams.get(psId)!.children.push({ id: childId, adopted });
    const loose = links.filter((l) => !withPs.includes(l)).map((l) => l.parentId);
    if (!loose.length) continue;
    const ps = family.partnerships.find(
      (p) => loose.includes(p.person1Id) && loose.includes(p.person2Id) && !withPs.some((l) => l.partnershipId === p.id),
    );
    const key = ps?.id ?? [...loose].sort().join("+");
    if (!fams.has(key)) fams.set(key, { ...spouses(loose[0], loose[1]), children: [] });
    fams.get(key)!.children.push({ id: childId, adopted });
  }
  const famXref = new Map([...fams.keys()].map((k, i) => [k, `@F${i + 1}@`]));

  line(0, "HEAD");
  line(1, "SOUR", "RODOKMENY");
  line(1, "GEDC");
  line(2, "VERS", "5.5.1");
  line(2, "FORM", "LINEAGE-LINKED");
  line(1, "CHAR", "UTF-8");

  for (const p of family.persons) {
    out.push(`0 ${xref.get(p.id)} INDI`);
    const birthSurname = p.birthSurname || p.surname;
    line(1, "NAME", `${p.givenName} /${birthSurname}/`.trim());
    line(2, "GIVN", p.givenName);
    line(2, "SURN", birthSurname);
    if (p.birthSurname && p.birthSurname !== p.surname) {
      line(1, "NAME", `${p.givenName} /${p.surname}/`.trim());
      line(2, "TYPE", "married");
    }
    line(1, "SEX", p.sex);
    for (const [tag, date, precision, place] of [
      ["BIRT", p.birthDate, p.birthPrecision, p.birthPlace],
      ["DEAT", p.deathDate, p.deathPrecision, p.deathPlace],
    ] as const) {
      if (!date && !place) continue;
      line(1, tag);
      line(2, "DATE", formatGedDate(date, precision));
      line(2, "PLAC", place);
    }
    if (p.occupation) line(1, "OCCU", p.occupation);
    if (p.notes) {
      const [first, ...rest] = p.notes.split(/\r?\n/);
      line(1, "NOTE", first);
      for (const r of rest) line(2, "CONT", r);
    }
    for (const [key, fam] of fams) {
      const child = fam.children.find((c) => c.id === p.id);
      if (child) {
        line(1, "FAMC", famXref.get(key));
        if (child.adopted) line(2, "PEDI", "adopted");
      }
    }
    for (const [key, fam] of fams) if (fam.husb === p.id || fam.wife === p.id) line(1, "FAMS", famXref.get(key));
    for (const g of family.godparents.filter((g) => g.godchildId === p.id)) {
      line(1, "ASSO", xref.get(g.godparentId));
      line(2, "RELA", "Godparent");
    }
  }

  for (const [key, fam] of fams) {
    out.push(`0 ${famXref.get(key)} FAM`);
    if (fam.husb) line(1, "HUSB", xref.get(fam.husb));
    if (fam.wife) line(1, "WIFE", xref.get(fam.wife));
    for (const c of fam.children) line(1, "CHIL", xref.get(c.id));
    const ps = fam.ps;
    if (ps?.type === "marriage") {
      line(1, "MARR", ps.weddingDate || ps.weddingPlace ? undefined : "Y");
      line(2, "DATE", formatGedDate(ps.weddingDate, ps.weddingPrecision));
      line(2, "PLAC", ps.weddingPlace);
    }
    if (ps?.divorceDate) {
      line(1, "DIV");
      line(2, "DATE", formatGedDate(ps.divorceDate, ps.divorcePrecision));
    }
  }
  line(0, "TRLR");
  return out.join("\n") + "\n";
}

// ---------- import ----------

type Node = { tag: string; value: string; xref?: string; children: Node[] };

export type GedPerson = Omit<Person, "id"> & { xref: string };
export type GedFamily = {
  xref: string;
  husb?: string;
  wife?: string;
  children: string[];
  marriage: boolean;
  weddingDate: string | null;
  weddingPrecision: string;
  weddingPlace: string | null;
  divorceDate: string | null;
  divorcePrecision: string;
};
export type ParsedGedcom = {
  persons: GedPerson[];
  families: GedFamily[];
  adoptions: Set<string>; // `${childXref}|${famXref}`
  godparents: { godparent: string; godchild: string }[];
  report: string[];
  /** Stejná varování bez jmen, míst a hodnot (pro hlášení importu ve zpětné vazbě). */
  anonReport: string[];
};

function tree(text: string, report: string[], anon: string[]) {
  const root: Node = { tag: "ROOT", value: "", children: [] };
  const stack: Node[] = [root];
  text
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .forEach((raw, i) => {
      if (!raw.trim()) return;
      const m = raw.trim().match(/^(\d+)\s+(?:(@[^@]+@)\s+)?(\S+)(?:\s(.*))?$/);
      if (!m) return report.push(`Řádek ${i + 1}: nečitelný, přeskočen.`), anon.push("Nečitelný řádek přeskočen.");
      const level = Number(m[1]);
      if (level > stack.length - 1)
        return report.push(`Řádek ${i + 1}: chybná úroveň, přeskočen.`), anon.push("Řádek s chybnou úrovní přeskočen.");
      const node: Node = { tag: m[3].toUpperCase(), value: m[4] ?? "", xref: m[2], children: [] };
      stack.length = level + 1;
      stack[level].children.push(node);
      stack.push(node);
    });
  return root.children;
}

const child = (n: Node, tag: string) => n.children.find((c) => c.tag === tag);
const childValue = (n: Node | undefined, tag: string) => (n && child(n, tag)?.value.trim()) || null;

function noteText(n: Node) {
  let text = n.value;
  for (const c of n.children) {
    if (c.tag === "CONT") text += "\n" + c.value;
    if (c.tag === "CONC") text += c.value;
  }
  return text;
}

export function parseGedcom(text: string): ParsedGedcom {
  const report: string[] = [];
  const anonReport: string[] = [];
  const ignored = new Map<string, number>();
  const ignore = (tag: string) => ignored.set(tag, (ignored.get(tag) ?? 0) + 1);
  const result: ParsedGedcom = { persons: [], families: [], adoptions: new Set(), godparents: [], report, anonReport };

  const event = (n: Node | undefined, what: string, who: string) => {
    const raw = childValue(n, "DATE");
    const parsed = raw ? parseGedDate(raw) : null;
    if (raw && !parsed) {
      report.push(`${who}: datum ${what} „${raw}“ nerozpoznáno, vynecháno.`);
      anonReport.push(`Datum ${what} nerozpoznáno, vynecháno.`);
    }
    return { date: parsed?.date ?? null, precision: parsed?.precision ?? "exact", place: childValue(n, "PLAC") };
  };

  for (const rec of tree(text, report, anonReport)) {
    if (rec.tag === "INDI" && rec.xref) {
      const names = rec.children.filter((c) => c.tag === "NAME");
      const main = names.find((n) => childValue(n, "TYPE")?.toLowerCase() !== "married") ?? names[0];
      const married = names.find((n) => n !== main && childValue(n, "TYPE")?.toLowerCase() === "married");
      const split = (n?: Node) => {
        const m = (n?.value ?? "").match(/^([^/]*)(?:\/([^/]*)\/)?/);
        return { given: (m?.[1] ?? "").trim(), surname: (m?.[2] ?? "").trim() };
      };
      const name = split(main);
      const who = `${name.given} ${name.surname}`.trim() || rec.xref;
      const birth = event(child(rec, "BIRT"), "narození", who);
      const death = event(child(rec, "DEAT"), "úmrtí", who);
      const sex = (childValue(rec, "SEX") ?? "U").toUpperCase();
      const notes = rec.children.filter((c) => c.tag === "NOTE");
      if (notes.some((n) => n.value.startsWith("@"))) {
        report.push(`${who}: odkazovaná poznámka (NOTE @…@) přeskočena.`);
        anonReport.push("Odkazovaná poznámka (NOTE @…@) přeskočena.");
      }
      result.persons.push({
        xref: rec.xref,
        givenName: name.given,
        surname: married ? split(married).surname : name.surname,
        birthSurname: married ? name.surname : null,
        sex: ["M", "F"].includes(sex) ? sex : "U",
        birthDate: birth.date,
        birthPrecision: birth.precision,
        birthPlace: birth.place,
        deathDate: death.date,
        deathPrecision: death.precision,
        deathPlace: death.place,
        occupation: childValue(rec, "OCCU"),
        notes: notes.filter((n) => !n.value.startsWith("@")).map(noteText).join("\n\n") || null,
      });
      for (const c of rec.children) {
        if (c.tag === "FAMC" && childValue(c, "PEDI")?.toLowerCase() === "adopted") result.adoptions.add(`${rec.xref}|${c.value.trim()}`);
        else if (c.tag === "ASSO") {
          const rela = (childValue(c, "RELA") ?? "").toLowerCase();
          if (rela.includes("godparent") || rela.includes("kmotr")) result.godparents.push({ godparent: c.value.trim(), godchild: rec.xref });
          else ignore("ASSO");
        } else if (!["NAME", "SEX", "BIRT", "DEAT", "OCCU", "NOTE", "FAMC", "FAMS"].includes(c.tag)) ignore(c.tag);
      }
    } else if (rec.tag === "FAM" && rec.xref) {
      const marr = child(rec, "MARR");
      const wedding = event(marr, "svatby", rec.xref);
      const divorce = event(child(rec, "DIV"), "rozvodu", rec.xref);
      result.families.push({
        xref: rec.xref,
        husb: childValue(rec, "HUSB") ?? undefined,
        wife: childValue(rec, "WIFE") ?? undefined,
        children: rec.children.filter((c) => c.tag === "CHIL").map((c) => c.value.trim()),
        marriage: Boolean(marr),
        weddingDate: wedding.date,
        weddingPrecision: wedding.precision,
        weddingPlace: wedding.place,
        divorceDate: divorce.date,
        divorcePrecision: divorce.precision,
      });
      for (const c of rec.children) if (!["HUSB", "WIFE", "CHIL", "MARR", "DIV"].includes(c.tag)) ignore(c.tag);
    } else if (!["HEAD", "TRLR"].includes(rec.tag)) {
      ignore(rec.tag);
    }
  }
  if (ignored.size) {
    const line = `Nepodporované údaje přeskočeny: ${[...ignored].map(([tag, n]) => `${tag} ×${n}`).join(", ")}.`;
    report.push(line);
    anonReport.push(line); // jen názvy značek GEDCOM a počty
  }
  return result;
}

/**
 * Převod importu na řádky rodiny. `mapping` přiřadí xref existující osobě (sloučení) nebo null = přeskočit;
 * chybějící klíč = založit novou osobu.
 */
export function toFamily(parsed: ParsedGedcom, mapping: Record<string, string | null>, newId: () => string) {
  const ids = new Map<string, string>();
  const family: Family = { persons: [], partnerships: [], links: [], godparents: [] };
  for (const p of parsed.persons) {
    if (mapping[p.xref] === null) continue;
    if (mapping[p.xref]) {
      ids.set(p.xref, mapping[p.xref]!);
      continue;
    }
    const id = newId();
    ids.set(p.xref, id);
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { xref, ...rest } = p;
    family.persons.push({ id, ...rest });
  }
  for (const f of parsed.families) {
    const husb = f.husb ? ids.get(f.husb) : undefined;
    const wife = f.wife ? ids.get(f.wife) : undefined;
    let partnershipId: string | null = null;
    if (husb && wife) {
      partnershipId = newId();
      family.partnerships.push({
        id: partnershipId,
        person1Id: husb,
        person2Id: wife,
        type: f.marriage ? "marriage" : "partnership",
        weddingDate: f.weddingDate,
        weddingPrecision: f.weddingPrecision,
        weddingPlace: f.weddingPlace,
        divorceDate: f.divorceDate,
        divorcePrecision: f.divorcePrecision,
      } satisfies Partnership);
    }
    for (const c of f.children) {
      const childId = ids.get(c);
      if (!childId) continue;
      for (const parentId of [husb, wife]) {
        if (!parentId) continue;
        const type = parsed.adoptions.has(`${c}|${f.xref}`) ? "adoptive" : "biological";
        family.links.push({ parentId, childId, partnershipId, type } satisfies ParentLink);
      }
    }
  }
  for (const g of parsed.godparents) {
    const godparentId = ids.get(g.godparent);
    const godchildId = ids.get(g.godchild);
    if (godparentId && godchildId) family.godparents.push({ godparentId, godchildId } satisfies GodparentLink);
  }
  return family;
}
