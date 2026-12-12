"use client";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Bean, Check, ChevronLeft, Drumstick, LeafyGreen, Lock, Plus, SquarePlus, Sprout, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { getCategoryIcon } from "@/data/menuCategoryIcons";
import { CutleryIcon } from "@/components/icons/SearchScopeIcons";
import NativeRestaurantLogo from "@/components/native/restaurants/NativeRestaurantLogo";
import MenuMacros from "@/components/native/restaurant/menu/MenuMacros";
import { card, pressable } from "@/components/native/saved/savedStyles";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import type { ChipotleBuildConfiguration, ChipotleBuilderConfig, ChipotleTacoCount } from "@/lib/restaurantBuilders/chipotle";
import type { CartItem } from "@/types/cart";
import type { IngredientItem, MenuItem } from "@/types/menu";
import ChipotleBuildIsland from "./ChipotleBuildIsland";
import { nutritionOf, useChipotleBuild, type BuildEntree, type BuildSection, type ChipotleBuild } from "./useChipotleBuild";
import { ingredientIcon } from "@/lib/foodIcons";
import { roundCalories } from "@/lib/calorieRounding";

const BAR = 52;
const TACO_COUNTS: ChipotleTacoCount[] = [1, 3];

type NavEntry = { id: string; label: string };

// Keyed by base, so each base starts empty.
export default function ChipotleBuilder({ restaurantId, entree, ingredients, config, logo, title, onBack, onAdd, initial, preset, submitLabel, quantity }: {
  restaurantId: string;
  entree: BuildEntree;
  ingredients: IngredientItem[];
  config?: ChipotleBuilderConfig;
  logo: string;
  title: string;
  onBack: () => void;
  onAdd: (item: CartItem, added: () => void) => void;
  // Opens with a ready-made item's ingredients (or a build from the order)
  // already picked, to customize from there.
  initial?: ChipotleBuildConfiguration;
  preset?: { itemId: string; name: string; image?: string };
  submitLabel?: string;
  quantity?: number;
}) {
  const build = useChipotleBuild({ restaurantId, entree, ingredients, config, initial, preset });
  const { sections } = build;
  const tacoImage = config?.entreeOptions?.tacos?.image;
  const base = entree === "tacos" || entree === "kids-meal";
  const included = sections.find((section) => section.id === "included ingredients");
  const rest = sections.filter((section) => section.id !== "included ingredients");
  const nav: NavEntry[] = [
    ...(base ? [{ id: "base", label: entree === "tacos" ? "Tacos" : "Meal" }] : []),
    ...rest.map((section) => ({ id: section.id, label: section.title })),
  ];
  const [active, setActive] = useState(nav[0]?.id);
  const sectionOf = (id: string) => document.getElementById(`build-section-${id.replace(/\s+/g, "-")}`);
  const navRef = useRef<HTMLDivElement>(null);
  const navIds = nav.map((entry) => entry.id).join("|");
  // While a pill tap scrolls the page, keep that pill highlighted.
  const jumping = useRef(false);
  const jumpToken = useRef(0);
  const [confirmClear, setConfirmClear] = useState(false);

  // The section under the nav is the one being browsed.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      if (jumping.current) return;
      const line = navBottom(navRef.current) + 12;
      let current = navIds.split("|")[0];
      for (const id of navIds.split("|")) {
        const top = document.getElementById(`build-section-${id.replace(/\s+/g, "-")}`)?.getBoundingClientRect().top;
        if (top !== undefined && top <= line) current = id;
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = navIds.split("|").at(-1) ?? current;
      setActive(current);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); if (frame) cancelAnimationFrame(frame); };
  }, [navIds]);

  // Keep the active pill in view when the list holds more than fits. This
  // scrolls only the pill strip: scrollIntoView would also move the page and
  // cancel the scroll a pill tap just started.
  useEffect(() => {
    const pill = navRef.current?.querySelector<HTMLElement>(`[data-nav="${active}"]`);
    const strip = pill?.parentElement;
    if (!pill || !strip) return;
    const left = pill.offsetLeft - strip.scrollLeft;
    if (left < 0) strip.scrollTo({ left: pill.offsetLeft - 4 });
    else if (left + pill.offsetWidth > strip.clientWidth) strip.scrollTo({ left: pill.offsetLeft + pill.offsetWidth - strip.clientWidth + 4 });
  }, [active]);

  // Every build starts at its top, not where the menu page was scrolled.
  useLayoutEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }); }, [entree]);
  const jump = (id: string) => {
    const element = sectionOf(id);
    const bottom = navBottom(navRef.current);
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
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: Math.max(0, window.scrollY + element.getBoundingClientRect().top - bottom - 4), behavior: smooth ? "smooth" : "instant" });
  };
  const anchor = (id: string) => `build-section-${id.replace(/\s+/g, "-")}`;

  return (
    <>
      <div aria-hidden="true" className="fixed inset-x-0 top-0 z-[var(--z-sticky)] h-[var(--safe-area-top)] bg-slate-50 dark:bg-app-background" />
      <header className="fixed inset-x-0 top-[var(--safe-area-top)] z-[var(--z-sticky)] flex h-[52px] items-center gap-2 bg-slate-50 pl-[max(14px,var(--safe-area-left))] pr-[max(14px,var(--safe-area-right))] text-slate-900 dark:bg-app-background dark:text-slate-50">
        <button type="button" onClick={onBack} aria-label="Back to bases" className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full active:bg-slate-200/70 focus-ring"><ChevronLeft size={24} strokeWidth={2.4} className="-ml-0.5" aria-hidden="true" /></button>
        <div className="flex min-w-0 flex-1 items-center gap-[9px]">
          <NativeRestaurantLogo src={logo} size={32} />
          <h1 className="min-w-0 truncate text-[15px] font-bold">{title}</h1>
        </div>
        <button type="button" onClick={() => setConfirmClear(true)} disabled={!build.picked} className="flex h-11 shrink-0 cursor-pointer items-center px-1.5 text-base font-semibold text-accent-strong active:opacity-80 disabled:opacity-40 focus-ring">Clear</button>
      </header>

      <main className="native-nav-page min-h-[var(--app-viewport-height)] bg-slate-50 pl-[var(--safe-area-left)] pr-[var(--safe-area-right)] pt-[calc(var(--safe-area-top)+52px)] text-slate-900 dark:bg-app-background dark:text-slate-50">
        {nav.length > 1 ? (
          <nav ref={navRef} aria-label="Ingredient categories" className="sticky z-[calc(var(--z-sticky)-1)] bg-linear-to-b from-slate-50 from-75% to-slate-50/0 px-3.5 pb-3 pt-1" style={{ top: `calc(var(--safe-area-top) + ${BAR}px)` }}>
            <div className="flex gap-1 overflow-x-auto rounded-full bg-white p-1 shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_6px_16px_-8px_rgb(15_23_42/0.25)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden dark:bg-surface-card">
              {nav.map((entry) => {
                const on = entry.id === active;
                return (
                  <button key={entry.id} type="button" data-nav={entry.id} aria-current={on ? "true" : undefined} onClick={() => jump(entry.id)} className={`flex h-[38px] min-w-[70px] flex-auto shrink-0 cursor-pointer items-center justify-center gap-[5px] whitespace-nowrap rounded-full px-4 text-sm font-bold transition-colors duration-150 motion-reduce:transition-none focus-ring ${on ? "bg-accent-strong text-white" : "text-slate-700 active:bg-slate-100 dark:text-slate-200 dark:active:bg-surface-hover"}`}>
                    {(() => { const Icon = navIcon(entry.id); return <Icon size={16} strokeWidth={2.1} aria-hidden="true" />; })()}{entry.label}
                  </button>
                );
              })}
            </div>
          </nav>
        ) : <div ref={navRef} className="h-1" style={{ top: `calc(var(--safe-area-top) + ${BAR}px)` }} />}

        <div className="px-4">
          {base ? (
            <section id={anchor("base")} aria-labelledby="build-base">
              {entree === "tacos" ? (
                <>
                  <Heading id="build-base" title="How many tacos?" hint="Fillings split across them" />
                  <ul className="grid grid-cols-2 gap-2.5">
                    {TACO_COUNTS.map((value) => (
                      <li key={value}>
                        <ChoiceCard on={build.count === value} onSelect={() => build.setCount(value)} label={`${value} ${value === 1 ? "taco" : "tacos"}`}>
                          <span className="flex h-[34px] items-center" aria-hidden="true">
                            {Array.from({ length: value }, (_, index) => (
                              <RestaurantItemImage key={index} src={tacoImage} alt="" containerClassName={`size-[34px] ${index ? "-ml-3" : ""}`} fallback={<CutleryIcon className="size-5 text-slate-400" />} />
                            ))}
                          </span>
                        </ChoiceCard>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <>
                  <Heading id="build-base" title="Kid's meal" hint="Comes with a side and drink" />
                  <ul className="grid grid-cols-2 gap-2.5">
                    {build.kidsMealOptions.map((option) => (
                      <li key={option.id}>
                        <ChoiceCard on={build.kidsMeal === option.id} onSelect={() => build.setKidsMeal(option.id)} label={option.label}>
                          <RestaurantItemImage src={option.image} alt="" containerClassName="h-[46px] w-[70px]" fallback={<CutleryIcon className="size-5 text-slate-400" />} />
                        </ChoiceCard>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {included?.items.length ? <IngredientSection section={included} build={build} level={3} /> : null}
            </section>
          ) : included?.items.length ? (
            <IngredientSection section={included} build={build} />
          ) : null}

          {rest.map((section) => (
            <section key={section.id} id={anchor(section.id)}>
              <IngredientSection section={section} build={build} />
            </section>
          ))}
          {/* Room for the order card at the bottom of the screen. */}
          <div aria-hidden="true" className="h-[210px]" />
        </div>
      </main>

      <ChipotleBuildIsland build={build} submitLabel={submitLabel} initialQuantity={quantity} onAdd={(quantity) => onAdd(build.cartItem(quantity), build.clear)} />
      {confirmClear ? <ClearConfirm onCancel={() => setConfirmClear(false)} onClear={() => { build.clear(); setConfirmClear(false); }} /> : null}
    </>
  );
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

function ChoiceCard({ on, onSelect, label, children }: { on: boolean; onSelect: () => void; label: string; children: ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onSelect} className={`relative flex h-[104px] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-[20px] bg-white focus-ring dark:bg-surface-card ${pressable} ${on ? "border border-transparent shadow-[inset_0_0_0_2px_#047857,0_8px_18px_-8px_rgb(4_120_87/0.35)]" : card}`}>
      {on ? <span className="absolute right-2 top-2 flex size-[22px] items-center justify-center rounded-full bg-accent-strong text-white"><Check size={13} strokeWidth={3.4} aria-hidden="true" /></span> : null}
      {children}
      <span className="font-heading text-sm font-bold tracking-[-0.02em]">{label}</span>
    </button>
  );
}

function IngredientSection({ section, build, level = 2 }: { section: BuildSection; build: ChipotleBuild; level?: 2 | 3 }) {
  const headingId = `build-${section.id.replace(/\s+/g, "-")}`;
  const radio = section.items.some((item) => item.id && build.isShell(item.id));
  return (
    <div role={radio ? "radiogroup" : undefined} aria-labelledby={headingId}>
      <Heading id={headingId} title={section.title} hint={section.hint} level={level} />
      <ul className="flex flex-col gap-2.5">
        {section.items.map((item) => <li key={item.id ?? item.name}><IngredientRow item={item} build={build} /></li>)}
      </ul>
    </div>
  );
}

function IngredientRow({ item, build }: { item: MenuItem; build: ChipotleBuild }) {
  const id = item.id ?? "";
  const on = build.selected.has(id);
  const locked = build.isLocked(id);
  const shell = build.isShell(id);
  const full = build.isFull(id);
  const control = build.portionControl(item);
  const nutrition = nutritionOf(item);
  const calories = roundCalories(nutrition.calories ?? 0);
  const ring = on ? "!border-transparent !shadow-[inset_0_0_0_2px_#047857,0_8px_18px_-8px_rgb(4_120_87/0.35)]" : "";
  return (
    <div className={`rounded-[22px] ${card} ${ring} ${full ? "opacity-[0.72] saturate-[0.6]" : ""}`}>
      <button
        type="button"
        role={shell ? "radio" : undefined}
        aria-checked={shell ? on : undefined}
        aria-pressed={shell || locked ? undefined : on}
        aria-disabled={locked || full || undefined}
        aria-label={`${item.name}, ${calories} calories${locked ? ", included" : ""}${full ? ", category full" : ""}`}
        onClick={() => { if (!locked && !full) build.toggle(item); }}
        className={`flex w-full items-center gap-3 rounded-[22px] py-2 pl-2 pr-3 text-left [-webkit-tap-highlight-color:transparent] focus-ring ${locked ? "cursor-default" : "cursor-pointer"}`}
      >
        <RestaurantItemImage src={item.image || ingredientIcon(item.name)} alt="" imagePresentation={item.imagePresentation} containerClassName={`flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-slate-100 ${item.image ? "" : "p-2"}`} fallback={<CutleryIcon className="size-6 text-slate-400" />} />
        <span className="block min-w-0 flex-1">
          <span className="block truncate font-heading text-[15px] font-bold leading-5 tracking-[-0.02em]">{item.name}</span>
          <MenuMacros nutrition={nutrition} className="mt-1.5" />
        </span>
        {locked ? (
          <span className="flex h-7 shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2.5 text-xs font-bold text-slate-600 dark:bg-surface-hover dark:text-slate-300"><Lock size={11} strokeWidth={2.8} aria-hidden="true" />Included</span>
        ) : on ? (
          <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-strong text-white"><Check size={15} strokeWidth={3.2} /></span>
        ) : (
          <span aria-hidden="true" className={`flex size-7 shrink-0 items-center justify-center rounded-full ${shell ? "border-2 border-slate-300" : "bg-accent-soft text-accent-strong"}`}>{shell ? null : <Plus size={16} strokeWidth={3} />}</span>
        )}
      </button>
      {control ? (
        <div role="radiogroup" aria-label={`${item.name} portion`} className="native-grow-in mx-2 mb-2 flex gap-0.5 rounded-[14px] bg-slate-100 p-[3px] dark:bg-surface-hover">
          {control.options.map((option) => {
            const chosen = option.id === control.selected;
            return (
              <button key={option.id} type="button" role="radio" aria-checked={chosen} disabled={control.disabled} onClick={() => build.setPortion(item, option.id)} className={`h-[30px] flex-1 cursor-pointer rounded-[11px] text-[13px] font-bold disabled:cursor-default focus-ring ${chosen ? "bg-white text-accent-strong shadow-[0_1px_3px_rgb(15_23_42/0.14)] dark:bg-surface-card" : "text-slate-600 dark:text-slate-300"} ${control.disabled ? "opacity-60" : ""}`}>{option.label}</button>
            );
          })}
        </div>
      ) : null}
      {control?.disabled ? <p className="-mt-1 px-4 pb-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400">Half portion each when you pick two</p> : null}
    </div>
  );
}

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
      <div role="alertdialog" aria-modal="true" aria-labelledby="clear-build-title" aria-describedby="clear-build-detail" onClick={(event) => event.stopPropagation()} className="w-full max-w-[300px] rounded-3xl bg-white p-5 text-center shadow-[0_20px_40px_-12px_rgb(15_23_42/0.35)] dark:bg-surface-card">
        <h2 id="clear-build-title" className="text-[17px] font-bold text-slate-900 dark:text-slate-50">Clear your selections?</h2>
        <p id="clear-build-detail" className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">This removes everything you&apos;ve picked so far.</p>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button ref={cancelRef} type="button" onClick={onCancel} className="h-11 cursor-pointer rounded-full bg-slate-100 text-[15px] font-semibold text-slate-700 active:bg-slate-200 focus-ring dark:bg-surface-hover dark:text-slate-200">Cancel</button>
          <button type="button" onClick={onClear} className="h-11 cursor-pointer rounded-full bg-red-600 text-[15px] font-semibold text-white active:bg-red-700 focus-ring">Clear</button>
        </div>
      </div>
    </div>
  );
}

// One icon per ingredient group in the top bar.
const NAV_ICONS: Record<string, LucideIcon> = { base: UtensilsCrossed, proteins: Drumstick, rice: Sprout, beans: Bean, toppings: LeafyGreen, side: SquarePlus };
const navIcon = (id: string) => NAV_ICONS[id] ?? getCategoryIcon(id);

// Where the nav's bottom sits once it is stuck, so a tab tap lands its section
// just under the nav even when the jump starts above the sticky point.
function navBottom(nav: HTMLElement | null) {
  if (!nav) return 0;
  const top = parseFloat(getComputedStyle(nav).top);
  return (Number.isFinite(top) ? top : nav.getBoundingClientRect().top) + nav.offsetHeight;
}
