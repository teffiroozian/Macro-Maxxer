"use client";
import { useRouter } from "next/navigation";
import { useMealEdit, useSavedLibrary } from "@/hooks/useHomeCollections";
import type { SavedMeal } from "@/lib/native/homeCollections";
import { setMealEditFlash } from "@/lib/native/mealEdit";
import { changeMeal, copyItems } from "@/lib/native/savedLibrary";
import { useCart } from "@/stores/cartStore";

// Start, save or cancel editing a saved meal on the Order page.
export function useMealEditActions() {
  const router = useRouter();
  const { edit, setEdit } = useMealEdit();
  const { updateMeals } = useSavedLibrary();
  const { items, changeItems } = useCart();

  const start = (meal: SavedMeal) => {
    // Switching meals mid-edit keeps the order that was there first.
    setEdit({ mealId: meal.id, name: meal.name, stash: edit ? edit.stash : items, from: edit ? edit.from : window.location.pathname });
    changeItems(() => copyItems(meal.items));
    router.push("/cart");
  };
  const finish = (text: string | null) => {
    if (!edit) return;
    setEdit(null);
    changeItems(() => edit.stash);
    // Leave the Order page for where the edit began; elsewhere, stay put.
    if (window.location.pathname.startsWith("/cart")) {
      if (text) setMealEditFlash(text);
      router.replace(edit.from);
    }
  };
  const save = () => {
    if (!edit || !items.length) return;
    updateMeals((current) => changeMeal(current, edit.mealId, { items: copyItems(items) }));
    finish(`${edit.name} updated`);
  };
  const cancel = () => finish(null);
  return { edit, start, save, cancel };
}
