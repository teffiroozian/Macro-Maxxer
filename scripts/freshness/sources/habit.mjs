import { text } from "../lib.mjs";
const MENU = "https://www.habitburger.com/menu/";
const TABLE = "https://www.habitburger.com/nutritional-information/";
// Two Habit pages, together: the menu page's item cards (h3.item_name; it leaves out drinks, sauces and some kids
// items) and the nutrition table's row names (<th scope="row"> in the desktop tables), which the staged import used.
export default {
  id: "habit", name: "The Habit Burger Grill",
  menu: { url: MENU, method: "fetch", how: "habitburger.com/menu item cards (h3.item_name) plus every row name of the nutrition table at habitburger.com/nutritional-information/ (desktop <tbody>, th[scope=row])" },
  pdfs: [],   // Habit publishes nutrition as an HTML table, no PDF
  async items() {
    const names = [...(await text(MENU)).matchAll(/<h3[^>]*class="[^"]*\bitem_name\b[^"]*"[^>]*>([\s\S]*?)<\/h3>/g)].map(m => m[1]);
    const body = [...(await text(TABLE)).matchAll(/<tbody[\s\S]*?<\/tbody>/g)].map(m => m[0]).join("");
    for (const m of body.matchAll(/<th scope="row"[^>]*>([\s\S]*?)<\/th>/g)) names.push(m[1].replace(/<span class="sr-only">[\s\S]*?<\/span>/g, ""));
    return names;
  },
};
