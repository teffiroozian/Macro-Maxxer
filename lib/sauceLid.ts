// Sauce icons drawn as a sealed cup seen from above: foil rim, a lid in the sauce's
// color, and the sauce's own name printed on it, the way dipping cups look in a bag.
// Rectangle by default (most dipping cups); round for restaurants whose cups are round,
// which their item names say ("Ranch Dipping Cup" at Domino's). No logos.

type Lid = { fill: string; dark?: boolean };

// Lid colors by sauce family (the key after "sauce-" in the shared icon name).
const LIDS: Record<string, Lid> = {
  ketchup: { fill: "#C8202B" },
  mustard: { fill: "#F2C230", dark: true },
  mayo: { fill: "#2D5BA8" },
  bbq: { fill: "#5A2414" },
  ranch: { fill: "#2E7D4F" },
  "honey-mustard": { fill: "#D99A1E" },
  buffalo: { fill: "#C2410C" },
  "hot-sauce": { fill: "#A61B1B" },
  "sweet-sour": { fill: "#E8701A" },
  "sweet-chili": { fill: "#D6452F" },
  tartar: { fill: "#2B6CB0" },
  marinara: { fill: "#A3261E" },
  harissa: { fill: "#8E1F18" },
  "green-sauce": { fill: "#3F8A2C" },
  "creamy-dressing": { fill: "#6E7F3A" },
  vinaigrette: { fill: "#8F6420" },
  tahini: { fill: "#A9834B" },
  "cheese-sauce": { fill: "#F0B21C", dark: true },
  "sour-cream": { fill: "#3E7CB1" },
  tzatziki: { fill: "#4F8A5B" },
  "spicy-mayo": { fill: "#E2622B" },
  canes: { fill: "#B4581E" },
  "garlic-butter": { fill: "#C99A2E" },
  "mango-habanero": { fill: "#E5821C" },
  icing: { fill: "#C45A8A" },
  generic: { fill: "#7A5A3E" },
};

// Words that say "this is a sauce" rather than which sauce, dropped from the lid.
const FILLER = /\b(dipping cups?|dipping sauces?|dips?|sauces?|packets?|cups?|dressing|side of|extra|light|easy|add|on the side)\b/g;

export function sauceLidLabel(name: string): string {
  const clean = name.replace(/[®™©]/g, "").replace(/\(.*?\)/g, "").toLowerCase().replace(FILLER, " ").replace(/\s+/g, " ").trim();
  return (clean || "sauce").toUpperCase();
}

// One or two lines, split where the longer line is shortest.
function lines(label: string): string[] {
  const words = label.split(" ");
  if (words.length === 1 || label.length <= 7) return [label];
  let best = [label];
  let bestLen = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" "), b = words.slice(i).join(" ");
    // A line never starts with "&" ("SWEET &" / "SOUR").
    const len = Math.max(a.length, b.length) + (b.startsWith("&") ? 99 : 0);
    if (len < bestLen) { best = [a, b]; bestLen = len; }
  }
  return best;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const FONT = `font-family="-apple-system,BlinkMacSystemFont,'Helvetica Neue',Arial,sans-serif" font-weight="800" text-anchor="middle"`;

function text(label: string, maxWidth: number, color: string) {
  const rows = lines(label);
  const size = rows.length === 1 ? 9.5 : 7.6;
  const ys = rows.length === 1 ? [27.4] : [22.6, 31];
  return rows.map((row, i) => {
    // Bold capitals run about 0.7 em wide; squeeze long names to fit the lid.
    const fit = row.length * 0.7 * size > maxWidth ? ` textLength="${maxWidth}" lengthAdjust="spacingAndGlyphs"` : "";
    return `<text x="24" y="${ys[i]}" font-size="${size}" fill="${color}" ${FONT}${fit}>${esc(row)}</text>`;
  }).join("");
}

const RIM = "#E6E3DC", RIM_EDGE = "#CFCAC0";

export function sauceLidSvg(name: string, family: string, round = false): string {
  const lid = LIDS[family] ?? LIDS.generic;
  const ink = lid.dark ? "#3B2A12" : "#FFFFFF";
  const label = sauceLidLabel(name);
  const body = round
    ? `<circle cx="24" cy="25.5" r="20" fill="#000" opacity="0.12"/>`
      + `<path d="M36 36L44 42Q45.5 43.5 43.5 44.5L40 45Q38 45 37.5 43Z" fill="${RIM}" stroke="${RIM_EDGE}" stroke-width="1"/>`
      + `<circle cx="24" cy="24" r="20" fill="${RIM}" stroke="${RIM_EDGE}" stroke-width="1"/>`
      + `<circle cx="24" cy="24" r="17" fill="${lid.fill}"/>`
      + `<path d="M12.5 17Q16 10.5 24 9.5" fill="none" stroke="#FFF" stroke-opacity="0.3" stroke-width="2" stroke-linecap="round"/>`
      + text(label, 27, ink)
    : `<rect x="3" y="11" width="42" height="30" rx="7" fill="#000" opacity="0.12"/>`
      + `<path d="M37 36L44.5 40.5Q46 41.5 44.5 42.8L41.5 45Q40 45.8 39.3 44.3Z" fill="${RIM}" stroke="${RIM_EDGE}" stroke-width="1"/>`
      + `<rect x="3" y="9" width="42" height="30" rx="7" fill="${RIM}" stroke="${RIM_EDGE}" stroke-width="1"/>`
      + `<rect x="6" y="12" width="36" height="24" rx="4.5" fill="${lid.fill}"/>`
      + `<rect x="9" y="14.2" width="16" height="1.8" rx="0.9" fill="#FFF" opacity="0.3"/>`
      + text(label, 33, ink);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">${body}</svg>`;
}

const cache = new Map<string, string>();

// A data URL, so every sauce gets its own name without a file per sauce.
export function sauceLidIcon(name: string, family: string, round = false): string {
  const key = `${round ? "o" : "r"}|${family}|${name}`;
  let url = cache.get(key);
  if (!url) {
    url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sauceLidSvg(name, family, round))}`;
    cache.set(key, url);
  }
  return url;
}
