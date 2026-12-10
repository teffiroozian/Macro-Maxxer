// The import catalog for code run outside Next, such as the tests (tsx):
// picks by environment at run time, so it carries every option, with every
// menu loaded up front. Next builds never use this file: next.config.ts
// aliases "import-catalog" to a split copy of the one catalog the build ships
// (scripts/split-import-catalog.mjs), which has the same exports.
import published from "./published.json";
import preview from "../../tests/fixtures/first-launch/unverified-cava-preview.json";
import staged from "../../tests/fixtures/first-launch/staged-preview.json";
import type { ImportedCatalog, ImportedCatalogModule } from "./types";

const dev = process.env.NODE_ENV !== "production";
const nativeBuild = process.env.NEXT_PUBLIC_CAPACITOR_BUILD === "1";
const mode = process.env.NEXT_PUBLIC_IMPORT_ACCEPTANCE_PREVIEW;

const catalog = (dev && mode === "1"
  ? preview
  : (nativeBuild && dev) || (mode === "staged" && (dev || nativeBuild))
    ? staged
    : published) as ImportedCatalog;

export const restaurants: ImportedCatalogModule["restaurants"] = catalog.restaurants
  .map(({ entry, menu }) => ({ entry, categoryOrder: menu.categoryOrder }));
export const eagerMenus: ImportedCatalogModule["eagerMenus"] = Object.fromEntries(
  catalog.restaurants.map(({ entry, menu }) => [entry.id, menu]));
export const menuLoaders: ImportedCatalogModule["menuLoaders"] = {};
