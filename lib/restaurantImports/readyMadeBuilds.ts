import { evaluateOrdering } from "@/lib/ordering/evaluate";
import type { MenuItem } from "@/types/menu";
import type { Nutrition } from "@/types/nutrition";
import type { OrderingGroup, OrderingOption, SavedOrdering } from "@/types/ordering";

// Ready-made items at build-your-own restaurants (CAVA's Greek Chicken) open in the same builder as a
// scratch build, with their published recipe already picked, like Chipotle's ready-made meals. The import
// stores each item's recipe as the restaurant words it; this places every part on the restaurant's own
// builder. An item only opens this way when every part finds its place and the parts add up to the
// published total within rounding; anything else keeps its normal item page.

type RecipeRules = {
  // The restaurant's recipe wording -> its builder's option names, first one the builder offers.
  names: Record<string, string[]>;
  // Recipe words that are the base itself, and the builder they call for.
  base: Record<string, string>;
};

const RULES: Record<string, RecipeRules> = {
  cava: {
    names: {
      hummus: ["Traditional Hummus"], feta: ["Crumbled Feta"], cucumber: ["Persian Cucumber"], corn: ["Fire-Roasted Corn"],
      pickles: ["Salt-Brined Pickles"], olives: ["Kalamata Olives"], rice: ["Saffron Basmati Rice"], "basmati rice": ["Saffron Basmati Rice"],
      lentils: ["Black Lentils"], romaine: ["Romaine", "Shredded Romaine"], "roasted veggies": ["Roasted Vegetables"],
      "harissa vinaigrette": ["Hot Harissa Vinaigrette"], "greek goddess dressing": ["Greek Goddess"], "yogurt dill dressing": ["Yogurt Dill"],
    },
    base: { pita: "cava-pita" },
  },
};

// Each printed part is rounded, so a bowl of ten can sit this far from its printed total.
const ROUNDING_CALORIES = 20;
const CORE = ["calories", "protein", "carbs", "totalFat"] as const;
const OPTIONAL = ["satFat", "transFat", "cholesterol", "sodium", "fiber", "sugars"] as const;
const MEAL_ROLES = new Set(["side", "drink", "included-dessert"]);

export type ReadyMadeBuild = { builder: MenuItem; item: MenuItem; quantities: SavedOrdering["quantities"] };

const path = (...parts: string[]) => parts.map((part) => `/${encodeURIComponent(part)}`).join("");
const isSplit = (group: OrderingGroup) => group.options.length === 2 && group.options[0].id === "full" && group.options[1].id === "halves";

export function readyMadeRecipe(item: MenuItem): string[] | undefined {
  const recipe = item.source?.generated?.menu.defaultRecipe;
  if (!Array.isArray(recipe) || typeof recipe[0] !== "string") return undefined;
  const parts = recipe[0].split(",").map((part) => part.trim().toLowerCase().replace(/^and /, "").replace(/^half /, "")).filter(Boolean);
  // "cucumber, tomato" is the one "Tomato + Cucumber" topping.
  return parts.includes("tomato") && parts.includes("cucumber")
    ? [...parts.filter((part) => part !== "tomato" && part !== "cucumber"), "tomato + cucumber"]
    : parts;
}

// Puts every recipe part on one builder, or undefined when a part has no place there.
function placeRecipe(groups: OrderingGroup[], parts: string[], names: RecipeRules["names"]) {
  const open = new Set(parts);
  const quantities: SavedOrdering["quantities"] = {};
  const take = (options: OrderingOption[]) => {
    const taken: OrderingOption[] = [];
    for (const part of [...open]) {
      const option = (names[part] ?? [part]).flatMap((name) => options.find((entry) => entry.label.toLowerCase() === name.toLowerCase()) ?? [])[0];
      if (option) { taken.push(option); open.delete(part); }
    }
    return taken;
  };
  for (const group of groups) {
    if (group.options.every((option) => MEAL_ROLES.has(option.role ?? ""))) continue;
    if (isSplit(group)) {
      const [full, halves] = group.options;
      const taken = take(full.groups![0].options);
      if (taken.length > 2 || (!taken.length && group.min > 0)) return undefined;
      if (!taken.length) continue;
      const branch = taken.length === 2 ? halves : full;
      for (const option of [full, halves]) quantities[path(group.id, option.id)] = Number(option === branch);
      for (const option of taken) quantities[path(group.id, branch.id, branch.groups![0].id, option.id)] = 1;
      continue;
    }
    const taken = take(group.options);
    if (taken.length < group.min || (group.max !== null && taken.length > group.max)) return undefined;
    // Two dressings share one dressing's worth, half of each.
    const halved = /dressing/i.test(group.id) && taken.length === 2;
    for (const option of taken) {
      quantities[path(group.id, option.id)] = 1;
      const serving = option.groups?.find((child) => child.id === "serving");
      if (!serving) continue;
      const wanted = halved ? "half" : "regular";
      if (!serving.options.some((entry) => entry.id === wanted)) return undefined;
      for (const entry of serving.options) quantities[path(group.id, option.id, "serving", entry.id)] = Number(entry.id === wanted);
    }
  }
  return open.size ? undefined : quantities;
}

export function resolveReadyMadeBuild(restaurantId: string, item: MenuItem, menuItems: MenuItem[]): ReadyMadeBuild | undefined {
  const rules = RULES[restaurantId];
  const recipe = rules && !item.orderingPlan ? readyMadeRecipe(item) : undefined;
  if (!recipe) return undefined;
  const wantedBuilder = recipe.map((part) => rules.base[part]).find(Boolean);
  const parts = recipe.filter((part) => !rules.base[part]);
  const published = item.nutrition;
  let best: { off: number; build: ReadyMadeBuild } | undefined;
  for (const builder of menuItems) {
    const plan = builder.orderingPlan;
    if (!plan || (wantedBuilder ? builder.id !== wantedBuilder : Object.values(rules.base).includes(builder.id ?? ""))) continue;
    const quantities = placeRecipe(plan.groups, parts, rules.names);
    const sum = quantities ? evaluateOrdering(plan, quantities).nutrition : undefined;
    if (!quantities || !sum) continue;
    const off = Math.abs(sum.calories - published.calories);
    if (off > ROUNDING_CALORIES || (best && best.off <= off)) continue;
    // The published total is the truth: the rounding left over sits in the base, so the bowl opens on
    // exactly the number its card shows and each change moves it by that part's own number.
    const base: Nutrition = { ...plan.baseNutrition };
    for (const key of CORE) base[key] += published[key] - sum[key];
    for (const key of OPTIONAL) {
      if (published[key] === undefined || sum[key] === undefined || base[key] === undefined) delete base[key];
      else base[key]! += published[key]! - sum[key]!;
    }
    best = { off, build: { builder, quantities, item: { ...item, orderingPlan: { ...plan, id: `${plan.id}:${item.id}`, baseNutrition: base, carriesRounding: true } } } };
  }
  return best?.build;
}
