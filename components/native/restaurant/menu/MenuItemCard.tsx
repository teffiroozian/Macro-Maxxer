import { flyToBagIfAdded } from "@/lib/native/flyToBag";
import Tabs from "@/components/native/kit/Tabs";
import Stepper from "@/components/native/kit/Stepper";
import { CutleryIcon } from "@/components/icons/SearchScopeIcons";
import { card } from "@/components/native/saved/savedStyles";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import type { CardDisplayMode } from "@/lib/menuItemCard/rankingMacroDisplay";
import { sizeChoices } from "@/lib/native/linkedSizes";
import { variantLabelParts } from "@/lib/menuSections/ranking";
import { getDefaultMenuItemNutrition, resolveMenuItemVariantNutrition } from "@/lib/nutrition";
import type { MenuItem } from "@/types/menu";
import MenuMacros from "./MenuMacros";
import SizeDropdown from "./SizeDropdown";
import SizePill from "./SizePill";
import { sizeLetters } from "@/lib/native/sizeLetters";
import { Plus } from "lucide-react";
import { StepperButton } from "@/components/native/kit/Stepper";
import { scaleNutrition, sliceCaption, sliceCountOf } from "@/lib/pizzaPortions";
import { roundCalories } from "@/lib/calorieRounding";
import { bundleCalorieRangeText, bundleNeedsPicks, bundlePickPrompt } from "@/lib/bundles";

export type MenuCardProps = {
  item: MenuItem;
  title: string;
  // Place in the active ranking.
  rank?: number;
  mode: CardDisplayMode;
  layout: "list" | "grid";
  query?: string;
  quantity: number;
  onOpen: () => void;
  onAdd: () => void;
  onRemove: () => void;
  // Items with sizes: the size shown, and a size bar under the card to change it.
  sizeId?: string;
  onSize?: (id: string) => void;
  // A small grey size label under the name, when this card stands for one size.
  sizeLabel?: string;
};

function Title({ text, query }: { text: string; query?: string }) {
  const at = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
  if (!query || at < 0) return text;
  return <>{text.slice(0, at)}<span className="text-accent-strong">{text.slice(at, at + query.length)}</span>{text.slice(at + query.length)}</>;
}

// A bundle with no default picks (Taco Bell's Drinks Party Pack) has no single total: the card shows the
// restaurant-style range and what to pick, and + opens it to pick.
function PickNote({ range, prompt, list }: { range: string; prompt: string; list: boolean }) {
  return (
    <span aria-hidden="true" className={`block ${list ? "mt-2" : "mt-2 text-center"}`}>
      {range ? <span className="block font-heading text-sm font-bold leading-[18px] tracking-[-0.02em] tabular-nums text-slate-900 dark:text-slate-50">{range}</span> : null}
      <span className="mt-0.5 block text-xs font-semibold leading-[15px] text-slate-500 dark:text-slate-400">{prompt}</span>
    </span>
  );
}

// Grid cards: an Add pill across the bottom, so the photo stays clear; once added it becomes the
// full-width stepper (Round 10 G2, Tef 2026-12-14).
function GridAdd({ title, quantity, onAdd, onRemove }: { title: string; quantity: number; onAdd: () => void; onRemove: () => void }) {
  if (quantity <= 0) {
    return (
      <button type="button" aria-label={`Add ${title}`} onClick={(event) => { flyToBagIfAdded(event.currentTarget); onAdd(); }}
        className="mt-2.5 flex h-[34px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-slate-100 text-[13px] font-bold text-accent-strong active:bg-slate-200 dark:bg-surface-hover focus-ring">
        <Plus size={13} strokeWidth={3} aria-hidden="true" />Add
      </button>
    );
  }
  return (
    <span className="mt-2.5 flex h-[34px] w-full items-center justify-between rounded-full bg-slate-100 p-[3px] dark:bg-surface-hover">
      <StepperButton kind={quantity === 1 ? "trash" : "minus"} label={quantity === 1 ? `Remove ${title}` : `One fewer ${title}`} onClick={onRemove} />
      <span aria-live="polite" aria-label={`${title}, ${quantity}`} className="font-heading text-[14px] font-bold tabular-nums text-slate-900 dark:text-slate-50">{quantity}</span>
      <StepperButton kind="plus" label={`One more ${title}`} onClick={onAdd} disabled={quantity >= 99} green />
    </span>
  );
}

// S4 stepper in the card's top right corner (Tef, 2026-12-14): a white + on the slate track,
// growing to trash, count and a solid green + once added.
function AddControl({ title, quantity, onAdd, onRemove, raised }: { title: string; quantity: number; onAdd: () => void; onRemove: () => void; raised: boolean }) {
  return (
    <span className={`block rounded-full ${raised ? "shadow-[0_2px_8px_rgba(15,23,42,0.18)]" : ""}`}>
      <Stepper name={title} count={quantity} onIncrement={onAdd} onDecrement={onRemove} addLabel={`Add ${title}`} />
    </span>
  );
}

// Protein Score is hidden on menu cards (Tef, 2026-12-14); it still sorts and ranks the menu.
export default function MenuItemCard({ item, title, rank, mode, layout, query, quantity, onOpen, onAdd, onRemove, sizeId, onSize, sizeLabel }: MenuCardProps) {
  const sizes = onSize ? sizeChoices(item) : [];
  // Flavors (no size in their names) always pick from the dropdown pill.
  const flavors = sizes.some((variant) => !variantLabelParts(variant.label).size);
  // Pizzas cut into slices show a slice's numbers, with the whole pizza and its cut under the name.
  const defaultVariant = item.variants?.find((v) => v.id === (sizeId ?? item.defaultVariantId)) ?? item.variants?.find((v) => v.id === item.defaultVariantId) ?? item.variants?.[0];
  const picked = sizes.length > 0 && sizeId !== undefined && sizeId !== item.defaultVariantId;
  const nutrition = picked ? resolveMenuItemVariantNutrition(item, defaultVariant) : getDefaultMenuItemNutrition(item);
  const sliceOf = sliceCountOf(defaultVariant);
  const whole = picked ? resolveMenuItemVariantNutrition(item, defaultVariant, NaN) : getDefaultMenuItemNutrition(item, NaN);
  const shown = sliceOf ? scaleNutrition(whole, 1 / sliceOf) : whole;
  const caption = sliceOf ? sliceCaption(defaultVariant, nutrition.calories) : undefined;
  const list = layout === "list";
  const prompt = bundlePickPrompt(item);
  const range = prompt ? bundleCalorieRangeText(item) : "";
  const named = sizeLabel ? `${title}, ${sizeLabel}` : title;
  const label = prompt
    ? `${rank ? `Number ${rank}, ` : ""}${named}, ${range ? range.replace("–", " to ").replace(" cal", " calories") : "calories depend on your picks"}, ${prompt}`
    : sliceOf
    ? `${rank ? `Number ${rank}, ` : ""}${named}, per slice ${roundCalories(shown.calories ?? 0)} calories, ${Math.round(shown.protein ?? 0)} grams protein; ${caption}`
    : `${rank ? `Number ${rank}, ` : ""}${named}, ${roundCalories(nutrition.calories ?? 0)} calories, ${Math.round(nutrition.protein ?? 0)} grams protein`;
  const badge = rank ? <span className={`absolute flex h-6 min-w-6 items-center justify-center rounded-full bg-white px-1.5 text-[13px] font-bold text-accent-strong shadow-[0_1px_4px_rgba(15,23,42,0.2)] dark:bg-control ${list ? "-left-1.5 -top-1.5" : "left-[7px] top-[7px]"}`}>{rank}</span> : null;
  const photo = (
    <span className={`relative block shrink-0 ${list ? "size-[68px] min-[375px]:size-[84px]" : "h-[104px] w-full"}`}>
      <RestaurantItemImage
        src={item.image}
        alt=""
        imagePresentation={item.imagePresentation}
        fitFood
        containerClassName={`flex size-full items-center justify-center overflow-hidden bg-slate-100 ${item.image ? "dark:bg-image-placeholder" : "dark:bg-surface-hover"} ${list ? "rounded-[18px]" : "rounded-[17px]"}`}
        fallback={<CutleryIcon className="size-6 text-slate-400" />}
      />
      {badge}
    </span>
  );
  const name = <Title text={title} query={query} />;

  return (
    <article className={`relative min-w-0 rounded-3xl ${card} ${list ? "p-3" : "flex h-full w-full flex-col p-[9px] pb-2.5"}`}>
      <button type="button" onClick={onOpen} aria-label={label} className={`w-full min-w-0 cursor-pointer rounded-[18px] text-left transition-transform duration-[120ms] active:scale-[.985] motion-reduce:transition-none motion-reduce:active:scale-100 focus-ring ${list ? "flex gap-3.5" : "flex flex-1 flex-col"}`}>
        {photo}
        {list ? (
          // The macros sit on the card's bottom edge however long the name is (Tef, 2026-12-14).
          <span className="flex min-w-0 flex-1 flex-col pt-px">
            <span className={`line-clamp-2 font-heading text-[15px] font-bold leading-5 tracking-[-0.02em] text-slate-900 dark:text-slate-50 ${quantity ? "pr-[92px]" : "pr-10"}`}>{name}</span>
            {sizeLabel ? <SizePill label={sizeLabel} className="mt-1" /> : null}
            {caption ? <span aria-hidden="true" className="mt-0.5 block truncate text-xs font-medium text-slate-500 dark:text-slate-400">{caption}</span> : null}
            {sliceOf ? <span aria-hidden="true" className="mt-auto block pt-2 text-[9.5px] font-bold uppercase tracking-[0.06em] text-slate-400">Per slice</span> : null}
            {prompt ? <PickNote range={range} prompt={prompt} list /> : <MenuMacros nutrition={shown} mode={mode} size="s" className={sliceOf ? "mt-0.5" : "mt-auto pt-2"} />}
          </span>
        ) : (
          <span className="flex w-full flex-1 flex-col px-1 pt-2.5">
            <span className="line-clamp-2 min-h-[38px] font-heading text-sm font-bold leading-[19px] tracking-[-0.02em] text-slate-900 dark:text-slate-50">{name}</span>
            {sizeLabel ? <SizePill label={sizeLabel} className="mt-1" /> : null}
            {caption ? <span aria-hidden="true" className="mt-0.5 block truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">{caption}</span> : null}
            {prompt ? <PickNote range={range} prompt={prompt} list={false} /> : <MenuMacros nutrition={shown} mode={mode} tile className="mt-2" />}
            {sliceOf ? <span aria-hidden="true" className="mt-0.5 block text-center text-[9px] font-bold uppercase tracking-[0.06em] text-slate-400">per slice</span> : null}
          </span>
        )}
      </button>
      {sizes.length ? (
        <>
          {/* Inset line: it stops short of the card's edges. */}
          <span aria-hidden="true" className={`block h-px bg-slate-100 dark:bg-divider ${list ? "mx-1.5 mt-3" : "mx-1 mt-2.5"}`} />
          {/* Flavors or past 4 sizes: one dropdown; otherwise the size bar, in letters on grid cards (Round 10, Tef 2026-12-14). */}
          {sizes.length > 4 || flavors ? (
            <SizeDropdown title={`${title} size`} className={list ? "mt-2.5" : "mt-2"} value={defaultVariant?.id} onChange={(id) => onSize?.(id)}
              options={sizes.map((size) => ({ value: size.id, label: size.label.replace(/\bCt\b/g, "ct") }))} />
          ) : (
            <Tabs label={`${title} size`} role="choice" size="s" className={list ? "mt-2.5" : "mt-2"} value={defaultVariant?.id} onChange={(id) => onSize?.(id)}
              options={sizes.map((size) => { const full = size.label.replace(/\bCt\b/g, "ct"); return { value: size.id, label: list ? full : sizeLetters(full) }; })} />
          )}
        </>
      ) : null}
      {list ? null : <GridAdd title={title} quantity={quantity} onAdd={prompt || bundleNeedsPicks(item) ? onOpen : onAdd} onRemove={onRemove} />}
      {list ? <span className="absolute right-2.5 top-2.5"><AddControl title={title} quantity={quantity} onAdd={prompt || bundleNeedsPicks(item) ? onOpen : onAdd} onRemove={onRemove} raised={false} /></span> : null}
    </article>
  );
}
