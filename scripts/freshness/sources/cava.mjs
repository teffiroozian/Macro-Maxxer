import { text } from "../lib.mjs";
const URL = "https://cava.com/menu";
// cava.com (menu, sitemap, even robots.txt) sits behind a Cloudflare human check for scripts and headless browsers,
// so the item list cannot be read automatically. The nutrition guide PDF is on Contentful's CDN and is still hashed.
export default {
  id: "cava", name: "CAVA",
  menu: { url: URL, method: "fetch", how: "cava.com/menu item names; currently refused (Cloudflare human check on all of cava.com)" },
  pdfs: [
    { url: "https://assets.ctfassets.net/kugm9fp9ib18/Ki4gri5pvT2rtPcjBQPjR/c78bed9be8448e2ab700f440f6faa83e/KT6_26_AN_ANGUIDE_RETAIL_T_MKTAN11724.pdf", linkedFrom: null },
  ],
  async items() {
    const html = await text(URL);   // throws Blocked on the challenge page
    return [...html.matchAll(/href="\/menu\/[^"]+"[^>]*>\s*(?:<[^>]+>\s*)*([^<]{2,80})</g)].map(m => m[1]);
  },
};
