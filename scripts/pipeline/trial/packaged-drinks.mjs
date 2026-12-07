// Packaged drinks (bottles, cans) from data/packaged-drinks.json: the maker's own label, shared by every
// restaurant that resells them. A restaurant's import config lists them as
//   "packagedDrinks": [{ "code": "F_COKE", "ref": "coca-cola-original", "sizes": { "<store size code>": "20oz-bottle" } }]
// and drinkVersions() turns each into versions sized to the container as sold (the whole bottle).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { NUTRIENTS, known, label, round2 } from "./import-core.mjs";

let cache;
export function packagedDrinks(path = resolve("data/packaged-drinks.json")) {
  cache ??= JSON.parse(readFileSync(path, "utf8"));
  return cache;
}

// One container of a product: the label as printed when it is for that container, else scaled by volume (calculated).
export function packagedDrink(ref, containerId, db = packagedDrinks()) {
  const product = db.products[ref], container = db.containers[containerId];
  if (!product) throw new Error(`packaged drinks: no product "${ref}"`);
  if (!container) throw new Error(`packaged drinks: no container "${containerId}"`);
  const k = container.flOz / product.serving.flOz;
  const exact = Math.abs(k - 1) < 1e-9;
  // A scaled label is rounded once at the end, the way a printed label would be (FDA rounding).
  const ROUND = { calories: label.calories, totalFat: label.fat, satFat: label.fat, transFat: label.fat, sodium: label.sodium, cholesterol: label.cholesterol };
  const n = Object.fromEntries(NUTRIENTS.map(x => {
    if (!known(product.nutrition[x])) return [x, null];
    const v = product.nutrition[x] * k;
    return [x, exact ? product.nutrition[x] : (ROUND[x] ?? label.gram)(v)];
  }));
  const servings = exact ? "" : `, x ${round2(k)} for the ${container.label} (${container.flOz} fl oz)`;
  return {
    n, method: exact ? "published" : "calculated", url: product.source.url, retrievedAt: product.source.retrievedAt,
    from: `${product.maker}: ${product.name} label, ${product.serving.text}${servings}`,
    container, product,
  };
}

// Versions for a store product, in the store's size order. sizeOf(variantCode) gives the store's size code.
export function drinkVersions(entry, variantCodes, sizeOf, labelOf) {
  return variantCodes.map(code => {
    const containerId = entry.sizes[sizeOf(code)];
    if (!containerId) throw new Error(`packaged drinks: ${entry.code} ${code} has no container for size ${sizeOf(code)}`);
    const d = packagedDrink(entry.ref, containerId);
    return { label: labelOf ? labelOf(code, d) : d.container.label, code, n: d.n, from: d.from, method: d.method, url: d.url, retrievedAt: d.retrievedAt, tabs: [] };
  });
}
