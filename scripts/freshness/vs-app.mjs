// App vs live: compares each restaurant's live item list (the latest data/freshness/snapshots/<id>.json) with the items
// the app ships on origin/feature/ios-app, read with `git show` (no checkout, nothing else is touched).
// Writes data/freshness/reports/app-vs-live-<date>.md. Used by `npm run freshness:menu -- --vs-app` (after the live
// check) or on its own: `node scripts/freshness/vs-app.mjs` (compares the snapshots already saved).
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanNames } from "./lib.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = join(ROOT, "data/freshness");
const REF = "origin/feature/ios-app";
const BUILT_IN = { "chick-fil-a": "chick-fil-a", chipotle: "chipotle", mcdonalds: "mcdonalds", starbucks: "starbucks" };

const git = (...a) => execFileSync("git", a, { cwd: ROOT, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
const show = path => JSON.parse(git("show", `${REF}:${path}`));

// ---- name matching
const SIZE = /\b(small|regular|medium|large|kids?|mini|single|double|triple|\d+\s?(pc|pcs|piece|ct|count|oz|fl oz))\b/g;
export const norm = s => s.replace(/([a-z])TM\b/g, "$1").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")
  .replace(/[®™*^†‡]/g, "").replace(/['’`]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ")
  .replace(/\b(the|a|an|with|w|new|limited time only|now crispier)\b/g, " ").replace(/\s+/g, " ").trim();
// Loose form also drops size words and a trailing "combo" / "meal(s)": the app keeps combos as an option of the item.
const loose = s => norm(s).replace(SIZE, " ").replace(/\b(combos?|meals?)$/, " ").replace(/\s+/g, " ").trim();
const tokens = s => new Set(loose(s).split(" ").filter(t => t.length > 1));
function similarity(a, b) {
  const A = tokens(a), B = tokens(b);
  if (!A.size || !B.size) return 0;
  let both = 0; for (const t of A) if (B.has(t)) both++;
  return (2 * both) / (A.size + B.size);
}

function compare(live, app) {
  const appBy = new Map(), liveBy = new Map();
  for (const n of app) { appBy.set(norm(n), n); if (!appBy.has(loose(n))) appBy.set(loose(n), n); }
  for (const n of live) { liveBy.set(norm(n), n); if (!liveBy.has(loose(n))) liveBy.set(loose(n), n); }
  const matchedApp = new Set();
  let newItems = [];
  for (const n of live) {
    const hit = appBy.get(norm(n)) ?? appBy.get(loose(n));
    if (hit) matchedApp.add(hit); else newItems.push(n);
  }
  let gone = app.filter(n => !matchedApp.has(n) && !liveBy.has(norm(n)) && !liveBy.has(loose(n)));
  // Possible renames: best token overlap between a new and a gone name, greedy, 0.6 and up.
  const pairs = [];
  for (const a of newItems) for (const b of gone) { const s = similarity(a, b); if (s >= 0.6) pairs.push([s, a, b]); }
  pairs.sort((x, y) => y[0] - x[0]);
  const renames = [], usedA = new Set(), usedB = new Set();
  for (const [s, a, b] of pairs) if (!usedA.has(a) && !usedB.has(b)) { renames.push({ app: b, live: a, score: Math.round(s * 100) / 100 }); usedA.add(a); usedB.add(b); }
  newItems = newItems.filter(n => !usedA.has(n));
  gone = gone.filter(n => !usedB.has(n));
  return { newItems, gone, renames };
}

// ---- what the app has
// Every name anywhere in a menu (ingredients, options, versions): a live item found only here is in the app as a choice
// inside another item, not missing.
function namesInside(value, out = new Set()) {
  if (Array.isArray(value)) for (const v of value) namesInside(v, out);
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) {
    if (typeof v === "string" && /^(name|label|title|displayName)$/i.test(k)) out.add(v); else namesInside(v, out);
  }
  return out;
}
function appMenus() {
  const out = {};
  const published = show("lib/restaurantImports/published.json");
  for (const r of Object.values(published.restaurants)) {
    const id = r.entry.id;
    out[id] = { names: r.menu.items.map(i => i.name), inside: namesInside(r.menu), sourceDate: r.entry.lastUpdated.slice(0, 10), sourceNote: "published entry lastUpdated" };
  }
  for (const [id, dir] of Object.entries(BUILT_IN)) {
    if (out[id]) continue; // a published import replaces the built-in menu
    const g = show(`data/restaurants/${dir}/generated/restaurant.json`);
    const meta = JSON.stringify(g.importMetadata ?? {});
    const metaDate = /"(?:menuRequestDate|menuRetrievedAt|retrievedAt|capturedAt)":"([^"]+)"/.exec(meta)?.[1];
    const rawDate = git("log", "-1", "--format=%cs", REF, "--", `data/restaurants/${dir}/raw`).trim();
    let names = (g.items ?? []).map(i => i.name);
    // Chipotle's app items are builder shells (Burrito, Bowl…); its ingredients carry the proteins, salsas and toppings.
    if (id === "chipotle") names = names.concat((g.ingredients ?? []).map(i => `Ingredient: ${i.name}`));
    out[id] = { names, inside: namesInside(g), sourceDate: (metaDate ?? rawDate).slice(0, 10), sourceNote: metaDate ? "raw menu capture date" : "raw data last committed" };
  }
  return out;
}

// Chipotle live names "Steak Burrito" become "Burrito" plus "Ingredient: Steak", to line up with the app's builder.
function chipotleLive(items) {
  const out = [];
  for (const n of items) {
    const m = /^(Steak|Chicken|Carnitas|Beef Barbacoa|Barbacoa|Sofritas|Veggie|Smoked Brisket|Cheese Only|Guacamole|Queso Blanco|[A-Z][\w-]*(?: [A-Z][\w-]*)?) (Burrito|Bowl|Salad|Quesadilla|Tacos \(3\)|Taco|Kids Build Your Own|Kids Quesadilla)$/.exec(n);
    if (m) { out.push(m[2]); if (!/^(Veggie|Cheese Only|Guacamole|Queso Blanco)$/.test(m[1])) out.push(`Ingredient: ${m[1]}`); }
    else if (/^Family Meal - /.test(n)) { out.push("Family Meal"); out.push(`Ingredient: ${n.slice(14)}`); }
    else out.push(n);
  }
  return out;
}

function splitInside(c, inside) {
  const known = new Set([...inside].flatMap(n => [norm(n), loose(n)]));
  const has = n => known.has(norm(n.replace(/^Ingredient: /, ""))) || known.has(loose(n.replace(/^Ingredient: /, "")));
  return { ...c, asOption: c.newItems.filter(has), newItems: c.newItems.filter(n => !has(n)) };
}

// Differences already looked at (data/freshness/app-known-diffs.json): sizes, flavors, catering rows, store differences
// and items with no published nutrition. "Behind" is every other live item missing from the app, or app item no longer live.
const KNOWN_PATH = join(OUT, "app-known-diffs.json");
const bothSides = r => ({ live: [...r.newItems, ...r.renames.map(x => x.live)], app: [...r.gone, ...r.renames.map(x => x.app)] });
function behind(r, known) {
  const k = { live: new Set((known?.live ?? []).map(norm)), app: new Set((known?.app ?? []).map(norm)) }, d = bothSides(r);
  return { missing: d.live.filter(n => !k.live.has(norm(n))).sort(), outdated: d.app.filter(n => !k.app.has(norm(n))).sort() };
}

export function vsApp() {
  const known = existsSync(KNOWN_PATH) ? JSON.parse(readFileSync(KNOWN_PATH, "utf8")).restaurants : {};
  const app = appMenus();
  const rows = [];
  for (const [id, a] of Object.entries(app)) {
    const snapPath = join(OUT, "snapshots", `${id}.json`);
    const snap = existsSync(snapPath) ? JSON.parse(readFileSync(snapPath, "utf8")) : null;
    // App-only rows that no live menu lists: catering portions and per-person / fractional splits, and Subway's
    // salad, protein-bowl and wrap forms of each sandwich (the store menu lists the sandwich once).
    let names = a.names.filter(n => !/catering portion|\(per person\)| × \d/.test(n));
    if (id === "subway") names = names.map(n => n.replace(/ (Protein Bowl|Salad|Wrap)$/, ""));
    const appNames = cleanNames(names);
    if (!snap || snap.status !== "ok") { rows.push({ id, name: snap?.name ?? id, ...a, appCount: appNames.length, blocked: snap?.reason ?? "no live snapshot" }); continue; }
    const live = cleanNames(id === "chipotle" ? chipotleLive(snap.items) : snap.items);
    rows.push({ id, name: snap.name, ...a, appCount: appNames.length, liveCount: live.length, checkedAt: snap.checkedAt, ...splitInside(compare(live, appNames), a.inside) });
  }
  for (const r of rows) if (!r.blocked) r.behind = behind(r, known[r.id]);
  const behindRows = rows.filter(r => r.behind && r.behind.missing.length + r.behind.outdated.length);
  // Most out of date first: oldest source, then most differences.
  rows.sort((x, y) => x.sourceDate.localeCompare(y.sourceDate) || ((y.newItems?.length ?? 0) + (y.gone?.length ?? 0)) - ((x.newItems?.length ?? 0) + (x.gone?.length ?? 0)));
  const date = new Date().toISOString().slice(0, 10);
  const list = xs => xs.length ? xs.map(s => `  - ${s}`).join("\n") : "  - none";
  let md = `# App vs live menus ${date}\n\nThe app's items (${REF} at ${git("rev-parse", "--short", REF).trim()}: lib/restaurantImports/published.json, or data/restaurants/<id>/generated/restaurant.json for a restaurant not published there) against the live item lists in data/freshness/snapshots. Names are compared after dropping case, ®/™, punctuation and size words; close pairs are listed as possible renames. "Gone" can also mean an item the live source simply does not list (a size, a flavor, a catering portion): read it as "check", not as "remove".\n\n`;
  md += `## App behind the live menu\n\nNot counting differences already reviewed (app-known-diffs.json).\n\n${behindRows.length ? behindRows.map(r => `- **${r.name}**: ${[r.behind.missing.length && `missing from the app: ${r.behind.missing.join(", ")}`, r.behind.outdated.length && `no longer live: ${r.behind.outdated.join(", ")}`].filter(Boolean).join("; ")}`).join("\n") : "- none"}\n\n## Waiting on nutrition\n\nOn the live menu, left out of the app on purpose.\n\n${Object.entries(known).filter(([, k]) => k.waiting).map(([id, k]) => `- **${rows.find(r => r.id === id)?.name ?? id}**: ${k.waiting.items.join(", ")} (${k.waiting.why})`).join("\n") || "- none"}\n\n## All differences\n\n`;
  md += `| Restaurant | App source date | App items | Live items | New | Gone | Possible renames |\n|---|---|---|---|---|---|---|\n`;
  for (const r of rows) md += r.blocked ? `| ${r.name} | ${r.sourceDate} | ${r.appCount} | blocked | — | — | — |\n` : `| ${r.name} | ${r.sourceDate} | ${r.appCount} | ${r.liveCount} | ${r.newItems.length} | ${r.gone.length} | ${r.renames.length} |\n`;
  for (const r of rows) {
    md += `\n## ${r.name} (${r.id})\n\nApp source: ${r.sourceDate} (${r.sourceNote}).`;
    if (r.blocked) { md += ` Live list unavailable: ${r.blocked}.\n`; continue; }
    md += ` Live checked ${r.checkedAt}.\n\nNew (live, not in app):\n${list(r.newItems)}\n\nIn the app as an option or version of another item:\n${list(r.asOption)}\n\nGone (in app, not live):\n${list(r.gone)}\n\nPossible renames (app → live):\n${list(r.renames.map(x => `${x.app} → ${x.live}`))}\n`;
  }
  const path = join(OUT, "reports", `app-vs-live-${date}.md`);
  writeFileSync(path, md);
  return { path, rows, behindRows };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { path, rows, behindRows } = vsApp();
  // --summary: one line for the weekly notification.
  if (process.argv.includes("--summary")) {
    console.log(behindRows.length ? `App behind: ${behindRows.map(r => `${r.name} ${r.behind.missing.length + r.behind.outdated.length}`).join(", ")}` : "App is up to date");
    process.exit(0);
  }
  // --accept <id>[,<id>]: mark today's differences of those restaurants as reviewed.
  const at = process.argv.indexOf("--accept");
  if (at > 0) {
    const file = existsSync(KNOWN_PATH) ? JSON.parse(readFileSync(KNOWN_PATH, "utf8")) : { note: "App vs live differences already reviewed: sizes, flavors, catering rows, store differences, items with no published nutrition. Add with: node scripts/freshness/vs-app.mjs --accept <id>", restaurants: {} };
    const ids = process.argv[at + 1].split(",");
    for (const r of rows) if (ids.includes(r.id) && !r.blocked) { const d = bothSides(r); file.restaurants[r.id] = { ...file.restaurants[r.id], reviewedAt: new Date().toISOString().slice(0, 10), live: d.live.sort(), app: d.app.sort() }; }
    writeFileSync(KNOWN_PATH, JSON.stringify(file, null, 1) + "\n");
    vsApp();
  }
  for (const r of rows) console.log(`${r.id.padEnd(18)} ${r.sourceDate}  ${r.blocked ? `blocked (${r.blocked})` : `new ${r.newItems.length}, gone ${r.gone.length}, renames ${r.renames.length}`}`);
  console.log(`Report: ${path}`);
}
