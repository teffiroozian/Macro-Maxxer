import type { Nutrition } from "./nutrition";

export type NutritionEvidence = {
  method: 'published' | 'calorie_proportional_estimate' | 'explicit_portion' | 'qualified_value_estimate' | 'plain_water' | 'matched_serving_estimate' | 'fallback_portion_estimate';
  estimated: boolean;
  ordering: { sourceId: string; url: string; method: string; retrievedAt: string; sha256?: string; locator: string; sourceRecordId?: string };
  panel?: { sourceId: string; url: string; method: string; retrievedAt: string; sha256?: string; locator: string; sourceRecordId?: string };
  factor?: number;
  raw?: Record<string, string>;
  explanation: string;
};

export type OrderingOption = {
  importLevel?: 2 | 3;
  provenance?: NutritionEvidence;
  ingredientCategory?: string;
  id: string;
  label: string;
  min?: number;
  max?: number;
  defaultQuantity?: number;
  effect: { kind: "none" } | { kind: "add" | "included"; nutrition: Nutrition; sourceId?: string };
  itemId?: string;
  variantId?: string;
  // Row picture where the restaurant has no ingredient photo (e.g. a shared food icon).
  image?: string;
  role?: "side" | "drink" | "included-dessert" | "non-nutrition" | "ingredient";
  groups?: OrderingGroup[];
  // Give each selected copy its own child selections. Requires a finite max.
  independentCopies?: boolean;
};

export type OrderingGroup = {
  id: string;
  label: string;
  // A catalog component picker chooses a single published panel. Source
  // quantity bounds remain separate and may be absent.
  selectionMode?: "single-component";
  min: number;
  max: number | null;
  // Set by softLimits(): the store's own "up to N", kept for the label after max was lifted.
  storeLimit?: number;
  options: OrderingOption[];
};

export type OrderingPlan = {
  // Verified identity of the automatically included base panel.
  includedBase?: {label:string;image?:string};
  baseVariantId?: string;
  required?: boolean;
  savedOnly?: boolean;
  baseProvenance?: NutritionEvidence;
  provenance?: NutritionEvidence[];
  unavailable?: Array<{ name: string; group: string; reason: string;
    status?: "unavailable" | "unsupported" | "uninvestigated" | "discontinued" | "unmapped" }>;
  id: string;
  label?: string;
  baseNutrition: Nutrition;
  // The base also carries a ready-made item's rounding (a few calories either way), so with nearly
  // everything taken out a total can dip under zero; it then reads zero.
  carriesRounding?: boolean;
  groups: OrderingGroup[];
  // The meal is only whole with its mains (Panda Bowl = base + entrée): "starts at" counts them too.
  startsAsMeal?: boolean;
};

export type SavedOrdering = { planId: string; quantities: Record<string, number>; nutritionEvidence?: NutritionEvidence[] };
