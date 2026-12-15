import { isEmailAllowed } from "@/lib/allowed-emails";
import { auth } from "@/lib/auth";
import { resolveDemoLogin, type DemoAccount } from "@/lib/demo-account";

type Context = { params: Promise<{ path: string[] }> };

export function GET(request: Request, context: Context) {
  return auth().handler().GET(request, context);
}

export async function POST(request: Request, context: Context) {
  const { path } = await context.params;
  const route = path.join("/");
  // Registrace jen pro e-maily z env ALLOWED_EMAILS; přihlášení existujících účtů beze změny.
  if (route.endsWith("sign-up/email")) {
    const body = await request.clone().json().catch(() => ({}));
    if (!isEmailAllowed(String(body.email ?? ""), process.env.ALLOWED_EMAILS)) {
      return Response.json({ message: "Registrace je jen pro pozvané" }, { status: 403 });
    }
  }
  if (route.endsWith("sign-in/email")) return signIn(request, context);
  return auth().handler().POST(request, context);
}

/**
 * Přihlášení demo jménem a heslem `demo` přepíše na demo účet (heslo z env DEMO_PASSWORD).
 * Když demo účet ještě neexistuje, založí ho (bez registrace a bez ALLOWED_EMAILS) a přihlásí.
 */
async function signIn(request: Request, context: Context) {
  const body = await request.clone().json().catch(() => null);
  if (!body) return auth().handler().POST(request, context);
  const email = String(body.email ?? "");
  const resolved = resolveDemoLogin(email, String(body.password ?? ""), process.env.DEMO_PASSWORD);
  if (!resolved.account) return auth().handler().POST(request, context);

  const credentials = { email: resolved.email, password: resolved.password };
  const signInRequest = () => withBody(request, request.url, { ...body, ...credentials });
  const first = await auth().handler().POST(signInRequest(), context);
  if (first.ok) return first;

  const created = await createDemoAccount(request, resolved.account, credentials.password);
  if (!created) return first;
  return auth().handler().POST(signInRequest(), context);
}

async function createDemoAccount(request: Request, account: DemoAccount, password: string) {
  const url = request.url.replace(/sign-in\/email(\?.*)?$/, "sign-up/email");
  const response = await auth()
    .handler()
    .POST(withBody(request, url, { email: account.email, password, name: account.name }), {
      params: Promise.resolve({ path: ["sign-up", "email"] }),
    });
  if (!response.ok) console.error("demo účet se nepodařilo založit:", response.status, await response.text().catch(() => ""));
  return response.ok;
}

function withBody(request: Request, url: string, body: object) {
  const headers = new Headers(request.headers);
  headers.delete("content-length");
  return new Request(url, { method: "POST", headers, body: JSON.stringify(body) });
}
