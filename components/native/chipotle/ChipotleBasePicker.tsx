import { CutleryIcon } from "@/components/icons/SearchScopeIcons";
import { card, pressable } from "@/components/native/saved/savedStyles";
import { macroColorTokens } from "@/components/nutrition/macroColorTokens";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import type { CoreMacros } from "@/types/nutrition";
import { ExploreGrid } from "@/components/native/restaurant/RestaurantCategories";
import RestaurantPanel from "@/components/native/restaurant/RestaurantPanel";
import type { BuildEntree, ReadyMadeGroup } from "@/lib/restaurantBuilders/chipotle/orderingPlans";
import { roundCalories } from "@/lib/calorieRounding";

export type BaseCard<Id extends string = BuildEntree> = { id: Id; label: string; image: string; startsAt: CoreMacros | null; includes: string; startsLabel?: string; note?: string };
export type ReadyMadeCard<Id extends string = ReadyMadeGroup> = { id: Id; label: string; image: string; count: number; startsAt: CoreMacros | null };

const g = (value: number) => `${Math.round(value)}g`;

// Each base opens the builder; each ready-made group lists its items.
// Shared by Chipotle and every imported builder restaurant (CAVA and later).
export default function ChipotleBasePicker<B extends string = BuildEntree, R extends string = ReadyMadeGroup>({ bases, readyMade, onBuild, onMenu }: {
  bases: BaseCard<B>[];
  readyMade: ReadyMadeCard<R>[];
  onBuild: (id: B) => void;
  onMenu: (id: R) => void;
}) {
  return (
    <>
      <RestaurantPanel id="chipotle-bases" title="Build your own">
        <ul className="grid grid-cols-2 gap-2.5">
          {bases.map((base) => (
            <li key={base.id} className="min-w-0">
              <button
                type="button"
                onClick={() => onBuild(base.id)}
                aria-label={`${base.label}${base.startsAt ? `, starts at ${roundCalories(base.startsAt.calories)} calories` : ""}`}
                className={`flex h-full w-full cursor-pointer flex-col rounded-[22px] px-2.5 pb-3 pt-2.5 text-left focus-ring ${card} ${pressable}`}
              >
                <RestaurantItemImage src={base.image} alt="" containerClassName="flex h-[92px] w-full items-center justify-center" fallback={<CutleryIcon className="size-7 text-slate-400" />} />
                <span className="mt-1.5 flex min-h-10 flex-1 items-center justify-center text-center font-heading text-[15px] font-bold tracking-[-0.02em]">{base.label}</span>
                <StartsAt macros={base.startsAt} label={base.startsLabel} note={base.note} />
              </button>
            </li>
          ))}
        </ul>
      </RestaurantPanel>

      {readyMade.length ? (
        <RestaurantPanel id="chipotle-explore-menu" title="Explore the menu">
          <ExploreGrid items={readyMade.map((group) => ({ id: group.id, label: group.label, count: group.count, image: group.image }))} onPick={(id) => onMenu(id as R)} />
        </RestaurantPanel>
      ) : null}
    </>
  );
}

// Starts-at box: calories, then protein / carbs / fat spread across the width
// with a small light label under each value.
function StartsAt({ macros, label = "Starts at", note }: { macros: CoreMacros | null; label?: string; note?: string }) {
  const value = "font-heading text-sm font-bold leading-[18px] tracking-[-0.02em] tabular-nums";
  const small = "mt-px block text-[10.5px] font-medium leading-[13px] text-slate-500 dark:text-slate-400";
  return (
    <span aria-hidden="true" className="mt-2 flex flex-col gap-2 rounded-[14px] bg-slate-50 px-2.5 py-2.5 dark:bg-surface-hover">
      {macros ? (
        <>
          <span className="flex items-baseline justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
            {label}
            <span className={`font-heading text-[17px] font-bold tracking-[-0.02em] ${macroColorTokens.calories.valueClassName}`}>{roundCalories(macros.calories)}<span className="ml-0.5 font-sans text-[11px]">cal</span></span>
          </span>
          <span className="flex justify-between">
            <span className="flex flex-col items-center"><span className={`${value} ${macroColorTokens.protein.valueClassName}`}>{g(macros.protein)}</span><span className={small}>Protein</span></span>
            <span className="flex flex-col items-center"><span className={`${value} ${macroColorTokens.carbs.valueClassName}`}>{g(macros.carbs)}</span><span className={small}>Carbs</span></span>
            <span className="flex flex-col items-center"><span className={`${value} ${macroColorTokens.totalFat.valueClassName}`}>{g(macros.totalFat)}</span><span className={small}>Fat</span></span>
          </span>
        </>
      ) : <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Varies by build</span>}
      {note ? <span className="block text-[10.5px] leading-[14px] text-slate-500 dark:text-slate-400">{note}</span> : null}
    </span>
  );
}
