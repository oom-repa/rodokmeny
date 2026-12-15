"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { DEMO_ACCOUNTS, DEMO_PASSWORD_INPUT } from "@/lib/demo-account";

/** Tlačítka „Vyzkoušet jako …“: jedním klikem přihlásí do demo účtu dané role (server přeloží heslo `demo`). */
export function DemoLogin() {
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function signIn(username: string) {
    setPending(username);
    setError("");
    try {
      const { error } = await authClient.signIn.email({ email: username, password: DEMO_PASSWORD_INPUT });
      if (error) throw error;
      window.location.replace("/");
    } catch {
      setError("Demo se teď nepodařilo otevřít, zkuste to prosím znovu.");
      setPending(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {DEMO_ACCOUNTS.map((account) => (
        <div key={account.username} className="card flex flex-col gap-2 p-4 text-left">
          <button
            type="button"
            disabled={pending !== null}
            onClick={() => signIn(account.username)}
            className="btn-primary w-full py-3 text-base">
            {pending === account.username ? "Přihlašuji…" : `Vyzkoušet jako ${account.role}`}
          </button>
          <p className="text-sm text-stone-600">{account.description}</p>
        </div>
      ))}
      {error && <p className="text-red-600">{error}</p>}
    </div>
  );
}
