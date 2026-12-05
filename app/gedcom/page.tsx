import { GedcomImport } from "@/components/gedcom-import";

export default function GedcomPage() {
  return (
    <div className="space-y-6">
      <h1>GEDCOM</h1>
      <section className="card space-y-2">
        <h2 className="text-xl">Export</h2>
        <p className="text-stone-600">Celý rodokmen ve standardním výměnném formátu GEDCOM 5.5.1 (osoby, rodiny, data, místa, kmotři).</p>
        <a href="/api/gedcom" className="btn-primary" download>
          Stáhnout rodokmen.ged
        </a>
      </section>
      <GedcomImport />
    </div>
  );
}
