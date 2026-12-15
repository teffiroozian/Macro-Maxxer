// Monthly nutrition check: reads every restaurant's live nutrition again and compares it with the app, size by size.
//
// Usage: npm run freshness:nutrition [-- --only <id>[,<id>...]] [-- --saved] [-- --compare]
//   --saved    skip the live capture and import from the saved evidence (shows what the import alone changes)
//   --resume   continue a run that was stopped: restaurants already done are kept, Starbucks picks up where it was
//   --compare  skip capture and import; compare what the last run left in the work folder
//   data/freshness/reports/nutrition-<date>.md   app number vs live number per item and size
//   data/freshness/nutrition-last.json           when the last full run finished and its counts (weekly.sh reads it)
//
// How: the repo's scripts and data are cloned (APFS copy, no extra disk) to ~/Library/Caches/macro-maxxer-nutrition.
// Each restaurant's own capture script and import reader run there, so a live reading has the same shape, ids and
// sizes as the app. Nothing in this checkout is written except the report and nutrition-last.json, and nothing is ever
// staged or published. In-N-Out and CAVA have no import reader; live/ reads their page and PDF directly.
// One restaurant at a time. A site that refuses, or a reader that stops, is reported as "could not check".
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { bytes, json, pdfLinks, request } from "./lib.mjs";
import approved from "./live/overrides.mjs";
import { canLookUp, nowPublished } from "./live/waiting.mjs";
import { refresh as paneraLive } from "./live/panera.mjs";

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, "../.."), OUT = join(ROOT, "data/freshness");
const WORK = join(homedir(), "Library/Caches/macro-maxxer-nutrition"), REF = "origin/feature/ios-app";
const ARGS = process.argv.slice(2), has = f => ARGS.includes(f);
const CAL = 10, GRAMS = 2;
const T = "scripts/pipeline/trial", day = new Date().toISOString().slice(0, 10);

const cfgPath = id => join(WORK, `data/restaurants/staging/${id}/import.config.json`);
const readCfg = id => JSON.parse(readFileSync(cfgPath(id), "utf8"));
const node = (...a) => ["node", a], tsx = (...a) => ["npx", ["tsx", ...a]];

// pdf: the nutrition PDF behind the numbers, at its config key, with the page that links it (checked for a newer file).
const PDF = { dominos: "pdf", fiveguys: "pdf", canes: "pdf", wingstop: "pdf", "daves-hot-chicken": "pdf", subway: "pdf" };
const RUN = {
  "in-n-out": { live: "in-n-out" }, cava: { live: "cava" },
  wendys: { capture: [node(`${T}/capture-wendys.mjs`)] },
  tacobell: { capture: [node(`${T}/capture-tacobell.mjs`), node(`${T}/capture-tacobell-components.mjs`)], import: node(`${T}/config-import.mjs`, "tacobell") },
  bk: { capture: [node(`${T}/capture-bk.mjs`, "--only", "site")] },
  canes: { capture: [node(`${T}/capture-canes.mjs`, "--only", "pdf")], partial: "menu and combos from the saved ordering-site copy; numbers from the live PDF" },
  fiveguys: { capture: [node(`${T}/capture-fiveguys.mjs`, "--only", "pdf"), node(`${T}/capture-fiveguys.mjs`, "--only", "brand")] },
  dominos: { capture: [node(`${T}/capture-dominos.mjs`)] },
  "panda-express": { blocked: "pandaexpress.com shows automated visitors a captcha, and Panda publishes no nutrition PDF" },
  subway: { before: subwayStore, capture: [node(`${T}/capture-subway.mjs`)] },
  habit: { capture: [node(`${T}/capture-habit.mjs`)] },
  mod: { capture: [node(`${T}/capture-mod.mjs`)], after: modTable },
  panera: { before: () => paneraLive(WORK), capture: [node(`${T}/capture-panera.mjs`)] },
  sweetgreen: { capture: [node(`${T}/capture-sweetgreen.mjs`, ...JSON.parse(readFileSync(join(ROOT, "data/restaurants/staging/sweetgreen/import.config.json"), "utf8")).evidence.stores)] },
  wingstop: { capture: [node(`${T}/capture-wingstop.mjs`, "--download")], partial: "menu from the saved ordering-site copy; numbers from the live PDF" },
  "daves-hot-chicken": { before: davesDrinks, capture: [node(`${T}/capture-daves.mjs`, "--download")], import: node(`${T}/daves-import.mjs`), partial: "menu from the saved ordering-site copy; numbers from the live PDFs" },
  "chick-fil-a": { capture: [node(`${T}/capture-chick-fil-a.mjs`)], import: tsx(`${T}/chick-fil-a-import.ts`), out: "restaurant.json" },
  chipotle: { capture: [node(`${T}/capture-chipotle.mjs`)], import: tsx(`${T}/chipotle-import.ts`), out: "restaurant.json" },
  mcdonalds: { capture: [node("scripts/restaurants/mcdonalds/capture.mjs", "--out", "data/restaurants/staging/mcdonalds/evidence"),
    tsx("scripts/collect/mcdonalds-customization.ts", "--out", "data/restaurants/staging/mcdonalds/evidence/dna-calculator.json")], import: tsx(`${T}/mcdonalds-import.ts`) },
  starbucks: { capture: [node(`${T}/capture-starbucks.mjs`, "--fresh")] },
};

// The evidence files that hold each restaurant's numbers: each must be rewritten by the live reading.
const FRESH = { wendys: ["nutrition-items.json"], tacobell: ["nutrition-browser-rows.json", "item-pages.json"], bk: ["store-menu.json", "nutrition-explorer.json"], canes: ["nutrition.pdf"],
  fiveguys: ["nutrition.pdf"], dominos: ["nutrition.pdf", "store-menu.json"], subway: ["store-1135-0.json", "nutrition.pdf"], habit: ["nutrition-table.json"], mod: ["nutrition-table.json", "ordering-4080.json"],
  panera: ["ordering-500000.json", "nutrition.pdf"], sweetgreen: ["nutrition-union-square.json"], wingstop: ["nutrition-guide.pdf"], "daves-hot-chicken": ["nutrition-guide.pdf", "drinks-guide.pdf"],
  "chick-fil-a": ["nutrition.csv", "ordering-nutrition.json"], chipotle: ["menu-metadata-nutrition.json", "calculator-menu.json"], mcdonalds: ["item-details.json"], starbucks: ["menu.json"] };

// ---- Work folder
function prepare() {
  rmSync(WORK, { recursive: true, force: true });
  mkdirSync(WORK, { recursive: true });
  for (const d of ["scripts", "data", "lib", "types", "docs", "tests", "public", "components", "package.json", "tsconfig.json"])
    if (existsSync(join(ROOT, d))) execFileSync("cp", ["-cR", join(ROOT, d), join(WORK, d)]);
  symlinkSync(join(ROOT, "node_modules"), join(WORK, "node_modules"));
}
function run([cmd, args], log, minutes = 60) {
  return new Promise((ok, fail) => {
    const p = spawn(cmd, args, { cwd: WORK, env: { ...process.env, CI: "1" }, stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    const add = b => { out += b; };
    p.stdout.on("data", add); p.stderr.on("data", add);
    const t = setTimeout(() => p.kill(), minutes * 60000);
    p.on("close", code => {
      clearTimeout(t);
      writeFileSync(log, `$ ${cmd} ${args.join(" ")}\n${out}\nexit ${code}\n`, { flag: "a" });
      if (code === 0) return ok(out);
      const line = out.split("\n").map(s => s.trim()).filter(s => s && !/^(at |Node\.js|\^|throw|\})/.test(s));
      fail(new Error((line.find(s => /^(\w*Error|Errors?):/.test(s)) ?? line.find(s => /error/i.test(s)) ?? line.at(-1) ?? `exit ${code}`).slice(0, 220)));
    });
  });
}

// ---- Sources the capture scripts expect a person's browser to have saved, but which answer plain requests today.
async function subwayStore() {
  const path = join(WORK, "data/restaurants/staging/subway/evidence/store-1135-0.json"), s = JSON.parse(readFileSync(path, "utf8"));
  s.storeMenu = await json(s.urls.storeMenu); s.freshMenu = await json(s.urls.freshMenu); s.retrievedAt = new Date().toISOString();
  const ids = [...new Set(s.storeMenu.categories.flatMap(c => c.masterProducts.filter(m => m.hasModifiers).map(m => m.id)))];
  for (const id of ids) {
    const url = s.urls.modifiers.replace("<masterProductId>", id);
    s.modifiers[id] = await json(url).catch(() => json(url)).catch(() => json(url));
  }
  writeFileSync(path, JSON.stringify(s));
  writeFileSync(join(WORK, "data/restaurants/staging/subway/evidence/nutrition.pdf"), (await bytes(readCfg("subway").sources.pdf.url)).buf);
}
async function davesDrinks() {
  writeFileSync(join(WORK, "data/restaurants/staging/daves-hot-chicken/evidence/drinks-guide.pdf"), (await bytes(readCfg("daves-hot-chicken").sources.drinks.url)).buf);
}
// modpizza.com/nutrition sometimes serves a cached page with no tables. The ordering menu's calories are still live then,
// so the saved table fills in and the report says so.
function modTable() {
  const f = "data/restaurants/staging/mod/evidence/nutrition-table.json";
  if (JSON.parse(readFileSync(join(WORK, f), "utf8")).sections.length) return [];
  const saved = JSON.parse(readFileSync(join(ROOT, f), "utf8"));
  writeFileSync(join(WORK, f), JSON.stringify(saved));
  return [`only partly live: modpizza.com/nutrition came back without its tables, so those numbers are from ${saved.retrievedAt.slice(0, 10)}; the ordering menu's calories were read live`];
}
// A restaurant can publish its next guide at a new address and leave the old file up. If the linking page no longer links
// the file we know, use the one nutrition PDF it links now (or say so when it is not clear which).
async function currentPdf(id) {
  const src = (await import(join(HERE, "sources", `${id}.mjs`))).default, p = src.pdfs?.[0];
  if (!p?.linkedFrom || !PDF[id]) return null;
  let links;
  try {
    const res = await request(p.linkedFrom);
    if (!res.ok) return null;
    if (/pdf/i.test(res.headers.get("content-type") ?? "")) { await res.arrayBuffer(); links = [res.url]; }
    else links = pdfLinks(await res.text(), p.linkedFrom, p.linkPattern);
  } catch { return null; }
  if (!links.length || links.some(l => decodeURI(l) === decodeURI(p.url))) return null;
  const likely = links.filter(l => /nutrition/i.test(l) && !/allergen-only|spanish|es\.pdf/i.test(l));
  if (likely.length !== 1) return `the known PDF is no longer linked on ${p.linkedFrom} (links there: ${links.slice(0, 3).join(", ")})`;
  const cfg = readCfg(id); cfg.sources[PDF[id]].url = likely[0];
  writeFileSync(cfgPath(id), JSON.stringify(cfg, null, 1));
  return `new PDF address: ${likely[0]}`;
}

// ---- The app's menus
const show = path => execFileSync("git", ["show", `${REF}:${path}`], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 30 });
function appMenus() {
  const m = new Map(Object.values(JSON.parse(show("lib/restaurantImports/published.json")).restaurants).map(r => [r.entry.id, r.menu]));
  for (const id of ["chick-fil-a", "chipotle"]) if (!m.has(id)) m.set(id, JSON.parse(show(`data/restaurants/${id}/generated/restaurant.json`)));
  return m;
}

// ---- Compare
// The overrides Tef approved (docs/rules/nutrition-override.md), by restaurant: every name printed in the Item column.
function overrides() {
  const md = readFileSync(join(ROOT, "docs/rules/nutrition-override.md"), "utf8"), out = [];
  for (const l of md.split("## Overrides so far")[1]?.split("\n") ?? []) {
    const c = l.split("|").map(s => s.trim());
    if (c.length > 5 && !/^(Restaurant|-+)$/.test(c[1])) out.push({ restaurant: c[1], item: c[2], theirs: c[3], ours: c[4] });
  }
  return out;
}
const OVERRIDES = overrides();
const key = s => String(s).toLowerCase().replace(/[®™©*]/g, "").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const overridden = (restaurant, item) => OVERRIDES.some(o => key(o.restaurant) === key(restaurant) && o.item.split(/,|\(|;/).map(key).some(n => n.length > 4 && key(item).startsWith(n)));

function protectedWhy(name, item, v) {
  const n = (v ?? item).source?.generated?.nutrition ?? {}, i = item.source?.generated?.nutrition ?? {};
  if (overridden(name, item.name)) return "approved override";
  if ((v ? v.nutritionEstimated ?? n.estimated : undefined) ?? (item.nutritionEstimated || n.estimated)) return "Estimated";
  const method = n.method ?? i.method;
  if (method && !["published", "official"].includes(method)) return method.replace(/[-_]/g, " ");
  return null;
}
const F = [["calories", "cal", CAL], ["protein", "g protein", GRAMS], ["carbs", "g carbs", GRAMS], ["totalFat", "g fat", GRAMS]];
const r1 = n => Math.round(n * 10) / 10;
function delta(a, b) {
  const d = [];
  if (!a || !b) return d;
  for (const [k, unit, min] of F) if (Number.isFinite(a[k]) && Number.isFinite(b[k]) && Math.abs(a[k] - b[k]) >= min - 1e-9) d.push({ k, unit, app: r1(a[k]), live: r1(b[k]) });
  return d;
}
const say = d => `app ${d.map(x => `${x.app} ${x.unit}`).join(", ")} → live ${d.map(x => `${x.live} ${x.unit}`).join(", ")}`;

// Rows {item, version, d, why}. Items match by id, versions by id and then by label. The item's own number is one of its
// versions when it has any, so it is compared only when no version already shows the same change.
export function compare(name, app, live) {
  const rows = [], liveItems = new Map(live.items.map(i => [i.id, i]));
  let compared = 0, unmatched = 0;
  for (const a of app.items) {
    const b = liveItems.get(a.id);
    if (!b) { unmatched++; continue; }
    const seen = new Set();
    for (const v of a.variants ?? []) {
      const w = (b.variants ?? []).find(x => x.id === v.id) ?? (b.variants ?? []).find(x => x.label === v.label);
      if (!w) { unmatched++; continue; }
      compared++;
      const d = delta(v.nutrition, w.nutrition);
      if (d.length) { rows.push({ item: a.name, version: v.label, d, why: protectedWhy(name, a, v) }); seen.add(say(d)); }
    }
    if (!a.nutrition || !b.nutrition) continue;
    compared++;
    const d = delta(a.nutrition, b.nutrition);
    if (d.length && !seen.has(say(d))) rows.push({ item: a.name, version: null, d, why: protectedWhy(name, a, null) });
  }
  const parts = new Map((live.ingredients ?? []).map(i => [i.id, i])), partRows = [];
  for (const a of app.ingredients ?? []) { const b = parts.get(a.id), d = b ? delta(a.nutrition, b.nutrition) : []; if (d.length) partRows.push({ item: a.name, d }); }
  return { compared, unmatched, plain: rows.filter(r => !r.why), kept: rows.filter(r => r.why), partRows };
}

// ---- Run
const WAITING = Object.fromEntries(Object.entries(JSON.parse(readFileSync(join(OUT, "app-known-diffs.json"), "utf8")).restaurants).filter(([, k]) => k.waiting).map(([id, k]) => [id, k.waiting]));
const registry = JSON.parse(readFileSync(join(OUT, "sources.json"), "utf8")).restaurants;
const stores = { tacobell: "sampled store", dominos: "store 1100, Ann Arbor", subway: "store 1135-0, Ann Arbor", bk: "sampled store", wingstop: "store 947, Dallas", mod: "stores 4080 and 4168",
  sweetgreen: "Union Square, Back Bay, Dupont", "chick-fil-a": "location 04094", "daves-hot-chicken": "store 1001, Hollywood", canes: "store 1, Baton Rouge" };

async function check(id, apps) {
  const r = RUN[id], name = registry[id]?.name ?? id, t = Date.now(), log = join(WORK, `log-${id}.txt`);
  const row = { id, name, store: stores[id] ?? null, partial: r.partial ?? null, notes: [] };
  const done = x => ({ ...row, ...x, seconds: Math.round((Date.now() - t) / 1000) });
  if (r.blocked) return done({ status: "blocked", reason: r.blocked });
  const app = apps.get(id);
  if (!app) return done({ status: "error", reason: "not in the app" });
  try {
    if (r.live) return done({ status: "ok", ...(await (await import(`./live/${r.live}.mjs`)).default(app, { compare, name, row, delta, protectedWhy })) });
    if (!has("--compare")) {
      rmSync(log, { force: true });
      if (!has("--saved")) {
        const moved = await currentPdf(id); if (moved) row.notes.push(moved);
        const from = Date.now();
        row.notes.push(...(await r.before?.() ?? []));
        for (const c of r.capture) await run(c, log);
        row.notes.push(...(r.after?.() ?? []));
        // A capture script that only re-reads saved files must not pass as a live reading.
        const ev = join(WORK, `data/restaurants/staging/${id}/evidence`), stale = FRESH[id].filter(f => !existsSync(join(ev, f)) || statSync(join(ev, f)).mtimeMs < from);
        if (stale.length) throw new Error(`not read live: ${stale.join(", ")}`);
      }
      await run(r.import ?? node(`${T}/${id === "panda-express" ? "panda" : id}-import.mjs`), log);
    }
    const dir = join(WORK, `data/restaurants/staging/${id}/trial`), live = JSON.parse(readFileSync(join(dir, r.out ?? "app-preview.json"), "utf8"));
    let byHand = null;
    try { byHand = approved[id]?.(WORK) ?? null; } catch (e) { row.notes.push(`approved overrides not read (${e.message.slice(0, 100)})`); }
    let ready = null;
    if (WAITING[id]) try {
      if (!canLookUp(id)) throw new Error("no lookup for this restaurant in live/waiting.mjs");
      ready = nowPublished(id, WAITING[id].items, WORK);
    } catch (e) { row.notes.push(`waiting items not looked up (${e.message.slice(0, 120)})`); }
    return done({ status: "ok", ...compare(name, app, live.menu ?? live), byHand, ready });
  } catch (e) { return done({ status: "error", reason: e.message.replace(/\s+/g, " ").slice(0, 240) }); }
}

function report(rows, seconds) {
  const line = x => `  - ${x.item}${x.version ? ` (${x.version})` : ""}: ${say(x.d)}${x.why ? ` [${x.why}]` : ""}`;
  const cap = (xs, n) => xs.slice(0, n).map(line).concat(xs.length > n ? [`  - … and ${xs.length - n} more`] : []);
  const md = [`# Nutrition check ${day}`, "", `Live numbers against the app (${REF} at ${execFileSync("git", ["rev-parse", "--short", REF], { cwd: ROOT, encoding: "utf8" }).trim()}), item by item and size by size. Listed when calories differ by ${CAL} or more, or protein, carbs or fat by ${GRAMS} g or more. ${Math.round(seconds / 60)} min. Nothing in the app was changed.`, "",
    "| Restaurant | Result | Compared | Differ | Protected | Parts | Time |", "|---|---|---|---|---|---|---|",
    ...rows.map(r => `| ${r.name} | ${r.status === "ok" ? "checked" : `**could not check**: ${r.reason}`} | ${r.compared ?? "–"} | ${r.plain?.length ?? "–"} | ${r.kept?.length ?? "–"} | ${r.partRows?.length ?? "–"} | ${r.seconds}s |`), "",
    "Compared = items and sizes found on both sides. New and removed items are in the weekly report. Parts = add-ons and build-your-own portions that differ.", "", "## Differences", ""];
  for (const r of rows.filter(r => r.plain?.length)) md.push(`- **${r.name}** (${r.plain.length})${r.store ? `, live numbers from ${r.store}; other stores can differ` : ""}`, ...cap(r.plain, 60));
  if (!rows.some(r => r.plain?.length)) md.push("- none");
  md.push("", "## Waiting on nutrition", "", "Items the app leaves out because the restaurant published no numbers for them.", "");
  for (const r of rows.filter(r => WAITING[r.id])) {
    for (const x of r.ready ?? []) md.push(`- **Now has nutrition: ${x.item}** (${r.name}): ${x.found.join("; ")}`);
    const still = WAITING[r.id].items.filter(i => !(r.ready ?? []).some(x => x.item === i));
    if (still.length) md.push(`- ${r.name}, ${r.ready ? "still waiting" : "not looked up"}: ${still.join(", ")}`);
  }
  md.push("", "## Protected, source now says something else", "", "Estimated, calculated or approved by hand (docs/rules/nutrition-override.md). Not counted as differences.", "");
  for (const r of rows.filter(r => r.kept?.length)) md.push(`- **${r.name}** (${r.kept.length})`, ...cap(r.kept, 40));
  if (!rows.some(r => r.kept?.length)) md.push("- none");
  md.push("", "Approved overrides, and what the restaurant prints today:", "");
  for (const r of rows) for (const o of r.byHand ?? []) md.push(`- ${r.name}, ${o.item}: app ${o.ours}; source ${o.now == null ? "no longer lists it" : `${o.now} ${o.unit}`}${o.now === o.known ? " (unchanged since approval)" : " — **changed since approval, review the override**"}`);
  md.push("", "## Parts that differ", "");
  for (const r of rows.filter(r => r.partRows?.length)) md.push(`- **${r.name}** (${r.partRows.length})`, ...cap(r.partRows, 12));
  if (!rows.some(r => r.partRows?.length)) md.push("- none");
  const notes = rows.filter(r => r.partial || r.notes.length || r.coverage);
  if (notes.length) md.push("", "## Notes", "", ...notes.map(r => `- **${r.name}**: ${[r.coverage, r.partial, ...r.notes].filter(Boolean).join("; ")}`));
  return md.join("\n") + "\n";
}

async function main() {
  const all = Object.keys(registry), only = has("--only") ? ARGS[ARGS.indexOf("--only") + 1].split(",") : null;
  const apps = appMenus(), cache = join(WORK, "rows.json"), old = existsSync(cache) && (only || has("--resume") || has("--compare")) ? JSON.parse(readFileSync(cache, "utf8")) : [];
  const ids = has("--resume") ? all.filter(id => old.find(r => r.id === id)?.status !== "ok") : only ?? all;
  if (has("--resume")) {
    execFileSync("rm", ["-rf", join(WORK, "scripts")]); execFileSync("cp", ["-cR", join(ROOT, "scripts"), join(WORK, "scripts")]);
    RUN.starbucks.capture = [node(`${T}/capture-starbucks.mjs`)];
  } else if (!has("--compare") && !(only && existsSync(WORK))) prepare();
  else if (only && !has("--compare")) for (const id of ids) {   // a partial rerun starts that restaurant from this checkout again
    const d = `data/restaurants/staging/${id}`;
    execFileSync("rm", ["-rf", join(WORK, "scripts"), join(WORK, d)]); execFileSync("cp", ["-cR", join(ROOT, "scripts"), join(WORK, "scripts")]);
    if (existsSync(join(ROOT, d))) execFileSync("cp", ["-cR", join(ROOT, d), join(WORK, d)]);
  }
  const rows = [];
  const queue = [...ids];
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i], r = await check(id, apps);
    // One more try at the end for anything that stopped, after a pause: usually a timeout or a busy site.
    if (r.status === "error" && i < ids.length && !has("--compare")) { console.log(`${id.padEnd(18)} stopped (${r.reason}); will retry`); queue.push(id); continue; }
    rows.push(r);
    writeFileSync(cache, JSON.stringify(all.map(x => rows.find(r => r.id === x) ?? old.find(r => r.id === x)).filter(Boolean)));   // a stopped run keeps what it has
    console.log(`${id.padEnd(18)} ${r.status.padEnd(8)} ${r.status === "ok" ? `${r.compared} compared, ${r.plain.length} differ, ${r.kept.length} protected, ${r.partRows.length} parts` : r.reason}  ${r.seconds}s`);
  }
  const merged = all.map(id => rows.find(r => r.id === id) ?? old.find(r => r.id === id)).filter(Boolean);
  writeFileSync(cache, JSON.stringify(merged));
  const path = join(OUT, `reports/nutrition-${day}.md`);
  writeFileSync(path, report(merged, merged.reduce((s, r) => s + r.seconds, 0)));
  const differ = merged.filter(r => r.plain?.length), failed = merged.filter(r => r.status !== "ok");
  const ready = merged.flatMap(r => (r.ready ?? []).map(x => `${x.item} (${r.name})`));
  const summary = `${differ.length ? `Calories: ${differ.map(r => `${r.name} ${r.plain.length}`).join(", ")} differ` : "Calories: no differences"}${ready.length ? `. Now has nutrition: ${ready.join(", ")}` : ""}${failed.length ? `. Not checked: ${failed.map(r => r.name).join(", ")}` : ""}`;
  if (!only && !has("--saved") && !has("--compare") && merged.length === all.length) writeFileSync(join(OUT, "nutrition-last.json"), JSON.stringify({ finishedAt: new Date().toISOString(), seconds: merged.reduce((n, r) => n + r.seconds, 0), summary, changed: differ.length + ready.length > 0 }, null, 1) + "\n");
  console.log(`${path}\n${summary}`);
}
main().catch(e => { console.error(e); process.exit(1); });
