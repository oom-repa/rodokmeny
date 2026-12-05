import type { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { svgToPdf, type PaperFormat } from "@/lib/pdf";
import { embeddedPortraits, prepareTree } from "@/lib/tree";
import { renderTreeSvg } from "@/lib/tree-svg";

/** Export aktuálního stromu: ?osoba&typ&gen&soubor=pdf|svg&format=A4|A3|A2&orientace=na-sirku|na-vysku&portrety=1&titulek=… */
export async function GET(request: NextRequest) {
  const user = await requireUser();
  const q = request.nextUrl.searchParams;
  const tree = await prepareTree(user.id, { osoba: q.get("osoba") ?? "", typ: q.get("typ") ?? "", gen: q.get("gen") ?? "" });
  if (!tree) return new Response("Strom je prázdný", { status: 404 });

  const title = q.get("titulek")?.trim() ?? tree.title;
  const portraits = q.get("portrety") ? await embeddedPortraits(user.id, [...new Set(tree.layout.cards.map((c) => c.id))]) : undefined;
  const { svg, width, height } = renderTreeSvg(tree.layout, tree.family, { title, portraits });
  const filename = encodeURIComponent((title || "rodokmen").replace(/[\\/:*?"<>|]/g, ""));

  if (q.get("soubor") === "svg") {
    return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n${svg}`, {
      headers: { "Content-Type": "image/svg+xml; charset=utf-8", "Content-Disposition": `attachment; filename*=UTF-8''${filename}.svg` },
    });
  }
  const format = (["A4", "A3", "A2"].includes(q.get("format") ?? "") ? q.get("format") : "A3") as PaperFormat;
  const pdf = await svgToPdf(svg, width, height, format, q.get("orientace") !== "na-vysku", title);
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename*=UTF-8''${filename}.pdf` },
  });
}
