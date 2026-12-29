import type { OrderingGroup, OrderingOption, OrderingPlan, SavedOrdering } from "@/types/ordering";
import type { ActiveOrderingGroup, ActiveOrderingOption } from "./evaluate";
import { getSplitSelectionMultiplier, toggleBuilderSelection } from "@/lib/builders/selection";

type SplitModel={source:ActiveOrderingGroup;full:OrderingOption;halves:OrderingOption;fullGroup:OrderingGroup;halfGroup:OrderingGroup};
export type BuilderOrderingOption=ActiveOrderingOption&{sourcePath?:string};
export type BuilderOrderingGroup=Omit<ActiveOrderingGroup,"options">&{options:BuilderOrderingOption[];splitSelection?:SplitModel};
export const getBuilderRankingKey=(path:string)=>path.replace(/\/@\d+(?=\/|$)/g,"/@1");
const pathFor=(parent:string,id:string)=>`${parent}/${encodeURIComponent(id)}`;
// Recognize verified alternative paths for one full serving / two halves.
// No restaurant names, inferred doubles, or new nutrition panels are introduced.
function splitModel(active:ActiveOrderingGroup):SplitModel|undefined {
  const branches=active.group.options;
  // Optional (min 0) groups can be left empty, e.g. a Chipotle bowl with no protein.
  if(branches.length!==2||active.group.min>1||active.group.max!==1)return;
  const full=branches.find(option=>option.effect.kind==="none"&&option.groups?.length===1&&option.groups[0].min===1&&(option.groups[0].max===1||option.groups[0].max===2));
  const halves=branches.find(option=>option!==full&&option.effect.kind==="none"&&option.groups?.length===1&&option.groups[0].min===2&&option.groups[0].max===2);
  if(!full||!halves)return;
  const fullGroup=full.groups![0],halfGroup=halves.groups![0];
  if(!fullGroup.options.length||fullGroup.options.length!==halfGroup.options.length)return;
  const agrees=fullGroup.options.every(option=>{
    const half=halfGroup.options.find(value=>value.id===option.id);
    if(half?.groups?.length||(option.min??0)>0||(half?.min??0)>0||option.role!=="ingredient"||half?.role!=="ingredient"||half.effect.kind!=="add")return false;
    // A full serving is one published panel, or a portion choice (Light/Regular/Extra) whose Regular the half is half of.
    const standard=standardServing(option),partial=half.effect.nutrition;
    return Boolean(standard)&&(["calories","protein","carbs","totalFat"] as const).every(key=>Math.abs(standard![key]/2-partial[key])<1e-8);
  });
  if(agrees)return {source:active,full,halves,fullGroup,halfGroup};
}
function standardServing(option:OrderingOption){
  if(!option.groups?.length)return option.effect.kind==="add"?option.effect.nutrition:undefined;
  if(option.effect.kind!=="none"||option.groups.length!==1||option.groups[0].id!=="serving")return;
  const regular=getBuilderPortionOptions(option.groups[0]).find(portion=>portion.label==="Regular");
  return regular?.effect.kind==="add"?regular.effect.nutrition:undefined;
}
export function presentOrderingGroups(groups:ActiveOrderingGroup[]):BuilderOrderingGroup[]{
  return groups.map(active=>{
    const split=splitModel(active);
    if(split){
      const {source,full,halves,fullGroup}=split;
      const halfBranch=source.options.find(option=>option.option.id===halves.id);
      const fullBranch=source.options.find(option=>option.option.id===full.id);
      const halfSelected=halfBranch?.quantity?halfBranch.instances[0]?.children[0]?.options.filter(option=>option.quantity>0)??[]:[];
      const fullSelected=fullBranch?.quantity?fullBranch.instances[0]?.children[0]?.options.filter(option=>option.quantity>0)??[]:[];
      const selected=halfSelected.length?halfSelected:fullSelected;
      return {...active,splitSelection:split,group:{...active.group,max:2,selectionMode:undefined,options:fullGroup.options},
        options:fullGroup.options.map(option=>{
          const sourceOption=selected.find(entry=>entry.option.id===option.id);
          const path=pathFor(pathFor(pathFor(active.path,full.id),fullGroup.id),option.id);
          // A single full serving keeps its own portion choice (serving) live.
          const own=sourceOption&&!halfSelected.length?sourceOption:undefined;
          return {option,path,sourcePath:sourceOption?.path??path,quantity:sourceOption?
            (halfSelected.length?sourceOption.quantity/2:sourceOption.quantity===2?2:getSplitSelectionMultiplier("normal",1)):0,parentQuantity:1,children:own?.children??[],instances:own?.instances??[]};
        })};
    }
    return {...active,options:active.options.map(entry=>({...entry,instances:entry.instances.map(instance=>({...instance,children:presentOrderingGroups(instance.children)})),children:presentOrderingGroups(entry.children)}))};
  });
}
// Double portions, like Chipotle: where a plan offers one full serving or two
// half servings of a main, a single main may also be doubled. A double is two
// of the restaurant's published full servings (2 × its verified values); no
// separate "double" panel is invented. Returns a copy; the source plan is untouched.
export function withDoublePortions(plan:OrderingPlan):OrderingPlan{
  const visit=(groups:OrderingGroup[]):OrderingGroup[]=>groups.map(group=>{
    const branches=group.options;
    // Mains and proteins only: a doubled base (greens, grains) is not a thing people order.
    const full=branches.length===2&&group.min<=1&&group.max===1&&/\b(mains?|proteins?)\b/i.test(`${group.id} ${group.label}`)?branches.find(option=>option.effect.kind==="none"&&option.groups?.length===1&&option.groups[0].min===1&&option.groups[0].max===1):undefined;
    const halves=full&&branches.find(option=>option!==full&&option.groups?.length===1&&option.groups[0].min===2&&option.groups[0].max===2);
    if(full&&halves){
      const fullGroup=full.groups![0];
      const doubled={...full,groups:[{...fullGroup,max:2,options:fullGroup.options.map(option=>({...option,max:2}))}]};
      return {...group,options:branches.map(option=>option===full?doubled:option)};
    }
    return {...group,options:branches.map(option=>option.groups?{...option,groups:visit(option.groups)}:option)};
  });
  return {...plan,groups:visit(plan.groups)};
}
export function splitDoubleChanges(group:BuilderOrderingGroup,id:string,double:boolean):SavedOrdering["quantities"]{
  const split=group.splitSelection;if(!split)return {};
  const {source,full,fullGroup}=split;
  return {[pathFor(pathFor(pathFor(source.path,full.id),fullGroup.id),group.options.find(entry=>entry.path===id)?.option.id??"")]:double?2:1};
}
export function splitSelectionChanges(group:BuilderOrderingGroup,id:string,selected:boolean):SavedOrdering["quantities"]{
  const split=group.splitSelection;if(!split)return {};
  const ids=toggleBuilderSelection(group.options.filter(option=>option.quantity>0).map(option=>option.path),id,selected,2);
  const {source,full,halves,fullGroup,halfGroup}=split;
  const changes:SavedOrdering["quantities"]={};
  changes[pathFor(source.path,full.id)]=Number(ids.length===1);
  changes[pathFor(source.path,halves.id)]=Number(ids.length===2);
  for(const entry of group.options){
    changes[pathFor(pathFor(pathFor(source.path,full.id),fullGroup.id),entry.option.id)]=Number(ids.length===1&&ids.includes(entry.path));
    changes[pathFor(pathFor(pathFor(source.path,halves.id),halfGroup.id),entry.option.id)]=Number(ids.length===2&&ids.includes(entry.path));
  }
  return changes;
}
export function builderSelectionChanges(groups:BuilderOrderingGroup[],id:string,selected:boolean):SavedOrdering["quantities"]{
  for(const active of groups){
    if(active.options.some(entry=>entry.path===id)){
      if(active.splitSelection)return splitSelectionChanges(active,id,selected);
      // A one-pick group swaps its pick, like a radio; optional ones can still be cleared.
      const single=active.group.selectionMode==="single-component"||active.group.max===1;
      return single?Object.fromEntries(active.options.map(entry=>[entry.path,Number(selected&&entry.path===id)])):{[id]:Number(selected)};
    }
    for(const entry of active.options)for(const instance of entry.instances){
      const changes=builderSelectionChanges(instance.children as BuilderOrderingGroup[],id,selected);
      if(Object.keys(changes).length)return changes;
    }
  }
  return {};
}
export function getBuilderSourcePath(groups:BuilderOrderingGroup[],id:string):string{
  for(const group of groups)for(const entry of group.options){
    if(entry.path===id)return entry.sourcePath??id;
    for(const instance of entry.instances){const path=getBuilderSourcePath(instance.children as BuilderOrderingGroup[],id);if(path!==id)return path;}
  }
  return id;
}
export function getBuilderSplitLabels(groups:BuilderOrderingGroup[]):Record<string,string>{
  return Object.fromEntries(groups.flatMap(group=>group.splitSelection?group.options.filter(entry=>entry.quantity>0).map(entry=>[entry.path,entry.quantity===0.5?"Half":entry.quantity===2?"Double":"Regular"]):
    group.options.flatMap(entry=>entry.instances.flatMap(instance=>Object.entries(getBuilderSplitLabels(instance.children as BuilderOrderingGroup[]))))));
}
// Complete standard-serving catalog: stable for the plan's lifetime, including
// choices whose source branches are currently inactive. UI state never ranks it.
export function getStaticBuilderGroups(plan:OrderingPlan):BuilderOrderingGroup[]{
  function walk(groups:OrderingGroup[],parent=""):ActiveOrderingGroup[]{
    return groups.map(group=>{const path=pathFor(parent,group.id);return {group,path,options:group.options.map(option=>{
      const optionPath=pathFor(path,option.id),scope=option.independentCopies?`${optionPath}/@1`:optionPath,children=walk(option.groups??[],scope);
      return {option,path:optionPath,quantity:0,parentQuantity:1,children,instances:[{path:scope,quantity:0,children}]};
    })};});
  }
  return presentOrderingGroups(walk(plan.groups));
}
// Only UI aliases change; saved source ids and exact serving panels stay intact.
export function getBuilderPortionOptions(group:OrderingGroup):OrderingOption[]{
  const regular=group.options.find(option=>/^(regular|normal)$/i.test(option.label));
  if(!regular)return group.options.filter(option=>!/^side$/i.test(option.label));
  const half=group.options.find(option=>/^half$/i.test(option.label));
  // Where a restaurant offers Light but no Half (Chipotle), it keeps its own word.
  const light=half?undefined:group.options.find(option=>/^light$/i.test(option.label));
  const extra=group.options.find(option=>/^(extra|double)$/i.test(option.label));
  return [half&&{...half,label:"Half"},light&&{...light,label:"Light"},{...regular,label:"Regular"},extra&&{...extra,label:"Extra"}].filter((option):option is OrderingOption=>Boolean(option));
}

export function getBuilderPortionId(group:OrderingGroup,selectedId:string):string{
  const options=getBuilderPortionOptions(group),selected=group.options.find(option=>option.id===selectedId);
  if(options.some(option=>option.id===selectedId)||!selected)return selectedId;
  return options.find(option=>option.effect.kind!=="none"&&selected.effect.kind!=="none"&&
    (["calories","protein","carbs","totalFat"] as const).every(key=>option.effect.kind!=="none"&&selected.effect.kind!=="none"&&option.effect.nutrition[key]===selected.effect.nutrition[key]))?.id??selectedId;
}

// Soft limits (Tef, 2026-12-16): an "up to N" group in a build-your-own keeps its label, but people
// can go past it, since a store will add more toppings for a price. "Pick N" groups (a plate's two
// entrees) and one-pick groups stay as they are; each option's own max (Extra = 2x) still holds.
export function softLimits(plan:OrderingPlan):OrderingPlan{
  // A one-of-N branch (Chipotle's one full protein or two halves) is a structural choice, not a
  // topping limit: its inner group stays strict so the builder still shows it as one flat list.
  const visit=(groups:OrderingGroup[],strict=false):OrderingGroup[]=>groups.map(group=>{
    const options=group.options.map(option=>option.groups?{...option,groups:visit(option.groups,group.max===1&&option.effect.kind==="none")}:option);
    const soft=!strict&&group.max!==null&&group.max>1&&group.min<group.max&&group.selectionMode!=="single-component";
    return soft?{...group,storeLimit:group.max!,max:null,options}:{...group,options};
  });
  return {...plan,groups:visit(plan.groups)};
}
