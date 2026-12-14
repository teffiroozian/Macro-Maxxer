"use client";
import { Copy, Eye, Pencil, Plus, TextCursorInput, Trash2 } from "lucide-react";
import type { SavedMeal } from "@/lib/native/homeCollections";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import SavedPhoto, { leadItem } from "./SavedPhoto";
import SavedPlace from "./SavedPlace";
import { ActionSheet } from "@/components/native/kit/Sheet";

export default function SavedMealMenu({ meal, restaurants, onAdd, onView, onRename, onEdit, onDuplicate, onDelete, onClose }: {
  meal: SavedMeal;
  restaurants: RestaurantIndexEntry[];
  onAdd: () => void;
  onView: () => void;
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
      lead={<SavedPhoto item={leadItem(meal.items)} className="size-[60px] rounded-[18px]" />}
      onClose={onClose}
      actions={[
        { label: "Add to order", icon: Plus, onSelect: onAdd },
        { label: "View meal", icon: Eye, onSelect: onView },
        { label: "Rename", icon: TextCursorInput, onSelect: onRename },
        { label: "Edit items", icon: Pencil, onSelect: onEdit },
        { label: "Duplicate", icon: Copy, onSelect: onDuplicate },
        { label: "Delete", icon: Trash2, destructive: true, onSelect: onDelete },
      ]}
    />
  );
}
