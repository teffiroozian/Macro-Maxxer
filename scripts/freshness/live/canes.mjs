// Item names in Raising Cane's "Allergen & Nutritional Information" PDF (its site refuses automated visitors; the PDF's
// own host does not). The monthly check reads the numbers through the import's own PDF reader (capture-canes.mjs).
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { bytes } from "../lib.mjs";
export const URL = "https://raisingcanes.cdn.prismic.io/raisingcanes/IxTKraMRo_HyNWx2_Allergen%26NutritionalInformation_ALL_DIGITAL_8.26.pdf";
export async function names() {
  const { buf } = await bytes(URL), dir = dirname(fileURLToPath(import.meta.resolve("pdfjs-dist/package.json")));
  const { getDocument } = await import(resolve(dir, "legacy/build/pdf.mjs"));
  const doc = await getDocument({ data: new Uint8Array(buf), standardFontDataUrl: resolve(dir, "standard_fonts") + "/", verbosity: 0 }).promise;
  const out = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const lines = [];
    for (const i of (await (await doc.getPage(p)).getTextContent()).items) {
      if (!i.str.trim()) continue;
      const [x, y] = [i.transform[4], i.transform[5]], l = lines.find(l => Math.abs(l.y - y) <= 2.5);
      if (l) l.cells.push([x, i.str.trim()]); else lines.push({ y, cells: [[x, i.str.trim()]] });
    }
    const head = lines.find(l => l.cells.some(c => c[1] === "Total Calories")); if (!head) continue;
    const at = t => head.cells.find(c => c[1] === t)[0], servingX = at("Serving Size"), calX = at("Total Calories") - 8;
    for (const l of lines) {
      if (l === head) continue;
      const cells = l.cells.sort((a, b) => a[0] - b[0]), name = cells.filter(c => c[0] < servingX - 30).map(c => c[1]).join(" ").replace(/\s+/g, " ").trim();
      if (name && cells.some(c => c[0] >= servingX - 30 && c[0] < calX) && cells.filter(c => c[0] >= calX).length >= 8) out.push(name);
    }
  }
  if (out.length < 25) throw new Error(`only ${out.length} rows read from Cane's PDF: its layout changed`);
  return out;
}
