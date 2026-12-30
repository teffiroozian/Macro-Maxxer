// Writes data/restaurant-images/PHOTOS-TO-MAKE.md: every photo the iOS app still needs, for Codex.
// Run: `npm run images:todo` (after a menu update or after adding a photo batch).
// Three kinds, in Tef's order: menu items, sauce/drink parts, ingredients. Names that are
// versions of one thing ("Extra", pump counts, "(add-on)", 2 vs 1) share one photo.
import { writeFileSync } from "node:fs";
import { getAllRestaurants, getRestaurantData } from "@/lib/restaurants";
import { matchFoodIcon, normalizeFoodName } from "@/lib/foodIcons";
import { isPhotoPart, partImage, partNameKey } from "@/lib/partPhotos";
import { getRestaurantImageAssets } from "@/lib/restaurantImages";

const OUT = process.argv[2] ?? "data/restaurant-images/PHOTOS-TO-MAKE.md";
// Parts that keep their icon on purpose.
const KEEP_ICON = new Set(["no sauce", "no bases"]);
const local = (s?: string) => !!s && s.startsWith("/restaurants/");
const foldKey = (n: string) => partNameKey(n).replace(/^(no|light|easy|side of|add) /, "").replace(/(ies|es|s)$/, "");
const ingredientAssets = getRestaurantImageAssets().filter(a => a.role === "ingredient");

type Line = { restaurant: string; name: string; also: string[] };
const groups: Record<"items" | "parts" | "ingredients", Line[]> = { items: [], parts: [], ingredients: [] };
function addFolded(kind: keyof typeof groups, restaurant: string, names: string[]) {
  const byKey = new Map<string, string[]>();
  for (const n of names) byKey.set(foldKey(n), [...(byKey.get(foldKey(n)) ?? []), n]);
  for (const v of byKey.values()) {
    const [name, ...also] = [...new Set(v)].sort((a, b) => a.length - b.length || a.localeCompare(b));
    groups[kind].push({ restaurant, name, also });
  }
}

for (const r of getAllRestaurants()) {
  if (r.isComingSoon) continue;
  const d: any = await getRestaurantData(r.id); if (!d) continue;
  // 1. Menu items shown in the app without their own photo.
  const items = d.items.filter((i: any) => !i.sourceOnly && !local(i.image) && !(i.variants ?? []).some((v: any) => local(v.image)));
  for (const i of items) groups.items.push({ restaurant: r.id, name: i.name, also: [] });
  const ingredients: any[] = d.ingredients ?? [];
  // 2. Sauces, drinks, syrups and other small add-ons on item pages.
  const parts = [...new Set(ingredients.map(i => i.name).filter(isPhotoPart))]
    .filter(n => !KEEP_ICON.has(normalizeFoodName(n)) && !local(partImage(n, r.id)));
  addFolded("parts", r.id, parts);
  // 3. Ingredients (meats, cheeses, veggies, breads) still on a drawn icon.
  const haveIds = new Set(ingredientAssets.filter(a => a.restaurant === r.id).map(a => a.targetId));
  const haveNames = new Set(ingredientAssets.filter(a => a.restaurant === r.id).map(a => partNameKey(a.targetName)));
  const missing = ingredients.filter(i => matchFoodIcon(i.name) && !isPhotoPart(i.name) && !KEEP_ICON.has(normalizeFoodName(i.name))
    && !haveIds.has(i.id) && !haveNames.has(partNameKey(i.name)));
  addFolded("ingredients", r.id, [...new Set(missing.map(i => i.name))]);
}

const total = groups.items.length + groups.parts.length + groups.ingredients.length;
const section = (title: string, what: string, lines: Line[]) => {
  if (!lines.length) return [`## ${title} (0)`, "", "Nothing to make.", ""];
  const by = new Map<string, Line[]>();
  for (const l of lines) by.set(l.restaurant, [...(by.get(l.restaurant) ?? []), l]);
  return [`## ${title} (${lines.length})`, "", what, "",
    ...[...by].flatMap(([rid, ls]) => [`### ${rid} (${ls.length})`, "",
      ...ls.map(l => `- ${l.name}${l.also.length ? `  [also covers: ${l.also.join("; ")}]` : ""}`), ""])];
};
const md = [
  `# Macro Maxxer: photos to make (${total})`, "",
  `Generated ${new Date().toISOString().slice(0, 10)} by \`npm run images:todo\` from the app's own menu data. Don't edit by hand; it is rewritten after every menu update and every photo batch.`, "",
  "## How to make them (for Codex)", "",
  "- Same Design A style as every earlier batch: one photoreal item on a true transparent background, soft studio light from the upper left, soft contact shadow, centered with clear margins, square. No text, logos, badges, plates, hands or props unless the line says so.",
  "- Menu items: the item as the restaurant serves it, using the restaurant's own menu photo only as a reference.",
  "- Sauces and drinks: the restaurant's real cup, packet or bottle shape when it has one, without logos or text. Ingredients: a small natural pile or portion of just that ingredient.",
  "- Save each batch in `macro-maxxer-data/docs/image-import/previews/<batch-name>-design-a/` with `manifest.json` (key `items`; each item has `restaurant` = the id in the `###` heading, `name` exactly as written below, `aliases` = the [also covers] names, `path`, `sha256`, `bytes`) and `images-completed.zip` with the 768 px WebP files.",
  "- A line with [also covers: ...] is ONE photo.",
  "- Then tell Claude the batch name. Claude checks it, adds it to the app and rewrites this file.", "",
  ...section("Menu items", "Items on the menu with no photo yet (usually new or seasonal items).", groups.items),
  ...section("Sauces, drinks and add-ons", "Shown on item pages; one photo per sauce or drink.", groups.parts),
  ...section("Ingredients", "Shown on ingredient rows and in builders.", groups.ingredients),
].join("\n");
writeFileSync(OUT, md);
console.log(`${OUT}: ${total} photos (items ${groups.items.length}, parts ${groups.parts.length}, ingredients ${groups.ingredients.length})`);
