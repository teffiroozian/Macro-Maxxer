// Writes public/icons/food/<id>.svg from icons.mjs, plus a contact sheet (--sheet <file>).
import { mkdirSync, writeFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { allIcons, svgFile } from "./icons.mjs";

const outDir = join(process.cwd(), "public/icons/food");
mkdirSync(outDir, { recursive: true });
for (const f of readdirSync(outDir)) if (f.endsWith(".svg")) rmSync(join(outDir, f));
const icons = allIcons();
for (const [id, inner] of Object.entries(icons)) writeFileSync(join(outDir, `${id}.svg`), svgFile(inner));
console.log(`${Object.keys(icons).length} icons -> public/icons/food`);

const i = process.argv.indexOf("--sheet");
if (i > 0) {
  const cell = (id, bg, fg) => `<div style="width:84px;text-align:center;font:10px system-ui;color:${fg}"><svg viewBox="0 0 48 48" width="52" height="52">${icons[id]}</svg><div>${id}</div></div>`;
  const strip = (bg, fg) => `<div style="background:${bg};display:flex;flex-wrap:wrap;gap:8px 4px;padding:12px">${Object.keys(icons).map((id) => cell(id, bg, fg)).join("")}</div>`;
  writeFileSync(process.argv[i + 1], `<html><body style="margin:0;width:1200px">${strip("#1C1C1E", "#B9B7B2")}${strip("#F4F3F0", "#55534E")}</body></html>`);
}
