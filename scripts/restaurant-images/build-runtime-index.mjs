// The iOS app ships only what it needs to find a photo: restaurant, role, id, name and the
// file's hash. ios-approved.json keeps the full record (generator, evidence, sizes) for review.
// Run after changing ios-approved.json: `npm run images:index`. tests/restaurantImageIndex.test.mjs
// fails when the two drift apart.
import { readFileSync, writeFileSync } from "node:fs";

export const ROLES = ["product", "variant", "ingredient", "builder", "category", "logo"];

export function buildRuntimeIndex(manifest) {
  const restaurants = {};
  for (const a of manifest.assets) {
    const file = `/restaurants/${a.restaurant}/imported/${a.sha256}.webp`;
    // Hash only when the path follows the usual layout; anything else keeps its full path.
    const ref = a.path === file ? a.sha256 : a.path;
    // Names are only read for products and ingredients (partPhotos matches parts by name).
    const name = a.role === "product" || a.role === "ingredient" ? a.targetName : "";
    (restaurants[a.restaurant] ??= []).push([ROLES.indexOf(a.role), a.targetId, name, ref]);
  }
  return { version: 1, roles: ROLES, restaurants };
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop());
if (isMain) {
  const manifest = JSON.parse(readFileSync("data/restaurant-images/ios-approved.json", "utf8"));
  const out = JSON.stringify(buildRuntimeIndex(manifest)) + "\n";
  writeFileSync("data/restaurant-images/ios-runtime.json", out);
  console.log(`ios-runtime.json: ${manifest.assets.length} photos, ${(out.length / 1e6).toFixed(2)} MB`);
}
