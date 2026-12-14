"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Bean, Check, ChevronDown, ChevronLeft, ChevronUp, Drumstick, LeafyGreen, Lock, Plus, SquarePlus, Sprout, UtensilsCrossed, X, type LucideIcon } from "lucide-react";
import { CutleryIcon } from "@/components/icons/SearchScopeIcons";
import { MAX_ORDER_QUANTITY } from "@/components/native/item/NativeOrderIsland";
import { scaleMacros } from "@/components/native/item/nativeItemModel";
import MacroTotalRow, { canScoreProtein } from "@/components/native/nutrition/MacroTotalRow";
import NutritionBreakdown from "@/components/native/nutrition/NutritionBreakdown";
import NativeProteinScorePill from "@/components/native/restaurant/NativeProteinScorePill";
import MenuMacros from "@/components/native/restaurant/menu/MenuMacros";
import NativeRestaurantLogo from "@/components/native/restaurants/NativeRestaurantLogo";
import { card, pressable } from "@/components/native/saved/savedStyles";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import { getCategoryIcon } from "@/data/menuCategoryIcons";
import { ingredientIcon } from "@/lib/foodIcons";
import { CORE_NUTRITION_KEYS, getProteinPer100Calories, scaleCoverageTotals, sumNutritionWithCoverage } from "@/lib/nutrition";
import { findRestaurantImage } from "@/lib/restaurantImages";
import { buildOrderingCartPayload } from "@/lib/ordering/cart";
import { evaluateOrdering, type ActiveOrderingGroup } from "@/lib/ordering/evaluate";
import { builderSelectionChanges, getBuilderPortionId, getBuilderPortionOptions, presentOrderingGroups, splitDoubleChanges, withDoublePortions, type BuilderOrderingGroup, type BuilderOrderingOption } from "@/lib/ordering/builderInteractions";
import { getOrderingIncludedIngredients } from "@/lib/ordering/builderPresentation";
import { isBuilderPresentationGroup } from "@/lib/ordering/presentation";
import type { CartItem } from "@/types/cart";
import type { MenuItem } from "@/types/menu";
import type { Nutrition } from "@/types/nutrition";
import type { OrderingOption, SavedOrdering } from "@/types/ordering";
import { roundCalories } from "@/lib/calorieRounding";

const BAR = 52;
const anchor = (id: string) => `order-section-${id.replace(/[^a-z0-9]+/gi, "-")}`;
const zero: Nutrition = { calories: 0, protein: 0, carbs: 0, totalFat: 0 };

// Standard-serving nutrition for a row. It never depends on what is selected,
// so the list order and row values stay put while the user builds.
function standardNutrition(option: OrderingOption): Nutrition | undefined {
  const serving = option.groups?.find((group) => group.id === "serving");
  const regular = serving ? getBuilderPortionOptions(serving).find((portion) => portion.label === "Regular") : undefined;
  const effect = regular?.effect ?? option.effect;
  return effect.kind === "none" ? undefined : effect.nutrition;
}

const servingOf = (entry: BuilderOrderingOption) => entry.instances[0]?.children.find((child) => child.group.id === "serving");

// A choice that swaps the whole plan, shown as picture cards at the top:
// Chipotle's taco count or kid's meal type.
export type BuilderVariants = {
  navLabel: string;
  title: string;
  hint?: string;
  selected: string;
  options: Array<{ id: string; label: string; image?: string; repeat?: number }>;
  onSelect: (id: string) => void;
  // The plan's own first group (the shell) is shown inside this section.
  nestGroupId?: string;
};

type Props = {
  restaurantId: string;
  item: MenuItem;
  logo: string;
  onBack: () => void;
  onAdd: (item: CartItem, added: () => void) => void;
  title?: string;
  islandTitle?: string;
  variants?: BuilderVariants;
  // Opens with picks already made: a ready-made item to customize or a build from the order.
  initialQuantities?: SavedOrdering["quantities"];
  // Carries the picks over when the plan changes (a variant switch).
  adaptQuantities?: (quantities: SavedOrdering["quantities"], fromPlanId: string) => SavedOrdering["quantities"];
  // A restaurant that saves builds in its own cart format (Chipotle).
  buildCartItem?: (quantities: SavedOrdering["quantities"], quantity: number) => CartItem | undefined;
  submitLabel?: string;
  initialQuantity?: number;
};

// The one Build Your Own screen (Chipotle, CAVA and future restaurants), in
// the iOS design system. Selection, split portions, limits and nutrition all
// come from the shared ordering engine; restaurants only supply data and
// verified rules.
export default function NativeOrderingBuilder({ restaurantId, item, logo, onBack, onAdd, title, islandTitle, variants, initialQuantities, adaptQuantities, buildCartItem, submitLabel, initialQuantity }: Props) {
  const plan = useMemo(() => withDoublePortions(item.orderingPlan!), [item.orderingPlan]);
  const [state, setState] = useState<{ planId: string; quantities: SavedOrdering["quantities"] }>(() => ({ planId: plan.id, quantities: initialQuantities ?? {} }));
  let quantities = state.quantities;
  if (state.planId !== plan.id) {
    quantities = adaptQuantities ? adaptQuantities(state.quantities, state.planId) : state.quantities;
    setState({ planId: plan.id, quantities });
  }
  const setQuantities = (next: SavedOrdering["quantities"] | ((current: SavedOrdering["quantities"]) => SavedOrdering["quantities"])) =>
    setState((current) => ({ ...current, quantities: typeof next === "function" ? next(current.quantities) : next }));
  const result = useMemo(() => evaluateOrdering(plan, quantities), [plan, quantities]);
  const allGroups = useMemo(() => presentOrderingGroups(result.groups.filter((active) => isBuilderPresentationGroup(active.group))), [result.groups]);
  const nested = variants?.nestGroupId ? allGroups.find((group) => group.group.id === variants.nestGroupId) : undefined;
  const groups = useMemo(() => allGroups.filter((group) => group !== nested), [allGroups, nested]);
  const included = useMemo(() => getOrderingIncludedIngredients(item, plan), [item, plan]);
  const required = groups.filter((group) => group.group.min > 0);
    const change = (changes: SavedOrdering["quantities"]) => setQuantities((current) => ({ ...current, ...changes }));
  const [showMissing, setShowMissing] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const missing = required.filter((group) => {
    const picked = group.options.reduce((sum, entry) => sum + (entry.quantity > 0 ? (group.splitSelection ? 1 : entry.quantity) : 0), 0);
    return picked < (group.splitSelection ? 1 : group.group.min);
  }).map((group) => group.group.label);

  // Steps follow the restaurant's own order (the plan keeps the live site's
  // sequence, e.g. CAVA: Greens, Dips + Spreads, Mains, Toppings, Dressings).
  const nav = [
    ...(variants ? [{ id: "base", label: variants.navLabel }] : []),
    ...(included.length ? [{ id: "included", label: "Included" }] : []),
    ...groups.map((group) => ({ id: group.path, label: group.group.label })),
  ];
  const navRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(nav[0]?.id);
  const navIds = nav.map((entry) => entry.id).join("|");
  const jumping = useRef(false);
  const jumpToken = useRef(0);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      if (jumping.current) return;
      const line = navBottom(navRef.current) + 12;
      const ids = navIds.split("|");
      let current = ids[0];
      for (const id of ids) {
        const top = document.getElementById(anchor(id))?.getBoundingClientRect().top;
        if (top !== undefined && top <= line) current = id;
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = ids.at(-1) ?? current;
      setActive(current);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); if (frame) cancelAnimationFrame(frame); };
  }, [navIds]);
  // Every build starts at its top, not where the menu page was scrolled.
  useLayoutEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }); }, []);
  // Keep the active tab in view; scrolls only the tab strip.
  useEffect(() => {
    const pill = navRef.current?.querySelector<HTMLElement>(`[data-nav="${active}"]`);
    const strip = pill?.parentElement;
    if (!pill || !strip) return;
    const left = pill.offsetLeft - strip.scrollLeft;
    if (left < 0) strip.scrollTo({ left: pill.offsetLeft - 4 });
    else if (left + pill.offsetWidth > strip.clientWidth) strip.scrollTo({ left: pill.offsetLeft + pill.offsetWidth - strip.clientWidth + 4 });
  }, [active]);
  const jump = (id: string) => {
    const element = document.getElementById(anchor(id));
    if (!element) return;
    setActive(id);
    jumping.current = true;
    // Only this jump's own end releases the highlight: a timer or scrollend
    // left over from an earlier tap must not hand it back mid-scroll.
    const token = ++jumpToken.current;
    const release = () => {
      window.removeEventListener("scrollend", release);
      window.removeEventListener("touchstart", release);
      window.removeEventListener("wheel", release);
      if (token === jumpToken.current) jumping.current = false;
    };
    window.setTimeout(() => window.addEventListener("scrollend", release), 50);
    // The user taking over the scroll ends the jump; the timer is a backstop.
    window.addEventListener("touchstart", release, { passive: true });
    window.addEventListener("wheel", release, { passive: true });
    window.setTimeout(release, 3000);
    const bottom = navBottom(navRef.current);
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: Math.max(0, window.scrollY + element.getBoundingClientRect().top - bottom - 4), behavior: smooth ? "smooth" : "instant" });
  };

  const selectedRows = collectSelected(allGroups, restaurantId);
  const picked = selectedRows.filter((row) => !row.fixed).length;
  const nutrition = result.previewNutrition ?? zero;
  const add = (quantity: number) => {
    if (!result.nutrition) {
      setShowMissing(true);
      jump(groups.find((group) => missing.includes(group.group.label))?.path ?? nav[0]?.id ?? "");
      return false;
    }
    if (buildCartItem) {
      const built = buildCartItem(result.quantities, quantity);
      if (!built) return false;
      onAdd(built, () => setQuantities({}));
      return true;
    }
    const payload = buildOrderingCartPayload(item, plan, result.quantities, quantity);
    if (!payload) return false;
    onAdd({ ...payload, id: crypto.randomUUID(), restaurantId } as CartItem, () => setQuantities({}));
    return true;
  };

  return (
    <>
      <div aria-hidden="true" className="fixed inset-x-0 top-0 z-[var(--z-sticky)] h-[var(--safe-area-top)] bg-slate-50 dark:bg-app-background" />
      <header className="fixed inset-x-0 top-[var(--safe-area-top)] z-[var(--z-sticky)] flex h-[52px] items-center gap-2 bg-slate-50 pl-[max(14px,var(--safe-area-left))] pr-[max(14px,var(--safe-area-right))] text-slate-900 dark:bg-app-background dark:text-slate-50">
        <button type="button" onClick={onBack} aria-label="Back to menu" className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full active:bg-slate-200/70 focus-ring"><ChevronLeft size={24} strokeWidth={2.4} className="-ml-0.5" aria-hidden="true" /></button>
        <div className="flex min-w-0 flex-1 items-center gap-[9px]">
          <NativeRestaurantLogo src={logo} size={32} />
          <h1 className="min-w-0 truncate text-[15px] font-bold">{title ?? item.name}</h1>
        </div>
        <button type="button" onClick={() => setConfirmClear(true)} disabled={!picked} className="flex h-11 shrink-0 cursor-pointer items-center px-1.5 text-base font-semibold text-accent-strong active:opacity-80 disabled:opacity-40 focus-ring">Clear</button>
      </header>

      <main className="native-nav-page min-h-[var(--app-viewport-height)] bg-slate-50 pl-[var(--safe-area-left)] pr-[var(--safe-area-right)] pt-[calc(var(--safe-area-top)+52px)] text-slate-900 dark:bg-app-background dark:text-slate-50">
        {nav.length > 1 ? (
          <nav ref={navRef} aria-label="Ingredient categories" className="sticky z-[calc(var(--z-sticky)-1)] bg-linear-to-b from-slate-50 from-75% to-slate-50/0 px-3.5 pb-3 pt-1" style={{ top: `calc(var(--safe-area-top) + ${BAR}px)` }}>
            <div className="flex gap-1 overflow-x-auto rounded-full bg-white p-1 shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_6px_16px_-8px_rgb(15_23_42/0.25)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden dark:bg-surface-card">
              {nav.map((entry) => {
                const on = entry.id === active;
                return (
                  <button key={entry.id} type="button" data-nav={entry.id} aria-current={on ? "true" : undefined} onClick={() => jump(entry.id)} className={`flex h-[38px] min-w-[70px] flex-auto shrink-0 cursor-pointer items-center justify-center gap-[5px] whitespace-nowrap rounded-full px-4 text-sm font-bold transition-colors duration-150 motion-reduce:transition-none focus-ring ${on ? "bg-accent-strong text-white" : "text-slate-700 active:bg-slate-100 dark:text-slate-200 dark:active:bg-surface-hover"}`}>
                    {(() => { const Icon = navIcon(entry.id === "base" ? "base" : entry.label); return <Icon size={16} strokeWidth={2.1} aria-hidden="true" />; })()}{entry.label}
                  </button>
                );
              })}
            </div>
          </nav>
        ) : <div ref={navRef} className="h-1" />}

        <div className="px-4">
          {showMissing && missing.length ? (
            <p role="alert" className="mt-3 rounded-2xl bg-amber-50 px-3.5 py-2.5 text-sm font-semibold text-amber-900">Choose {missing.join(", ")} to finish your build.</p>
          ) : null}
          {variants ? (
            <section id={anchor("base")} aria-labelledby="order-base">
              <Heading id="order-base" title={variants.title} hint={variants.hint} />
              <ul role="radiogroup" aria-labelledby="order-base" className="grid grid-cols-2 gap-2.5">
                {variants.options.map((option) => (
                  <li key={option.id}>
                    <ChoiceCard on={variants.selected === option.id} onSelect={() => variants.onSelect(option.id)} label={option.label}>
                      <span className="flex h-[46px] items-center" aria-hidden="true">
                        {Array.from({ length: option.repeat ?? 1 }, (_, index) => (
                          <RestaurantItemImage key={index} src={option.image} alt="" containerClassName={option.repeat ? `size-[34px] ${index ? "-ml-3" : ""}` : "h-[46px] w-[70px]"} fallback={<CutleryIcon className="size-5 text-slate-400" />} />
                        ))}
                      </span>
                    </ChoiceCard>
                  </li>
                ))}
              </ul>
              {nested ? <GroupSection active={nested} restaurantId={restaurantId} onChange={(changes) => { setShowMissing(false); change(changes); }} level={3} /> : null}
            </section>
          ) : null}
          {included.length ? (
            <section id={anchor("included")} aria-labelledby="order-included">
              <Heading id="order-included" title="Included" />
              <ul className="flex flex-col gap-2.5">
                {included.map((base) => <li key={base.id}><IncludedRow item={base} /></li>)}
              </ul>
            </section>
          ) : null}
          {groups.map((group) => (
            <section key={group.path} id={anchor(group.path)}>
              <GroupSection active={group} restaurantId={restaurantId} onChange={(changes) => { setShowMissing(false); change(changes); }} />
            </section>
          ))}
          {result.nutritionEvidence.some((evidence) => evidence.estimated) ? (
            <p className="px-1 pt-4 text-xs text-slate-500 dark:text-slate-400">Some values use estimates for the selected portions.</p>
          ) : null}
          <div aria-hidden="true" className="h-[210px]" />
        </div>
      </main>

      <OrderingIsland key={state.planId} title={islandTitle ?? `Your ${(title ?? item.name).toLowerCase()}`} rows={selectedRows} nutrition={nutrition} complete={Boolean(result.nutrition)} onAdd={add}
        submitLabel={submitLabel} initialQuantity={initialQuantity} onRemove={(path) => change(builderSelectionChanges(groups, path, false))} onChange={change} />
      {confirmClear ? <ClearConfirm onCancel={() => setConfirmClear(false)} onClear={() => { setQuantities({}); setConfirmClear(false); setShowMissing(false); }} /> : null}
    </>
  );
}

// choices: the portions this row can switch to from the review panel.
// fixed: comes with the item (locked, or the one pick of a required choice), so it has no remove.
type SelectedRow = { path: string; label: string; portion?: string; nutrition?: Nutrition; image?: string; fixed?: boolean; choices?: { label: string; on: boolean; changes: SavedOrdering["quantities"] }[] };
// The restaurant's own photo where it has one, else the shared food icon.
function optionImage(restaurantId: string, option: OrderingOption) {
  const { itemId, variantId } = option;
  if (option.image) return option.image;
  const photo = itemId ? ((variantId ? findRestaurantImage(restaurantId, "variant", `${itemId}/${variantId}`) : undefined)
    ?? findRestaurantImage(restaurantId, "ingredient", itemId)
    ?? findRestaurantImage(restaurantId, "product", itemId))?.path : undefined;
  return photo ?? (option.role === "ingredient" ? ingredientIcon(option.label) : undefined);
}

function collectSelected(groups: BuilderOrderingGroup[], restaurantId: string): SelectedRow[] {
  const rows: SelectedRow[] = [];
  const visit = (list: ActiveOrderingGroup[] | BuilderOrderingGroup[]) => {
    for (const group of list) {
      if (group.group.id === "serving") continue;
      for (const entry of group.options as BuilderOrderingOption[]) {
        if (!entry.quantity) continue;
        const serving = servingOf(entry);
        const chosen = serving?.options.find((option) => option.quantity > 0);
        const split = (group as BuilderOrderingGroup).splitSelection;
        const portion = split && !(chosen && serving) ? (entry.quantity === 0.5 ? "Half" : entry.quantity === 2 ? "Double" : "Regular")
          : chosen && serving ? getBuilderPortionOptions(serving.group).find((option) => option.id === getBuilderPortionId(serving.group, chosen.option.id))?.label
          : entry.quantity > 1 ? `${entry.quantity}×` : undefined;
        // Half portions of two mains are fixed; a single main switches Regular/Double;
        // a serving switches between its published portions.
        const choices = split && !(chosen && serving)
          ? entry.quantity === 0.5 || split.fullGroup.max !== 2 ? undefined : [1, 2].map((amount) => ({ label: amount === 2 ? "Double" : "Regular", on: entry.quantity === amount, changes: splitDoubleChanges(group as BuilderOrderingGroup, entry.path, amount === 2) }))
          : chosen && serving ? getBuilderPortionOptions(serving.group).map((option) => ({ label: option.label, on: option.id === getBuilderPortionId(serving.group, chosen.option.id), changes: Object.fromEntries(serving.options.map((value) => [value.path, Number(value.option.id === option.id)])) }))
          : undefined;
        const effect = chosen?.option.effect ?? entry.option.effect;
        const panel = effect.kind === "none" ? standardNutrition(entry.option) : effect.nutrition;
        if (panel) {
          // Half and double portions show their share of the macros, matching the total below.
          const amount = split && !chosen ? entry.quantity : 1;
          const nutrition = amount !== 1 ? scaleMacros(panel, amount) as Nutrition : panel;
          const fixed = (entry.option.min ?? 0) > 0 || (entry.option.effect.kind === "included" && group.group.min > 0 && group.group.max === 1 && !split);
          rows.push({ path: entry.path, label: entry.option.label, portion: fixed && !portion ? "Included" : portion, nutrition, image: optionImage(restaurantId, entry.option), fixed, choices: choices && choices.length > 1 ? choices : undefined });
        }
        for (const instance of entry.instances) visit(instance.children);
      }
    }
  };
  visit(groups);
  return rows;
}

function Heading({ id, title, hint, level = 2 }: { id?: string; title: string; hint?: string; level?: 2 | 3 }) {
  const Tag = level === 2 ? "h2" : "h3";
  return (
    <div className="flex items-baseline gap-3 px-1 pb-2.5 pt-[18px]">
      <Tag id={id} className={`flex-1 font-bold ${level === 2 ? "text-xl" : "text-lg"}`}>{title}</Tag>
      {hint ? <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">{hint}</span> : null}
    </div>
  );
}

function GroupSection({ active, restaurantId, onChange, level = 2 }: { active: BuilderOrderingGroup; restaurantId: string; onChange: (changes: SavedOrdering["quantities"]) => void; level?: 2 | 3 }) {
  const { group, options, splitSelection } = active;
  const single = !splitSelection && (group.selectionMode === "single-component" || group.min === 1 && group.max === 1);
  // A one-pick group swaps its pick instead of refusing a second one.
  const swap = !splitSelection && group.max === 1;
  const total = options.reduce((sum, entry) => sum + entry.quantity, 0);
  const reached = splitSelection ? options.filter((entry) => entry.quantity > 0).length >= 2 : !swap && group.max !== null && total >= group.max;
  // Required groups need no "Required · Choose one" line; split and limits do.
  const hint = splitSelection ? (group.min > 0 ? "Pick 1 or 2" : "Up to 2") : group.min > 1 && group.min === group.max ? `Pick ${group.min}` : group.min > 0 ? undefined : group.max === 1 ? "Pick 1" : group.max !== null ? `Up to ${group.max}` : undefined;
  const headingId = `order-${active.path.replace(/[^a-z0-9]+/gi, "-")}`;
  const select = (entry: BuilderOrderingOption, on: boolean) => {
    // A required radio keeps its pick when tapped again.
    if (single && !on && group.min > 0) return;
    onChange(splitSelection || swap ? builderSelectionChanges([active], entry.path, on) : { [entry.path]: Number(on) });
  };
  return (
    <div role={single ? "radiogroup" : undefined} aria-labelledby={headingId}>
      <Heading id={headingId} title={group.label} hint={hint} level={level} />
      <ul className="flex flex-col gap-2.5">
        {options.map((entry) => (
          <li key={entry.path}>
            <OptionRow entry={entry} restaurantId={restaurantId} single={single} split={Boolean(splitSelection)} blocked={reached && !entry.quantity} groupMax={group.max} groupTotal={total} counted={group.min > 1 && group.min === group.max}
              onToggle={(on) => select(entry, on)} onChange={onChange}
              onDouble={splitSelection?.fullGroup.max === 2 && entry.quantity >= 1 && options.filter((value) => value.quantity > 0).length === 1 ? (double) => onChange(splitDoubleChanges(active, entry.path, double)) : undefined} />
            {entry.quantity > 0 ? entry.instances.flatMap((instance) => instance.children.filter((child) => child.group.id !== "serving")).map((child) => (
              <div key={child.path} className="pl-3">
                <GroupSection active={child as BuilderOrderingGroup} restaurantId={restaurantId} onChange={onChange} level={3} />
              </div>
            )) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function OptionRow({ entry, restaurantId, single, split, blocked, groupMax, groupTotal, counted = false, onToggle, onChange, onDouble }: {
  entry: BuilderOrderingOption; restaurantId: string; single: boolean; split: boolean; blocked: boolean; groupMax: number | null; groupTotal: number;
  // "Pick N" groups (a plate's 2 entrées): the same pick twice is 2×, not Extra.
  counted?: boolean;
  onToggle: (on: boolean) => void; onChange: (changes: SavedOrdering["quantities"]) => void;
  // A single main: Regular or Double (two full servings), like Chipotle.
  onDouble?: (double: boolean) => void;
}) {
  const on = entry.quantity > 0;
  const locked = (entry.option.min ?? 0) > 0;
  const unavailable = entry.option.max === 0 || blocked;
  const nutrition = standardNutrition(entry.option);
  const image = { path: optionImage(restaurantId, entry.option) };
  const serving = servingOf(entry);
  const portions = serving ? getBuilderPortionOptions(serving.group) : [];
  const chosen = serving?.options.find((option) => option.quantity > 0);
  const portionId = chosen && serving ? getBuilderPortionId(serving.group, chosen.option.id) : undefined;
  const scoops = !serving && !split && (entry.option.max ?? 1) > 1 ? Math.min(entry.option.max ?? 1, 8) : 0;
  const ring = on ? "!border-transparent !shadow-[inset_0_0_0_2px_#047857,0_8px_18px_-8px_rgb(4_120_87/0.35)]" : "";
  const calories = nutrition ? roundCalories(nutrition.calories) : undefined;
  return (
    <div className={`rounded-[22px] ${card} ${ring} ${unavailable ? "opacity-[0.72] saturate-[0.6]" : ""}`}>
      <button
        type="button"
        role={single ? "radio" : undefined}
        aria-checked={single ? on : undefined}
        aria-pressed={single || locked ? undefined : on}
        aria-disabled={locked || unavailable || undefined}
        aria-label={`${entry.option.label}${calories !== undefined ? `, ${calories} calories` : ""}${locked ? ", included" : ""}${unavailable ? ", limit reached" : ""}`}
        onClick={() => { if (!locked && !unavailable) onToggle(!on); }}
        className={`flex w-full items-center gap-3 rounded-[22px] py-2 pl-2 pr-3 text-left focus-ring ${locked ? "cursor-default" : `cursor-pointer ${pressable}`}`}
      >
        <RestaurantItemImage src={image?.path} alt="" containerClassName="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-slate-100" fallback={<CutleryIcon className="size-6 text-slate-400" />} />
        <span className="block min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="block font-heading text-[15px] font-bold leading-5 tracking-[-0.02em]">{entry.option.label}</span>
            {split && on && entry.quantity === 0.5 ? <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-bold text-slate-600 dark:bg-surface-hover dark:text-slate-300">Half</span> : null}
          </span>
          {nutrition ? <MenuMacros nutrition={nutrition} className="mt-1.5" /> : null}
        </span>
        {locked ? (
          <span className="flex h-7 shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2.5 text-xs font-bold text-slate-600 dark:bg-surface-hover dark:text-slate-300"><Lock size={11} strokeWidth={2.8} aria-hidden="true" />Included</span>
        ) : on ? (
          <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-strong text-white"><Check size={15} strokeWidth={3.2} /></span>
        ) : (
          <span aria-hidden="true" className={`flex size-7 shrink-0 items-center justify-center rounded-full ${single ? "border-2 border-slate-300" : "bg-accent-soft text-accent-strong"}`}>{single ? null : <Plus size={16} strokeWidth={3} />}</span>
        )}
      </button>
      {onDouble ? (
        <Segmented label={`${entry.option.label} portion`} options={[{ id: "1", label: "Regular" }, { id: "2", label: "Double" }]} selected={String(entry.quantity)}
          onSelect={(id) => onDouble(id === "2")} />
      ) : null}
      {split && on && entry.quantity === 0.5 ? <p className="-mt-0.5 px-4 pb-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400">Half portion each when you pick two</p> : null}
      {on && serving && portions.length > 1 ? (
        <Segmented label={`${entry.option.label} portion`} options={portions.map((portion) => ({ id: portion.id, label: portion.label }))} selected={portionId}
          onSelect={(id) => onChange(Object.fromEntries(serving.options.map((option) => [option.path, Number(option.option.id === id)])))} />
      ) : null}
      {on && scoops ? (
        <Segmented label={`${entry.option.label} amount`} selected={String(entry.quantity)}
          options={Array.from({ length: scoops }, (_, index) => ({
            id: String(index + 1), label: counted ? `${index + 1}×` : index === 0 ? "Regular" : index === 1 ? "Extra" : `${index + 1}×`,
            disabled: groupMax !== null && groupTotal - entry.quantity + index + 1 > groupMax,
          }))}
          onSelect={(id) => onChange({ [entry.path]: Number(id) })} />
      ) : null}
    </div>
  );
}

export function Segmented({ label, options, selected, onSelect }: { label: string; options: Array<{ id: string; label: string; disabled?: boolean }>; selected?: string; onSelect: (id: string) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="mx-2 mb-2 flex gap-0.5 rounded-xl bg-slate-100 p-[3px] dark:bg-surface-hover">
      {options.map((option) => {
        const chosen = option.id === selected;
        return (
          <button key={option.id} type="button" role="radio" aria-checked={chosen} disabled={option.disabled} onClick={() => onSelect(option.id)} className={`h-[30px] flex-1 cursor-pointer rounded-[9px] text-[13px] font-bold disabled:cursor-default disabled:opacity-40 focus-ring ${chosen ? "bg-white text-accent-strong shadow-[0_1px_3px_rgb(15_23_42/0.14)] dark:bg-surface-card" : "text-slate-600 dark:text-slate-300"}`}>{option.label}</button>
        );
      })}
    </div>
  );
}

function IncludedRow({ item }: { item: MenuItem }) {
  return (
    <div className={`flex items-center gap-3 rounded-[22px] py-2 pl-2 pr-3 ${card}`}>
      <RestaurantItemImage src={item.image} alt="" containerClassName="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-slate-100" fallback={<CutleryIcon className="size-6 text-slate-400" />} />
      <span className="block min-w-0 flex-1">
        <span className="block font-heading text-[15px] font-bold leading-5 tracking-[-0.02em]">{item.name}</span>
        {item.nutrition ? <MenuMacros nutrition={item.nutrition} className="mt-1.5" /> : null}
      </span>
      <span className="flex h-7 shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2.5 text-xs font-bold text-slate-600 dark:bg-surface-hover dark:text-slate-300"><Lock size={11} strokeWidth={2.8} aria-hidden="true" />Included</span>
    </div>
  );
}

function OrderingIsland({ title, rows, nutrition, complete, onAdd, onRemove, onChange, submitLabel = "Add to order", initialQuantity = 1 }: {
  title: string; rows: SelectedRow[]; nutrition: Nutrition; complete: boolean;
  onAdd: (quantity: number) => boolean; onRemove: (path: string) => void; onChange: (changes: SavedOrdering["quantities"]) => void;
  submitLabel?: string; initialQuantity?: number;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState(initialQuantity);
  const empty = rows.length === 0;
  const expanded = open && !empty;
  // Coverage comes from the listed rows; totals stay the engine's (portions applied).
  const listed = sumNutritionWithCoverage(rows.map((row) => ({ key: row.path, label: row.label, nutrition: row.nutrition })));
  const coverage = { ...listed, totals: Object.fromEntries(CORE_NUTRITION_KEYS.map((key) => [key, listed.coverage[key] === "none" ? NaN : nutrition[key]])) as typeof listed.totals };
  const islandCoverage = scaleCoverageTotals(coverage, quantity);
  const score = !empty && canScoreProtein(coverage) ? getProteinPer100Calories(nutrition.protein, nutrition.calories) : undefined;
  useEffect(() => {
    if (!expanded) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);
  const submit = () => { if (onAdd(quantity)) { setQuantity(1); setOpen(false); } else setOpen(false); };
  return (
    <>
      <div aria-hidden="true" onClick={() => setOpen(false)} className={`fixed inset-0 z-[29] bg-slate-900/40 transition-opacity duration-300 motion-reduce:transition-none ${expanded ? "opacity-100" : "pointer-events-none opacity-0"}`} />
      <section data-floating-island="" aria-label={expanded ? `${title}, review` : title} className="fixed inset-x-[10px] bottom-[calc(var(--native-nav-bottom)+72px)] z-30 mx-auto flex max-w-[464px] flex-col gap-2.5 rounded-[30px] bg-white px-2 pb-2 pt-2 text-slate-900 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.35),0_0_0_1px_#eef2f6] dark:bg-surface-card dark:text-slate-50">
        <button type="button" aria-expanded={expanded} disabled={empty} onClick={() => setOpen(!open)} className="flex h-11 cursor-pointer items-center gap-2 rounded-[22px] pl-1.5 pr-2 text-left disabled:cursor-default focus-ring">
          {expanded || empty ? null : (
            <span aria-hidden="true" className="flex pl-2">
              {rows.slice(0, 5).map((row) => (
                <RestaurantItemImage key={row.path} src={row.image} alt="" containerClassName="-ml-2 size-7 overflow-hidden rounded-full border-2 border-white bg-slate-100 shadow-[0_1px_2px_rgb(15_23_42/0.2)]" fallback={<CutleryIcon className="size-3 text-slate-400" />} />
              ))}
            </span>
          )}
          <span className={`min-w-0 flex-1 truncate ${expanded ? "pl-1.5 font-heading text-[17px] font-bold tracking-[-0.02em]" : `${empty ? "pl-1.5 " : ""}text-sm font-bold`}`}>
            {expanded ? title : empty ? `${title} · Pick your ingredients` : `${title} · ${rows.length} ${rows.length === 1 ? "item" : "items"}`}
          </span>
          {empty ? null : (
            <span className="flex shrink-0 items-center gap-[3px] text-sm font-extrabold text-accent-strong">
              {expanded ? "Hide" : "Review"}{expanded ? <ChevronDown size={16} strokeWidth={2.8} aria-hidden="true" /> : <ChevronUp size={16} strokeWidth={2.8} aria-hidden="true" />}
            </span>
          )}
        </button>
        {/* The review grows open and folds shut (rows 0fr <-> 1fr animate the real height). */}
        {empty ? null : (
          <div inert={!expanded} className={`-mt-1 grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.25,0.8,0.3,1)] motion-reduce:transition-none ${expanded ? "grid-rows-[1fr] opacity-100" : "-mb-2.5 grid-rows-[0fr] opacity-0"}`}>
            <div className="min-h-0 overflow-hidden">
              <div className="overflow-y-auto overscroll-contain px-2" style={{ maxHeight: "max(180px, calc(var(--app-viewport-height) - var(--safe-area-top) - var(--native-nav-bottom) - 400px))" }}>
                {score !== undefined ? <div className="mb-1.5"><NativeProteinScorePill score={score} /></div> : null}
                <ul aria-label="In your build">
                  {rows.map((row) => (
                    <li key={row.path} className="border-t border-surface-well py-2.5 first:border-t-0">
                      <div className="flex gap-2.5">
                        <RestaurantItemImage src={row.image} alt="" containerClassName="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100" fallback={<CutleryIcon className="size-4 text-slate-400" />} />
                        <span className="block min-w-0 flex-1">
                          {/* Name, portion and remove share the top line, so every row's macros get the same width. */}
                          <span className="flex h-7 items-center gap-2">
                            <span className="min-w-0 flex-1 truncate text-[14.5px] font-bold">{row.label}</span>
                            {row.portion ? row.choices ? (
                              <button type="button" aria-expanded={editing === row.path} aria-label={`${row.label} portion, ${row.portion}. Change`} onClick={() => setEditing(editing === row.path ? null : row.path)}
                                className="flex h-7 shrink-0 cursor-pointer items-center gap-[3px] rounded-full bg-slate-100 pl-2.5 pr-2 text-[12.5px] font-extrabold text-slate-700 focus-ring dark:bg-surface-hover dark:text-slate-200">
                                {row.portion}<ChevronDown size={11} strokeWidth={3} className={editing === row.path ? "rotate-180" : ""} aria-hidden="true" />
                              </button>
                            ) : <span className={`flex h-7 shrink-0 items-center rounded-full bg-slate-100 px-2.5 text-[12.5px] font-extrabold dark:bg-surface-hover ${row.fixed ? "text-slate-500 dark:text-slate-400" : "text-slate-700 dark:text-slate-200"}`}>{row.portion}</span> : null}
                            {row.fixed ? <span aria-hidden="true" className="w-7 shrink-0" /> : (
                              <button type="button" onClick={() => onRemove(row.path)} aria-label={`Remove ${row.label}`} className="-mr-1 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-400 active:bg-slate-100 focus-ring dark:active:bg-surface-hover"><X size={15} strokeWidth={2.6} aria-hidden="true" /></button>
                            )}
                          </span>
                          {row.nutrition ? <MenuMacros nutrition={row.nutrition} className="mt-1" /> : null}
                        </span>
                      </div>
                      {editing === row.path && row.choices ? (
                        <div role="radiogroup" aria-label={`${row.label} portion`} className="mt-2 flex gap-0.5 rounded-xl bg-slate-100 p-[3px] dark:bg-surface-hover">
                          {row.choices.map((choice) => (
                            <button key={choice.label} type="button" role="radio" aria-checked={choice.on} onClick={() => { onChange(choice.changes); setEditing(null); }}
                              className={`h-[30px] flex-1 cursor-pointer rounded-[9px] text-[13px] font-bold focus-ring ${choice.on ? "bg-white text-accent-strong shadow-[0_1px_3px_rgb(15_23_42/0.14)] dark:bg-surface-card" : "text-slate-600 dark:text-slate-300"}`}>{choice.label}</button>
                          ))}
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
        <div className="mx-2 h-px bg-surface-well dark:bg-app-background" />
        {empty ? null : <NutritionBreakdown result={islandCoverage} tableFirst className="px-1" />}
        <MacroTotalRow result={islandCoverage} />
        {quantity > 1 ? <p className="-mt-1 text-center text-[11px] font-semibold text-slate-400">Total for {quantity}</p> : null}
        <div className="flex gap-1.5">
          <div className="flex h-[52px] items-center rounded-[26px] bg-slate-100 dark:bg-surface-hover">
            <button type="button" onClick={() => setQuantity(quantity - 1)} disabled={quantity <= 1} aria-label="Decrease quantity" className="flex h-[52px] w-11 cursor-pointer items-center justify-center disabled:opacity-30 focus-ring">
              <svg width="14" height="14" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2 6h8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
            </button>
            <span className="min-w-4 text-center text-[17px] font-bold tabular-nums" aria-label={`Quantity ${quantity}`}>{quantity}</span>
            <button type="button" onClick={() => setQuantity(quantity + 1)} disabled={quantity >= MAX_ORDER_QUANTITY} aria-label="Increase quantity" className="flex h-[52px] w-11 cursor-pointer items-center justify-center disabled:opacity-30 focus-ring">
              <svg width="14" height="14" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M6 1.5v9M1.5 6h9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
            </button>
          </div>
          <button type="button" onClick={submit} disabled={empty} aria-disabled={!complete || undefined} className={`h-[52px] flex-1 cursor-pointer rounded-[26px] bg-accent-strong text-[16.5px] font-bold text-white shadow-elev-brand transition-transform duration-120 active:scale-[.99] disabled:opacity-50 motion-reduce:active:scale-100 focus-ring ${complete ? "" : "opacity-70"}`}>{submitLabel}</button>
        </div>
      </section>
    </>
  );
}

function ChoiceCard({ on, onSelect, label, children }: { on: boolean; onSelect: () => void; label: string; children: ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onSelect} className={`relative flex h-[104px] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-[20px] bg-white focus-ring dark:bg-surface-card ${pressable} ${on ? "border border-transparent shadow-[inset_0_0_0_2px_#047857,0_8px_18px_-8px_rgb(4_120_87/0.35)]" : card}`}>
      {on ? <span className="absolute right-2 top-2 flex size-[22px] items-center justify-center rounded-full bg-accent-strong text-white"><Check size={13} strokeWidth={3.4} aria-hidden="true" /></span> : null}
      {children}
      <span className="font-heading text-sm font-bold tracking-[-0.02em]">{label}</span>
    </button>
  );
}

// One icon per ingredient step in the top bar.
const NAV_ICONS: Record<string, LucideIcon> = { base: UtensilsCrossed, protein: Drumstick, proteins: Drumstick, mains: Drumstick, rice: Sprout, grains: Sprout, beans: Bean, toppings: LeafyGreen, greens: LeafyGreen, side: SquarePlus };
const navIcon = (label: string) => NAV_ICONS[label.trim().toLowerCase()] ?? getCategoryIcon(label);

function ClearConfirm({ onCancel, onClear }: { onCancel: () => void; onClear: () => void }) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onCancel(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);
  return (
    <div className="fixed inset-0 z-[var(--z-dialog)] flex items-center justify-center bg-slate-900/40 px-8" onClick={onCancel}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="clear-order-title" onClick={(event) => event.stopPropagation()} className="w-full max-w-[300px] rounded-3xl bg-white p-5 text-center shadow-[0_20px_40px_-12px_rgb(15_23_42/0.35)] dark:bg-surface-card">
        <h2 id="clear-order-title" className="text-[17px] font-bold text-slate-900 dark:text-slate-50">Clear your selections?</h2>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">This removes everything you&apos;ve picked so far.</p>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button ref={cancelRef} type="button" onClick={onCancel} className="h-11 cursor-pointer rounded-full bg-slate-100 text-[15px] font-semibold text-slate-700 active:bg-slate-200 focus-ring dark:bg-surface-hover dark:text-slate-200">Cancel</button>
          <button type="button" onClick={onClear} className="h-11 cursor-pointer rounded-full bg-red-600 text-[15px] font-semibold text-white active:bg-red-700 focus-ring">Clear</button>
        </div>
      </div>
    </div>
  );
}

// Where the nav's bottom sits once it is stuck, so a tab tap lands its section
// just under the nav even when the jump starts above the sticky point.
function navBottom(nav: HTMLElement | null) {
  if (!nav) return 0;
  const top = parseFloat(getComputedStyle(nav).top);
  return (Number.isFinite(top) ? top : nav.getBoundingClientRect().top) + nav.offsetHeight;
}
