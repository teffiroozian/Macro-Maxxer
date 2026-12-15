import { acrossStores, json } from "../lib.mjs";
// Store 1135-0 (1315 S University Ave, Ann Arbor, MI), the staged import's store, on subway.com's own ordering API,
// plus store 3456-0, so one store's gaps don't hide a national change.
const url = store => `https://www.subway.com/api/store-menu/${store}?locale=en-us`, STORES = ["1135-0", "3456-0"];
export default {
  id: "subway", name: "Subway",
  menu: { url: url(STORES[0]), method: "fetch", how: "stores 1135-0 and 3456-0 together: store-menu JSON categories[].masterProducts[].displayName" },
  pdfs: [{ url: "https://media.subway.com/dam/urn:aaid:aem:f20a4541-8c88-496b-940d-4aa8318cae26/original/as/us-nutrition-en.pdf", linkedFrom: "https://www.subway.com/en-us/menunutrition/nutrition", linkPattern: "https://media\\.subway\\.com/dam/[^\"'\\s<>]+\\.pdf" }],
  items: () => acrossStores(STORES, async store => {
    const menu = await json(url(store));
    return (menu.categories ?? []).flatMap(c => (c.masterProducts ?? []).map(p => p.displayName));
  }),
};
