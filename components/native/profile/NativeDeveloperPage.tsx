"use client";
import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Archive, Beef, ChefHat, CircleSlash, FileText, Home, LayoutGrid, Layers, Pizza, RotateCcw, Search, ShoppingBag, Sparkles, Star, User, Utensils, EyeOff, Bookmark } from "lucide-react";
import { useGlobalItemPreview } from "@/components/GlobalItemPreviewContext";
import NativeDocBar from "@/components/native/NativeDocBar";
import { Group, Row } from "@/components/native/profile/ProfileRows";
import { muted } from "@/components/native/saved/savedStyles";
import { DEV_UNLOCK_KEY, devPageAlwaysOn, hasBackup, loadEmptyState, loadSampleState, replayOnboarding, restoreBackup } from "@/lib/native/devTools";
import { getAllRestaurants, getRestaurantData } from "@/lib/restaurants";

// Hidden Developer page (audit A3.7): Profile shows its row in dev builds, or
// after tapping the Profile footer 7 times. Everything here only changes this
// phone's own saved data, and the first change keeps a copy to restore.
const live = new Set(getAllRestaurants().map((r) => r.id));
const RESTAURANT_TYPES: { id: string; title: string; detail: string; Icon: typeof Home }[] = [
  { id: "chickfila", title: "Menu", detail: "Chick-fil-A: sections, cards, Refine", Icon: Utensils },
  { id: "chipotle", title: "Build your own", detail: "Chipotle: the builder and review", Icon: ChefHat },
  { id: "cava", title: "Build your own, second", detail: "CAVA on the same builder", Icon: Layers },
  { id: "bk", title: "Combos", detail: "Burger King: side and drink picker", Icon: Beef },
  { id: "tacobell", title: "Bundles and packs", detail: "Taco Bell: party packs", Icon: Archive },
  { id: "dominos", title: "Pizza", detail: "Domino's: sizes and crusts", Icon: Pizza },
];

// Saved data changes need a fresh start so every screen reads them.
// eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full reload is the point
const reload = () => window.location.assign("/");

export default function NativeDeveloperPage() {
  const router = useRouter();
  const { openPreview } = useGlobalItemPreview();
  const [backup, setBackup] = useState(false);
  const [busy, setBusy] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the device once after mount
  useEffect(() => setBackup(hasBackup()), []);

  const openItem = async () => {
    const data = await getRestaurantData("chickfila");
    const item = data?.items.find((i) => i.name === "Grilled Nuggets") ?? data?.items[0];
    if (item) void openPreview("chickfila", item);
  };
  const sample = async () => { setBusy(true); await loadSampleState(); reload(); };
  const hide = () => { try { localStorage.removeItem(DEV_UNLOCK_KEY); } catch {} router.push("/profile"); };
  const note = (text: ReactNode) => <p className={`px-6 pt-2 text-[13px] leading-[18px] ${muted}`}>{text}</p>;

  return (
    <div className="min-h-[var(--app-viewport-height)] bg-slate-50 pb-[100px] pl-[var(--safe-area-left)] pr-[var(--safe-area-right)] text-slate-900 dark:bg-app-background dark:text-slate-50">
      <NativeDocBar title="Developer" />
      <main>
        <Group title="Start over">
          <Row Icon={Sparkles} title="Replay onboarding" detail="Shows the welcome screens again; keeps your data" onClick={() => { replayOnboarding(); reload(); }} />
        </Group>

        <Group title="Sample states">
          <Row Icon={Star} title={busy ? "Loading sample data…" : "Load sample data"} detail="Favorites, an order, 3 meals, 4 items, 6 past orders" onClick={busy ? undefined : () => void sample()} />
          <Row Icon={CircleSlash} title="Empty app" detail="Nothing saved, no order: every empty state" onClick={() => { loadEmptyState(); reload(); }} />
          {backup ? <Row Icon={RotateCcw} title="Restore my data" detail="Puts back what this phone had before" onClick={() => { restoreBackup(); reload(); }} /> : null}
        </Group>
        {note("Your own data is copied before the first sample or reset, and stays until you restore it.")}

        <Group title="Screens">
          <Row Icon={Home} title="Home" href="/" />
          <Row Icon={Search} title="Search" href="/search" />
          <Row Icon={Bookmark} title="Saved" href="/saved" />
          <Row Icon={ShoppingBag} title="Order" href="/cart" />
          <Row Icon={User} title="Profile" href="/profile" />
          <Row Icon={LayoutGrid} title="Item page" detail="Chick-fil-A Grilled Nuggets" onClick={() => void openItem()} />
        </Group>

        <Group title="Restaurant types">
          {RESTAURANT_TYPES.filter((r) => live.has(r.id)).map((r) => <Row key={r.id} Icon={r.Icon} title={r.title} detail={r.detail} href={`/restaurant/${r.id}`} />)}
        </Group>

        <Group title="Pages">
          <Row Icon={FileText} title="Privacy" href="/privacy" />
          <Row Icon={FileText} title="Terms" href="/terms" />
          <Row Icon={FileText} title="Support" href="/support" />
          {devPageAlwaysOn ? <Row Icon={Layers} title="Component kit" detail="dev:ios only" href="/dev/kit" /> : null}
        </Group>

        {devPageAlwaysOn ? null : (
          <Group title="This page">
            <Row Icon={EyeOff} title="Hide Developer" detail="Tap the Profile footer 7 times to bring it back" onClick={hide} />
          </Group>
        )}
      </main>
    </div>
  );
}
