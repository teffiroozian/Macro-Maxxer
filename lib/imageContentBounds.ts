import type { CSSProperties } from "react";

// Where the food sits inside an approved photo (scripts/image-content-bounds.mjs):
// [x0, y0, x1, y1] as fractions of the image, then the image's width/height.
type Bounds = [number, number, number, number, number];

let table: Record<string, Bounds> | undefined;
function bounds(src: string): Bounds | undefined {
  if (table === undefined) {
    // iOS only (the approved photos), behind the spelled-out flag so the website bundle leaves it out.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    table = process.env.NEXT_PUBLIC_CAPACITOR_BUILD === "1" ? (require("@/data/restaurant-images/content-bounds.json") as Record<string, Bounds>) : {};
  }
  return table[src];
}

// Every photo zoomed so its food fills the same share of the frame (Tef, 2026-12-14: Starbucks
// drinks looked tiny). The frame must be a size container; the food box keeps its own shape
// and fits inside `fill` of the frame's width and height.
export function contentFitStyles(src: string | undefined, fill = 0.88): { box: CSSProperties; image: CSSProperties } | undefined {
  const b = src ? bounds(src) : undefined;
  if (!b) return undefined;
  const [x0, y0, x1, y1, aspect] = b;
  const w = x1 - x0;
  const h = y1 - y0;
  if (w <= 0 || h <= 0) return undefined;
  const ratio = (w * aspect) / h;
  const pct = Math.round(fill * 1000) / 10;
  return {
    box: { position: "relative", width: `min(${pct}cqw, ${Math.round(pct * ratio * 100) / 100}cqh)`, aspectRatio: String(Math.round(ratio * 1000) / 1000) },
    image: { position: "absolute", maxWidth: "none", width: `${(100 / w).toFixed(2)}%`, height: `${(100 / h).toFixed(2)}%`, left: `${((-x0 / w) * 100).toFixed(2)}%`, top: `${((-y0 / h) * 100).toFixed(2)}%` },
  };
}
