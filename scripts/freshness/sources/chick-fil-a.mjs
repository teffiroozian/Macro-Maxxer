import { text } from "../lib.mjs";
const MENU = "https://www.chick-fil-a.com/menu";
// chick-fil-a.com's menu pages (national). Its ordering API needs a signed-in token, so the brand pages are used:
// /menu links each category (/menu/<category>); each category page shows one card per item (a.c-card__link aria-label).
const cards = html => [...html.matchAll(/<a[^>]*class="c-card__link"[^>]*aria-label="([^"]+)"/g)].map(m => m[1]);
export default {
  id: "chick-fil-a", name: "Chick-fil-A",
  menu: { url: MENU, method: "fetch", how: "chick-fil-a.com/menu category links (/menu/<category>), then each category page's item cards (a.c-card__link aria-label)" },
  pdfs: [],   // nutrition is published on chick-fil-a.com/nutrition-allergens (HTML), no PDF
  async items() {
    const home = await text(MENU);
    const cats = [...new Set([...home.matchAll(/href="https:\/\/www\.chick-fil-a\.com\/menu\/([a-z0-9-]+)"/g)].map(m => m[1]))];
    if (!cats.length) throw new Error("no menu categories");
    const names = cards(home);
    for (const c of cats) names.push(...cards(await text(`${MENU}/${c}`)));
    return names;
  },
};
