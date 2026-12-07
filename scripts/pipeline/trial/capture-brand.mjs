// Saves a restaurant's logo and checks its cover color, from the "brand" section of its import.config.json.
// Usage: node scripts/pipeline/trial/capture-brand.mjs <id> [<id> ...]    (or --check to only report)
import { brandErrors, captureBrand } from "./brand.mjs";

const args = process.argv.slice(2), check = args.includes("--check");
let failed = false;
for (const id of args.filter((a) => !a.startsWith("--"))) {
  if (!check) {
    try { const logo = await captureBrand(id); console.log(`${id}: logo ${logo.path} from ${logo.sourceUrl}`); }
    catch (error) { console.error(`! ${error.message}`); failed = true; continue; }
  }
  const errors = brandErrors(id);
  for (const e of errors) console.error(`! ${e}`);
  if (errors.length) failed = true; else console.log(`✓ ${id}: logo and cover color ready`);
}
process.exit(failed ? 1 : 0);
