// Flat cover color for each restaurant page in the iOS app, used instead of
// photography. Each is the brand's primary color, the title switches to dark text on light colors. Unknown restaurants fall back to slate.
const BRAND_COLORS: Record<string, string> = {
  chickfila: "#DD0031",
  chipotle: "#5E1224",
  mcdonalds: "#FFC72C",
  starbucks: "#1E3932",
  cava: "#E9D9A6",
  "in-n-out": "#D7342A",
  panera: "#4F6F1F",
  habit: "#B5121B",
  panda: "#C8102E",
  mod: "#C8102E",
  subway: "#008938",
  wendys: "#DD1438",
  tacobell: "#682A8D",
  bk: "#D62300",
  canes: "#D71C2E",
  fiveguys: "#D21033",
};
export const DEFAULT_COVER_COLOR = "#0F172A";
// An imported restaurant brings its own color (entry.coverColor, from the import pipeline); it wins over this table.
export const brandCoverColor = (restaurantId: string, entryColor?: string) => entryColor ?? BRAND_COLORS[restaurantId] ?? DEFAULT_COVER_COLOR;

// True when the color is light enough that the title needs dark text.
export function isLightCover(color: string) {
  const [r, g, b] = [1, 3, 5].map((index) => parseInt(color.slice(index, index + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4;
}
