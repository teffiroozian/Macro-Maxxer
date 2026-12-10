// Regenerates every Macro Maxxer logo asset from the M mark.
//
//   node scripts/brand-assets.mjs            dark green legs, for light backgrounds (default)
//   node scripts/brand-assets.mjs --dark     white legs, for dark backgrounds
//
// logo.svg, the favicons and the og-image header logo are the bare mark: ribbon
// and legs on a transparent background, no tile. favicon.svg also turns its legs
// white in dark browser themes. Home-screen icons and the iOS launch screen are
// opaque white squares with the light mark, to match the iOS app icon
// (ios/App/App/AppIcon.icon).
//
// Writes: public/logo.svg, public/favicon.svg, public/favicon.ico,
// public/apple-touch-icon.png, public/icon-192.png, public/icon-512.png,
// public/og-image.png (only the small header logo is replaced) and the three
// iOS launch screen PNGs in ios/App/App/Assets.xcassets/Splash.imageset.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = (file) => path.join(root, file);
const theme = process.argv.includes("--dark") ? "dark" : "light";

// Mark geometry in the 1254 x 1254 artboard of the icon sources
// (ios/App/icon-source). The mark spans x 192-1063, y 289-965.
const MARK = { cx: 627.5, cy: 627, width: 871 };
const COLORS = {
  dark: { tile: "#031f18", legs: "#ffffff" },
  light: { tile: "#ffffff", legs: "#01432f" },
};

const PATHS = {
  ribbon: "M192 520 V437 C192 355 258 289 340 289 C369 288 396 298 418 312 L640 466 L825 317 C851 297 880 289 912 289 C995 289 1062 355 1062 439 V520 C1032 499 999 499 972 515 L681 728 C648 749 606 749 570 725 L293 522 C259 497 224 499 192 520 Z",
  fold: "M192 520 V437 C192 355 258 289 340 289 C369 288 396 298 418 312 L640 466 L548 542 C490 589 436 599 366 569 C341 556 314 538 293 522 C259 497 224 499 192 520 Z",
  legLeft: "M192 597 C192 568 215 547 242 547 C255 546 267 550 279 559 L457 687 C477 701 488 724 488 748 V899 C488 937 458 965 420 965 C405 965 391 960 378 952 L249 862 C212 836 192 795 192 749 Z",
  legRight: "M1063 597 C1063 568 1040 547 1013 547 C1000 546 988 550 976 559 L798 687 C778 701 766 724 766 748 V899 C766 937 796 965 834 965 C849 965 863 960 876 952 L1006 862 C1043 836 1063 795 1063 749 Z",
};

const DEFS = `<defs>
<linearGradient id="mm-fold" gradientUnits="userSpaceOnUse" x1="340" y1="290" x2="410" y2="585"><stop offset="0" stop-color="#02a96f"/><stop offset=".48" stop-color="#017e54"/><stop offset="1" stop-color="#01583b"/></linearGradient>
<linearGradient id="mm-ribbon" gradientUnits="userSpaceOnUse" x1="933" y1="328" x2="645" y2="740"><stop offset="0" stop-color="#02d99c"/><stop offset=".32" stop-color="#02cb90"/><stop offset=".72" stop-color="#02b27a"/><stop offset="1" stop-color="#02915f"/></linearGradient>
</defs>`;

// The mark, scaled so it is `width` units wide and centered on (cx, cy).
function mark(legs, cx, cy, width) {
  const s = width / MARK.width;
  const tx = cx - MARK.cx * s;
  const ty = cy - MARK.cy * s;
  return `<g transform="translate(${+tx.toFixed(3)} ${+ty.toFixed(3)}) scale(${+s.toFixed(6)})">
<path fill="url(#mm-ribbon)" d="${PATHS.ribbon}"/>
<path fill="url(#mm-fold)" d="${PATHS.fold}"/>
<path fill="${legs}" d="${PATHS.legLeft}"/>
<path fill="${legs}" d="${PATHS.legRight}"/>
</g>`;
}

// The bare mark on a transparent background, with a small even margin.
// adaptive: legs turn white when the viewer prefers a dark color scheme (favicon).
function bareSvg({ legs = COLORS[theme].legs, adaptive = false } = {}) {
  const pad = 12;
  const viewBox = [192 - pad, 289 - pad, 871 + 2 * pad, 676 + 2 * pad].join(" ");
  const style = adaptive ? `\n<style>@media (prefers-color-scheme: dark) { .mm-legs { fill: #ffffff; } }</style>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${871 + 2 * pad}" height="${676 + 2 * pad}">
<title>Macro Maxxer</title>
${DEFS}${style}
<path fill="url(#mm-ribbon)" d="${PATHS.ribbon}"/>
<path fill="url(#mm-fold)" d="${PATHS.fold}"/>
<path class="mm-legs" fill="${legs}" d="${PATHS.legLeft}"/>
<path class="mm-legs" fill="${legs}" d="${PATHS.legRight}"/>
</svg>
`;
}

// Full-bleed square, no transparency, like the iOS app icon.
function squareSvg(size, { markWidth = MARK.width / 1254 } = {}) {
  const c = COLORS.light;
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
${DEFS}
<rect width="100" height="100" fill="${c.tile}"/>
${mark(c.legs, 50, 50, markWidth * 100)}
</svg>
`;
}

// Rasterize to a size x size square, centering non-square art on transparency.
const png = (svg, size) =>
  sharp(Buffer.from(svg), { density: 144 })
    .resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png();

// ICO with embedded PNG images (supported by every current browser).
function ico(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  const entries = [];
  let offset = 6 + 16 * images.length;
  for (const { size, data } of images) {
    const e = Buffer.alloc(16);
    e.writeUInt8(size >= 256 ? 0 : size, 0);
    e.writeUInt8(size >= 256 ? 0 : size, 1);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += data.length;
    entries.push(e);
  }
  return Buffer.concat([header, ...entries, ...images.map((i) => i.data)]);
}

// og-image.png: the 32 x 32 logo tile sits at (475, 54) next to "Macro Maxxer".
// Clear the old tile by filling each row from the background on either side,
// then draw the new tile in the same spot.
async function patchOgImage() {
  const file = out("public/og-image.png");
  const TILE = { x: 475, y: 54, size: 32 };
  const pad = 2;
  const { data, info } = await sharp(readFileSync(file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const ch = info.channels;
  const x0 = TILE.x - pad - 1;
  const x1 = TILE.x + TILE.size + pad;
  for (let y = TILE.y - pad; y < TILE.y + TILE.size + pad; y++) {
    const a = (y * info.width + x0) * ch;
    const b = (y * info.width + x1) * ch;
    for (let x = x0 + 1; x < x1; x++) {
      const t = (x - x0) / (x1 - x0);
      const i = (y * info.width + x) * ch;
      for (let k = 0; k < ch; k++) data[i + k] = Math.round(data[a + k] * (1 - t) + data[b + k] * t);
    }
  }
  const tile = await png(bareSvg(), TILE.size * 4).resize(TILE.size, TILE.size).toBuffer();
  const result = await sharp(data, { raw: { width: info.width, height: info.height, channels: ch } })
    .composite([{ input: tile, left: TILE.x, top: TILE.y }])
    .png({ compressionLevel: 9 })
    .toBuffer();
  writeFileSync(file, result);
}

async function main() {
  writeFileSync(out("public/logo.svg"), bareSvg());
  writeFileSync(out("public/favicon.svg"), bareSvg({ adaptive: true }));
  const faviconSvg = bareSvg();
  const icoImages = [];
  for (const size of [16, 32, 48]) icoImages.push({ size, data: await png(faviconSvg, size).toBuffer() });
  writeFileSync(out("public/favicon.ico"), ico(icoImages));

  for (const [file, size] of [["apple-touch-icon.png", 180], ["icon-192.png", 192], ["icon-512.png", 512]]) {
    await png(squareSvg(size), size).flatten({ background: "#ffffff" }).toFile(out(`public/${file}`));
  }

  // iOS launch screen: light mark, 14% of the canvas wide (about 30% of the phone width after aspect-fill), on the app's white
  // native background (html.capacitor-native in app/globals.css).
  const splash = await png(squareSvg(2732, { markWidth: 0.14 }), 2732).flatten({ background: "#ffffff" }).toBuffer();
  for (const name of ["splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"]) {
    writeFileSync(out(`ios/App/App/Assets.xcassets/Splash.imageset/${name}`), splash);
  }

  await patchOgImage();
  console.log(`Brand assets written (${theme} theme, bare mark).`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
