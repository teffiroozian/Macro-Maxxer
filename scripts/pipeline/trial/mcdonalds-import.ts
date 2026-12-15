// McDonald's reader for the trial import engine. Usage:
//   npx tsx scripts/pipeline/trial/mcdonalds-import.ts [--stage] [--evidence <dir>]
// Reads staging/mcdonalds/import.config.json + saved evidence (capture command in config.evidence.capture).
// Writes staging/mcdonalds/trial/. With --stage it adds McDonald's to the dev-only staged preview. Publishes nothing.
// --evidence reads another capture folder in the same shape: `--evidence data/restaurants/mcdonalds/raw` is the
// September capture the app shipped with, and must reproduce the app's McDonald's menu exactly (checked below).
//
// Sources (config.sourceRule):
//   menu.json + source-metadata.json   mcdonalds.com US full-menu pages: what is on the menu, and its sections
//   item-details.json                  McDonald's nutrition calculator, one record per menu item (panels, sizes, meal parts)
//   item-list-catalog.json             every item number McDonald's calculator knows (sizes and meal parts not on the menu)
//   dna-calculator.json                per-ingredient numbers behind the burger/sandwich/breakfast edits
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildMcDonaldsFromCaptures } from "../../importers/mcdonalds";
import { adaptMcDonaldsMenuForRuntime, MCDONALDS_GENERATED_RUNTIME_MENU } from "../../../lib/restaurantBuilders/mcdonalds/generatedRuntimeAdapter";
import { buildMcDonaldsRemainingSafeCustomization } from "../../../lib/restaurantBuilders/mcdonalds/remainingSafeCustomization";
import type { MenuItem, RestaurantMenu } from "../../../types/menu";
import { completeness, norm, ICE, validateApp, stage, scoreOf } from "./import-core.mjs";

type Json = Record<string, any>;
const dir = resolve("data/restaurants/staging/mcdonalds");
const cfg = JSON.parse(readFileSync(resolve(dir, "import.config.json"), "utf8"));
const arg = (name: string) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : null; };
const evidenceDir = arg("--evidence") ?? cfg.evidence.dir;
const files = cfg.evidence.files;
const sources = Object.fromEntries(Object.entries(files).map(([k, f]) => [k, `${evidenceDir}/${f}`])) as Parameters<typeof buildMcDonaldsFromCaptures>[0];
const isPrevious = resolve(evidenceDir) === resolve(cfg.evidence.previous.dir);

async function main() {
  // ---- 1. Read the capture with McDonald's reader, then shape it for the app exactly as the app did.
  const { output: generated, menu: rawMenu } = await buildMcDonaldsFromCaptures(sources, isPrevious ? {} : cfg.reviewed);
  const generatedMenu = generated as unknown as RestaurantMenu;
  const runtime = adaptMcDonaldsMenuForRuntime(generatedMenu, buildMcDonaldsRemainingSafeCustomization(generatedMenu));
  const menuItems = runtime.items as MenuItem[];
  const capturedAt: string = (rawMenu as Json).capturedAt;

  // ---- 2. Built-in checks every run.
  const builtIn: string[] = [];
  const appNow = MCDONALDS_GENERATED_RUNTIME_MENU;
  if (isPrevious && JSON.stringify(runtime) !== JSON.stringify(appNow)) builtIn.push("the September capture no longer reproduces the app's McDonald's menu");
  if (menuItems.some(i => !i.sourceOnly && [i.name, ...(i.variants ?? []).map(v => v.label)].some(n => ICE.test(n) && !/ice cream|iced/i.test(n)))) builtIn.push("an ice option was emitted");
  const diag = (rawMenu as Json).diagnostics ?? {};
  const review: string[] = [
    ...(diag.missingIds ?? []).map((m: Json) => `${m.name} (${m.category}): on mcdonalds.com but no calculator record matched it (${m.productUrl})`),
    ...(diag.detailFailures ?? []).map((f: Json) => `item ${f.itemId}: calculator record could not be read (${f.error})`),
  ];

  // ---- 3. Compare with what the app has now (the September capture through the same reader).
  const panelOf = (x: { nutrition?: Json }) => x.nutrition ?? {};
  const calOf = (i: MenuItem) => { const dv = i.variants?.find(v => v.id === i.defaultVariantId); return `${(dv ?? i).nutrition?.calories ?? "–"} cal${dv ? ` ${dv.label}` : ""}`; };
  const appById = new Map(appNow.items.map(i => [i.id, i])), newById = new Map(menuItems.map(i => [i.id, i]));
  const changes = { added: [] as string[], removed: [] as string[], renamed: [] as string[], moved: [] as string[], panels: [] as string[], meals: [] as string[], editsOnChangedItems: [] as string[] };
  const panelDiff = (o: Json, n: Json) => Object.keys({ ...o, ...n }).filter(k => o[k] !== n[k]).map(k => `${k} ${o[k] ?? "–"} → ${n[k] ?? "–"}`);
  const hasEdits = (i: MenuItem) => Boolean(i.customization || i.customizationByVariantId);
  for (const it of menuItems) {
    const old = appById.get(it.id);
    if (!old) { changes.added.push(it.sourceOnly ? `${it.name} (meal or hidden part record)` : `${it.name} (${it.categories[0]}, ${calOf(it)})`); continue; }
    if (old.name !== it.name) changes.renamed.push(`${old.name} → ${it.name}`);
    if (old.categories[0] !== it.categories[0]) changes.moved.push(`${it.name}: ${old.categories[0]} → ${it.categories[0]}`);
    let changed = false;
    const d = panelDiff(panelOf(old), panelOf(it));
    if (d.length && !it.variants?.length) { changes.panels.push(`${it.name}: ${d.join(", ")}`); changed = true; }
    const oldV = new Map((old.variants ?? []).map(v => [v.id, v]));
    for (const v of it.variants ?? []) {
      const o = oldV.get(v.id);
      if (!o) { changes.panels.push(`${it.name} ${v.label}: new size (${v.nutrition?.calories ?? "–"} cal)`); continue; }
      const dv = panelDiff(panelOf(o), panelOf(v));
      if (dv.length) { changes.panels.push(`${it.name} ${v.label}: ${dv.join(", ")}`); changed = true; }
    }
    for (const o of old.variants ?? []) if (!it.variants?.some(v => v.id === o.id)) changes.panels.push(`${it.name} ${o.label}: size gone`);
    const choices = (i: MenuItem) => new Set([i.comboConfig, ...Object.values(i.comboConfigByVariantId ?? {})].flatMap(c => [...(c?.sideGroup?.options ?? []), ...(c?.drinkGroup?.options ?? [])].map(o => o.itemId)));
    const was = choices(old), now = choices(it);
    const dropped = [...was].filter(x => !now.has(x)).map(x => appById.get(x)?.name ?? x), added = [...now].filter(x => !was.has(x)).map(x => newById.get(x)?.name ?? x);
    if (dropped.length || added.length) changes.meals.push(`${it.name} meal: ${[...dropped.map(n => `− ${n}`), ...added.map(n => `+ ${n}`)].join(", ")}`);
    if (changed && hasEdits(it)) changes.editsOnChangedItems.push(it.name);
  }
  for (const old of appNow.items) if (!newById.has(old.id)) changes.removed.push(old.sourceOnly ? `${old.name} (meal or hidden part record)` : `${old.name} (${old.categories[0]})`);

  // ---- 4. Per-ingredient numbers (the edits): this run's calculator answers against September's.
  const dnaPath = resolve(evidenceDir, cfg.evidence.dnaCalculator);
  const dnaChanges: string[] = [];
  if (!isPrevious && existsSync(dnaPath)) {
    const facts = (c: Json) => Object.fromEntries((c.response?.items?.collective_nutrition?.nutrient_facts?.nutrient ?? c.response?.items?.item?.nutrient_facts?.nutrient ?? [])
      .map((n: Json) => [n.nutrient_name_id, n.value]));
    const before = new Map(JSON.parse(readFileSync(resolve(cfg.evidence.previous.dnaCalculator), "utf8")).captures.map((c: Json) => [c.id, facts(c)]));
    for (const c of JSON.parse(readFileSync(dnaPath, "utf8")).captures) {
      const o = before.get(c.id) as Json | undefined, n = facts(c);
      if (!o) continue;
      const d = ["calories", "protein", "carbohydrate", "fat", "sat_fat", "sodium", "sugars", "fibre"].filter(k => o[k] !== n[k]).map(k => `${k} ${o[k] ?? "–"} → ${n[k] ?? "–"}`);
      if (d.length) dnaChanges.push(`${c.id} (${c.notes}): ${d.join(", ")}`);
    }
  } else if (!isPrevious) review.push("dna-calculator.json was not captured: edit numbers are September's");

  // ---- 5. Restaurant record and ID registry.
  const entries: Json[] = [];
  for (const it of menuItems) {
    entries.push({ id: it.id, kind: "item", keys: [`src:${it.id.replace(/^mcd-item-/, "")}`, `name:${norm(it.categories[0])}/${norm(it.name)}`] });
    for (const v of it.variants ?? []) if (v.id !== it.id) entries.push({ id: v.id, kind: "variant", keys: [`${it.id}/variant-source:${v.id.replace(/^mcd-item-/, "")}`, `${it.id}/variant:${norm(v.label)}`] });
  }
  const shown = menuItems.filter(i => !i.sourceOnly);
  const rows = shown.flatMap(i => (i.variants?.length ? i.variants : [i]).map(v => ({ completeness: completeness(v.nutrition) })));
  const score = scoreOf(rows);
  const order: string[] = cfg.app.categoryOrder;
  const gaps = [
    { name: "Calories-only add-ons", reasons: ["Some edit parts (breakfast components, strips, tortillas, sauces) have McDonald's calories but no macros: shown with blank macros, never 0"], level: 2 },
  ];
  const restaurant = {
    entry: { id: cfg.id, name: `${cfg.name} — Staged Preview`, logo: "/restaurants/mcdonalds/logo.png", cover: "/restaurants/mcdonalds/cover.avif", menuFile: "lib/restaurantImports/published.json",
      isMacroFriendly: true, nutritionSourceUrl: cfg.app.nutritionPage,
      nutritionSourceAttribution: `Nutrition data comes from official McDonald's US menu and nutrition information (read ${capturedAt.slice(0, 10)}).`,
      lastUpdated: capturedAt.slice(0, 10), description: "Browse the McDonald's US menu and compare official nutrition across items and available sizes." },
    menu: { ...runtime, categoryOrder: order },
    registry: { restaurantId: cfg.id, version: 1, entries },
    reviewSha256: createHash("sha256").update(JSON.stringify(menuItems)).digest("hex"),
    sampledLocation: { kind: "national_menu", label: "mcdonalds.com US full menu (national)", locationUrl: cfg.app.storeUrl, menuUrl: cfg.app.storeUrl },
    knownGaps: gaps,
  };
  // validateApp reads item.category; the app fills it from categories[0] at load (lib/restaurants.ts).
  const forCheck = { ...restaurant, menu: { ...restaurant.menu, items: menuItems.map(i => ({ ...i, category: i.categories[0] })) } };
  // McDonald's uses two older shapes the shared checker doesn't read, so they are checked here instead:
  // meals list sides/drinks as comboConfig.sideOptions/drinkOptions, and an Extra portion is the ref "<part>:extra".
  const ingredientIds = new Set((runtime.ingredients ?? []).map(g => g.id));
  const legacy: string[] = [];
  for (const i of menuItems) {
    const c = i.comboConfig as Json | undefined;
    if (c?.sideOptions || c?.drinkOptions) {
      if (c.defaultSideId && !c.sideOptions?.some((o: Json) => (o.itemId ?? o.id ?? o) === c.defaultSideId)) legacy.push(`${i.id}: default meal side ${c.defaultSideId} is not an option`);
      if (c.defaultDrinkId && !c.drinkOptions?.some((o: Json) => (o.itemId ?? o.id ?? o) === c.defaultDrinkId)) legacy.push(`${i.id}: default meal drink ${c.defaultDrinkId} is not an option`);
    }
  }
  const appErrors = [...(validateApp(forCheck, cfg.app) as string[]).filter(e =>
    // Meal containers carry no calories of their own (the app keeps them for their sides/drinks, lib/restaurants.ts).
    !menuItems.some(i => i.sourceOnly && e.startsWith(`${i.id}: bad nutrition`))
    && !/: default combo (side|drink) missing$/.test(e)
    && !(/ingredient (\S+):extra missing$/.test(e) && ingredientIds.has(e.match(/ingredient (\S+):extra missing$/)![1]))), ...legacy];
  const errors = [...appErrors, ...builtIn];

  const result = { restaurant: cfg.id, generatedAt: new Date().toISOString(), evidence: evidenceDir, menuRetrievedAt: capturedAt,
    score: { ...score, items: shown.length, sizes: rows.length, mealRecords: menuItems.length - shown.length, itemsWithEdits: menuItems.filter(hasEdits).length },
    changes, dnaChanges, review, checks: { builtIn, appErrors } };
  const out = resolve(dir, isPrevious ? "trial/parity" : "trial");
  mkdirSync(out, { recursive: true });
  writeFileSync(resolve(out, "result.json"), JSON.stringify(result, null, 2) + "\n");
  const cat = (c: string) => shown.filter(i => i.categories[0] === c).length;
  const list = (xs: string[]) => xs.length ? xs.map(x => `- ${x}`) : ["- none"];
  const md = [
    `# McDonald's trial import`, "",
    `Source: mcdonalds.com US full menu and nutrition calculator, read ${capturedAt.slice(0, 10)}.`, "",
    `## Score`, "",
    `- ${shown.length} items in ${rows.length} sizes: ${score.full} full panel, ${score.partial} partial, ${score["calories-only"]} calories only. ${result.score.itemsWithEdits} items have edits.`,
    ...order.map(c => `  - ${c}: ${cat(c)}`), "",
    `## Rules`, "", `- ${cfg.sourceRule}`, `- ${cfg.ids}`, `- ${cfg.reader}`, `- ${cfg.customizations}`, "",
    `## Changes against the app now (${appNow.items.filter(i => !i.sourceOnly).length} items, read ${String((appNow as Json).importMetadata?.generatedFrom ?? "").slice(0, 10)})`, "",
    `### New (${changes.added.length})`, "", ...list(changes.added), "",
    `### Gone (${changes.removed.length})`, "", ...list(changes.removed), "",
    `### Renamed (${changes.renamed.length})`, "", ...list(changes.renamed), "",
    `### Moved section (${changes.moved.length})`, "", ...list(changes.moved), "",
    `### Nutrition or sizes changed (${changes.panels.length})`, "", ...list(changes.panels), "",
    `### Meal sides or drinks changed (${changes.meals.length})`, "", ...list(changes.meals), "",
    `### Changed items that have edits (${changes.editsOnChangedItems.length})`, "", ...list(changes.editsOnChangedItems), "",
    `## Edit numbers (per-ingredient) changed since September (${dnaChanges.length})`, "", ...list(dnaChanges), "",
    `## Needs review`, "", ...list(review), "",
    `## Checks`, "", `- Built-in: ${builtIn.length ? builtIn.join("; ") : "all pass"}.`, `- App structure: ${appErrors.length ? appErrors.length + " errors" : "OK"}.`, "",
    `## Known gaps`, "", ...gaps.map(g => `- **${g.name}** (L${g.level}): ${g.reasons.join("; ")}`), "",
  ];
  writeFileSync(resolve(out, "review.md"), md.join("\n") + "\n");
  if (errors.length) { console.error("Errors:\n" + errors.slice(0, 40).join("\n")); process.exit(1); }
  if (!isPrevious) writeFileSync(resolve(out, "app-preview.json"), JSON.stringify(restaurant, null, 2) + "\n");
  console.log(`items ${shown.length} (${rows.length} sizes; full ${score.full}, partial ${score.partial}, calories-only ${score["calories-only"]}); ${menuItems.length - shown.length} meal records`);
  console.log(isPrevious ? "parity: the September capture reproduces the app's McDonald's menu exactly"
    : `vs app: +${changes.added.length} new, -${changes.removed.length} gone, ${changes.renamed.length} renamed, ${changes.panels.length} panel/size changes, ${dnaChanges.length} edit-number changes; review ${review.length}`);
  if (process.argv.includes("--stage") && !isPrevious) console.log(`staged preview now holds: ${stage(restaurant).join(", ")}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
