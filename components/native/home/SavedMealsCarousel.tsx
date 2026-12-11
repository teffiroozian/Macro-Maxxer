"use client";
import Link from "@/components/native/NativeLink";
import { useCallback, useEffect, useRef, useState } from "react";
import { Copy, Pencil, Trash2, Type } from "lucide-react";
import SavedDeleteSheet from "@/components/native/saved/SavedDeleteSheet";
import { useCartAddConfirmation } from "@/components/CartAddConfirmationContext";
import NativeRestaurantLogo from "@/components/native/restaurants/NativeRestaurantLogo";
import SavedDetailSheet from "@/components/native/saved/SavedDetailSheet";
import SavedMealNameSheet from "@/components/native/saved/SavedMealNameSheet";
import SavedToast, { type SavedNotice } from "@/components/native/saved/SavedToast";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import { useSavedLibrary } from "@/hooks/useHomeCollections";
import { useMealEditActions } from "@/hooks/useMealEditActions";
import { peekMealEditFlash, takeMealEditFlash } from "@/lib/native/mealEdit";
import { buildCartMacroTotals, hasPartialCartNutritionData } from "@/lib/cart/nutrition";
import type { SavedMeal } from "@/lib/native/homeCollections";
import { restoreOrder } from "@/lib/native/orderWorkspace";
import { changeMeal, copyItems, duplicateMeal } from "@/lib/native/savedLibrary";
import { useCart } from "@/stores/cartStore";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import HomeMacroRow from "./HomeMacroRow";

type Overlay = { kind: "meal" | "rename" | "delete"; id: string };

// Tapping a meal opens its sheet right here, the same one Saved uses.
export default function SavedMealsCarousel({ restaurants }: { restaurants: RestaurantIndexEntry[] }) {
  const { meals, updateMeals } = useSavedLibrary();
  const mealEdit = useMealEditActions();
  const { items, changeItems, dismissLastAddedPreview } = useCart();
  const { requestAddItems } = useCartAddConfirmation();
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  // Opens with "Meal updated" after saving an edit on the Order page.
  const [notice, setNotice] = useState<SavedNotice | null>(() => { const text = peekMealEditFlash(); return text ? { id: Date.now(), text } : null; });
  const noticeId = useRef(0);
  const close = useCallback(() => setOverlay(null), []);
  const closeNotice = useCallback(() => setNotice(null), []);
  useEffect(() => { takeMealEditFlash(); }, []);
  const toast = notice ? <SavedToast notice={notice} onClose={closeNotice} /> : null;
  // Hidden until there is a meal: first-time Home stays short.
  if (!meals.length) return toast;

  const say = (text: string, undo?: () => void) => {
    noticeId.current += 1;
    setNotice({ id: noticeId.current, text, undo });
  };
  const add = (meal: SavedMeal) => {
    const added = copyItems(meal.items);
    const before = items;
    close();
    requestAddItems(added, ({ replaced }) => {
      dismissLastAddedPreview();
      say(`${meal.name} added to order`, () => changeItems((current) => {
        const rest = current.filter((item) => !added.some((other) => other.id === item.id));
        return replaced ? restoreOrder(rest, before) : rest;
      }));
    });
  };
  const meal = overlay ? meals.find((m) => m.id === overlay.id) : undefined;

  return (
    <section className="mt-5">
      <div className="flex h-11 items-center justify-between px-0.5">
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">Saved meals</h2>
        <Link href="/saved" className="flex h-11 items-center text-[15px] font-semibold text-accent-strong focus-ring">See all</Link>
      </div>
      <div className="native-home-carousel" aria-label="Saved meals">
        {meals.slice(0, 8).map((m) => {
          const brands = [...new Set(m.items.map((i) => i.restaurantId))].flatMap((id) => restaurants.find((r) => r.id === id) ?? []);
          const hero = m.items[0];
          return (
            <button key={m.id} type="button" onClick={() => setOverlay({ kind: "meal", id: m.id })} className="w-[300px] shrink-0 cursor-pointer snap-start overflow-hidden rounded-[28px] border border-black/8 bg-white text-left shadow-elev-2 active:scale-[.99] focus-ring dark:border-hairline dark:bg-surface-card">
              <RestaurantItemImage src={hero.image} alt="" imagePresentation={hero.imagePresentation} fallbackClassName="object-cover" containerClassName="h-[200px] overflow-hidden bg-slate-100" />
              <div className="px-[18px] pb-5 pt-4">
                <h3 className="font-heading truncate text-lg font-bold leading-6 tracking-[-0.02em]">{m.name}</h3>
                <p className="mt-1 flex items-center gap-1.5 text-[13px] text-slate-500 dark:text-slate-400">
                  {brands[0] ? <NativeRestaurantLogo src={brands[0].logo} size={18} /> : null}
                  <span className="truncate">{brands.length > 1 ? `${brands.length} restaurants` : brands[0]?.name ?? "Restaurant"}</span>
                </p>
                <div className="mt-[18px]"><HomeMacroRow totals={buildCartMacroTotals(m.items)} large approximate={hasPartialCartNutritionData(m.items)} /></div>
              </div>
            </button>
          );
        })}
      </div>
      {overlay?.kind === "meal" && meal ? (
        <SavedDetailSheet
          key="meal" title={meal.name} items={meal.items} restaurants={restaurants} listTitle="In this meal" onClose={close}
          primary={{ label: "Add to order", run: () => add(meal) }}
          actions={[
            { label: "Edit", icon: Pencil, run: () => { close(); mealEdit.start(meal); } },
            { label: "Rename", icon: Type, run: () => setOverlay({ kind: "rename", id: meal.id }) },
            { label: "Duplicate", icon: Copy, run: () => { close(); updateMeals((current) => duplicateMeal(current, meal.id)); say(`${meal.name} duplicated`); } },
            { label: "Delete", icon: Trash2, danger: true, run: () => setOverlay({ kind: "delete", id: meal.id }) },
          ]}
        />
      ) : null}
      {overlay?.kind === "delete" && meal ? (
        <SavedDeleteSheet key="delete" name={meal.name} onClose={close} onDelete={() => { close(); const removed = meal; updateMeals((current) => current.filter((m) => m.id !== removed.id)); say(`${removed.name} deleted`, () => updateMeals((current) => [...current, removed])); }} />
      ) : null}
      {overlay?.kind === "rename" && meal ? (
        <SavedMealNameSheet key="rename" title="Rename meal" initialName={meal.name} submitLabel="Save" onClose={close} onSubmit={(name) => { close(); updateMeals((current) => changeMeal(current, meal.id, { name })); say(`Renamed to ${name}`); }} />
      ) : null}
      {toast}
    </section>
  );
}
