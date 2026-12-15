import type { Metadata } from "next";
import Link from "next/link";
import { FeedbackWidget } from "@/components/feedback";
import { SignOutButton } from "@/components/sign-out-button";
import { currentUser } from "@/lib/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rodokmeny",
  description: "Osobní rodokmen: osoby, vztahy, krásné stromy, statistiky a export do vektorového PDF.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();

  return (
    <html lang="cs">
      <body className="min-h-screen bg-[#f3ede0] text-stone-900 antialiased">
        <header className="border-b border-stone-300 bg-[#2f2a24] text-stone-100">
          <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3">
            <Link href="/" className="font-serif text-2xl font-semibold tracking-wide">
              Rodokmeny
            </Link>
            {user ? (
              <>
                <Link href="/strom" className="text-sm hover:text-amber-200">
                  Stromy
                </Link>
                <Link href="/statistiky" className="text-sm hover:text-amber-200">
                  Statistiky
                </Link>
                <Link href="/gedcom" className="text-sm hover:text-amber-200">
                  GEDCOM
                </Link>
                <Link href="/o-demu" className="text-sm hover:text-amber-200">
                  O demu
                </Link>
                <form action="/hledat" className="ml-auto">
                  <input
                    name="q"
                    placeholder="Hledat jméno nebo místo…"
                    className="w-56 rounded-lg bg-stone-700 px-3 py-1.5 text-sm text-white placeholder:text-stone-400"
                  />
                </form>
                <span className="flex items-center gap-3 text-sm text-stone-400">
                  <span className="hidden md:inline">{user.email}</span>
                  <SignOutButton />
                </span>
              </>
            ) : (
              <>
                <Link href="/o-demu" className="ml-auto text-sm hover:text-amber-200">
                  O tomto demu
                </Link>
                <Link href="/auth/sign-in" className="text-sm hover:text-amber-200">
                  Přihlásit
                </Link>
              </>
            )}
          </nav>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
        <FeedbackWidget />
      </body>
    </html>
  );
}
