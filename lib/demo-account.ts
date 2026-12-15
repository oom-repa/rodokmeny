/**
 * Demo účty pro zájemce: jeden účet na každou roli, přihlášení osobním demo jménem a heslem `demo`
 * (tlačítko „Vyzkoušet jako …“ na přihlašovací stránce to udělá jedním klikem).
 * Neon Auth chce e-mail a heslo aspoň 8 znaků, proto server (app/api/auth) před přihlášením
 * přeloží demo jméno + `demo` na e-mail demo účtu a skutečné heslo z env `DEMO_PASSWORD`.
 * Když demo účet ještě neexistuje, server ho při prvním přihlášení sám založí (bez registrace).
 */
export const DEMO_PASSWORD_INPUT = "demo";

export type DemoAccount = {
  /** Osobní demo jméno, které se píše do pole „E-mail nebo demo jméno“. */
  username: string;
  email: string;
  /** Jméno účtu v Neon Auth. */
  name: string;
  role: string;
  /** Jedna věta: co role v demu uvidí. */
  description: string;
};

/** Aplikace má jen jeden typ uživatele: rodopisec, který si vede vlastní rodokmen. */
export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    username: "jana",
    email: "demo@rodokmeny-demo.cz",
    name: "Jana Dvořáková (demo)",
    role: "rodopiskyně",
    description:
      "Vlastní rodokmen vymyšlené rodiny Vávrových (27 osob v 6 generacích): stromy, statistiky, úpravy osob, export do PDF a SVG i GEDCOM.",
  },
];

/** Dřívější společné demo jméno, funguje dál. */
const LEGACY_ALIASES: Record<string, string> = { demo: "jana" };

/** Hlavní demo účet (kvůli zpětné kompatibilitě). */
export const DEMO_EMAIL = DEMO_ACCOUNTS[0].email;

/** Demo účet podle demo jména (bez ohledu na velikost písmen a mezery), jinak null. */
export function demoAccountFor(login: string): DemoAccount | null {
  const name = login.trim().toLowerCase();
  const username = LEGACY_ALIASES[name] ?? name;
  return DEMO_ACCOUNTS.find((a) => a.username === username) ?? null;
}

export function isDemoEmail(email: string | null | undefined): boolean {
  const e = String(email ?? "").trim().toLowerCase();
  return DEMO_ACCOUNTS.some((a) => a.email === e);
}

/** Demo jméno + `demo` → e-mail demo účtu a `demoPassword`; jinak (i bez `demoPassword`) beze změny. */
export function resolveDemoLogin(
  email: string,
  password: string,
  demoPassword: string | undefined,
): { email: string; password: string; account?: DemoAccount } {
  const account = demoAccountFor(email);
  if (demoPassword && account && password === DEMO_PASSWORD_INPUT) {
    return { email: account.email, password: demoPassword, account };
  }
  return { email, password };
}
