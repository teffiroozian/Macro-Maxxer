// Capture Chipotle's live US menu for the config import engine. Usage:
//   node scripts/pipeline/trial/capture-chipotle.mjs [--out <dir>] [--pdf-url <url>]
// Default out: data/restaurants/staging/chipotle/evidence. Needs a network that reaches
// chipotle.com (run on Tef's Mac via Remote Control; the cloud proxy refuses it).
//
// 1. Finds the current US nutrition paper-menu PDF linked from chipotle.com (or --pdf-url) and downloads it.
// 2. Runs Chipotle's existing collectors with --out: the calculator's online menu + menu-metadata
//    (live per-item nutrition), the US menu rules, the online "lifestyle" meals, and the PDF table reader.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const arg = (name) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : null; };
const out = arg("--out") ?? "data/restaurants/staging/chipotle/evidence";
mkdirSync(resolve(out), { recursive: true });
const UA = { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36" };

async function findPdfUrl() {
  const pages = ["https://www.chipotle.com/nutrition-calculator", "https://www.chipotle.com/allergens", "https://www.chipotle.com/nutrition"];
  const found = new Set();
  for (const page of pages) {
    try {
      const html = await (await fetch(page, { headers: UA })).text();
      for (const m of html.matchAll(/["'(]((?:https:\/\/www\.chipotle\.com)?\/content\/dam\/chipotle\/[^"' )]*?\.pdf)/gi)) {
        const url = m[1].startsWith("http") ? m[1] : `https://www.chipotle.com${m[1]}`;
        if (/nutrition/i.test(url) && /US/i.test(url)) found.add(url);
      }
    } catch (error) { console.warn(`could not read ${page}: ${error.message}`); }
  }
  return [...found];
}

const pdfCandidates = arg("--pdf-url") ? [arg("--pdf-url")] : await findPdfUrl();
console.log(`nutrition PDF candidates: ${pdfCandidates.join(", ") || "none found"}`);
const pdfUrl = pdfCandidates.find((u) => /paper-menu/i.test(u)) ?? pdfCandidates[0]
  ?? "https://www.chipotle.com/content/dam/chipotle/menu/nutrition/US-Nutrition-Facts-Paper-Menu-3-2025.pdf";
const pdf = await fetch(pdfUrl, { headers: UA });
if (!pdf.ok) throw new Error(`PDF ${pdfUrl}: HTTP ${pdf.status}`);
writeFileSync(resolve(out, "nutrition-paper-menu.pdf"), Buffer.from(await pdf.arrayBuffer()));
console.log(`downloaded ${pdfUrl}`);

const run = (script, extra = []) => {
  console.log(`\n> ${script}`);
  execFileSync("npx", ["tsx", script, "--out", out, ...extra], { stdio: "inherit" });
};
run("scripts/collect/chipotle-calculator-menu.ts");
run("scripts/collect/chipotle-menu-rules.ts");
run("scripts/collect/chipotle-online-meals.ts");
run("scripts/collect/chipotle-nutrition.ts", ["--pdf-url", pdfUrl]);
console.log(`\nChipotle capture saved to ${out}`);
