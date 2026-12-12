"use client";
import NativeComboHero from "./NativeComboHero";
import { usableImage } from "./NativeImageWell";
import { CARD_RING, CARD_RING_SELECTED, Radio, ringTransition } from "./NativeSectionCard";
import { roundCalories } from "@/lib/calorieRounding";

export default function NativeMealTypePicker({ comboType, onChange, itemImage, sideImage, drinkImage, entreeCalories, comboMinCalories, bowl = false }: {
  comboType: "just-item" | "combo-meal"; onChange: (next: "just-item" | "combo-meal") => void;
  itemImage?: string; sideImage?: string; drinkImage?: string;
  entreeCalories?: number; comboMinCalories?: number;
  // Wide, flat entrées (bowls) are drawn larger so they read at the same size as a sandwich.
  bowl?: boolean;
}) {
  const options = [{ id: "just-item" as const, label: "Entrée" }, { id: "combo-meal" as const, label: "Combo Meal" }];
  const img = (src: string | undefined, className: string, style: React.CSSProperties) => {
    const resolved = usableImage(src);
    // eslint-disable-next-line @next/next/no-img-element
    return resolved ? <img src={resolved} alt="" className={`object-contain ${className}`} style={style} /> : null;
  };
  // Combo shows the lowest possible total: entrée + lightest real side + lightest real drink.
  const cal = (id: "just-item" | "combo-meal") => {
    const value = id === "just-item" ? entreeCalories : comboMinCalories;
    if (value === undefined || !Number.isFinite(value)) return "";
    return `${roundCalories(value).toLocaleString("en-US")}${id === "combo-meal" ? "+" : ""} cal`;
  };
  return (
    <div role="radiogroup" aria-label="Order type" className="grid grid-cols-2 gap-[10px] px-5">
      {options.map((option) => {
        const selected = option.id === comboType;
        return (
          <button key={option.id} type="button" role="radio" aria-checked={selected} onClick={() => onChange(option.id)}
            className={`relative flex flex-col gap-3 rounded-[22px] bg-white px-2 pb-[14px] pt-2 dark:bg-surface-card ${ringTransition} ${selected ? CARD_RING_SELECTED : CARD_RING} focus-ring`}>
            {option.id === "just-item" ? (
              <span className="relative flex h-[136px] items-center justify-center overflow-hidden rounded-2xl bg-[#f1f5f9] dark:bg-surface-hover">
                {img(itemImage, bowl ? "relative h-[150px] w-[150px]" : "relative h-[118px] w-[118px]", {})}
              </span>
            ) : (
              <NativeComboHero itemImage={itemImage} sideImage={sideImage} drinkImage={drinkImage} bowl={bowl} className="h-[136px] rounded-2xl px-1 pt-2" />
            )}
            <span className="absolute right-[10px] top-[10px]"><Radio selected={selected} /></span>
            <span className="flex flex-col items-center gap-1">
              <span className="text-center font-heading text-[14px] font-semibold text-slate-900 dark:text-slate-50">{option.label}</span>
              {cal(option.id) ? <span className="font-heading text-[11.5px] font-semibold tabular-nums text-slate-400">{cal(option.id)}</span> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
