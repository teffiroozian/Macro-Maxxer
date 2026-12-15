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
  // Saving on the meal's restaurant page stays there (Tef, 2026-12-15): the previous order comes
  // back and the page offers the updated meal for the order; swiping back returns to where the
  // edit began. Returns the saved meal when it stayed.
  const save = () => {
    if (!edit || !items.length) return null;
    const saved = copyItems(items);
    updateMeals((current) => changeMeal(current, edit.mealId, { items: saved }));
    if (window.location.pathname.startsWith("/restaurant/")) {
      setEdit(null);
      changeItems(() => edit.stash);
      return { name: edit.name, items: saved };
    }
    finish(`${edit.name} updated`);
    return null;
  };
  const cancel = () => finish(null);
  return { edit, start, save, cancel };
}
