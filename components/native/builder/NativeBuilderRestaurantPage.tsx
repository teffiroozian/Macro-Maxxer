"use client";
import { withoutAdded } from "@/lib/cart/sameItem";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCartAddConfirmation } from "@/components/CartAddConfirmationContext";
import ChipotleBasePicker, { type BaseCard } from "@/components/native/chipotle/ChipotleBasePicker";
import NativeRestaurantPage from "@/components/native/restaurant/NativeRestaurantPage";
import SavedToast, { type SavedNotice } from "@/components/native/saved/SavedToast";
import { getOrderingStartingSummary, type StartingSummary } from "@/lib/ordering/presentation";
import { useCart } from "@/stores/cartStore";
import type { CartItem } from "@/types/cart";
import type { RestaurantData } from "@/types/restaurant";
import NativeOrderingBuilder from "./NativeOrderingBuilder";
import { orderingIngredientItems } from "@/lib/ordering/ingredientMenu";
import { slideBack, slideForward } from "@/lib/native/pageTransition";

// "Whole Pita" for a fixed base; "Choice of greens + grains" where the
// user picks, instead of naming the lowest-calorie option used for the macros.
function includesText(summary: StartingSummary) {
  // A meal (kids meal) names only its first choice: "Choice of grains".
  const groups = (summary.scope === "meal" ? (summary.choiceGroups ?? []).slice(0, 1) : summary.choiceGroups ?? []).map((label) => label.replace(/^kids\s+/i, "").toLowerCase());
  const choice = groups.length ? `choice of ${groups.length > 2 ? `${groups.slice(0, -1).join(", ")} + ${groups.at(-1)}` : groups.join(" + ")}` : "";
  if (summary.includedBase) return choice ? `${summary.includedBase} + ${choice}` : summary.includedBase;
  return choice ? `C${choice.slice(1)}` : summary.description;
}

// Any restaurant whose imported menu declares builder items (CAVA, and future
// imports) gets the standard native menu plus Build Your Own cards. Builder
// items are kept out of the ranked menu; ?build=<item id> opens the builder,
// so the back gesture returns to the menu.
export default function NativeBuilderRestaurantPage({ restaurantData }: { restaurantData: RestaurantData }) {
  const { id, logo, items, experience } = restaurantData;
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const builderIds = useMemo(() => new Set(experience?.builderItemIds ?? []), [experience]);
  const builders = useMemo(() => items.filter((item) => builderIds.has(item.id ?? "") && item.orderingPlan), [items, builderIds]);
  const menuItems = useMemo(() => items.filter((item) => !builderIds.has(item.id ?? "")), [items, builderIds]);
  const ingredientItems = useMemo(() => orderingIngredientItems(id, builders), [id, builders]);
  const building = builders.find((item) => item.id === params.get("build"));
  // Coming back from a build lands at the top of the restaurant page.
  const buildingId = building?.id;
  useLayoutEffect(() => { if (!buildingId) window.scrollTo({ top: 0, behavior: "instant" }); }, [buildingId]);

  const { requestAddItems } = useCartAddConfirmation();
  const { items: cartItems, addItem, changeItems, dismissLastAddedPreview } = useCart();
  const [notice, setNotice] = useState<SavedNotice | null>(null);
  const noticeId = useRef(0);

  const builderOptions = restaurantData.builderConfig?.entreeOptions;
  const bases = useMemo<BaseCard<string>[]>(() => builders.map((item) => {
    const summary = getOrderingStartingSummary(item);
    const cover = Object.values(builderOptions ?? {}).find(option => option.id === item.id)?.image ?? item.image;
    return {
      id: item.id!, label: item.name, image: cover && cover !== "/logo.svg" ? cover : "", startsAt: summary.nutrition, includes: includesText(summary),
      startsLabel: summary.scope === "meal" ? "Meal starts at" : "Starts at",
    };
  }), [builderOptions, builders]);

  const back = () => {
    if (window.history.length > 1) slideBack(() => router.back());
    else router.replace(pathname, { scroll: false });
  };
  const addBuild = (added: CartItem, done: () => void) => {
    const before = cartItems;
    requestAddItems([added], ({ replaced }) => {
      dismissLastAddedPreview();
      noticeId.current += 1;
      setNotice({ id: noticeId.current, text: `${added.name} added to order`, undo: () => {
        changeItems((current) => withoutAdded(current, [added]));
        if (replaced) before.forEach(addItem);
        dismissLastAddedPreview();
      } });
      done();
    });
  };
  const toast = notice ? <SavedToast notice={notice} onClose={() => setNotice(null)} /> : null;

  if (building) {
    return (
      <>
        <NativeOrderingBuilder key={building.id} restaurantId={id} item={building} logo={logo} onBack={back} onAdd={addBuild} />
        {toast}
      </>
    );
  }
  return (
    <NativeRestaurantPage
      restaurantData={restaurantData}
      menuItems={menuItems}
      ingredientItems={ingredientItems}
      builderSection={bases.length ? (
        <ChipotleBasePicker<string, string> bases={bases} readyMade={[]} onBuild={(build) => slideForward(() => router.push(`${pathname}?build=${encodeURIComponent(build)}`, { scroll: false }))} onMenu={() => {}} />
      ) : null}
    />
  );
}
