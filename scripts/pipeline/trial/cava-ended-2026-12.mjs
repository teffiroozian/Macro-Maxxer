// Take the two items CAVA stopped selling with its winter menu out of the app's staged CAVA entry: Braised Lamb (a main
// in every builder) and Harissa BBQ Pita Chips (an item and a side). Both are missing from the winter 2026-27 guide, from
// cava.com/menu and from the Grains Bowl builder at two far-apart stores (USC Village, Los Angeles; Dupont, Washington DC),
// read in a browser on 2026-12-29. Their registry ids stay reserved, so a comeback gets the same id.
// Usage: node scripts/pipeline/trial/cava-ended-2026-12.mjs <app checkout>      (safe to run again; publishes nothing)
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ENDED = new Set(["Braised Lamb", "Harissa BBQ Pita Chips"]), ITEM = "cava-harissa-bbq-pita-chips";
const RECORD = /^(braised-lamb|harissa-bbq-pita-chips)-\d+$/;
if (!process.argv[2]) throw new Error("give the app checkout");
const path = join(process.argv[2], "tests/fixtures/first-launch/staged-preview.json");
const staged = JSON.parse(readFileSync(path, "utf8"));
const cava = staged.restaurants.find((r) => r.entry.id === "cava"), menu = cava.menu;

let options = 0;
const prune = (groups) => {
  for (const group of groups ?? []) {
    const kept = group.options.filter((o) => !ENDED.has(o.label));
    options += group.options.length - kept.length;
    group.options = kept;
    for (const o of kept) prune(o.groups);
  }
};
for (const item of menu.items) {
  for (const plan of [item.orderingPlan, ...(item.additionalOrderingPlans ?? [])]) {
    if (!plan) continue;
    prune(plan.groups);
    if (Array.isArray(plan.provenance)) plan.provenance = plan.provenance.filter((e) => !RECORD.test(e.ordering?.sourceRecordId ?? ""));
  }
  const nutrition = item.source?.generated?.nutrition;
  if (Array.isArray(nutrition?.evidence)) nutrition.evidence = nutrition.evidence.filter((e) => !RECORD.test(e.ordering?.sourceRecordId ?? ""));
}
const items = menu.items.length, parts = menu.ingredients.length;
menu.items = menu.items.filter((i) => i.id !== ITEM);
menu.ingredients = menu.ingredients.filter((i) => !ENDED.has(i.name));
menu.experience.standardItemIds = menu.experience.standardItemIds.filter((id) => id !== ITEM);
cava.reviewSha256 = createHash("sha256").update(JSON.stringify(menu.items)).digest("hex");
writeFileSync(path, JSON.stringify(staged, null, 2) + "\n");
console.log(`removed ${items - menu.items.length} item, ${options} builder options, ${parts - menu.ingredients.length} parts; CAVA: ${menu.items.length} items staged`);
