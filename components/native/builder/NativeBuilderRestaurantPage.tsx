"use client";
import { useLayoutEffect, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCartAddConfirmation } from "@/components/CartAddConfirmationContext";
import ChipotleBasePicker, { type BaseCard } from "@/components/native/chipotle/ChipotleBasePicker";
import NativeRestaurantPage from "@/components/native/restaurant/NativeRestaurantPage";
import { useFinishBuild } from "@/hooks/useFinishBuild";
import { getOrderingStartingSummary, type StartingSummary } from "@/lib/ordering/presentation";
import { useCart } from "@/stores/cartStore";
import type { CartItem } from "@/types/cart";
import type { RestaurantData } from "@/types/restaurant";
import NativeOrderingBuilder from "./NativeOrderingBuilder";
import { resolveReadyMadeBuild } from "@/lib/restaurantImports/readyMadeBuilds";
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
  // ?preset=<item> opens a ready-made bowl or pita in the builder with its parts picked;
  // ?edit=<order item> opens one already in the order, and saves back to it.
  const { items: cartItems, updateItem, dismissLastAddedPreview } = useCart();
  const editParam = params.get("edit");
  const editing = editParam ? cartItems.find((entry) => entry.id === editParam && entry.restaurantId === id) : undefined;
  const readyId = editing?.itemId ?? params.get("preset");
  const readyMade = useMemo(() => {
    const ready = building && readyId ? items.find((entry) => entry.id === readyId) : undefined;
    return ready ? resolveReadyMadeBuild(id, ready, items) : undefined;
  }, [building, readyId, items, id]);
  // Leaving a build lands at the top, unless the page is being put back where it was.
  const buildingId = building?.id;
  useLayoutEffect(() => { if (!buildingId && !document.documentElement.classList.contains("native-restoring")) window.scrollTo({ top: 0, behavior: "instant" }); }, [buildingId]);

  const { requestAddItems } = useCartAddConfirmation();
  const finishBuild = useFinishBuild(Boolean(building));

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
  // An added build lands on the restaurant page, where the Order bar shows it.
  const addBuild = (added: CartItem) => requestAddItems([added], () => {
    dismissLastAddedPreview();
    finishBuild();
  });

  if (building && readyMade) {
    const saved = editing?.selection.type === "standard" ? editing.selection.ordering : undefined;
    return (
      <NativeOrderingBuilder key={`${readyMade.item.id}|${editParam ?? ""}`} restaurantId={id} item={readyMade.item} logo={logo} onBack={back}
        initialQuantities={saved?.planId === readyMade.item.orderingPlan!.id ? saved.quantities : readyMade.quantities}
        submitLabel={editing ? "Update" : undefined} initialQuantity={editing?.quantity}
        onAdd={editing
          ? (built) => {
              const { id: _id, restaurantId: _restaurant, ...changes } = built;
              updateItem(editing.id, changes);
              back();
            }
          : addBuild} />
    );
  }
  if (building) {
    return <NativeOrderingBuilder key={building.id} restaurantId={id} item={building} logo={logo} onBack={back} onAdd={addBuild} />;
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
