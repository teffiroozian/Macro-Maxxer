// Add CAVA's winter 2026-27 menu (nationwide since 2026-12-14) to the app's staged CAVA entry. CAVA came from the older
// importer and has no staging config, so this edits that entry in place, like cava-guide-drinks.mjs.
//   Items:  Harissa Chicken Power Bowl, Spicy Lamb + Sweet Potato, Glazed Salmon + Rice, Garlic Ranch Pita Chips.
//   Parts:  Roasted White Sweet Potatoes (full, half, kids main) and Urfa Tahini Caesar, in every build-your-own.
//   Fixes:  Pita Crisps topping (the old guide printed 11 g fat for 70 calories; this one prints 4.5 g), Steak + Harissa.
// Every number is read from CAVA's live winter Nutrition and Allergen Guide, never typed here. Recipes: CAVA's press release.
// Usage: node scripts/pipeline/trial/cava-guide-winter.mjs <app checkout>      (safe to run again; publishes nothing)
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { bytes } from "../../freshness/lib.mjs";
import { rows, URL as GUIDE } from "../../freshness/live/cava.mjs";

const RELEASE = "https://www.businesswire.com/news/home/20261214348664/en/The-Fans-Have-Spoken-CAVA-Brings-Back-Its-Most-Requested-Fan-Favorites";
const POTATO = "Roasted White Sweet Potatoes", URFA = "Urfa Tahini Caesar";
// parts: [app part name, portion]; "half" mains are half of the guide's full row (two halves make one main).
const BOWLS = [
  { name: "Harissa Chicken Power Bowl", guide: /^Harissa Chicken Power Bowl$/i,
    recipe: "Harissa honey chicken, roasted white sweet potatoes, Crazy Feta®, hummus, sumac cabbage slaw, tomato + onion, fiery broccoli, Persian cucumber, avocado, Power Greens, skhug, yogurt dill dressing",
    parts: [["Harissa Honey Chicken", "half"], [POTATO, "half"], ["Crazy Feta®"], ["Traditional Hummus"], ["Avocado"], ["Fiery Broccoli"], ["Sumac Cabbage Slaw"], ["Tomato + Onion"], ["Persian Cucumber"], ["Power Greens"], ["Yogurt Dill"], ["Skhug"]] },
  { name: "Spicy Lamb + Sweet Potato", guide: /^Spicy Lamb \+ Sweet Potato( Bowl)?$/i,
    recipe: "Spicy lamb meatballs, roasted white sweet potatoes, tzatziki, red pepper hummus, sumac cabbage slaw, pickled onions, feta, cucumber, tomato, brown rice, Power Greens, Urfa Tahini Caesar",
    parts: [["Spicy Lamb Meatballs", "half"], [POTATO, "half"], ["Tzatziki"], ["Red Pepper Hummus"], ["Sumac Cabbage Slaw"], ["Pickled Onions"], ["Crumbled Feta"], ["Tomato + Cucumber"], ["Brown Rice"], ["Power Greens"], [URFA]] },
  { name: "Glazed Salmon + Rice", guide: /^Glazed Salmon \+ Rice( Bowl)?$/i, digitalOnly: true,
    recipe: "Glazed salmon, tzatziki, red pepper hummus, sumac cabbage slaw, Persian cucumber, pickled onions, fiery broccoli, feta, saffron basmati rice, spinach, Urfa Tahini Caesar",
    parts: [["Glazed Salmon"], ["Tzatziki"], ["Red Pepper Hummus"], ["Sumac Cabbage Slaw"], ["Persian Cucumber"], ["Pickled Onions"], ["Fiery Broccoli"], ["Crumbled Feta"], ["Saffron Basmati Rice"], ["Spinach"], [URFA]] },
];
const CHIPS = { name: "Garlic Ranch Pita Chips", guide: /^Garlic Ranch Pita Chips$/i, recipe: "Pita chips dusted with Mediterranean-inspired ranch seasoning." };

const app = process.argv[2];
if (!app) throw new Error("give the app checkout");
const path = join(app, "tests/fixtures/first-launch/staged-preview.json");
const staged = JSON.parse(readFileSync(path, "utf8"));
const cava = staged.restaurants.find(r => r.entry.id === "cava"), menu = cava.menu;
const guide = await rows(), hash = v => createHash("sha256").update(v).digest("hex");
const sha256 = hash((await bytes(GUIDE)).buf), retrievedAt = new Date().toISOString();
const slug = s => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const KEYS = ["calories", "totalFat", "satFat", "transFat", "cholesterol", "sodium", "carbs", "fiber", "sugars", "protein"];
const sourceId = `cava:${slug(GUIDE.replace("https://", ""))}`;
const clone = v => JSON.parse(JSON.stringify(v));
const put = (list, value) => { const at = list.findIndex(v => v.id === value.id); if (at < 0) list.push(value); else list[at] = value; };

function printed(section, re) {
  const hits = guide.map((g, i) => ({ g, row: i + 1 })).filter(({ g }) => section.test(g.section) && re.test(g.name.trim()));
  if (hits.length !== 1) throw new Error(`${re}: ${hits.length} rows in the guide`);
  const { g, row } = hits[0];
  return { row, printedName: g.name, n: Object.fromEntries(KEYS.map(k => [k, g.nutrition[k]])) };
}
const scaled = (n, f) => Object.fromEntries(KEYS.map(k => [k, n[k] * f]));
const evidence = (row, factor, method, explanation, estimated = false) => ({ method, estimated,
  ordering: { sourceId: "cava:press-release:2026-12-14", url: RELEASE, retrievedAt, method: "press_release", locator: "winter menu announcement" },
  panel: { sourceId, url: GUIDE, retrievedAt, sha256, method: "official_document", locator: `guide row ${row}` }, factor, explanation });

// ---- Parts.
const potato = printed(/MAINS/, /^Roasted White Sweet Potatoes$/i), kidsPotato = printed(/KIDS/, /^Kids Roasted White Sweet Potatoes$/i), urfa = printed(/DRESSINGS/, /^Urfa Tahini Caesar$/i), crisps = printed(/TOPPINGS/, /^Pita Crisps$/i);
const PART = {
  full: { name: POTATO, category: "Mains", key: "full", n: potato.n, max: 1, ev: evidence(potato.row, 1, "published", "Complete official panel for this named portion.") },
  half: { name: POTATO, category: "Mains", key: "half", n: scaled(potato.n, 0.5), max: 2, ev: evidence(potato.row, 0.5, "explicit_portion", "Complete official panel for this named portion. Half portion follows CAVA's builder: one full portion or two half portions.") },
  kids: { name: POTATO, category: "Mains", key: "kids", n: kidsPotato.n, max: 1, ev: evidence(kidsPotato.row, 1, "published", "Complete official kids panel for this named portion.") },
  urfa: { name: URFA, category: "Dressings", key: "regular", n: urfa.n, max: 1, ev: evidence(urfa.row, 1, "published", "Complete official panel for this named portion.") },
  crisps: { name: "Pita Crisps", category: "Toppings", key: "regular", n: crisps.n, max: 1, ev: evidence(crisps.row, 1, "published", "Complete official panel for this named portion.") },
};
const like = { full: "cava-roasted-vegetables-da45d2b4", half: "cava-roasted-vegetables-3dc176c8", kids: "cava-roasted-vegetables-a1e8756f", urfa: "cava-yogurt-dill-0724d3b2",
  crisps: menu.items.find(i => i.id === "cava-greens-grains-bowl").orderingPlan.groups.find(g => g.id === "toppings").options.find(o => o.label === "Crumbled Feta").itemId };
for (const [k, p] of Object.entries(PART)) {
  const key = hash(`cava|${p.name}|${p.key}`);
  p.id = `cava-${slug(p.name)}-${key.slice(0, 8)}`;
  const record = clone(menu.ingredients.find(i => i.id === like[k]));
  put(menu.ingredients, { ...record, id: p.id, name: p.name, nutrition: p.n });
  put(cava.registry.entries, { id: p.id, kind: "ingredient", keys: [`src:builder-serving:${key}`] });
}
// A new option copies the shape of a neighbour in the same step; only its name, numbers and evidence change.
const SERVINGS = { regular: 1, light: 0.5, half: 0.5, side: 1, extra: 2 };
function option(neighbour, part) {
  const o = clone(neighbour);
  o.id = slug(part.name); o.label = part.name; if (neighbour.itemId) o.itemId = part.id;
  if (o.effect.kind === "add") { o.effect.nutrition = part.n; o.provenance = part.ev; }
  for (const s of o.groups?.find(g => g.id === "serving")?.options ?? []) {
    const f = SERVINGS[s.id];
    if (f === undefined) throw new Error(`unknown portion ${s.id}`);
    s.effect.nutrition = scaled(part.n, f);
    s.provenance = s.id === "regular" ? part.ev : evidence(part.ev.panel.locator.replace("guide row ", ""), f, "fallback_portion_estimate", `${s.label} uses the approved ${f}× fallback for this matched regular serving.`, true);
  }
  return o;
}
const addAfter = (group, find, part) => {
  const at = group.options.findIndex(o => o.label === find);
  if (at < 0) throw new Error(`no ${find} in ${group.id}`);
  const made = option(group.options[at], part), old = group.options.findIndex(o => o.id === made.id);
  if (old < 0) group.options.splice(at + 1, 0, made); else group.options[old] = made;
};
const note = (item, part) => {
  for (const list of [item.orderingPlan.provenance, item.source.generated.nutrition.evidence]) {
    const at = list.findIndex(e => e.panel?.sourceId === sourceId && e.panel.locator === part.ev.panel.locator && e.factor === part.ev.factor);
    if (at < 0) list.push(part.ev); else list[at] = part.ev;
  }
};
for (const id of menu.experience.builderItemIds) {
  const item = menu.items.find(i => i.id === id), groups = item.orderingPlan.groups, group = g => groups.find(x => x.id === g);
  const mains = group("mains");
  if (mains) {
    addAfter(mains.options.find(o => o.id === "full").groups[0], "Roasted Vegetables", PART.full); note(item, PART.full);
    addAfter(mains.options.find(o => o.id === "halves").groups[0], "Roasted Vegetables", PART.half);
  } else { addAfter(group("kids-mains"), "Roasted Vegetables", PART.kids); note(item, PART.kids); }
  addAfter(group("dressings"), "Yogurt Dill", PART.urfa); note(item, PART.urfa);
  addAfter(group("toppings") ?? group("kids-toppings"), "Crumbled Feta", PART.crisps); note(item, PART.crisps);
  const chips = printed(/SIDES/, CHIPS.guide);
  if (group("sides")) addAfter(group("sides"), group("sides").options.some(o => o.label === "Harissa BBQ Pita Chips") ? "Harissa BBQ Pita Chips" : "Classic Pita Chips", { name: CHIPS.name, id: `cava-${slug(CHIPS.name)}`, n: chips.n, ev: evidence(chips.row, 1, "published", "Complete official panel for this named portion.") });
  item.orderingPlan.unavailable = item.orderingPlan.unavailable?.filter(u => u.name !== "Pita Crisps");
  if (item.source.generated.unavailable) item.source.generated.unavailable = item.source.generated.unavailable.filter(u => u.name !== "Pita Crisps");
}
cava.knownGaps = cava.knownGaps.filter(g => !/Pita Crisps$/.test(g.name));

// ---- Items.
const bowl = menu.items.find(i => i.id === "cava-greens-grains-bowl").orderingPlan.groups;
const category = { greens: "Greens", grains: "Grains", "dips-spreads": "Dips + Spreads", mains: "Mains", toppings: "Toppings", dressings: "Dressings" };
function partOf(name, portion) {
  for (const g of bowl) {
    if (!category[g.id]) continue;
    const options = g.id === "mains" ? g.options.find(o => o.id === (portion === "half" ? "halves" : "full")).groups[0].options : g.options;
    const o = options.find(o => o.label === name);
    if (!o) continue;
    const regular = o.groups?.find(x => x.id === "serving")?.options.find(x => x.id === "regular") ?? o;
    return { id: o.id, itemId: o.itemId, n: regular.effect.nutrition, ev: regular.provenance, category: category[g.id] };
  }
  throw new Error(`no part ${name}`);
}
const nutritionOf = n => ({ calories: n.calories, protein: n.protein, carbs: n.carbs, totalFat: n.totalFat, satFat: n.satFat, transFat: n.transFat, cholesterol: n.cholesterol, sodium: n.sodium, fiber: n.fiber, sugars: n.sugars });
function item(d, cat, section) {
  const p = printed(section, d.guide), id = `cava-${slug(d.name)}`;
  const record = { id, name: d.name, importClassification: { capabilities: ["standard"], availability: { kind: "seasonal", note: "CAVA winter menu, from 2026-12-14" }, nutrition: "official" },
    image: "/logo.svg", category: cat, categories: [cat], servingType: "single", nutrition: nutritionOf(p.n), defaultOrder: 0,
    source: { menu: { tags: [], pins: [] }, generated: { provider: "CAVA",
      menu: { itemIds: [`guide:${slug(p.printedName)}`], role: "standalone_product", scope: RELEASE, fixedDefault: true, defaultRecipe: [d.recipe], defaultVariant: `Complete unmodified ${d.name}`, ...(d.digitalOnly ? { ordering: "online and app orders only" } : {}) },
      nutrition: { method: "published", sourceId, extractionId: `${sourceId}#guide row ${p.row}`, url: GUIDE, locator: `guide row ${p.row}`, retrievedAt, sha256, serving: null, verification: "official_guide_row", policy: "standard-default-v2" },
      image: { status: "missing", reason: "No photo recorded for this item", fallback: "/logo.svg" } } } };
  put(cava.registry.entries, { id, kind: "item", keys: [`src:guide:${slug(p.printedName)}`, `name:${cat.toLowerCase()}/${slug(d.name).replace(/-/g, " ")}`] });
  if (!menu.experience.standardItemIds.includes(id)) menu.experience.standardItemIds.push(id);
  return { record, p };
}
for (const d of BOWLS) {
  const { record, p } = item(d, "Bowls", /CURATED BOWLS/);
  // Ingredient edits, as on CAVA's other bowls: a part is editable only while taking every editable part out still leaves
  // nothing below zero, since CAVA prints the bowl and the parts separately.
  const left = { ...p.n }, groups = [], skipped = [], sum = Object.fromEntries(KEYS.map(k => [k, 0]));
  for (const [name, portion] of d.parts) {
    const part = partOf(name, portion);
    for (const k of KEYS) sum[k] += part.n[k];
    if (KEYS.some(k => left[k] - part.n[k] < 0)) { skipped.push(name); continue; }
    for (const k of KEYS) left[k] -= part.n[k];
    groups.push({ id: part.id, label: name, min: 0, max: 2, options: [{ id: part.id, label: name, role: "ingredient", importLevel: 3, max: 2, defaultQuantity: 1,
      effect: { kind: "included", nutrition: part.n }, provenance: { ...part.ev, method: "matched_serving_estimate", estimated: true,
        explanation: `CAVA's recipe lists ${name}. One ${portion === "half" ? "half main portion" : "regular adult builder serving"} is assumed for an addition or removal.` },
      ingredientCategory: part.category, itemId: part.itemId }] });
  }
  const source = hash(record.id).slice(0, 24);
  record.additionalOrderingPlans = [{ id: `cava:catalog:${source}:recipe-edits:${hash(JSON.stringify(groups.map(g => g.id))).slice(0, 16)}`, label: "Customize ingredients", baseNutrition: p.n, groups }];
  put(menu.items, record);
  console.log(`${d.name}: ${KEYS.map(k => `${k} ${p.n[k]} (parts ${Math.round(sum[k] * 10) / 10})`).join(", ")}; not editable: ${skipped.join(", ") || "none"}`);
}
{ const { record, p } = item(CHIPS, "Sides", /SIDES/); put(menu.items, record); console.log(`${CHIPS.name}: ${JSON.stringify(p.n)}`); }
for (const [k, p] of Object.entries(PART)) console.log(`${p.name} (${k}): ${JSON.stringify(p.n)}`);

// Steak + Harissa: the only other printed change since the last guide.
{ const it = menu.items.find(i => i.id === "cava-steak-harissa"), p = printed(/CURATED BOWLS/, /^Steak \+ Harissa Bowl$/i), g = it.source.generated.nutrition;
  console.log(`Steak + Harissa: carbs ${it.nutrition.carbs} -> ${p.n.carbs}, sugar ${it.nutrition.sugars} -> ${p.n.sugars}`);
  it.nutrition = nutritionOf(p.n);
  for (const plan of it.additionalOrderingPlans ?? []) plan.baseNutrition = p.n;
  Object.assign(g, { sourceId, extractionId: `${sourceId}#guide row ${p.row}`, url: GUIDE, locator: `guide row ${p.row}`, retrievedAt, sha256 }); }
cava.entry.nutritionSourceUrl = GUIDE;
cava.entry.lastUpdated = retrievedAt;
cava.reviewSha256 = hash(JSON.stringify(menu.items));
writeFileSync(path, JSON.stringify(staged, null, 2) + "\n");
console.log(`CAVA: ${menu.items.length} items staged`);
