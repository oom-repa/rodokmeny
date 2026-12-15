import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";

// Bez přihlášení: úvodní stránka, popis dema, health, zpětná vazba a webhook Neon Auth, ověřený podpisem (přihlašovací stránky a /api/auth jsou veřejné samy).
export default function proxy(request: NextRequest) {
  return auth().middleware({
    loginUrl: "/auth/sign-in",
    publicRoutes: ["/", "/o-demu", "/api/health", "/api/neon-auth-webhook", "/api/feedback"],
  })(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|txt|ttf)$).*)"],
};
