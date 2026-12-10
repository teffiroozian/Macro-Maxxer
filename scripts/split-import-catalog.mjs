// Splits one imported-restaurant catalog (published, staged or the CAVA
// fixture) into a small list plus one menu file per restaurant, so a build
// only downloads the menus it opens. next.config.ts runs this and points the
// "import-catalog" alias at the generated module; nothing here is committed.
//
// lazy  (website): each menu is its own chunk, loaded on demand.
// eager (iPhone app): every menu is bundled up front, same as before the
//       split, because the files are local and the app reads them at once.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

export function splitImportCatalog(root, catalogFile, { eager }) {
  const source = path.resolve(root, catalogFile);
  const text = readFileSync(source, "utf8");
  const key = createHash("sha256").update(text).update(eager ? "eager" : "lazy").digest("hex").slice(0, 16);
  const outDir = path.join(root, ".import-catalog", key);
  const modulePath = path.join(outDir, "index.js");
  if (existsSync(modulePath)) return modulePath;

  const catalog = JSON.parse(text);
  const tmp = `${outDir}.tmp-${process.pid}-${Date.now()}`;
  mkdirSync(path.join(tmp, "menus"), { recursive: true });
  const ids = [];
  const list = catalog.restaurants.map(({ entry, menu }) => {
    ids.push(entry.id);
    writeFileSync(path.join(tmp, "menus", `${entry.id}.json`), JSON.stringify(menu));
    return { entry, categoryOrder: menu.categoryOrder };
  });
  writeFileSync(path.join(tmp, "list.json"), JSON.stringify(list));
  const name = (id) => JSON.stringify(id);
  const file = (id) => JSON.stringify(`./menus/${id}.json`);
  const lines = ['import list from "./list.json";', "export const restaurants = list;"];
  if (eager) {
    ids.forEach((id, i) => lines.push(`import menu${i} from ${file(id)};`));
    lines.push(`export const eagerMenus = {${ids.map((id, i) => `${name(id)}: menu${i}`).join(", ")}};`);
    lines.push("export const menuLoaders = {};");
  } else {
    lines.push("export const eagerMenus = {};");
    lines.push(`export const menuLoaders = {${ids.map((id) => `${name(id)}: () => import(${file(id)}).then((m) => m.default)`).join(", ")}};`);
  }
  writeFileSync(path.join(tmp, "index.js"), `${lines.join("\n")}\n`);
  try {
    renameSync(tmp, outDir);
  } catch (error) {
    // Another build worker finished the same split first.
    rmSync(tmp, { recursive: true, force: true });
    if (!existsSync(modulePath)) throw error;
  }
  return modulePath;
}
