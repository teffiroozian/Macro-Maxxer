// Brand marks for every restaurant import: the logo and the cover color.
//
// Each restaurant's import.config.json carries a "brand" section:
//   "brand": {
//     "logo": {
//       "sourceUrl":     page or asset the mark came from (official site only),
//       "assetUrl":      the image file to download, when the site serves one (svg or png);
//                        leave it out for an inline header SVG saved by hand as logo-source.svg,
//       "sourceLocator": where on that page the mark sits,
//       "retrievedAt":   date the mark was saved
//     },
//     "coverColor": { "hex": "#RRGGBB", "source": where the color was read (logo file fill, site CSS) }
//   }
//
//   node scripts/pipeline/trial/capture-brand.mjs <id>   downloads the mark and builds the tile
//
// stage() calls applyBrand(): the staged entry gets its logo path and cover color, and staging
// stops when either is missing. Files land where the iOS sync script picks them up:
// public/restaurants/<id>/brand/{logo-source.*, logo.svg} and data/restaurant-logos.json.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const LOGOS = "data/restaurant-logos.json";
const configPath = (id) => resolve(`data/restaurants/staging/${id}/import.config.json`);
const brandDir = (id) => `public/restaurants/${id}/brand`;
export const logoPath = (id) => `/restaurants/${id}/brand/logo.svg`;

export function brandConfig(id) {
  const path = configPath(id);
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")).brand ?? null : null;
}
const sourceFile = (id) => ["svg", "png"].map((ext) => `${brandDir(id)}/logo-source.${ext}`).find((f) => existsSync(resolve(f))) ?? null;
const readLogos = () => JSON.parse(readFileSync(resolve(LOGOS), "utf8"));

// What is missing for this restaurant's brand. Empty means the logo and cover color are ready.
export function brandErrors(id) {
  const brand = brandConfig(id), errors = [];
  if (!brand) return [`${id}: import.config.json has no "brand" section (logo + cover color)`];
  if (!brand.logo?.sourceUrl || !brand.logo?.sourceLocator) errors.push(`${id}: brand.logo needs sourceUrl and sourceLocator`);
  if (!/^#[0-9A-F]{6}$/i.test(brand.coverColor?.hex ?? "")) errors.push(`${id}: brand.coverColor.hex must be #RRGGBB`);
  if (!brand.coverColor?.source) errors.push(`${id}: brand.coverColor.source must say where the color came from`);
  if (!sourceFile(id)) errors.push(`${id}: no ${brandDir(id)}/logo-source.svg or .png`);
  if (!existsSync(resolve(`${brandDir(id)}/logo.svg`))) errors.push(`${id}: no ${brandDir(id)}/logo.svg tile`);
  if (!readLogos().logos[id]) errors.push(`${id}: no entry in ${LOGOS}`);
  return errors;
}

// The mark as retrieved, unchanged, centered on the standard 400 x 400 white tile.
export function tile(source, ext) {
  if (ext === "png") return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 400 400"><rect width="400" height="400" fill="#fff"/><image x="40" y="40" width="320" height="320" href="data:image/png;base64,${source.toString("base64")}"/></svg>\n`;
  const svg = source.toString("utf8");
  const open = svg.match(/<svg\b[^>]*>/)[0];
  const viewBox = open.match(/viewBox="([^"]+)"/)?.[1] ?? `0 0 ${open.match(/width="([\d.]+)/)[1]} ${open.match(/height="([\d.]+)/)[1]}`;
  const keep = [...open.matchAll(/\s(fill|xmlns:xlink)="[^"]*"/g)].map((m) => m[0]).join("");
  const inner = svg.slice(svg.indexOf(open) + open.length, svg.lastIndexOf("</svg>")).replace(/<title>[\s\S]*?<\/title>/g, "");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#fff"/><svg x="40" y="40" width="320" height="320" viewBox="${viewBox}"${keep}>${inner}</svg></svg>\n`;
}

// Downloads the mark (when assetUrl is set), writes the tile and records it in restaurant-logos.json.
export async function captureBrand(id) {
  const brand = brandConfig(id);
  if (!brand?.logo) throw new Error(`${id}: import.config.json has no brand.logo`);
  mkdirSync(resolve(brandDir(id)), { recursive: true });
  if (brand.logo.assetUrl) {
    const res = await fetch(brand.logo.assetUrl, { headers: { "user-agent": "Mozilla/5.0" } });
    if (!res.ok) throw new Error(`${id}: logo download failed (${res.status})`);
    const type = res.headers.get("content-type") ?? "";
    const ext = /svg/.test(type) ? "svg" : /png/.test(type) ? "png" : null;
    if (!ext) throw new Error(`${id}: logo is ${type}; use an svg or png`);
    writeFileSync(resolve(`${brandDir(id)}/logo-source.${ext}`), Buffer.from(await res.arrayBuffer()));
  }
  const source = sourceFile(id);
  if (!source) throw new Error(`${id}: no assetUrl and no saved ${brandDir(id)}/logo-source.svg or .png`);
  const ext = source.endsWith(".png") ? "png" : "svg";
  writeFileSync(resolve(`${brandDir(id)}/logo.svg`), tile(readFileSync(resolve(source)), ext));
  const logos = readLogos();
  logos.logos[id] = { path: logoPath(id), sourcePath: `/${source.replace(/^public\//, "")}`, sourceUrl: brand.logo.assetUrl ?? brand.logo.sourceUrl,
    sourceLocator: brand.logo.sourceLocator, retrievedAt: brand.logo.retrievedAt, usage: "restaurant-identification", legalReview: "pending" };
  writeFileSync(resolve(LOGOS), JSON.stringify(logos, null, 2) + "\n");
  return logos.logos[id];
}

// Built-in check run by stage(): puts the logo and cover color on the staged entry, or stops.
export function applyBrand(restaurant) {
  const id = restaurant.entry.id, errors = brandErrors(id);
  if (errors.length) throw new Error(`Brand check failed, not staged:\n  ${errors.join("\n  ")}\nAdd the brand section, then run node scripts/pipeline/trial/capture-brand.mjs ${id}`);
  return { ...restaurant, entry: { ...restaurant.entry, logo: logoPath(id), coverColor: brandConfig(id).coverColor.hex.toUpperCase() } };
}
