// Zpětná vazba: čisté funkce bez závislostí na serveru (sdílí je API, komponenty i testy).

export const FEEDBACK_KINDS = { chyba: "Chyba", napad: "Nápad", dojem: "Dojem", otazka: "Odpověď na otázku", import: "Hlášení importu" } as const;
export type FeedbackKind = keyof typeof FEEDBACK_KINDS;

export type FeedbackInput = {
  kind: FeedbackKind;
  message: string;
  who?: string;
  /** Odpověď na otázku: palec nahoru (1) / dolů (-1). */
  rating?: 1 | -1;
  /** Text otázky, na kterou uživatel odpovídá. */
  question?: string;
  /** Hlášení importu (jen počty a varování, bez jmen). */
  attachment?: string;
  context: {
    url?: string;
    viewport?: string;
    userAgent?: string;
    lastError?: string;
  };
};

export type FeedbackRecord = FeedbackInput & {
  ref?: string; // ?od=… z cookie
  version: string;
  account?: string;
  role?: string;
};

/** Adresa stránky bez dotazu a fragmentu – v parametrech může být obsah od uživatele (např. hledané jméno). */
export function safeUrl(href: string) {
  try {
    const url = new URL(href);
    const keep = new URLSearchParams();
    for (const key of ["typ", "gen"]) {
      const value = url.searchParams.get(key);
      if (value) keep.set(key, value);
    }
    const query = keep.toString();
    return `${url.origin}${url.pathname}${query ? `?${query}` : ""}`;
  } catch {
    return "";
  }
}

const clip = (value: unknown, max: number) => String(value ?? "").trim().slice(0, max);

/** Ověří a ořízne vstup z prohlížeče; null = neplatný. */
export function parseFeedbackInput(body: unknown): FeedbackInput | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const kind = String(b.kind) as FeedbackKind;
  if (!(kind in FEEDBACK_KINDS)) return null;
  const rating = b.rating === 1 || b.rating === -1 ? b.rating : undefined;
  const message = clip(b.message, 5000);
  const attachment = clip(b.attachment, 5000) || undefined;
  if (!message && !rating && !attachment) return null;
  const ctx = (b.context && typeof b.context === "object" ? b.context : {}) as Record<string, unknown>;
  return {
    kind,
    message,
    who: clip(b.who, 200) || undefined,
    rating,
    question: clip(b.question, 300) || undefined,
    attachment,
    context: {
      url: safeUrl(clip(ctx.url, 1000)),
      viewport: clip(ctx.viewport, 40),
      userAgent: clip(ctx.userAgent, 400),
      lastError: clip(ctx.lastError, 1000) || undefined,
    },
  };
}

export function issueTitle(f: FeedbackRecord) {
  const thumb = f.rating === 1 ? "👍 " : f.rating === -1 ? "👎 " : "";
  const text = f.message || f.question || "bez textu";
  const short = text.length > 70 ? `${text.slice(0, 70)}…` : text;
  return `[${FEEDBACK_KINDS[f.kind]}] ${thumb}${short}`.replace(/\s+/g, " ");
}

export function issueBody(f: FeedbackRecord) {
  const rows: [string, string | undefined][] = [
    ["Typ", FEEDBACK_KINDS[f.kind]],
    ["Otázka", f.question],
    ["Hodnocení", f.rating === 1 ? "👍" : f.rating === -1 ? "👎" : undefined],
    ["Kdo", f.who],
    ["Odkaz (od)", f.ref],
    ["Účet", f.account ? `${f.account}${f.role ? ` (${f.role})` : ""}` : "nepřihlášený"],
    ["Stránka", f.context.url],
    ["Verze", f.version],
    ["Prohlížeč", f.context.userAgent],
    ["Okno", f.context.viewport],
  ];
  const table = rows
    .filter(([, v]) => v)
    .map(([k, v]) => `| ${k} | ${String(v).replace(/\|/g, "\\|").replace(/\n/g, " ")} |`)
    .join("\n");
  const parts = [f.message || "_(bez textu)_", "", "| | |\n|---|---|", table];
  if (f.attachment) parts.push("", "**Hlášení importu**", "", "```", f.attachment, "```");
  if (f.context.lastError) parts.push("", "**Poslední chyba z konzole**", "", "```", f.context.lastError, "```");
  return parts.join("\n");
}

export type ImportStats = {
  personsInFile: number;
  familiesInFile: number;
  created: number;
  merged: number;
  skipped: number;
  partnerships: number;
  links: number;
  cycleLinksSkipped: number;
  /** Varování bez jmen (ParsedGedcom.anonReport). */
  warnings: string[];
};

/** Textové hlášení importu: jen počty a varování (stejná varování sloučená s počtem). */
export function importSummary(s: ImportStats) {
  const counts = new Map<string, number>();
  for (const w of s.warnings) counts.set(w, (counts.get(w) ?? 0) + 1);
  const warnings = [...counts].map(([w, n]) => `- ${w}${n > 1 ? ` (×${n})` : ""}`);
  if (s.cycleLinksSkipped) warnings.push(`- Vazby rodič–dítě vytvářející cyklus přeskočeny: ${s.cycleLinksSkipped}.`);
  return [
    `V souboru: ${s.personsInFile} osob, ${s.familiesInFile} rodin`,
    `Naimportováno: ${s.created} nových osob, ${s.partnerships} partnerství, ${s.links} vazeb rodič–dítě`,
    `Mapování: ${s.merged} sloučeno s existující, ${s.skipped} přeskočeno`,
    `Varování: ${warnings.length ? `\n${warnings.join("\n")}` : "žádná"}`,
  ].join("\n");
}
