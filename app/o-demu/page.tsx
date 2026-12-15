import type { Metadata } from "next";
import Link from "next/link";
import { DemoLogin } from "@/components/demo-login";
import { ResetDemoButton } from "@/components/reset-demo-button";
import { currentUser } from "@/lib/auth";
import { DEMO_ACCOUNTS, isDemoEmail } from "@/lib/demo-account";

export const metadata: Metadata = { title: "O tomto demu – Rodokmeny" };

// Popis dema pro člověka, který appku nestavěl. Stejný text je v README (sekce „Demo“).

const WORKS = [
  "Osoby: zakládání, úpravy a mazání včetně neúplných dat (jen rok, přibližně), míst, povolání, poznámek a portrétů.",
  "Rychlá tlačítka v detailu osoby: přidat otce, matku, sourozence, partnera (i druhé manželství), dítě a kmotra s předvyplněnými vazbami.",
  "Kontroly: nikdo nemůže být svým předkem, varování u podezřelých dat a možných duplicit, našeptávání příjmení a míst.",
  "Stromy: vývod předků (3–8 generací), rozrod potomků a rodinný pohled s posunem a přiblížením.",
  "Export stromu do vektorového PDF (A4, A3, A2, na výšku i na šířku, s portréty nebo bez) a do SVG.",
  "Statistiky, hledání podle jmen a míst, import a export GEDCOM s náhledem a hlášením chyb.",
  "Zpětná vazba tlačítkem na každé stránce.",
];

const SIMULATED = [
  "Demo účet je sdílený: kdokoli s tlačítkem „Vyzkoušet jako …“ vidí a mění stejná data. Po ukázce jde vše tlačítkem „Přegenerovat demo data“ (na této stránce a na úvodní stránce demo účtu) vrátit do výchozího stavu.",
  "Přihlášení jedním klikem je zkratka jen pro demo; vlastní účty se zakládají registrací, která je teď jen pro pozvané.",
  "Ukázková rodina Vávrových je celá vymyšlená, žádná osoba ani místo v ní neodpovídá skutečnému rodokmenu.",
];

const MISSING = [
  "Historické záznamy a matriky, DNA a napovídání z cizích databází (záměrně mimo rozsah).",
  "Společná práce více lidí na jednom stromu, mobilní aplikace a platby.",
];

const STEPS = [
  "Klikněte na „Vyzkoušet jako rodopiskyně“. Otevře se seznam osob ukázkové rodiny seskupený podle příjmení.",
  "Otevřete třeba Petra Vávru a ukažte detail osoby, rodiče, partnery a děti. V „Rychle přidat“ klikněte na „+ dítě“ a založte nové dítě – příjmení se předvyplní.",
  "V menu „Stromy“ zvolte vývod předků na 5 generací, posuňte a přibližte strom, pak přepněte na rozrod potomků nejstaršího předka.",
  "Pod stromem stáhněte PDF ve formátu A3 a otevřete ho: je vektorové, jde libovolně přiblížit.",
  "Ukažte „Statistiky“ (délka života, nejčastější jména) a v „GEDCOM“ export celé rodiny do souboru pro jiné programy.",
];

export default async function AboutDemoPage() {
  const user = await currentUser();
  const onDemo = isDemoEmail(user?.email);

  return (
    <article className="mx-auto max-w-3xl space-y-8">
      <header className="space-y-3">
        <h1>O tomto demu</h1>
        <p className="text-lg text-stone-700">
          Rodokmeny jsou osobní evidence rodokmenu: zapisujete osoby a jejich vztahy a aplikace z nich kreslí přehledné
          stromy předků i potomků. Hotový strom jde stáhnout jako vektorové PDF nebo SVG k tisku či další grafické práci.
          Data se dají přenést z jiných programů a zpět přes formát GEDCOM.
        </p>
      </header>

      <section className="space-y-2">
        <h2>Role</h2>
        <ul className="list-disc space-y-1 pl-5">
          {DEMO_ACCOUNTS.map((a) => (
            <li key={a.username}>
              <strong>{a.role[0].toUpperCase() + a.role.slice(1)}</strong> (demo jméno <code>{a.username}</code>, heslo{" "}
              <code>demo</code>): {a.description}
            </li>
          ))}
        </ul>
        <p className="text-stone-600">Jiné role aplikace nemá: každý uživatel vidí jen svůj vlastní rodokmen.</p>
      </section>

      <section className="space-y-2">
        <h2>Co je plně funkční</h2>
        <ul className="list-disc space-y-1 pl-5">
          {WORKS.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <h2>Co je simulované</h2>
        <ul className="list-disc space-y-1 pl-5">
          {SIMULATED.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <h2>Co zatím chybí</h2>
        <ul className="list-disc space-y-1 pl-5">
          {MISSING.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <h2>Ukázka za pět minut</h2>
        <ol className="list-decimal space-y-1 pl-5">
          {STEPS.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ol>
      </section>

      {onDemo && (
        <section className="card space-y-2">
          <h2>Vrátit demo do výchozího stavu</h2>
          <p className="text-stone-600">
            Smaže všechny změny ve všech demo účtech (přidané i upravené osoby, vztahy, portréty) a nahraje znovu výchozí
            ukázkovou rodinu s daty posunutými k dnešku. Jde to opakovat kdykoli.
          </p>
          <ResetDemoButton />
        </section>
      )}
      {!user && (
        <section className="mx-auto max-w-sm">
          <DemoLogin />
        </section>
      )}
      {user && !onDemo && (
        <p className="text-stone-600">
          Jste přihlášeni vlastním účtem. Demo si můžete vyzkoušet po odhlášení.{" "}
          <Link href="/" className="link">
            Zpět na osoby
          </Link>
        </p>
      )}
    </article>
  );
}
