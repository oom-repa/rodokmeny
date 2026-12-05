import Link from "next/link";
import { myFamily } from "@/lib/data";
import { formatDate } from "@/lib/dates";
import { fullName } from "@/lib/family";
import { computeStats } from "@/lib/stats";

const fmt = (n: number | null, unit = "let") => (n === null ? "–" : `${String(n).replace(".", ",")} ${unit}`);

function Top({ title, rows }: { title: string; rows: [string, number][] }) {
  return (
    <section className="card">
      <h2 className="text-xl">{title}</h2>
      <ol className="mt-2 space-y-1">
        {rows.map(([name, count]) => (
          <li key={name} className="flex justify-between border-b border-dotted border-stone-200">
            <span>{name}</span>
            <span className="text-stone-500">{count}×</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default async function StatsPage() {
  const { family } = await myFamily();
  const s = computeStats(family);
  const tiles: [string, string][] = [
    ["Osob", String(s.persons)],
    ["Generací", String(s.generations)],
    ["Průměrná délka života", fmt(s.avgLifespan)],
    ["Žijící / zemřelí", `${s.living} / ${s.deceased}`],
    ["Věk při svatbě", fmt(s.avgWeddingAge)],
    ["Věk při prvním dítěti", fmt(s.avgFirstChildAge)],
  ];

  return (
    <div className="space-y-6">
      <h1>Statistiky</h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {tiles.map(([label, value]) => (
          <div key={label} className="card">
            <div className="text-sm text-stone-500">{label}</div>
            <div className="font-serif text-3xl font-semibold">{value}</div>
          </div>
        ))}
      </div>

      <section className="card">
        <h2 className="text-xl">Délka života po generacích</h2>
        <table className="mt-2 w-full text-left">
          <thead className="text-sm text-stone-500">
            <tr>
              <th>Generace</th>
              <th>Osob</th>
              <th>Průměrná délka života</th>
              <th>Spočteno z</th>
            </tr>
          </thead>
          <tbody>
            {s.byGeneration.map((g) => (
              <tr key={g.generation} className="border-t border-stone-200">
                <td>{g.generation}.</td>
                <td>{g.persons}</td>
                <td>{fmt(g.avgLifespan)}</td>
                <td className="text-stone-500">{g.counted} zemřelých s daty</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="grid gap-6 md:grid-cols-3">
        <Top title="Nejčastější jména" rows={s.givenNames} />
        <Top title="Nejčastější příjmení" rows={s.surnames} />
        <Top title="Nejčastější místa" rows={s.places} />
      </div>

      <section className="card">
        <h2 className="text-xl">Narozeniny tento měsíc</h2>
        {s.birthdays.length === 0 && <p className="text-stone-500">Tento měsíc nikdo.</p>}
        <ul className="mt-2">
          {s.birthdays.map((p) => (
            <li key={p.id}>
              {formatDate(p.birthDate, p.birthPrecision)} –{" "}
              <Link href={`/osoby/${p.id}`} className="link">
                {fullName(p)}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
