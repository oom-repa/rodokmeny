import assert from "node:assert/strict";
import { test } from "node:test";
import { DEMO_ACCOUNTS, DEMO_EMAIL, demoAccountFor, isDemoEmail, resolveDemoLogin } from "../lib/demo-account.ts";

const strip = (r: { email: string; password: string }) => ({ email: r.email, password: r.password });

test("demo jméno / demo se přeloží na demo účet s heslem z env", () => {
  for (const account of DEMO_ACCOUNTS) {
    assert.deepEqual(strip(resolveDemoLogin(account.username, "demo", "smyslene-heslo")), {
      email: account.email,
      password: "smyslene-heslo",
    });
  }
  assert.deepEqual(strip(resolveDemoLogin(" Jana ", "demo", "smyslene-heslo")), { email: DEMO_EMAIL, password: "smyslene-heslo" });
});

test("dřívější jméno demo funguje dál", () => {
  assert.deepEqual(strip(resolveDemoLogin(" Demo ", "demo", "smyslene-heslo")), { email: DEMO_EMAIL, password: "smyslene-heslo" });
  assert.equal(demoAccountFor("demo")?.email, DEMO_EMAIL);
});

test("bez hesla v env nebo s jinými údaji beze změny", () => {
  assert.deepEqual(resolveDemoLogin("demo", "demo", undefined), { email: "demo", password: "demo" });
  assert.deepEqual(resolveDemoLogin("jana", "demo", ""), { email: "jana", password: "demo" });
  assert.deepEqual(resolveDemoLogin("demo", "jine", "x"), { email: "demo", password: "jine" });
  assert.deepEqual(resolveDemoLogin("jan@firma.cz", "tajneheslo", "x"), { email: "jan@firma.cz", password: "tajneheslo" });
});

test("každá role má vlastní demo účet a popis", () => {
  const usernames = new Set(DEMO_ACCOUNTS.map((a) => a.username));
  const emails = new Set(DEMO_ACCOUNTS.map((a) => a.email));
  assert.equal(usernames.size, DEMO_ACCOUNTS.length);
  assert.equal(emails.size, DEMO_ACCOUNTS.length);
  for (const a of DEMO_ACCOUNTS) {
    assert.ok(a.description.length > 20);
    assert.ok(isDemoEmail(a.email.toUpperCase()));
  }
  assert.ok(!isDemoEmail("jan@firma.cz"));
});
