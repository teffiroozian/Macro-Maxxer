// Chipotle reader for the trial import engine. Usage:
//   npx tsx scripts/pipeline/trial/chipotle-import.ts [--evidence <dir>]
// Reads staging/chipotle/import.config.json + saved evidence (capture command in config.evidence.capture).
// Writes staging/chipotle/trial/: restaurant.json + unresolved.json (the dataset the app reads, see
// config.app.note), result.json and review.md. Publishes nothing.
// --evidence reads another capture folder in the same shape: `--evidence data/restaurants/chipotle/raw` is the
// September capture, and must reproduce the committed generated dataset byte for byte (checked below).
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildChipotleFromCaptures } from "../../importers/chipotle";
import { completeness, ICE, scoreOf } from "./import-core.mjs";

type Json = Record<string, any>;
const dir = resolve("data/restaurants/staging/chipotle");
const cfg = JSON.parse(readFileSync(resolve(dir, "import.config.json"), "utf8"));
const arg = (name: string) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : null; };
const evidenceDir: string = arg("--evidence") ?? cfg.evidence.dir;
const isPrevious = resolve(evidenceDir) === resolve(cfg.evidence.previous.dir);
const NUTRIENTS = ["calories", "protein", "carbs", "totalFat", "satFat", "transFat", "cholesterol", "sodium", "fiber", "sugars"];

async function main() {
  // ---- 1. Read the capture with Chipotle's reader.
  const { restaurantOutput, unresolvedOutput } = await buildChipotleFromCaptures(evidenceDir);
  const generated = restaurantOutput as unknown as Json;
  const generatedText = `${JSON.stringify(generated, null, 2)}\n`;
  const retrieved = (f: string) => { try { return JSON.parse(readFileSync(resolve(evidenceDir, f), "utf8")).retrieved as string; } catch { return undefined; } };
  const capturedAt = retrieved("menu-metadata-nutrition-source.json") ?? retrieved("calculator-menu-source.json") ?? "";
  const pdfSource = (() => { try { return JSON.parse(readFileSync(resolve(evidenceDir, "nutrition-source.json"), "utf8")).source as string; } catch { return ""; } })();

  // ---- 2. Built-in checks every run.
  const builtIn: string[] = [];
  const previousText = readFileSync(resolve(cfg.evidence.previous.generated), "utf8");
  if (isPrevious && generatedText !== previousText) builtIn.push("the September capture no longer reproduces the committed Chipotle dataset");
  const all = [...generated.items, ...generated.ingredients] as Json[];
  if (all.some(i => [i.name, ...(i.variants ?? []).map((v: Json) => v.label)].some((n: string) => ICE.test(n)))) builtIn.push("an ice option was emitted");
  const ids = all.map(i => i.id);
  const dupes = ids.filter((id, n) => ids.indexOf(id) !== n);
  if (dupes.length) builtIn.push(`duplicate ids: ${[...new Set(dupes)].join(", ")}`);
  // A lifestyle meal can include a sold-alone item (its chips), so a ref may name an item or an ingredient.
  const ingredientIds = new Set(all.map(g => g.id));
  for (const it of generated.items as Json[]) for (const ref of it.ingredients ?? []) {
    const id = String(ref).split(":", 1)[0];
    if (!ingredientIds.has(id)) builtIn.push(`${it.id}: ingredient ${id} missing`);
  }
  for (const r of all) for (const n of [r.nutrition, ...(r.variants ?? []).map((v: Json) => v.nutrition)])
    for (const k of NUTRIENTS) if (n && n[k] != null && (typeof n[k] !== "number" || n[k] < 0 || !Number.isFinite(n[k]))) builtIn.push(`${r.id}: bad ${k} ${n[k]}`);

  // Each meal's summed total against the calories Chipotle lists for that meal (online-meals.json).
  const listedMeals = new Map((JSON.parse(readFileSync(resolve(evidenceDir, "online-meals.json"), "utf8")) as Json[]).map(m => [`chipotle-meal-${m.mealId}`, Number(m.calories)]));
  const mealChecks: string[] = [];
  for (const it of generated.items as Json[]) {
    const listed = listedMeals.get(it.id);
    if (!Number.isFinite(listed) || !it.nutrition) continue;
    if (Math.abs(it.nutrition.calories - listed!) > 10) mealChecks.push(`${it.name}: parts add up to ${Math.round(it.nutrition.calories)} cal, Chipotle lists ${listed}`);
  }

  // ---- 3. Compare with the September dataset (what the app reads, apart from the reader fixes noted in review.md).
  const before = JSON.parse(previousText) as Json;
  const changes: Record<string, string[]> = { added: [], removed: [], renamed: [], moved: [], panels: [], ingredientsAdded: [], ingredientsRemoved: [], ingredientsRenamed: [], ingredientPanels: [], builds: [] };
  const panelDiff = (o: Json = {}, n: Json = {}) => NUTRIENTS.filter(k => (o[k] ?? null) !== (n[k] ?? null)).map(k => `${k} ${o[k] ?? "–"} → ${n[k] ?? "–"}`);
  const cal = (r: Json) => `${r.nutrition?.calories ?? r.variants?.[0]?.nutrition?.calories ?? "–"} cal`;
  const compare = (olds: Json[], news: Json[], add: string, rem: string, ren: string, pan: string, mov?: string) => {
    const oldById = new Map(olds.map(i => [i.id, i])), newById = new Map(news.map(i => [i.id, i]));
    for (const it of news) {
      const old = oldById.get(it.id);
      if (!old) { changes[add].push(`${it.name} (${it.categories?.[0] ?? "–"}, ${cal(it)}) [${it.id}]`); continue; }
      if (old.name !== it.name) changes[ren].push(`${old.name} → ${it.name}`);
      if (mov && old.categories?.[0] !== it.categories?.[0]) changes[mov].push(`${it.name}: ${old.categories?.[0]} → ${it.categories?.[0]}`);
      const d = panelDiff(old.nutrition, it.nutrition);
      if (d.length) changes[pan].push(`${it.name}: ${d.join(", ")}`);
      const oldV = new Map((old.variants ?? []).map((v: Json) => [v.id, v]));
      for (const v of it.variants ?? []) {
        const o = oldV.get(v.id) as Json | undefined;
        if (!o) { changes[pan].push(`${it.name} ${v.label}: new size (${v.nutrition?.calories ?? "–"} cal)`); continue; }
        const dv = panelDiff(o.nutrition, v.nutrition);
        if (dv.length) changes[pan].push(`${it.name} ${v.label}: ${dv.join(", ")}`);
      }
      for (const o of old.variants ?? []) if (!(it.variants ?? []).some((v: Json) => v.id === o.id)) changes[pan].push(`${it.name} ${o.label}: size gone`);
      if (add === "added") {
        const was = new Set((old.ingredients ?? []).map(String)), now = new Set((it.ingredients ?? []).map(String));
        const gone = [...was].filter(x => !now.has(x)), plus = [...now].filter(x => !was.has(x));
        if (gone.length || plus.length) changes.builds.push(`${it.name}: ${[...gone.map(x => `− ${x}`), ...plus.map(x => `+ ${x}`)].join(", ")}`);
      }
    }
    for (const old of olds) if (!newById.has(old.id)) changes[rem].push(`${old.name} (${old.categories?.[0] ?? "–"}) [${old.id}]`);
  };
  compare(before.items, generated.items, "added", "removed", "renamed", "panels", "moved");
  compare(before.ingredients, generated.ingredients, "ingredientsAdded", "ingredientsRemoved", "ingredientsRenamed", "ingredientPanels");
  const bc = (b: Json) => JSON.stringify(b?.builderConfig ?? null);
  if (bc(before) !== bc(generated)) changes.builds.push("builder config (bases, groups, portion rules) changed: see restaurant.json builderConfig");

  // ---- 4. Score and needs-review.
  const rows = (generated.items as Json[]).flatMap(i => (i.variants?.length ? i.variants : [i]).map((v: Json) => ({ completeness: completeness(v.nutrition) })));
  const score = scoreOf(rows);
  const unresolved = (unresolvedOutput as Json).records as Json[];
  const review = unresolved.map(r => `${r.name} [${(r.sourceItemIds ?? []).join(", ")}, ${r.recordType}]: ${r.reason}`);
  const withoutImage = (generated.items as Json[]).filter(i => changes.added.some(a => a.endsWith(`[${i.id}]`))).map(i => `${i.name} [${i.id}]`);

  const result = { restaurant: cfg.id, generatedAt: new Date().toISOString(), evidence: evidenceDir, menuRetrievedAt: capturedAt, pdfSource,
    score: { ...score, items: generated.items.length, sizes: rows.length, ingredients: generated.ingredients.length, unresolved: unresolved.length },
    datasetSha256: createHash("sha256").update(generatedText).digest("hex"), changes, review, mealChecks, newItemsNeedingImages: withoutImage, checks: { builtIn } };
  const out = resolve(dir, isPrevious ? "trial/parity" : "trial");
  mkdirSync(out, { recursive: true });
  writeFileSync(resolve(out, "result.json"), JSON.stringify(result, null, 2) + "\n");
  const list = (xs: string[]) => xs.length ? xs.map(x => `- ${x}`) : ["- none"];
  const cats = [...new Set((generated.items as Json[]).map(i => i.categories[0]))];
  const md = [
    `# Chipotle trial import`, "",
    `Source: chipotle.com nutrition calculator (online menu + menu-metadata), lifestyle meals and the US nutrition PDF, read ${capturedAt.slice(0, 10)}.`,
    pdfSource ? `PDF: ${pdfSource}` : "", "",
    `## Score`, "",
    `- ${generated.items.length} items in ${rows.length} sizes: ${score.full} full panel, ${score.partial} partial, ${score["calories-only"]} calories only, ${score.none} none. ${generated.ingredients.length} builder ingredients.`,
    ...cats.map(c => `  - ${c}: ${(generated.items as Json[]).filter(i => i.categories[0] === c).length}`), "",
    `## Rules`, "", `- ${cfg.sourceRule}`, `- ${cfg.ids}`, `- ${cfg.reader}`, `- ${cfg.customizations}`, "",
    `## Changes against September (${before.items.length} items, ${before.ingredients.length} ingredients)`, "",
    `### New items (${changes.added.length})`, "", ...list(changes.added), "",
    `### Gone items (${changes.removed.length})`, "", ...list(changes.removed), "",
    `### Renamed items (${changes.renamed.length})`, "", ...list(changes.renamed), "",
    `### Moved section (${changes.moved.length})`, "", ...list(changes.moved), "",
    `### Item nutrition or sizes changed (${changes.panels.length})`, "", ...list(changes.panels), "",
    `### Build-your-own ingredients new (${changes.ingredientsAdded.length})`, "", ...list(changes.ingredientsAdded), "",
    `### Build-your-own ingredients gone (${changes.ingredientsRemoved.length})`, "", ...list(changes.ingredientsRemoved), "",
    `### Ingredients renamed (${changes.ingredientsRenamed.length})`, "", ...list(changes.ingredientsRenamed), "",
    `### Ingredient nutrition changed (${changes.ingredientPanels.length})`, "", ...list(changes.ingredientPanels), "",
    `### Build contents changed (${changes.builds.length})`, "", ...list(changes.builds), "",
    `## New items needing images (${withoutImage.length})`, "", ...list(withoutImage), "",
    `## Needs review (reader could not place)`, "", ...list(review), "",
    `## Checks`, "", `- Built-in: ${builtIn.length ? builtIn.join("; ") : "all pass"}.`,
    `- Meal totals vs Chipotle's listed meal calories (within 10): ${mealChecks.length ? mealChecks.join("; ") : "all match"}.`, "",
  ];
  writeFileSync(resolve(out, "review.md"), md.join("\n") + "\n");
  if (builtIn.length) { console.error("Errors:\n" + builtIn.slice(0, 40).join("\n")); process.exit(1); }
  if (!isPrevious) {
    writeFileSync(resolve(out, "restaurant.json"), generatedText);
    writeFileSync(resolve(out, "unresolved.json"), `${JSON.stringify(unresolvedOutput, null, 2)}\n`);
  }
  console.log(`items ${generated.items.length} (${rows.length} sizes; full ${score.full}, partial ${score.partial}, calories-only ${score["calories-only"]}); ingredients ${generated.ingredients.length}; unresolved ${unresolved.length}`);
  console.log(isPrevious ? "parity: the September capture reproduces the committed Chipotle dataset byte for byte"
    : `vs September: +${changes.added.length} new, -${changes.removed.length} gone, ${changes.renamed.length} renamed, ${changes.panels.length} item panel changes; ingredients +${changes.ingredientsAdded.length} -${changes.ingredientsRemoved.length}, ${changes.ingredientPanels.length} panel changes`);
}

main().catch((e) => { console.error(e); process.exit(1); });
