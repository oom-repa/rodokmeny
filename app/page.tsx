import Link from "next/link";
import { DemoLogin } from "@/components/demo-login";
import { ResetDemoButton } from "@/components/reset-demo-button";
import { currentUser } from "@/lib/auth";
import { loadFamily } from "@/lib/data";
import { lifeYears } from "@/lib/dates";
import { isDemoEmail } from "@/lib/demo-account";
import { ensureDemoData } from "@/lib/demo-data";
import { fullName } from "@/lib/family";

export default async function Home({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const user = await currentUser();
  if (!user) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <h1 className="text-5xl">Rodokmeny</h1>
        <p className="mt-4 text-lg text-stone-600">
          Osobní evidence rodokmenu: osoby a vztahy, interaktivní vývody předků i rozrody potomků, statistiky, GEDCOM a
          export stromu do vektorového PDF.
        </p>
        <div className="mx-auto mt-8 max-w-sm">
          <DemoLogin />
        </div>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/auth/sign-in" className="btn">
            Přihlásit vlastním účtem
          </Link>
          <Link href="/auth/sign-up" className="btn">
            Registrace
          </Link>
          <Link href="/o-demu" className="btn">
            O tomto demu
          </Link>
        </div>
      </div>
    );
  }

  await ensureDemoData(user.id);
  const onDemo = isDemoEmail(user.email);
  const { demo } = await searchParams;
  const family = await loadFamily(user.id);
  // Seskupit podle příjmení (rodného, pokud je)
  const groups = new Map<string, typeof family.persons>();
  for (const p of family.persons) {
    const key = p.birthSurname || p.surname || "(bez příjmení)";
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  const sorted = [...groups].sort((a, b) => a[0].localeCompare(b[0], "cs"));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <h1>Osoby</h1>
          <p className="text-stone-600">
            {family.persons.length} osob, {family.partnerships.length} partnerství
          </p>
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          {onDemo && <ResetDemoButton />}
          <Link href="/gedcom" className="btn">
            Import GEDCOM
          </Link>
          <Link href="/osoby/nova" className="btn-primary">
            + Nová osoba
          </Link>
        </div>
      </div>

      {onDemo && demo === "obnoveno" && (
        <p className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm text-emerald-900">
          Demo data jsou přegenerovaná – ukázková rodina je zase ve výchozím stavu.
        </p>
      )}

      {family.persons.length === 0 ? (
        <div className="card text-center text-stone-600">
          Zatím tu nikdo není. Založte první osobu – třeba sebe – a přes tlačítka v detailu doplňte rodiče, partnery a
          děti. Nebo naimportujte soubor GEDCOM.
        </div>
      ) : (
        <div className="columns-1 gap-6 sm:columns-2 lg:columns-3">
          {sorted.map(([surname, people]) => (
            <section key={surname} className="mb-6 break-inside-avoid">
              <h2 className="border-b border-stone-300 text-xl">{surname}</h2>
              <ul className="mt-2 space-y-1">
                {people.map((p) => (
                  <li key={p.id} className="flex items-baseline gap-2">
                    <Link href={`/osoby/${p.id}`} className="link">
                      {fullName(p)}
                    </Link>
                    <span className="text-sm text-stone-500 italic">{lifeYears(p)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
