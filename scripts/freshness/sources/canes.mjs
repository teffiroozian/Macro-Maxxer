import { text } from "../lib.mjs";
const URL = "https://www.raisingcanes.com/menu/";
// raisingcanes.com and order.raisingcanes.com answer scripts and headless browsers with a Cloudflare block page (403),
// so the item list cannot be read automatically. The PDF on Prismic's CDN is still hashed.
export default {
  id: "canes", name: "Raising Cane's",
  menu: { url: URL, method: "fetch", how: "raisingcanes.com/menu item names; currently refused (Cloudflare block page, HTTP 403, for plain fetch and headless Chrome)" },
  pdfs: [{ url: "https://raisingcanes.cdn.prismic.io/raisingcanes/IxTKraMRo_HyNWx2_Allergen%26NutritionalInformation_ALL_DIGITAL_8.26.pdf", linkedFrom: "https://www.raisingcanes.com/allergens/" }],
  async items() {
    const html = await text(URL);   // throws Blocked today
    return [...html.matchAll(/<h[23][^>]*>([^<]{2,60})<\/h[23]>/g)].map(m => m[1]);
  },
};
