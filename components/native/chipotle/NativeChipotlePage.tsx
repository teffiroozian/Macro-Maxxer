"use client";
import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCartAddConfirmation } from "@/components/CartAddConfirmationContext";
import { getEntreeBaseSummary } from "@/components/restaurant-view/chipotle/entreeBaseSummary";
import type { ChipotleBuildConfiguration, ChipotleBuilderConfig } from "@/lib/restaurantBuilders/chipotle";
import { fromUniversalChipotleBuildConfiguration } from "@/lib/restaurantBuilders/chipotle/cartAdapter";
import { buildHighProteinBuildConfiguration } from "@/lib/restaurantBuilders/chipotle/highProtein";
import { useCart } from "@/stores/cartStore";
import type { CartItem } from "@/types/cart";
import type { MenuItem } from "@/types/menu";
import type { RestaurantData } from "@/types/restaurant";
import NativeRestaurantPage from "@/components/native/restaurant/NativeRestaurantPage";
import { orderingIngredientItems } from "@/lib/ordering/ingredientMenu";
import { useFinishBuild } from "@/hooks/useFinishBuild";
import ChipotleBasePicker, { type BaseCard } from "./ChipotleBasePicker";
import NativeOrderingBuilder, { type BuilderVariants } from "@/components/native/builder/NativeOrderingBuilder";
import {
  BUILD_ENTREES, buildChipotlePlan, chipotleCartItem, chipotleConfiguration, chipotlePlanContexts, chipotlePlanId, chipotleQuantities,
  isBuildEntree, type BuildEntree, type ChipotleBuildContext,
} from "@/lib/restaurantBuilders/chipotle/orderingPlans";
import type { ChipotleKidsMealId, ChipotleTacoCount } from "@/lib/restaurantBuilders/chipotle";
import { slideBack, slideForward } from "@/lib/native/pageTransition";

const NOUNS: Record<BuildEntree, string> = { bowl: "bowl", burrito: "burrito", quesadilla: "quesadilla", salad: "salad", tacos: "tacos", "kids-meal": "kid's meal" };
const BUILD_TITLES: Record<BuildEntree, string> = {
  bowl: "Bowl", burrito: "Burrito", quesadilla: "Quesadilla", salad: "Salad", tacos: "Tacos", "kids-meal": "Kid's Meal",
};

function includesText(entree: BuildEntree, description: string) {
  if (entree === "kids-meal") return "Build your own or a quesadilla, with a side and drink";
  if (!description || description === "No required ingredients") return "Includes nothing extra";
  if (description === "Base varies by selection") return description;
  return `Includes ${description.charAt(0).toLowerCase()}${description.slice(1)}`;
}

// Chipotle on iOS: pick a base, then build on one page. ?build=<base> opens the
// builder, so the system back gesture returns to the bases.
export default function NativeChipotlePage({ restaurantData }: { restaurantData: RestaurantData }) {
  const { id, logo, items, ingredients } = restaurantData;
  const config = restaurantData.builderConfig as ChipotleBuilderConfig | undefined;
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const buildParam = params.get("build");
  const entree = isBuildEntree(buildParam) && config?.entreeOptions?.[buildParam] ? buildParam : null;
  // ?preset=<item> opens a ready-made item in the builder with its
  // ingredients picked; ?edit=<cart item> does the same for a build already
  // in the order, and saves back to it.
  const cart = useCart();
  const { items: cartItems, updateItem } = cart;
  const presetParam = params.get("preset");
  const editParam = params.get("edit");
  const editing = useMemo(
    () => (editParam ? cartItems.find((item) => item.id === editParam && item.selection.type === "build-your-own") : undefined),
    [editParam, cartItems],
  );
  const presetItem = useMemo(() => (presetParam ? items.find((item) => (item.id ?? item.name) === presetParam) : undefined), [presetParam, items]);
  const startFrom = useMemo<ChipotleBuildConfiguration | undefined>(() => {
    if (editing?.selection.type === "build-your-own") return fromUniversalChipotleBuildConfiguration(editing.selection.buildConfiguration);
    if (presetItem) return buildHighProteinBuildConfiguration(presetItem, ingredients);
    return undefined;
  }, [editing, presetItem, ingredients]);
  const presetInfo = editing
    ? (editing.itemId !== `${id}-build` ? { itemId: editing.itemId, name: editing.name, image: editing.image } : undefined)
    : presetItem ? { itemId: presetItem.id ?? presetItem.name, name: presetItem.name, image: presetItem.image } : undefined;

  const { requestAddItems } = useCartAddConfirmation();
  const { dismissLastAddedPreview } = cart;
  const bases = useMemo<BaseCard[]>(() => BUILD_ENTREES.flatMap((base) => {
    const option = config?.entreeOptions?.[base];
    if (!option) return [];
    const summary = getEntreeBaseSummary(base, ingredients, config);
    return [{ id: base, label: option.label, image: option.image, startsAt: summary.nutrition, includes: includesText(base, summary.description) }];
  }), [config, ingredients]);
  // The Full menu's Ingredients view: a bowl's plan holds every ingredient at its regular portion.
  const ingredientItems = useMemo(() => orderingIngredientItems(id, [{ orderingPlan: buildChipotlePlan(chipotlePlanContexts("bowl")[0], ingredients ?? [], config).plan } as MenuItem]), [id, ingredients, config]);
  // Each screen starts at its top.
  const screen = entree ?? "bases";
  useEffect(() => {
    // Including the way back: leaving a build lands at the top of the page.
    if (!document.documentElement.classList.contains("native-restoring")) window.scrollTo({ top: 0, behavior: "instant" });
  }, [screen]);

  const open = (base: BuildEntree) => slideForward(() => router.push(`${pathname}?build=${base}`, { scroll: false }));
  const back = () => {
    if (window.history.length > 1) slideBack(() => router.back());
    else router.replace(pathname, { scroll: false });
  };

  // The Order bar shows the add, so there's no Undo toast.
  const confirmAdded = () => dismissLastAddedPreview();
  const finishBuild = useFinishBuild(Boolean(entree));
  const addBuild = (built: CartItem) => requestAddItems([built], () => { confirmAdded(); finishBuild(); });

  if (entree) {
    return (
      <ChipotleBuild
        key={`${entree}|${presetParam ?? ""}|${editParam ?? ""}|${startFrom ? "ready" : "empty"}`}
        restaurantId={id} entree={entree} ingredients={ingredients} config={config} logo={logo}
        title={presetInfo?.name ?? BUILD_TITLES[entree]} onBack={back}
        initial={startFrom} preset={presetInfo}
        submitLabel={editing ? "Update" : undefined} quantity={editing?.quantity}
        onAdd={editing
          ? (built) => {
              const { id: _id, restaurantId: _restaurant, ...changes } = built;
              updateItem(editing.id, changes);
              back();
            }
          : addBuild}
      />
    );
  }

  // Everything else is the page every restaurant has: Saved / Recent, search and the ranked Full menu.
  return (
    <NativeRestaurantPage
      restaurantData={restaurantData} ingredientItems={ingredientItems}
      builderSection={<ChipotleBasePicker bases={bases} onBuild={open} />}
    />
  );
}

// A Chipotle base on the shared builder: one ordering plan per taco count or
// kid's meal type, switched by the cards at the top; picks carry across.
function ChipotleBuild({ restaurantId, entree, ingredients, config, logo, title, onBack, onAdd, initial, preset, submitLabel, quantity }: {
  restaurantId: string;
  entree: BuildEntree;
  ingredients: RestaurantData["ingredients"];
  config?: ChipotleBuilderConfig;
  logo: string;
  title: string;
  onBack: () => void;
  onAdd: (item: CartItem) => void;
  initial?: ChipotleBuildConfiguration;
  preset?: { itemId: string; name: string; image?: string };
  submitLabel?: string;
  quantity?: number;
}) {
  const plans = useMemo(() => new Map(chipotlePlanContexts(entree).map((context) => {
    const built = buildChipotlePlan(context, ingredients ?? [], config);
    return [built.plan.id, built] as const;
  })), [entree, ingredients, config]);
  const [count, setCount] = useState<ChipotleTacoCount>(initial?.selectedTacoCount ?? 3);
  const [kidsMeal, setKidsMeal] = useState<ChipotleKidsMealId>(initial?.selectedKidsMeal ?? "build-your-own");
  const context: ChipotleBuildContext = { entree, kidsMeal, count };
  const current = plans.get(chipotlePlanId(context))!;
  const [initialQuantities] = useState(() => (initial ? chipotleQuantities(current, initial) : undefined));
  const item = useMemo(() => ({ id: current.plan.id, name: title, image: "", nutrition: current.plan.baseNutrition, orderingPlan: current.plan }) as MenuItem, [current, title]);
  const tacoImage = config?.entreeOptions?.tacos?.image;
  const variants: BuilderVariants | undefined = entree === "tacos"
    ? {
        navLabel: "Tacos", title: "How many tacos?", hint: "Fillings split across them", selected: String(count), nestGroupId: "shell",
        options: [1, 3].map((value) => ({ id: String(value), label: `${value} ${value === 1 ? "taco" : "tacos"}`, image: tacoImage, repeat: value })),
        onSelect: (value) => setCount(Number(value) as ChipotleTacoCount),
      }
    : entree === "kids-meal"
      ? {
          navLabel: "Meal", title: "Kid's meal", hint: "Comes with a side and drink", selected: kidsMeal, nestGroupId: kidsMeal === "quesadilla" ? "included" : "shell",
          options: (config?.chipotle?.kidsMealOptions ?? []).map((option) => ({ id: option.id, label: option.label, image: option.image })),
          onSelect: (value) => setKidsMeal(value as ChipotleKidsMealId),
        }
      : undefined;
  return (
    <NativeOrderingBuilder
      restaurantId={restaurantId} item={item} logo={logo} title={title} onBack={onBack} onAdd={onAdd}
      islandTitle={entree === "tacos" ? `${count} ${count === 1 ? "taco" : "tacos"}` : `Your ${NOUNS[entree]}`}
      variants={variants} initialQuantities={initialQuantities}
      adaptQuantities={(quantities, fromPlanId) => {
        const from = plans.get(fromPlanId);
        return from ? chipotleQuantities(current, chipotleConfiguration(from, quantities)) : {};
      }}
      buildCartItem={(quantities, amount) => chipotleCartItem({ chipotlePlan: current, quantities, quantity: amount, config, preset })}
      submitLabel={submitLabel} initialQuantity={quantity}
    />
  );
}
