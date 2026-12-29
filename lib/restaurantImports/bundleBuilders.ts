import type { MenuItem, RestaurantMenu } from "@/types/menu";
import type { Nutrition } from "@/types/nutrition";
import type { OrderingGroup, OrderingOption } from "@/types/ordering";

// Build-your-own meals made from a restaurant's own pick-your-parts bundles
// (Panda Express Bowl / Plate / Bigger Plate). The bundle already lists every
// base and entrée with the restaurant's numbers; here it becomes a builder
// that opens like CAVA and Chipotle. The parts themselves (plate-portion
// entrées, bases, kids-size parts) stay in the data for the bundles that use
// them, but leave the browsable menu.

type BundleBuilder = {
  id: string;
  name: string;
  fromBundle: string;
  // How many entrées the meal comes with (the same one may be picked twice).
  entrees: number;
};
type Spec = {
  category: string;
  builders: BundleBuilder[];
  // Base slot options are half portions; the full portion is the same id without this suffix.
  halfSuffix: string;
  hideCategories: string[];
  hideIdPattern?: RegExp;
};

const SPECS: Record<string, Spec> = {
  "panda-express": {
    category: "Bowls & Plates",
    builders: [
      { id: "panda-express-build-bowl", name: "Bowl", fromBundle: "panda-express-bowl", entrees: 1 },
      { id: "panda-express-build-plate", name: "Plate", fromBundle: "panda-express-plate", entrees: 2 },
      { id: "panda-express-build-bigger-plate", name: "Bigger Plate", fromBundle: "panda-express-bigger-plate", entrees: 3 },
    ],
    halfSuffix: "-half",
    hideCategories: ["Entrées · Plate Portion", "Bases · Plate Portion"],
    // Cub Meal parts: kids-size portions and the meal's drink choices.
    hideIdPattern: /-kids-size$|^panda-express-water$|^panda-express-honest-kids-/,
  },
};

const ALL = ["calories", "protein", "carbs", "totalFat", "satFat", "transFat", "cholesterol", "sodium", "fiber", "sugars"] as const;
const CORE = ALL.slice(0, 4);
const complete = (n?: Partial<Nutrition>): n is Nutrition => Boolean(n) && CORE.every((key) => Number.isFinite(n![key]) && n![key]! >= 0);
const label = (name: string) => name.replace(/\s*\((half|entrée)\)$/i, "");

function partOption(item: MenuItem, id: string): OrderingOption | undefined {
  if (!complete(item.nutrition)) return undefined;
  // An entrée with estimated numbers (Panda's Brisket and Salmon) makes the build an estimate too.
  const variant = item.variants?.find((entry) => entry.id === item.defaultVariantId);
  const from = item.source?.generated?.nutrition;
  return {
    id, label: label(item.name), max: 1, role: "ingredient", itemId: item.id,
    effect: { kind: "add", nutrition: item.nutrition },
    ...(item.image && item.image !== "/logo.svg" ? { image: item.image } : {}),
    ...(variant?.nutritionEstimated ? { provenance: {
      method: "qualified_value_estimate" as const, estimated: true, explanation: variant.estimateNote ?? "",
      ordering: { sourceId: item.id, url: String(from?.url ?? ""), method: String(from?.method ?? ""), retrievedAt: String(from?.retrievedAt ?? ""), locator: item.name },
    } } : {}),
  };
}

function makeBuilder(spec: Spec, builder: BundleBuilder, byId: Map<string, MenuItem>): MenuItem | undefined {
  const bundle = byId.get(builder.fromBundle);
  const slots = bundle?.bundle?.slots ?? [];
  const baseSlot = slots.find((slot) => slot.options.every((option) => option.itemId.endsWith(spec.halfSuffix)));
  const entreeSlot = slots.find((slot) => slot !== baseSlot && /entr/i.test(slot.label));
  if (!bundle || !baseSlot || !entreeSlot) return undefined;

  // One base, or half and half: the shape the shared builder shows as "Pick 1 or 2".
  const full: OrderingOption[] = [];
  const halves: OrderingOption[] = [];
  for (const option of baseSlot.options) {
    const half = byId.get(option.itemId);
    const whole = byId.get(option.itemId.slice(0, -spec.halfSuffix.length));
    const id = option.itemId.slice(0, -spec.halfSuffix.length);
    const h = half && partOption(half, id);
    const w = whole && partOption(whole, id);
    if (!h || !w) continue;
    full.push(w);
    halves.push(h);
  }
  const entreeOptions = entreeSlot.options.flatMap((option) => {
    const item = byId.get(option.itemId);
    const made = item && partOption(item, option.itemId);
    return made ? [{ ...made, max: builder.entrees }] : [];
  });
  if (!full.length || !entreeOptions.length) return undefined;

  const groups: OrderingGroup[] = [
    {
      id: "base", label: "Base", min: 1, max: 1, options: [
        { id: "one", label: "One base", effect: { kind: "none" }, groups: [{ id: "base-one", label: "Base", min: 1, max: 1, options: full }] },
        { id: "half-and-half", label: "Half and half", effect: { kind: "none" }, groups: [{ id: "base-halves", label: "Base", min: 2, max: 2, options: halves }] },
      ],
    },
    { id: "entrees", label: builder.entrees > 1 ? `${builder.entrees} Entrées` : "Entrée", min: builder.entrees, max: builder.entrees, options: entreeOptions },
  ];
  const zero = Object.fromEntries(ALL.map((key) => [key, 0])) as unknown as Nutrition;
  return {
    id: builder.id,
    name: builder.name,
    image: bundle.image,
    category: spec.category,
    categories: [spec.category],
    servingType: "entree",
    importClassification: { capabilities: ["builder"], availability: { kind: "permanent" }, nutrition: "calculated" },
    nutrition: bundle.nutrition,
    defaultOrder: -1,
    orderingPlan: { id: `${builder.id}:plan`, label: "Build your own", required: true, baseNutrition: zero, groups, startsAsMeal: true },
  };
}

export function addBundleBuilders(restaurantId: string, menu: RestaurantMenu): RestaurantMenu {
  const spec = SPECS[restaurantId];
  if (!spec) return menu;
  const byId = new Map(menu.items.map((item) => [item.id, item]));
  const made = spec.builders.flatMap((builder) => byId.has(builder.id) ? [] : [makeBuilder(spec, builder, byId)].filter((item): item is MenuItem => Boolean(item)));
  if (!made.length) return menu;
  const replaced = new Set(spec.builders.map((builder) => builder.fromBundle));
  const hidden = new Set(spec.hideCategories);
  const items = menu.items.map((item) => {
    // Old bundles stay resolvable for saved meals and orders, but leave the menu.
    const hide = replaced.has(item.id) || hidden.has(item.categories?.[0] ?? item.category ?? "") || Boolean(spec.hideIdPattern?.test(item.id));
    return hide && !item.sourceOnly ? { ...item, sourceOnly: true } : item;
  });
  const at = items.findIndex((item) => item.categories?.[0] === spec.category);
  items.splice(at < 0 ? 0 : at, 0, ...made);
  return { ...menu, items };
}
