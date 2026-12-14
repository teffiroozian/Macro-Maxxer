import { nextData, text } from "../lib.mjs";
const URL = "https://orders.modpizza.com/store/4080";   // the staged import's sampled store
export default {
  id: "mod", name: "MOD Pizza",
  menu: { url: URL, method: "fetch", how: "store page __NEXT_DATA__: the 'menu' query's categories (hidden ones skipped), products[].name" },
  pdfs: [],   // MOD publishes nutrition as HTML tables (modpizza.com/nutrition/), no PDF
  async items() {
    const q = nextData(await text(URL, { timeout: 90000 })).props.pageProps.initialProps.serverState.queries.find(q => q.queryKey[0] === "menu");
    const cats = q.state.data.flat().filter(c => c?.products && !c.is_hidden);
    return cats.flatMap(c => c.products.map(p => p.name));
  },
};
