import { json } from "../lib.mjs";
// Store #947 (800 N Harwood St, Dallas TX), carryout, as in the staged import. The ordering site's own menu worker.
const URL = "https://ecomm.wingstop.com/menu-worker?slug=wingstop-947-dallas-tx-75201&serviceMode=carryout&loyaltyTier=null";
export default {
  id: "wingstop", name: "Wingstop",
  menu: { url: URL, method: "fetch", how: "menu-worker JSON data.categories[].products[]: item.name, or itemGroup.name for grouped products (flavors live inside each product and are not listed)" },
  pdfs: [{ url: "https://s3.amazonaws.com/wingstop.com/assets/static/WSR18-0009-Corporate-NutritionalGuide-JumboWings-HR_OFFICAL.pdf", linkedFrom: "https://www.wingstop.com/content/html/nutrition.html" }],   // the fragment wingstop.com/nutrition loads
  async items() {
    const r = await json(URL, { headers: { Accept: "application/json", Origin: "https://www.wingstop.com", Referer: "https://www.wingstop.com/" } });
    if (r.error) throw new Error(JSON.stringify(r.error).slice(0, 200));
    return r.data.categories.flatMap(c => c.products.map(p => p.item?.name ?? p.itemGroup?.name));
  },
};
