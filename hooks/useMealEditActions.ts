"use client";
import { useRouter } from "next/navigation";
import { useMealEdit, useSavedLibrary } from "@/hooks/useHomeCollections";
import type { SavedMeal } from "@/lib/native/homeCollections";
import { setMealEditFlash } from "@/lib/native/mealEdit";
import { changeMeal, copyItems } from "@/lib/native/savedLibrary";
import { useCart } from "@/stores/cartStore";

// Start, save or cancel editing a saved meal. Editing happens on the meal's restaurant page
// (Tef, 2026-12-15): the Order bar there reads "Editing <meal>" with Save and Cancel.
export function useMealEditActions() {
  const router = useRouter();
  const { edit, setEdit } = useMealEdit();
  const { updateMeals } = useSavedLibrary();
  const { items, changeItems } = useCart();

  const start = (meal: SavedMeal) => {
    // Switching meals mid-edit keeps the order that was there first.
    setEdit({ mealId: meal.id, name: meal.name, stash: edit ? edit.stash : items, from: edit ? edit.from : window.location.pathname });
    changeItems(() => copyItems(meal.items));
    const restaurantId = meal.items[0]?.restaurantId;
    router.push(restaurantId ? `/restaurant/${restaurantId}` : "/cart");
  };
  const finish = (text: string | null) => {
    if (!edit) return;
    setEdit(null);
    changeItems(() => edit.stash);
    // Back to where the edit began, which shows the "updated" note.
    if (window.location.pathname !== edit.from) {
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
