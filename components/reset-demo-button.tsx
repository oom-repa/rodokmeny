"use client";

import { useTransition } from "react";
import { resetDemo } from "@/app/actions";

/** Smaže všechna demo data a nahraje výchozí ukázkovou rodinu (po potvrzení). */
export function ResetDemoButton({ className = "btn-danger" }: { className?: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className={className}
      onClick={() => {
        if (!confirm("Smazat všechny změny v demu a nahrát znovu výchozí ukázkovou rodinu?")) return;
        startTransition(() => resetDemo());
      }}>
      {pending ? "Přegenerovávám…" : "Přegenerovat demo data"}
    </button>
  );
}
