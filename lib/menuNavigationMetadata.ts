import type { MenuItem, NavigationCategory } from "@/types/menu";
import snapshots from "@/data/menu-navigation/legacy-source-navigation.json";

type Snapshot = {sourceUrl:string; categories:string[]; memberships?:Record<string,Array<{label:string;itemOrder:number}>>; aliases?:Record<string,string>; itemTypes?:Record<string,string>};
// Migration for pre-contract imports. These are source snapshots, never frontend
// restaurant layouts. New imports carry the same metadata on each item directly.
export function getImportedNavigationCategories(item:MenuItem, restaurantId?:string):NavigationCategory[] {
  if (item.navigationCategories?.length) return item.navigationCategories;
  const snapshot=(snapshots as Record<string,Snapshot>)[restaurantId??""];
  if (!snapshot) return [];
  const source=(item.source?.generated?.menu??item.source?.menu) as Record<string,unknown>|undefined;
  const official=source?.officialCategories;
  const paths=source?.officialCategoryPaths;
  const ids=source?.itemIds;
  const members=Array.isArray(ids)?ids.flatMap(id=>snapshot.memberships?.[String(id)]??[]):[];
  const labels=Array.isArray(paths)?paths.map(path=>String(path).split(" > ")[0]):
    Array.isArray(official)?official.map(String).filter(label=>snapshot.categories.includes(label)):[];
  const typeLabel=typeof source?.itemType === "string"?snapshot.itemTypes?.[source.itemType]:undefined;
  const fallback=typeLabel??item.category??item.categories?.[0]??"Other";
  const selected=members.length?members:labels.length?labels.map(label=>({label,itemOrder:item.defaultOrder??0})):
    [{label:snapshot.aliases?.[fallback]??fallback,itemOrder:item.defaultOrder??0}];
  return selected.filter(({label})=>snapshot.categories.includes(label)).map(({label,itemOrder})=>({label,itemOrder,order:snapshot.categories.includes(label)?snapshot.categories.indexOf(label):snapshot.categories.length,
    sourceUrl:snapshot.sourceUrl,orderEvidence:"source_sequence"}));
}
