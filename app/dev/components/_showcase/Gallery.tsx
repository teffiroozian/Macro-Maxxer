"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppRouterContext, type AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { BuildInProgressGuardProvider } from "@/components/BuildInProgressGuardContext";
import { CartAddConfirmationProvider, useCartAddConfirmation } from "@/components/CartAddConfirmationContext";
import { GlobalItemPreviewProvider, useGlobalItemPreview } from "@/components/GlobalItemPreviewContext";
import { buildStandardCartItemPayload } from "@/lib/cart/standardItemConfiguration";
import { resolveMenuItemVariantNutrition } from "@/lib/nutrition";
import { useCart } from "@/stores/cartStore";
import type { CartItem } from "@/types/cart";
import type { MenuItem } from "@/types/menu";
import type { Nutrition } from "@/types/nutrition";
import { CSS } from "./css";
import { FINDINGS, ROLE_COUNTS, SEVERITY_LABEL, type Severity } from "./findings";
import { useFixtures, type Fixtures } from "./fixtures";
import { Buttons, Cards, Chips, Dialogs, Filters, Headers, Legacy, Macros, Navigation, Protein, Quantity, SearchFields } from "./Sections";
import { ActContext, Findings, ThemeContext } from "./ui";

const NAV: [string, string][] = [["overview", "Overview"], ["cards", "Cards"], ["buttons", "Buttons"], ["macros", "Macro displays"], ["protein", "Protein Score"], ["filters", "Filters"], ["chips", "Chips and badges"], ["quantity", "Quantity"], ["headers", "Headers"], ["search", "Search fields"], ["dialogs", "Dialogs"], ["nav", "Navigation"], ["legacy", "Chipotle"], ["global", "App-wide"]];

// Turns would-be app actions into a message, so nothing navigates away.
function Watchers({ say }: { say: (m: string) => void }) {
  const { previewState, closePreview } = useGlobalItemPreview();
  const { pendingConflict, cancelPendingAdd } = useCartAddConfirmation();
  const { lastAddedItem, dismissLastAddedPreview } = useCart();
  const addedId = lastAddedItem?.id;
  useEffect(() => { if (previewState) { say(`Would open item details for ${previewState.item.name} (see Dialogs)`); closePreview(); } }, [previewState, closePreview, say]);
  useEffect(() => { if (pendingConflict) { say("Would show the Different Restaurant dialog (see Dialogs)"); cancelPendingAdd(); } }, [pendingConflict, cancelPendingAdd, say]);
  useEffect(() => { if (addedId) dismissLastAddedPreview(); }, [addedId, dismissLastAddedPreview]);
  return null;
}

type OrderState = "normal" | "two" | "missing" | "many" | "empty";
const ORDER_STATES: [OrderState, string][] = [["normal", "Normal"], ["two", "Two restaurants"], ["missing", "Missing nutrition"], ["many", "12 items"], ["empty", "Empty"]];

function OrderSwitch({ fx }: { fx: Fixtures }) {
  const { clearCart, addItem, dismissLastAddedPreview } = useCart();
  const [state, setState] = useState<OrderState>("normal");
  const apply = (next: OrderState) => {
    setState(next);
    const line = (restaurantId: string, item: MenuItem, quantity: number, patch?: Partial<Nutrition>): CartItem => {
      const variant = item.variants?.find((v) => v.id === item.defaultVariantId) ?? item.variants?.[0];
      const nutrition = { ...resolveMenuItemVariantNutrition(item, variant), ...patch } as Nutrition;
      return { id: crypto.randomUUID(), restaurantId, itemId: item.id, ...buildStandardCartItemPayload({ item, selectedVariant: variant, quantity, nutritionPerItem: nutrition }) };
    };
    clearCart();
    if (next === "empty") return;
    const base = [line("chickfila", fx.item("sandwich"), next === "many" ? 5 : 1), line("chickfila", fx.item("grilled"), next === "many" ? 6 : 2)];
    base.push(next === "two" ? line("mcdonalds", fx.item("bigMac"), 1) : line("chickfila", fx.item("fries"), 1, next === "missing" ? { sodium: undefined, carbs: undefined as unknown as number } : undefined));
    base.forEach(addItem);
    dismissLastAddedPreview();
  };
  return <label className="sc-tag" style={{ display: "flex", gap: 8, alignItems: "center" }}><span className="sc-hide-s">Sample order</span>
    <select className="sc-btn" value={state} onChange={(e) => apply(e.target.value as OrderState)}>{ORDER_STATES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
  </label>;
}

function Overview() {
  const counts = (Object.keys(SEVERITY_LABEL) as Severity[]).map((s) => [s, FINDINGS.filter((f) => f.severity === s).length] as const);
  return <section className="sc-sec" id="overview">
    <h2>Where the visual language stands</h2>
    <p className="sc-lede">These are the app’s own components, rendered live with real menu data and a sample order that stays in this page. Nothing has been redesigned. {FINDINGS.length} findings sit next to the components they describe, each with an ID you can refer to.</p>
    <div style={{ display: "flex", flexWrap: "wrap", gap: 18, marginBottom: 16 }}>{counts.map(([s, n]) => <span key={s} className={`sc-sev ${s}`} style={{ fontSize: 13 }}>{n} {SEVERITY_LABEL[s].toLowerCase()}</span>)}</div>
    <div className="sc-scroll"><table className="sc-table"><thead><tr><th>Role</th><th>Treatments today</th><th>What they are</th></tr></thead>
      <tbody>{ROLE_COUNTS.map((r) => <tr key={r.role}><td><a href={`#${r.area}`}>{r.role}</a></td><td>{r.now}</td><td>{r.list}</td></tr>)}</tbody></table></div>
  </section>;
}

export default function Gallery() {
  const { data: fx, error } = useFixtures();
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const say = useCallback((message: string) => { setToast(message); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(null), 2600); }, []);
  const [theme, setTheme] = useState<"light" | "dark">(() => (document.documentElement.classList.contains("dark") ? "dark" : "light"));
  useEffect(() => { document.documentElement.classList.toggle("dark", theme === "dark"); }, [theme]);
  const router = useMemo(() => {
    const go = (href?: unknown) => say(`Would open ${typeof href === "string" ? href : "the previous screen"}`);
    return { push: go, replace: go, back: () => go(), forward: () => go(), refresh: () => {}, prefetch: () => {}, hmrRefresh: () => {} } as unknown as AppRouterInstance;
  }, [say]);
  return (
    <div data-sc-root="gallery" style={{ ["--sc-font" as string]: getComputedStyle(document.body).fontFamily }}>
      <style>{CSS}</style>
      <header className="sc-top">
        <h1>iOS components</h1><span className="sc-tag sc-hide-s">Temporary, dev preview only</span>
        <span style={{ flex: 1 }} />
        <button type="button" className="sc-btn" aria-pressed={theme === "dark"} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>Dark</button>
        {/* A full load on purpose, so the sandbox does not follow into the app. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className="sc-btn sc-hide-s" href="/">Back to app</a>
        {fx ? <OrderSwitch fx={fx} /> : null}
      </header>
      <div className="sc-body">
        <nav className="sc-nav" aria-label="Showcase sections">{NAV.map(([id, label]) => { const n = FINDINGS.filter((f) => f.area === id).length; return <a key={id} href={`#${id}`}>{label}{n ? <b>{n}</b> : null}</a>; })}</nav>
        <main className="sc-main">
          <Overview />
          {error ? <p>{error}</p> : !fx ? <p className="sc-lede">Loading menu data…</p> : (
            <AppRouterContext.Provider value={router}>
              <ActContext.Provider value={say}><ThemeContext.Provider value={theme}>
                <GlobalItemPreviewProvider><CartAddConfirmationProvider><BuildInProgressGuardProvider>
                  <Watchers say={say} />
                  <Cards fx={fx} /><Buttons fx={fx} /><Macros fx={fx} /><Protein fx={fx} /><Filters fx={fx} /><Chips fx={fx} /><Quantity fx={fx} /><Headers fx={fx} /><SearchFields fx={fx} /><Dialogs /><Navigation fx={fx} /><Legacy />
                </BuildInProgressGuardProvider></CartAddConfirmationProvider></GlobalItemPreviewProvider>
              </ThemeContext.Provider></ActContext.Provider>
            </AppRouterContext.Provider>
          )}
          <section className="sc-sec" id="global"><h2>App-wide</h2><p className="sc-lede">Patterns that run through every section.</p><Findings area="global" /></section>
        </main>
      </div>
      {toast ? <div className="sc-toast" role="status">{toast}</div> : null}
    </div>
  );
}
