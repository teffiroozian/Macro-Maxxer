import { text } from "../lib.mjs";
const URL = "https://www.mcdonalds.com/us/en-us/full-menu.html";
export default {
  id: "mcdonalds", name: "McDonald's",
  menu: { url: URL, method: "fetch", how: "mcdonalds.com full menu page: every product tile's name (div.cmp-category__item-name)" },
  pdfs: [],   // the import used mcdonalds.com's nutrition calculator data; McDonald's US publishes no current nutrition PDF
  async items() {
    return [...(await text(URL)).matchAll(/class="cmp-category__item-name"[^>]*>([^<]+)</g)].map(m => m[1]);
  },
};
