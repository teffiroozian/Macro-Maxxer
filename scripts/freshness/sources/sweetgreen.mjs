import { json } from "../lib.mjs";
// Sweetgreen's ordering site GraphQL (the query the site runs), Union Square store as in the staged import.
const GQL = "https://order.sweetgreen.com/graphql", STORE = "union-square";
const QUERY = "query MenuContentRestaurant($id: ID!) { restaurant(id: $id) { id menu { categories { name isCustom products { name slug } } } } }";
export default {
  id: "sweetgreen", name: "Sweetgreen",
  menu: { url: `https://order.sweetgreen.com/${STORE}/menu`, method: "fetch", how: "order.sweetgreen.com/graphql MenuContentRestaurant (union-square): menu.categories[].products[].name" },
  pdfs: [],   // nutrition is an HTML table (sweetgreen.com/nutrition/<store>), no PDF
  async items() {
    const r = await json(GQL, { method: "POST", body: JSON.stringify({ operationName: "MenuContentRestaurant", query: QUERY, variables: { id: STORE } }),
      headers: { "content-type": "application/json", Accept: "application/json", "apollographql-client-name": "sweetgreen", "apollographql-client-version": "10.19.1-7f64c79e" } });
    if (r.errors) throw new Error(JSON.stringify(r.errors).slice(0, 200));
    return r.data.restaurant.menu.categories.flatMap(c => c.products.map(p => p.name));
  },
};
