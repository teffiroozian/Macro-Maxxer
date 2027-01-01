"use client";
import { useEffect, useRef, useState } from "react";
import { Drumstick, Flame, Leaf, Sunrise, Wheat, Zap, type LucideIcon } from "lucide-react";
import { card, pressable } from "@/components/native/saved/savedStyles";
import { CutleryIcon } from "@/components/icons/SearchScopeIcons";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import { bareTitle, rowKey, rowTitle, type FeaturedPick, type PickReason } from "@/lib/native/restaurantMenu";
import { getDefaultMenuItemNutrition } from "@/lib/nutrition";
import type { MenuItem } from "@/types/menu";
import { bundleNeedsPicks, bundlePickPrompt } from "@/lib/bundles";
import type { CartItem } from "@/types/cart";
import Stepper from "@/components/native/kit/Stepper";
import MenuMacros from "./menu/MenuMacros";
import { defaultSliceView } from "@/lib/pizzaPortions";
import RestaurantPanel from "./RestaurantPanel";
import { roundCalories } from "@/lib/calorieRounding";

const ICONS: Record<PickReason, { Icon: LucideIcon; color: string }> = {
  score: { Icon: Zap, color: "text-accent-strong" },
  protein: { Icon: Drumstick, color: "text-[#c2410c] dark:text-[#f96306]" },
  breakfast: { Icon: Sunrise, color: "text-slate-900 dark:text-slate-50" },
  fiber: { Icon: Leaf, color: "text-[#047857] dark:text-accent-strong" },
  carbs: { Icon: Wheat, color: "text-[#ca8a04] dark:text-[#f9c406]" },
  calories: { Icon: Flame, color: "text-slate-900 dark:text-slate-50" },
};

// Dots under the cards. The dot for the card in view stretches into a green bar, and it
// follows the swipe itself (no timer), so the change slides smoothly from card to card.
function PickDots({ count, position, onPick }: { count: number; position: number; onPick: (index: number) => void }) {
  return (
    <div className="flex items-center justify-center gap-1.5 pb-1 pt-2.5">
      {Array.from({ length: count }, (_, index) => {
        const weight = Math.max(0, 1 - Math.abs(position - index));
        return (
          <button key={index} type="button" aria-label={`Show pick ${index + 1} of ${count}`} aria-current={Math.round(position) === index ? "true" : undefined} onClick={() => onPick(index)}
            className="relative flex h-6 cursor-pointer items-center focus-ring">
            <span className="relative block h-1.5 overflow-hidden rounded-full bg-slate-300 dark:bg-control" style={{ width: 6 + 16 * weight }}>
              <span className="absolute inset-0 rounded-full bg-accent-strong" style={{ opacity: weight }} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

// Quick add, as on every menu card: the + sits in the card's top right corner.
type QuickAdd = { inCart: (item: MenuItem) => CartItem | undefined | null; onAdd: (item: MenuItem, title: string) => void; onRemove: (match: CartItem) => void };

export default function RestaurantFeaturedPicks({ picks, onOpen, inCart, onAdd, onRemove }: { picks: FeaturedPick[]; onOpen: (item: MenuItem) => void } & QuickAdd) {
  const list = useRef<HTMLUListElement>(null);
  const [position, setPosition] = useState(0);
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    let frame = 0;
    // Scroll progress across the whole strip, mapped onto the cards, so the last card counts
    // as reached even though it can't snap all the way to the left edge.
    const update = () => {
      frame = 0;
      const max = el.scrollWidth - el.clientWidth;
      setPosition(max > 0 ? (el.scrollLeft / max) * (picks.length - 1) : 0);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    el.addEventListener("scroll", onScroll, { passive: true });
    update();
    return () => { el.removeEventListener("scroll", onScroll); if (frame) cancelAnimationFrame(frame); };
  }, [picks.length]);
  const pick = (index: number) => {
    const el = list.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: picks.length > 1 ? (max * index) / (picks.length - 1) : 0, behavior: smooth ? "smooth" : "auto" });
  };
  if (!picks.length) return null;
  return (
    <RestaurantPanel id="restaurant-picks" section="picks" title="Featured picks" bleed>
      <ul ref={list} className="-mt-1 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-3 pb-2 pt-3.5 [scroll-padding:0_12px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {picks.map(({ item, reason, label, size }) => {
          const { Icon, color } = ICONS[reason];
          // Featured cards are small: the size leads the name ("8 ct Grilled Nuggets") instead of a pill (Tef, 2026-12-16).
          const title = size ? `${size} ${bareTitle(item)}` : rowTitle(item, false);
          const nutrition = getDefaultMenuItemNutrition(item);
          const whole = getDefaultMenuItemNutrition(item, NaN);
          // Pizzas show a slice, like their menu card; the pick itself still goes by the whole pizza.
          const slices = defaultSliceView(item, whole);
          const shown = slices?.slice ?? whole;
          const match = inCart(item);
          const count = match?.quantity ?? 0;
          return (
            <li key={rowKey(item)} className="relative w-[330px] max-w-[86vw] flex-none snap-start">
              <button type="button" onClick={() => onOpen(item)} aria-label={slices
                ? `${label}: ${title}, per slice ${roundCalories(shown.calories ?? 0)} calories, ${Math.round(shown.protein ?? 0)} grams protein; ${slices.caption}`
                : `${label}: ${title}, ${roundCalories(nutrition.calories ?? 0)} calories, ${Math.round(nutrition.protein ?? 0)} grams protein`} className={`relative flex h-full w-full cursor-pointer items-center gap-3 rounded-3xl pb-3.5 pl-2.5 pr-4 pt-4 text-left focus-ring ${card} ${pressable}`}>
                <span className="absolute -top-[11px] left-4 flex h-6 items-center gap-1 rounded-full bg-surface-card pl-2 pr-2.5 text-xs font-bold text-slate-900 shadow-[0_0_0_1px_rgb(0_0_0/0.08),0_2px_6px_rgb(15_23_42/0.1)] dark:bg-control dark:text-slate-50 dark:shadow-none">
                  <Icon size={12} strokeWidth={2.6} className={`shrink-0 ${color}`} aria-hidden="true" />{label}
                </span>
                <RestaurantItemImage src={item.image} alt="" imagePresentation={item.imagePresentation} fitFood containerClassName="flex size-[84px] shrink-0 items-center justify-center overflow-hidden rounded-[18px] dark:bg-image-placeholder" fallback={<CutleryIcon className="size-7 text-slate-400" />} />
                <span className="block min-w-0 flex-1">
                  <span className={`line-clamp-2 font-heading text-[15px] font-bold leading-5 tracking-[-0.02em] text-slate-900 dark:text-slate-50 ${count ? "pr-[84px]" : "pr-8"}`}>{title}</span>
                  {slices ? <span aria-hidden="true" className="mt-0.5 block truncate text-xs font-medium text-slate-500 dark:text-slate-400">{slices.caption}</span> : null}
                  {slices ? <span aria-hidden="true" className="mt-1.5 block text-[9.5px] font-bold uppercase tracking-[0.06em] text-slate-400">Per slice</span> : null}
                  <MenuMacros nutrition={shown} roomy className={slices ? "mt-0.5" : "mt-2"} />
                </span>
              </button>
              <span className="absolute right-3 top-3">
                <Stepper name={title} count={count} onIncrement={() => (bundlePickPrompt(item) || bundleNeedsPicks(item) ? onOpen(item) : onAdd(item, title))} onDecrement={() => { if (match) onRemove(match); }} addLabel={`Add ${title}`} />
              </span>
            </li>
          );
        })}
      </ul>
      {picks.length > 1 ? <PickDots count={picks.length} position={position} onPick={pick} /> : null}
    </RestaurantPanel>
  );
}
