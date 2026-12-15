// What a re-import changes against what the app ships now. Writes staging/<id>/trial/refresh-diff.md and prints it.
// Usage: node scripts/pipeline/trial/diff-vs-published.mjs <restaurant id> [git ref, default origin/feature/ios-app]
// Reads staging/<id>/trial/app-preview.json and <ref>:lib/restaurantImports/published.json. Publishes nothing.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const [id, ref = "origin/feature/ios-app"] = process.argv.slice(2);
const next = JSON.parse(readFileSync(`data/restaurants/staging/${id}/trial/app-preview.json`, "utf8"));
const published = JSON.parse(execFileSync("git", ["show", `${ref}:lib/restaurantImports/published.json`], { encoding: "utf8", maxBuffer: 1 << 30 }));
const prev = Object.values(published.restaurants).find(r => r.entry.id === id);
if (!prev) throw new Error(`${id} is not in ${ref}:lib/restaurantImports/published.json`);

const cal = i => i.nutrition?.calories ?? "–";
const byId = m => new Map(m.items.map(i => [i.id, i]));
const A = byId(prev.menu), B = byId(next.menu);
const line = i => `${i.name} (${cal(i)} cal)`;
const added = [...B.values()].filter(i => !A.has(i.id)), gone = [...A.values()].filter(i => !B.has(i.id));
const reId = added.filter(a => gone.some(g => g.name === a.name)).map(a => a.name);
// Nutrition of the item and of every version, by key.
const versions = i => new Map([["", i.nutrition], ...(i.variants ?? []).map(v => [v.label ?? v.name ?? v.id, v.nutrition])]);
const numbers = [], structure = [];
for (const [k, b] of B) {
  const a = A.get(k); if (!a) continue;
  if (a.name !== b.name) structure.push(`${a.name} → renamed ${b.name}`);
  if (a.category !== b.category) structure.push(`${b.name}: ${a.category} → ${b.category}`);
  const va = versions(a), vb = versions(b);
  for (const [l, n] of vb) {
    if (!va.has(l)) { structure.push(`${b.name}: new version ${l}`); continue; }
    const p = va.get(l) ?? {}, d = Object.keys({ ...p, ...n }).filter(f => JSON.stringify(p[f]) !== JSON.stringify((n ?? {})[f]));
    if (d.length) numbers.push(`${b.name}${l ? ` [${l}]` : ""}: ${d.map(f => `${f} ${JSON.stringify(p[f]) ?? "–"}→${JSON.stringify((n ?? {})[f]) ?? "–"}`).join(", ")}`);
  }
  for (const l of va.keys()) if (!vb.has(l)) structure.push(`${b.name}: version gone ${l}`);
}
const ing = m => new Map((m.ingredients ?? []).map(i => [i.id, i]));
const ia = ing(prev.menu), ib = ing(next.menu);
const ingNew = [...ib.values()].filter(i => !ia.has(i.id)), ingGone = [...ia.values()].filter(i => !ib.has(i.id));
const ingChanged = [...ib.values()].filter(i => ia.has(i.id) && JSON.stringify(ia.get(i.id).nutrition) !== JSON.stringify(i.nutrition));
const list = (t, xs) => `## ${t} (${xs.length})\n\n${xs.length ? xs.map(x => `- ${x}`).join("\n") : "- none"}\n`;
const md = [`# ${prev.entry.name}: re-import vs the app\n`,
  `App now: ${A.size} items, ${prev.entry.lastUpdated}. Re-import: ${B.size} items, ${next.entry.lastUpdated}.\n`,
  list("New items", added.map(line)), list("Gone items", gone.map(line)), list("Same name, new id (breaks saved items)", reId),
  list("Changed nutrition", numbers), list("Renamed, moved, versions", structure),
  list("New ingredient records", ingNew.map(i => `${i.name} (${cal(i)} cal)`)), list("Gone ingredient records", ingGone.map(i => `${i.name} (${cal(i)} cal)`)),
  list("Ingredient records with changed nutrition", ingChanged.map(i => `${i.name}: ${cal(ia.get(i.id))} → ${cal(i)} cal`))].join("\n");
writeFileSync(`data/restaurants/staging/${id}/trial/refresh-diff.md`, md);
console.log(md);
