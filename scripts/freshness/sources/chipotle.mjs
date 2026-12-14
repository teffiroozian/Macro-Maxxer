import { createRequire } from "node:module";
import { Blocked, json, text } from "../lib.mjs";
const lz4 = createRequire(import.meta.url)("lz4js");
// Chipotle's own ordering API for restaurant 469 (as scripts/collect/chipotle-calculator-menu.ts), with the public
// subscription key the nutrition calculator page publishes in its servicesconfig meta tag (read each run, not stored).
const PAGE = "https://www.chipotle.com/nutrition-calculator";
const MENU = "https://services.chipotle.com/menuinnovation/v1/restaurants/469/onlinemenu/compressed?channelId=web&includeUnavailableItems=false";
export default {
  id: "chipotle", name: "Chipotle",
  menu: { url: MENU, method: "fetch", how: "online menu (LZ4 compressed JSON, key from the nutrition-calculator page's servicesconfig meta): entrees/sides/drinks itemName, plus every ingredient inside entrees as 'Ingredient: <name>' (Extra/Half/No variants dropped)" },
  pdfs: [{ url: "https://www.chipotle.com/content/dam/chipotle/menu/nutrition/US-Nutrition-Facts-Paper-Menu-3-2025.pdf", linkedFrom: null }],
  async items() {
    const key = /<meta\s+property="servicesconfig"[^>]*data-appkey="([^"]+)"/i.exec(await text(PAGE))?.[1];
    if (!key) throw new Error("no servicesconfig key on the nutrition calculator page");
    const r = await json(MENU, { headers: { Accept: "application/json", "Ocp-Apim-Subscription-Key": key } });
    if (!r.compressedMenu) throw new Blocked("no compressedMenu in response");
    const c = Uint8Array.from(Buffer.from(r.compressedMenu, "base64")), out = new Uint8Array(r.decompressedMenuSize);
    lz4.decompressBlock(c, out, 0, c.length, 0);
    const m = JSON.parse(Buffer.from(out).toString("utf8"));
    const names = [...m.entrees, ...m.sides, ...m.drinks].map(i => i.itemName);
    for (const e of m.entrees) for (const x of e.contents ?? []) if (!/^(extra|half|no|large|double)\b/i.test(x.itemName)) names.push(`Ingredient: ${x.itemName}`);
    return names;
  },
};
