#!/usr/bin/env node
// Copy the restaurant data the native SwiftUI app reads into
// ios-native/MacroMaxxer/Data. The folder is generated (gitignored):
// run `npm run native:sync-data` after data changes, then build in Xcode.
//
// Files are written flat with unique names because Xcode copies
// resources into the app bundle without their folders.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "ios-native/MacroMaxxer/Data");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const index = JSON.parse(readFileSync(path.join(root, "data/restaurants/index.json"), "utf8"));
const logos = JSON.parse(readFileSync(path.join(root, "data/restaurant-logos.json"), "utf8")).logos ?? {};

// UIImage can't read SVG, so SVG logos are rendered to PNG with Quick Look.
function logoFile(id, webPath) {
  const source = path.join(root, "public", webPath);
  if (!existsSync(source)) return undefined;
  const ext = path.extname(source).toLowerCase();
  if (ext !== ".svg") {
    const name = `logo-${id}${ext}`;
    copyFileSync(source, path.join(out, name));
    return name;
  }
  const tmp = path.join(tmpdir(), `mm-logo-${id}`);
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp);
  execFileSync("qlmanage", ["-t", "-s", "512", "-o", tmp, source], { stdio: "ignore" });
  const rendered = path.join(tmp, `${path.basename(source)}.png`);
  if (!existsSync(rendered)) return undefined;
  const name = `logo-${id}.png`;
  copyFileSync(rendered, path.join(out, name));
  return name;
}

const restaurants = index.map((entry) => {
  const menu = path.join(root, "data/restaurants", entry.menuFile);
  const menuFile = existsSync(menu) ? `menu-${entry.id}.json` : undefined;
  if (menuFile) copyFileSync(menu, path.join(out, menuFile));
  const logo = logoFile(entry.id, logos[entry.id]?.path ?? entry.logo);
  return { ...entry, menuFile, logoFile: logo };
});
writeFileSync(path.join(out, "restaurants.json"), JSON.stringify(restaurants, null, 2));
console.log(`✓ ${restaurants.length} restaurants → ios-native/MacroMaxxer/Data`);
for (const r of restaurants) console.log(`  ${r.id}: menu ${r.menuFile ? "yes" : "MISSING"}, logo ${r.logoFile ?? "MISSING"}`);
