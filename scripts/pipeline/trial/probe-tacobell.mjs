// One-off probe (Dec 15 re-import): save raw page samples so the capture script can be written against today's pages.
// Usage: node scripts/pipeline/trial/probe-tacobell.mjs <outDir>
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
const out = resolve(process.argv[2] ?? "probe"); mkdirSync(out, { recursive: true });
const UA = { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36" };
const S = "?store=036165";
const urls = {
  "food-root": `https://www.tacobell.com/food${S}`,
  "cat-tacos": `https://www.tacobell.com/food/tacos${S}`,
  "cat-drinks": `https://www.tacobell.com/food/drinks${S}`,
  "item-quesarito": `https://www.tacobell.com/food/specialties/quesarito${S}`,
  "item-burrito-supreme": `https://www.tacobell.com/food/burritos/burrito-supreme${S}`,
  "item-spicy-ranch": `https://www.tacobell.com/food/sauces/spicy-ranch${S}`,
  "combo-crunchwrap": `https://www.tacobell.com/food/deals-and-combos/crunchwrap-supreme-combo${S}`,
  "combo-cantina-bowl": `https://www.tacobell.com/food/deals-and-combos/cantina-chicken-bowl${S}`,
  "kit-three-drink": `https://www.tacobell.com/food/deals-and-combos/three-drink-theory-kit${S}`,
  "pack-supreme-taco": `https://www.tacobell.com/food/party-packs/supreme-taco-party-pack${S}`,
  "version-22216": `https://www.tacobell.com/food/specialties/22216${S}`,
  "nutrition-info": `https://www.tacobell.com/nutrition/info`,
  "nix-menu": `https://www.nutritionix.com/taco-bell/menu/premium`,
  "nix-calculator": `https://www.nutritionix.com/taco-bell/nutrition-calculator/premium`,
  "nix-label": `https://www.nutritionix.com/label/popup/item/10197/166964`,
};
for (const [name, url] of Object.entries(urls)) {
  try {
    const res = await fetch(url, { headers: UA });
    const html = await res.text();
    writeFileSync(resolve(out, name + ".html"), html);
    const m = /<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s.exec(html);
    if (m) writeFileSync(resolve(out, name + ".next.json"), JSON.stringify(JSON.parse(m[1]), null, 1));
    console.log(`${res.status} ${html.length} ${m ? "next-data" : ""} ${name}`);
  } catch (e) { console.log(`ERR ${name}: ${e.message}`); }
  await new Promise(r => setTimeout(r, 600));
}
