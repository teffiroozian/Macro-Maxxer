import { acrossStores, json } from "../lib.mjs";
// Store 1100 (the staged import's sampled store), Domino's own ordering backend,
// plus 4140 (Atlanta, GA) and 8376 (Los Angeles, CA), so one store's gaps don't hide a national change.
const url = store => `https://order.dominos.com/power/store/${store}/menu?lang=en&structured=true`, STORES = [1100, 4140, 8376];
export default {
  id: "dominos", name: "Domino's",
  menu: { url: url(STORES[0]), method: "fetch", how: "stores 1100, 4140 and 8376 together: store menu JSON Products[].Name (a name used by two product types gets the type, e.g. 'Philly Cheese Steak (Sandwich)'); donations skipped" },
  pdfs: [{ url: "https://www.dominos.com/cms/assets/85be2a65-c195-4644-85a0-f52ad6042ad2", linkedFrom: "https://www.dominos.com/content/nutrition", linkPattern: "/cms/assets/[0-9a-f-]{36}" }],
  items: () => acrossStores(STORES, async store => {
    const products = Object.values((await json(url(store))).Products ?? {}).filter(p => !/donation/i.test(p.Name));
    const count = new Map(); for (const p of products) count.set(p.Name, (count.get(p.Name) ?? 0) + 1);
    return products.map(p => count.get(p.Name) > 1 ? `${p.Name} (${p.ProductType})` : p.Name);
  }),
};
