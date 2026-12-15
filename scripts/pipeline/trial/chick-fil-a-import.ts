// Chick-fil-A reader for the trial import engine. Usage:
//   npx tsx scripts/pipeline/trial/chick-fil-a-import.ts [--evidence <dir>] [--accept-matches]
// Reads staging/chick-fil-a/import.config.json + saved evidence (capture command in config.evidence.capture).
// Writes staging/chick-fil-a/trial/: restaurant.json + unresolved.json (the dataset the app reads, see
// config.app.note), result.json and review.md. Publishes nothing.
// --evidence reads another capture folder in the same shape: `--evidence data/restaurants/chick-fil-a/raw` is the
// committed capture (August until the Dec 15 re-import), and must reproduce the committed generated dataset byte
// for byte (checked below). raw/ also holds that capture's reviewed match-analysis.json and group-ids.json.
// --accept-matches saves the match decisions (August ones kept, new records' decisions added) as the
// capture's own match-analysis.json, after they have been reviewed in review.md.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildChickFilAFromCaptures } from "../../importers/chick-fil-a";
import { completeness, ICE, scoreOf } from "./import-core.mjs";

type Json = Record<string, any>;
const dir = resolve("data/restaurants/staging/chick-fil-a");
const cfg = JSON.parse(readFileSync(resolve(dir, "import.config.json"), "utf8"));
const arg = (name: string) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : null; };
const evidenceDir: string = arg("--evidence") ?? cfg.evidence.dir;
const isPrevious = resolve(evidenceDir) === resolve(cfg.evidence.previous.dir);
const NUTRIENTS = ["calories", "protein", "carbs", "totalFat", "satFat", "transFat", "cholesterol", "sodium", "fiber", "sugars"];

// Reviewed presentation choices that were made by hand on the generated file (config.reviewed).
function applyReviewed(generated: Json) {
  const share = cfg.reviewed?.shareables;
  if (!share) return;
  const ids = new Set<string>(share.items);
  const servingType: Record<string, string> = share.variantServingType ?? {};
  for (const item of generated.items as Json[]) {
    if (ids.has(item.id)) item.categories = ["shareables"];
    for (const v of item.variants ?? []) {
      if (!ids.has(v.id)) continue;
      v.categories = ["shareables"];
      if (servingType[v.id]) v.servingType = servingType[v.id];
    }
  }
}

// Chick-fil-A lists some records under several names ("Bacon" / "Extra Bacon") and the reader
// takes the first one it meets, which follows menu order. Keep the name the app already shows
// while it is still one of Chick-fil-A's names for that record.
function keepPreviousNames(generated: Json, before: Json) {
  const kept: string[] = [];
  for (const key of ["items", "ingredients"]) {
    const old = new Map((before[key] as Json[]).map(i => [i.id, i.name as string]));
    for (const r of generated[key] as Json[]) {
      const was = old.get(r.id);
      const aliases: string[] = r.source?.menu?.names ?? [];
      if (was && was !== r.name && aliases.includes(was)) { kept.push(`${r.id}: kept "${was}" (Chick-fil-A now lists "${r.name}" first)`); r.name = was; }
    }
  }
  return kept;
}

// Approved overrides (docs/rules/nutrition-override.md): when Chick-fil-A's nutrition table and its
// ordering app disagree on an item, use the ordering app's panel for that exact item (by tag),
// marked Estimated. Dropped automatically once the table agrees again.
function orderingPanel(item: Json) {
  const n = item.nutrition ?? {};
  const amount = (x: Json | undefined) => (typeof x?.amount?.count === "number" ? x.amount.count : null);
  return {
    calories: n.calories?.total ?? null, protein: amount(n.protein), carbs: amount(n.carbs), totalFat: amount(n.fat?.total),
    satFat: amount(n.fat?.saturatedFat), transFat: amount(n.fat?.transFat), cholesterol: amount(n.cholesterol),
    sodium: amount(n.sodium), fiber: amount(n.fiber), sugars: amount(n.sugar),
  };
}
function applyOverrides(generated: Json) {
  const done: string[] = [];
  const feed = JSON.parse(readFileSync(resolve(evidenceDir, "ordering-nutrition.json"), "utf8")).items as Json[];
  const records = new Map([...generated.items, ...generated.ingredients].map((r: Json) => [r.id, r]));
  for (const o of cfg.reviewed?.nutritionOverrides ?? []) {
    const row = feed.find(i => i.tag === o.orderingTag);
    if (!row) { done.push(`${o.orderingTag}: not in the ordering feed any more, override not applied`); continue; }
    const panel = orderingPanel(row);
    for (const id of o.ids) {
      const r = records.get(id);
      if (!r?.nutrition) { done.push(`${id}: not in this import`); continue; }
      if (r.nutrition.calories === panel.calories && r.nutrition.carbs === panel.carbs) { done.push(`${id}: table agrees with the ordering app again, no override needed`); continue; }
      const was = `${r.nutrition.calories} cal`;
      r.nutrition = Object.fromEntries(Object.keys(r.nutrition).map(k => [k, (panel as Json)[k] ?? r.nutrition[k]]));
      r.nutritionEstimated = true;
      r.estimateNote = o.note;
      done.push(`${r.name} [${id}]: ${was} → ${panel.calories} cal (ordering app ${o.orderingTag}, ${o.approved})`);
    }
  }
  return done;
}

async function main() {
  // ---- 1. Read the capture with Chick-fil-A's reader.
  const { restaurantOutput, unresolvedOutput, matchReview, groupIds } = await buildChickFilAFromCaptures(evidenceDir, {
    baselineAnalysisPath: resolve(cfg.evidence.previous.dir, "match-analysis.json"),
    previousEvidenceDir: cfg.evidence.previous.dir,
  });
  const remapped = Object.entries(groupIds).filter(([cfa, stable]) => cfa !== stable);
  const generated = restaurantOutput as unknown as Json;
  applyReviewed(generated);
  const overrides = applyOverrides(generated);
  const previousText = readFileSync(resolve(cfg.evidence.previous.generated), "utf8");
  const keptNames = keepPreviousNames(generated, JSON.parse(previousText));
  const generatedText = `${JSON.stringify(generated, null, 2)}\n`;
  const meta = (f: string) => { try { return JSON.parse(readFileSync(resolve(evidenceDir, f), "utf8")) as Json; } catch { return {}; } };
  const capturedAt = String(meta("menu-source.json").retrieved ?? "");

  // ---- 2. Built-in checks every run.
  const builtIn: string[] = [];
  if (isPrevious && generatedText !== previousText) builtIn.push("the committed raw/ capture no longer reproduces the committed Chick-fil-A dataset");
  const items = generated.items as Json[];
  const all = [...items, ...(generated.ingredients as Json[])];
  if (items.some(i => !i.sourceOnly && [i.name, ...(i.variants ?? []).map((v: Json) => v.label)].some((n: string) => ICE.test(n) && !/ice ?cream|iced|icedream/i.test(n)))) builtIn.push("an ice option was emitted");
  const ids = all.map(i => i.id);
  const dupes = ids.filter((id, n) => ids.indexOf(id) !== n);
  if (dupes.length) builtIn.push(`duplicate ids: ${[...new Set(dupes)].join(", ")}`);
  const known = new Set(ids);
  for (const it of items) {
    for (const ref of it.ingredients ?? []) if (!known.has(String(ref))) builtIn.push(`${it.id}: ingredient ${ref} missing`);
    for (const ref of it.addonRefs ?? []) if (!generated.addonGroups?.[ref]) builtIn.push(`${it.id}: add-on group ${ref} missing`);
  }
  for (const r of all) for (const n of [r.nutrition, ...(r.variants ?? []).map((v: Json) => v.nutrition)])
    for (const k of NUTRIENTS) if (n && n[k] != null && (typeof n[k] !== "number" || n[k] < 0 || !Number.isFinite(n[k]))) builtIn.push(`${r.id}: bad ${k} ${n[k]}`);

  // ---- 3. Compare with the August dataset (what the app reads).
  const before = JSON.parse(previousText) as Json;
  const changes: Record<string, string[]> = { added: [], removed: [], renamed: [], moved: [], shown: [], hidden: [], panels: [], ingredientsAdded: [], ingredientsRemoved: [], ingredientPanels: [] };
  const panelDiff = (o: Json = {}, n: Json = {}) => NUTRIENTS.filter(k => (o[k] ?? null) !== (n[k] ?? null)).map(k => `${k} ${o[k] ?? "–"} → ${n[k] ?? "–"}`);
  const cal = (r: Json) => `${r.nutrition?.calories ?? r.variants?.[0]?.nutrition?.calories ?? "–"} cal`;
  const vis = (r: Json) => (r.sourceOnly ? ", hidden part" : "");
  const compare = (olds: Json[], news: Json[], add: string, rem: string, pan: string, isItems: boolean) => {
    const oldById = new Map(olds.map(i => [i.id, i])), newById = new Map(news.map(i => [i.id, i]));
    for (const it of news) {
      const old = oldById.get(it.id);
      if (!old) { changes[add].push(`${it.name} (${it.categories?.[0] ?? "–"}, ${cal(it)}${vis(it)}) [${it.id}]`); continue; }
      if (isItems) {
        if (old.name !== it.name) changes.renamed.push(`${old.name} → ${it.name}`);
        if (old.categories?.[0] !== it.categories?.[0]) changes.moved.push(`${it.name}: ${old.categories?.[0]} → ${it.categories?.[0]}`);
        if (Boolean(old.sourceOnly) !== Boolean(it.sourceOnly)) changes[it.sourceOnly ? "hidden" : "shown"].push(`${it.name} [${it.id}]`);
      }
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
    }
    for (const old of olds) if (!newById.has(old.id)) changes[rem].push(`${old.name} (${old.categories?.[0] ?? "–"}${vis(old)}) [${old.id}]`);
  };
  compare(before.items, items, "added", "removed", "panels", true);
  compare(before.ingredients, generated.ingredients, "ingredientsAdded", "ingredientsRemoved", "ingredientPanels", false);

  // ---- 4. Score and needs-review.
  const shown = items.filter(i => !i.sourceOnly);
  const rows = shown.flatMap(i => (i.variants?.length ? i.variants : [i]).map((v: Json) => ({ completeness: completeness(v.nutrition) })));
  const score = scoreOf(rows);
  const unresolved = (unresolvedOutput as Json).records as Json[];
  const unresolvedShown = unresolved.filter(r => shown.some(i => i.id === r.standardizedRecordId));
  const matches = matchReview ? {
    added: matchReview.added.map(r => `${r.names.join(" / ")} [${r.menuRecordId}, ${r.recordType}]: ${r.status}${r.nutritionRows.length ? ` → nutrition row ${r.nutritionRows.join(", ")}` : ""}`),
    removed: matchReview.removed.map(r => `${r.names.join(" / ") || r.menuRecordId} [${r.menuRecordId}, ${r.recordType}]`),
    drift: matchReview.drift.map(r => `${r.names.join(" / ")} [${r.menuRecordId}]: August ${r.before}, now ${r.now}`),
  } : { added: [], removed: [], drift: [] };
  const newShown = shown.filter(i => changes.added.some(a => a.endsWith(`[${i.id}]`)));
  const withoutImage = newShown.map(i => `${i.name} [${i.id}]${i.image ? " (Chick-fil-A photo URL only)" : ""}`);

  const result = { restaurant: cfg.id, generatedAt: new Date().toISOString(), evidence: evidenceDir, menuRetrievedAt: capturedAt,
    score: { ...score, shownItems: shown.length, records: items.length, sizes: rows.length, ingredients: generated.ingredients.length, unresolved: unresolved.length },
    datasetSha256: createHash("sha256").update(generatedText).digest("hex"), changes, matches, groupIdsRemapped: Object.fromEntries(remapped), newItemsNeedingImages: withoutImage, checks: { builtIn } };
  const out = resolve(dir, isPrevious ? "trial/parity" : "trial");
  mkdirSync(out, { recursive: true });
  writeFileSync(resolve(out, "result.json"), JSON.stringify(result, null, 2) + "\n");
  const list = (xs: string[]) => xs.length ? xs.map(x => `- ${x}`) : ["- none"];
  const cats = [...new Set(shown.map(i => i.categories[0]))];
  const md = [
    `# Chick-fil-A trial import`, "",
    `Source: Chick-fil-A ordering menu + ordering nutrition feed (location 04094) and chick-fil-a.com nutrition table, read ${capturedAt.slice(0, 10)}.`, "",
    `## Score`, "",
    `- ${shown.length} menu items shown (${items.length} records incl. sizes, meal parts and hidden parts) in ${rows.length} sizes: ${score.full} full panel, ${score.partial} partial, ${score["calories-only"]} calories only, ${score.none} none. ${generated.ingredients.length} ingredients.`,
    ...cats.map(c => `  - ${c}: ${shown.filter(i => i.categories[0] === c).length}`), "",
    `## Rules`, "", `- ${cfg.sourceRule}`, `- ${cfg.ids}`, `- ${cfg.reader}`, `- ${cfg.customizations}`, `- ${cfg.reviewed.shareables.note}`, "",
    `## Changes against the previous import (${before.items.length} records, ${before.ingredients.length} ingredients)`, "",
    `### New records (${changes.added.length})`, "", ...list(changes.added), "",
    `### Gone records (${changes.removed.length})`, "", ...list(changes.removed), "",
    `### Renamed (${changes.renamed.length})`, "", ...list(changes.renamed), "",
    `### Moved section (${changes.moved.length})`, "", ...list(changes.moved), "",
    `### Now shown on the menu (${changes.shown.length})`, "", ...list(changes.shown), "",
    `### Now hidden (${changes.hidden.length})`, "", ...list(changes.hidden), "",
    `### Nutrition or sizes changed (${changes.panels.length})`, "", ...list(changes.panels), "",
    `### Ingredients new (${changes.ingredientsAdded.length})`, "", ...list(changes.ingredientsAdded), "",
    `### Ingredients gone (${changes.ingredientsRemoved.length})`, "", ...list(changes.ingredientsRemoved), "",
    `### Ingredient nutrition changed (${changes.ingredientPanels.length})`, "", ...list(changes.ingredientPanels), "",
    `## Match decisions (nutrition table rows vs menu records)`, "",
    `### New records matched by the August rules (${matches.added.length})`, "", ...list(matches.added), "",
    `### Previous decisions that changed (${matches.drift.length})`, "", ...list(matches.drift), "",
    `### Records gone since the previous capture (${matches.removed.length})`, "", ...list(matches.removed), "",
    `## Nutrition overrides (${overrides.length})`, "", ...list(overrides), "",
    `## Names kept (${keptNames.length})`, "", ...list(keptNames), "",
    `## Group ids kept stable (${remapped.length} of Chick-fil-A's renumbered groups)`, "",
    `Chick-fil-A renumbered its item groups and reused old numbers for other items, so each group was matched back to its August id (same members/name/section; full list in result.json groupIdsRemapped and evidence/group-ids.json). Groups that are new get Chick-fil-A's number, with an r2 suffix when that number belonged to another item before.`, "",
    `## New menu items needing images (${withoutImage.length})`, "", ...list(withoutImage), "",
    `## Shown items without a safe nutrition match (${unresolvedShown.length})`, "", ...list(unresolvedShown.map(r => `${r.names?.[0] ?? r.standardizedRecordId} [${r.standardizedRecordId}]: ${r.reason}`)), "",
    `## Checks`, "", `- Built-in: ${builtIn.length ? builtIn.join("; ") : "all pass"}.`, "",
  ];
  writeFileSync(resolve(out, "review.md"), md.join("\n") + "\n");
  if (builtIn.length) { console.error("Errors:\n" + builtIn.slice(0, 40).join("\n")); process.exit(1); }
  if (!isPrevious) {
    writeFileSync(resolve(out, "restaurant.json"), generatedText);
    writeFileSync(resolve(out, "unresolved.json"), `${JSON.stringify(unresolvedOutput, null, 2)}\n`);
    if (matchReview && process.argv.includes("--accept-matches")) {
      writeFileSync(resolve(evidenceDir, "match-analysis.json"), `${JSON.stringify(matchReview.analysis, null, 2)}\n`);
      writeFileSync(resolve(evidenceDir, "group-ids.json"), `${JSON.stringify({ note: "Chick-fil-A itemGroupId in this capture -> stable id the app uses (see stableGroupIds in scripts/importers/chick-fil-a.ts)", groups: groupIds }, null, 2)}\n`);
      console.log(`saved reviewed match decisions to ${evidenceDir}/match-analysis.json`);
    }
  }
  console.log(`shown ${shown.length} (${items.length} records, ${rows.length} sizes; full ${score.full}, partial ${score.partial}, calories-only ${score["calories-only"]}, none ${score.none}); ingredients ${generated.ingredients.length}; unresolved ${unresolved.length}`);
  console.log(isPrevious ? "parity: the committed raw/ capture reproduces the committed Chick-fil-A dataset byte for byte"
    : `vs previous import: +${changes.added.length} new, -${changes.removed.length} gone, ${changes.renamed.length} renamed, ${changes.panels.length} panel changes; matches: ${matches.added.length} new, ${matches.drift.length} changed${existsSync(resolve(evidenceDir, "match-analysis.json")) ? " (capture has its own reviewed match-analysis.json)" : ""}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
