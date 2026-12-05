// E2E ověření Rodokmenů (Playwright). Spouštět: BASE=… E1=… E2=… E2E_PASSWORD=… node e2e/e2e.mjs
// (očekává ukázkový GEDCOM v /vercel/rodokmeny/seed – cesta ve Vercel Sandboxu). Hesla nikdy do repa.
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
const BASE = process.env.BASE ?? "http://localhost:3000";
const PW = process.env.E2E_PASSWORD;
const E1 = process.env.E1, E2 = process.env.E2; // e-maily dvou testovacích účtů
const ok = (c, m) => { if (!c) throw new Error("FAIL: " + m); console.log("OK", m); };
const browser = await chromium.launch();

async function account(email) {
  const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1400, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(BASE + "/auth/sign-up");
  await page.fill("input[name=name]", "Demo");
  await page.fill("input[name=email]", email);
  await page.fill("input[name=password]", PW);
  await page.click("button:has-text('Zaregistrovat')");
  // účet z předchozího běhu → přihlásit
  const exists = await page.waitForSelector("p.text-red-600", { timeout: 5000 }).then(() => true, () => false);
  if (exists) {
    await page.goto(BASE + "/auth/sign-in");
    await page.fill("input[name=email]", email);
    await page.fill("input[name=password]", PW);
    await page.click("button:has-text('Přihlásit')");
  }
  await page.waitForURL(BASE + "/");
  return { ctx, page };
}
async function addPerson(page, rel, given, fields = {}) {
  await page.click(`a:has-text('+ ${rel}')`);
  await page.fill("input[name=givenName]", given);
  for (const [k, v] of Object.entries(fields)) {
    const el = page.locator(`[name=${k}]`);
    if ((await el.evaluate((e) => e.tagName)) === "SELECT") await el.selectOption({ label: v });
    else if ((await el.getAttribute("type")) === "radio") await page.check(`[name=${k}][value=${v}]`);
    else await el.fill(v);
  }
  await page.click("button:has-text('Založit')");
  await page.waitForURL(/\/osoby\/[0-9a-f-]{36}$/);
}

// 1) registrace, odhlášení, špatné heslo, přihlášení
const { page } = await account(E1);
await page.click("button:has-text('Odhlásit')");
await page.waitForURL(BASE + "/");
await page.goto(BASE + "/auth/sign-in");
await page.fill("input[name=email]", E1);
await page.fill("input[name=password]", "spatne-heslo-123");
await page.click("button:has-text('Přihlásit')");
await page.waitForSelector("text=Špatný e-mail nebo heslo");
ok(true, "špatné heslo hlásí chybu");
await page.fill("input[name=password]", PW);
await page.click("button:has-text('Přihlásit')");
await page.waitForSelector("h1:has-text('Osoby')");
ok(true, "přihlášení");

// 2) osoba + rychlá tlačítka
await page.click("a:has-text('+ Nová osoba')");
await page.fill("input[name=givenName]", "Pavel");
await page.fill("input[name=surname]", "Zkušební");
await page.check("[name=sex][value=M]");
await page.fill("input[name=birth]", "3. 4. 1960");
await page.fill("input[name=birthPlace]", "Kolín");
await page.click("button:has-text('Založit')");
await page.waitForURL(/\/osoby\/[0-9a-f-]{36}$/);
const pavelUrl = page.url();
await addPerson(page, "otce", "Jiří", { birth: "1932" });
await addPerson(page, "matku", "Alena", { surname: "Zkušební", birthSurname: "Malá", birth: "cca 1935" });
await addPerson(page, "partnera", "Lenka", { surname: "Zkušební", wedding: "1. 6. 1985", weddingPlace: "Kolín", divorce: "1995" });
await addPerson(page, "partnera", "Monika", { surname: "Zkušební", wedding: "2000", weddingPlace: "Praha" });
await page.click("a:has-text('+ dítě')");
ok(await page.inputValue("input[name=surname]") === "Zkušební", "dítě má předvyplněné příjmení po otci");
await page.fill("input[name=givenName]", "Filip");
await page.selectOption("[name=partnershipId]", { label: "Monika Zkušební (manželství)" });
await page.fill("input[name=birth]", "2003");
await page.click("button:has-text('Založit')");
await page.waitForURL(pavelUrl);
const detail = await page.textContent("main");
for (const n of ["Jiří Zkušební", "Alena Zkušební", "Lenka Zkušební", "Monika Zkušební", "Filip Zkušební", "rozvod 1995"]) ok(detail.includes(n), "detail obsahuje " + n);
ok(/manželství, svatba 2000, Praha/.test(detail), "druhé manželství");

// portrét (JPEG vyrobený canvasem)
const jpeg = await page.evaluate(() => { const c = document.createElement("canvas"); c.width = c.height = 300; const g = c.getContext("2d"); g.fillStyle = "#a0522d"; g.fillRect(0, 0, 300, 300); g.fillStyle = "#f5deb3"; g.beginPath(); g.arc(150, 130, 70, 0, 7); g.fill(); return c.toDataURL("image/jpeg").split(",")[1]; });
await page.setInputFiles("[data-testid=portrait-input]", { name: "p.jpg", mimeType: "image/jpeg", buffer: Buffer.from(jpeg, "base64") });
await page.waitForSelector("img[src*='portrety']", { timeout: 20000 });
ok(true, "portrét nahrán");

// 3) import ukázkové rodiny
await page.goto(BASE + "/gedcom");
await page.setInputFiles("[data-testid=gedcom-input]", "/vercel/rodokmeny/seed/ukazkova-rodina.ged");
await page.waitForSelector("text=Náhled:");
await page.click("button:has-text('Importovat')");
await page.waitForSelector("[data-testid=import-result]");
ok((await page.textContent("[data-testid=import-result]")).includes("27 nových osob"), "import GEDCOM 27 osob");

// 4) hledání bez diakritiky, vývod předků 5 generací
await page.goto(BASE + "/hledat?q=ema vavrova");
await page.click("a:has-text('Ema Vávrová')");
const emaId = page.url().split("/").pop();
await page.goto(`${BASE}/strom?osoba=${emaId}&typ=predci&gen=5`);
const cards = await page.locator("[data-testid=tree] g.card").count();
ok(cards === 11, `vývod předků 5 generací: ${cards} karet`);
const before = await page.locator("[data-testid=tree] > div").getAttribute("style");
const box = await page.locator("[data-testid=tree]").boundingBox();
await page.mouse.move(box.x + 50, box.y + 50); await page.mouse.down(); await page.mouse.move(box.x + 250, box.y + 120, { steps: 5 }); await page.mouse.up();
await page.mouse.move(box.x + 400, box.y + 300); await page.mouse.wheel(0, -400);
const after = await page.locator("[data-testid=tree] > div").getAttribute("style");
ok(before !== after, "pan + zoom mění transformaci");
await page.click("button:has-text('Celý strom')");
const card = page.locator("[data-testid=tree] g.card").first();
await card.click();
await page.waitForSelector("[data-testid=card-menu]");
ok(true, "klik na kartu otevře volby");
await page.screenshot({ path: "/vercel/e2e/predci.png" });
for (const typ of ["potomci", "rodina"]) {
  await page.goto(`${BASE}/strom?typ=${typ}`);
  ok(await page.locator("[data-testid=tree] g.card").count() >= 3, "strom " + typ);
}

// 5) export PDF A3 + SVG, s portréty (strom Pavla)
const pavelId = pavelUrl.split("/").pop();
await page.goto(`${BASE}/strom?osoba=${pavelId}&typ=rodina`);
ok(await page.locator("[data-testid=tree] image").count() === 1, "portrét ve stromu");
const [dl] = await Promise.all([page.waitForEvent("download"), page.click("button:has-text('Stáhnout PDF')")]);
const pdf = readFileSync(await dl.path());
const pdfText = pdf.toString("latin1");
ok(pdfText.startsWith("%PDF") && /MediaBox \[0 0 1190.55 841.89\]/.test(pdfText), `PDF A3 na šířku (${pdf.length} B)`);
ok(/FontFile2/.test(pdfText) && /CrimsonText/.test(pdfText) && /Subtype \/Image/.test(pdfText), "PDF: vložené písmo + portrét");
writeFileSync("/vercel/e2e/rodina.pdf", pdf);
const [dl2] = await Promise.all([page.waitForEvent("download"), page.click("button:has-text('Stáhnout SVG')")]);
const svg = readFileSync(await dl2.path(), "utf8");
ok(svg.startsWith("<?xml") && svg.includes("<svg") && svg.includes("data:image/jpeg"), "SVG export");
const r = await page.request.get(`${BASE}/api/export?osoba=${emaId}&typ=predci&gen=5&format=A3&orientace=na-sirku&soubor=pdf&portrety=1`);
writeFileSync("/vercel/e2e/predci.pdf", await r.body());
ok(r.ok(), "PDF vývodu předků");

// 6) statistiky
await page.goto(BASE + "/statistiky");
const stats = await page.textContent("main");
ok(stats.includes("Délka života po generacích") && stats.includes("Vávra") && stats.includes("33"), "statistiky");

// 7) GEDCOM export → import do druhého účtu → export
const ged = await (await page.request.get(BASE + "/api/gedcom")).text();
writeFileSync("/vercel/e2e/export.ged", ged);
const indi = (ged.match(/ INDI$/gm) ?? []).length;
const fam = (ged.match(/ FAM$/gm) ?? []).length;
ok(indi === 33, `GEDCOM export ${indi} osob, ${fam} rodin`);
const b = await account(E2);
await b.page.goto(BASE + "/");
ok((await b.page.textContent("main")).includes("Zatím tu nikdo není"), "druhý účet nevidí cizí data");
await b.page.goto(BASE + "/gedcom");
await b.page.setInputFiles("[data-testid=gedcom-input]", "/vercel/e2e/export.ged");
await b.page.waitForSelector("text=Náhled:");
await b.page.click("button:has-text('Importovat')");
await b.page.waitForSelector("[data-testid=import-result]");
const ged2 = await (await b.page.request.get(BASE + "/api/gedcom")).text();
ok(ged2 === ged, "GEDCOM tam a zpět: export po importu je shodný");
await browser.close();
console.log("VŠE OK");
