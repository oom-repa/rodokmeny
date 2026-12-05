import { Marked } from "marked";
import { escapeXml } from "@/lib/tree-svg";

// Markdown poznámek → HTML. Vložené HTML se nevykonává, jen se zobrazí jako text.
const marked = new Marked({
  async: false,
  renderer: { html: ({ text }) => escapeXml(text) },
});

export function renderMarkdown(text: string) {
  return marked.parse(text) as string;
}
