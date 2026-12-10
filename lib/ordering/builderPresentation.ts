import type { MenuItem } from "@/types/menu";
import { getStaticBuilderGroups, getBuilderPortionOptions } from "./builderInteractions";
import type { OrderingPlan } from "@/types/ordering";
import type { ActiveOrderingGroup } from "./evaluate";

// Presentation ids are engine paths. Filters/sorting never rewrite selections,
// source labels, effects, or serving evidence.
export function getOrderingGroupItems({group,options}:ActiveOrderingGroup):MenuItem[] {
  return options.flatMap(({option,path},index)=>{
    const servingGroup=option.groups?.find(child=>child.id==="serving");
    const regular=servingGroup?getBuilderPortionOptions(servingGroup).find(portion=>portion.label==="Regular"):undefined;
    const effect=regular?.effect??option.effect;
    if(effect.kind==="none")return [];
    const evidence=regular?.provenance??option.provenance;
    return [{id:path,name:option.label,image:"",category:group.label,categories:[group.label],servingType:"addon",nutrition:effect.nutrition,defaultOrder:index,
      importClassification:{capabilities:["standard"],availability:{kind:"permanent"},nutrition:evidence?.estimated?"estimated":"official"}}];
  });
}
export function getOrderingBuilderItems(groups:ActiveOrderingGroup[]):MenuItem[]{
  return groups.flatMap(group=>{
    const items=getOrderingGroupItems(group),ids=new Set(items.map(item=>item.id));
    return [...items,...group.options.flatMap(option=>option.instances.flatMap(instance=>getOrderingBuilderItems(instance.children.filter(child=>child.group.id!=="serving"||!ids.has(option.path)))))];
  });
}

export function getOrderingSelectedEntries(groups:ActiveOrderingGroup[]) {
  const selected:Array<{categoryKey:string;categoryLabel:string;entries:Array<[string,{item:MenuItem;quantity:number}]>}> = [];
  function walk(active:ActiveOrderingGroup[],parentLabel?:string){
    for(const {group,path,options}of active){
      const entries:Array<[string,{item:MenuItem;quantity:number}]>=[];
      for(const entry of options){
        if(entry.quantity<=0)continue;
        if(entry.option.effect.kind!=="none")entries.push([entry.path,{item:{id:entry.path,name:group.id==="serving"&&parentLabel?parentLabel:entry.option.label,
          image:"",defaultOrder:entries.length,categories:[group.label],category:group.label,servingType:"addon",nutrition:entry.option.effect.nutrition},quantity:entry.quantity*entry.parentQuantity}]);
        for(const instance of entry.instances)walk(instance.children,group.id==="serving"?parentLabel:entry.option.label);
      }
      if(entries.length)selected.push({categoryKey:path,categoryLabel:group.label,entries});
    }
  }
  walk(groups);return selected;
}

export function getOrderingIncludedIngredients(item:MenuItem,plan:OrderingPlan):MenuItem[]{
  if(!plan.baseProvenance||!Object.values(plan.baseNutrition).some(value=>typeof value==="number"&&value>0))return [];
  return [{id:`included-base:${item.id}`,name:plan.includedBase?.label??"Included base",image:plan.includedBase?.image??item.image,
    defaultOrder:-1,category:"Included Ingredients",categories:["Included Ingredients"],servingType:"addon",nutrition:plan.baseNutrition,
    importClassification:{capabilities:["standard"],availability:{kind:"permanent"},nutrition:plan.baseProvenance.estimated?"estimated":"official"}}];
}

export type BuilderRankingCatalog={items:MenuItem[];byGroupPath:ReadonlyMap<string,MenuItem[]>};
export function getBuilderRankingCatalog(plan:OrderingPlan):BuilderRankingCatalog{
  const byGroupPath=new Map<string,MenuItem[]>(),items:MenuItem[]=[];
  function visit(groups:ActiveOrderingGroup[]){
    for(const group of groups){
      const rows=getOrderingGroupItems(group);byGroupPath.set(group.path,rows);items.push(...rows);
      const ids=new Set(rows.map(row=>row.id));
      for(const entry of group.options)for(const instance of entry.instances)visit(instance.children.filter(child=>child.group.id!=="serving"||!ids.has(entry.path)));
    }
  }
  visit(getStaticBuilderGroups(plan));return {items,byGroupPath};
}
