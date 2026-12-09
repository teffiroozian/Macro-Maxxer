// The import catalog for code run outside Next, such as the tests (tsx):
// picks by environment at run time, so it carries every option. Next builds
// never use this file: next.config.ts aliases "import-catalog" straight to
// the one catalog the build ships.
import published from "./published.json";
import preview from "../../tests/fixtures/first-launch/unverified-cava-preview.json";
import staged from "../../tests/fixtures/first-launch/staged-preview.json";
import type { ImportedCatalog } from "./types";

const dev = process.env.NODE_ENV !== "production";
const nativeBuild = process.env.NEXT_PUBLIC_CAPACITOR_BUILD === "1";
const mode = process.env.NEXT_PUBLIC_IMPORT_ACCEPTANCE_PREVIEW;

const catalog = (dev && mode === "1"
  ? preview
  : (nativeBuild && dev) || (mode === "staged" && (dev || nativeBuild))
    ? staged
    : published) as ImportedCatalog;

export default catalog;
