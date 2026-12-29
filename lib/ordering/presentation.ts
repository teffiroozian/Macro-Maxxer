import type { MenuItem } from "../../types/menu";
import type { CoreMacros, Nutrition } from "../../types/nutrition";
import type { OrderingGroup, OrderingPlan, SavedOrdering } from "../../types/ordering";
import { evaluateOrdering } from "./evaluate";
import { presentOrderingGroups, builderSelectionChanges, type BuilderOrderingGroup } from "./builderInteractions";

const MEAL_ROLES = new Set(["side", "drink", "included-dessert"]);
const UNMET_REQUIREMENT = /: select \d+( or more|–\d+)?\.$/;
const MAIN_LABEL = /\b(mains?|proteins?|meats?|entr[ée]es?)\b/i;

// Every leaf option a group can reach, so meal and protein detection reads
// the real choices behind full/half carrier branches.
function leafOptions(group: OrderingGroup): OrderingGroup["options"] {
  return group.options.flatMap(option => option.effect.kind === "none" && option.groups?.length
    ? option.groups.flatMap(leafOptions) : [option]);
}
const isMealGroup = (group: OrderingGroup) => {
  const leaves = leafOptions(group);
  return leaves.length > 0 && leaves.every(option => MEAL_ROLES.has(option.role ?? ""));
};
// A required protein choice completes a meal; it is not part of the base.
const isMainGroup = (group: OrderingGroup) => MAIN_LABEL.test(group.label);

/** Builders whose required selections include a side or drink are complete meals (e.g. kids meals). */
export function isMealBuilder(plan: OrderingPlan) {
  return plan.groups.some(group => group.min > 0 && isMealGroup(group));
}

/**
 * Build Your Own presentation omits optional standalone sides, drinks and
 * desserts; they belong to their own menu categories. Required meal components
 * (a kids meal side or drink) stay. The source plan is unchanged, so saved
 * orders and evaluation keep every source path.
 */
export function isBuilderPresentationGroup(group: OrderingGroup) {
  return group.min > 0 || !isMealGroup(group);
}

// choiceGroups: required groups where the user picks among several options (shown as "your choice of ...").
export type StartingSummary = { nutrition: CoreMacros | null; description: string; scope?: "base" | "meal"; estimated?: boolean; choiceGroups?: string[]; includedBase?: string };

/**
 * Starting nutrition is the lowest-calorie valid base configuration: the
 * included base plus, for each required base selection, its lowest-calorie
 * published option. Required proteins are left for the user unless the builder
 * is a complete meal, in which case every required selection is filled so the
 * result is a valid order. Values come only from evaluated source panels; if
 * any candidate lacks a complete core panel, no number is shown.
 */
export function getOrderingStartingSummary(item: MenuItem): StartingSummary {
  const plan = item.orderingPlan;
  const unknown: StartingSummary = { nutrition: null, description: "Choose ingredients to calculate your meal" };
  if (!plan) return unknown;
  const meal = isMealBuilder(plan) || Boolean(plan.startsAsMeal);
  let quantities: SavedOrdering["quantities"] = {};
  const chosen: string[] = [];
  const choiceGroups: string[] = [];
  const presented = () => presentOrderingGroups(evaluateOrdering(plan, quantities).groups);
  // A pick can open a nested required group (Panda: "One base" opens the base list), so look again after each pick.
  const done = new Set<string>();
  const nextGroup = () => presented().find(active => !done.has(active.path) && active.group.min > 0 && (meal || !isMainGroup(active.group))) as BuilderOrderingGroup | undefined;
  for (let active = nextGroup(); active; active = nextGroup()) {
    done.add(active.path);
    let best: { quantities: SavedOrdering["quantities"]; calories: number; label: string } | undefined;
    for (const entry of active.options) {
      if (entry.option.max === 0) continue;
      const changes = builderSelectionChanges([active], entry.path, true);
      // "Pick 2" where one option may be taken twice (Panda Plate): take the cheapest one twice.
      const times = active.group.min > 1 && (entry.option.max ?? 1) >= active.group.min ? active.group.min : 1;
      const next = { ...quantities, ...Object.fromEntries(Object.entries(changes).map(([key, value]) => [key, value > 0 ? value * times : value])) };
      const evaluated = evaluateOrdering(plan, next);
      const preview: Nutrition | undefined = evaluated.previewNutrition;
      // Only unmet requirements for groups the user still chooses are acceptable;
      // incomplete source panels or invalid bounds never produce a number.
      if (!preview || evaluated.errors.some(error => !UNMET_REQUIREMENT.test(error))) return unknown;
      const none = /^no\b/i.test(entry.option.label);
      if (!best || preview.calories < best.calories || preview.calories === best.calories && none && !/^no\b/i.test(best.label)) best = { quantities: next, calories: preview.calories, label: entry.option.label };
    }
    if (!best) return unknown;
    if (active.options.filter(entry => entry.option.max !== 0).length > 1) choiceGroups.push(active.group.label);
    quantities = best.quantities;
    if (!/^no\b/i.test(best.label)) chosen.push(best.label);
  }
  const result = evaluateOrdering(plan, quantities);
  if (result.errors.some(error => !UNMET_REQUIREMENT.test(error))) return unknown;
  const nutrition = meal ? result.nutrition : result.previewNutrition;
  if (!nutrition) return unknown;
  const estimated = result.nutritionEvidence.some(evidence => evidence.estimated);
  const parts = [plan.includedBase?.label, ...chosen].filter(Boolean) as string[];
  return {
    nutrition: { calories: nutrition.calories, protein: nutrition.protein, carbs: nutrition.carbs, totalFat: nutrition.totalFat },
    description: parts.length ? parts.join(" + ") : "Base only",
    scope: meal ? "meal" : "base",
    estimated,
    choiceGroups,
    includedBase: plan.includedBase?.label,
  };
}
