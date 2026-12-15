"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { DemoLogin } from "@/components/demo-login";
import { DEMO_ACCOUNTS, demoAccountFor } from "@/lib/demo-account";

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [login, setLogin] = useState("");
  // U demo jména se pravidlo o délce hesla neukazuje ani nevyžaduje.
  const isDemo = mode === "sign-in" && demoAccountFor(login) !== null;

  async function signIn(email: string, password: string, name?: string) {
    setPending(true);
    setError("");
    try {
      // @neon/auth při chybě (např. špatné heslo) výjimku vyhazuje, jindy ji vrací v `error`.
      const { error } =
        mode === "sign-up" && name !== undefined
          ? await authClient.signUp.email({ email, password, name })
          : await authClient.signIn.email({ email, password });
      if (error) throw error;
      window.location.replace("/");
    } catch (e) {
      const message = (e as { message?: string } | null)?.message ?? "";
      setError(message === "Invalid email or password" ? "Špatný e-mail nebo heslo" : message || "Nepovedlo se");
      setPending(false);
    }
  }

  function submit(form: FormData) {
    const name = mode === "sign-up" ? String(form.get("name")) : undefined;
    signIn(String(form.get("email")), String(form.get("password")), name);
  }

  return (
    <div className="mx-auto mt-10 flex max-w-sm flex-col gap-8 px-4 sm:mt-16">
      {mode === "sign-in" && (
        <section className="flex flex-col gap-3">
          <h1 className="text-2xl font-bold">Vyzkoušet demo</h1>
          <p className="text-sm text-stone-600">
            Jedním klikem bez hesla do ukázkového rodokmenu s vymyšlenou rodinou.{" "}
            <Link href="/o-demu" className="link">
              O tomto demu
            </Link>
          </p>
          <DemoLogin />
        </section>
      )}

      <form
        // onSubmit místo action: po chybě (špatné heslo) zůstane vyplněný e-mail
        onSubmit={(e) => {
          e.preventDefault();
          submit(new FormData(e.currentTarget));
        }}
        className="flex flex-col gap-3">
        {mode === "sign-up" ? (
          <h1 className="text-2xl font-bold">Registrace</h1>
        ) : (
          <h2 className="text-2xl font-bold">Přihlášení vlastním účtem</h2>
        )}
        {mode === "sign-up" && <input name="name" placeholder="Jméno" required className="input" />}
        <input
          name="email"
          type={mode === "sign-up" ? "email" : "text"}
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          placeholder={mode === "sign-up" ? "E-mail" : "E-mail nebo demo jméno"}
          aria-label={mode === "sign-up" ? "E-mail" : "E-mail nebo demo jméno"}
          value={login}
          onChange={(e) => setLogin(e.target.value)}
          required
          className="input"
        />
        <input
          name="password"
          type="password"
          autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
          placeholder={mode === "sign-up" ? "Heslo (aspoň 8 znaků)" : "Heslo"}
          aria-label="Heslo"
          minLength={mode === "sign-up" ? 8 : undefined}
          required
          className="input"
        />
        {mode === "sign-in" && (
          <p className="text-sm text-stone-500">
            {isDemo
              ? "Demo účet: heslo je demo."
              : `Demo jde i ručně: jméno ${DEMO_ACCOUNTS.map((a) => a.username).join(" / ")}, heslo demo.`}
          </p>
        )}
        {error && <p className="text-red-600">{error}</p>}
        <button disabled={pending} className={mode === "sign-in" ? "btn" : "btn-primary"}>
          {pending ? "Přihlašuji…" : mode === "sign-up" ? "Zaregistrovat" : "Přihlásit"}
        </button>
        {mode === "sign-up" ? (
          <Link href="/auth/sign-in" className="text-sm text-stone-500">
            Už mám účet
          </Link>
        ) : (
          <Link href="/auth/sign-up" className="text-sm text-stone-500">
            Nemám účet – registrace (jen pro pozvané)
          </Link>
        )}
      </form>
    </div>
  );
}
