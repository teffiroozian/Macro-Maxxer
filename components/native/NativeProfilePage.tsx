"use client";
import { useCallback, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "@/components/native/NativeLink";
import { ArrowDownWideNarrow, Check, ChevronRight, MessageCircle, Moon, Shield, Store, Zap, type LucideIcon } from "lucide-react";
import OrderSheet from "@/components/native/order/OrderSheet";
import NativeProteinScorePill from "@/components/native/restaurant/NativeProteinScorePill";
import NativeRestaurantLogo from "@/components/native/restaurants/NativeRestaurantLogo";
import { card, muted } from "@/components/native/saved/savedStyles";
import { useSavedLibrary, useStorageReady } from "@/hooks/useHomeCollections";
import { buildCartMacroTotals } from "@/lib/cart/nutrition";
import { DEFAULT_SORT_CHOICES, setPreferences, usePreferences } from "@/lib/native/preferences";
import { getProteinPer100Calories } from "@/lib/nutrition";
import { getAllRestaurants } from "@/lib/restaurants";
import { getTheme, setTheme, subscribeToTheme, type Theme } from "@/lib/theme";

const restaurants = getAllRestaurants();
// Same address as the privacy policy and terms.
const CONTACT = "tef.firoozian@gmail.com";
const mail = (subject: string) => `mailto:${CONTACT}?subject=${encodeURIComponent(subject)}`;

function Row({ Icon, title, detail, children, href, onClick }: {
  Icon: LucideIcon; title: string; detail?: string; children?: ReactNode; href?: string; onClick?: () => void;
}) {
  const body = (
    <>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-surface-hover dark:text-slate-300"><Icon size={19} strokeWidth={2.1} aria-hidden="true" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15.5px] font-semibold leading-5">{title}</span>
        {detail ? <span className={`mt-px block text-[13px] leading-[17px] ${muted}`}>{detail}</span> : null}
      </span>
      {children ?? <ChevronRight size={16} strokeWidth={2.3} className="shrink-0 text-slate-400" aria-hidden="true" />}
    </>
  );
  const cls = "flex min-h-[62px] w-full cursor-pointer items-center gap-3.5 px-4 py-2 text-left active:bg-slate-50 dark:active:bg-surface-hover focus-ring";
  if (href) return href.startsWith("/") ? <Link href={href} className={cls}>{body}</Link> : <a href={href} className={cls}>{body}</a>;
  return <button type="button" onClick={onClick} className={cls}>{body}</button>;
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="px-[18px] pt-[22px]">
      <h2 className={`px-1.5 pb-2 font-sans text-[13px] font-bold uppercase tracking-[0.06em] ${muted}`}>{title}</h2>
      <div className={`overflow-hidden rounded-3xl [&>*+*]:border-t [&>*+*]:border-slate-100 dark:[&>*+*]:border-divider ${card}`}>{children}</div>
    </section>
  );
}

function Toggle({ on, label, onChange }: { on: boolean; label: string; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={`relative h-[30px] w-[50px] shrink-0 cursor-pointer rounded-full transition-colors duration-200 motion-reduce:transition-none focus-ring ${on ? "bg-accent-strong dark:bg-accent-strong" : "bg-slate-200 dark:bg-surface-hover"}`}>
      <span className={`absolute top-0.5 size-[26px] rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.2)] transition-[left] duration-200 motion-reduce:transition-none dark:bg-surface-card ${on ? "left-[22px]" : "left-0.5"}`} />
    </button>
  );
}

function Choice({ label, on, onPick }: { label: string; on: boolean; onPick: () => void }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onPick} className="flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-3 text-left text-base focus-ring">
      <span className={on ? "font-bold" : "font-medium"}>{label}</span>
      {on ? <Check size={18} strokeWidth={2.6} className="text-accent-strong dark:text-accent" aria-hidden="true" /> : null}
    </button>
  );
}

const value = (text: string) => (
  <span className="flex shrink-0 items-center gap-1.5">
    <span className={`text-[14.5px] ${muted}`}>{text}</span>
    <ChevronRight size={16} strokeWidth={2.3} className="text-slate-400" aria-hidden="true" />
  </span>
);

function Stat({ value: v, label }: { value: number; label: string }) {
  return (
    <p className="min-w-0 text-center">
      <span className="block font-heading text-[22px] font-bold leading-7 tracking-[-0.02em] tabular-nums">{v}</span>
      <span className={`mt-0.5 block text-[12.5px] ${muted}`}>{label}</span>
    </p>
  );
}

export default function NativeProfilePage() {
  const ready = useStorageReady();
  const { meals, items, orders } = useSavedLibrary();
  const prefs = usePreferences();
  const theme = useSyncExternalStore(subscribeToTheme, getTheme, (): Theme => "light");
  const [sheet, setSheet] = useState<"sort" | "theme" | null>(null);
  const close = useCallback(() => setSheet(null), []);

  // Stats come from what's saved on this device.
  const firstUse = Math.min(...orders.map((o) => o.placedAt), ...meals.map((m) => m.savedAt), ...items.map((i) => i.savedAt));
  const since = Number.isFinite(firstUse) ? `Since ${new Date(firstUse).toLocaleDateString("en-US", { month: "long", year: new Date(firstUse).getFullYear() === new Date().getFullYear() ? undefined : "numeric" })}` : "";
  const all = buildCartMacroTotals(orders.flatMap((o) => o.items));
  const average = orders.length ? getProteinPer100Calories(all.protein, all.calories) : undefined;
  const counts = new Map<string, number>();
  for (const order of orders) for (const id of new Set(order.items.map((i) => i.restaurantId))) counts.set(id, (counts.get(id) ?? 0) + 1);
  const spots = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 4).flatMap(([id]) => restaurants.find((r) => r.id === id) ?? []);
  const sortLabel = DEFAULT_SORT_CHOICES.find((c) => c.value === prefs.defaultSort)?.label ?? "Highest protein";

  return (
    <main className="native-nav-page native-status-scrim min-h-[var(--app-viewport-height)] bg-slate-50 pb-[100px] pl-[var(--safe-area-left)] pr-[var(--safe-area-right)] pt-[calc(var(--safe-area-top)+6px)] text-slate-900 dark:bg-app-background dark:text-slate-50">
      <header className="px-5 pt-1.5">
        <h1 className="font-heading text-[28px] font-bold leading-9 tracking-[-0.02em]">Profile</h1>
        <p className={`mt-0.5 min-h-5 text-[15px] leading-5 ${muted}`}>{ready ? since : ""}</p>
      </header>

      <section aria-label="Your stats" className={`mx-[18px] mt-4 rounded-[28px] px-[18px] pb-4 pt-[18px] ${card}`}>
        <div className="grid grid-cols-3">
          <Stat value={ready ? orders.length : 0} label="Orders logged" />
          <Stat value={ready ? meals.length : 0} label="Saved meals" />
          <Stat value={ready ? items.length : 0} label="Items saved" />
        </div>
        {typeof average === "number" && prefs.showProteinScore ? (
          <p className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3.5 dark:border-divider">
            <span className="text-sm text-slate-600 dark:text-slate-300">Average order</span>
            <span role="img" aria-label={`${average.toFixed(1)} grams of protein per 100 calories`}><NativeProteinScorePill score={average} className="text-[12.5px]" /></span>
          </p>
        ) : null}
        {spots.length ? (
          <p className={`flex items-center justify-between gap-3 ${typeof average === "number" && prefs.showProteinScore ? "mt-3" : "mt-4 border-t border-slate-100 pt-3.5 dark:border-divider"}`}>
            <span className="text-sm text-slate-600 dark:text-slate-300">Go-to spots</span>
            <span className="flex" aria-label={spots.map((r) => r.name).join(", ")}>
              {spots.map((r, i) => <span key={r.id} className={`flex rounded-full ring-2 ring-white dark:ring-surface-card ${i ? "-ml-2" : ""}`}><NativeRestaurantLogo src={r.logo} size={34} /></span>)}
            </span>
          </p>
        ) : null}
      </section>

      <Group title="Preferences">
        <Row Icon={ArrowDownWideNarrow} title="Default sort" detail="Restaurant menus open sorted this way" onClick={() => setSheet("sort")}>{value(sortLabel)}</Row>
        <Row Icon={Moon} title="Appearance" onClick={() => setSheet("theme")}>{value(theme === "dark" ? "Dark" : "Light")}</Row>
        <div className="flex min-h-[62px] items-center gap-3.5 px-4 py-2">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-surface-hover dark:text-slate-300"><Zap size={19} strokeWidth={2.1} fill="currentColor" aria-hidden="true" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15.5px] font-semibold leading-5">Show Protein Score</span>
            <span className={`mt-px block text-[13px] leading-[17px] ${muted}`}>The score pill on menu items</span>
          </span>
          <Toggle on={prefs.showProteinScore} label="Show Protein Score" onChange={(on) => setPreferences({ showProteinScore: on })} />
        </div>
      </Group>

      <Group title="About">
        <Row Icon={Store} title="Request a restaurant" href={mail("Restaurant request")} />
        <Row Icon={MessageCircle} title="Send feedback" href={mail("Macro Maxxer feedback")} />
        <Row Icon={Shield} title="Privacy and terms" href="/privacy" />
      </Group>
      <p className="px-8 pt-[18px] text-center text-[12.5px] text-slate-400">Nutrition from each restaurant’s published data</p>

      {sheet === "sort" ? (
        <OrderSheet title="Default sort" onClose={close}>
          <div role="radiogroup" aria-label="Default sort" className="[&>*+*]:border-t [&>*+*]:border-slate-100 dark:[&>*+*]:border-divider">
            {DEFAULT_SORT_CHOICES.map((c) => <Choice key={c.value} label={c.label} on={c.value === prefs.defaultSort} onPick={() => { setPreferences({ defaultSort: c.value }); close(); }} />)}
          </div>
        </OrderSheet>
      ) : null}
      {sheet === "theme" ? (
        <OrderSheet title="Appearance" onClose={close}>
          <div role="radiogroup" aria-label="Appearance" className="[&>*+*]:border-t [&>*+*]:border-slate-100 dark:[&>*+*]:border-divider">
            {(["light", "dark"] as const).map((t) => <Choice key={t} label={t === "dark" ? "Dark" : "Light"} on={theme === t} onPick={() => { setTheme(t); close(); }} />)}
          </div>
        </OrderSheet>
      ) : null}
    </main>
  );
}
