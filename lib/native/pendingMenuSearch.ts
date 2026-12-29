// A restaurant opened from a search result ("Burger King, 7 egg b items") opens with that search
// already applied to its menu (Tef, 2026-12-15). The search page leaves the query here; the
// restaurant page reads it once when it opens.
let pending: { restaurantId: string; query: string } | null = null;

export const setPendingMenuSearch = (restaurantId: string, query: string) => { pending = query.trim() ? { restaurantId, query: query.trim() } : null; };
export const peekPendingMenuSearch = (restaurantId: string) => (pending?.restaurantId === restaurantId ? pending.query : "");
export const clearPendingMenuSearch = () => { pending = null; };
