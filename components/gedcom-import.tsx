"use client";

import Link from "next/link";
import { useState } from "react";
import { importGedcom, previewGedcom, type ImportPreview } from "@/app/actions";
import { askFeedback, SendReportButton } from "@/components/feedback";

type Result = Awaited<ReturnType<typeof importGedcom>>;

/** Import GEDCOM: soubor → náhled s mapováním (nová / sloučit / přeskočit) → import s reportem. */
export function GedcomImport() {
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [decisions, setDecisions] = useState<Record<string, string>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load(file?: File) {
    if (!file) return;
    setError("");
    setResult(null);
    setBusy(true);
    try {
      const content = await file.text();
      const p = await previewGedcom(content);
      setText(content);
      setPreview(p);
      // Shoda jména a roku narození → navrhnout sloučení s existující osobou.
      setDecisions(Object.fromEntries(p.persons.map((x) => [x.xref, x.match?.id ?? "new"])));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    setBusy(false);
  }

  async function run() {
    setBusy(true);
    try {
      const r = await importGedcom(text, decisions);
      setResult(r);
      setPreview(null);
      askFeedback({
        key: "import",
        question: "Načetlo se vše správně?",
        attachment: r.feedbackReport,
        attachmentLabel: "Přiložit hlášení importu (počty a varování, bez jmen)",
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    setBusy(false);
  }

  return (
    <section className="card space-y-4">
      <h2 className="text-xl">Import</h2>
      <input type="file" accept=".ged,.gedcom,text/plain" data-testid="gedcom-input" onChange={(e) => load(e.target.files?.[0])} />
      {busy && <p role="status">Pracuji…</p>}
      {error && <p className="text-red-700">{error}</p>}

      {preview && (
        <div className="space-y-3">
          <p>
            Náhled: <strong>{preview.persons.length}</strong> osob, <strong>{preview.families}</strong> rodin.
          </p>
          {preview.report.length > 0 && (
            <ul className="list-disc rounded-lg bg-amber-50 py-2 pl-8 text-sm text-amber-900">
              {preview.report.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          )}
          <div className="max-h-96 overflow-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-white text-stone-500">
                <tr>
                  <th>Osoba v souboru</th>
                  <th>Roky</th>
                  <th>Co s ní</th>
                </tr>
              </thead>
              <tbody>
                {preview.persons.map((p) => (
                  <tr key={p.xref} className="border-t border-stone-200">
                    <td>{p.name}</td>
                    <td>{p.years}</td>
                    <td>
                      <select
                        value={decisions[p.xref]}
                        onChange={(e) => setDecisions({ ...decisions, [p.xref]: e.target.value })}
                        className="rounded border border-stone-300 px-1 py-0.5"
                      >
                        <option value="new">založit novou</option>
                        {p.match && <option value={p.match.id}>sloučit s existující: {p.match.name}</option>}
                        <option value="skip">přeskočit</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button className="btn-primary" onClick={run} disabled={busy}>
            Importovat
          </button>
        </div>
      )}

      {result && (
        <div className="rounded-lg bg-emerald-50 p-4 text-emerald-900" data-testid="import-result">
          <p>
            Hotovo: {result.persons} nových osob, {result.partnerships} partnerství, {result.links} vazeb rodič–dítě.{" "}
            <Link href="/" className="link">
              Zobrazit osoby
            </Link>
          </p>
          {result.report.length > 0 && (
            <ul className="mt-2 list-disc pl-6 text-sm">
              {result.report.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span>Něco se nenačetlo správně?</span>
            <SendReportButton report={result.feedbackReport} />
          </div>
        </div>
      )}
    </section>
  );
}
