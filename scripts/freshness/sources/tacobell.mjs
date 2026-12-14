import { nextData, text } from "../lib.mjs";
const ORIGIN = "https://www.tacobell.com", STORE = "036165";   // the store the staged import sampled (San Jose, CA)
const SKIP = new Set(["/food/merch"]);
export default {
  id: "tacobell", name: "Taco Bell",
  menu: { url: `${ORIGIN}/food?store=${STORE}`, method: "fetch", how: "__NEXT_DATA__ productCategories[].slug, then each /food/<category>?store=036165 page's pageProps.products[].name (merch skipped)" },
  pdfs: [],
  async items() {
    const root = nextData(await text(`${ORIGIN}/food?store=${STORE}`)).props.pageProps;
    const slugs = root.productCategories.filter(c => !c.hideFromMenu).map(c => c.slug).filter(s => s && !SKIP.has(s));
    if (!slugs.length) throw new Error("no categories");
    const names = [];
    for (const slug of slugs) {
      const pp = nextData(await text(`${ORIGIN}${slug}?store=${STORE}`)).props.pageProps;
      for (const p of pp.products ?? []) if (p?.name) names.push(p.name);
    }
    return names;
  },
};
