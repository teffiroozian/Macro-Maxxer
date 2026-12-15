import { text } from "../lib.mjs";
const URL = "https://www.pandaexpress.com/menu";
// pandaexpress.com sits behind DataDome: plain fetches and automated browsers get a captcha, which this check must
// not solve. Recorded as blocked; the item list has to come from a person's browser (see capture-panda.mjs).
export default {
  id: "panda-express", name: "Panda Express",
  menu: { url: URL, method: "fetch", how: "pandaexpress.com/menu item names; currently refused (DataDome captcha, HTTP 403)" },
  pdfs: [],   // nutrition is an HTML table (pandaexpress.com/nutritioninformation), no PDF
  async items() {
    const html = await text(URL);   // throws Blocked today
    return [...html.matchAll(/"name"\s*:\s*"([^"]{2,60})"/g)].map(m => m[1]);
  },
};
