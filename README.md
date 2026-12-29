# Rodokmeny

**Běží na:** https://rodokmeny-liard.vercel.app

Osobní evidence rodokmenu: osoby a vztahy (rodiče, partnerství i druhá manželství, kmotři), interaktivní stromy (vývod předků, rozrod potomků, rodina), statistiky, GEDCOM import/export a export stromu do vektorového PDF a SVG.

**Stack:** Next.js 16 (App Router) + TypeScript + Tailwind, Neon Postgres + Drizzle (jen query builder), Neon Auth (Managed Better Auth, e-mail + heslo), Neon Object Storage (portréty, privátní bucket, presigned URL). PDF: `pdfkit` + `svg-to-pdfkit` s vloženým písmem Crimson Text (OFL). Hosting Vercel (`fra1`).

## Kontext

Co appka řeší a proč. Tahle sekce je zadání pro vývojáře a coding agenty; zbytek README popisuje, co je hotové a jak to spustit.

### Problém
Dostupné programy na rodokmeny jsou buď opuštěné a sotva fungují, nebo umějí málo. Chybí nástroj s příjemným ovládáním, pěknými stromy a kvalitním exportem pro další grafickou práci.

### Pro koho
Lidé, kteří si vedou vlastní rodokmen.

### Co má appka dělat
- Osoby: jméno, příjmení, rodné příjmení, pohlaví, narození a úmrtí (datum a místo, i neúplné: jen rok nebo přibližně), povolání, poznámky, portrét.
- Rychlé zakládání z detailu osoby: přidat otce, matku, sourozence, partnera, dítě s předvyplněnými vazbami.
- Vztahy: rodič a dítě (biologický, adoptivní), partnerství (manželství nebo partnerství, svatba, rozvod, více partnerství na osobu), kmotr a kmotřenec. Kontroly: nikdo není svým předkem, varování při podezřelých datech.
- Našeptávání příjmení a míst z už zadaných, předvyplnění příjmení dítěte, upozornění na možnou duplicitu.
- Stromy jsou jádro: vývod předků (3–8 generací), rozrod potomků, rodinný pohled. Interaktivní, s posunem a přiblížením, karty se jménem, roky a portrétem, čisté pravoúhlé rozložení bez překryvů a s páry vedle sebe.
- Export stromu do vektorového PDF (A4, A3, A2, orientace, s portréty nebo bez, titulek, vložená písma) a do SVG.
- Statistiky: počty osob a generací, délka života po generacích, nejčastější jména, příjmení a místa, věk při svatbě a prvním dítěti, narozeniny v měsíci.
- Import a export GEDCOM s náhledem, mapováním a hlášením chyb.
- Hledání podle jmen a míst.

### Co záměrně není v rozsahu
- Historické záznamy a matriky, DNA, společná práce více účtů na jednom stromu, napovídání z cizích databází, mobilní appka, platby.

### Hotovo, když
1. Založím osobu a přes rychlá tlačítka doplním rodiče, partnery včetně druhého manželství a děti.
2. Vývod předků na pět generací se vykreslí bez překryvů, s portréty, posun a přiblížení fungují.
3. Exportuju strom do A3 PDF ve vektoru a do SVG.
4. Export a import GEDCOM projde tam i zpět; statistiky ukazují délky života a nejčastější jména.

### Kde je potenciál a co má prototyp ověřit
- Evidence rodokmenu je vyřešená a z velké části zdarma (MyHeritage, FamilySearch, Gramps). Jako byznys nemá smysl; je to osobní nástroj a radost z používání.
- Odlišit se dá krásou stromů a kvalitou vektorového exportu. To je jádro appky.
- Dříve zajímavá mezera, čtení starého písma z digitalizovaných matrik, je už obsazená velkým hráčem.
- Ověřit: je to použitelnější a hezčí než hotové nástroje?

### Rizika a hranice
- Kvalita exportu je jádro. Když knihovna nezvládne písma nebo složitější kresbu, je to důvod změnit způsob nasazení, ne zadání.
- V seedu a testovacích souborech jen vymyšlené osoby, nikdy skutečný rodokmen.
- Vzhled „archivně moderní“: patkové nadpisy, jemný papírový podklad stromu.

### Zásady pro prototyp
- Řeší se hlavní průchod, ne okrajové stavy. Appka má vypadat jako hotový produkt, uvnitř zůstat jednoduchá.
- Nemusí být v produkční kvalitě, ale musí jít snadno hlásit a rychle opravovat chyby.
- Rozhoduje, jestli prototyp ukáže podnikatelský potenciál nápadu.
- Repo je veřejné: žádná tajemství, v seedu jen vymyšlená data.

## Demo

Stejný text je v appce na stránce „O tomto demu“ (`app/o-demu/page.tsx`, odkaz z přihlašovací stránky i z menu).

Rodokmeny jsou osobní evidence rodokmenu: zapisujete osoby a jejich vztahy a aplikace z nich kreslí přehledné stromy předků i potomků. Hotový strom jde stáhnout jako vektorové PDF nebo SVG k tisku či další grafické práci. Data se dají přenést z jiných programů a zpět přes formát GEDCOM.

**Role:** jen jedna – *rodopiskyně* (demo jméno `jana`, heslo `demo`, na přihlašovací stránce tlačítko „Vyzkoušet jako rodopiskyně“): vlastní rodokmen vymyšlené rodiny Vávrových (27 osob v 6 generacích). Každý uživatel vidí jen svůj vlastní rodokmen.

**Co je plně funkční**
- Osoby: zakládání, úpravy a mazání včetně neúplných dat (jen rok, přibližně), míst, povolání, poznámek a portrétů.
- Rychlá tlačítka v detailu osoby: přidat otce, matku, sourozence, partnera (i druhé manželství), dítě a kmotra s předvyplněnými vazbami.
- Kontroly: nikdo nemůže být svým předkem, varování u podezřelých dat a možných duplicit, našeptávání příjmení a míst.
- Stromy: vývod předků (3–8 generací), rozrod potomků a rodinný pohled s posunem a přiblížením.
- Export stromu do vektorového PDF (A4, A3, A2, na výšku i na šířku, s portréty nebo bez) a do SVG.
- Statistiky, hledání podle jmen a míst, import a export GEDCOM s náhledem a hlášením chyb.
- Zpětná vazba tlačítkem na každé stránce.

**Co je simulované**
- Demo účet je sdílený: kdokoli s tlačítkem „Vyzkoušet jako …“ vidí a mění stejná data. Po ukázce jde vše tlačítkem „Přegenerovat demo data“ (na této stránce a na úvodní stránce demo účtu) vrátit do výchozího stavu.
- Přihlášení jedním klikem je zkratka jen pro demo; vlastní účty se zakládají registrací, která je teď jen pro pozvané.
- Ukázková rodina Vávrových je celá vymyšlená, žádná osoba ani místo v ní neodpovídá skutečnému rodokmenu.

**Co zatím chybí**
- Historické záznamy a matriky, DNA a napovídání z cizích databází (záměrně mimo rozsah).
- Společná práce více lidí na jednom stromu, mobilní aplikace a platby.

**Ukázka za pět minut**
1. Klikněte na „Vyzkoušet jako rodopiskyně“. Otevře se seznam osob ukázkové rodiny seskupený podle příjmení.
2. Otevřete třeba Petra Vávru a ukažte detail osoby, rodiče, partnery a děti. V „Rychle přidat“ klikněte na „+ dítě“ a založte nové dítě – příjmení se předvyplní.
3. V menu „Stromy“ zvolte vývod předků na 5 generací, posuňte a přibližte strom, pak přepněte na rozrod potomků nejstaršího předka.
4. Pod stromem stáhněte PDF ve formátu A3 a otevřete ho: je vektorové, jde libovolně přiblížit.
5. Ukažte „Statistiky“ (délka života, nejčastější jména) a v „GEDCOM“ export celé rodiny do souboru pro jiné programy.

## Struktura

- `lib/family.ts` – typy, dotazy nad rodinou v paměti, detekce cyklu, varování (podezřelá data, možné duplicity)
- `lib/tree-layout.ts` – vlastní layout stromů (ortogonální čáry, páry vedle sebe, každý podstrom ve vlastním pruhu → bez překryvů)
- `lib/tree-svg.ts` – layout → SVG (stejné SVG pro zobrazení, stažení i PDF); `lib/pdf.ts` – SVG → vektorové PDF A4/A3/A2
- `lib/gedcom.ts` – GEDCOM 5.5.1 export, parser s reportem, převod na řádky DB; `lib/stats.ts` – statistiky; `lib/dates.ts` – neúplná data (přesně / rok / cca)
- `lib/data.ts` – čtení z DB, vždy filtrováno podle přihlášeného uživatele (náhrada RLS); `app/actions.ts` – zápisy
- `app/strom`, `app/api/export` – strom a export; `app/gedcom`, `app/api/gedcom` – GEDCOM; `app/statistiky`, `app/hledat`
- `migrations/NNN_*.sql` + `scripts/migrate.mjs` – migrace (na Vercelu jen při produkčním buildu)
- `components/feedback.tsx`, `app/api/feedback`, `lib/feedback*.ts` – zpětná vazba: tlačítko na každé stránce, otázka po prvním exportu stromu a po importu GEDCOM (s hlášením importu bez jmen), `?od=jmeno` → cookie; ukládá se do tabulky `feedback` a s `FEEDBACK_GITHUB_TOKEN` i jako issue do `FEEDBACK_GITHUB_REPO` (výchozí `oom-repa/zpetna-vazba`, štítek `rodokmeny`)
- `seed/ukazkova-rodina.ged` – vymyšlená ukázková rodina (27 osob, 6 generací, druhé manželství, kmotři, adopce)

## Spuštění

```bash
cp .env.example .env.local   # hodnoty z Neon konzole
npm install
npm run db:migrate
npm run dev
# po registraci v appce nahrát ukázkovou rodinu k účtu:
npm run db:seed -- vas@email.cz
npm test && npm run lint && npm run build
```

Kdo ještě nemá žádnou osobu, dostane po přihlášení na hlavní stránce ukázkovou rodinu automaticky (`lib/demo-data.ts`). Data ukázkové rodiny se posouvají o celé roky k dnešku (`lib/demo-family.ts`), takže ukázka nestárne.

Přegenerování dema: přihlášený demo účet má na úvodní stránce a na „O tomto demu“ tlačítko „Přegenerovat demo data“. Po potvrzení smaže u všech demo účtů všechny osoby, vztahy a portréty a nahraje znovu výchozí ukázkovou rodinu (`resetDemoData` v `lib/demo-data.ts`). Testy (`npm test`) běží bez databáze, takže v datech žádné zbytky nenechávají.

Ukázkovou rodinu jde nahrát i v appce: GEDCOM → Import → `seed/ukazkova-rodina.ged`.

Docker (záložní cesta): `docker build -t rodokmeny . && docker run -p 8080:3000 --env-file .env.local rodokmeny`.

## Nasazení (Vercel)

Projekt napojený na repo, framework **Next.js** (výslovně), region `fra1`, build command `npm run vercel-build`, Node 22, proměnné z `.env.example` jako *sensitive*. V Neonu přidat produkční adresu do *Auth → trusted domains*. Postup: `PLAYBOOK.md` v `oom-repa/factory`.

Registrace jen pro pozvané: e-maily nebo domény (`@firma.cz`) z env `ALLOWED_EMAILS` (čárkami, typ *plain*; prázdné = nikdo, přihlášení existujících účtů funguje dál). Kontrolu v `app/api/auth` jde obejít přímým voláním Neon Auth, proto ji skutečně vynucuje blokující webhook Neon Auth `user.before_create` na `https://<adresa appky>/api/neon-auth-webhook` (*Settings → Better Auth → Webhooks*).

Demo pro zájemce: na přihlašovací i úvodní stránce je tlačítko „Vyzkoušet jako …“ pro každou roli (appka má jednu: rodopiskyně). Přihlásí jedním klikem; ručně jde demo jméno `jana` (nebo dřívější `demo`) a heslo `demo`. Server ho přeloží na demo účet `demo@rodokmeny-demo.cz` (`lib/demo-account.ts`, seznam `DEMO_ACCOUNTS`); jeho skutečné heslo je jen v env `DEMO_PASSWORD` (ve Vercelu typ sensitive, musí být nastavené i pro Preview). Když demo účet ještě neexistuje, server ho při prvním kliknutí sám založí – registrace ani `ALLOWED_EMAILS` nejsou potřeba (demo e-maily webhook vždy pustí).
