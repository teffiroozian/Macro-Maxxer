import { CutleryIcon } from "@/components/icons/SearchScopeIcons";
import { card, pressable } from "@/components/native/saved/savedStyles";
import { macroColorTokens } from "@/components/nutrition/macroColorTokens";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import type { CoreMacros } from "@/types/nutrition";
import type { BuildEntree, ReadyMadeGroup } from "./useChipotleBuild";

export type BaseCard = { id: BuildEntree; label: string; image: string; startsAt: CoreMacros | null; includes: string };
export type ReadyMadeCard = { id: ReadyMadeGroup; label: string; image: string; count: number; startsAt: CoreMacros | null };

const g = (value: number) => `${Math.round(value)}g`;

// Each base opens the builder; each ready-made group lists its items.
export default function ChipotleBasePicker({ bases, readyMade, onBuild, onMenu }: {
  bases: BaseCard[];
  readyMade: ReadyMadeCard[];
  onBuild: (id: BuildEntree) => void;
  onMenu: (id: ReadyMadeGroup) => void;
}) {
  return (
    <div className="px-[18px]">
      <SectionHeading id="chipotle-bases" title="Build your own" />
      <ul aria-labelledby="chipotle-bases" className="grid grid-cols-2 gap-2.5">
        {bases.map((base) => (
          <li key={base.id} className="min-w-0">
            <button
              type="button"
              onClick={() => onBuild(base.id)}
              aria-label={`Build a ${base.label}${base.startsAt ? `, starts at ${Math.round(base.startsAt.calories)} calories` : ""}`}
              className={`flex h-full w-full cursor-pointer flex-col rounded-[22px] px-2.5 pb-3 pt-2.5 text-left focus-ring ${card} ${pressable}`}
            >
              <RestaurantItemImage src={base.image} alt="" containerClassName="flex h-[78px] w-full items-center justify-center" fallback={<CutleryIcon className="size-7 text-slate-400" />} />
              <span className="mt-1.5 block text-center font-heading text-[15px] font-bold tracking-[-0.02em]">{base.label}</span>
              <StartsAt macros={base.startsAt} includes={base.includes} />
            </button>
          </li>
        ))}
      </ul>

      {readyMade.length ? (
        <>
          <SectionHeading id="chipotle-explore-menu" title="Explore the menu" />
          <ul aria-labelledby="chipotle-explore-menu" className="grid grid-cols-2 gap-2.5">
            {readyMade.map((group) => (
              <li key={group.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => onMenu(group.id)}
                  className={`flex h-full w-full cursor-pointer flex-col items-center gap-2.5 rounded-[22px] px-2.5 pb-3 pt-3.5 text-center focus-ring ${card} ${pressable}`}
                >
                  <RestaurantItemImage src={group.image} alt="" containerClassName="flex size-[72px] items-center justify-center overflow-hidden rounded-[18px] bg-white" fallback={<CutleryIcon className="size-6 text-slate-400" />} />
                  <span className="text-[15px] font-bold leading-5">{group.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}

function SectionHeading({ id, title }: { id: string; title: string }) {
  return (
    <div className="px-1 pb-2.5 pt-[22px]">
      <h2 id={id} className="text-xl font-bold">{title}</h2>
    </div>
  );
}

function StartsAt({ macros, includes }: { macros: CoreMacros | null; includes: string }) {
  return (
    <span aria-hidden="true" className="mt-2.5 flex flex-1 flex-col rounded-[14px] bg-slate-50 px-2.5 py-[9px]">
      {macros ? (
        <>
          <span className="flex items-baseline justify-between text-[11px] font-bold text-slate-500">
            Starts at
            <span className={`font-heading text-[17px] font-bold tracking-[-0.02em] ${macroColorTokens.calories.valueClassName}`}>{Math.round(macros.calories)}<span className="ml-0.5 font-sans text-[11px]">cal</span></span>
          </span>
          <span className="mt-1.5 flex justify-between text-xs font-extrabold tabular-nums">
            <span className={macroColorTokens.protein.valueClassName}>{g(macros.protein)} P</span>
            <span className={macroColorTokens.carbs.valueClassName}>{g(macros.carbs)} C</span>
            <span className={macroColorTokens.totalFat.valueClassName}>{g(macros.totalFat)} F</span>
          </span>
        </>
      ) : <span className="text-[11px] font-bold text-slate-500">Varies by build</span>}
      <span className="mt-1.5 block border-t border-slate-200 pt-1.5 text-[11.5px] leading-4 text-slate-600">{includes}</span>
    </span>
  );
}
