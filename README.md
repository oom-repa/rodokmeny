# Rodokmeny

Osobní evidence rodokmenu: osoby a vztahy (rodiče, partnerství i druhá manželství, kmotři), interaktivní stromy (vývod předků, rozrod potomků, rodina), statistiky, GEDCOM import/export a export stromu do vektorového PDF a SVG. Zadání: [Trello – Program na rodokmeny](https://trello.com/c/Jzsscr9o).

**Stack:** Next.js 16 (App Router) + TypeScript + Tailwind, Neon Postgres + Drizzle (jen query builder), Neon Auth (Managed Better Auth, e-mail + heslo), Neon Object Storage (portréty, privátní bucket, presigned URL). PDF: `pdfkit` + `svg-to-pdfkit` s vloženým písmem Crimson Text (OFL). Hosting Vercel (`fra1`).

## Struktura

- `lib/family.ts` – typy, dotazy nad rodinou v paměti, detekce cyklu, varování (podezřelá data, možné duplicity)
- `lib/tree-layout.ts` – vlastní layout stromů (ortogonální čáry, páry vedle sebe, každý podstrom ve vlastním pruhu → bez překryvů)
- `lib/tree-svg.ts` – layout → SVG (stejné SVG pro zobrazení, stažení i PDF); `lib/pdf.ts` – SVG → vektorové PDF A4/A3/A2
- `lib/gedcom.ts` – GEDCOM 5.5.1 export, parser s reportem, převod na řádky DB; `lib/stats.ts` – statistiky; `lib/dates.ts` – neúplná data (přesně / rok / cca)
- `lib/data.ts` – čtení z DB, vždy filtrováno podle přihlášeného uživatele (náhrada RLS); `app/actions.ts` – zápisy
- `app/strom`, `app/api/export` – strom a export; `app/gedcom`, `app/api/gedcom` – GEDCOM; `app/statistiky`, `app/hledat`
- `migrations/NNN_*.sql` + `scripts/migrate.mjs` – migrace (na Vercelu jen při produkčním buildu)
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

Kdo ještě nemá žádnou osobu, dostane po přihlášení na hlavní stránce ukázkovou rodinu automaticky (`lib/demo-data.ts`).

Ukázkovou rodinu jde nahrát i v appce: GEDCOM → Import → `seed/ukazkova-rodina.ged`.

Docker (záložní cesta): `docker build -t rodokmeny . && docker run -p 8080:3000 --env-file .env.local rodokmeny`.

## Nasazení (Vercel)

Projekt napojený na repo, framework **Next.js** (výslovně), region `fra1`, build command `npm run vercel-build`, Node 22, proměnné z `.env.example` jako *sensitive*. V Neonu přidat produkční adresu do *Auth → trusted domains*. Postup: `PLAYBOOK.md` v `oom-repa/factory`.

Registrace jen pro pozvané: e-maily nebo domény (`@firma.cz`) z env `ALLOWED_EMAILS` (čárkami, typ *plain*; prázdné = nikdo, přihlášení existujících účtů funguje dál). Kontrolu v `app/api/auth` jde obejít přímým voláním Neon Auth, proto ji skutečně vynucuje blokující webhook Neon Auth `user.before_create` na `https://<adresa appky>/api/neon-auth-webhook` (*Settings → Better Auth → Webhooks*).

Demo pro zájemce: přihlášení jménem `demo` a heslem `demo` server přeloží na demo účet `demo@rodokmeny-demo.cz` (`lib/demo-account.ts`); jeho heslo je jen v env `DEMO_PASSWORD` (ve Vercelu typ sensitive).
