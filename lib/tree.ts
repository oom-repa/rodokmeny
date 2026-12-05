import { loadFamily, portraitKeys } from "@/lib/data";
import { fullName } from "@/lib/family";
import { readObject } from "@/lib/storage";
import { buildLayout, type TreeKind } from "@/lib/tree-layout";

// Společné pro zobrazení stromu i export: parametry z URL → rodina → layout.

export type TreeParams = { osoba?: string; typ?: string; gen?: string };

export const KINDS: Record<TreeKind, string> = { predci: "Vývod předků", potomci: "Rozrod potomků", rodina: "Rodina" };

export async function prepareTree(userId: string, params: TreeParams) {
  const family = await loadFamily(userId);
  const kind: TreeKind = params.typ && params.typ in KINDS ? (params.typ as TreeKind) : "predci";
  const generations = Math.min(8, Math.max(3, Number(params.gen) || (kind === "predci" ? 5 : 4)));
  // Bez zvolené osoby: nejmladší osoba (u předků) nebo nejstarší (u potomků).
  const dated = family.persons.filter((p) => p.birthDate);
  const byBirth = (dated.length ? dated : family.persons).sort((a, b) => (a.birthDate ?? "").localeCompare(b.birthDate ?? ""));
  const root =
    family.persons.find((p) => p.id === params.osoba) ?? (kind === "potomci" ? byBirth[0] : byBirth[byBirth.length - 1]);
  if (!root) return null;
  const layout = buildLayout(family, kind, root.id, generations);
  const title = `${KINDS[kind]} – ${fullName(root)}`;
  return { family, kind, generations, root, layout, title };
}

/** Portréty osob ve stromu jako data: URI (export je samostatný soubor). */
export async function embeddedPortraits(userId: string, ids: string[]) {
  const keys = await portraitKeys(userId);
  const entries = await Promise.all(
    ids
      .filter((id) => keys.has(id))
      .map(async (id) => [id, `data:image/jpeg;base64,${Buffer.from(await readObject(keys.get(id)!)).toString("base64")}`] as const),
  );
  return new Map(entries);
}
