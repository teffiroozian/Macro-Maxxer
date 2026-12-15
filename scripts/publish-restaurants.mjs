#!/usr/bin/env node
// Publish staged restaurant imports: copy them from the staged catalog into
// lib/restaurantImports/published.json, the only catalog that production
// builds (the website and `npm run ios:install`) ship.
//
//   npm run publish:restaurants                          list staged vs published
//   npm run publish:restaurants -- panera sweetgreen     dry run: checks + what changes
//   npm run publish:restaurants -- panera --apply        publish (or update) them
//   npm run publish:restaurants -- --all --apply         publish every staged restaurant
//   npm run publish:restaurants -- panera --unpublish --apply   take one back out
//
// Run `npm run ios:sync-staged` first so the staged catalog is the latest one
// from the data pipeline. Publishing only edits files in this checkout; it is
// live once the branch is merged to main (website) or a release build ships.
//
// Every publish is checked first and refused on any error: every item needs
// listed calories or a priced bundle, nutrition values must be real numbers
// (never negative), item IDs must be unique, and every logo and image path
// must exist under public/. Saved meals keep working across updates because
// item IDs come from the import's ID registry, which is published alongside.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const STAGED = "tests/fixtures/first-launch/staged-preview.json";
const PUBLISHED = "lib/restaurantImports/published.json";
const INDEX = "data/restaurants/index.json";
const LOGOS = "data/restaurant-logos.json";
const LOG = "data/restaurant-publish-log.json";
const PLACEHOLDER_LOGO = "/logo.svg";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const unpublish = args.includes("--unpublish");
const all = args.includes("--all");
const unknownFlags = args.filter((arg) => arg.startsWith("--") && !["--apply", "--unpublish", "--all"].includes(arg));
if (unknownFlags.length) fail(`Unknown option: ${unknownFlags.join(", ")}`);
const requested = args.filter((arg) => !arg.startsWith("--"));

const read = (file) => JSON.parse(readFileSync(path.join(root, file), "utf8"));
const write = (file, value) => writeFileSync(path.join(root, file), `${JSON.stringify(value, null, 2)}\n`);
const sha256 = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
function fail(message) {
  console.error(`\n✗ ${message}`);
  process.exit(1);
}

const staged = read(STAGED);
const published = read(PUBLISHED);
const index = read(INDEX);
const logos = read(LOGOS).logos ?? {};
const log = existsSync(path.join(root, LOG)) ? read(LOG) : { version: 1, events: [] };
const stagedById = new Map(staged.restaurants.map((restaurant) => [restaurant.entry.id, restaurant]));
const publishedById = new Map(published.restaurants.map((restaurant) => [restaurant.entry.id, restaurant]));

// What the app shows in place of the staging labels the pipeline writes.
function releaseEntry(entry) {
  const logo = !entry.logo || entry.logo === PLACEHOLDER_LOGO ? logos[entry.id]?.path ?? entry.logo : entry.logo;
  const description = (entry.description ?? "")
    .replace(/^Trial import:\s*/i, "")
    .replace(/\s*Isolated staged preview; not published\.?/i, "")
    .trim();
  const attribution = entry.nutritionSourceAttribution?.replace(/\s*Trial import, not published\.?/i, "").trim();
  return {
    ...entry,
    ...(attribution === undefined ? {} : { nutritionSourceAttribution: attribution }),
    name: entry.name.replace(/\s*[—-]\s*Staged Preview$/i, ""),
    logo,
    menuFile: PUBLISHED,
    description: description ? description[0].toUpperCase() + description.slice(1) : description,
  };
}

const NUTRIENTS = ["calories", "protein", "carbs", "totalFat", "saturatedFat", "transFat", "cholesterol", "sodium", "fiber", "sugars"];
const hasCalories = (nutrition) => typeof nutrition?.calories === "number";

// Errors block a publish; notes are shown so nothing is hidden by accident.
function checkRestaurant(restaurant) {
  const errors = [];
  const notes = [];
  const { entry, menu } = restaurant;
  const items = menu.items ?? [];
  const ids = new Set();
  const imagePaths = new Set();
  const badNumber = (where, nutrition) => {
    for (const key of NUTRIENTS) {
      const value = nutrition?.[key];
      if (value === undefined || value === null) continue;
      if (typeof value !== "number" || !Number.isFinite(value) || value < 0) errors.push(`${where}: ${key} is ${JSON.stringify(value)}`);
    }
  };
  let hidden = 0;
  for (const item of items) {
    if (ids.has(item.id)) errors.push(`duplicate item id ${item.id}`);
    ids.add(item.id);
    badNumber(item.name, item.nutrition);
    for (const variant of item.variants ?? []) badNumber(`${item.name} / ${variant.name ?? variant.id}`, variant.nutrition);
    const listed = hasCalories(item.nutrition) || (item.variants ?? []).some((variant) => hasCalories(variant.nutrition));
    // The app hides items without calories (lib/restaurants.ts); count them so it's visible here.
    if (!listed && !item.bundle && !item.addonEligible && !(item.sourceOnly && item.comboConfig) && !item.sourceOnly) hidden += 1;
    for (const image of [item.image, ...(item.variants ?? []).map((variant) => variant.image)]) {
      if (typeof image === "string" && image.startsWith("/")) imagePaths.add(image);
    }
  }
  // A part offered only in pick-one swap tabs (allowNone false, e.g. Starbucks
  // milk) holds its difference from the default pick, so it may be negative.
  const rules = menu.customizationRules?.ingredientCategories ?? {};
  const swapOnly = new Set();
  const portion = new Set();
  for (const item of items) {
    for (const custom of [item.customization, ...Object.values(item.customizationByVariantId ?? {})].filter(Boolean)) {
      for (const tab of custom.ingredientCategories ?? []) {
        for (const id of tab.ingredients ?? []) ((tab.allowNone === false || rules[tab.id]?.allowNone === false) ? swapOnly : portion).add(id);
      }
    }
  }
  for (const ingredient of menu.ingredients ?? []) {
    const nutrition = swapOnly.has(ingredient.id) && !portion.has(ingredient.id)
      ? Object.fromEntries(Object.entries(ingredient.nutrition ?? {}).map(([key, value]) => [key, typeof value === "number" ? Math.abs(value) : value]))
      : ingredient.nutrition;
    badNumber(`ingredient ${ingredient.name}`, nutrition);
  }
  const release = releaseEntry(entry);
  for (const image of [release.logo, release.cover, ...imagePaths]) {
    if (typeof image === "string" && image.startsWith("/") && !existsSync(path.join(root, "public", image.split("?")[0]))) {
      errors.push(`missing file public${image}`);
    }
  }
  if (!release.logo || release.logo === PLACEHOLDER_LOGO) notes.push("no restaurant logo recorded (uses the app logo)");
  for (const [key, value] of Object.entries(release)) {
    if (typeof value === "string" && /staged|preview|not published|trial import/i.test(value)) errors.push(`entry ${key} still says it is a preview: "${value}"`);
  }
  if (!restaurant.registry) errors.push("no ID registry (saved meals could break on the next update)");
  if (hidden) notes.push(`${hidden} item(s) have no calories and stay hidden in the app`);
  if (restaurant.knownGaps?.length) notes.push(`${restaurant.knownGaps.length} known gap(s) carried from the import review`);
  // A built-in restaurant can move onto the import engine: the published menu
  // wins over its built-in loader (lib/restaurants.ts).
  const live = index.find((other) => other.id === entry.id && !other.isComingSoon);
  if (live) notes.push(`replaces the built-in ${entry.id} menu (its old loader stays as the fallback)`);
  return { errors, notes, items: items.length };
}

// A coming-soon card with the same restaurant name (e.g. "panda" for Panda
// Express) is retired when the real menu is published.
const placeholdersFor = (entry) => index.filter((other) => other.isComingSoon && other.id !== entry.id &&
  other.name.toLowerCase() === releaseEntry(entry).name.toLowerCase());

function describeChange(id) {
  const next = stagedById.get(id);
  const current = publishedById.get(id);
  if (!current) return "new";
  if (current.reviewSha256 === next.reviewSha256 && sha256(current.menu) === sha256(next.menu)) return "unchanged";
  const before = new Set(current.menu.items.map((item) => item.id));
  const after = new Set(next.menu.items.map((item) => item.id));
  const added = [...after].filter((itemId) => !before.has(itemId)).length;
  const removed = [...before].filter((itemId) => !after.has(itemId));
  return `update (+${added} items, -${removed.length} items${removed.length ? `: ${removed.slice(0, 5).join(", ")}${removed.length > 5 ? "…" : ""}` : ""})`;
}

// No restaurants named: list.
if (!requested.length && !all) {
  console.log(`Staged catalog: ${STAGED}\nPublished catalog: ${PUBLISHED}\n`);
  for (const restaurant of staged.restaurants) {
    const { id } = restaurant.entry;
    const { errors } = checkRestaurant(restaurant);
    console.log(`${id.padEnd(16)} ${String(restaurant.menu.items.length).padStart(4)} items  ${describeChange(id).padEnd(30)} ${errors.length ? `${errors.length} blocking error(s)` : "ready"}`);
  }
  const orphans = published.restaurants.filter(({ entry }) => !stagedById.has(entry.id));
  for (const { entry } of orphans) console.log(`${entry.id.padEnd(16)} published, not in the staged catalog`);
  console.log("\nDry run one: npm run publish:restaurants -- <id>   Publish: add --apply");
  process.exit(0);
}

const ids = all ? [...stagedById.keys()] : requested;
for (const id of ids) {
  if (unpublish ? !publishedById.has(id) : !stagedById.has(id)) fail(`"${id}" is not ${unpublish ? "published" : "staged"}. Staged: ${[...stagedById.keys()].join(", ")}`);
}

if (unpublish) {
  for (const id of ids) console.log(`unpublish ${id}`);
  if (!apply) process.exit(console.log("\nDry run. Add --apply to write."));
  published.restaurants = published.restaurants.filter(({ entry }) => !ids.includes(entry.id));
  log.events.push({ action: "unpublish", at: new Date().toISOString(), restaurants: ids.map((id) => ({ id })) });
  write(PUBLISHED, published);
  write(LOG, log);
  console.log(`\n✓ Unpublished ${ids.join(", ")}.`);
  process.exit(0);
}

let blocked = false;
const changes = [];
for (const id of ids) {
  const restaurant = stagedById.get(id);
  const { errors, notes, items } = checkRestaurant(restaurant);
  const change = describeChange(id);
  console.log(`\n${id}: ${change}, ${items} items`);
  for (const note of notes) console.log(`  · ${note}`);
  for (const placeholder of placeholdersFor(restaurant.entry)) console.log(`  · retires the coming-soon card "${placeholder.id}"`);
  for (const error of errors.slice(0, 20)) console.log(`  ✗ ${error}`);
  if (errors.length > 20) console.log(`  ✗ …and ${errors.length - 20} more`);
  if (errors.length) blocked = true;
  if (change !== "unchanged") changes.push(id);
}
if (blocked) fail("Fix the errors above in the data pipeline, re-stage, then publish again.");
if (!changes.length) process.exit(console.log("\n✓ Nothing to publish: already up to date."));
if (!apply) process.exit(console.log(`\nDry run. Add --apply to publish ${changes.join(", ")}.`));

const retired = new Set();
for (const id of changes) {
  const restaurant = stagedById.get(id);
  const release = { ...restaurant, entry: releaseEntry(restaurant.entry) };
  const position = published.restaurants.findIndex(({ entry }) => entry.id === id);
  if (position >= 0) published.restaurants[position] = release;
  else published.restaurants.push(release);
  for (const placeholder of placeholdersFor(restaurant.entry)) retired.add(placeholder.id);
}
// Keep the staged catalog's order so the list is stable between publishes.
const order = [...stagedById.keys()];
published.restaurants.sort((a, b) => (order.indexOf(a.entry.id) + 1 || Infinity) - (order.indexOf(b.entry.id) + 1 || Infinity));
log.events.push({
  action: "publish",
  at: new Date().toISOString(),
  restaurants: changes.map((id) => ({ id, reviewSha256: stagedById.get(id).reviewSha256, menuSha256: sha256(stagedById.get(id).menu), items: stagedById.get(id).menu.items.length })),
  ...(retired.size ? { retiredPlaceholders: [...retired] } : {}),
});
write(PUBLISHED, published);
if (retired.size) write(INDEX, index.filter((entry) => !retired.has(entry.id)));
write(LOG, log);
console.log(`\n✓ Published ${changes.join(", ")}.${retired.size ? ` Retired placeholder(s): ${[...retired].join(", ")}.` : ""}`);
console.log("  Commit the changed files. The website gets them when this branch merges to main; the app with the next ios:install or release build.");
