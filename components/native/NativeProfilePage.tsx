"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDownWideNarrow, Check, ChevronRight, Drumstick, Flame, Leaf, MessageCircle, Shield, Store, Wrench, Zap, type LucideIcon } from "lucide-react";
import OrderSheet from "@/components/native/order/OrderSheet";
import { FeedbackSheet, RequestRestaurantSheet } from "@/components/native/profile/ProfileForms";
import { Group, Row } from "@/components/native/profile/ProfileRows";
import SavedToast, { type SavedNotice } from "@/components/native/saved/SavedToast";
import { muted } from "@/components/native/saved/savedStyles";
import { useSavedLibrary, useStorageReady } from "@/hooks/useHomeCollections";
import { DEV_UNLOCK_KEY, devPageAlwaysOn } from "@/lib/native/devTools";
import { DEFAULT_SORT_CHOICES, setPreferences, usePreferences } from "@/lib/native/preferences";

// Tapping the footer line this many times shows the Developer row (for
// checking TestFlight builds); it stays until the app's data is cleared.
const UNLOCK_TAPS = 7;

const SORT_ICONS: Record<string, LucideIcon> = { "highest-protein": Drumstick, "highest-protein-score": Zap, "lowest-calories": Flame, "highest-fiber": Leaf };

function Choice({ label, Icon, on, onPick }: { label: string; Icon?: LucideIcon; on: boolean; onPick: () => void }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onPick} className="flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-3 text-left text-base focus-ring">
      <span className="flex items-center gap-3">
        {Icon ? <span className="flex size-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-surface-hover dark:text-slate-300"><Icon size={16} strokeWidth={2.2} aria-hidden="true" /></span> : null}
        <span className={on ? "font-bold" : "font-medium"}>{label}</span>
      </span>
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

export default function NativeProfilePage() {
  const ready = useStorageReady();
  const { meals, items, orders } = useSavedLibrary();
  const prefs = usePreferences();
  const [sheet, setSheet] = useState<"sort" | "restaurant" | "feedback" | null>(null);
  const close = useCallback(() => setSheet(null), []);
  const [notice, setNotice] = useState<SavedNotice | null>(null);
  const closeNotice = useCallback(() => setNotice(null), []);
  const sent = useCallback((text: string) => { setSheet(null); setNotice({ id: Date.now(), text }); }, []);
  const [developer, setDeveloper] = useState(devPageAlwaysOn);
  const taps = useRef(0);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the device once after mount
    try { if (localStorage.getItem(DEV_UNLOCK_KEY)) setDeveloper(true); } catch {}
  }, []);
  const tapFooter = () => {
    taps.current += 1;
    if (taps.current < UNLOCK_TAPS || developer) return;
    try { localStorage.setItem(DEV_UNLOCK_KEY, "1"); } catch {}
    setDeveloper(true);
    setNotice({ id: Date.now(), text: "Developer page unlocked" });
  };

  const firstUse = Math.min(...orders.map((o) => o.placedAt), ...meals.map((m) => m.savedAt), ...items.map((i) => i.savedAt));
  const since = Number.isFinite(firstUse) ? `Since ${new Date(firstUse).toLocaleDateString("en-US", { month: "long", year: new Date(firstUse).getFullYear() === new Date().getFullYear() ? undefined : "numeric" })}` : "";
  const sortLabel = DEFAULT_SORT_CHOICES.find((c) => c.value === prefs.defaultSort)?.label ?? "Highest protein";

  return (
    <main className="native-nav-page native-status-scrim min-h-[var(--app-viewport-height)] bg-slate-50 pb-[100px] pl-[var(--safe-area-left)] pr-[var(--safe-area-right)] pt-[calc(var(--safe-area-top)+6px)] text-slate-900 dark:bg-app-background dark:text-slate-50">
      <header className="px-5 pt-1.5">
        <h1 className="font-heading text-[28px] font-bold leading-9 tracking-[-0.02em]">Profile</h1>
        <p className={`mt-0.5 min-h-5 text-[15px] leading-5 ${muted}`}>{ready ? since : ""}</p>
      </header>

      <Group title="Preferences">
        <Row Icon={ArrowDownWideNarrow} title="Default sort" detail="Restaurant menus open sorted this way" onClick={() => setSheet("sort")}>{value(sortLabel)}</Row>
      </Group>

      <Group title="About">
        <Row Icon={Store} title="Request a restaurant" onClick={() => setSheet("restaurant")} />
        <Row Icon={MessageCircle} title="Send feedback" onClick={() => setSheet("feedback")} />
        <Row Icon={Shield} title="Privacy and terms" href="/privacy" />
        {developer ? <Row Icon={Wrench} title="Developer" detail="Onboarding, sample data, every screen" href="/profile/developer" /> : null}
      </Group>
      <p onClick={tapFooter} className="select-none px-8 pt-[18px] text-center text-[12.5px] text-slate-400">Nutrition from each restaurant’s published data</p>

      {sheet === "sort" ? (
        <OrderSheet title="Default sort" onClose={close}>
          <div role="radiogroup" aria-label="Default sort" className="[&>*+*]:border-t [&>*+*]:border-slate-100 dark:[&>*+*]:border-divider">
            {DEFAULT_SORT_CHOICES.map((c) => <Choice key={c.value} label={c.label} Icon={SORT_ICONS[c.value]} on={c.value === prefs.defaultSort} onPick={() => { setPreferences({ defaultSort: c.value }); close(); }} />)}
          </div>
        </OrderSheet>
      ) : null}
      {sheet === "restaurant" ? <RequestRestaurantSheet onClose={close} onSent={sent} /> : null}
      {sheet === "feedback" ? <FeedbackSheet onClose={close} onSent={sent} /> : null}
      <div aria-live="polite">{notice ? <SavedToast notice={notice} onClose={closeNotice} /> : null}</div>
    </main>
  );
}
