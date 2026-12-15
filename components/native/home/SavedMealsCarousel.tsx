"use client";
import Link from "@/components/native/NativeLink";
import { useCallback, useEffect, useRef, useState } from "react";
import SavedDeleteSheet from "@/components/native/saved/SavedDeleteSheet";
import { useCartAddConfirmation } from "@/components/CartAddConfirmationContext";
import CarouselDots, { useCarouselPage } from "./CarouselDots";
import SavedMealCard from "@/components/native/saved/SavedMealCard";
import SavedMealMenu from "@/components/native/saved/SavedMealMenu";
import SavedMealNameSheet from "@/components/native/saved/SavedMealNameSheet";
import SavedToast, { type SavedNotice } from "@/components/native/saved/SavedToast";
import { useSavedLibrary } from "@/hooks/useHomeCollections";
import { useMealEditActions } from "@/hooks/useMealEditActions";
import { peekMealEditFlash, takeMealEditFlash } from "@/lib/native/mealEdit";
import type { SavedMeal } from "@/lib/native/homeCollections";
import { restoreOrder } from "@/lib/native/orderWorkspace";
import { changeMeal, copyItems, duplicateMeal } from "@/lib/native/savedLibrary";
import { useCart } from "@/stores/cartStore";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import { useOpenSavedMeal } from "@/hooks/useOpenSavedMeal";

type Overlay = { kind: "menu" | "rename" | "delete"; id: string };

// The same card as the Saved tab: tap opens the restaurant with the meal in the order,
// + adds it, the 3 dots hold the rest.
export default function SavedMealsCarousel({ restaurants }: { restaurants: RestaurantIndexEntry[] }) {
  const [openMeal, mealSheet] = useOpenSavedMeal(restaurants);
  const { meals, updateMeals } = useSavedLibrary();
  const mealEdit = useMealEditActions();
  const { items, changeItems, dismissLastAddedPreview } = useCart();
  const { requestAddItems } = useCartAddConfirmation();
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const dots = useCarouselPage();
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
    <section className="mt-8">
      <div className="flex h-11 items-center justify-between px-0.5">
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">Saved meals</h2>
        <Link href="/saved" className="flex h-11 items-center text-[15px] font-semibold text-accent-strong focus-ring">See all</Link>
      </div>
      <div className="native-home-carousel" aria-label="Saved meals" onScroll={dots.onScroll}>
        {meals.slice(0, 5).map((m) => (
          <SavedMealCard
            key={m.id} meal={m} restaurants={restaurants} className="w-[320px] shrink-0 snap-start shadow-elev-2" coverHeight="180px"
            onOpen={() => openMeal(m)}
            onMenu={() => setOverlay({ kind: "menu", id: m.id })}
            onAdd={() => add(m)}
          />
        ))}
      </div>
      <CarouselDots count={Math.min(meals.length, 5)} page={dots.page} />
      {overlay?.kind === "menu" && meal ? (
        <SavedMealMenu
          key="menu" meal={meal} restaurants={restaurants} onClose={close}
          onRename={() => setOverlay({ kind: "rename", id: meal.id })}
          onEdit={() => { close(); mealEdit.start(meal); }}
          onDuplicate={() => { close(); updateMeals((current) => duplicateMeal(current, meal.id)); say(`${meal.name} duplicated`); }}
          onDelete={() => setOverlay({ kind: "delete", id: meal.id })}
        />
      ) : null}
      {overlay?.kind === "delete" && meal ? (
        <SavedDeleteSheet key="delete" name={meal.name} onClose={close} onDelete={() => { close(); const removed = meal; updateMeals((current) => current.filter((m) => m.id !== removed.id)); say(`${removed.name} deleted`, () => updateMeals((current) => [...current, removed])); }} />
      ) : null}
      {overlay?.kind === "rename" && meal ? (
        <SavedMealNameSheet key="rename" title="Rename meal" initialName={meal.name} submitLabel="Save" onClose={close} onSubmit={(name) => { close(); updateMeals((current) => changeMeal(current, meal.id, { name })); say(`Renamed to ${name}`); }} />
      ) : null}
      {toast}
      {mealSheet}
    </section>
  );
}
