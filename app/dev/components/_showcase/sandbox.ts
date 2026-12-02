import { buildStandardCartItemPayload } from "@/lib/cart/standardItemConfiguration";
import { CART_STORAGE_KEY, serializeCartItems } from "@/lib/cart/persistence";
import { HISTORY_STORAGE_KEY } from "@/lib/history/browsingHistory";
import { resolveMenuItemVariantNutrition } from "@/lib/nutrition";
import { getRestaurantData } from "@/lib/restaurants";
import { NATIVE_RECENT_RESTAURANTS_KEY } from "@/lib/restaurants/nativeRecentRestaurants";
import { NATIVE_RECENTS_KEY } from "@/lib/search/nativeRecentSearches";
import { RECENT_QUERIES_KEY } from "@/lib/search/recentQueries";
import { THEME_STORAGE_KEY } from "@/lib/theme";
import type { CartItem } from "@/types/cart";
import { IDS } from "./ids";

async function buildSeed() {
  const cfa = await getRestaurantData("chickfila");
  const line = (itemId: string, quantity: number): CartItem[] => {
    const item = cfa?.items.find((i) => i.id === itemId);
    if (!item) return [];
    const variant = item.variants?.find((v) => v.id === item.defaultVariantId) ?? item.variants?.[0];
    const nutrition = resolveMenuItemVariantNutrition(item, variant);
    return [{ id: `showcase-${itemId}`, restaurantId: "chickfila", itemId, ...buildStandardCartItemPayload({ item, selectedVariant: variant, quantity, nutritionPerItem: nutrition }) }];
  };
  const now = Date.now();
  const min = 60_000;
  return {
    [CART_STORAGE_KEY]: serializeCartItems([...line(IDS.sandwich, 1), ...line(IDS.grilled, 2), ...line(IDS.fries, 1)]),
    [HISTORY_STORAGE_KEY]: JSON.stringify({
      version: 1,
      entries: [
        { restaurantId: "chickfila", kind: "menu-item", refId: IDS.grilled, viewedAt: now - 4 * min },
        { restaurantId: "chickfila", kind: "menu-item", refId: IDS.sandwich, viewedAt: now - 9 * min },
        { restaurantId: "mcdonalds", kind: "menu-item", refId: IDS.bigMac, viewedAt: now - 70 * min },
        { restaurantId: "chickfila", kind: "menu-item", refId: IDS.longName, viewedAt: now - 90 * min },
        { restaurantId: "starbucks", kind: "menu-item", refId: IDS.latte, viewedAt: now - 1500 * min },
      ],
      visits: [{ restaurantId: "chickfila", visitedAt: now - 4 * min }, { restaurantId: "mcdonalds", visitedAt: now - 70 * min }, { restaurantId: "starbucks", visitedAt: now - 1500 * min }],
    }),
    [RECENT_QUERIES_KEY]: JSON.stringify(["grilled nuggets", "chipotle", "protein latte"]),
    [NATIVE_RECENT_RESTAURANTS_KEY]: JSON.stringify([{ id: "chickfila", viewedAt: now - 4 * min }, { id: "mcdonalds", viewedAt: now - 70 * min }, { id: "starbucks", viewedAt: now - 1500 * min }]),
    [NATIVE_RECENTS_KEY]: JSON.stringify([{ kind: "restaurant", restaurantId: "chickfila" }, { kind: "menu-item", restaurantId: "chickfila", itemId: IDS.grilled }, { kind: "restaurant", restaurantId: "chipotle" }]),
  };
}

// Swaps localStorage for an in-memory copy before the app's stores read it, so
// sample data never reaches the real cart, history or recents (and real data
// never shows up here). Also quiets analytics and, in frames, keeps sheets from
// touching the shared browser history or stealing focus from the gallery.
export async function sandboxScript() {
  const seed = JSON.stringify(await buildSeed()).replace(/</g, "\\u003c");
  return `(() => {
    if (window.__scSandbox) return;
    window['ga-disable-G-LRJD1DEDVK'] = true;
    const params = new URLSearchParams(location.search);
    const isFrame = location.pathname.includes('/frame');
    const mem = new Map(Object.entries(${seed}));
    if (params.get('empty')) mem.delete(${JSON.stringify(CART_STORAGE_KEY)});
    try { const theme = window.localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)}); if (theme) mem.set(${JSON.stringify(THEME_STORAGE_KEY)}, theme); } catch {}
    const api = {
      getItem: k => mem.has(String(k)) ? mem.get(String(k)) : null,
      setItem: (k, v) => { mem.set(String(k), String(v)); },
      removeItem: k => { mem.delete(String(k)); },
      clear: () => mem.clear(),
      key: i => [...mem.keys()][i] ?? null,
      get length() { return mem.size; },
    };
    try { Object.defineProperty(window, 'localStorage', { configurable: true, get: () => api }); } catch {}
    window.__scSandbox = window.localStorage === api;
    window.addEventListener('storage', e => e.stopImmediatePropagation(), true);
    const theme = params.get('theme');
    if (theme) document.documentElement.classList.toggle('dark', theme === 'dark');
    if (!isFrame) return;
    document.documentElement.style.setProperty('--safe-area-top', '47px');
    document.documentElement.style.setProperty('--safe-area-bottom', '34px');
    // Keeps the Just Added sheet, which closes itself after a few seconds, on screen.
    if (params.get('s') === 'added') { const later = window.setTimeout; window.setTimeout = (fn, ms, ...a) => ms > 1500 && ms < 20000 ? 0 : later(fn, ms, ...a); }
    let touched = false;
    window.addEventListener('pointerdown', () => { touched = true; }, true);
    const focus = HTMLElement.prototype.focus;
    HTMLElement.prototype.focus = function () { if (touched) focus.call(this, { preventScroll: true }); };
    const push = history.pushState.bind(history), go = history.go.bind(history);
    const sheets = [];
    history.pushState = (state, title, url) => {
      if (state && state.macroMaxxerSheet) sheets.push(state);
      else push(state, title, url);
    };
    history.go = n => {
      if (n < 0 && sheets.length) {
        sheets.splice(n);
        setTimeout(() => window.dispatchEvent(new PopStateEvent('popstate', { state: sheets.at(-1) ?? null })), 0);
      } else go(n);
    };
  })();`;
}
