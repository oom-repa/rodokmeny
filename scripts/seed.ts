// Nahraje vymyšlenou ukázkovou rodinu (seed/ukazkova-rodina.ged, 27 osob v 6 generacích, data posunutá
// k dnešku) k existujícímu účtu. Spouštět ručně: DATABASE_URL=… npm run db:seed -- demo@example.cz
// Demo účty to nepotřebují: data dostanou samy a v appce je tlačítko „Přegenerovat demo data“.
import { readFile } from "node:fs/promises";
import pg from "pg";
import { demoFamily } from "../lib/demo-family.ts";

const email = process.argv[2];
if (!email) throw new Error("Použití: npm run db:seed -- <e-mail účtu>");

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const { rows } = await client.query(`SELECT id FROM neon_auth."user" WHERE email = $1`, [email]);
if (!rows[0]) throw new Error(`Účet ${email} neexistuje – nejdřív se v appce zaregistrujte.`);
const userId = String(rows[0].id);

const text = await readFile(new URL("../seed/ukazkova-rodina.ged", import.meta.url), "utf8");
const family = demoFamily(text, new Date(), () => crypto.randomUUID());

const insert = async (table: string, items: object[]) => {
  for (const item of items) {
    const row: Record<string, unknown> = { ...item, user_id: userId };
    const cols = Object.keys(row).map((k) => k.replace(/[A-Z0-9]/g, (c) => `_${c.toLowerCase()}`));
    const sql = `INSERT INTO ${table} (${cols.join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")})`;
    await client.query(sql, Object.values(row));
  }
};
await client.query("BEGIN");
await insert("persons", family.persons);
await insert("partnerships", family.partnerships);
await insert("parent_child", family.links);
await insert("godparents", family.godparents);
await client.query("COMMIT");
await client.end();
console.log(`seed: ${family.persons.length} osob pro ${email}`);
