"use client";
import { useEffect, useRef, useState } from "react";
import { Copy, Pencil, TextCursorInput, Trash2 } from "lucide-react";
import { kitButtonClass } from "@/components/native/kit/Button";
import { ActionSheet } from "@/components/native/kit/Sheet";
import type { SavedMeal } from "@/lib/native/homeCollections";
import { cleanMealName, MEAL_NAME_LIMIT } from "@/lib/native/savedLibrary";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import SavedCover from "./SavedCover";
import SavedPlace from "./SavedPlace";
import { field } from "./savedStyles";

// The saved meal card's 3 dots. Adding is the card's + and opening is a tap.
// Rename happens right here (Tef, 2026-12-15): the actions give way to the name field in the
// same sheet, so there is no second sheet to wait for.
export default function SavedMealMenu({ meal, restaurants, onRename, onEdit, onDuplicate, onDelete, onClose }: {
  meal: SavedMeal;
  restaurants: RestaurantIndexEntry[];
  onRename: (name: string) => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(meal.name);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!renaming) return;
    input.current?.focus();
    input.current?.select();
  }, [renaming]);
  const clean = cleanMealName(name);
  return (
    <ActionSheet
      title={renaming ? "Rename meal" : meal.name}
      subtitle={<SavedPlace items={meal.items} restaurants={restaurants} withCount />}
      lead={<SavedCover items={meal.items} restaurants={restaurants} compact className="size-[60px] shrink-0 rounded-[18px]" />}
      onClose={onClose}
      actions={[
        { label: "Rename", icon: TextCursorInput, onSelect: () => setRenaming(true) },
        { label: "Edit", icon: Pencil, onSelect: onEdit },
        { label: "Duplicate", icon: Copy, onSelect: onDuplicate },
        { label: "Delete", icon: Trash2, destructive: true, onSelect: onDelete },
      ]}
      body={renaming ? (
        <form onSubmit={(event) => { event.preventDefault(); if (clean) onRename(clean); }}>
          <input ref={input} type="text" aria-label="Meal name" value={name} maxLength={MEAL_NAME_LIMIT} autoComplete="off" enterKeyHint="done" placeholder="Name this meal" onChange={(event) => setName(event.target.value)} className={field} />
          <div className="mt-3 flex gap-2.5">
            <button type="button" onClick={() => { setRenaming(false); setName(meal.name); }} className={`flex-1 ${kitButtonClass({ kind: "secondary" })}`}>Cancel</button>
            <button type="submit" disabled={!clean || clean === meal.name} className={`flex-1 disabled:opacity-40 ${kitButtonClass()}`}>Save</button>
          </div>
        </form>
      ) : undefined}
    />
  );
}
