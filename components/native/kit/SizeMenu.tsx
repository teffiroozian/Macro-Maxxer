"use client";
import PortionMenu from "@/components/native/kit/PortionMenu";
import { resolveMenuItemVariantNutrition } from "@/lib/nutrition";
import { sizeText } from "@/lib/native/orderSizes";
import type { ItemVariant, MenuItem } from "@/types/menu";

// The size or flavor you can change in place on a menu card, the Review panel and Your Order: the same
// grey pill and Apple menu as a builder's portions (Tef, 2026-12-23).
export default function SizeMenu({ name, item, sizes, current, onPick, className = "mt-1.5" }: {
  name: string;
  item: MenuItem;
  sizes: ItemVariant[];
  current?: ItemVariant;
  onPick: (variant: ItemVariant) => void;
  className?: string;
}) {
  return (
    <PortionMenu label={`${name} size`} selected={current?.id} fallback={current ? sizeText(current.label) : "Size"} className={className}
      options={sizes.map((size) => ({ id: size.id, label: sizeText(size.label), calories: resolveMenuItemVariantNutrition(item, size).calories }))}
      onSelect={(id) => { const size = sizes.find((entry) => entry.id === id); if (size) onPick(size); }} />
  );
}
