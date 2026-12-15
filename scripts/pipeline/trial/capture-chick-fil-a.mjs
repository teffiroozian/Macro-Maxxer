// Capture Chick-fil-A's live US menu for the config import engine. Usage:
//   node scripts/pipeline/trial/capture-chick-fil-a.mjs [--out <dir>]
// Default out: data/restaurants/staging/chick-fil-a/evidence. Needs a network that reaches
// chick-fil-a.com (run on Tef's Mac via Remote Control; the cloud proxy refuses it).
//
// Runs Chick-fil-A's existing collectors with --out, so the capture has the same shape as raw/:
// 1. the ordering menu (order.api.my.chick-fil-a.com menu, location 04094, pickup),
// 2. the ordering nutrition feed for the same location (per-item panels the app uses first),
// 3. the chick-fil-a.com nutrition & allergens table (fallback panels).
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

const arg = (name) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : null; };
const out = arg("--out") ?? "data/restaurants/staging/chick-fil-a/evidence";
mkdirSync(resolve(out), { recursive: true });
const run = (script) => {
  console.log(`\n> ${script}`);
  execFileSync("npx", ["tsx", script, "--out", out], { stdio: "inherit" });
};
run("scripts/collect/chick-fil-a-menu.ts");
run("scripts/collect/chick-fil-a-ordering-nutrition.ts");
run("scripts/collect/chick-fil-a-nutrition.ts");
console.log(`\nChick-fil-A capture saved to ${out}`);
