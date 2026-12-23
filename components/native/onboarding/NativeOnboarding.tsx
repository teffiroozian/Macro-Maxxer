"use client";
import { kitButtonClass } from "@/components/native/kit/Button";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import Image from "next/image";
import { Beef, Check, ChevronLeft, Flame, Search, X, Zap, type LucideIcon } from "lucide-react";
import NativeRestaurantLogo from "@/components/native/restaurants/NativeRestaurantLogo";
import { useFavoriteRestaurants } from "@/hooks/useHomeCollections";
import { matchRestaurants, sortRestaurants } from "@/lib/native/restaurantDirectory";
import { readPreferences, setPreferences } from "@/lib/native/preferences";
import { SORT_OPTION_VALUES, type SortOption } from "@/lib/menuSections/sortOptions";
import type { RestaurantIndexEntry } from "@/types/restaurant";

// First launch only: Welcome, pick favorites, pick how menus open. No skipping: both picks take
// seconds and shape the app from the start (Tef, 2026-12-15). Finishing never shows it again.
export const ONBOARDED_KEY = "macro-maxxer:onboarded";

const RING = ["chickfila", "chipotle", "fiveguys", "wendys", "mcdonalds", "cava"];
// Ring radii, in percent of the ring box.
// Ring radius in percent of the ring box, seconds per turn, and direction (Round 17 R1).
const RINGS = [
  { radius: 30.5, turn: 90, reverse: true, from: 0, count: 6, start: -90 },
  { radius: 44.6, turn: 150, reverse: false, from: 6, count: 12, start: -75 },
];
const SORTS: { value: SortOption; title: string; detail: string; Icon: LucideIcon }[] = [
  { value: SORT_OPTION_VALUES.HIGHEST_PROTEIN, title: "Most protein", detail: "Highest grams of protein first", Icon: Beef },
  { value: SORT_OPTION_VALUES.LOWEST_CALORIES, title: "Fewest calories", detail: "Lightest items first", Icon: Flame },
  { value: SORT_OPTION_VALUES.HIGHEST_PROTEIN_SCORE, title: "Best Protein Score", detail: "Most protein for the calories", Icon: Zap },
];

const primary = kitButtonClass({ size: "l", block: true });
const heading = "font-heading text-[28px] font-bold leading-[1.15] tracking-[-0.02em]";

function Dots({ on }: { on: number }) {
  return (
    <div className="mb-[18px] flex justify-center gap-1.5" aria-hidden="true">
      {[0, 1, 2].map((i) => <span key={i} className={`h-1.5 rounded-full ${i === on ? "w-[18px] bg-accent-strong dark:bg-accent-strong" : "w-1.5 bg-slate-300 dark:bg-slate-600"}`} />)}
    </div>
  );
}

export default function NativeOnboarding({ restaurants }: { restaurants: RestaurantIndexEntry[] }) {
  const [show, setShow] = useState(false);
  // The step on screen, the one sliding away (if any), and which way: screens swipe sideways
  // like pages instead of jumping (Tef, 2026-12-15).
  const [view, setView] = useState<{ step: number; from: number | null; back: boolean }>({ step: 0, from: null, back: false });
  const [leaving, setLeaving] = useState(false);
  const go = (step: number) => setView((now) => ({ step, from: now.step, back: step < now.step }));
  useEffect(() => {
    try { if (!localStorage.getItem(ONBOARDED_KEY)) setShow(true); } catch {}
  }, []);
  useEffect(() => {
    if (!show) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = overflow; };
  }, [show]);
  if (!show) return null;
  // Done: the onboarding fades away while Home rises into place underneath.
  const finish = () => {
    try { localStorage.setItem(ONBOARDED_KEY, String(Date.now())); } catch {}
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setShow(false); return; }
    setLeaving(true);
    document.documentElement.classList.add("native-landing");
    window.setTimeout(() => setShow(false), 320);
    window.setTimeout(() => document.documentElement.classList.remove("native-landing"), 900);
  };
  const screen = (step: number) => (
    step === 0 ? <Welcome restaurants={restaurants} onNext={() => go(1)} />
      : step === 1 ? <Favorites restaurants={restaurants} onBack={() => go(0)} onNext={() => go(2)} />
        : <SortStep onBack={() => go(1)} onDone={finish} />
  );
  const page = "absolute inset-0 flex flex-col bg-slate-50 dark:bg-app-background";
  return (
    <div role="dialog" aria-modal="true" aria-label="Welcome to Macro Maxxer" className={`fixed inset-0 z-[var(--z-dialog)] overflow-hidden bg-slate-50 text-slate-900 dark:bg-app-background dark:text-slate-50 ${leaving ? "onboarding-leave pointer-events-none" : ""}`}>
      {/* Keyed by step, so a screen keeps its state (your picks) while it slides away. */}
      {(view.from === null ? [view.step] : [view.from, view.step]).map((step) => {
        const out = step !== view.step;
        return (
          <div key={step} aria-hidden={out ? true : undefined} inert={out}
            className={`${page} ${out ? (view.back ? "onboarding-out-right" : "onboarding-out-left") : view.from === null ? "" : view.back ? "onboarding-in-left" : "onboarding-in-right"}`}
            onAnimationEnd={out ? (event) => { if (event.target === event.currentTarget) setView((now) => ({ ...now, from: null })); } : undefined}>
            {screen(step)}
          </div>
        );
      })}
    </div>
  );
}

// A minimal back chevron, top left, no circle (Tef, 2026-12-15).
function Back({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" aria-label="Back" onClick={onClick} className="-ml-2.5 flex size-11 shrink-0 cursor-pointer items-center justify-center text-slate-900 active:opacity-60 focus-ring dark:text-slate-50">
      <ChevronLeft size={26} strokeWidth={2.4} aria-hidden="true" />
    </button>
  );
}

function Footer({ children }: { children: ReactNode }) {
  return <div className="shrink-0 px-[22px] pb-[max(1.25rem,var(--safe-area-bottom))] pt-3">{children}</div>;
}

function Welcome({ restaurants, onNext }: { restaurants: RestaurantIndexEntry[]; onNext: () => void }) {
  // Two rings around the logo (Round 16 D1 + Round 17 R1, Tef 2026-12-15): six favourites close in,
  // twelve more outside, every restaurant logo the same size. The rings turn slowly in opposite
  // directions; each logo turns back at the same pace, so it stays upright. Placed in percent so
  // the rings shrink with a narrow phone.
  const rings = useMemo(() => {
    const picked = RING.flatMap((id) => restaurants.find((r) => r.id === id) ?? []);
    const all = [...picked, ...restaurants.filter((r) => !picked.includes(r))];
    return RINGS.map((ring) => ({
      ...ring,
      spots: all.slice(ring.from, ring.from + ring.count).map((r, i) => {
        const angle = ((ring.start + (i * 360) / ring.count) * Math.PI) / 180;
        return { r, left: `${50 + ring.radius * Math.cos(angle)}%`, top: `${50 + ring.radius * Math.sin(angle)}%` };
      }),
    }));
  }, [restaurants]);
  const spin = (turn: number, reverse: boolean) => ({ animationDuration: `${turn}s`, animationDirection: reverse ? "reverse" : "normal" });
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto overflow-x-hidden px-7 pt-[var(--safe-area-top)]">
        <div className="relative -mx-7 aspect-square w-[min(372px,calc(100vw-18px),46dvh)] shrink-0" aria-hidden="true">
          {rings.map(({ radius }) => <span key={radius} className="absolute rounded-full border-[1.5px] border-dashed border-slate-200 dark:border-slate-700" style={{ inset: `${50 - radius}%` }} />)}
          <Image src="/logo.svg" alt="" width={76} height={76} priority className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />
          {rings.map(({ radius, turn, reverse, spots }) => (
            <div key={radius} className="welcome-ring-spin absolute inset-0" style={spin(turn, reverse)}>
              {spots.map(({ r, left, top }) => (
                <span key={r.id} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left, top }}>
                  <span className="welcome-ring-spin flex rounded-full shadow-elev-2" style={spin(turn, !reverse)}><NativeRestaurantLogo src={r.logo} size={38} /></span>
                </span>
              ))}
            </div>
          ))}
        </div>
        <h1 className={`${heading} mt-5 text-center`}>High protein food, anywhere you eat</h1>
        <p className="mt-2.5 text-center text-base leading-[23px] text-slate-600 dark:text-slate-300">Every menu item ranked by protein, calories and Protein Score, from each restaurant’s published nutrition.</p>
      </div>
      <Footer>
        <Dots on={0} />
        <button type="button" onClick={onNext} className={primary}>Get started</button>
      </Footer>
    </>
  );
}

function Favorites({ restaurants, onBack, onNext }: { restaurants: RestaurantIndexEntry[]; onBack: () => void; onNext: () => void }) {
  const { favorites, toggle } = useFavoriteRestaurants();
  const [query, setQuery] = useState("");
  const all = useMemo(() => sortRestaurants(restaurants), [restaurants]);
  const shown = useMemo(() => matchRestaurants(all, query), [all, query]);
  const picks = favorites.flatMap((id) => all.find((r) => r.id === id) ?? []);
  return (
    <>
      <div className="shrink-0 px-5 pt-[calc(var(--safe-area-top)+6px)]"><Back onClick={onBack} /></div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4 pt-2">
        <Image src="/logo.svg" alt="" width={44} height={44} />
        <h1 className={`${heading} mt-5`}>Where do you usually eat?</h1>
        <p className="mt-2 text-base text-slate-500 dark:text-slate-400">Pick a few. They’ll be first on Home. You can change them anytime.</p>
        <label className="mt-[18px] flex h-[46px] items-center gap-2.5 rounded-full bg-slate-200/70 px-[15px] dark:bg-slate-800">
          <Search size={18} strokeWidth={2.4} className="shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search restaurants"
            aria-label="Search restaurants"
            enterKeyHint="search"
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-slate-400 [&::-webkit-search-cancel-button]:hidden"
          />
          {query ? (
            <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full bg-slate-300 text-white dark:bg-slate-600">
              <X size={13} strokeWidth={3} aria-hidden="true" />
            </button>
          ) : null}
        </label>
        {query && picks.length ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {picks.map((r) => (
              <button key={r.id} type="button" onClick={() => toggle(r.id)} aria-label={`Remove ${r.name}`} className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-black/8 bg-surface-card pl-1 pr-2.5 text-[13px] font-semibold dark:border-hairline">
                <NativeRestaurantLogo src={r.logo} size={24} />
                {r.name}
                <X size={12} strokeWidth={2.6} className="text-slate-400" aria-hidden="true" />
              </button>
            ))}
          </div>
        ) : null}
        {shown.length ? (
          <ul className="mt-3.5 grid grid-cols-3 gap-2.5">
            {shown.map((r) => {
              const on = favorites.includes(r.id);
              return (
                <li key={r.id} className="flex">
                  <button
                    type="button"
                    onClick={() => toggle(r.id)}
                    aria-pressed={on}
                    className={`relative flex h-full w-full cursor-pointer flex-col items-center gap-2 rounded-3xl border-2 bg-surface-card px-1 pb-[11px] pt-3.5 shadow-elev-2 active:scale-[0.97] transition-transform focus-ring ${on ? "border-accent-strong dark:border-accent" : "border-transparent"}`}
                  >
                    <NativeRestaurantLogo src={r.logo} size={46} />
                    <span className="line-clamp-2 text-center text-[13px] font-semibold leading-4">{r.name}</span>
                    {on ? (
                      <span className="absolute right-2 top-2 flex size-[22px] items-center justify-center rounded-full bg-accent-strong text-white dark:bg-accent-strong dark:text-white">
                        <Check size={12} strokeWidth={3.5} aria-hidden="true" />
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-8 text-center text-[15px] text-slate-500 dark:text-slate-400">No restaurants match “{query.trim()}”.</p>
        )}
      </div>
      <Footer>
        <Dots on={1} />
        {/* At least one pick to go on. */}
        <button type="button" onClick={onNext} disabled={!picks.length} className={primary}>{picks.length ? `Continue with ${picks.length}` : "Pick at least one"}</button>
      </Footer>
    </>
  );
}

function SortStep({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const [sort, setSort] = useState<SortOption>(() => {
    const current = readPreferences().defaultSort;
    return SORTS.some((s) => s.value === current) ? current : SORT_OPTION_VALUES.HIGHEST_PROTEIN;
  });
  const done = () => { setPreferences({ defaultSort: sort }); onDone(); };
  return (
    <>
      <div className="shrink-0 px-5 pt-[calc(var(--safe-area-top)+6px)]"><Back onClick={onBack} /></div>
      <div className="min-h-0 flex-1 overflow-y-auto px-[22px] pt-8">
        <h1 className={`${heading} text-center`}>What matters most to you?</h1>
        <p className="mt-2.5 text-center text-base leading-[23px] text-slate-600 dark:text-slate-300">Menus open ranked this way. You can change it anytime in Profile.</p>
        <div role="radiogroup" aria-label="Rank menus by" className="mt-[18px] flex flex-col gap-2.5">
          {SORTS.map(({ value, title, detail, Icon }) => {
            const on = sort === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setSort(value)}
                className={`flex w-full cursor-pointer items-center gap-[13px] rounded-3xl p-4 text-left focus-ring ${on ? "border-2 border-accent-strong bg-[#f3faf6] dark:border-accent dark:bg-surface-card" : "border border-black/8 bg-surface-card shadow-elev-2 dark:border-hairline"}`}
              >
                <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${on ? "bg-[#e7f3ed] text-accent-strong dark:bg-slate-800 dark:text-accent" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>
                  <Icon size={19} strokeWidth={2.1} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16.5px] font-bold">{title}</span>
                  <span className="mt-0.5 block text-[13.5px] text-slate-500 dark:text-slate-400">{detail}</span>
                </span>
                <span className={`size-6 shrink-0 rounded-full bg-white dark:bg-surface-card ${on ? "border-[7px] border-accent-strong dark:border-accent" : "border-2 border-slate-300 dark:border-slate-600"}`} aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </div>
      <Footer>
        <Dots on={2} />
        <button type="button" onClick={done} className={primary}>Start browsing</button>
      </Footer>
    </>
  );
}
