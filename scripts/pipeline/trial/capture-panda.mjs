// Panda Express evidence for the trial import. Usage: node scripts/pipeline/trial/capture-panda.mjs
// Source map (see data/restaurants/staging/panda-express/import.config.json):
//   nutrition   pandaexpress.com/nutritioninformation, Panda's own nutrition table, saved as the browser rendered it
//               (evidence/nutrition-table.html). One row per dish at Panda's standard portion ("Portion (oz)"): each
//               base (side) and entrée as served in a bowl or plate, appetizers, soup, sauces, the three Panda Cub
//               meals part by part, and fountain drinks by cup size.
//   order       the Plate page of Panda's ordering site for one store (evidence/order-plate.html): the two steps
//               ("Choose a Base, or Get Half and Half", "Choose Two Entrées"), the options and their printed calories.
// pandaexpress.com sits behind a DataDome human check: plain fetches and automated browsers get a captcha, which
// Claude must not solve. These two pages were saved from a real browser session on 2026-11-26 (UTC); this script only
// parses the saved copies into JSON. To refresh: open the two pages in a browser that passes the check, save the HTML
// over the evidence files, update retrievedAt in the config, and rerun.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";

const dir = resolve("data/restaurants/staging/panda-express");
const cfg = JSON.parse(readFileSync(resolve(dir, "import.config.json"), "utf8"));
const ev = (p) => resolve(dir, "evidence", p);
const sha = (buf) => createHash("sha256").update(buf).digest("hex");
const text = (s) => s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#039;|&rsquo;/g, "’").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

// ---- 1. Nutrition table. Columns by their title attribute; allergens as "Contains ..." / "Does not contain ...".
const COLS = { "Portion (oz)": "portion", Calories: "calories", "Total Fat (g)": "totalFat", "Saturated Fat (g)": "satFat", "Trans Fat (g)": "transFat",
  "Cholesterol (mg)": "cholesterol", "Sodium (mg)": "sodium", "Total Carb (g)": "carbs", "Dietary Fiber (g)": "fiber", "Sugars (g)": "sugars", "Protein (g)": "protein" };
const html = readFileSync(ev("nutrition-table.html"));
const rows = [];
let section = null;
for (const tr of html.toString("utf8").split(/<tr\b/).slice(1)) {
  const h2 = /<h2>(.*?)<\/h2>/s.exec(tr);
  if (h2) { section = text(h2[1]); continue; }
  if (!/row-nutrition/.test(tr.slice(0, 80))) continue;
  const name = text(/<td role="cell">\s*<div>(.*?)<div class="menu-tags"/s.exec(tr)[1]);
  const values = {}, allergens = {};
  for (const m of tr.matchAll(/<span class="value"[^>]*title="([^"]+)"[^>]*>([\s\S]*?)<\/span>\s*<\/td>/g)) {
    const col = m[1].replace(/&amp;/g, "&"), raw = text(m[2]);
    if (COLS[col]) values[COLS[col]] = COLS[col] === "portion" ? raw : { raw, value: /^\d+(\.\d+)?$/.test(raw) ? Number(raw) : null };
    else if (raw) allergens[col] = /^Contains/.test(raw);
  }
  rows.push({ id: `${section} / ${name}${rows.some(r => r.section === section && r.name === name) ? ` / ${values.portion}` : ""}`, section, name, values, allergens });
}
writeFileSync(ev("nutrition.json"), JSON.stringify({ url: cfg.sources.nutrition.url, retrievedAt: cfg.sources.nutrition.retrievedAt, method: cfg.sources.nutrition.method,
  file: "nutrition-table.html", sha256: sha(html), columns: Object.values(COLS), rows }, null, 1) + "\n");

// ---- 2. Plate page: the steps and each option's printed calories.
const page = readFileSync(ev("order-plate.html"));
const body = text(page.toString("utf8").replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " "));
const step = (from, to) => body.slice(body.indexOf(from) + from.length, body.indexOf(to, body.indexOf(from)));
const opts = (s) => [...s.matchAll(/((?:Premium )?(?:New )?)([A-Z][A-Za-z’' &-]+?) (?:\+ \$([\d.]+) \| )?(\d+) Cal/g)]
  .map(m => ({ name: m[2].trim(), calories: Number(m[4]), premium: /Premium/.test(m[1]), new: /New/.test(m[1]), upcharge: m[3] ? Number(m[3]) : null }));
const order = { url: cfg.sources.order.url, store: cfg.sources.order.store, retrievedAt: cfg.sources.order.retrievedAt, file: "order-plate.html", sha256: sha(page),
  steps: [
    { title: "Choose a Base, or Get Half and Half", options: opts(step("Choose a Base, or Get Half and Half", "Step 2")) },
    { title: "Choose Two Entrées", options: opts(step("Choose Two Entrées", "WARNING")) },
  ] };
writeFileSync(ev("order-plate.json"), JSON.stringify(order, null, 1) + "\n");
console.log(`nutrition rows ${rows.length} in ${new Set(rows.map(r => r.section)).size} sections; plate page: ${order.steps.map(s => `${s.options.length} ${s.title}`).join(", ")}`);
