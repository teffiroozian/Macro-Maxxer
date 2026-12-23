"use client";
import { BackButton } from "@/components/native/kit/Surface";
import Tabs from "@/components/native/kit/Tabs";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Bean, Check, ChevronDown, ChevronRight, Drumstick, LeafyGreen, Lock, SquarePlus, Sprout, Trash2, UtensilsCrossed, type LucideIcon } from "lucide-react";
import ReviewLabel from "@/components/native/kit/ReviewLabel";
import { useSwipeToDelete } from "@/hooks/useSwipeToDelete";
import { useLongPress } from "@/hooks/useLongPress";
import PartFacts from "@/components/native/nutrition/PartFacts";
import { CutleryIcon } from "@/components/icons/SearchScopeIcons";
import { MAX_ORDER_QUANTITY } from "@/components/native/item/NativeOrderIsland";
import { scaleMacros } from "@/components/native/item/nativeItemModel";
import MacroTotalRow, { canScoreProtein } from "@/components/native/nutrition/MacroTotalRow";
import NutritionBreakdown from "@/components/native/nutrition/NutritionBreakdown";
import NativeProteinScorePill from "@/components/native/restaurant/NativeProteinScorePill";
import { kitButtonClass } from "@/components/native/kit/Button";
import { islandAboveTabs, islandCard } from "@/components/native/kit/Island";
import PortionMenu, { type PortionChoice } from "@/components/native/kit/PortionMenu";
import { PickMark } from "@/components/native/kit/Stepper";
import MenuMacros from "@/components/native/restaurant/menu/MenuMacros";
import NativeRestaurantLogo from "@/components/native/restaurants/NativeRestaurantLogo";
import { card, pressable } from "@/components/native/saved/savedStyles";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import { getCategoryIcon } from "@/data/menuCategoryIcons";
import { partImage } from "@/lib/partPhotos";
import { CORE_NUTRITION_KEYS, getProteinPer100Calories, scaleCoverageTotals, sumNutritionWithCoverage } from "@/lib/nutrition";
import { findRestaurantImage } from "@/lib/restaurantImages";
import { buildOrderingCartPayload } from "@/lib/ordering/cart";
import { evaluateOrdering, type ActiveOrderingGroup } from "@/lib/ordering/evaluate";
import { builderSelectionChanges, getBuilderPortionId, getBuilderPortionOptions, presentOrderingGroups, softLimits, splitDoubleChanges, withDoublePortions, type BuilderOrderingGroup, type BuilderOrderingOption } from "@/lib/ordering/builderInteractions";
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
  onAdd: (item: CartItem) => void;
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
  const plan = useMemo(() => softLimits(withDoublePortions(item.orderingPlan!)), [item.orderingPlan]);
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
      onAdd(built);
      return true;
    }
    const payload = buildOrderingCartPayload(item, plan, result.quantities, quantity);
    if (!payload) return false;
    onAdd({ ...payload, id: crypto.randomUUID(), restaurantId } as CartItem);
    return true;
  };

  return (
    <>
      <div aria-hidden="true" className="fixed inset-x-0 top-0 z-[var(--z-sticky)] h-[var(--safe-area-top)] bg-slate-50 dark:bg-app-background" />
      <header className="fixed inset-x-0 top-[var(--safe-area-top)] z-[var(--z-sticky)] flex h-[52px] items-center gap-2 bg-slate-50 pl-[max(14px,var(--safe-area-left))] pr-[max(14px,var(--safe-area-right))] text-slate-900 dark:bg-app-background dark:text-slate-50">
        <BackButton onClick={onBack} aria-label="Back to menu" />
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

      <OrderingIsland key={state.planId} title={islandTitle ?? islandName(title ?? item.name)} rows={selectedRows} nutrition={nutrition} complete={Boolean(result.nutrition)} onAdd={add}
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
  return photo ?? (option.role === "ingredient" ? partImage(option.label, restaurantId) : undefined);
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
          // Half, double and 2× portions show their share of the macros, matching the total below.
          const amount = chosen ? 1 : entry.quantity;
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
  const hint = splitSelection ? (group.min > 0 ? "Pick 1 or 2" : "Up to 2") : group.min > 1 && group.min === group.max ? `Pick ${group.min}` : group.min > 0 ? undefined : group.max === 1 ? "Pick 1" : (group.storeLimit ?? group.max) !== null ? `Up to ${group.storeLimit ?? group.max}` : undefined;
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
  const image = { path: optionImage(restaurantId, entry.option) };
  const serving = servingOf(entry);
  const portions = serving ? getBuilderPortionOptions(serving.group) : [];
  const chosen = serving?.options.find((option) => option.quantity > 0);
  const portionId = chosen && serving ? getBuilderPortionId(serving.group, chosen.option.id) : undefined;
  const scoops = !serving && !split && (entry.option.max ?? 1) > 1 ? Math.min(entry.option.max ?? 1, 8) : 0;
  const regular = standardNutrition(entry.option);
  const times = (amount: number) => regular ? regular.calories * amount : undefined;
  // The numbers follow the portion on the pill (Half, Light, Extra, 2x), like the review below.
  const nutrition = !on || !regular ? regular
    : chosen && chosen.option.effect.kind !== "none" ? chosen.option.effect.nutrition
    : split || scoops ? scaleMacros(regular, entry.quantity) as Nutrition : regular;
  const menu: { options: PortionChoice[]; selected?: string; onSelect: (id: string) => void } | null = !on || locked ? null
    : onDouble ? { options: [{ id: "1", label: "Regular", calories: times(1) }, { id: "2", label: "Double", calories: times(2) }], selected: String(entry.quantity), onSelect: (id) => onDouble(id === "2") }
    : serving && portions.length > 1 ? {
      options: portions.map((portion) => ({ id: portion.id, label: portion.label, calories: portion.effect.kind === "none" ? undefined : portion.effect.nutrition.calories })), selected: portionId,
      onSelect: (id) => onChange(Object.fromEntries(serving.options.map((option) => [option.path, Number(option.option.id === id)]))),
    }
    : scoops ? {
      options: Array.from({ length: scoops }, (_, index) => ({
        id: String(index + 1), label: counted ? `${index + 1}×` : index === 0 ? "Regular" : index === 1 ? "Extra" : `${index + 1}×`, calories: times(index + 1),
        disabled: groupMax !== null && groupTotal - entry.quantity + index + 1 > groupMax,
      })), selected: String(entry.quantity), onSelect: (id) => onChange({ [entry.path]: Number(id) }),
    } : null;
  const half = split && on && entry.quantity === 0.5;
  const ring = on ? "!border-transparent !shadow-[inset_0_0_0_2px_#047857,0_8px_18px_-8px_rgb(4_120_87/0.35)]" : "";
  const calories = nutrition ? roundCalories(nutrition.calories) : undefined;
  // Press and hold for the ingredient's full label (Tef, 2026-12-16).
  const [facts, setFacts] = useState(false);
  const press = useLongPress(nutrition ? () => setFacts(true) : undefined);
  return (
    <div {...press} className={`relative select-none rounded-3xl [-webkit-touch-callout:none] ${card} ${ring} ${unavailable ? "opacity-[0.72] saturate-[0.6]" : ""}`}>
      {facts ? <PartFacts parts={[{ key: entry.path, name: entry.option.label, image: image.path, nutrition }]} onClose={() => setFacts(false)} /> : null}
      <button
        type="button"
        role={single ? "radio" : undefined}
        aria-checked={single ? on : undefined}
        aria-pressed={single || locked ? undefined : on}
        aria-disabled={locked || unavailable || undefined}
        aria-label={`${entry.option.label}${calories !== undefined ? `, ${calories} calories` : ""}${locked ? ", included" : ""}${unavailable ? ", limit reached" : ""}`}
        onClick={() => { if (!locked && !unavailable) onToggle(!on); }}
        className={`flex w-full items-center gap-3 rounded-3xl py-[7px] pl-2 pr-2.5 text-left focus-ring ${locked ? "cursor-default" : `cursor-pointer ${pressable}`}`}
      >
        <RestaurantItemImage src={image.path} alt="" containerClassName="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-slate-100" fallback={<CutleryIcon className="size-5 text-slate-400" />} />
        <span className="block min-w-0 flex-1">
          <span className="block font-heading text-[13px] font-bold leading-4 tracking-[-0.02em]">{entry.option.label}</span>
          {nutrition ? <MenuMacros nutrition={nutrition} size="row" left className="mt-[3px]" /> : null}
        </span>
        {locked ? (
          <span className="flex h-7 shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2.5 text-xs font-bold text-slate-600 dark:bg-surface-hover dark:text-slate-300"><Lock size={11} strokeWidth={2.8} aria-hidden="true" />Included</span>
        ) : (
          // The + keeps its place under the pill, so a picked card never re-wraps or grows.
          <span className={menu || half ? "invisible" : ""}><PickMark on={on} single={single} /></span>
        )}
      </button>
      {menu ? (
        <span className="absolute bottom-2 right-2"><PortionMenu label={`${entry.option.label} portion`} {...menu} /></span>
      ) : half ? (
        <span className="pointer-events-none absolute bottom-2 right-2 flex h-7 items-center rounded-full bg-slate-100 px-3 text-xs font-semibold text-slate-700 dark:bg-surface-hover dark:text-slate-200">Half</span>
      ) : null}
    </div>
  );
}

export function Segmented({ label, options, selected, onSelect }: { label: string; options: Array<{ id: string; label: string; disabled?: boolean }>; selected?: string; onSelect: (id: string) => void }) {
  return (
    <Tabs label={label} role="choice" size="s" className="mx-2 mb-2" value={selected} onChange={onSelect}
      options={options.map((option) => ({ value: option.id, label: option.label, disabled: option.disabled }))} />
  );
}

function IncludedRow({ item }: { item: MenuItem }) {
  return (
    <div className={`flex items-center gap-3 rounded-3xl py-2 pl-2 pr-3 ${card}`}>
      <RestaurantItemImage src={item.image} alt="" containerClassName="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-slate-100" fallback={<CutleryIcon className="size-6 text-slate-400" />} />
      <span className="block min-w-0 flex-1">
        <span className="block font-heading text-[15px] font-bold leading-5 tracking-[-0.02em]">{item.name}</span>
        {item.nutrition ? <MenuMacros nutrition={item.nutrition} size="s" roomy className="mt-1.5" /> : null}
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
  const [facts, setFacts] = useState(false);
  const submit = () => { if (onAdd(quantity)) { setQuantity(1); setOpen(false); } else setOpen(false); };
  return (
    <>
      <div aria-hidden="true" onClick={() => setOpen(false)} className={`fixed inset-0 z-[29] bg-slate-900/40 transition-opacity duration-300 motion-reduce:transition-none ${expanded ? "opacity-100" : "pointer-events-none opacity-0"}`} />
      <section data-floating-island="" aria-label={expanded ? `${title}, review` : title} className={`${islandAboveTabs} ${islandCard}`}>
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
            <ReviewLabel open={expanded} />
          )}
        </button>
        {/* The review grows open and folds shut (rows 0fr <-> 1fr animate the real height). */}
        {empty ? null : (
          <div inert={!expanded} className={`-mt-1 grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.25,0.8,0.3,1)] motion-reduce:transition-none ${expanded ? "grid-rows-[1fr] opacity-100" : "-mb-2.5 grid-rows-[0fr] opacity-0"}`}>
            <div className="min-h-0 overflow-hidden">
              <div className="overflow-y-auto overscroll-contain px-2" style={{ maxHeight: "max(180px, calc(var(--app-viewport-height) - var(--safe-area-top) - var(--native-nav-bottom) - 400px))" }}>
                {score !== undefined ? <div className="mb-1.5"><NativeProteinScorePill score={score} /></div> : null}
                <ul aria-label="In your build">
                  {rows.map((row) => <BuildRow key={row.path} row={row} editing={editing === row.path} onEdit={() => setEditing(editing === row.path ? null : row.path)} onDone={() => setEditing(null)} onChange={onChange} onRemove={onRemove} />)}
                </ul>
                <button type="button" onClick={() => setFacts(true)} className="mx-auto flex h-10 cursor-pointer items-center gap-0.5 text-[13.5px] font-bold text-accent-strong active:opacity-70 focus-ring">
                  Full label &amp; macro breakdown<ChevronRight size={15} strokeWidth={2.6} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        )}
        {facts ? <PartFacts parts={rows.map((row) => ({ key: row.path, name: row.portion ? `${row.label} (${row.portion})` : row.label, image: row.image, nutrition: row.nutrition }))} onClose={() => setFacts(false)} /> : null}
        <div className="mx-2 h-px bg-surface-well dark:bg-app-background" />
        {empty ? null : <NutritionBreakdown result={islandCoverage} tableFirst className="px-1" />}
        <MacroTotalRow result={islandCoverage} />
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
          <button type="button" onClick={submit} disabled={empty} aria-disabled={!complete || undefined} className={`flex-1 ${kitButtonClass({ size: "l" })} ${complete ? "" : "opacity-70"}`}>{submitLabel}</button>
        </div>
      </section>
    </>
  );
}

function ChoiceCard({ on, onSelect, label, children }: { on: boolean; onSelect: () => void; label: string; children: ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onSelect} className={`relative flex h-[104px] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl bg-white focus-ring dark:bg-surface-card ${pressable} ${on ? "border border-transparent shadow-[inset_0_0_0_2px_#047857,0_8px_18px_-8px_rgb(4_120_87/0.35)]" : card}`}>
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

// One line of the build review. Swipe left to delete, like the Order bar's rows (Tef, 2026-12-16);
// parts that come with the item (fixed) don't move. A tap on the row opens its portions; the grey tag
// only shows when the portion isn't Regular (Tef's pick D1, 2026-12-23).
function BuildRow({ row, editing, onEdit, onDone, onChange, onRemove }: {
  row: SelectedRow; editing: boolean; onEdit: () => void; onDone: () => void;
  onChange: (changes: SavedOrdering["quantities"]) => void;
  onRemove: (path: string) => void;
}) {
  const { open, remove, cardRef, actionRef, cardProps } = useSwipeToDelete(() => onRemove(row.path));
  const tag = row.portion && row.portion !== "Regular" ? row.portion : null;
  const line = (
    <>
      <RestaurantItemImage src={row.image} alt="" containerClassName="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-slate-100" fallback={<CutleryIcon className="size-5 text-slate-400" />} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex items-center gap-[7px]">
          <span className="min-w-0 truncate font-heading text-xs font-bold leading-[15px] tracking-[-0.02em]">{row.label}</span>
          {tag ? <span className="shrink-0 whitespace-nowrap rounded-full bg-slate-100 px-[7px] py-px text-[11px] font-semibold leading-4 text-slate-600 dark:bg-surface-hover dark:text-slate-300">{tag}</span> : null}
        </span>
        {row.nutrition ? <MenuMacros nutrition={row.nutrition} size="xs" left /> : null}
      </span>
    </>
  );
  return (
    <li className="relative border-t border-surface-well first:border-t-0">
      {row.fixed ? null : (
        <button ref={actionRef} type="button" onClick={remove} aria-hidden={!open} tabIndex={open ? 0 : -1} style={{ width: 24, opacity: 0 }}
          className="absolute inset-y-1.5 right-0 flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl bg-error pl-6 text-[12px] font-bold text-white focus-ring">
          <span className="flex flex-col items-center gap-0.5"><Trash2 size={17} strokeWidth={2.3} aria-hidden="true" />Delete</span>
        </button>
      )}
      <div ref={cardRef as React.RefObject<HTMLDivElement>} {...(row.fixed ? {} : cardProps)} className="relative bg-white py-[9px] dark:bg-surface-card">
        {row.choices ? (
          <button type="button" aria-expanded={editing} aria-label={`${row.label} portion, ${row.portion ?? "Regular"}. Change`} onClick={onEdit}
            className="flex w-full cursor-pointer items-center gap-3 rounded-xl text-left focus-ring">
            {line}
            <ChevronDown size={15} strokeWidth={2.6} className={`shrink-0 text-slate-400 transition-transform duration-200 motion-reduce:transition-none ${editing ? "rotate-180" : ""}`} aria-hidden="true" />
          </button>
        ) : <div className="flex items-center gap-3">{line}</div>}
                      {editing && row.choices ? (
                        <Tabs label={`${row.label} portion`} role="choice" size="s" className="mt-2" value={row.choices.find((choice) => choice.on)?.label}
                          onChange={(picked) => { const choice = row.choices?.find((entry) => entry.label === picked); if (choice) { onChange(choice.changes); onDone(); } }}
                          options={row.choices.map((choice) => ({ value: choice.label, label: choice.label }))} />
                      ) : null}
                      </div>
                    </li>
  );
}

// The island names the build: "Your burrito bowl". Items named only "Create Your Own" (Sweetgreen)
// would read "Your create your own", so the phrase drops out: "Build Your Own 6-inch" -> "Your 6-inch",
// nothing left -> "Your build".
export function islandName(name: string) {
  const rest = name.replace(/\b(create|build|make|design)[\s-]+(your|ur)[\s-]+own\b/i, "").replace(/\s{2,}/g, " ").replace(/^[\s,:·-]+|[\s,:·-]+$/g, "");
  return `Your ${(rest || "build").toLowerCase()}`;
}
