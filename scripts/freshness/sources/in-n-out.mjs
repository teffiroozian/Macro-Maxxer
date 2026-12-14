import { text } from "../lib.mjs";
const URL = "https://www.in-n-out.com/menu/nutrition-info";
// The nutrition page has one panel per item, each headed <header><img><h2>Name</h2></header>. The last three
// panels are groups (Condiments, Add Ons, Cookout Truck Items), not items.
const GROUPS = new Set(["Condiments", "Add Ons", "Cookout Truck Items"]);
export default {
  id: "in-n-out", name: "In-N-Out Burger",
  menu: { url: URL, method: "fetch", how: "nutrition page panel headings (<header> … <h2>), minus the Condiments / Add Ons / Cookout Truck group panels" },
  pdfs: [
    { url: "https://www.in-n-out.com/docs/default-source/downloads/nutrition_info.pdf", linkedFrom: URL },
    { url: "https://www.in-n-out.com/docs/default-source/downloads/in-n-out_allergen_info.pdf", linkedFrom: URL },
  ],
  async items() {
    const html = await text(URL);
    return [...html.matchAll(/<header>[\s\S]{0,600}?<h2>([^<]+)<\/h2>/g)].map(m => m[1].trim()).filter(n => !GROUPS.has(n));
  },
};
