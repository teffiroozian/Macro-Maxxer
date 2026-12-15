import { acrossStores, json } from "../lib.mjs";
// Dave's ordering site: Olo menu 129981 (store #1001 Hollywood, CA, as in the staged import), 169538 (#1051 Chicago) and
// 155557 (#1016 Dallas), so one store's gaps don't hide a national change. Menu ids: daveshotchicken.com/api/v2/locations. Its menu API answers
// plain HTTP today (the import's notes say it once refused scripts; if it does again this shows as blocked).
const url = menu => `https://daveshotchicken.com/api/v2/menus/${menu}`, MENUS = [129981, 169538, 155557];
export default {
  id: "daves-hot-chicken", name: "Dave's Hot Chicken",
  menu: { url: url(MENUS[0]), method: "fetch", how: "menus 129981, 169538 and 155557 together: Olo menu JSON categories[].products[].name (size words and NEW labels dropped)" },
  pdfs: [
    { url: "https://store.daveshotchicken.com/wp-content/uploads/2026/06/DHC-Nutrition-Chart_FOODS.pdf", linkedFrom: "https://store.daveshotchicken.com/nutrition-information/" },
    { url: "https://store.daveshotchicken.com/wp-content/uploads/2026/03/DHC26_Nutrition-Information-Sheet_Drinks.pdf", linkedFrom: "https://store.daveshotchicken.com/wp-json/wp/v2/media?search=nutrition&per_page=50" },
  ],
  items: () => acrossStores(MENUS, async id => {
    const menu = await json(url(id), { headers: { Accept: "application/json" } });
    return (menu.categories ?? []).flatMap(c => (c.products ?? []).map(p => p.name));
  }),
};
