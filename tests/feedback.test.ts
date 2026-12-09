import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { importSummary, issueBody, parseFeedbackInput, safeUrl } from "../lib/feedback-format.ts";
import { parseGedcom } from "../lib/gedcom.ts";

test("adresa stránky bez obsahu od uživatele", () => {
  assert.equal(safeUrl("https://x.cz/hledat?q=Novák#a"), "https://x.cz/hledat");
  assert.equal(safeUrl("https://x.cz/strom?osoba=1&typ=predci&gen=5&titulek=Rod"), "https://x.cz/strom?typ=predci&gen=5");
});

test("vstup zpětné vazby: neplatný typ a prázdná zpráva se odmítnou", () => {
  assert.equal(parseFeedbackInput({ kind: "spam", message: "x" }), null);
  assert.equal(parseFeedbackInput({ kind: "chyba", message: "  " }), null);
  const ok = parseFeedbackInput({ kind: "otazka", rating: -1, context: { url: "https://x.cz/hledat?q=Jan" } });
  assert.equal(ok?.rating, -1);
  assert.equal(ok?.context.url, "https://x.cz/hledat");
});

test("hlášení importu neobsahuje jména ani nerozpoznaná data", () => {
  const ged = [
    "0 HEAD",
    "0 @I1@ INDI",
    "1 NAME Bohumil /Vymyšlený/",
    "1 BIRT",
    "2 DATE někdy v létě",
    "1 NOTE @N1@",
    "1 _VLASTNI x",
    "0 @I2@ INDI",
    "1 NAME Anežka /Smyšlená/",
    "1 DEAT",
    "2 DATE nevím",
    "0 TRLR",
  ].join("\n");
  const parsed = parseGedcom(ged);
  assert.ok(parsed.report.some((r) => r.includes("Bohumil")));
  const text = importSummary({
    personsInFile: 2,
    familiesInFile: 0,
    created: 2,
    merged: 0,
    skipped: 0,
    partnerships: 0,
    links: 0,
    cycleLinksSkipped: 0,
    warnings: parsed.anonReport,
  });
  for (const secret of ["Bohumil", "Vymyšlený", "Anežka", "Smyšlená", "léto", "nevím"]) assert.ok(!text.includes(secret), secret);
  assert.match(text, /V souboru: 2 osob/);
  assert.match(text, /Datum narození nerozpoznáno/);
  assert.match(text, /_VLASTNI ×1/);
  assert.ok(issueBody({ kind: "import", message: "", attachment: text, version: "abc", context: {} }).includes("Hlášení importu"));
});

test("ukázková rodina se načte bez varování i v anonymním hlášení", () => {
  const demo = readFileSync(new URL("../seed/ukazkova-rodina.ged", import.meta.url), "utf8");
  assert.deepEqual(parseGedcom(demo).anonReport, []);
});
