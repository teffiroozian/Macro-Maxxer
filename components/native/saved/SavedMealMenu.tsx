"use client";
import { Copy, Pencil, TextCursorInput, Trash2 } from "lucide-react";
import type { SavedMeal } from "@/lib/native/homeCollections";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import SavedCover from "./SavedCover";
import SavedPlace from "./SavedPlace";
import { ActionSheet } from "@/components/native/kit/Sheet";

// The saved meal card's 3 dots. Adding is the card's + and opening is a tap.
export default function SavedMealMenu({ meal, restaurants, onRename, onEdit, onDuplicate, onDelete, onClose }: {
  meal: SavedMeal;
  restaurants: RestaurantIndexEntry[];
  onRename: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  return (
    <ActionSheet
      title={meal.name}
      subtitle={<SavedPlace items={meal.items} restaurants={restaurants} withCount />}
      lead={<SavedCover items={meal.items} restaurants={restaurants} compact className="size-[60px] shrink-0 rounded-[18px]" />}
      onClose={onClose}
      actions={[
        { label: "Rename", icon: TextCursorInput, onSelect: onRename },
        { label: "Edit", icon: Pencil, onSelect: onEdit },
        { label: "Duplicate", icon: Copy, onSelect: onDuplicate },
        { label: "Delete", icon: Trash2, destructive: true, onSelect: onDelete },
      ]}
    />
  );
}
