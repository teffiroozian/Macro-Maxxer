// Measures where the food sits inside each approved item photo (its non-transparent
// box), so menu cards can zoom each photo to fill its frame the same way instead of
// showing the padding the image files carry (Starbucks drinks used ~58% of the frame).
// Output: data/restaurant-images/content-bounds.json, { "<public path>": [x0, y0, x1, y1, width/height] }
// with x/y as fractions of the image. Run after adding images: node scripts/image-content-bounds.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import sharp from "sharp";

const manifest = JSON.parse(readFileSync("data/restaurant-images/ios-approved.json", "utf8"));
const paths = [...new Set(manifest.assets.filter((a) => a.role !== "logo").map((a) => a.path))].sort();
const out = {};
const round = (v) => Math.round(v * 1000) / 1000;
for (const path of paths) {
  const file = `public${path}`;
  if (!existsSync(file)) continue;
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * channels + 3] > 16) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
  }
  // Photos with no transparency (full-bleed) need no zoom.
  if (x1 < 0 || (x0 === 0 && y0 === 0 && x1 === width - 1 && y1 === height - 1)) continue;
  out[path] = [round(x0 / width), round(y0 / height), round((x1 + 1) / width), round((y1 + 1) / height), round(width / height)];
}
writeFileSync("data/restaurant-images/content-bounds.json", JSON.stringify(out) + "\n");
console.log(`${Object.keys(out).length} of ${paths.length} images measured`);
