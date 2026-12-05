import path from "node:path";
import PDFDocument from "pdfkit";
import SVGtoPDF from "svg-to-pdfkit";

// SVG stromu → vektorové PDF (pdfkit + svg-to-pdfkit). Písmo Crimson Text se vkládá do PDF,
// čáry a text zůstávají vektorové, portréty jsou vložené JPEG obrázky.

const SIZES = { A4: [595.28, 841.89], A3: [841.89, 1190.55], A2: [1190.55, 1683.78] } as const;
export type PaperFormat = keyof typeof SIZES;
const MARGIN = 20;

const fontPath = (file: string) => path.join(process.cwd(), "public", "fonts", file);

export function svgToPdf(svg: string, svgWidth: number, svgHeight: number, format: PaperFormat, landscape: boolean, title: string) {
  const [w, h] = SIZES[format];
  const [pageW, pageH] = landscape ? [h, w] : [w, h];
  const doc = new PDFDocument({ size: [pageW, pageH], margin: 0, info: { Title: title || "Rodokmen", Creator: "Rodokmeny" } });
  doc.rect(0, 0, pageW, pageH).fill("#f6f0e1"); // papírový podklad i na okrajích
  doc.registerFont("serif", fontPath("CrimsonText-Regular.ttf"));
  doc.registerFont("serif-bold", fontPath("CrimsonText-SemiBold.ttf"));
  doc.registerFont("serif-italic", fontPath("CrimsonText-Italic.ttf"));

  const scale = Math.min((pageW - 2 * MARGIN) / svgWidth, (pageH - 2 * MARGIN) / svgHeight);
  const width = svgWidth * scale;
  const height = svgHeight * scale;
  // Bez pevné šířky/výšky kořene se SVG (díky viewBox) roztáhne na zadanou plochu.
  const fluid = svg.replace(/^<svg([^>]*?) width="[^"]*" height="[^"]*"/, "<svg$1");
  SVGtoPDF(doc, fluid, (pageW - width) / 2, (pageH - height) / 2, {
    width,
    height,
    assumePt: true,
    fontCallback: (_family: string, bold: boolean, italic: boolean) => (bold ? "serif-bold" : italic ? "serif-italic" : "serif"),
  });

  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) => doc.on("end", () => resolve(Buffer.concat(chunks))));
  doc.end();
  return done;
}
