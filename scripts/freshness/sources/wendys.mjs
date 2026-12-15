import { collect, text } from "../lib.mjs";
const ORIGIN = "https://order.wendys.com", BASE = "/us/en/national/menu";
// Next.js React Server Components payload ("RSC: 1" header), the request the site itself makes on a link click.
const rsc = async path => {
  const lines = [];
  for (const line of (await text(ORIGIN + path, { headers: { RSC: "1" } })).split("\n")) {
    const m = /^[0-9a-f]+:([[{].*)$/.exec(line);
    if (m) try { lines.push(JSON.parse(m[1])); } catch { /* text chunk */ }
  }
  return lines;
};
export default {
  id: "wendys", name: "Wendy's",
  menu: { url: ORIGIN + BASE, method: "fetch", how: "national menu RSC payload: category links (href menu/<slug>), then each category's products[].name" },
  pdfs: [],
  async items() {
    const slugs = [...new Set(collect(await rsc(BASE), o => typeof o.href === "string" && /^menu\/[a-z0-9-]+$/.test(o.href) ? o.href.slice(5) : undefined))];
    if (!slugs.length) throw new Error("no category links on the menu page");
    const names = [];
    for (const slug of slugs) {
      const lists = collect(await rsc(`${BASE}/${slug}`), o => Array.isArray(o.products) && o.products.length && o.products.every(p => p?.slug && p?.name) ? o.products : undefined);
      for (const list of lists) for (const p of list) names.push(p.name);
    }
    return names;
  },
};
