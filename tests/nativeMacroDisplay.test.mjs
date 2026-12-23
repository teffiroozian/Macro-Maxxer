import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

// Tef's rule: every macro in the iOS app comes from components/native/kit/MacroDisplay.tsx, and each
// number is centered over its own label.
const root = path.resolve(import.meta.dirname, "..");
const native = path.join(root, "components/native");
const KIT = "components/native/kit/MacroDisplay.tsx";
// Charts, color legends and icons: they use the macro colors but show no number over a label.
const CHARTS = new Set(["components/native/order/OrderMacroBar.tsx", "components/native/order/OrderBreakdown.tsx", "components/native/restaurant/menu/MenuDisplaySheet.tsx", "components/native/restaurant/RestaurantFeaturedPicks.tsx"]);

const files = readdirSync(native, { recursive: true })
  .filter((file) => file.endsWith(".tsx"))
  .map((file) => ({ name: path.posix.join("components/native", file.split(path.sep).join("/")), source: readFileSync(path.join(native, file), "utf8") }));

test("native macros only come from the shared macro component", () => {
  const strays = files.filter(({ name, source }) => name !== KIT && !CHARTS.has(name)
    && /macroColorTokens|MACRO_LABELS|nutrition\/MacroStat|MacroTotalsGrid|text-\[#(c2410c|ca8a04|2563eb)\]|<th[^>]*>(Cal|Calories|Protein|Carbs|Fat)</.test(source));
  assert.deepEqual(strays.map(({ name }) => name), []);
});

test("the shared macro component never left- or right-aligns a number and its label", () => {
  const { source } = files.find(({ name }) => name === KIT);
  assert.doesNotMatch(source, /text-(left|right)|items-(start|end)/);
});

// Tef's rule (2026-12-23): no light green background on any button, pill or control; use the grey one.
test("native screens have no light green controls", () => {
  const strays = files.filter(({ source }) => /bg-accent-soft|bg-success-soft|bg-accent-strong\/(10|15|20)|bg-emerald-(50|100)|bg-\[#(e5f2ec|e7f3ee|ecfdf5)\]/.test(source));
  assert.deepEqual(strays.map(({ name }) => name), []);
});

// Tef's rule (2026-12-23): dropdowns open Apple's own menu, through kit/AppleMenu.tsx.
test("native dropdowns all use the Apple menu", () => {
  const strays = files.filter(({ name, source }) => name !== "components/native/kit/AppleMenu.tsx" && /<select|aria-haspopup="(listbox|menu)"/.test(source));
  assert.deepEqual(strays.map(({ name }) => name), []);
});
