import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import RestaurantLogoBadge from "@/components/ui/RestaurantLogoBadge";
import { CutleryIcon } from "@/components/icons/SearchScopeIcons";
import { MacroStack } from "@/components/native/kit/MacroDisplay";
import { card } from "@/components/native/saved/savedStyles";
import { nativeResultPresentation } from "@/lib/search/nativeSearchPresentation";
import type { ContentSearchResult } from "@/lib/search/searchAllContent";
import type { NativeMenuLayout } from "./NativeLayoutToggle";
import NativeProteinScorePill from "@/components/native/restaurant/NativeProteinScorePill";
import { roundCalories } from "@/lib/calorieRounding";
import SizePill from "@/components/native/restaurant/menu/SizePill";

const MACROS = [["calories"], ["protein"], ["carbs"], ["totalFat"]] as const;

export default function NativeMenuItemCard({ result, layout, note = "", score, onSelect }: {
  result: ContentSearchResult;
  layout: NativeMenuLayout;
  // Value of a ranked metric that is not one of the four macros.
  note?: string;
  // Sorting by Protein Score: the score shows as the app's Protein Score pill.
  score?: number;
  onSelect: (r: ContentSearchResult) => void;
}) {
  const view = nativeResultPresentation(result);
  const caption = "sliceCaption" in view ? view.sliceCaption : undefined;
  const size = "size" in view ? view.size : undefined;
  const list = layout === "list";
  const value = (key: typeof MACROS[number][0]) => {
    const number = view.nutrition?.[key];
    return view.missing.includes(key) || typeof number !== "number" || !Number.isFinite(number) ? null : key === "calories" ? roundCalories(number) : Math.round(number);
  };
  const macroName = MACROS.map(([key]) => `${value(key) ?? "unknown"} ${key === "calories" ? "calories" : `grams ${key === "totalFat" ? "fat" : key}`}`).join(", ");
  const noteLine = <span className="shrink-0 whitespace-nowrap text-[13px] font-semibold text-accent-strong">{note}</span>;
  const shown = Object.fromEntries(MACROS.map(([key]) => [key, value(key) ?? undefined]));
  // Same card as a restaurant menu (MenuItemCard): the restaurant sits where the Protein Score pill would.
  const place = (
    <span className="flex h-[18px] items-center gap-1.5">
      <RestaurantLogoBadge src={result.restaurant.logo} alt="" ring={false} fit="cover" className="!size-4" />
      <span className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-500 dark:text-slate-400">{result.restaurant.name}</span>
      {list && note ? noteLine : null}
    </span>
  );
  return (
    <button
      type="button"
      data-menu-card=""
      onClick={() => onSelect(result)}
      aria-label={[view.name, size, result.restaurant.name, view.nutrition ? `${caption ? "per slice " : ""}${macroName}` : view.note, caption, note].filter(Boolean).join(", ")}
      className={`w-full min-w-0 cursor-pointer rounded-3xl text-left transition-transform duration-[120ms] active:scale-[.985] motion-reduce:transition-none motion-reduce:active:scale-100 focus-ring ${card} ${list ? "flex gap-3.5 p-3" : "flex h-full flex-col p-[9px] pb-2.5"}`}
    >
      <RestaurantItemImage
        src={view.image}
        alt=""
        imagePresentation={view.imagePresentation}
        fitFood
        fitFill={list ? undefined : 0.75}
        fallbackClassName="object-cover"
        containerClassName={`flex shrink-0 items-center justify-center overflow-hidden bg-slate-100 ${view.image ? "dark:bg-image-placeholder" : "dark:bg-surface-hover"} ${list ? "size-[68px] rounded-[18px] min-[375px]:size-[84px]" : "aspect-square w-full rounded-[17px]"}`}
        fallback={<CutleryIcon className="size-6 text-slate-400" />}
      />
      <span className={`block min-w-0 ${list ? "flex-1 pt-px" : "flex w-full flex-1 flex-col px-1 pt-2.5"}`}>
        <span className={`line-clamp-2 font-heading font-bold tracking-[-0.02em] text-slate-900 dark:text-slate-50 ${list ? "text-[15px] leading-5" : "min-h-[38px] text-sm leading-[19px]"}`}>{view.name}</span>
        {size ? <SizePill label={size} className="mt-1" /> : null}
        {caption ? <span aria-hidden="true" className="mt-0.5 block truncate text-xs font-medium text-slate-500 dark:text-slate-400">{caption}</span> : null}
        {!list && note ? <span className="mt-1 block">{noteLine}</span> : null}
        {score !== undefined ? <NativeProteinScorePill score={score} short={!list} className="mt-1.5" /> : null}
        <span className="mt-1 block">{place}</span>
        {view.nutrition && caption ? <span aria-hidden="true" className={`block text-[9.5px] font-bold uppercase tracking-[0.06em] text-slate-400 ${list ? "mt-2" : "mt-auto pt-1.5"}`}>Per slice</span> : null}
        {view.nutrition ? (
          <MacroStack values={shown} size={list ? "m" : "s"} align={list ? "start" : "spread"} compact={!list} className={list ? caption ? "mt-0.5" : "mt-2" : caption ? "" : "mt-auto pt-2"} />
        ) : <span className={`block text-sm font-semibold text-accent-strong ${list ? "mt-2" : "mt-auto pt-2.5"}`}>{view.note}</span>}
      </span>
    </button>
  );
}
