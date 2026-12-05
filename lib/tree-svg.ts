// Vykreslení layoutu do SVG (řetězec). Stejné SVG se zobrazuje v appce, stahuje jako soubor
// a převádí do vektorového PDF – proto jen jednoduché prvky: rect, path, text, image.

import { lifeYears } from "./dates.ts";
import type { Family } from "./family.ts";
import { CARD_H, CARD_W, type Layout } from "./tree-layout.ts";

export const FONT = "Crimson Text";
const MARGIN = 40;
const TITLE_H = 56;
const INK = "#4a3b2a";
const PAPER = "#f6f0e1";
const SEX_COLOR: Record<string, string> = { M: "#5b7493", F: "#9c5a68", U: "#9a8f7e" };
const PHOTO = 48;

export function escapeXml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);
}

/** Zkrátí text podle odhadu šířky písma (Crimson Text ≈ 0,5 em na znak). */
function fit(text: string, size: number, width: number) {
  const max = Math.floor(width / (size * 0.5));
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export type SvgOptions = {
  /** id osoby → href obrázku (URL v appce, data: URI v exportu); bez mapy se portréty nekreslí */
  portraits?: Map<string, string>;
  title?: string;
};

export function renderTreeSvg(layout: Layout, family: Family, options: SvgOptions = {}) {
  const byId = new Map(family.persons.map((p) => [p.id, p]));
  const titleH = options.title ? TITLE_H : 0;
  const width = layout.width + 2 * MARGIN;
  const height = layout.height + 2 * MARGIN + titleH;
  const ox = MARGIN;
  const oy = MARGIN + titleH;
  const parts: string[] = [];

  parts.push(`<rect x="0" y="0" width="${width}" height="${height}" fill="${PAPER}"/>`);
  parts.push(
    `<rect x="12" y="12" width="${width - 24}" height="${height - 24}" fill="none" stroke="#c9b994" stroke-width="1"/>`,
  );
  if (options.title) {
    parts.push(
      `<text x="${width / 2}" y="${MARGIN + 24}" text-anchor="middle" font-family="${FONT}" font-weight="bold" font-size="30" fill="${INK}">${escapeXml(options.title)}</text>`,
    );
  }

  for (const line of layout.lines) {
    const d = line.points.map(([x, y], i) => `${i ? "L" : "M"}${x + ox} ${y + oy}`).join(" ");
    parts.push(
      `<path d="${d}" fill="none" stroke="${INK}" stroke-width="1.3"${line.dashed ? ' stroke-dasharray="5 4"' : ""}/>`,
    );
  }

  for (const card of layout.cards) {
    const p = byId.get(card.id);
    if (!p) continue;
    const x = card.x + ox;
    const y = card.y + oy;
    const href = options.portraits?.get(p.id);
    const textX = x + (href ? 14 + PHOTO : 14);
    const textW = CARD_W - (textX - x) - 8;
    const surname = p.birthSurname && p.birthSurname !== p.surname ? `${p.surname} roz. ${p.birthSurname}` : p.surname;
    parts.push(`<g data-id="${p.id}" class="card">`);
    parts.push(
      `<rect x="${x}" y="${y}" width="${CARD_W}" height="${CARD_H}" rx="6" fill="${card.focus ? "#fff6dc" : "#fffdf7"}" stroke="${card.focus ? "#a07c2c" : "#b8a888"}" stroke-width="${card.focus ? 2 : 1}"/>`,
    );
    parts.push(`<rect x="${x + 3}" y="${y + 6}" width="3" height="${CARD_H - 12}" fill="${SEX_COLOR[p.sex] ?? SEX_COLOR.U}"/>`);
    if (href) {
      parts.push(
        `<image x="${x + 10}" y="${y + 8}" width="${PHOTO}" height="${PHOTO}" href="${escapeXml(href)}" xlink:href="${escapeXml(href)}"/>`,
      );
    }
    const text = (ty: number, value: string, size: number, extra: string) =>
      parts.push(
        `<text x="${textX}" y="${y + ty}" font-family="${FONT}" font-size="${size}" fill="${INK}"${extra}>${escapeXml(fit(value, size, textW))}</text>`,
      );
    text(20, p.givenName, 15, ' font-weight="bold"');
    text(37, surname, 15, ' font-weight="bold"');
    text(55, lifeYears(p), 13, ' font-style="italic" fill-opacity="0.8"');
    parts.push(`</g>`);
  }

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    parts.join("") +
    `</svg>`;
  return { svg, width, height };
}
