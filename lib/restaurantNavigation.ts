import { getBuilderPortionOptions } from "./ordering/builderInteractions";
import type { MenuItem, RestaurantMenu } from "../types/menu";
import type { OrderingGroup } from "../types/ordering";
import type { BuilderEntreeOption } from "../types/builder";
import { isStandaloneMenuItem } from "./menuItemCalculations";
import { getRestaurantExperience } from "./restaurantExperience";
import { getImportedNavigationCategories } from "./menuNavigationMetadata";
import { findRestaurantImage } from "./restaurantImages";

export type MenuCategory = { id: string; label: string; image: string; itemIds: string[]; order?: number; parentLabel?: string };
export type RestaurantNavigation = {
  builders: Array<{key: string; item: MenuItem; option: BuilderEntreeOption}>;
  categories: MenuCategory[];
  productIds: string[];
  supportsIngredients: boolean;
  supportsFullMenu: boolean;
};
const normalize=(value:string)=>value.trim().toLowerCase().replace(/\s+/g," ");
const isFeatured=(value:string)=>/^(featured|featured favorites|favorites|popular|recommended|highlights|the latest)$/i.test(value.trim());

export function getRestaurantNavigation(menu: Pick<RestaurantMenu,"items"|"builderConfig"|"ingredients">, restaurantId?: string):RestaurantNavigation {
  const experience=getRestaurantExperience(menu), builderIds=new Set(experience.builderItemIds);
  const entries=Object.entries(menu.builderConfig?.entreeOptions??{});
  const builders=experience.builderItemIds.flatMap(id=>{
    const item=menu.items.find(item=>item.id===id);
    if(!item||!isStandaloneMenuItem({...item,sourceOnly:false}))return [];
    const configured=entries.find(([,option])=>option.id===id);
    return [{key:configured?.[0]??id,item,option:configured?.[1]??{id,label:item.name,image:item.image}}];
  });
  builders.sort((left,right)=>entries.findIndex(([,option])=>option.id===left.item.id)-entries.findIndex(([,option])=>option.id===right.item.id));
  const products=menu.items.filter(item=>isStandaloneMenuItem(item)&&!item.ingredientRef&&!builderIds.has(item.id));
  const categories=new Map<string,MenuCategory>();
  for(const item of products){
    const imported=getImportedNavigationCategories(item,restaurantId);
    const primary=item.category??item.categories?.[0]??"Other";
    const labels=imported.length?imported.map(category=>category.label):isFeatured(primary)&&item.categories?.some(label=>!isFeatured(label))
      ? item.categories.filter(label=>!isFeatured(label)) : [primary];
    for(const label of labels){
      const id=normalize(label);if(!id)continue;
      const source=imported.find(category=>category.label===label);
      const category=categories.get(id)??{id,label,image:item.image,itemIds:[],order:source?.order??Number.MAX_SAFE_INTEGER,parentLabel:source?.parentLabel};
      if(!category.itemIds.includes(item.id))category.itemIds.push(item.id);
      if(!category.image&&item.image)category.image=item.image;
      categories.set(id,category);
    }
  }
  const grouped=[...categories.values()].sort((a,b)=>(a.order??0)-(b.order??0));
  for(const category of grouped)category.itemIds.sort((a,b)=>{
    const order=(id:string)=>getImportedNavigationCategories(products.find(item=>item.id===id)!,restaurantId).find(source=>normalize(source.label)===category.id)?.itemOrder??0;
    return order(a)-order(b);
  });
  const canonical=grouped.filter(category=>{
    const others=grouped.filter(other=>other!==category);
    if(isFeatured(category.label)&&category.itemIds.every(id=>others.some(other=>other.itemIds.includes(id))))return false;
    return !others.some(other=>other.itemIds.length===category.itemIds.length&&
      other.itemIds.every(id=>category.itemIds.includes(id))&&
      (isFeatured(category.label)&&!isFeatured(other.label)||normalize(other.label)<normalize(category.label)));
  });
  return {builders,categories:canonical.map(category => ({ ...category,
    image: restaurantId ? findRestaurantImage(restaurantId, "category", category.id)?.path ?? category.image : category.image,
  })),productIds:products.map(item=>item.id),
    supportsIngredients:builders.length>0&&(Boolean(menu.ingredients?.length)||builders.some(({item})=>item.orderingPlan?.groups.length)),
    supportsFullMenu:builders.length===0};
}

// Compare the exact servings exposed by executable builders. Identical linked
// servings coalesce; adult/kids/half and estimated recipes never substitute for
// one another. This is presentation only and never changes the plan or panel.
export function getBuilderIngredientItems(menu:Pick<RestaurantMenu,"items"|"ingredients"|"builderConfig">):MenuItem[]{
  const navigation=getRestaurantNavigation(menu);
  const rows=new Map<string,{item:MenuItem; contexts:Set<string>}>();
  for(const {item:builder} of navigation.builders){
    const plan=builder.orderingPlan;if(!plan)continue;
    function walk(groups:OrderingGroup[],category?:string,portion=""){
      for(const group of groups)for(const option of group.options){
        const section=option.ingredientCategory??category??group.label;
        const servingGroup=option.groups?.find(child=>child.id==="serving");
        const servings=servingGroup?getBuilderPortionOptions(servingGroup):undefined;
        const panels=servings?.length?servings:[option];
        if(option.role==="ingredient")for(const serving of panels){
          const effect=serving.effect,evidence=serving.provenance??option.provenance;
          if(effect.kind==="none")continue;
          const label=option.label+(servings?` (${serving.label})`:"");
          const signature=JSON.stringify([section,label,effect.nutrition,evidence?.estimated??false]);
          const key=option.itemId?`${option.itemId}${servings?`:${serving.id}`:""}`:signature;
          const row:{item:MenuItem;contexts:Set<string>}=rows.get(key)??{item:{id:`ingredient-comparison:${key}`,name:label,image:"",category:section,categories:[section],
            servingType:"addon",defaultOrder:rows.size,nutrition:effect.nutrition,ingredientRef:option.itemId,
            importClassification:{capabilities:["standard"],availability:{kind:"permanent"},nutrition:evidence?.estimated?"estimated":"official"}},contexts:new Set<string>()};
          row.contexts.add(`${builder.name}${portion?` · ${portion}`:""}`);rows.set(key,row);
        }
        if(option.groups)walk(option.groups,section,/half/i.test(option.label)?option.label:portion);
      }
    }
    walk(plan.groups);
    if(plan.baseProvenance&&[plan.baseNutrition.calories,plan.baseNutrition.protein,plan.baseNutrition.carbs,plan.baseNutrition.totalFat].every(Number.isFinite)){
      rows.set(`base:${builder.id}`,{item:{id:`ingredient-comparison:base:${builder.id}`,name:`${builder.name} — included base`,image:builder.image,
        category:"Included bases",categories:["Included bases"],servingType:"addon",defaultOrder:rows.size,nutrition:plan.baseNutrition,
        importClassification:{capabilities:["standard"],availability:{kind:"permanent"},nutrition:plan.baseProvenance.estimated?"estimated":"official"}},contexts:new Set([builder.name])});
    }
  }
  const referenced=new Set(navigation.builders.flatMap(({item})=>item.customization?.ingredientCategories?.flatMap(category=>category.ingredients)??[]));
  if(!rows.size)return (menu.ingredients??[]).filter(ingredient=>!ingredient.hideFromIngredientView||referenced.has(ingredient.id)).flatMap(ingredient=>{
    const panel=ingredient.nutrition??ingredient.variants?.find(variant=>variant.id===ingredient.defaultVariantId)?.nutrition;
    if(!panel)return [];
    return [{...ingredient,id:`ingredient-comparison:${ingredient.id}`,name:ingredient.ingredientViewName??ingredient.name,image:ingredient.image??"",
      category:ingredient.categories?.[0],servingType:"addon" as const,nutrition:panel,ingredientRef:ingredient.id}];
  });
  return [...rows.values()].map(({item,contexts})=>({...item,name:`${item.name} — ${[...contexts].join(" / ")}`}));
}
