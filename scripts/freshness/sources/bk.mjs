import { json } from "../lib.mjs";
// Store 9866 (10 S.W. 8th Street, Miami, FL), the store the staged import sampled. BK's menu host answers any
// request carrying the x-ui-version header the site sends (any value); without it, 404.
const URL = "https://use1-prod-bk-menu.rbictg.com/store/9866-app-menu.json";
export default {
  id: "bk", name: "Burger King",
  menu: { url: URL, method: "fetch", how: "store app menu JSON (header x-ui-version): MENU > SECTION entries' direct ITEM / PICKER / COMBO children, nested sections followed, entries not sold for pickup skipped" },
  pdfs: [{ url: "https://bk-use1-prod.sites.rbictg.com/nutrition/nutrition.pdf", linkedFrom: null }],
  async items() {
    const menu = await json(URL, { headers: { "x-ui-version": "7.88.0" } });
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
  },
};
