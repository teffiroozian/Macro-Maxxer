import { decode, text } from "../lib.mjs";
const MENU = "https://www.fiveguys.com/menu/";
// Each section page (fiveguys.com/menu/<section>/) prints product cards: name, description, "<n>" "Cal".
// The name is two lines above the calories (skipping "Order Now"), as capture-fiveguys.mjs reads them.
const lines = h => decode(h.replace(/<[^>]+>/g, "\n")).split("\n").map(s => s.replace(/\s+/g, " ").trim()).filter(Boolean);
export default {
  id: "fiveguys", name: "Five Guys",
  menu: { url: MENU, method: "fetch", how: "section links on fiveguys.com/menu/, then each section page's product cards (name above description and printed calories)" },
  pdfs: [{ url: "https://www.fiveguys.com/wp-content/uploads/2026/09/Five-Guys-US-Nutrition-Allergen-Guide-English-September-2026.pdf", linkedFrom: "https://www.fiveguys.com/nutritional-allergy-information/" }],
  async items() {
    const sections = [...new Set([...(await text(MENU)).matchAll(/href="(https:\/\/www\.fiveguys\.com\/menu\/[a-z0-9-]+\/)"/g)].map(m => m[1]))];
    if (!sections.length) throw new Error("no menu sections");
    const names = [];
    for (const url of sections) {
      let h = (await text(url)).replace(/<(script|style|svg|header|footer|nav)[\s\S]*?<\/\1>/g, "");
      const l = lines(/<main[\s\S]*?<\/main>/.exec(h)?.[0] ?? h);
      for (let i = 0; i < l.length; i++) {
        if (!/^cal$/i.test(l[i])) continue;
        let k = i - 2; while (k > 0 && /^order now$/i.test(l[k])) k--;
        names.push(l[k - 1]);
      }
    }
    return names;
  },
};
