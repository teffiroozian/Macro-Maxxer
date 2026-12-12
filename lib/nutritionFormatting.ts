import type { Nutrition } from "@/types/nutrition";
import { roundCalories } from "@/lib/calorieRounding";

const calories=new Intl.NumberFormat("en-US",{useGrouping:false,maximumFractionDigits:0});
const density=new Intl.NumberFormat("en-US",{useGrouping:false,maximumFractionDigits:1});
const grams=new Intl.NumberFormat("en-US",{useGrouping:false,maximumFractionDigits:0});
export const NUTRITION_DISPLAY_KEYS=["calories","protein","carbs","totalFat","satFat","transFat","cholesterol","sodium","fiber","sugars"] as const;

// Display only. Never feed these strings back into nutrition calculations,
// sorting, ordering evaluation, persisted snapshots, or cart payloads.
export function formatNutritionValue(key:keyof Nutrition,value:unknown):string {
  if(typeof value!=="number"||!Number.isFinite(value))return "—";
  const formatted=(key==="calories"?calories:grams).format(key==="calories"?roundCalories(value):value);
  return Number(formatted)===0?"0":formatted;
}
export const formatCalories=(value:unknown)=>formatNutritionValue("calories",value);
export const formatMacro=(value:unknown)=>formatNutritionValue("protein",value);

// High precision is valid source evidence. Validate finite numeric values and
// the final display contract, without rounding or rewriting imported panels.
export function getNutritionDisplayIssues(panel:Partial<Record<keyof Nutrition,unknown>>):string[]{
  return NUTRITION_DISPLAY_KEYS.flatMap(key=>{
    const value=panel[key];if(value===undefined)return [];
    if(typeof value!=="number"||!Number.isFinite(value)||value<0)return [`${key} must be a finite, non-negative number.`];
    return (/^\d+$/).test(formatNutritionValue(key,value))?[]:[`${key} violates the nutrition display format.`];
  });
}

export function validateRuntimeNutritionDisplays(value:unknown):string[]{
  const issues:string[]=[];const seen=new WeakSet<object>();
  function walk(node:unknown,path:string){
    if(!node||typeof node!=="object"||seen.has(node))return;
    seen.add(node);
    for(const [key,child]of Object.entries(node)){
      if(["source","sources","provenance","raw"].includes(key))continue;
      const label=`${path}.${key}`;
      if((key==="nutrition"||key==="baseNutrition")&&child&&typeof child==="object"&&NUTRITION_DISPLAY_KEYS.some(nutrient=>Object.hasOwn(child,nutrient)))
        issues.push(...getNutritionDisplayIssues(child).map(issue=>`${label}: ${issue}`));
      walk(child,label);
    }
  }
  walk(value,"menu");return issues;
}

// Protein Score is a density ratio, not a macro amount. Retain its established precision.
export function formatProteinDensity(value:number){return Number.isFinite(value)?density.format(value):"—";}
