import { json } from "../lib.mjs";
// Dave's ordering site (Olo menu 129981, store #1001 Hollywood, CA, as in the staged import). Its menu API answers
// plain HTTP today (the import's notes say it once refused scripts; if it does again this shows as blocked).
const URL = "https://daveshotchicken.com/api/v2/menus/129981";
export default {
  id: "daves-hot-chicken", name: "Dave's Hot Chicken",
  menu: { url: URL, method: "fetch", how: "Olo menu JSON categories[].products[].name (size words and NEW labels dropped)" },
  pdfs: [
    { url: "https://store.daveshotchicken.com/wp-content/uploads/2026/06/DHC-Nutrition-Chart_FOODS.pdf", linkedFrom: "https://store.daveshotchicken.com/nutrition-information/" },
    { url: "https://store.daveshotchicken.com/wp-content/uploads/2026/03/DHC26_Nutrition-Information-Sheet_Drinks.pdf", linkedFrom: "https://store.daveshotchicken.com/wp-json/wp/v2/media?search=nutrition&per_page=50" },
  ],
  async items() {
    const menu = await json(URL, { headers: { Accept: "application/json" } });
    return (menu.categories ?? []).flatMap(c => (c.products ?? []).map(p => p.name));
  },
};
