import { assertNoChallenge, Blocked, withBrowser } from "../lib.mjs";
const PAGE = "https://www.panerabread.com/en-us/menu.html";
// Panera's menu API (national menu, cafe 500000) answers plain HTTP with Akamai "Access Denied", so it is read from
// inside a headless Chrome page on panerabread.com, the same requests the site makes.
export default {
  id: "panera", name: "Panera Bread",
  menu: { url: PAGE, method: "playwright", how: "inside a panerabread.com page: menu versions (mobile-adapter …/v2/versions/500000), then www-api categories (every category's placard ids) and placards (names)" },
  pdfs: [{ url: "https://www.panerabread.com/content/dam/panerabread/documents/c10-26-nutrition-guide.pdf", linkedFrom: "https://www.panerabread.com/en-us/menu/nutritious-eating/allergen-and-nutrition-information.html" }],
  async items() {
    return withBrowser(async page => {
      const res = await page.goto(PAGE, { waitUntil: "domcontentloaded", timeout: 60000 });
      if (res && res.status() >= 400) throw new Blocked(`HTTP ${res.status()} on ${PAGE}`);
      await assertNoChallenge(page);
      await page.waitForTimeout(2000);
      const out = await page.evaluate(async () => {
        const get = async u => { const r = await fetch(u); if (!r.ok) return { status: r.status }; return { data: await r.json() }; };
        const v = await get("https://mobile-adapter.cloud.panerabread.com/www-api/public/menu/v2/versions/500000");
        if (!v.data) return { error: `versions HTTP ${v.status}` };
        const V = v.data.versions, B = "https://www-api.panerabread.com/www-api/public/menu/";
        const cats = await get(`${B}categories/500000/version/${V.mnavCategory}/${V.mnavCategorySchedule}/${V.productCombo}/en-US`);
        await new Promise(r => setTimeout(r, 1100));
        const pl = await get(`${B}placards/500000/version/${V.mnavPlacard}/${V.mnavPlacardSchedule}/en-US`);
        if (!cats.data || !pl.data) return { error: `categories HTTP ${cats.status ?? 200}, placards HTTP ${pl.status ?? 200}` };
        return { cats: cats.data, placards: pl.data.placards };
      });
      if (out.error) throw new Blocked(out.error);
      const ids = new Set();
      for (const c of Object.values(out.cats.categoryDict ?? {})) for (const id of [...(c.placards ?? []), ...(c.heroPlacards ?? [])]) ids.add(String(id));
      return [...ids].map(id => out.placards[id]?.name).filter(Boolean);
    });
  },
};
