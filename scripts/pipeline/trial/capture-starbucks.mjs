// Saves Starbucks evidence for the config-driven import. Usage:
//   node scripts/pipeline/trial/capture-starbucks.mjs            capture (resumes a run that stopped)
//   node scripts/pipeline/trial/capture-starbucks.mjs --fresh    start over (keeps nothing from an earlier run)
//
//   evidence/menu.json   starbucks.com's own US ordering data, in the same shape as data/restaurants/starbucks/raw/menu.json:
//                        `menu` = the national ordering menu (every category, any depth, every product/form),
//                        `responses` = one product page per product/form (sizes, per-size nutrition, default recipe,
//                        customization tree, option limits, image). Starbucks publishes no US nutrition PDF, so this is
//                        the whole source.
// Plain HTTP works from a home network (not from the cloud). Requests are spaced out and the run stops at the first
// access block; run it again to resume. Publishes nothing.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const config = JSON.parse(readFileSync(resolve("data/restaurants/staging/starbucks/import.config.json"), "utf8"));
const dir = resolve("data/restaurants/staging/starbucks/evidence");
const OUT = resolve(dir, "menu.json");
const MENU_URL = config.evidence.menuUrl;
const PRODUCT_URL = config.evidence.productUrl; // {productNumber}, {form}
const DELAY_MS = config.evidence.delayMs ?? 4000;
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const now = () => new Date().toISOString();
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
mkdirSync(dir, { recursive: true });

async function getJson(url, tries = 3) {
  for (let i = 1; ; i++) {
    let status = null;
    try {
      const r = await fetch(url, { headers: { "user-agent": UA, accept: "application/json", "accept-language": "en-US,en;q=0.9" }, signal: AbortSignal.timeout(45000) });
      status = r.status;
      const body = await r.text();
      if ([401, 403, 429].includes(r.status) || /access denied|captcha/i.test(body.slice(0, 2000))) { const e = new Error(`blocked (HTTP ${r.status})`); e.blocked = true; throw e; }
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return JSON.parse(body);
    } catch (e) {
      if (e.blocked || i >= tries) { e.status = status; throw e; }
      await sleep(3000 * i);
    }
  }
}

// Every product/form in the menu tree, any depth.
function pairs(menu) {
  const found = new Map();
  const walk = (nodes) => { for (const n of nodes ?? []) {
    for (const p of n.products ?? []) { const key = `${p.productNumber}/${String(p.formCode).toLowerCase()}`; if (!found.has(key)) found.set(key, { productNumber: p.productNumber, form: String(p.formCode).toLowerCase() }); }
    walk(n.children);
  } };
  walk(menu.menus);
  return [...found.values()];
}

const fresh = process.argv.includes("--fresh");
const menu = await getJson(MENU_URL);
const menuSha256 = createHash("sha256").update(JSON.stringify(menu)).digest("hex");
let catalog = !fresh && existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : null;
if (catalog && catalog.menuSha256 !== menuSha256) console.log("The menu changed since the saved run; product pages already saved are kept, new ones are added.");
const menuRetrievedAt = now();
catalog = {
  schemaVersion: 2, region: "US", menuSha256, responses: catalog?.responses ?? [], failures: [],
  menu,
  provenance: { menuEndpoint: MENU_URL, productEndpointTemplate: PRODUCT_URL, menuRetrievedAt, linkedFrom: "https://www.starbucks.com/menu",
    note: "Official Starbucks US ordering data (the same JSON starbucks.com/menu reads). Raw quantity 0 values are API semantics, not ingredient amounts." },
};
const targets = pairs(menu);
const wanted = new Set(targets.map(p => `${p.productNumber}/${p.form}`));
catalog.responses = catalog.responses.filter(r => wanted.has(`${r.productNumber}/${r.form}`)); // drop items no longer on the menu
catalog.totalProductFormPairs = targets.length;
const saved = new Set(catalog.responses.map(r => `${r.productNumber}/${r.form}`));
const run = { startedAt: now(), attempted: 0, successful: 0, failed: 0, previouslyCollected: saved.size, blocked: false };
catalog.lastRun = run;
const save = () => { catalog.updatedAt = now(); catalog.successful = catalog.responses.length; writeFileSync(OUT, JSON.stringify(catalog) + "\n"); };
save();
console.log(`menu: ${targets.length} product/forms, ${saved.size} already saved`);

for (const p of targets) {
  const key = `${p.productNumber}/${p.form}`;
  if (saved.has(key)) continue;
  await sleep(DELAY_MS);
  run.attempted++;
  const url = PRODUCT_URL.replace("{productNumber}", p.productNumber).replace("{form}", p.form);
  try {
    const value = await getJson(url);
    if (!(value.products ?? []).some(x => x.productNumber === p.productNumber && String(x.formCode ?? "").toLowerCase() === p.form)) throw new Error("response has no matching product/form");
    catalog.responses.push({ ...p, retrievedAt: now(), response: value });
    saved.add(key); run.successful++;
  } catch (e) {
    run.failed++;
    catalog.failures.push({ ...p, httpStatus: e.status ?? null, error: String(e.message).slice(0, 160), at: now() });
    if (e.blocked) { run.blocked = true; }
  }
  if (run.attempted % 10 === 0 || run.blocked) { save(); console.log(`${saved.size}/${targets.length} saved, ${run.failed} failed`); }
  if (run.blocked) break;
}
run.finishedAt = now();
save();
console.log(JSON.stringify({ lastRun: run, saved: saved.size, total: targets.length, failures: catalog.failures.length }));
if (run.blocked) { console.log("Stopped at an access block. Wait a while and run again to resume."); process.exitCode = 2; }
