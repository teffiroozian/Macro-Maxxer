import type { CartItem } from "@/types/cart";

// Editing a saved meal borrows the Order page: the meal's items become the
// order, the order that was there waits in `stash`, and Save or Cancel puts it
// back. Stored on the device so a reload mid-edit keeps both.
export const MEAL_EDIT_KEY = "macro-maxxer:meal-edit";

// from: the page to return to when the edit ends.
export type MealEdit = { mealId: string; name: string; stash: CartItem[]; from: string };

export function parseMealEdit(raw: string | null): MealEdit | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<MealEdit>;
    return typeof value.mealId === "string" && typeof value.name === "string" && Array.isArray(value.stash)
      ? { mealId: value.mealId, name: value.name, stash: value.stash, from: typeof value.from === "string" ? value.from : "/saved" }
      : null;
  } catch {
    return null;
  }
}

// One message to show after leaving the Order page, read once by the page
// that opens next.
let flash: string | null = null;
export const setMealEditFlash = (text: string) => { flash = text; };
export const peekMealEditFlash = () => flash;
export const takeMealEditFlash = () => { const text = flash; flash = null; return text; };
