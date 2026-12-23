// Tapping the Menus tab from inside it (a restaurant opened from a search) goes back to the Menus
// page itself, with the search closed (Tef, 2026-12-16). The tab bar asks; the search page clears.
let requested = false;
export const requestSearchReset = () => { requested = true; };
export const takeSearchReset = () => { const was = requested; requested = false; return was; };
