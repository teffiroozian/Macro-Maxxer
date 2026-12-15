"use client";

import { useMemo, useRef } from "react";
import AppButton from "@/components/ui/AppButton";
import Dialog from "@/components/ui/Dialog";
import { useCartAddConfirmation } from "@/components/CartAddConfirmationContext";
import { useCart } from "@/stores/cartStore";
import { getAllRestaurants } from "@/lib/restaurants";
import { IS_CAPACITOR_BUILD } from "@/lib/buildTarget";
import { FormSheet } from "@/components/native/kit/Sheet";
import OrderSwitchSheet from "@/components/native/order/OrderSwitchSheet";
import { itemCount } from "@/lib/native/savedLibrary";

export default function CrossRestaurantCartDialog() {
  const { pendingConflict, pendingRepeat, confirmRepeat, confirmAddAnyway, confirmReplaceCart, cancelPendingAdd } = useCartAddConfirmation();
  const { items } = useCart();
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const restaurants = useMemo(() => getAllRestaurants(), []);

  // Only the app adds whole saved meals, so only it asks about a repeat.
  if (pendingRepeat) {
    return (
      <FormSheet title="Already in your order" onClose={cancelPendingAdd}
        secondary={{ label: "Cancel", onClick: cancelPendingAdd }}
        primary={{ label: "Add again", onClick: confirmRepeat }}>
        <p className="text-base leading-[22px] text-slate-600 dark:text-slate-300">{pendingRepeat.name} is already in your order. Add it a second time?</p>
      </FormSheet>
    );
  }
  if (!pendingConflict) {
    return null;
  }

  const restaurantName = (id: string) => restaurants.find((restaurant) => restaurant.id === id)?.name ?? id;
  const existingRestaurantNames = Array.from(new Set(items.map((item) => item.restaurantId))).map(restaurantName);
  const several = pendingConflict.items.length > 1;
  if (IS_CAPACITOR_BUILD) {
    const pick = (list: { restaurantId: string }[]) => Array.from(new Set(list.map((item) => item.restaurantId))).flatMap((id) => restaurants.find((r) => r.id === id) ?? []);
    return <OrderSwitchSheet current={pick(items)} next={pick(pendingConflict.items)} count={itemCount(items)} onReplace={confirmReplaceCart} onKeepBoth={confirmAddAnyway} onClose={cancelPendingAdd} />;
  }
  const newRestaurantName = Array.from(new Set(pendingConflict.items.map((item) => item.restaurantId))).map(restaurantName).join(" and ");

  return (
    <Dialog
      onClose={cancelPendingAdd}
      titleId="cross-restaurant-dialog-title"
      descriptionId="cross-restaurant-dialog-description"
      initialFocusRef={cancelButtonRef}
      presentation={IS_CAPACITOR_BUILD ? "bottom-sheet" : "responsive"}
    >
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
        Different Restaurant
      </p>
      <h2 id="cross-restaurant-dialog-title" className="mt-2 text-xl font-bold text-slate-900 dark:text-slate-100">
        Add from {newRestaurantName}?
      </h2>
      <p id="cross-restaurant-dialog-description" className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
        Your meal has items from {existingRestaurantNames.join(", ")}. You can add {several ? "these items" : "this item"} alongside them, or
        replace your meal so it only contains {several ? "these items" : "this item"}.
      </p>
      <div className="mt-5 flex flex-col gap-2">
        <AppButton variant="primary" size="md" onClick={confirmAddAnyway}>
          Add Anyway
        </AppButton>
        <AppButton variant="secondary" size="md" onClick={confirmReplaceCart}>
          Replace Meal
        </AppButton>
        <AppButton ref={cancelButtonRef} variant="ghost" size="md" onClick={cancelPendingAdd}>
          Cancel
        </AppButton>
      </div>
    </Dialog>
  );
}
