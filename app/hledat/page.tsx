import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { searchPersons } from "@/lib/data";
import { formatDate, lifeYears } from "@/lib/dates";
import { fullName } from "@/lib/family";

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const user = await requireUser();
  const results = q.trim() ? await searchPersons(user.id, q) : [];
  return (
    <div className="space-y-4">
      <h1>Hledání: „{q}“</h1>
      {results.length === 0 && <p className="text-stone-600">Nic nenalezeno.</p>}
      <ul className="card divide-y divide-stone-200">
        {results.map((p) => (
          <li key={p.id} className="py-2">
            <Link href={`/osoby/${p.id}`} className="link font-medium">
              {fullName(p)}
            </Link>{" "}
            <span className="text-sm text-stone-500 italic">{lifeYears(p)}</span>
            <div className="text-sm text-stone-600">
              {[p.birthPlace && `* ${p.birthPlace}`, p.deathPlace && `† ${p.deathPlace}`, p.occupation, p.birthDate && formatDate(p.birthDate, p.birthPrecision)]
                .filter(Boolean)
                .join(" · ")}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
