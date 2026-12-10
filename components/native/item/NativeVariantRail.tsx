"use client";
import { resolveMenuItemVariantNutrition } from "@/lib/nutrition";
import type { ItemVariant, MenuItem } from "@/types/menu";
import NativeChoiceSet from "./NativeChoiceLayout";
import { usableImage } from "./NativeImageWell";
import { toMacros } from "./nativeItemModel";

// Item options (cheese, size, count, flavor…): 2–4 cards or 5+ rows, see NativeChoiceSet.
export default function NativeVariantRail({ item, variants, selectedId, onSelect, fallbackImage, label = "Options", compare = false }: {
  item: MenuItem; variants: ItemVariant[]; selectedId?: string; onSelect: (id: string) => void; fallbackImage?: string; label?: string; compare?: boolean;
}) {
  const entries = variants.map((variant) => ({
    id: variant.id,
    label: variant.label,
    image: usableImage(variant.image) ?? usableImage(item.image) ?? fallbackImage,
    presentation: item.imagePresentation,
    macros: toMacros(resolveMenuItemVariantNutrition(item, variant)),
  }));
  return <NativeChoiceSet label={label} entries={entries} selectedId={selectedId} onSelect={onSelect} compare={compare} />;
}
