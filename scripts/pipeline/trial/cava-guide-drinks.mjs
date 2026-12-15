// Add the drinks CAVA prints in its Nutrition and Allergen Guide but that its Paramus ordering menu (the store the CAVA
// import sampled) did not list. CAVA came from the older importer, so it has no staging config: this edits the app's staged
// CAVA entry in place, with the same shape as its other drinks. Numbers are read from the live PDF, never typed here.
// Usage: node scripts/pipeline/trial/cava-guide-drinks.mjs <app checkout>      (safe to run again; publishes nothing)
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { bytes } from "../../freshness/lib.mjs";
import { rows, URL } from "../../freshness/live/cava.mjs";

// Kids (12 oz) cups are left out, as for CAVA's other drinks.
const DRINKS = [
  { name: "Sweet Tea", guide: "Sweet Tea", sizes: true, recipe: "Sweetened iced black tea." },
  { name: "Diet Fountain Soda", guide: "Maine Root Diet Soda (Fountain)", sizes: true, recipe: "Maine Root diet fountain soda; restaurant-published generic reference" },
  { name: "Bottled Soda", guide: "Maine Root Soda (Bottled)", recipe: "Bottled Maine Root soda; restaurant-published generic reference" },
  { name: "Spindrift Grapefruit", guide: "Spindrift Grapefruit", recipe: "Sparkling grapefruit water." },
  { name: "Spindrift Raspberry Lime", guide: "Spindrift Raspberry Lime", recipe: "Sparkling raspberry lime water." },
];
const SIZES = [["small", "Small", 16], ["large", "Large", 22]];

const app = process.argv[2];
if (!app) throw new Error("give the app checkout");
const path = join(app, "tests/fixtures/first-launch/staged-preview.json");
const staged = JSON.parse(readFileSync(path, "utf8"));
const cava = staged.restaurants.find(r => r.entry.id === "cava");
const guide = await rows(), sha256 = createHash("sha256").update((await bytes(URL)).buf).digest("hex"), retrievedAt = new Date().toISOString();
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const squash = s => s.replace(/\s+/g, "").toLowerCase();
const sourceId = `cava:${slug(URL.replace("https://", ""))}`;

function panel(printed) {
  const hits = guide.map((g, i) => [g, i + 1]).filter(([g]) => g.section === "DRINKS" && squash(g.name) === squash(printed));
  if (hits.length !== 1) throw new Error(`${printed}: ${hits.length} rows in the guide`);
  const [{ nutrition: n }, row] = hits[0];
  return { row, nutrition: { calories: n.calories, protein: n.protein, carbs: n.carbs, totalFat: n.totalFat, satFat: n.satFat, transFat: n.transFat, cholesterol: n.cholesterol, sodium: n.sodium, fiber: n.fiber, sugars: n.sugars } };
}
const source = ({ itemId, recipe, variant, row, serving }) => {
  const locator = `page 3 · table 1 · row ${row}`;
  return { menu: { tags: [], pins: [] }, generated: {
    provider: "CAVA",
    menu: { itemIds: [itemId], role: "standalone_product", scope: URL, fixedDefault: true, defaultRecipe: [recipe], defaultVariant: variant },
    nutrition: { method: "published", sourceId, extractionId: `${sourceId}#${locator}`, url: URL, locator, retrievedAt, sha256, serving, verification: "official_guide_row", policy: "standard-default-v2" },
    image: { status: "missing", reason: "No photo recorded for this drink", fallback: "/logo.svg" },
  } };
};
const put = (list, value) => { const at = list.findIndex(v => v.id === value.id); if (at < 0) list.push(value); else list[at] = value; };

for (const d of DRINKS) {
  const id = `cava-${slug(d.name)}`, itemId = `guide:${slug(d.guide)}`;
  const variants = d.sizes && SIZES.map(([key, size, oz]) => {
    const label = `${size} (${oz} oz, without ice)`, p = panel(`${d.guide} - ${size} (${oz} oz)`);
    return { id: `${id}-${slug(label)}`, label, categories: ["Drinks"], nutrition: p.nutrition, source: source({ itemId: key, recipe: d.recipe, variant: label, row: p.row, serving: `${oz} oz` }), image: "/logo.svg" };
  });
  const main = d.sizes ? variants.at(-1) : null, p = main ? null : panel(d.guide);
  put(cava.menu.items, {
    id, name: d.name,
    importClassification: { capabilities: d.sizes ? ["standard", "variant"] : ["standard"], availability: { kind: "permanent" }, nutrition: "official" },
    image: "/logo.svg", category: "Drinks", categories: ["Drinks"], servingType: "single",
    nutrition: { ...(main ?? p).nutrition }, defaultOrder: 0,
    source: main
      ? { ...main.source, generated: { ...main.source.generated, menu: { ...main.source.generated.menu, itemIds: [itemId] } } }
      : source({ itemId, recipe: d.recipe, variant: `Complete unmodified ${d.name}`, row: p.row, serving: null }),
    ...(main ? { variants, defaultVariantId: main.id } : {}),
  });
  if (!cava.menu.experience.standardItemIds.includes(id)) cava.menu.experience.standardItemIds.push(id);
  put(cava.registry.entries, { id, kind: "item", keys: [`src:${itemId}`, `name:drinks/${d.name.toLowerCase()}`] });
  for (const [i, v] of (variants || []).entries()) put(cava.registry.entries, { id: v.id, kind: "variant", keys: [`${id}/variant-source:${SIZES[i][0]}`, `${id}/variant:${slug(v.label).replace(/-/g, " ")}`] });
  for (const v of variants || [{ label: "one size", nutrition: p.nutrition }]) console.log(`${d.name}, ${v.label}: ${v.nutrition.calories} cal, ${v.nutrition.protein} g protein, ${v.nutrition.carbs} g carbs, ${v.nutrition.totalFat} g fat, ${v.nutrition.sugars} g sugar, ${v.nutrition.sodium} mg sodium`);
}
cava.entry.lastUpdated = retrievedAt;
cava.reviewSha256 = createHash("sha256").update(JSON.stringify(cava.menu.items)).digest("hex");
writeFileSync(path, JSON.stringify(staged, null, 2) + "\n");
console.log(`CAVA: ${cava.menu.items.length} items staged`);
