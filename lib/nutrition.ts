import type { ItemVariant, MenuItem } from "@/types/menu";
import type { Nutrition } from "@/types/nutrition";
import { formatCalorieNumber } from "@/lib/calorieRounding";

export type CoreNutritionKey = "calories" | "protein" | "carbs" | "totalFat";
type OptionalNutritionKey = Exclude<keyof Nutrition, CoreNutritionKey>;

export type NutritionDataQuality = {
  isPartial: boolean;
  missingCoreFields: CoreNutritionKey[];
};

export const CORE_NUTRITION_KEYS: CoreNutritionKey[] = ["calories", "protein", "carbs", "totalFat"];

const OPTIONAL_NUTRITION_KEYS: OptionalNutritionKey[] = [
  "satFat",
  "transFat",
  "cholesterol",
  "sodium",
  "fiber",
  "sugars",
];

export const NUTRITION_KEYS: Array<keyof Nutrition> = [
  ...CORE_NUTRITION_KEYS,
  ...OPTIONAL_NUTRITION_KEYS,
];

export function asFiniteNutritionNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function hasNutritionValue(nutrition: Partial<Nutrition> | undefined, key: keyof Nutrition) {
  return nutrition ? Object.prototype.hasOwnProperty.call(nutrition, key) : false;
}

export function getProteinPer100Calories(protein: number, calories: number) {
  return calories > 0 ? (protein / calories) * 100 : undefined;
}

export type ProteinScoreTier = "elite" | "excellent" | "good" | "moderate" | "low";

// Thresholds are grounded in the actual protein-per-100-calories spread
// across the current menu data (reviewed via data/restaurants/*.json): the
// full-catalog median sits around 4.8, p75 around 6.1, and p90 around 9.35.
// "good" (6) roughly starts at p75, "excellent" (9) sits at the p90 edge,
// and "elite" (12) is reserved for the genuine outliers beyond that — not
// arbitrary round numbers.
const PROTEIN_SCORE_TIER_THRESHOLDS = {
  elite: 12,
  excellent: 9,
  good: 6,
  moderate: 3,
} as const;

export function getProteinScoreTier(proteinPer100Calories: number): ProteinScoreTier {
  if (proteinPer100Calories >= PROTEIN_SCORE_TIER_THRESHOLDS.elite) return "elite";
  if (proteinPer100Calories >= PROTEIN_SCORE_TIER_THRESHOLDS.excellent) return "excellent";
  if (proteinPer100Calories >= PROTEIN_SCORE_TIER_THRESHOLDS.good) return "good";
  if (proteinPer100Calories >= PROTEIN_SCORE_TIER_THRESHOLDS.moderate) return "moderate";
  return "low";
}

// Shared "Where it lands" tier scale for the Protein Score detail sheet —
// same five tiers/thresholds as getProteinScoreTier above, walkable in
// order for rendering a labeled scale. Elite has no real upper bound, so it
// carries a visual-only ceiling (see ELITE_VISUAL_CEILING) purely for
// positioning a value marker inside that segment; it never clamps or
// affects the displayed score itself.
export const PROTEIN_SCORE_TIER_ORDER: ProteinScoreTier[] = [
  "low",
  "moderate",
  "good",
  "excellent",
  "elite",
];

export const ELITE_VISUAL_CEILING = 18;

export const PROTEIN_SCORE_TIER_SCALE: Record<
  ProteinScoreTier,
  { label: string; tickLabel: string; min: number; max: number | null }
> = {
  low: { label: "Low", tickLabel: "0", min: 0, max: PROTEIN_SCORE_TIER_THRESHOLDS.moderate },
  moderate: { label: "Moderate", tickLabel: "3", min: PROTEIN_SCORE_TIER_THRESHOLDS.moderate, max: PROTEIN_SCORE_TIER_THRESHOLDS.good },
  good: { label: "Good", tickLabel: "6", min: PROTEIN_SCORE_TIER_THRESHOLDS.good, max: PROTEIN_SCORE_TIER_THRESHOLDS.excellent },
  excellent: { label: "Excellent", tickLabel: "9", min: PROTEIN_SCORE_TIER_THRESHOLDS.excellent, max: PROTEIN_SCORE_TIER_THRESHOLDS.elite },
  elite: { label: "Elite", tickLabel: "12+", min: PROTEIN_SCORE_TIER_THRESHOLDS.elite, max: null },
};

export function addNutritionValues(baseValue?: number, deltaValue?: number) {
  if (baseValue === undefined && deltaValue === undefined) return undefined;
  return (baseValue ?? 0) + (deltaValue ?? 0);
}

export function addNutrition(total: Nutrition, next: Partial<Nutrition> | undefined, multiplier = 1): Nutrition {
  const sum: Nutrition = { ...total };

  for (const key of NUTRITION_KEYS) {
    const value = asFiniteNutritionNumber(next?.[key]);
    if (value === undefined) continue;
    sum[key] = (sum[key] ?? 0) + value * multiplier;
  }

  return sum;
}

export function scaleNutrition(nutrition: Partial<Nutrition> | undefined, multiplier: number, missingAs = 0): Nutrition {
  const normalized = normalizeNutrition(nutrition, missingAs);

  return Object.fromEntries(
    Object.entries(normalized).map(([key, value]) => [key, value * multiplier]),
  ) as Nutrition;
}

export function getNutritionDataQuality(nutrition?: Partial<Nutrition> | null): NutritionDataQuality {
  const source = nutrition ?? undefined;
  const missingCoreFields = CORE_NUTRITION_KEYS.filter(
    (key) => !hasNutritionValue(source, key) || asFiniteNutritionNumber(source?.[key]) === undefined,
  );

  return {
    isPartial: missingCoreFields.length > 0,
    missingCoreFields,
  };
}

/**
 * Converts nutrition data into the complete shape the UI expects.
 *
 * Missing or non-finite core values are converted to 0 for UI safety. A displayed
 * 0 can therefore mean "missing data" rather than a confirmed true zero. Use
 * getNutritionDataQuality before normalizing when callers need to preserve that
 * distinction.
 */
export function normalizeNutrition(nutrition?: Partial<Nutrition> | null, missingAs = 0): Nutrition {
  const source = nutrition ?? {};

  // Display paths pass NaN so a missing macro renders as "—", never 0.
  const normalized: Nutrition = {
    calories: asFiniteNutritionNumber(source.calories) ?? missingAs,
    protein: asFiniteNutritionNumber(source.protein) ?? missingAs,
    carbs: asFiniteNutritionNumber(source.carbs) ?? missingAs,
    totalFat: asFiniteNutritionNumber(source.totalFat) ?? missingAs,
  };

  for (const key of OPTIONAL_NUTRITION_KEYS) {
    const value = asFiniteNutritionNumber(source[key]);
    if (value !== undefined) {
      normalized[key] = value;
    }
  }

  return normalized;
}

export function resolveMenuItemVariantNutrition(
  item: MenuItem,
  variant?: ItemVariant,
  missingAs = 0,
): Nutrition {
  if (!variant) {
    return normalizeNutrition(item.nutrition, missingAs);
  }

  const multiplier = variant.nutritionMultiplier;
  if (typeof multiplier !== "number" || !Number.isFinite(multiplier)) {
    return normalizeNutrition(variant.nutrition, missingAs);
  }

  const variants = item.variants ?? [];
  const baseVariant =
    (item.defaultVariantId
      ? variants.find(
          (candidate) =>
            candidate.id === item.defaultVariantId && candidate.id !== variant.id,
        )
      : undefined) ?? variants.find((candidate) => candidate.id !== variant.id);
  const scaledNutrition = scaleNutrition(baseVariant?.nutrition ?? item.nutrition, multiplier, missingAs);

  for (const key of NUTRITION_KEYS) {
    if (hasNutritionValue(variant.nutrition, key)) {
      const value = asFiniteNutritionNumber(variant.nutrition?.[key]);
      if (value !== undefined) {
        scaledNutrition[key] = value;
      }
    }
  }

  return scaledNutrition;
}

export function getDefaultMenuItemNutrition(item: MenuItem, missingAs = 0): Nutrition {
  // A bundle with nothing picked by default has no total: shown as "—", skipped by picks and rankings.
  if (bundleHasNoDefaultPicks(item)) return { calories: NaN, protein: NaN, carbs: NaN, totalFat: NaN };
  const variants = item.variants ?? [];
  const defaultVariant =
    (item.defaultVariantId
      ? variants.find((variant) => variant.id === item.defaultVariantId)
      : undefined) ??
    variants[0];

  return resolveMenuItemVariantNutrition(item, defaultVariant, missingAs);
}

function bundleHasNoDefaultPicks(item: MenuItem): boolean {
  return Boolean(item.bundle?.slots.some((slot) =>
    (slot.kind === "choice" || slot.kind === "group" || slot.kind === "mix") && !(slot.defaultItemIds?.length)));
}

/**
 * Resolves nutrition carried by a parent-item -> ingredient relationship.
 * Variant context wins when present because a family item can select a
 * different official modifier unit for each size/child item.
 */
export function resolveIngredientRelationshipNutrition(
  item: MenuItem,
  ingredientId: string,
  variant?: ItemVariant,
): Nutrition | undefined {
  const relationship =
    variant?.ingredientNutritionContexts?.[ingredientId] ??
    item.ingredientNutritionContexts?.[ingredientId];

  return relationship ? normalizeNutrition(relationship.nutrition) : undefined;
}

// ---------------------------------------------------------------------------
// Partial-nutrition totals. One source of truth for every combined total
// (item options/meals, BYO builds, bundles, cart, order, saved, export).
// A macro no part lists is "none" (shown "—"); a macro only some parts list is
// "partial" (shown as the known minimum with "+"). Never fills in a value.

export type MacroCoverage = "complete" | "partial" | "none";

export type NutritionPart = {
  key: string;
  label: string;
  nutrition?: Partial<Nutrition> | null;
  quantity?: number;
};

export type NutritionBreakdownRow = {
  key: string;
  label: string;
  quantity: number;
  values: Record<CoreNutritionKey, number | undefined>;
  missing: CoreNutritionKey[];
};

export type NutritionCoverageTotals = {
  totals: Record<CoreNutritionKey, number>;
  coverage: Record<CoreNutritionKey, MacroCoverage>;
  rows: NutritionBreakdownRow[];
  isComplete: boolean;
  caloriesComplete: boolean;
};

export function sumNutritionWithCoverage(parts: NutritionPart[]): NutritionCoverageTotals {
  const rows: NutritionBreakdownRow[] = parts
    .map((part) => {
      const quantity = Number.isFinite(part.quantity) && (part.quantity ?? 0) > 0 ? (part.quantity as number) : 1;
      const values = Object.fromEntries(
        CORE_NUTRITION_KEYS.map((key) => {
          const value = asFiniteNutritionNumber(part.nutrition?.[key]);
          return [key, value === undefined ? undefined : value * quantity];
        }),
      ) as Record<CoreNutritionKey, number | undefined>;
      return { key: part.key, label: part.label, quantity, values, missing: CORE_NUTRITION_KEYS.filter((key) => values[key] === undefined) };
    });

  const totals = {} as Record<CoreNutritionKey, number>;
  const coverage = {} as Record<CoreNutritionKey, MacroCoverage>;
  for (const key of CORE_NUTRITION_KEYS) {
    const known = rows.filter((row) => row.values[key] !== undefined);
    totals[key] = known.length ? known.reduce((sum, row) => sum + (row.values[key] as number), 0) : NaN;
    coverage[key] = rows.length === 0 || known.length === 0 ? "none" : known.length === rows.length ? "complete" : "partial";
  }
  if (rows.length === 0) for (const key of CORE_NUTRITION_KEYS) totals[key] = 0;
  if (rows.length === 0) for (const key of CORE_NUTRITION_KEYS) coverage[key] = "complete";

  return {
    totals,
    coverage,
    rows,
    isComplete: CORE_NUTRITION_KEYS.every((key) => coverage[key] === "complete"),
    caloriesComplete: coverage.calories === "complete",
  };
}

export function scaleCoverageTotals(result: NutritionCoverageTotals, multiplier: number): NutritionCoverageTotals {
  if (multiplier === 1) return result;
  const scale = (values: Record<CoreNutritionKey, number | undefined>) =>
    Object.fromEntries(CORE_NUTRITION_KEYS.map((key) => [key, values[key] === undefined ? undefined : (values[key] as number) * multiplier])) as Record<CoreNutritionKey, number>;
  return {
    ...result,
    totals: scale(result.totals),
    rows: result.rows.map((row) => ({ ...row, quantity: row.quantity * multiplier, values: scale(row.values) })),
  };
}

const MACRO_WORDS: Record<CoreNutritionKey, string> = { calories: "calories", protein: "protein", carbs: "carbs", totalFat: "fat" };

function joinWords(words: string[], conjunction: string) {
  if (words.length <= 1) return words[0] ?? "";
  return `${words.slice(0, -1).join(", ")} ${conjunction} ${words[words.length - 1]}`;
}

// The one-line summary shown on the collapsed breakdown bar.
export function describeNutritionCoverage(result: NutritionCoverageTotals) {
  const incomplete = result.rows.filter((row) => row.missing.length > 0);
  if (incomplete.length === 0) return "";
  const listed = (row: NutritionBreakdownRow) => CORE_NUTRITION_KEYS.filter((key) => !row.missing.includes(key)).map((key) => MACRO_WORDS[key]);
  if (incomplete.length === 1) {
    const row = incomplete[0];
    const has = listed(row);
    if (has.length === 0) return `${row.label} doesn't list nutrition`;
    if (has.length <= 2) return `${row.label} only lists ${joinWords(has, "&")}`;
    return `${row.label} doesn't list ${joinWords(row.missing.map((key) => MACRO_WORDS[key]), "or")}`;
  }
  const same = incomplete.every((row) => row.missing.join() === incomplete[0].missing.join());
  const has = listed(incomplete[0]);
  if (same && has.length > 0 && has.length <= 2) return `${incomplete.length} items only list ${joinWords(has, "&")}`;
  if (same) return `${incomplete.length} items don't list ${joinWords(incomplete[0].missing.map((key) => MACRO_WORDS[key]), "or")}`;
  return `${incomplete.length} items don't list every macro`;
}

// "42g+" for a known minimum, "—" when nothing is listed.
export function formatCoveredMacro(key: CoreNutritionKey, value: number, coverage: MacroCoverage = "complete") {
  if (coverage === "none" || !Number.isFinite(value)) return "—";
  const text = key === "calories" ? formatCalorieNumber(value) : `${Math.round(value)}g`;
  return coverage === "partial" ? `${text}+` : text;
}

// Items with no calories are hidden from menus entirely.
export function hasListedCalories(nutrition?: Partial<Nutrition> | null) {
  return asFiniteNutritionNumber(nutrition?.calories) !== undefined;
}
