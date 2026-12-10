import type { NextRequest } from "next/server";
import { currentUser } from "@/lib/auth";
import { DEMO_EMAIL } from "@/lib/demo-account";
import { saveFeedback } from "@/lib/feedback";
import { parseFeedbackInput } from "@/lib/feedback-format";

/** Zpětná vazba z panelu v appce (i od nepřihlášených). Kontext účtu a verze doplňuje server. */
export async function POST(request: NextRequest) {
  const input = parseFeedbackInput(await request.json().catch(() => null));
  if (!input) return Response.json({ error: "Neplatná zpětná vazba" }, { status: 400 });

  const user = await currentUser().catch(() => null);
  const ref = request.cookies.get("od")?.value;
  try {
    await saveFeedback(
      {
        ...input,
        ref: ref ? decodeURIComponent(ref).slice(0, 100) : undefined,
        version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "dev",
        account: user?.email,
        role: user ? (user.email === DEMO_EMAIL ? "demo účet" : "vlastník rodokmenu") : undefined,
      },
      user?.id,
    );
  } catch {
    return Response.json({ error: "Zpětnou vazbu se nepodařilo uložit" }, { status: 500 });
  }
  return Response.json({ ok: true });
}
