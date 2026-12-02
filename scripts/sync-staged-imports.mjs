#!/usr/bin/env node
// Copy the latest staged restaurant imports from the data-pipeline checkout
// into this iOS checkout so they can be tested in the app without publishing.
//
//   npm run ios:sync-staged                       uses ../macro-maxxer-data
//   npm run ios:sync-staged -- --from <path>      another pipeline checkout
//   npm run ios:sync-staged -- --check            show what would change
//
// Only data moves: the staged catalog, its brand marks and imported images.
// Code stays on this branch. Staged restaurants appear only under
// `npm run dev:ios:staged` (and `npm run ios:live` while it runs); bundled
// and production builds read the empty published catalog.
import { createHash } from "node:crypto";
import { cpSync, existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const args = process.argv.slice(2);
const fromIndex = args.indexOf("--from");
const source = path.resolve(fromIndex >= 0 ? args[fromIndex + 1] : path.join(root, "..", "macro-maxxer-data"));
const check = args.includes("--check");

const CATALOG = "tests/fixtures/first-launch/staged-preview.json";
const FILES = [CATALOG, "tests/fixtures/first-launch/unverified-cava-preview.json", "data/restaurant-logos.json", "data/restaurant-images/review.json"];

if (!existsSync(path.join(source, CATALOG))) {
  console.error(`! No staged catalog at ${path.join(source, CATALOG)}. Pass --from <pipeline checkout>.`);
  process.exit(1);
}
const catalog = JSON.parse(readFileSync(path.join(source, CATALOG), "utf8"));
const ids = catalog.restaurants.map((restaurant) => restaurant.entry.id);
const dirs = ids.map((id) => `public/restaurants/${id}`).filter((dir) => existsSync(path.join(source, dir)));

const digest = (file) => existsSync(file) ? createHash("sha256").update(readFileSync(file)).digest("hex") : null;
const walk = (dir) => readdirSync(dir).flatMap((name) => {
  const full = path.join(dir, name);
  return statSync(full).isDirectory() ? walk(full) : [full];
});
const changes = [...FILES, ...dirs.flatMap((dir) => walk(path.join(source, dir)).map((file) => path.relative(source, file)))]
  .filter((file) => existsSync(path.join(source, file)) && digest(path.join(source, file)) !== digest(path.join(root, file)));

console.log(`Staged restaurants in ${path.relative(root, source) || source}: ${ids.join(", ") || "none"}`);
if (!changes.length) { console.log("✓ Already up to date."); process.exit(0); }
for (const file of changes) console.log(`${check ? "would update" : "update"} ${file}`);
if (check) process.exit(0);
for (const file of changes) cpSync(path.join(source, file), path.join(root, file), { recursive: true });
console.log(`\n✓ Synced ${changes.length} file(s). Restart npm run dev:ios:staged if it is running.`);
console.log("  If the pipeline changed shared code (lib/ordering, types), port it separately: this copies data only.");
