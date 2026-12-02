import type { MenuItem, RestaurantMenu } from "../types/menu";
import type { RestaurantExperience } from "../types/builder";

// Capability comes from the imported model, not a brand name or menu label.
// Source roles/configuration also support menus generated before classification
// was made mandatory. A required combo selector is not a meal builder.
export function isBuilderItem(item: MenuItem, menu: Pick<RestaurantMenu, "builderConfig"> = {}): boolean {
  const role = item.source?.generated?.menu.role;
  if (item.sourceOnly && role !== "build_container") return false;
  const configured = Object.values(menu.builderConfig?.entreeOptions ?? {}).some(option => option.id === item.id);
  // Legacy adapters may expose internal recipe/size containers through a
  // parent entrée. Preserve that navigation rather than adding duplicate cards.
  if (role === "build_container" && menu.builderConfig?.entreeOptions && !item.orderingPlan?.required) return configured;
  if (item.importClassification) return item.importClassification.capabilities.includes("builder");
  return role === "configurable_builder" || role === "build_container" ||
    (!role && Object.values(menu.builderConfig?.entreeOptions ?? {}).some(option => option.id === item.id));
}

export function getRestaurantExperience(menu: Pick<RestaurantMenu, "items" | "builderConfig">): RestaurantExperience {
  const visible = menu.items.filter(item => !item.ingredientRef && (!item.sourceOnly || isBuilderItem(item, menu)));
  const builderItemIds = visible.filter(item => isBuilderItem(item, menu)).map(item => item.id);
  const standardItemIds = visible.filter(item => !isBuilderItem(item, menu)).map(item => item.id);
  return {
    structure: builderItemIds.length ? standardItemIds.length ? "hybrid" : "build-your-own" : "standard",
    builderItemIds,
    standardItemIds,
  };
}

// Recompute after projection, level merging and loading older snapshots. Never
// translate optional edits to an existing meal into a build-your-own entrée.
export function withRestaurantExperience(menu: RestaurantMenu): RestaurantMenu {
  const experience = getRestaurantExperience(menu);
  const entreeOptions = { ...menu.builderConfig?.entreeOptions };
  let addedEntry = false;
  for (const id of experience.builderItemIds) {
    if (Object.values(entreeOptions).some(option => option.id === id)) continue;
    const item = menu.items.find(item => item.id === id)!;
    addedEntry = true;
    entreeOptions[id] = { id, label: item.name, image: item.image };
  }
  return {
    ...menu,
    experience,
    hasBuildYourOwn: experience.builderItemIds.length > 0,
    ...(experience.builderItemIds.length ? { builderConfig: !addedEntry && menu.builderConfig ? menu.builderConfig : { ...menu.builderConfig, entreeOptions } } : {}),
  };
}
