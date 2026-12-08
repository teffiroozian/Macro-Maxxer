// Saves The Habit Burger Grill evidence for the trial import. Usage: node scripts/pipeline/trial/capture-habit.mjs
//   evidence/nutrition-table.json  habitburger.com/nutritional-information/ (Habit's own table, "current as of" date in its footer)
//   evidence/menu-page.json        habitburger.com/menu/: what Habit sells, with the calories its menu page prints
// Plain HTTP works for both pages (WordPress). Publishes nothing.
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const dir = resolve("data/restaurants/staging/habit/evidence");
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36";
const get = async (url) => { const r = await fetch(url, { headers: { "user-agent": UA } }); if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`); return r.text(); };
const text = (s) => s.replace(/<span class="sr-only">.*?<\/span>/gs, "").replace(/<[^>]+>/g, " ")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/&#0?38;/g, "&").replace(/&eacute;/g, "é").replace(/&#8217;|&rsquo;/g, "’").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
// A printed cell: a number, "<n", or "-" / blank (not printed).
const cell = (s) => { const t = text(s); const m = /^(<)?\s*([\d.,]+)$/.exec(t); return !m ? { raw: t } : m[1] ? { raw: t, lessThan: Number(m[2]) } : { raw: t, value: Number(m[2].replace(/,/g, "")) }; };
const COLUMNS = ["calories", "totalFat", "satFat", "transFat", "cholesterol", "sodium", "carbs", "fiber", "sugars", "protein"];
const ALLERGENS = ["milk", "egg", "soy", "wheat", "fish", "treeNuts", "peanut", "sesame"];
const retrievedAt = new Date().toISOString();
mkdirSync(dir, { recursive: true });

// ---- Nutrition table (the desktop table: one <tr> per row, section headings as <h2> rows).
const NUT_URL = "https://www.habitburger.com/nutritional-information/";
const html = await get(NUT_URL);
// Two desktop tables (food, then drinks and extras); the mobile cards repeat the same rows and are not read.
const body = [...html.matchAll(/<tbody[\s\S]*?<\/tbody>/g)].map((m) => m[0]).join("");
const rows = []; let section = null;
for (const tr of body.split(/<tr\b/).slice(1)) {
  const h2 = /<h2>(.*?)<\/h2>/s.exec(tr);
  if (h2) { section = text(h2[1]); continue; }
  const name = /<th scope="row"[^>]*>(.*?)<\/th>/s.exec(tr);
  if (!name) continue;
  const tds = [...tr.matchAll(/<td[^>]*>(.*?)<\/td>/gs)].map((m) => m[1]);
  const values = Object.fromEntries(COLUMNS.map((k, i) => [k, cell(tds[i] ?? "")]));
  const allergens = ALLERGENS.filter((_, i) => /\bX\b/.test(text(tds[COLUMNS.length + i] ?? "")));
  rows.push({ id: `r${String(rows.length + 1).padStart(3, "0")}`, section, name: text(name[1]), values, allergens });
}
const currentAsOf = /current as of ([A-Z][a-z]+ \d{4})/.exec(text(html))?.[1] ?? null;
if (rows.length < 90) throw new Error(`only ${rows.length} rows parsed`);
writeFileSync(resolve(dir, "nutrition-table.json"), JSON.stringify({ url: NUT_URL, linkedFrom: "https://www.habitburger.com/menu/", retrievedAt, currentAsOf,
  footer: "All of the information used herein has been provided by our suppliers and is current as of " + currentAsOf + ".", columns: COLUMNS, rows }, null, 1) + "\n");

// ---- Menu page: sections, items, printed calories, and the with/without choices some items show.
const MENU_URL = "https://www.habitburger.com/menu/";
const menu = await get(MENU_URL);
const sections = [];
for (const part of menu.split('<h2 class="bebas">').slice(1)) {
  const title = text(part.slice(0, part.indexOf("</h2>")));
  const items = [];
  for (const block of part.split('<div class="menu_item ').slice(1)) {
    const name = /<h3[^>]*item_name[^>]*>(.*?)<\/h3>/s.exec(block);
    if (!name) continue;
    const choices = [...block.matchAll(/<span class="dialog_name">(.*?)<\/span>\s*<span class="dialog_cal">(.*?)<\/span>/gs)].map((m) => ({ name: text(m[1]), calories: text(m[2]) }));
    items.push({ name: text(name[1]), calories: text(/<div class="item_cal">(.*?)<\/div>/s.exec(block)?.[1] ?? ""),
      detailUrl: /href="(\/menu\/[^"]+)"/.exec(block)?.[1] ?? null, ...(choices.length ? { choices } : {}) });
  }
  const note = /<p[^>]*>([^<]*Add Cheese[^<]*)<\/p>/.exec(part)?.[1];
  if (items.length) sections.push({ title, items, ...(note ? { note: text(note) } : {}) });
}
writeFileSync(resolve(dir, "menu-page.json"), JSON.stringify({ url: MENU_URL, retrievedAt, sections }, null, 1) + "\n");
console.log(`nutrition table: ${rows.length} rows (current as of ${currentAsOf}); menu page: ${sections.length} sections, ${sections.reduce((n, s) => n + s.items.length, 0)} items`);
