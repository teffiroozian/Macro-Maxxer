import { acrossStores, nextData, text } from "../lib.mjs";
const url = store => `https://orders.modpizza.com/store/${store}`, STORES = [4080, 4168];   // the two stores the staged import reads
export default {
  id: "mod", name: "MOD Pizza",
  menu: { url: url(STORES[0]), method: "fetch", how: "stores 4080 and 4168 together: store page __NEXT_DATA__: the 'menu' query's categories (hidden ones skipped), products[].name" },
  pdfs: [],   // MOD publishes nutrition as HTML tables (modpizza.com/nutrition/), no PDF
  items: () => acrossStores(STORES, async store => {
    const q = nextData(await text(url(store), { timeout: 90000 })).props.pageProps.initialProps.serverState.queries.find(q => q.queryKey[0] === "menu");
    const cats = q.state.data.flat().filter(c => c?.products && !c.is_hidden);
    return cats.flatMap(c => c.products.map(p => p.name));
  }),
};
