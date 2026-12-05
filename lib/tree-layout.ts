// Vlastní layout stromů: karty v řádcích po generacích, ortogonální čáry, manželské páry vedle sebe.
// Každý podstrom dostane vlastní pruh šířky (bez překryvů), rodič/pár se vystředí nad svým pruhem.

import { index, type Family } from "./family.ts";

export const CARD_W = 180;
export const CARD_H = 64;
const ROW = 124; // výška řádku generace (karta + prostor pro čáry)
const GAP = 24; // mezera mezi sousedními podstromy
const COUPLE_GAP = 28; // mezera mezi partnery (spojnice)

export type Card = { id: string; x: number; y: number; focus?: boolean };
export type Line = { points: [number, number][]; dashed?: boolean };
export type Layout = { cards: Card[]; lines: Line[]; width: number; height: number };
export type TreeKind = "predci" | "potomci" | "rodina";

export function buildLayout(family: Family, kind: TreeKind, rootId: string, generations: number): Layout {
  const out: Layout = { cards: [], lines: [], width: 0, height: 0 };
  if (kind === "predci") ancestors(family, rootId, generations, out);
  else if (kind === "potomci") descendants(family, rootId, generations, out, 0);
  else familyView(family, rootId, out);
  const root = out.cards.find((c) => c.id === rootId);
  if (root) root.focus = true;
  return normalize(out);
}

// ---------- vývod předků (kořen dole, rodiče nad dítětem) ----------

type AncestorNode = { id: string; father?: AncestorNode; mother?: AncestorNode; width: number };

function ancestors(family: Family, rootId: string, generations: number, out: Layout) {
  const ix = index(family);
  let maxDepth = 0;
  const build = (id: string, depth: number): AncestorNode => {
    maxDepth = Math.max(maxDepth, depth);
    const [f, m] = depth + 1 < generations ? ix.parentPair(id) : [undefined, undefined];
    const father = f && build(f.id, depth + 1);
    const mother = m && build(m.id, depth + 1);
    const width = Math.max(CARD_W, (father?.width ?? 0) + (father && mother ? GAP : 0) + (mother?.width ?? 0));
    return { id, father, mother, width };
  };
  const tree = build(rootId, 0);

  // vrací střed karty
  const place = (node: AncestorNode, left: number, depth: number): number => {
    const y = (maxDepth - depth) * ROW;
    const inner = (node.father?.width ?? 0) + (node.father && node.mother ? GAP : 0) + (node.mother?.width ?? 0);
    const x = left + (node.width - inner) / 2;
    let center: number;
    if (node.father && node.mother) {
      const fc = place(node.father, x, depth + 1);
      const mc = place(node.mother, x + node.father.width + GAP, depth + 1);
      const py = y - ROW + CARD_H / 2;
      center = (fc + mc) / 2;
      out.lines.push({ points: [[fc + CARD_W / 2, py], [mc - CARD_W / 2, py]] });
      out.lines.push({ points: [[center, py], [center, y]] });
    } else if (node.father || node.mother) {
      center = place((node.father ?? node.mother)!, x, depth + 1);
      out.lines.push({ points: [[center, y - ROW + CARD_H], [center, y]] });
    } else {
      center = left + node.width / 2;
    }
    out.cards.push({ id: node.id, x: center - CARD_W / 2, y });
    return center;
  };
  place(tree, 0, 0);
}

// ---------- rozrod potomků (kořen nahoře, děti pod párem) ----------

type Group = { partnerId?: string; dashed?: boolean; children: DescNode[] };
type DescNode = {
  id: string;
  left: string[]; // partneři vlevo (od osoby ven)
  right: string[]; // partneři vpravo (od osoby ven)
  groups: Group[]; // zleva doprava
  unitWidth: number;
  childrenWidth: number;
  width: number;
};

function descendants(family: Family, rootId: string, generations: number, out: Layout, top: number) {
  const ix = index(family);
  const seen = new Set<string>();

  const build = (id: string, depth: number): DescNode => {
    seen.add(id);
    const partnerships = ix.partnerships(id);
    const right: string[] = [];
    const left: string[] = [];
    partnerships.forEach((ps, i) => (i % 2 === 0 ? right : left).push(ix.partnerOf(ps, id).id));

    const childLinks = depth + 1 < generations ? ix.childLinks(id).filter((l) => !seen.has(l.childId)) : [];
    const used = new Set<string>();
    const groupFor = (partnerId: string): Group => {
      const ps = partnerships.find((p) => p.person1Id === partnerId || p.person2Id === partnerId)!;
      const kids = childLinks.filter(
        (l) =>
          !used.has(l.childId) &&
          (l.partnershipId === ps.id || ix.parentLinks(l.childId).some((pl) => pl.parentId === partnerId)),
      );
      kids.forEach((l) => used.add(l.childId));
      return { partnerId, dashed: Boolean(ps.divorceDate), children: sortedChildren(kids.map((l) => l.childId)) };
    };
    const sortedChildren = (ids: string[]) =>
      ids
        .map((cid) => ix.get(cid)!)
        .sort((a, b) => (a.birthDate ?? "9999").localeCompare(b.birthDate ?? "9999"))
        .filter((c) => !seen.has(c.id))
        .map((c) => build(c.id, depth + 1));

    const rightGroups = right.map(groupFor);
    const leftGroups = left.map(groupFor);
    const solo: Group = { children: sortedChildren(childLinks.filter((l) => !used.has(l.childId)).map((l) => l.childId)) };
    const groups = [...[...leftGroups].reverse(), solo, ...rightGroups].filter((g) => g.children.length);

    const n = 1 + left.length + right.length;
    const unitWidth = n * CARD_W + (n - 1) * COUPLE_GAP;
    const kids = groups.flatMap((g) => g.children);
    const childrenWidth = kids.reduce((s, c) => s + c.width, 0) + Math.max(0, kids.length - 1) * GAP;
    return { id, left, right, groups, unitWidth, childrenWidth, width: Math.max(unitWidth, childrenWidth) };
  };

  const place = (node: DescNode, left: number, depth: number) => {
    const y = top + depth * ROW;
    const unitLeft = left + (node.width - node.unitWidth) / 2;
    const slot = (i: number) => unitLeft + i * (CARD_W + COUPLE_GAP);
    const order = [...[...node.left].reverse(), node.id, ...node.right];
    const self = order.indexOf(node.id);
    order.forEach((id, i) => out.cards.push({ id, x: slot(i), y }));

    // spojnice partnerů a místo, odkud vedou čáry k dětem
    const mid = y + CARD_H / 2;
    const dropFrom = new Map<string | undefined, [number, number]>();
    dropFrom.set(undefined, [slot(self) + CARD_W / 2, y + CARD_H]);
    order.forEach((id, i) => {
      if (i === self) return;
      const dashed = node.groups.find((g) => g.partnerId === id)?.dashed;
      if (Math.abs(i - self) === 1) {
        const a = Math.min(i, self);
        const x1 = slot(a) + CARD_W;
        const x2 = slot(a + 1);
        out.lines.push({ points: [[x1, mid], [x2, mid]], dashed });
        dropFrom.set(id, [(x1 + x2) / 2, mid]);
      } else {
        // vzdálenější partner: spojnice nad kartami
        const sx = slot(self) + CARD_W / 2;
        const px = slot(i) + CARD_W / 2;
        const ry = y - 10 - 6 * (Math.abs(i - self) - 2);
        out.lines.push({ points: [[sx, y], [sx, ry], [px, ry], [px, y]], dashed });
        dropFrom.set(id, [px, y + CARD_H]);
      }
    });

    let x = left + (node.width - node.childrenWidth) / 2;
    node.groups.forEach((g, gi) => {
      const centers: number[] = [];
      for (const child of g.children) {
        centers.push(place(child, x, depth + 1));
        x += child.width + GAP;
      }
      const [dx, dy] = dropFrom.get(g.partnerId)!;
      const busY = y + CARD_H + 16 + gi * 8;
      const childTop = y + ROW;
      out.lines.push({ points: [[dx, dy], [dx, busY]] });
      const lo = Math.min(dx, ...centers);
      const hi = Math.max(dx, ...centers);
      if (hi > lo) out.lines.push({ points: [[lo, busY], [hi, busY]] });
      for (const c of centers) out.lines.push({ points: [[c, busY], [c, childTop]] });
    });
    return slot(self) + CARD_W / 2;
  };

  const tree = build(rootId, 0);
  place(tree, 0, 0);
  return tree;
}

// ---------- rodinný pohled: rodiče, osoba s partnery, děti ----------

function familyView(family: Family, rootId: string, out: Layout) {
  const ix = index(family);
  const [father, mother] = ix.parentPair(rootId);
  const hasParents = Boolean(father || mother);
  descendants(family, rootId, 2, out, hasParents ? ROW : 0);
  if (!hasParents) return;
  const root = out.cards.find((c) => c.id === rootId)!;
  const center = root.x + CARD_W / 2;
  if (father && mother) {
    const fx = center - COUPLE_GAP / 2 - CARD_W;
    const mx = center + COUPLE_GAP / 2;
    out.cards.push({ id: father.id, x: fx, y: 0 }, { id: mother.id, x: mx, y: 0 });
    out.lines.push({ points: [[fx + CARD_W, CARD_H / 2], [mx, CARD_H / 2]] });
    out.lines.push({ points: [[center, CARD_H / 2], [center, ROW]] });
  } else {
    out.cards.push({ id: (father ?? mother)!.id, x: root.x, y: 0 });
    out.lines.push({ points: [[center, CARD_H], [center, ROW]] });
  }
}

/** Posune vše do kladných souřadnic a spočítá rozměry. */
function normalize(layout: Layout): Layout {
  const xs = layout.cards.map((c) => c.x);
  const ys = layout.cards.map((c) => c.y);
  const minX = Math.min(...xs, ...layout.lines.flatMap((l) => l.points.map((p) => p[0])));
  const minY = Math.min(...ys, ...layout.lines.flatMap((l) => l.points.map((p) => p[1])));
  const cards = layout.cards.map((c) => ({ ...c, x: c.x - minX, y: c.y - minY }));
  const lines = layout.lines.map((l) => ({ ...l, points: l.points.map(([x, y]) => [x - minX, y - minY] as [number, number]) }));
  return {
    cards,
    lines,
    width: Math.max(...cards.map((c) => c.x + CARD_W)),
    height: Math.max(...cards.map((c) => c.y + CARD_H)),
  };
}

/** Kontrola pro testy: žádné dvě karty se nepřekrývají. */
export function overlappingCards(layout: Layout) {
  const hits: [string, string][] = [];
  layout.cards.forEach((a, i) =>
    layout.cards.slice(i + 1).forEach((b) => {
      if (Math.abs(a.x - b.x) < CARD_W && Math.abs(a.y - b.y) < CARD_H) hits.push([a.id, b.id]);
    }),
  );
  return hits;
}
