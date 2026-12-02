import reviewed from "@/data/menu-portions/reviewed.json";
import type { MenuItem, RestaurantMenu, ServingType } from "@/types/menu";
export type PortionScope="individual"|"shareable";

export function resolveServingType(record:{id:string;servingType?:ServingType;portionScope?:PortionScope},restaurantId?:string):ServingType|undefined {
  const scope=record.portionScope??(reviewed as Record<string,Record<string,{scope:string}>>)[restaurantId??""]?.[record.id]?.scope;
  return scope==="shareable"?"shareable":record.servingType;
}
export function getServingTags(record:{id:string;tags?:string[];servingType?:ServingType;portionScope?:PortionScope},restaurantId?:string):string[] {
  return [...new Set([...(record.tags??[]),...(resolveServingType(record,restaurantId)==="shareable"?["shareable-portion"]:[])])];
}
// Source portion scope is separate from customer menu categories: a shareable
// variant can remain in Entrées alongside the individual portions of its item.
export function classifyMenuServings(menu:RestaurantMenu,restaurantId:string):RestaurantMenu {
  return {...menu,items:menu.items.map((item):MenuItem=>({...item,servingType:resolveServingType(item,restaurantId)??item.servingType,tags:getServingTags(item,restaurantId),
    ...(item.variants?{variants:item.variants.map(variant=>({...variant,servingType:resolveServingType(variant,restaurantId)??variant.servingType,tags:getServingTags(variant,restaurantId)}))}:{})}))};
}
