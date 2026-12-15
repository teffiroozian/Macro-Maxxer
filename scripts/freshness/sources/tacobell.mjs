import { nextData, text } from "../lib.mjs";
const ORIGIN = "https://www.tacobell.com", STORE = "036165";   // the store the staged import sampled (San Jose, CA)
const SKIP = new Set(["/food/merch"]);
export default {
  id: "tacobell", name: "Taco Bell",
  menu: { url: `${ORIGIN}/food?store=${STORE}`, method: "fetch", how: "__NEXT_DATA__ productCategories[].slug, then each /food/<category>?store=036165 page's pageProps.products[].name (merch skipped); the same again with no store picked (the default menu), so an item counts as gone only when both lack it" },
  pdfs: [],
  async items() {
    const names = new Set(await menuNames(`?store=${STORE}`));
    for (const n of await menuNames("")) names.add(n);   // one store dropping an item (Nacho Fries, Dec 2026) doesn't mean it's gone
    return [...names];
  },
};
async function menuNames(query) {
  const root = nextData(await text(`${ORIGIN}/food${query}`)).props.pageProps;
  const slugs = root.productCategories.filter(c => !c.hideFromMenu).map(c => c.slug).filter(s => s && !SKIP.has(s));
  if (!slugs.length) throw new Error(`no categories${query ? "" : " on the default menu"}`);
  const names = [];
  for (const slug of slugs) {
    const pp = nextData(await text(`${ORIGIN}${slug}${query}`)).props.pageProps;
    for (const p of pp.products ?? []) if (p?.name) names.push(p.name);
  }
  if (!names.length) throw new Error(`no items${query ? "" : " on the default menu"}`);
  return names;
}
