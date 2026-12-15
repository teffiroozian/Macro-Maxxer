import { names, URL } from "../live/canes.mjs";
// raisingcanes.com and order.raisingcanes.com answer scripts and headless browsers with a Cloudflare block page (403),
// so the item list comes from the nutrition PDF on Prismic's CDN, which answers normally. Limit: the page that links it
// is blocked too, so a PDF published at a new address is not noticed here.
export default {
  id: "canes", name: "Raising Cane's",
  menu: { url: URL, method: "pdf", how: "row names in the nutrition PDF (raisingcanes.com itself refuses: Cloudflare block page, HTTP 403)" },
  pdfs: [{ url: URL, linkedFrom: "https://www.raisingcanes.com/allergens/" }],
  async items() { return (await names()).map(n => n.replace(/\s*-\s*(Kid['’]s|Regular|Large|Jug)$/i, "")); },
};
