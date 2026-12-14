// Prints a one-line summary of a menu-check report, for the weekly notification, then "changed" or "same" on line 2.
// Usage: node scripts/freshness/summarize.mjs data/freshness/reports/<date>.md
import { readFileSync } from "node:fs";
const lines = readFileSync(process.argv[2], "utf8").split("\n").filter(l => l.startsWith("- **"));
const changed = [], blocked = [];
let ok = 0;
for (const l of lines) {
  const name = /^- \*\*(.+?)\*\*/.exec(l)[1];
  const body = l.slice(l.indexOf("):") + 2);
  if (body.includes("**blocked**") || body.includes("**error**")) blocked.push(name); else ok++;
  const bits = [];
  const add = /\+(\d+) new/.exec(body), rem = /−(\d+) removed/.exec(body);
  if (add) bits.push(`+${add[1]}`);
  if (rem) bits.push(`−${rem[1]}`);
  if (body.includes("PDF changed")) bits.push("PDF changed");
  if (body.includes("new PDF link")) bits.push("new PDF link");
  if (bits.length) changed.push(`${name} ${bits.join(" ")}`);
}
console.log(changed.length
  ? `${changed.length} restaurant${changed.length > 1 ? "s" : ""} changed: ${changed.join(", ")}`
  : `No changes (${ok} ok, ${blocked.length} blocked)`);
console.log(changed.length ? "changed" : "same");
