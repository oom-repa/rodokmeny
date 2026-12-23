import type { NextRequest } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { isDemoEmail } from "@/lib/demo-account";
import { saveFeedback } from "@/lib/feedback";
import { parseFeedbackInput } from "@/lib/feedback-format";
import { takeFeedbackSlot } from "@/lib/feedback-limit";

/** Zpětná vazba z panelu v appce (i od nepřihlášených). Kontext účtu a verze doplňuje server. */
export async function POST(request: NextRequest) {
  const input = parseFeedbackInput(await request.json().catch(() => null));
  if (!input) return Response.json({ error: "Neplatná zpětná vazba" }, { status: 400 });

  const user = await currentUser().catch(() => null);
  const limited = await takeFeedbackSlot(db(), request.headers, user?.id);
  if (limited) return Response.json({ ok: false, error: limited }, { status: 429 });
  const ref = request.cookies.get("od")?.value;
  try {
    await saveFeedback(
      {
        ...input,
        ref: ref ? decodeURIComponent(ref).slice(0, 100) : undefined,
        version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "dev",
        account: user?.email,
        role: user ? (isDemoEmail(user.email) ? "demo účet" : "vlastník rodokmenu") : undefined,
      },
      user?.id,
    );
  } catch {
    return Response.json({ error: "Zpětnou vazbu se nepodařilo uložit" }, { status: 500 });
  }
  return Response.json({ ok: true });
}
