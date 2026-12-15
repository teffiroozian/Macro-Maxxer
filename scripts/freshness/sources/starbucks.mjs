import { json } from "../lib.mjs";
// starbucks.com's ordering menu (national, no store): menus[] > children[] (any depth) > products[].name.
const URL = "https://www.starbucks.com/apiproxy/v1/ordering/menu";
const walk = (m, out) => { for (const p of m.products ?? []) out.push(p.name); for (const c of m.children ?? []) walk(c, out); return out; };
export default {
  id: "starbucks", name: "Starbucks",
  menu: { url: URL, method: "fetch", how: "ordering menu JSON: every menus[] category and sub-category (any depth), products[].name" },
  pdfs: [],   // the import used starbucks.com's own ordering data; Starbucks US publishes no nutrition PDF
  async items() {
    const d = await json(URL, { headers: { Accept: "application/json" } });
    return (d.menus ?? []).flatMap(m => walk(m, []));
  },
};
