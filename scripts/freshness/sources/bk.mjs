import { acrossStores, json } from "../lib.mjs";
// Store 9866 (10 S.W. 8th Street, Miami, FL), the store the staged import sampled. BK's menu host answers any
// request carrying the x-ui-version header the site sends (any value); without it, 404.
// Stores 11000 and 2500 are read too: regional items and a store dropping something don't hide a national change.
const url = store => `https://use1-prod-bk-menu.rbictg.com/store/${store}-app-menu.json`, STORES = [9866, 11000, 2500];
export default {
  id: "bk", name: "Burger King",
  menu: { url: url(STORES[0]), method: "fetch", how: "stores 9866, 11000 and 2500 together: store app menu JSON (header x-ui-version): MENU > SECTION entries' direct ITEM / PICKER / COMBO children, nested sections followed, entries not sold for pickup skipped" },
  pdfs: [{ url: "https://bk-use1-prod.sites.rbictg.com/nutrition/nutrition.pdf", linkedFrom: null }],
  items: () => acrossStores(STORES, async store => {
    const menu = await json(url(store), { headers: { "x-ui-version": "7.88.0" } });
    const byId = new Map(menu.entries.map(e => [e.id, e]));
    const names = [], seen = new Set();
    const visit = (id, depth) => {
      const e = byId.get(id);
      if (!e || seen.has(id) || depth > 4) return; seen.add(id);
      if (e.type === "MENU" || e.type === "SECTION") { for (const c of e.options?.entries ?? []) if (c.availability?.pickup !== false) visit(c.entryId, depth + 1); return; }
      if (["ITEM", "PICKER", "COMBO"].includes(e.type) && e.availability?.pickup !== false) names.push(e.name?.en);
    };
    visit(menu.rootMenuEntryId, 0);
    return names;
  }),
};
