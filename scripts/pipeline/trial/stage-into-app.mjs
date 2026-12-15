// Put re-imported restaurants into an app checkout's staged preview (only those entries; the rest stays as it is).
// Usage: node scripts/pipeline/trial/stage-into-app.mjs <app checkout> <restaurant id> [...]
// Publishes nothing: `npm run publish:restaurants` in the app checkout does that, after Tef's OK.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { applyBrand } from "./brand.mjs";

const [app, ...ids] = process.argv.slice(2);
const path = join(app, "tests/fixtures/first-launch/staged-preview.json");
const staged = JSON.parse(readFileSync(path, "utf8"));
for (const id of ids) {
  const next = applyBrand(JSON.parse(readFileSync(`data/restaurants/staging/${id}/trial/app-preview.json`, "utf8")));
  const at = staged.restaurants.findIndex(r => r.entry.id === id);
  if (at < 0) staged.restaurants.push(next); else staged.restaurants[at] = next;
  console.log(`${id}: ${next.menu.items.length} items staged`);
}
writeFileSync(path, JSON.stringify(staged, null, 2) + "\n");
