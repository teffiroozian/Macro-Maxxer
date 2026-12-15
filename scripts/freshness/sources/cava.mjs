import { rows, URL } from "../live/cava.mjs";
// cava.com (menu, sitemap, even robots.txt) sits behind a Cloudflare human check for scripts and headless browsers, so
// the item list comes from CAVA's Nutrition and Allergen Guide PDF, which its own file host serves normally. It prints the
// whole menu (bowls, pitas, every part, kids, sides, drinks). Limit: the page that links it is blocked, so a guide
// published at a new address is not noticed here.
export default {
  id: "cava", name: "CAVA",
  menu: { url: URL, method: "pdf", how: "row names in the nutrition guide PDF, sizes dropped (cava.com/menu itself refuses: Cloudflare human check)" },
  pdfs: [{ url: URL, linkedFrom: null }],
  async items() {
    return (await rows()).map(r => r.name.replace(/\s+-\s+(Kids|Small|Large)\s*\(\d+ ?oz\)$/i, ""));
  },
};
