import { json } from "../lib.mjs";
// Store 1135-0 (1315 S University Ave, Ann Arbor, MI), the staged import's store, on subway.com's own ordering API.
const URL = "https://www.subway.com/api/store-menu/1135-0?locale=en-us";
export default {
  id: "subway", name: "Subway",
  menu: { url: URL, method: "fetch", how: "store-menu JSON categories[].masterProducts[].displayName" },
  pdfs: [{ url: "https://media.subway.com/dam/urn:aaid:aem:f20a4541-8c88-496b-940d-4aa8318cae26/original/as/us-nutrition-en.pdf", linkedFrom: "https://www.subway.com/en-us/menunutrition/nutrition", linkPattern: "https://media\\.subway\\.com/dam/[^\"'\\s<>]+\\.pdf" }],
  async items() {
    const menu = await json(URL);
    return (menu.categories ?? []).flatMap(c => (c.masterProducts ?? []).map(p => p.displayName));
  },
};
