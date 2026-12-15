// Trial: config-driven import. Usage: node scripts/pipeline/trial/config-import.mjs <restaurant-id>
// Reads staging/<id>/import.config.json + saved evidence. Writes staging/<id>/trial/. Publishes nothing.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";

const id = process.argv[2];
const dir = resolve("data/restaurants/staging", id);
const cfg = JSON.parse(readFileSync(resolve(dir, "import.config.json"), "utf8"));
const read = (p) => JSON.parse(readFileSync(resolve(dir, p), "utf8"));
const strip = (s) => s.replace(/<[^>]+>/g, " ").replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
  .replace(/[®™]/g, "").replace(/\(v\)/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
const tokens = (s) => norm(s).split(" ").filter(t => t && !["and", "the", "with"].includes(t))
  .map(t => t.replace(/s$/, "")).sort().join(" ");
const num = (s) => { const m = /^<?\s*([\d,.]+)/.exec(s); return m ? Number(m[1].replace(/,/g, "")) : null; };

// ---- 1. Catalog (what the store sells)
const catalog = new Map(), bestSellers = new Set();
for (const page of read(cfg.evidence.catalog)) {
  const isBest = /best-sellers/.test(page.url);
  for (const chunk of page.html.split("styles_product-card__").slice(1)) {
    const href = /href="([^"?]+)/.exec(chunk)?.[1];
    const name = /<h4[^>]*>(.*?)<\/h4>/s.exec(chunk)?.[1];
    const details = /<p id="product-details[^>]*>(.*?)<\/p>/s.exec(chunk)?.[1];
    if (href && isBest) bestSellers.add(href);
    if (!href || !name || catalog.has(href)) continue;
    const text = strip(details ?? "");
    const cal = /\|\s*([\d,]+)(?:-([\d,]+))?\s*Cal( Per Item)?/.exec(text);
    const section = href.split("/")[2];
    catalog.set(href, {
      name: strip(name), url: href, section, category: cfg.categoryOverrides?.[strip(name)] ?? cfg.categoryMap[section] ?? null,
      calories: cal ? num(cal[1]) : null, caloriesMax: cal?.[2] ? num(cal[2]) : null,
      customizable: /Customize/.test(chunk),
      // How the menu states calories: one item, a range across choices, or "per item" in a multi-piece product.
      serving: cal?.[3] ? "calories are per item" : cal?.[2] ? "calorie range across choices" : null,
    });
  }
}

// ---- 2. Nutrition panels (official numbers)
const nut = read(cfg.evidence.nutrition);
const panels = []; let section = "";
for (const { cells } of nut.rows) {
  if (cells.length === 1) { section = cells[0].split("\n")[0]; continue; }
  const raw = cells[0].split("\n")[0].trim();
  if (!raw) continue;
  const n = cells.slice(1).map(num);
  const clean = raw.replace(/\s*\(V\)/g, "").replace(/\s*-\s*Value Menu$/i, "");
  const size = /\(([^)]*(?:oz|pk|piece)[^)]*)\)\s*$/i.exec(clean)?.[1] ?? null;
  const noSize = size ? clean.replace(/\s*\([^)]*\)\s*$/, "") : clean;
  const split = noSize.split(/\s+-\s+/);
  panels.push({ raw, section, base: split[0], variant: split.slice(1).join(" - ") || null, size,
    nutrition: { calories: n[0], totalFat: n[1], carbs: n[6], protein: n[10], satFat: n[2], transFat: n[3], cholesterol: n[4], sodium: n[5], fiber: n[7], sugars: n[8] } });
}
const core = (p) => ["calories", "protein", "carbs", "totalFat"].every(k => p.nutrition[k] !== null);
// Every nutrient is tracked on its own. A missing number is null, never 0.
const NUTRIENTS = ["calories", "protein", "carbs", "totalFat", "satFat", "transFat", "cholesterol", "sodium", "fiber", "sugars"];
const CORE = ["calories", "protein", "carbs", "totalFat"];
const known = (v) => typeof v === "number" && Number.isFinite(v);
const completeness = (n) => !n || !known(n.calories) ? "none" : CORE.every(k => known(n[k])) ? "full"
  : CORE.slice(1).some(k => known(n[k])) ? "partial" : "calories-only";
const missingOf = (n) => NUTRIENTS.filter(k => !known(n?.[k]));
const same = (a, b) => ["calories", "protein", "carbs", "totalFat"].every(k => a.nutrition[k] === b.nutrition[k]);
// de-duplicate identical rows repeated across sections
const uniq = [];
for (const p of panels) if (!uniq.some(q => norm(q.raw) === norm(p.raw.replace(/\s*-\s*Value Menu$/i, "")) && same(p, q))) uniq.push(p);
const byFull = new Map(), byBase = new Map(), byTokens = new Map();
const push = (m, k, v) => m.set(k, [...(m.get(k) ?? []), v]);
for (const p of uniq) {
  push(byFull, norm([p.base, p.variant].filter(Boolean).join(" ")), p);
  push(byBase, norm(p.base), p);
  push(byTokens, tokens([p.base, p.variant].filter(Boolean).join(" ")), p);
}

// Cup sizes each item page lists: [name, code, calories, accurateCalorie, nutritionixLabel, drinkSize].
const sizesByUrl = new Map(Object.values(cfg.evidence.itemOptions ? read(cfg.evidence.itemOptions).products : {}).map(p => [p.url, p.g?.variantOptions ?? []]));
const isConflict = (a, b) => Math.abs(a - b) > 50 || Math.abs(a - b) > 0.1 * Math.max(Math.abs(a), Math.abs(b));

// ---- 3. Match + 4. sort into levels
const combo = new RegExp(cfg.comboPattern, "i");
const items = [];
for (const c of catalog.values()) {
  const item = { ...c, level1: null, level2: [], level3: null, held: [] };
  items.push(item);
  if (cfg.skipUrlSections[c.section]) { item.skipped = cfg.skipUrlSections[c.section]; continue; }
  // One product listed on two cards (the same item served with a different side): keep one card.
  if (cfg.skipUrls?.[c.url]) { item.skipped = cfg.skipUrls[c.url]; continue; }
  // A plain ingredient sold on its own (jalapeños) belongs to Level 3 ingredient edits, not the menu.
  if (cfg.ingredientItems?.includes(c.name)) { item.level3 = "ingredient"; item.held = ["plain ingredient: Level 3"]; item.ingredient = true; continue; }
  if (!c.category) item.held.push("unmapped_category:" + c.section);
  if (c.caloriesMax || combo.test(c.name)) {
    item.kind = "combo"; item.held.push("L2 combo: side and drink choices not captured yet"); continue;
  }
  const alias = cfg.aliases[c.name];
  const key = norm(alias ?? c.name);
  let candidates = byFull.get(key) ?? byBase.get(key) ?? byTokens.get(tokens(alias ?? c.name)) ?? [];
  let how = byFull.has(key) ? "exact name" : byBase.has(key) ? "base name" : candidates.length ? "same words" : null;
  if (!candidates.length) { item.held.push("no_nutrition_panel_matched"); continue; }
  const agree = candidates.filter(p => core(p) && p.nutrition.calories === c.calories);
  let distinct = agree.filter((p, i) => !agree.slice(0, i).some(q => same(p, q)));
  // A drink card can show a cup size's live calories (Large 410) while the table rounds that size differently
  // (30 fl oz, 420). When the item page lists a size with exactly the card's calories, take the table row for
  // that cup size if the two agree within the conflict rule. The live page's calories win later (4c3).
  if (!distinct.length) {
    const size = (sizesByUrl.get(c.url) ?? []).find(v => v[5] && Number(v[2]) === c.calories);
    const oz = size && cfg.bundles?.drinkSizes?.[size[5]];
    const rows = oz ? candidates.filter(p => core(p) && new RegExp(`^${oz}\\s*(fl\\s*)?oz`, "i").test(p.size ?? "") && !isConflict(p.nutrition.calories, c.calories)) : [];
    const one = rows.filter((p, i) => !rows.slice(0, i).some(q => same(p, q)));
    if (one.length === 1) { distinct = one; how += `; cup size from the item page (${size[5]} ${size[2]} cal)`; }
  }
  // Tie-break: several sizes match, and every one is zero calories. Any of them is right.
  const zeroTie = distinct.length > 1 && distinct.every(p => p.nutrition.calories === 0);
  if (zeroTie) item.note = "zero-calorie tie across sizes";
  if (distinct.length !== 1 && !zeroTie) {
    item.held.push(distinct.length ? "ambiguous: several panels share the listed calories"
      : `calorie_mismatch: menu says ${c.calories}, panel says ${[...new Set(candidates.map(p => p.nutrition.calories))].join("/")}`);
    item.candidates = candidates.map(p => p.raw); continue;
  }
  let chosen = distinct[0];
  // Drinks: the card shows whichever cup is on offer at that hour (Happier Hour cards show another size), so the
  // default cup is the one the item page marks as its default, when the table has that size at that page's calories.
  const pageDefault = (sizesByUrl.get(c.url) ?? []).find(v => v[5] && v[6]);
  if (pageDefault && Number(pageDefault[2]) !== chosen.nutrition.calories) {
    const alt = candidates.filter(p => core(p) && p.base === chosen.base && p.variant === chosen.variant && p.nutrition.calories === Number(pageDefault[2]));
    if (alt.length && alt.every(p => same(p, alt[0]))) { chosen = alt[0]; how += `; default cup from the item page (${pageDefault[5]})`; }
  }
  // Two cups with the same calories (Dirty Soda Zero: 20 oz and 30 oz are both 60): the page's default size decides.
  const defaultOz = pageDefault && Number(pageDefault[2]) > 0 && cfg.bundles?.drinkSizes?.[pageDefault[5]];
  const isOz = (p) => new RegExp(`^${defaultOz}\\s*(fl\\s*)?oz`, "i").test(p.size ?? "");
  if (defaultOz && !isOz(chosen)) {
    const cup = candidates.filter(p => core(p) && p.base === chosen.base && p.variant === chosen.variant && p.nutrition.calories === Number(pageDefault[2]) && isOz(p));
    if (cup.length === 1) { chosen = cup[0]; how += `; default cup from the item page (${pageDefault[5]})`; }
  }
  item.level1 = { panel: chosen.raw, matchedBy: how, label: [chosen.variant, chosen.size].filter(Boolean).join(", ") || null, nutrition: chosen.nutrition };
  // L2 = the other published variants and sizes of the same product
  const family = byBase.get(norm(chosen.base)) ?? [];
  item.family = family.filter(p => p !== chosen && core(p) && (p.variant || p.size)
    // Cups that share a calorie count are still separate cups, unless it's a zero-calorie drink (kept as one).
    && (!same(p, chosen) || (p.nutrition.calories > 0 && p.variant === chosen.variant && p.size && chosen.size && p.size !== chosen.size && (sizesByUrl.get(c.url) ?? []).some(v => v[5]))));
  item.chosen = chosen;
  if (c.customizable) item.level3 = "held: no ingredient-level nutrition in the evidence";
}

// ---- 4a. Carried over: an item still on the menu whose live card, page and table all lost its nutrition (Taco Bell
// shows "0 Cal" and dropped its table row and label). The last official panel stays, listed in config with the
// date and why; it needs Tef's OK and drops out by itself once Taco Bell publishes numbers again.
for (const item of items) {
  const keep = cfg.carriedOver?.[item.name];
  if (!keep || item.level1 || item.skipped || (known(item.calories) && item.calories > 0)) continue;
  item.level1 = { panel: `${keep.panel} (carried over from ${keep.capturedAt})`, matchedBy: "carried over: live data shows 0 Cal", nutrition: { ...Object.fromEntries(NUTRIENTS.map(k => [k, null])), ...keep.nutrition } };
  item.held = [];
}

// ---- 4b. Backup source: the item's own page. Only used for items that failed above.
// The live item page outranks the static table when the two disagree.
const bundlePagesUrls = new Set(cfg.evidence.bundlePages ? read(cfg.evidence.bundlePages).items.map(p => p.url) : []);
const pagesFile = cfg.evidence.itemPages;
const pages = pagesFile ? new Map(read(pagesFile).items.map(p => [p.url, p])) : new Map();
// "Build your own" boxes name their default picks after the slot ("Choose Your Main"); the code is the real product's.
for (const page of pages.values()) {
  const groups = cfg.evidence.comboGroups && page.parts?.some(p => /^choose /i.test(p.name ?? "")) ? read(cfg.evidence.comboGroups).pages[page.url]?.groups ?? [] : [];
  for (const part of page.parts ?? []) {
    const pick = !part.choice && /^choose /i.test(part.name ?? "") && groups.flatMap(g => g.swaps).find(w => w[0] === part.code);
    if (pick) { [, part.name, part.calories, part.accurateCalories] = pick; page.defaultPicks = true; }
  }
}
// Round the way a printed US label does, so label numbers line up with the table's.
const fda = {
  calories: v => v < 5 ? 0 : v <= 50 ? Math.round(v / 5) * 5 : Math.round(v / 10) * 10,
  fat: v => v < 0.5 ? 0 : v < 5 ? Math.round(v * 2) / 2 : Math.round(v),
  gram: v => v < 0.5 ? 0 : Math.round(v),
  sodium: v => v < 5 ? 0 : v <= 140 ? Math.round(v / 5) * 5 : Math.round(v / 10) * 10,
  cholesterol: v => v < 2 ? 0 : Math.round(v / 5) * 5,
};
const fromLabel = (u) => ({ calories: fda.calories(u.calories), totalFat: fda.fat(u.totalFat), carbs: fda.gram(u.carbs),
  protein: fda.gram(u.protein), satFat: fda.fat(u.satFat), transFat: fda.fat(u.transFat ?? 0), cholesterol: fda.cholesterol(u.cholesterol ?? 0), sodium: fda.sodium(u.sodium), fiber: fda.gram(u.fiber), sugars: fda.gram(u.sugars) });
const labelByName = new Map([...pages.values()].filter(p => p.nutritionLabel).map(p => [tokens(p.name), p]));
const resolvedByName = () => new Map(items.filter(i => i.level1).map(i => [tokens(i.name), i]));
// A sum is only as complete as its weakest part: an unknown in any part leaves that nutrient unknown.
const add = (a, b, q) => Object.fromEntries(Object.keys(a).map(k => [k, known(a[k]) && known(b?.[k]) ? Math.round((a[k] + b[k] * q) * 10) / 10 : null]));
const blank = Object.fromEntries(NUTRIENTS.map(k => [k, null]));
const zero = { calories: 0, totalFat: 0, carbs: 0, protein: 0, satFat: 0, transFat: 0, cholesterol: 0, sodium: 0, fiber: 0, sugars: 0 };

// Find the nutrition for one named part: an item we already resolved, then the table, then a page label.
function resolvePart(part, known) {
  const want = Number(part.calories);
  const name = cfg.aliases[part.name] ?? part.name;
  const hit = known.get(tokens(part.name));
  if (hit && hit.level1.nutrition.calories === want) return { nutrition: hit.level1.nutrition, from: "menu item: " + hit.name };
  const key = norm(name);
  const rows = (byFull.get(key) ?? byBase.get(key) ?? byTokens.get(tokens(name)) ?? []).filter(p => core(p) && p.nutrition.calories === want);
  const distinct = rows.filter((p, i) => !rows.slice(0, i).some(q => same(p, q)));
  if (distinct.length === 1) return { nutrition: distinct[0].nutrition, from: "table: " + distinct[0].raw };
  const page = labelByName.get(tokens(part.name));
  if (page && fda.calories(page.nutritionLabel.unrounded.calories) === want) return { nutrition: fromLabel(page.nutritionLabel.unrounded), from: "item-page label: " + page.name };
  // A part Taco Bell only publishes together with its side (the table's Birria Dipping Quesadilla row includes its
  // Red Sauce): the pair's table row minus the side's own label, calories from the part's page. Reviewed in config.
  const d = cfg.derivedParts?.[part.name];
  if (d && d.calories === want) {
    const pair = (byFull.get(norm(d.panel)) ?? []).find(core);
    const side = labelByName.get(tokens(d.minus))?.nutritionLabel?.unrounded;
    if (pair && side) {
      const k = { calories: "calories", totalFat: "fat", satFat: "fat", transFat: "fat", carbs: "gram", protein: "gram", fiber: "gram", sugars: "gram", sodium: "sodium", cholesterol: "cholesterol" };
      const n = Object.fromEntries(Object.entries(k).map(([f, r]) => [f, Number.isFinite(pair.nutrition[f]) ? fda[r](Math.max(0, pair.nutrition[f] - (side[f] ?? 0))) : null]));
      return { nutrition: { ...n, calories: want }, from: `derived: table ${pair.raw} minus ${d.minus} label` };
    }
  }
  // Exactly 0 calories, unrounded (Savory Beef Broth 0.0000): nothing in it carries energy, so every macro is 0.
  if (want === 0 && Number(part.accurateCalories) === 0) return { nutrition: { ...zero }, from: "item page: exactly 0 calories" };
  return null;
}

// Items that are "served with" sides: the page lists the item itself plus the sides that come along.
const selfPart = (page) => !page.parts.some(p => p.choice) && page.parts.find(p => tokens(p.name) === tokens(page.name) && p.quantity === 1);
const servedWith = new Map([...pages.values()].filter(p => p.parts?.length > 1 && selfPart(p))
  .map(p => [tokens(p.name), new Set(p.parts.filter(q => q !== selfPart(p)).map(q => tokens(q.name)))]));

for (const item of items) {
  if (item.level1 || item.skipped || item.ingredient) continue;
  const page = pages.get(item.url);
  if (!page) continue;
  item.itemPage = { retrievedAt: page.retrievedAt, calories: page.calories, productType: page.productType };

  // Rule 0: a drink whose cup sizes each carry a Nutritionix label on the page (new drinks the table doesn't list yet).
  // The size with the card's calories is the item; the other sizes are its Level 2 sizes.
  const sized = (page.sizeLabels ?? []).map(s => ({ s, oz: /\((\d+)\s*(?:fl\s*)?oz\)/i.exec(s.label.labelName ?? "")?.[1] ?? cfg.bundles?.drinkSizes?.[s.size], n: fromLabel(s.label.unrounded) }))
    .filter(x => x.oz && String(x.n.calories) === String(x.s.calories));
  if (sized.length) {
    const main = sized.find(x => x.s.isDefault) ?? sized.find(x => x.n.calories === item.calories) ?? sized[0];
    const entry = (x) => ({ label: `${x.oz} oz`, panel: x.s.label.url, nutrition: x.n });
    item.level1 = { panel: main.s.label.url, matchedBy: "item-page size labels", label: `${main.oz} oz`, nutrition: main.n };
    item.family = []; item.sizeLevel2 = sized.filter(x => x !== main).map(entry);
    item.held = []; continue;
  }

  // Rule 1: the page carries its own nutrition label. Use it.
  if (page.nutritionLabel) {
    const n = fromLabel(page.nutritionLabel.unrounded);
    if (String(n.calories) !== page.calories) { item.held = [`label says ${n.calories} cal, its page says ${page.calories}`]; continue; }
    item.level1 = { panel: page.nutritionLabel.url, matchedBy: "item-page label", nutrition: n };
    item.held = []; continue;
  }

  // Rule 2: the page lists parts. The item is the sum of its fixed parts; a drink slot is a Level 2 choice.
  if (page.parts.length) {
    const allFixed = page.parts.filter(p => !p.choice), choices = page.parts.filter(p => p.choice);
    if (!allFixed.length) continue; // every part is a choice: handled as a bundle below
    const known = resolvedByName();
    // Inside a combo, a side that only comes along with another part (its salsa packet) is an
    // optional add-on too, the same as when that part is ordered on its own.
    const isSide = (p) => allFixed.some(q => q !== p && servedWith.get(tokens(q.name))?.has(tokens(p.name)));
    const sides = choices.length ? allFixed.filter(isSide) : [];
    const fixed = allFixed.filter(p => !sides.includes(p));
    // "Served with" items: one part is the item itself and the rest are sides that come along (a sauce
    // packet, a dip). Level 1 is the item alone. The sides become add-ons the user can switch on.
    const self = selfPart(page);
    if (self) {
      const main = resolvePart(self, known);
      if (!main) { item.held = [`no nutrition for ${self.name} (${self.calories} cal)`]; continue; }
      item.level1 = { panel: main.from, matchedBy: "item-page parts, item alone", nutrition: main.nutrition, pageCalories: page.calories };
      item.kind = "served-with";
      item.addOns = fixed.filter(p => p !== self).map(p => {
        const r = resolvePart(p, known);
        return { name: p.name, quantity: p.quantity, includedByDefault: false, nutrition: r?.nutrition ?? null, from: r?.from ?? "held: no nutrition found" };
      });
      item.held = []; continue;
    }
    let total = zero; const used = [], missing = [];
    for (const part of fixed) {
      const r = resolvePart(part, known);
      if (!r) { missing.push(`${part.name} (${part.calories} cal)`); continue; }
      total = add(total, r.nutrition, part.quantity);
      used.push({ quantity: part.quantity, name: part.name, calories: r.nutrition.calories, from: r.from });
    }
    const addOns = sides.map(p => {
      const r = resolvePart(p, known);
      if (!r) missing.push(`${p.name} (${p.calories} cal)`);
      return { name: p.name, quantity: p.quantity, includedByDefault: false, nutrition: r?.nutrition ?? null, from: r?.from ?? "held: no nutrition found" };
    });
    if (missing.length) { item.held = ["parts without nutrition: " + missing.join(", ")]; continue; }
    const sideCalories = addOns.reduce((n, a) => n + a.nutrition.calories * a.quantity, 0);
    // Self-check against the page's own unrounded total. Each part is rounded, so allow 5 per part.
    // A build-your-own box prints the range over every pick (670-2050), so its card is the default picks' own total.
    const picked = page.defaultPicks ? allFixed.reduce((n, p) => n + Number(p.accurateCalories) * p.quantity, 0) : null;
    const pageLow = picked ?? Number(String(page.accurateCalories).split("-")[0]);
    const count = allFixed.reduce((n, p) => n + p.quantity, 0);
    if (Math.abs(total.calories + sideCalories - pageLow) > 5 * count) { item.held = [`parts add up to ${total.calories} cal, the page says ${Math.round(pageLow)}`]; continue; }
    // Macros come from the parts. For calories the live page wins over our sum of rounded parts.
    const shown = picked !== null ? fda.calories(picked) : Number(String(page.calories).split("-")[0]);
    item.level1 = { panel: "sum of parts", matchedBy: "item-page parts", nutrition: { ...total, calories: shown - sideCalories }, parts: used, partsCalories: total.calories, pageCalories: page.calories };
    if (addOns.length) item.addOns = addOns;
    item.kind = choices.length ? "combo" : "served-with";
    if (choices.length) item.choices = choices.map(p => ({ slot: p.name, size: p.size, calories: p.calories, options: p.swapOptions }));
    item.held = []; continue;
  }

  // Rule 3: a zero-calorie drink. Zero calories means the macros are zero too.
  // A parent drink page with cup sizes shows 0 for itself; only trust 0 when the menu card says 0 too.
  if (page.calories === "0" && known(item.calories) && item.calories > 0) continue;
  if (page.calories === "0" && item.category === "Drinks") {
    item.level1 = { panel: "item page: 0 calories", matchedBy: "zero-calorie drink", nutrition: { ...zero } };
    item.held = []; continue;
  }
  // Rule 4: calories only, no label and no parts. Publish the calories, leave the rest blank.
  if (/^\d+$/.test(String(page.calories))) {
    item.level1 = { panel: "item page", matchedBy: "item-page calories only", nutrition: { ...blank, calories: Number(page.calories) } };
    item.held = []; continue;
  }
  item.held = [`item page shows "${page.calories}" cal, no single number`];
}

// Last resort: the menu listing's own calorie number. Strict about accuracy, flexible about completeness.
for (const item of items) {
  if (item.level1 || item.skipped || item.ingredient || item.kind === "combo" || item.caloriesMax || !known(item.calories)) continue;
  if (bundlePagesUrls.has(item.url)) continue;
  item.level1 = { panel: "menu listing", matchedBy: "menu calories only", nutrition: { ...blank, calories: item.calories }, heldBefore: item.held };
  item.held = [];
}

// ---- 4c. Bundles: party packs, kits and anything else that is "pick these items".
// A bundle has no nutrition of its own. It is a set of slots, each pointing at items we already have.
const bundlePages = cfg.evidence.bundlePages ? read(cfg.evidence.bundlePages).items : [];

const sizeWord = /^(small|medium|large)\s+/i;
function resolveOption(name, kind, sizeKey) {
  const clean = name.replace(sizeWord, "");
  const hit = resolvedByName().get(tokens(clean));
  const want = cfg.bundles?.drinkSizes?.[sizeKey];
  if (kind === "drink" && want) {
    // A drink slot has a fixed cup size, so take the table row for that size when there is one.
    const alias = cfg.aliases[clean] ?? clean, key = norm(alias);
    const rows = (byFull.get(key) ?? byBase.get(key) ?? byTokens.get(tokens(alias)) ?? [])
      .filter(p => core(p) && p.size && new RegExp(`^${want}\\b`).test(p.size));
    const distinct = rows.filter((p, i) => !rows.slice(0, i).some(q => same(p, q)));
    if (distinct.length === 1) return { name: clean, nutrition: distinct[0].nutrition, from: "table: " + distinct[0].raw };
  }
  if (hit) return { name: clean, nutrition: hit.level1.nutrition, from: "menu item: " + hit.name };
  return { name: clean, nutrition: null, from: "held: not on the resolved menu" };
}
const bundles = [];
for (const page of bundlePages) {
  const item = items.find(i => i.url === page.url);
  if (!item || (item.level1 && item.kind !== "bundle")) continue;
  const slots = page.slots.map(slot => {
    const sizeKey = (sizeWord.exec(slot.default.name)?.[1] ?? "").toUpperCase();
    const options = slot.options.map(o => resolveOption(o.name, slot.kind, sizeKey));
    const defName = slot.default.name.replace(sizeWord, "");
    const def = options.find(o => tokens(o.name) === tokens(defName)) ?? null;
    return { count: slot.count, kind: slot.kind, size: sizeKey || null, fixed: options.length === 1,
      default: def ? def.name : null, options };
  });
  const allOptions = slots.flatMap(s => s.options);
  const ready = allOptions.every(o => o.nutrition);
  const defaults = slots.every(s => s.default && s.options.find(o => o.name === s.default).nutrition);
  const defaultTotal = defaults ? slots.reduce((sum, s) => add(sum, s.options.find(o => o.name === s.default).nutrition, s.count), zero) : null;
  Object.assign(item, { kind: "bundle", category: cfg.bundles.category, skipped: undefined, held: [],
    bundle: { ready, slots, defaultTotal, fixedContents: slots.every(s => s.fixed),
      unresolved: [...new Set(allOptions.filter(o => !o.nutrition).map(o => o.name))] } });
  delete item.skipped;
  bundles.push(item);
}

// ---- 4c2. Customize options: every ingredient edit the item page offers, with its calories.
// Taco Bell publishes calories for each edit (add, remove, easy, extra) and no macros, so these are
// calories-only facts. They are kept per item because the same ingredient has different amounts per item.
const MODS = { ADD: "add", MINUS: "remove", EASY: "easy", EXTRA: "extra" };
const optionsEvidence = cfg.evidence.itemOptions ? read(cfg.evidence.itemOptions) : null;
const optionsByUrl = new Map(Object.values(optionsEvidence?.products ?? {}).map(p => [p.url, p]));
// A "served with" page (Cantina Chicken Bowl + its salsa packet) carries no customize options of its own; the
// product inside it does, on its own item page. Those inner pages are kept apart (componentOptions) and stand in
// for the wrapper's empty options, so the card gets the same edits Taco Bell offers when you open the product.
const hasOptionGroups = (g) => Object.entries(g ?? {}).some(([k, v]) => k !== "variantOptions" && Array.isArray(v) && v.some(o => o?.[0]));
const componentEvidence = cfg.evidence.componentOptions ? read(cfg.evidence.componentOptions) : null;
for (const c of Object.values(componentEvidence?.products ?? {})) {
  const own = optionsByUrl.get(c.parent);
  if (!hasOptionGroups(c.g) || (own && hasOptionGroups(own.g))) continue;
  optionsByUrl.set(c.parent, { ...(own ?? {}), n: own?.n ?? c.n, url: c.parent, g: { ...c.g, ...(own?.g?.variantOptions ? { variantOptions: own.g.variantOptions } : {}) },
    component: { name: c.n, url: c.url, capturedAt: c.at } });
}
const customize = { items: 0, options: 0, edits: 0, ingredients: new Set(), withMacros: 0, unmatched: new Set(), checks: { agree: 0, total: 0, differ: [] } };
// Taco Bell's own Nutrition Calculator (tacobell.com/nutrition/calculator, a Nutritionix embed) has full
// nutrition for every ingredient per 100 g and each item's default recipe in grams. An edit's macros are the
// ingredient's profile scaled to Taco Bell's own unrounded calories for that edit, so calories never move.
const calc = cfg.evidence.calculator ? read(cfg.evidence.calculator) : null;
// An ingredient Taco Bell still sells as an add-in but dropped from the calculator (with its item's table row):
// its last calculator profile, listed in config with the date and why. Ignored once the calculator lists it again.
for (const [id, m] of Object.entries(cfg.carriedOverIngredients ?? {}))
  if (calc && !calc.mods[id] && !Object.values(calc.mods).some(x => x.n === m.n)) calc.mods[id] = { n: m.n, v: m.v, q: m.q, u: m.u, w: m.w };
const calcNorm = (s) => norm(String(s ?? "").replace(/&reg;|&trade;|&amp;/g, ""));
const calcIngredient = new Map(Object.entries(calc?.mods ?? {}).map(([id, m]) => [calcNorm(m.n), id]));
const calcItem = new Map(Object.entries(calc?.items ?? {}).map(([id, i]) => [calcNorm(i.n), id]));
const QUARTER_OZ = 7.0874;
function matchIngredient(optionName, itemName, acc) {
  const names = [optionName, ...(cfg.ingredientAliases?.[optionName] ?? [])];
  const cands = [...new Set(names.map(n => calcIngredient.get(calcNorm(n))).filter(Boolean))];
  if (!cands.length) return null;
  const perGram = (id) => calc.mods[id].v[0] / 100;
  const recipe = calc.itemDefaultModifiers[calcItem.get(calcNorm(itemName))] ?? {};
  // Best: the item's own recipe has it, and the recipe's calories agree with Taco Bell's within 5.
  const fromRecipe = cands.find(id => recipe[id] && Math.abs(recipe[id][2] * perGram(id) - acc) <= 5);
  if (fromRecipe) return { id: fromRecipe, how: "item recipe, calories agree" };
  if (cands.length === 1) return { id: cands[0], how: "only ingredient with this name" };
  // Next: the same option name verified against a recipe on another item.
  const seen = verifiedElsewhere.get(optionName);
  if (seen && cands.includes(seen)) return { id: seen, how: "verified against another item's recipe" };
  // Several candidates ("Cheese"): Taco Bell portions in quarter ounces, so take the one whose implied weight is one.
  const fit = (id) => { const q = acc / perGram(id) / QUARTER_OZ; return Math.abs(q - Math.round(q)) + (Math.round(q) ? 0 : 9); };
  const best = [...cands].sort((a, b) => fit(a) - fit(b))[0];
  return acc > 0 && fit(best) < 0.05 ? { id: best, how: "implied weight is a whole quarter ounce" } : null;
}
// First pass: option names whose ingredient a recipe confirms somewhere (calories agree within 5).
const verifiedElsewhere = new Map();
for (const p of Object.values(optionsEvidence?.products ?? {})) {
  const recipe = calc?.itemDefaultModifiers[calcItem.get(calcNorm(p.n))] ?? {};
  for (const [k, list] of Object.entries(p.g)) if (Array.isArray(list) && k !== "variantOptions") for (const o of list) {
    if (!o?.[0] || verifiedElsewhere.has(o[0])) continue;
    const acc = Number((o[5] ?? []).find(m => m[0] === "ADD")?.[3] ?? o[3]);
    for (const n of [o[0], ...(cfg.ingredientAliases?.[o[0]] ?? [])]) {
      const id = calcIngredient.get(calcNorm(n));
      if (id && recipe[id] && Math.abs(recipe[id][2] * calc.mods[id].v[0] / 100 - acc) <= 5) { verifiedElsewhere.set(o[0], id); break; }
    }
  }
}
const MACRO_AT = { protein: 10, carbs: 6, totalFat: 1, satFat: 2, transFat: 3, cholesterol: 4, sodium: 5, fiber: 7, sugars: 8 };
const scaleTo = (id, cal) => { const v = calc.mods[id].v; const k = v[0] ? cal / v[0] : 0;
  return Object.fromEntries(Object.entries(MACRO_AT).map(([n, i]) => [n, Math.round(v[i] * k * 10) / 10])); };
for (const item of items) {
  const page = optionsByUrl.get(item.url);
  if (!page || item.skipped) continue;
  const groups = Object.entries(page.g).filter(([k, v]) => Array.isArray(v) && k !== "variantOptions" && v.some(o => o?.[0]))
    .map(([group, list]) => ({ group: group.replace(/Options$/, ""), options: list.filter(o => o?.[0]).map(o => ({
      name: o[0], code: o[1], calories: Number(o[2]), accurateCalories: Number(o[3]), defaultProtein: Boolean(o[7]),
      included: (o[5] ?? []).some(m => m[0] === "MINUS"),
      edits: Object.fromEntries((o[5] ?? []).map(m => [MODS[m[0]] ?? m[0].toLowerCase(), { calories: Number(m[2]), accurateCalories: Number(m[3]) }])) })) }));
  if (!groups.length) continue;
  // An included filling listed at 0 calories while its Easy and Extra are not (Butter Chicken: 0 / 35.4 / 141.8): Taco
  // Bell's Easy is half and Extra is double the normal amount, so the normal amount is twice Easy when both agree.
  for (const g of groups) for (const o of g.options) {
    const { add: normal, easy, extra } = o.edits;
    if (o.defaultProtein && normal?.accurateCalories === 0 && easy?.accurateCalories > 0 && Math.abs(extra?.accurateCalories - 4 * easy.accurateCalories) < 0.1)
      Object.assign(normal, { accurateCalories: 2 * easy.accurateCalories, calories: fda.calories(2 * easy.accurateCalories), derived: "twice Easy, half Extra" });
  }
  for (const g of groups) for (const o of g.options) {
    // A composite option (Supreme = sour cream + tomatoes): equal weights of its parts, scaled to Taco Bell's calories.
    const composite = calc && cfg.compositeOptions?.[o.name];
    if (composite) {
      const ids = composite.parts.map(n => calcIngredient.get(calcNorm(n)));
      const acc = o.accurateCalories || Number(o.calories);
      if (ids.every(Boolean) && acc > 0) {
        const per = ids.map(id => calc.mods[id].v), cal = per.reduce((a, v) => a + v[0], 0);
        const macros = Object.fromEntries(Object.entries(MACRO_AT).map(([n, i]) => [n, Math.round(per.reduce((a, v) => a + v[i], 0) * acc / cal * 10) / 10]));
        o.ingredient = { name: composite.parts.join(" + "), calculatorId: ids.join("+"), matchedBy: "composite: " + composite.from, level: "L2", source: "calculator" };
        o.edits = { add: { calories: Number(o.calories), accurateCalories: acc, ...macros } };
        continue;
      }
    }
    const ref = calc && matchIngredient(o.name, item.name, o.edits.add?.accurateCalories ?? o.accurateCalories);
    if (!ref) { customize.unmatched.add(o.name); continue; }
    o.ingredient = { name: calc.mods[ref.id].n.replace(/&reg;/g, "®"), calculatorId: ref.id, matchedBy: ref.how, level: "L2", source: "calculator" };
    for (const e of Object.values(o.edits)) Object.assign(e, scaleTo(ref.id, e.accurateCalories));
    // Self-check: the calculator's recipe weight for this item gives the same calories as Taco Bell's own number.
    // Where the calculator's recipe for this item lists a candidate, does its weight give Taco Bell's calories?
    const recipe = calc.itemDefaultModifiers[calcItem.get(calcNorm(item.name))] ?? {};
    const inRecipe = [o.name, ...(cfg.ingredientAliases?.[o.name] ?? [])].map(n => calcIngredient.get(calcNorm(n))).filter(id => id && recipe[id]);
    const acc = o.edits.add?.accurateCalories ?? o.accurateCalories;
    if (inRecipe.length) { customize.checks.total++;
      if (inRecipe.some(id => Math.abs(recipe[id][2] * calc.mods[id].v[0] / 100 - acc) <= 5)) customize.checks.agree++;
      else customize.checks.differ.push(`${item.name}: ${o.name}`); }
  }
  const all = groups.flatMap(g => g.options);
  item.customize = { source: page.component ? `item page of ${page.component.name} inside this card (${page.component.url}; calories) + Nutrition Calculator (macros)` : "item page (calories) + Nutrition Calculator (macros)",
    retrievedAt: page.component?.capturedAt ?? optionsEvidence.capturedAt,
    nutrition: all.every(o => o.ingredient) ? "full" : all.some(o => o.ingredient) ? "partial" : "calories only", groups };
  customize.items++;
  for (const o of all) { customize.options++; customize.edits += Object.keys(o.edits).length; customize.ingredients.add(o.name); if (o.ingredient) customize.withMacros++; }
  item.level3 = all.every(o => o.ingredient) ? null : "ingredient macros missing for: " + [...new Set(all.filter(o => !o.ingredient).map(o => o.name))].join(", ");
}
// Versions with another filling (Chalupa Supreme - Chicken) have their own item pages, where that filling is the
// included protein with Remove, Easy and Extra. Taco Bell uses one modifier per filling (Chicken 2270, Steak 2280)
// with the same values on every version page, so one captured page per filling covers every item.
const versionProtein = new Map();
for (const p of Object.values(cfg.evidence.proteinVersions ? read(cfg.evidence.proteinVersions).products : {})) for (const o of p.protein) {
  if (versionProtein.has(norm(o[0]))) continue;
  const edits = Object.fromEntries(o[4].map(m => [MODS[m[0]] ?? m[0].toLowerCase(), { calories: Number(m[2]), accurateCalories: Number(m[3]) }]));
  const ref = calc && edits.add && matchIngredient(o[0], p.n, edits.add.accurateCalories);
  if (!ref) { customize.unmatched.add(o[0]); continue; }
  for (const e of Object.values(edits)) Object.assign(e, scaleTo(ref.id, e.accurateCalories));
  versionProtein.set(norm(o[0]), { name: o[0], code: o[1], included: true, defaultProtein: true, edits, from: p.n,
    ingredient: { name: calc.mods[ref.id].n.replace(/&reg;/g, "®"), calculatorId: ref.id, matchedBy: ref.how, level: "L2", source: "calculator" } });
}

// A variant sold as its own menu product is that product's Level 1, not another product's choice.
const claimed = new Set(items.filter(i => i.chosen).map(i => i.chosen));
for (const item of items) {
  item.level2 = (item.family ?? []).filter(p => ![...claimed].some(q => q === p || (same(p, q) && !(p.size && q.size && p.size !== q.size && p.nutrition.calories > 0) && tokens([p.base, p.variant].filter(Boolean).join(" ")) === tokens([q.base, q.variant].filter(Boolean).join(" ")))))
    .map(p => ({ label: [p.variant, p.size].filter(Boolean).join(", "), panel: p.raw, nutrition: p.nutrition }));
  if (item.sizeLevel2) item.level2 = item.sizeLevel2;
  delete item.family; delete item.chosen; delete item.sizeLevel2;
}

// ---- 4c3. Drink sizes: the item page lists each size's calories. Live item data beats the table, so when
// the two differ by no more than 10% and 50 cal, the page's calories win and the table keeps the macros.
const pageOverrides = [];
for (const item of items) {
  const sizes = (optionsByUrl.get(item.url)?.g.variantOptions ?? []).filter(v => v[5]);
  if (!item.level1 || !sizes.length) continue;
  for (const [vname, , vcal, vacc, label, size] of sizes) {
    const oz = cfg.bundles?.drinkSizes?.[size];
    const entry = oz && [item.level1, ...item.level2].find(e => new RegExp(`^${oz}\\s*(fl\\s*)?oz`, "i").test(e.label ?? ""));
    const page = Number(vcal);
    if (!entry || !known(page) || entry.nutrition.calories === page) continue;
    const diff = Math.abs(entry.nutrition.calories - page);
    const ok = diff <= 50 && diff / Math.max(entry.nutrition.calories, 1) <= 0.1;
    pageOverrides.push({ name: `${item.name} (${entry.label})`, field: "calories",
      values: [{ source: "itemPage", value: page, unrounded: Number(vacc), label: label ? "https://www.nutritionix.com/label/popup/" + label.replace(/^https:\/\/www\.nutritionix\.com\/label\/popup\//, "") : null }, { source: "table", value: entry.nutrition.calories }],
      kept: ok ? "itemPage" : "table", flagged: !ok, why: ok ? "live item page wins on calories; macros from the table" : "gap too large to settle by rule" });
    if (ok) entry.nutrition = { ...entry.nutrition, calories: page };
  }
}

// ---- 4d. Completeness. Per item: which numbers we have, where each came from, and what to look for next.
const priorityOf = (i) => bestSellers.has(i.url) ? 1 : cfg.mainCategories.includes(i.category) ? 2 : 3;
const deepSearch = [];
for (const item of items) {
  if (item.skipped) continue;
  item.bestSeller = bestSellers.has(item.url);
  const n = item.kind === "bundle" ? item.bundle.defaultTotal : item.level1?.nutrition;
  // A bundle with no default contents isn't missing nutrition: its total depends on what the user picks.
  item.completeness = item.ingredient ? "ingredient" : item.kind === "bundle" && !n && item.bundle.ready ? "needs-choices" : completeness(n);
  item.missing = n ? missingOf(n) : NUTRIENTS;
  if (item.level1) item.fieldSources = Object.fromEntries(NUTRIENTS.map(k => [k, !known(item.level1.nutrition[k]) ? null
    : item.level1.parts ? (k === "calories" ? "item page" : "sum of parts") : `${item.level1.matchedBy}: ${item.level1.panel}`]));
  if (item.ingredient || item.completeness === "full" || item.completeness === "needs-choices") continue;
  deepSearch.push({ name: item.name, category: item.category, completeness: item.completeness, missing: item.missing.filter(k => CORE.includes(k)),
    priority: priorityOf(item), bestSeller: item.bestSeller, have: n && known(n.calories) ? `${n.calories} cal` : "nothing",
    tryNext: cfg.deeperSources ?? [] });
}
deepSearch.sort((a, b) => a.priority - b.priority || a.name.localeCompare(b.name));
const shownItems = items.filter(i => !i.skipped && !i.ingredient && (i.level1 || i.bundle?.defaultTotal));
const tiers = Object.fromEntries(["full", "partial", "calories-only"].map(t => [t, shownItems.filter(i => i.completeness === t).length]));
const score = { ...tiers, notPublishable: items.filter(i => !i.skipped && !i.ingredient && i.completeness === "none").length,
  percentFull: Math.round(100 * tiers.full / Math.max(1, shownItems.length)),
  byCategory: Object.fromEntries([...new Set(shownItems.map(i => i.category))].map(c => {
    const all = shownItems.filter(i => i.category === c);
    return [c, { items: all.length, full: all.filter(i => i.completeness === "full").length }];
  })) };

// ---- 4e. Spec layer: source map, a level and source for every number, conflicts, not-available list.
// Trust order (lower wins): restaurant reply or in-store, live item data, item static, menu-wide static, menu card.
const sources = [
  { id: "menu", kind: "menu card", rank: 5, url: `https://www.tacobell.com/food?store=${cfg.sampledStore}`, retrievedAt: read(cfg.evidence.catalog)[0]?.observedAt ?? null },
  { id: "table", kind: "menu-wide static (nutrition table linked from the restaurant)", rank: 4, url: nut.url, linkedFrom: nut.linkedFrom, retrievedAt: nut.retrievedAt },
  ...(pages.size ? [{ id: "itemPage", kind: "live item data (item page and its embedded label)", rank: 2, url: "https://www.tacobell.com/food/…", retrievedAt: [...pages.values()][0].retrievedAt }] : []),
  ...(calc ? [{ id: "calculator", kind: "restaurant's nutrition calculator (Nutritionix embed on tacobell.com/nutrition/calculator): per-ingredient nutrition and recipes", rank: 3, url: calc.url, linkedFrom: "https://www.tacobell.com/nutrition/calculator", retrievedAt: calc.capturedAt }] : []),
  ...(optionsEvidence ? [{ id: "itemOptions", kind: "live item data (customize options and combo groups)", rank: 2, url: "https://www.tacobell.com/food/…", retrievedAt: optionsEvidence.capturedAt }] : []),
];
const sourceOf = (item) => !item.level1 ? null : item.level1.matchedBy === "menu calories only" ? "menu"
  : item.itemPage || /item-page/.test(item.level1.matchedBy ?? "") ? "itemPage" : "table";
const methodOf = (item, k) => item.kind === "bundle" ? "sum of slot defaults" : item.level1.parts ? (k === "calories" ? "published (item page total)" : "derived: sum of official parts")
  : item.level1.matchedBy === "zero-calorie drink" ? "derived: zero-calorie drink" : "published";
const conflicts = [...pageOverrides];
for (const item of items) {
  if (item.skipped) continue;
  const n = item.kind === "bundle" ? item.bundle.defaultTotal : item.level1?.nutrition;
  if (n) item.numbers = Object.fromEntries(NUTRIENTS.map(k => [k, known(n[k])
    ? { value: n[k], level: "L1", method: methodOf(item, k), source: item.kind === "bundle" ? "itemOptions" : sourceOf(item) }
    : { value: null, level: "L1", status: "not found in L1 sources" }]));
  // Menu card vs the number we kept. Exact-calorie matching means most agree by construction.
  // A served-with item's card counts its sides, so compare the card with the page total. Bundle cards are per item.
  const kept = item.kind === "served-with" && item.level1?.pageCalories ? Number(item.level1.pageCalories) : n?.calories, card = item.calories;
  if (item.kind !== "bundle" && known(kept) && known(card) && !item.caloriesMax && kept !== card) {
    const diff = Math.abs(kept - card);
    conflicts.push({ name: item.name, field: "calories", values: [{ source: sourceOf(item), value: kept }, { source: "menu", value: card }],
      kept: sourceOf(item), flagged: diff > 50 || diff / Math.max(card, 1) > 0.1, why: "higher-trust source wins" });
  }
}
const notAvailable = [
  ...(customize.unmatched.size ? [{ what: `Macros for ingredient edits: ${[...customize.unmatched].join(", ")}`, count: customize.options - customize.withMacros,
    searched: ["item page customize data", "ordering API (same data; product endpoints need a login)", "nutrition table", "Nutrition Calculator on tacobell.com"],
    found: "calories only", level: "L3", recheck: "every 3 months", nextStep: "coffee add-ons: Taco Bell lists 0 cal and the calculator has no entry" }] : []),
  ...items.filter(i => !i.skipped && !i.level1 && i.kind !== "bundle").map(i => ({ what: i.name, searched: ["menu", "nutrition table", "item page"], found: i.held.join("; ") || "nothing", level: "L2", recheck: "monthly" })),
];

// ---- 5. Review
const live = items.filter(i => !i.skipped && i.kind !== "bundle");
const l1 = live.filter(i => i.level1 && i.completeness === "full"), l2 = l1.filter(i => i.level2.length), l3 = live.filter(i => i.customizable);
const heldItems = live.filter(i => !i.level1 && !i.ingredient);
const incomplete = live.filter(i => i.level1 && i.completeness !== "full");
const coverage = cfg.mainCategories.map(cat => {
  const all = live.filter(i => i.category === cat);
  return { category: cat, listed: all.length, verified: all.filter(i => i.level1 && i.completeness === "full").length };
});
const result = { restaurant: cfg.id, generatedAt: new Date().toISOString(), evidenceRetrievedAt: nut.retrievedAt,
  nutritionSource: nut.url, linkedFrom: nut.linkedFrom, sampledStore: cfg.sampledStore,
  counts: { catalog: catalog.size, skipped: items.filter(i => i.skipped).length, level1: l1.length, level1Incomplete: incomplete.length,
    level2Items: l2.length, level2Choices: l2.reduce((n, i) => n + i.level2.length, 0),
    level3Observed: l3.length, level3Ready: 0, held: heldItems.length, panels: uniq.length,
    bundles: bundles.length, bundlesReady: bundles.filter(i => i.bundle.ready).length },
  completeness: score, deepSearch, coverage,
  sources, conflicts, notAvailable,
  customize: { items: customize.items, options: customize.options, edits: customize.edits, ingredients: customize.ingredients.size, withMacros: customize.withMacros, recipeChecks: customize.checks, unmatched: [...customize.unmatched] },
  items };
mkdirSync(resolve(dir, "trial"), { recursive: true });
writeFileSync(resolve(dir, "trial/result.json"), JSON.stringify(result, null, 2) + "\n");
const dash = (v) => known(v) ? v : "–";
const m = (n) => `${dash(n.calories)} cal, ${dash(n.protein)}P / ${dash(n.carbs)}C / ${dash(n.totalFat)}F`;
const md = [
  `# ${cfg.name} — trial import review`, "",
  `Store ${cfg.sampledStore}. Menu and nutrition table captured ${nut.retrievedAt.slice(0, 10)}.${pages.size ? ` ${pages.size} item pages captured ${[...pages.values()][0].retrievedAt.slice(0, 10)}.` : ""} Nothing is published.`, "",
  `| | Count |`, `|---|---:|`,
  `| Products on the store menu | ${catalog.size} |`,
  `| Level 1 ready (fixed item, 4 macros, calories match the menu) | ${l1.length} |`,
  `| Level 2 ready (items with extra variants or sizes) | ${l2.length} items, ${result.counts.level2Choices} choices |`,
  `| Level 3 ready (ingredient edits) | 0 of ${l3.length} customizable items |`,
  `| Bundles (party packs and kits) | ${bundles.length}, ${result.counts.bundlesReady} fully resolved |`,
  `| Level 1, incomplete (published with blanks) | ${incomplete.length} |`,
  `| Held | ${heldItems.length} |`, `| Skipped by config | ${result.counts.skipped} |`, "",
  `## Completeness`, "", `${score.percentFull}% of published items have full macros (${score.full} full, ${score.partial} partial, ${score["calories-only"]} calories only). ${score.notPublishable} items have no official calories and stay out.`, "",
  `## Deeper search list`, "", deepSearch.length ? "Best sellers first, then the main menu, then the rest." : "Nothing to search for.", "",
  ...deepSearch.map(d => `- **${d.name}** (${d.category ?? "uncategorized"}${d.bestSeller ? ", best seller" : ""}) — have ${d.have}; missing ${d.missing.join(", ") || "none of the core four"}`), "",
  `## Main menu coverage`, "", `| Category | Verified | Listed |`, `|---|---:|---:|`,
  ...coverage.map(r => `| ${r.category} | ${r.verified} | ${r.listed} |`), "",
  `## Level 1 — ready`, "",
  ...[...new Set(l1.map(i => i.category))].flatMap(cat => [`### ${cat}`, "",
    ...l1.filter(i => i.category === cat).map(i => `- **${i.name}** — ${m(i.level1.nutrition)} _(panel: ${i.level1.panel}; ${i.level1.matchedBy})_`), ""]),
  `## Level 1 — resolved from item pages`, "",
  ...l1.filter(i => i.itemPage).map(i => `- **${i.name}** — ${m(i.level1.nutrition)} _(${i.level1.matchedBy}${i.addOns?.length ? "; optional add-ons: " + i.addOns.map(a => `${a.name}${a.nutrition ? ` +${a.nutrition.calories} cal` : " (held)"}`).join(", ") : ""}${i.level1.parts ? ": " + i.level1.parts.map(p => `${p.quantity} x ${p.name}`).join(" + ") : ""}${i.choices ? "; plus a " + i.choices.map(c => c.slot).join(", ") + " as a Level 2 choice" : ""})_`), "",
  `## Level 2 — ready`, "",
  ...l2.map(i => `- **${i.name}**: ${i.level2.map(v => `${v.label} (${v.nutrition.calories} cal)`).join("; ")}`), "",
  `## Bundles`, "", `Shown as one "${cfg.bundles?.category}" category, ${cfg.bundles?.placement}. A bundle's total is the sum of the items picked for its slots.`, "",
  ...bundles.flatMap(i => [`### ${i.name}`, "",
    i.bundle.defaultTotal ? `Default contents: ${m(i.bundle.defaultTotal)}` : `No default contents. The total starts at zero until the user picks.`, "",
    ...i.bundle.slots.map(s => `- ${s.count} x ${s.fixed ? s.options[0].name : `pick from ${s.options.length}${s.size ? ` (${s.size.toLowerCase()})` : ""}: ${s.options.map(o => o.name + (o.nutrition ? "" : " (held)")).join(", ")}${s.default ? `. Default: ${s.default}` : ""}`}`), ""]),
  `## Ingredient edits (customize options)`, "",
  `${customize.items} items offer edits: ${customize.options} options across ${customize.ingredients.size} ingredients. Calories come from each item page. Macros come from Taco Bell's Nutrition Calculator (tacobell.com/nutrition/calculator), which lists every ingredient per 100 g: each edit's macros are that profile scaled to Taco Bell's own unrounded calories for the edit. ${customize.withMacros} of ${customize.options} options have full macros. Check: ${customize.checks.total} options also appear in the calculator's recipe for the same item. ${customize.checks.agree} agree with Taco Bell's calories within 5. In ${customize.checks.differ.length} the calculator's recipe uses a different amount or a different cheese or bean than the item page; the item page's calories stand and only the profile is borrowed.`, "",
  ...customize.checks.differ.map(x => `- ${x}`), "",
  customize.unmatched.size ? `Still calories only: ${[...customize.unmatched].join(", ")}.` : "", "",
  `## Sources`, "", `| Source | Kind | Trust rank | Retrieved |`, `|---|---|---:|---|`,
  ...sources.map(x => `| ${x.id} | ${x.kind} | ${x.rank} | ${String(x.retrievedAt ?? "").slice(0, 10)} |`), "",
  `## Conflicts`, "", conflicts.length ? "" : "None. Every kept number agrees with the menu card (served-with items compared with their page total).", "",
  ...conflicts.map(c => `- **${c.name}** ${c.field}: ${c.values.map(v => `${v.source} ${v.value}`).join(" vs ")}; kept ${c.kept}${c.flagged ? " (flagged)" : ""}`), "",
  `## Not available`, "", ...notAvailable.map(x => `- **${x.what}**${x.count ? ` (${x.count})` : ""} — searched ${x.searched.join(", ")}; found ${x.found}. ${x.level}, recheck ${x.recheck}${x.nextStep ? `; next: ${x.nextStep}` : ""}.`), "",
  `## Held items`, "",
  ...heldItems.map(i => `- **${i.name}** (${i.category ?? i.section}) — ${i.held.join("; ")}${i.candidates ? ` _[${i.candidates.slice(0, 4).join(" | ")}]_` : ""}`), "",
].join("\n");
writeFileSync(resolve(dir, "trial/review.md"), md);
console.log(JSON.stringify({ ...result.counts, coverage }, null, 1));

// ---- 6. App format. Writes trial/app-preview.json in the shape the app loads (ImportedRestaurant).
// With --stage it also adds the restaurant to the dev-only staged preview catalog. Never the published one.
if (cfg.app) {
  const slug = (s) => norm(s).replace(/ /g, "-");
  const order = cfg.app.categoryOrder;
  const panel = (n) => Object.fromEntries(["calories", "protein", "carbs", "totalFat", "satFat", "transFat", "cholesterol", "sodium", "fiber", "sugars"]
    .filter(k => typeof n[k] === "number").map(k => [k, n[k]]));
  const image = { fallback: "/logo.svg", candidates: [], status: "missing", reason: "Trial import: images not collected yet" };
  const source = (ids, extra, nutrition) => ({ menu: { tags: [], pins: [] }, generated: { provider: cfg.app.brand,
    menu: { itemIds: ids, role: "standalone_product", scope: cfg.app.storeUrl, ...extra }, nutrition, image } });
  const menuItems = [], entries = [], gaps = [], seen = new Set();
  const ingredientRecords = [], editSkips = [], editRules = {}; let easyLeftOut = 0, easyEmitted = 0, editItems = 0; const fillingItems = [], proteinMisses = [], easyOdd = new Map(), easyHeld = []; let iceIgnored = 0;
  // Engine-wide rule (Tef, 2026-12-03): anything about ice is ignored. No restaurant publishes its effect and it is never shown.
  const ICE = /\bice\b/i;
  // Ids first, so combos can point at the items they attach to.
  const idOf = new Map();
  const groupPagesUrls = new Set(Object.keys(cfg.evidence.comboGroups ? read(cfg.evidence.comboGroups).pages : {}));
  for (const item of items) {
    const total = item.kind === "bundle" ? item.bundle.defaultTotal : item.level1?.nutrition;
    const pickFirst = item.completeness === "needs-choices" && groupPagesUrls.has(item.url);
    // The app shows a dash for a macro an item doesn't list, so partial and calories-only items go in too.
    const listed = total && (completeness(total) === "full" || (cfg.app.showPartial && known(total.calories)));
    if (item.skipped || item.ingredient || (!pickFirst && !listed)) continue;
    let itemId = `${cfg.id}-${slug(item.name)}`;
    if ([...idOf.values()].includes(itemId)) itemId += "-" + slug(item.section);
    idOf.set(item, itemId);
  }
  const variantIdOf = (item, label) => `${idOf.get(item)}-${slug(label)}`;
  const byItemName = new Map(items.filter(i => idOf.has(i)).map(i => [tokens(i.name), i]));
  const panelOwner = (raw) => { for (const i of idOf.keys()) {
    if (i.level1?.panel === raw) return { item: i, label: i.level1.label };
    const v = i.level2.find(v => v.panel === raw); if (v) return { item: i, label: v.label }; } return null; };
  // Point a combo part at a menu item, and at the exact variant when the part is one.
  function ref(part) {
    const hit = byItemName.get(tokens(part.name));
    if (hit) return { itemId: idOf.get(hit), ...(hit.level2.length ? { variantId: variantIdOf(hit, hit.level1.label ?? "Regular") } : {}) };
    const owner = part.from?.startsWith("table: ") ? panelOwner(part.from.slice(7)) : null;
    if (owner) return { itemId: idOf.get(owner.item), ...(owner.item.level2.length ? { variantId: variantIdOf(owner.item, owner.label ?? "Regular") } : {}) };
    return null;
  }
  // Fountain drinks offered in a combo, in the cup size the combo comes with.
  function drinkGroup(size, comboUrl) {
    const drinks = groupPages[comboUrl]?.groups.find(g => g.drink);
    if (drinks) {
      const refs = drinks.swaps.map(w => optionRef(w, comboUrl)).filter(Boolean);
      return { required: false, minSelections: 0, maxSelections: 1, options: refs.map(r => ({ itemId: r.itemId, ...(r.variantId ? { fixedVariantId: r.variantId } : {}) })) };
    }
    const want = cfg.bundles?.drinkSizes?.[size];
    const options = (cfg.combos?.drinkOptions ?? []).flatMap(name => {
      const drink = byItemName.get(tokens(name)); if (!drink) return [];
      const labels = [drink.level1.label, ...drink.level2.map(v => v.label)].filter(Boolean);
      const label = want && labels.find(l => new RegExp(`^${want}\\s*(fl\\s*)?oz`, "i").test(l));
      return [{ itemId: idOf.get(drink), ...(label && drink.level2.length ? { fixedVariantId: variantIdOf(drink, label) } : {}) }];
    });
    return { required: false, minSelections: 0, maxSelections: 1, options };
  }
  // "<item> Combo" whose parts include that item once: becomes "Make it a combo" on the item.
  const attached = new Map(), comboSwapsDone = new Set();
  for (const item of items) {
    if (item.kind !== "combo" || !item.level1?.parts || !/\scombo$/i.test(item.name)) continue;
    const base = norm(item.name.replace(/\s*combo$/i, ""));
    const anchorPart = item.level1.parts.find(p => p.quantity === 1 && norm(p.name).startsWith(base));
    const anchor = anchorPart && byItemName.get(tokens(anchorPart.name));
    if (!anchor || anchor === item) continue;
    const extras = item.level1.parts.filter(p => p !== anchorPart).flatMap(p => Array(p.quantity).fill(p));
    const components = extras.map(ref);
    if (components.some(c => !c)) continue;
    item.attachedTo = anchor;
    attached.set(anchor, [...(attached.get(anchor) ?? []), { combo: item, extras, components }]);
  }
  // Item-page groups (combos, packs, kits): each group becomes a bundle slot that points at menu items.
  const groupPages = cfg.evidence.comboGroups ? read(cfg.evidence.comboGroups).pages : {};
  const codeToUrl = new Map(Object.entries(optionsEvidence?.products ?? {}).map(([code, p]) => [code, p.url]));
  // Drink swaps carry a "Main" suffix on their product code ("3704Main"); group defaults don't ("3704").
  const baseCode = (c) => String(c ?? "").replace(/Main$/, "");
  const variantsOf = (item) => [{ label: item.level1.label ?? "Regular", n: item.level1.nutrition }, ...item.level2.map(v => ({ label: v.label, n: v.nutrition }))];
  const slotMisses = [];
  // A bundle part that isn't a menu item in that form (the Birria Dipping Quesadilla without its Red Sauce, the
  // Savory Beef Broth that comes with it) but whose nutrition resolves: a hidden record the bundle slot points at.
  const hiddenParts = new Map();
  function hiddenPart(name, calories, found) {
    if (!found?.nutrition || completeness(found.nutrition) !== "full") return null;
    const id = `${cfg.id}-${slug(name)}-part-${calories}`;
    if (!hiddenParts.has(id)) hiddenParts.set(id, { name, calories, found });
    return id;
  }
  // One swap option -> { itemId, variantId?, calories }. The option's own calories must match exactly.
  function optionRef(swap, context) {
    const [code, name, cal, , sizes] = swap;
    const sized = sizes.find(v => v[5]);
    const want = Number(sized ? sized[2] : cal);
    // Taco Bell's unrounded calories for this option, so a bundle total can be rounded once like its page does.
    const exactRaw = Number(sized ? sized[3] : swap[3]);
    const exact = Number.isFinite(exactRaw) && Math.abs(exactRaw - want) <= 5 ? Math.round(exactRaw * 100) / 100 : undefined;
    const url = codeToUrl.get(baseCode(code));
    const item = (url && items.find(i => i.url === url && idOf.has(i))) || byItemName.get(tokens(name));
    const r = () => resolvePart({ name, calories: String(want), accurateCalories: swap[3], quantity: 1 }, resolvedByName());
    if (item) {
      const hit = variantsOf(item).find(v => v.n.calories === want);
      if (hit) return { itemId: idOf.get(item), ...(item.level2.length ? { variantId: variantIdOf(item, hit.label) } : {}), calories: want, exact, name };
      const part = r() && hiddenPart(name, want, r());
      if (part) return { itemId: part, calories: want, exact, name };
      slotMisses.push({ context, option: `${sized?.[0] ?? name} (${want} cal)`, why: `no ${item.name} size has ${want} cal` });
      return null;
    }
    const found = r();
    const viaTable = found && ref({ name, from: found.from });
    if (viaTable) return { ...viaTable, calories: want, exact, name };
    const part = found && hiddenPart(name, want, found);
    if (part) return { itemId: part, calories: want, exact, name };
    slotMisses.push({ context, option: `${sized?.[0] ?? name} (${want} cal)`, why: "not on the app menu" });
    return null;
  }
  const roundLabelCalories = (c) => (c < 5 ? 0 : c <= 50 ? Math.round(c / 5) * 5 : Math.round(c / 10) * 10);
  const exactTotals = [];
  // Unrounded calories of a bundle's default picks, or null when a default or its unrounded value is missing.
  function exactDefaultCalories(slots) {
    let sum = 0;
    for (const sl of slots) {
      if (sl.kind === "addon") continue;
      const ids = sl.kind === "fixed" ? [sl.options[0].itemId] : sl.defaultItemIds ?? [];
      if (!ids.length) return null;
      const each = sl.kind === "mix" ? ids : [ids[0]];
      for (const id of each) {
        const o = sl.options.find(x => x.itemId === id);
        const exact = o?.exactCalories ?? o?.exactCaloriesByVariantId?.[o.variantIds?.[0]];
        if (exact === undefined) return null;
        sum += exact * (sl.kind === "fixed" || sl.kind === "group" ? sl.quantity ?? 1 : 1);
      }
    }
    return sum;
  }
  function slotsFor(item, page) {
    const sideNames = new Set((item.addOns ?? []).map(a => tokens(a.name)));
    const merged = [];
    for (const g of page.groups) {
      const def = g.defBase ?? g.defVar?.[0] ?? null;
      const key = [g.id, g.swaps.map(w => w[0]).join(","), def].join("|");
      // A group with a default quantity above 1 swaps as a whole (6 tacos become 6 soft tacos), so it stays its own
      // slot. Groups of 1 that repeat (3 tacos in a combo) are picked one by one and merge into a mix.
      const whole = (Number(g.dq) || 1) > 1 && g.swaps.length > 1;
      const prev = !whole && merged.find(m => m.key === key && !m.whole);
      if (prev) prev.count += Number(g.dq) || 1; else merged.push({ key, g, def, whole, count: Number(g.dq) || 1 });
    }
    return merged.map(({ g, def, count, whole, key }, i) => {
      const twinsOf = merged.filter(m => m.whole && m.key === key);
      const nth = whole && twinsOf.length > 1 ? ` (${["first", "second", "third", "fourth"][twinsOf.findIndex(m => m.g === g)] ?? "next"} ${count})` : "";
      const found = g.swaps.map(w => ({ ref: optionRef(w, item.name), code: baseCode(w[0]) })).filter(o => o.ref);
      // Several versions of one item (Chalupa Supreme: chicken, steak, beef) become one option that lists its
      // versions, the default's first. The app keys each as itemId::variantId.
      const options = found.filter(o => {
        const twins = found.filter(x => x.ref.itemId === o.ref.itemId);
        const keep = twins.find(x => x.code === baseCode(def)) ?? twins[0];
        if (keep === o && twins.length > 1) {
          o.ref.variantIds = [o.ref.variantId, ...twins.filter(x => x !== o).map(x => x.ref.variantId)];
          if (twins.every(x => x.ref.exact !== undefined)) o.ref.exactByVariant = Object.fromEntries([o, ...twins.filter(x => x !== o)].map(x => [x.ref.variantId, x.ref.exact]));
        }
        return keep === o;
      });
      const refs = options.map(o => o.ref);
      // An option on an item with versions always lists them as variantIds (the app keys each as itemId::variantId),
      // even when the page offers just one version (the party pack's Soft Taco is the beef one). Fixed slots excepted.
      const strip = ({ itemId, variantId, variantIds, exact, exactByVariant }) => {
        const ids = variantIds ?? (variantId ? [variantId] : null);
        const byVariant = exactByVariant ?? (variantId && exact !== undefined ? { [variantId]: exact } : null);
        return { itemId, ...(ids ? { variantIds: ids, ...(byVariant ? { exactCaloriesByVariantId: byVariant } : {}) } : exact !== undefined ? { exactCalories: exact } : {}) };
      };
      const isSide = g.swaps.some(w => sideNames.has(tokens(w[1]))) || (g.sauce && sideNames.size > 0);
      const id = `s${i + 1}`;
      if (isSide) return { id, label: "Add-ons", kind: "addon", options: refs.map(strip), maxPerOption: count };
      const defRef = options.find(o => o.code === baseCode(def))?.ref
        // A combo drink is optional; like the combo switch, start on the lowest-calorie drink.
        ?? (g.drink && count === 1 && Number(g.min) === 0 ? [...refs].sort((a, b) => a.calories - b.calories)[0] : null);
      const label = g.drink ? (count > 1 ? "Drinks" : "Drink") : (defRef?.name ?? refs[0]?.name ?? "Choice") + nth;
      // A fixed slot is selected by plain item id in the app, so it keeps one variantId.
      const stripFixed = ({ itemId, variantId, exact }) => ({ itemId, ...(variantId ? { variantId } : {}), ...(exact !== undefined ? { exactCalories: exact } : {}) });
      if (refs.length === 1 && !g.drink) return { id, label, kind: "fixed", quantity: count, options: refs.map(stripFixed) };
      if (count === 1) return { id, label, kind: "choice", options: refs.map(strip), ...(defRef ? { defaultItemIds: [defRef.itemId] } : {}) };
      if (whole) return { id, label, kind: "group", quantity: count, options: refs.map(strip), ...(defRef ? { defaultItemIds: [defRef.itemId] } : {}) };
      return { id, label, kind: "mix", quantity: count, options: refs.map(strip), ...(defRef ? { defaultItemIds: Array(count).fill(defRef.itemId) } : {}) };
    }).filter(slot => slot.options.length);
  }
  // Served-with sides on single items: an add-on group per item, off by default.
  const addonGroups = {};
  // A side that isn't a menu item of its own (sour cream) still needs a record the add-on can point at.
  const extraAddons = new Map();
  function addonRef(addOn) {
    const r = ref({ name: addOn.name, from: addOn.from });
    if (r) return r.itemId;
    if (!addOn.nutrition || completeness(addOn.nutrition) !== "full") return null;
    const itemId = `${cfg.id}-${slug(addOn.name)}`;
    extraAddons.set(itemId, { addOn });
    return itemId;
  }

  for (const item of items) {
    if (item.skipped) continue;
    if (item.ingredient) { gaps.push({ name: item.name, reasons: ["plain ingredient; belongs with ingredient edits (Level 3)"], level: 3 }); continue; }
    const n = item.kind === "bundle" ? item.bundle.defaultTotal : item.level1?.nutrition;
    if (n && completeness(n) !== "full" && !(cfg.app.showPartial && known(n.calories))) {
      gaps.push({ name: item.name, reasons: [`${completeness(n)}: ${n.calories} cal; missing ${missingOf(n).filter(k => CORE.includes(k)).join(", ")}. Held from the app until it can show blank macros`], level: 1 });
      continue;
    }
    if (!n && !idOf.has(item)) { gaps.push(item.kind === "bundle" ? { name: item.name, reasons: ["all-choice bundle with no default contents; needs the bundle picker"], level: 2 }
      : { name: item.name, reasons: item.held.length ? item.held : ["no nutrition found"], level: 1 }); continue; }
    const itemId = idOf.get(item);
    const fromPage = item.kind === "bundle" || Boolean(item.itemPage);
    const nutrition = { method: item.kind === "bundle" || item.level1.parts ? "calculated" : "published",
      url: fromPage ? "https://www.tacobell.com" + item.url : nut.url, linkedFrom: nut.linkedFrom,
      retrievedAt: fromPage ? item.itemPage?.retrievedAt ?? nut.retrievedAt : nut.retrievedAt,
      panel: item.kind === "bundle" ? "sum of default contents" : item.level1.panel, matchedBy: item.kind === "bundle" ? "bundle slots" : item.level1.matchedBy,
      // Carried over from an earlier capture (live data shows 0 Cal): shown with the Estimated note.
      ...(/^carried over/.test(item.level1?.matchedBy ?? "") ? { estimated: true, note: cfg.carriedOver[item.name].why } : {}) };
    const category = item.category, position = order.indexOf(category);
    const record = { id: itemId, name: item.name, image: "/logo.svg", category, categories: [category], servingType: "single",
      ...(item.kind === "bundle" ? { portionScope: "shareable" } : {}),
      navigationCategories: [{ label: category, order: position < 0 ? order.length : position, itemOrder: menuItems.length,
        sourceUrl: cfg.app.storeUrl, orderEvidence: "source_sequence" }],
      // A bundle with no default contents has no total until the user picks. The loader drops items with no
      // calories, so it carries zeros that the bundle card never shows (it shows "Pick 4 drinks" instead).
      nutrition: n ? panel(n) : { ...panel(zero), placeholder: true }, defaultOrder: menuItems.length,
      source: source([item.url], item.kind ? { trialKind: item.kind } : {}, nutrition) };
    entries.push({ id: itemId, kind: "item", keys: [`src:${item.url}`, `name:${norm(category)}/${norm(item.name)}`] });
    if (item.level2.length) {
      const all = [{ label: item.level1.label ?? "Regular", panel: item.level1.panel, nutrition: n }, ...item.level2];
      const used = new Set();
      record.variants = all.map(v => {
        let vid = `${itemId}-${slug(v.label)}`;
        while (used.has(vid)) vid += "-x";
        used.add(vid);
        entries.push({ id: vid, kind: "variant", keys: [`${itemId}/variant-source:${v.panel}`, `${itemId}/variant:${norm(v.label)}`] });
        return { id: vid, label: v.label, image: "/logo.svg", categories: [category], nutrition: panel(v.nutrition),
          source: source([v.panel], {}, { ...nutrition, panel: v.panel }) };
      });
      record.defaultVariantId = record.variants[0].id;
    }
    if (item.attachedTo) record.sourceOnly = true;
    // Ingredient edits. One ingredient record per item and option, because the amount differs by item.
    // Counts: an included ingredient starts at 1 (0 = removed, 2 = extra); anything else starts at 0 (1 = added).
    // Each count's change is Taco Bell's own calories for that edit, with macros from the calculator profile.
    // "Easy" (a half portion) has no count in the app yet, so it is left out and logged once.
    if (item.customize && cfg.app.ingredientEdits) {
      // An item with fillings (Beef, Chicken, Steak) is one Taco Bell page where the protein is a swap. The app's
      // version picker is that swap, so the Protein group and any add-on named like a version are left out;
      // toppings, sauces, add-ons and upgrades are the same whichever filling is picked. Sizes (drinks) stay held.
      const fillings = item.level2.length && item.customize.groups.some(g => g.group === "protein");
      const versionNames = new Set(fillings ? [item.level1.label, ...item.level2.map(v => v.label)].filter(Boolean).map(norm) : []);
      const nonIce = item.customize.groups.some(g => g.options.some(o => !ICE.test(o.name) && o.edits.add));
      if (item.level2.length && !fillings) { if (nonIce) editSkips.push(item.name); }
      else {
        if (fillings) fillingItems.push(item.name);
        const GROUPS = [["include", "Toppings"], ["protein", "Protein"], ["sauce", "Sauces"], ["addon", "Add-ons"], ["upgrade", "Upgrades"]];
        const seenOption = new Set(), categories = [], defaults = [];
        const delta = (e, sign = 1, minus = null) => panel(Object.fromEntries(NUTRIENTS.map(k => [k, known(e?.[k]) ? Math.round(sign * (e[k] - (minus?.[k] ?? 0)) * 10) / 10 : undefined])));
        // One ingredient record for one option on this item; returns its id.
        const emit = (o, from) => {
          const add = o.edits.add, extra = o.edits.extra, easy = o.edits.easy;
          const ingredientId = `${itemId}--${slug(o.name)}`;
          const byCount = o.included
            ? { 0: delta(add, -1), ...(extra && extra.calories >= add.calories ? { 2: delta(extra, 1, add) } : {}) }
            : { 1: delta(add) };
          // "Easy" is Taco Bell's half portion: count 0.5, with Taco Bell's own calories for it.
          // The restaurant's own Easy number is used when its unrounded calories are half the regular ones. A few
          // options list Easy as 0 or as double (Spicy Ranch, Black Beans, Green Sauce): a plainly wrong portion
          // number, so Easy is calculated as half the regular value and recorded as calculated (Tef, 2026-12-03;
          // confirmed 2026-12-05: across the item pages 1,308 Easy values are exactly half, 105 are 0, 48 are double,
          // none anything else). Only exactly 0 or exactly double is corrected; any other odd Easy is held, not shown.
          const ea = Number(easy?.accurateCalories), ra = Number(add.accurateCalories);
          const half = easy && (ra === 0 ? ea === 0 : Math.abs(ea / ra - 0.5) < 0.02);
          let easyNote;
          if (half) { byCount[0.5] = o.included ? delta(easy, 1, add) : delta(easy); easyEmitted++; }
          else if (easy && !(ea === 0 || Math.abs(ea / ra - 2) < 0.02)) easyHeld.push(`${item.name}: ${o.name} (Easy ${easy.calories} cal, Regular ${add.calories} cal)`);
          else if (easy) {
            const halved = Object.fromEntries(NUTRIENTS.map(k => [k, known(add[k]) ? add[k] / 2 : undefined]));
            halved.calories = add.calories === 0 ? 0 : Math.round(ra / 2); // whole calories, from the unrounded regular value
            byCount[0.5] = o.included ? delta(halved, 1, add) : delta(halved);
            easyNote = `calculated: half of regular (${add.calories} cal); the item page lists Easy as ${easy.calories} cal`;
            easyEmitted++; easyOdd.set(o.name, (easyOdd.get(o.name) ?? 0) + 1);
          }
          ingredientRecords.push({ id: ingredientId, name: o.name, categories: [o.categoryLabel], nutrition: delta(add),
            maxQuantity: o.included ? (byCount[2] ? 2 : 1) : 1, defaultOrder: ingredientRecords.length, nutritionDeltaByCount: byCount,
            source: { trial: { calories: from ?? "item page", macros: `Nutrition Calculator: ${o.ingredient.name}`, matchedBy: o.ingredient.matchedBy, ...(easyNote ? { easy: easyNote } : {}) } } });
          entries.push({ id: ingredientId, kind: "ingredient", keys: [`${itemId}/ingredient:${norm(o.name)}`] });
          // A normal portion worked out from Easy and Extra: the item's own total is printed, so only an edit of this part is an estimate.
          if (add.derived) {
            const ids = [...(record.estimate?.whenReducedIds ?? []), ingredientId];
            record.estimate = { whenReducedIds: ids, whenIncreasedIds: ids,
              note: `Estimated: ${cfg.app.brand} lists the normal ${o.name} portion as 0 calories, so ${add.calories} is worked out from its Easy (${easy.calories}) and Extra (${extra.calories}).` };
          }
          if (easyNote) easyLeftOut++;
          return ingredientId;
        };
        // Items with fillings: the Protein tab holds the selected version's own filling (Beef, Chicken, Steak),
        // with Taco Bell's Remove, Easy and Extra for it. Each version gets its own tab and defaults.
        const proteinByVariant = {};
        for (const [key, label] of GROUPS) {
          const group = item.customize.groups.find(g => g.group === key); if (!group) continue;
          if (fillings && key === "protein") {
            for (const [i, v] of [{ label: item.level1.label ?? "Regular" }, ...item.level2].entries()) {
              const own = i === 0 ? group.options.find(o => o.defaultProtein && o.included && o.ingredient && o.edits.add)
                : versionProtein.get(norm(v.label)) ?? [...versionProtein.values()].find(p => norm(v.label).split(" ").includes(norm(p.name)));
              if (!own) { proteinMisses.push(`${item.name} - ${v.label}`); continue; }
              proteinByVariant[variantIdOf(item, v.label)] = emit({ ...own, categoryLabel: label }, i === 0 ? undefined : `version page: ${own.from}`);
            }
            continue;
          }
          const members = [];
          for (const o of group.options) {
            if (ICE.test(o.name)) { iceIgnored++; continue; }
            if (seenOption.has(slug(o.name)) || !o.ingredient || !o.edits.add) continue;
            if (versionNames.has(norm(o.name)) || [...versionNames].some(v => v && norm(o.name).split(" ").includes(v))) continue;
            seenOption.add(slug(o.name));
            const ingredientId = emit({ ...o, categoryLabel: label });
            members.push(ingredientId);
            if (o.included) defaults.push(ingredientId);
          }
          // The app shows a tab only when a restaurant-level rule gives it a maximum; the rule is keyed by this id.
          if (members.length) { categories.push({ name: label, id: `${cfg.id}-edits-${key}`, ingredients: members, allowNone: true }); editRules[`${cfg.id}-edits-${key}`] = { maxQuantity: 30, allowNone: true }; }
        }
        if (categories.length) { record.customization = { ingredientCategories: categories }; if (defaults.length) record.ingredients = defaults; editItems++; }
        if (Object.keys(proteinByVariant).length) {
          const proteinRule = `${cfg.id}-edits-protein`; editRules[proteinRule] = { maxQuantity: 30, allowNone: true };
          const withProtein = (id) => { const tab = { name: "Protein", id: proteinRule, ingredients: [id], allowNone: true };
            return categories[0]?.name === "Toppings" ? [categories[0], tab, ...categories.slice(1)] : [tab, ...categories]; };
          const defaultVariantId = variantIdOf(item, item.level1.label ?? "Regular");
          record.customizationByVariantId = {}; record.ingredientsByVariantId = {};
          for (const v of [{ label: item.level1.label ?? "Regular" }, ...item.level2]) {
            const vid = variantIdOf(item, v.label), id = proteinByVariant[vid];
            record.customizationByVariantId[vid] = { ingredientCategories: id ? withProtein(id) : categories };
            record.ingredientsByVariantId[vid] = id ? [...defaults, id] : [...defaults];
          }
          // Without the variant (older app code): the default version's filling.
          if (proteinByVariant[defaultVariantId]) { record.customization = { ingredientCategories: withProtein(proteinByVariant[defaultVariantId]) }; record.ingredients = [...defaults, proteinByVariant[defaultVariantId]]; }
          if (!categories.length) editItems++;
        }
      }
    }
    // Combos, packs and kits that aren't "Make it a combo": the bundle picker, slot by slot.
    const groupPage = groupPages[item.url];
    if (groupPage && !item.attachedTo && (item.kind === "bundle" || item.kind === "combo")) {
      record.bundle = { slots: slotsFor(item, groupPage) };
      // Round once, like the restaurant's own page: add the default picks' unrounded calories, then round by the
      // labeling rule (under 5 -> 0, up to 50 -> nearest 5, above -> nearest 10). The card and the picker then agree.
      const exactDefault = exactDefaultCalories(record.bundle.slots);
      if (exactDefault !== null && known(record.nutrition?.calories)) {
        const rounded = roundLabelCalories(exactDefault);
        if (rounded !== record.nutrition.calories) {
          if (item.kind === "combo") gaps.push({ name: `${item.name}: total`, reasons: [`the page shows ${record.nutrition.calories} cal; its parts' unrounded calories round to ${rounded}; the page's number is kept`], level: 2 });
          else { exactTotals.push(`${item.name}: ${record.nutrition.calories} -> ${rounded}`); record.nutrition = { ...record.nutrition, calories: rounded }; }
        }
      }
      if (record.bundle.slots.some(sl => sl.kind === "mix" && !groupPage.groups.some(g => g.drink) && sl.options.length > 1))
        gaps.push({ name: `${item.name}: ${record.bundle.slots.filter(sl => sl.kind === "mix" && sl.options.length > 1).map(sl => sl.label).join(", ")}`, reasons: ["Taco Bell swaps the whole group at once; the app's picker allows any mix"], level: 2 });
    }
    // "Served with" sides on a single item: optional add-ons, off by default.
    if (item.kind === "served-with" && item.addOns?.length) {
      const ids = item.addOns.map(addonRef).filter(Boolean);
      if (ids.length) { addonGroups[`${itemId}-sides`] = { label: "Served with", itemIds: ids }; record.addonRefs = [`${itemId}-sides`]; }
      if (ids.length < item.addOns.length) gaps.push({ name: `${item.name}: add-ons`, reasons: ["a served-with side has no full nutrition"], level: 2 });
    }
    const combos = attached.get(item);
    if (combos) {
      const config = {
        entreeItemId: itemId,
        bundleOptions: combos.map(({ combo, extras, components }) => ({ id: `${idOf.get(combo)}-bundle`,
          label: [...new Set(extras.map(p => p.name))].map(n => `${extras.filter(p => p.name === n).length > 1 ? extras.filter(p => p.name === n).length + " x " : ""}${n}`).join(" + "),
          mealItemId: idOf.get(combo), components: components.map(c => ({ ...c, role: "included-side" })) })),
        drinkGroup: drinkGroup(combos[0].combo.choices?.[0]?.size, combos[0].combo.url),
      };
      config.defaultBundleId = config.bundleOptions[0].id;
      const def = byItemName.get(tokens(cfg.combos?.defaultDrink ?? ""));
      if (def && config.drinkGroup.options.some(o => o.itemId === idOf.get(def))) config.defaultDrinkId = idOf.get(def);
      // Swaps inside the combo (the taco, the side): each included item whose group on the combo page offers more
      // than one choice becomes a picker. The first such group is the combo's side picker; a second one becomes the
      // "Meal" choice (one option per swap, with the other included items). Groups whose default isn't counted in
      // the combo's calories (sauce packets, dips) stay out, as before.
      const page = groupPages[combos[0].combo.url];
      if (page && config.bundleOptions.length === 1) {
        const bo = config.bundleOptions[0], used = new Set(), context = `${item.name}: combo swaps`;
        const swappable = bo.components.flatMap((c, i) => {
          for (const [gi, g] of page.groups.entries()) {
            if (used.has(gi) || g.drink || g.swaps.length < 2) continue;
            const refs = g.swaps.map(w => optionRef(w, context)).filter(r => r && r.itemId !== itemId);
            if (!refs.some(r => r.itemId === c.itemId && (!c.variantId || r.variantId === c.variantId))) continue;
            used.add(gi);
            return [{ i, refs }];
          }
          return [];
        });
        if (swappable.length && swappable.length <= 2) {
          const [first, second] = swappable;
          const toOption = (r) => ({ itemId: r.itemId, ...(r.variantId ? { fixedVariantId: r.variantId } : {}) });
          config.sideGroup = { required: true, minSelections: 1, maxSelections: 1, options: first.refs.map(toOption) };
          config.defaultSideId = bo.components[first.i].itemId;
          const rest = bo.components.filter((_, i) => i !== first.i && i !== second?.i);
          const nameOf = (c) => items.find(x => idOf.get(x) === c.itemId)?.name ?? c.itemId;
          if (second) {
            config.bundleOptions = second.refs.map(r => ({ id: `${bo.id}-${slug(r.name)}`, label: [...rest.map(nameOf), r.name].join(" + "), mealItemId: bo.mealItemId,
              components: [...rest, { itemId: r.itemId, ...(r.variantId ? { variantId: r.variantId } : {}), role: "included-side" }] }));
            const d = bo.components[second.i];
            config.defaultBundleId = config.bundleOptions.find(o => o.components.at(-1).itemId === d.itemId)?.id ?? config.bundleOptions[0].id;
          } else if (rest.length) {
            config.bundleOptions = [{ ...bo, label: rest.map(nameOf).join(" + "), components: rest }];
          } else { delete config.bundleOptions; delete config.defaultBundleId; }
          comboSwapsDone.add(item);
        }
      }
      if (record.variants) record.comboConfigByVariantId = { [record.defaultVariantId]: config };
      else record.comboConfig = config;
    }
    menuItems.push(record);
    if (item.choices && !item.attachedTo && !record.bundle) gaps.push({ name: `${item.name}: drink choice`, reasons: ["shown without the drink; no item-page groups captured"], level: 2 });
    if (combos && !comboSwapsDone.has(item) && groupPages[combos[0].combo.url]?.groups.some(g => !g.drink && g.swaps.length > 1))
      gaps.push({ name: `${item.name}: combo swaps`, reasons: ["the combo lets you swap its taco or side; Make it a combo offers the default only"], level: 2 });
  }
  // ---- Universal combo links. Every "<item> Combo" whose page lists its groups links the base items it is built on,
  // so each of them offers "Make it a combo". The anchor group is the combo's first non-drink group with an item
  // named like the combo ("3 Crunchy Tacos Combo" -> Crunchy Taco). Every swap in that group is a base item the combo
  // is sold with, so each one links; when the anchor repeats (3 tacos, 2 chalupas), only the swaps named like the combo
  // link, since a Soft Taco in "3 Crunchy Tacos Combo" isn't that taco's combo. An item already linked keeps its link.
  // The combo's other groups become its included items at their defaults; one or two of them with swaps become the
  // side picker and the meal choice, as above. Sauce packets that only come along stay out of the combo, as before.
  const comboLinks = { linked: [], skipped: [] };
  {
    const recordById = new Map(menuItems.map(m => [m.id, m]));
    const tokSet = (s) => new Set(tokens(s).split(" ").filter(Boolean));
    const covers = (a, b) => [...a].every(t => b.has(t));
    const comboTokens = (name) => tokSet(name.replace(/\bcombo\b/i, "").replace(/^\s*\d+\s+/, ""));
    // A swap is named like the combo when its words include all of the combo's ("Grande Toasted Breakfast Burrito
    // Steak" in "Grande Toasted Breakfast Burrito Combo"). The fewer extra words, the closer the match.
    const extraWords = (comboName, swapName) => { const A = comboTokens(comboName), B = tokSet(swapName);
      return A.size && covers(A, B) ? B.size - A.size : null; };
    // A served-with side (the salsa packet that comes with a Cantina taco) isn't counted in the combo, as above.
    const servedWithNames = new Set(items.flatMap(i => (i.addOns ?? []).map(a => tokens(a.name))));
    const isSauce = (r) => { const rec = r && recordById.get(r.itemId); return Boolean(rec && (rec.category === "Sauces" || rec.servingType === "addon" || servedWithNames.has(tokens(rec.name)))); };
    const toOption = (r) => ({ itemId: r.itemId, ...(r.variantId ? { fixedVariantId: r.variantId } : {}) });
    const candidates = new Map();
    for (const combo of items) {
      const page = groupPages[combo.url];
      if (!page || !idOf.has(combo) || !/\bcombo\b/i.test(combo.name)) continue;
      const context = `${combo.name}: combo link`;
      const groups = page.groups.filter(g => !g.drink && !g.sauce)
        .map(g => ({ g, refs: g.swaps.map(w => ({ w, r: optionRef(w, context) })).filter(x => x.r) }))
        .filter(x => x.refs.length && !x.refs.every(y => isSauce(y.r)));
      const ai = groups.findIndex(x => x.g.swaps.some(w => extraWords(combo.name, w[1]) !== null));
      if (ai < 0) { comboLinks.skipped.push(`${combo.name}: no group names its base item`); continue; }
      const sig = (x) => x.g.swaps.map(w => baseCode(w[0])).join(",");
      const anchor = groups[ai], repeated = groups.some((x, i) => i !== ai && sig(x) === sig(anchor));
      const plan = { combo, others: groups.filter((_, i) => i !== ai) };
      for (const { w, r } of anchor.refs) {
        const extra = extraWords(combo.name, w[1]);
        // A repeated anchor (3 tacos, 2 chalupas) links only the item it is named for.
        if (repeated && extra === null) continue;
        const key = `${r.itemId}::${r.variantId ?? ""}`, rank = extra ?? 99;
        const prev = candidates.get(key);
        if (!prev || rank < prev.rank) candidates.set(key, { r, rank, plan });
      }
    }
    const defOf = (x) => (x.refs.find(y => baseCode(y.w[0]) === baseCode(x.g.defBase ?? x.g.defVar?.[0])) ?? x.refs[0]).r;
    const nameOf = (r) => items.find(i => idOf.get(i) === r.itemId)?.name ?? r.itemId;
    const asComp = (r) => ({ itemId: r.itemId, ...(r.variantId ? { variantId: r.variantId } : {}), role: "included-side" });
    for (const { r, plan: { combo, others } } of candidates.values()) {
      const rec = recordById.get(r.itemId);
      if (!rec || rec.bundle || rec.id === idOf.get(combo) || /\bcombo\b/i.test(rec.name)) continue;
      if (r.variantId ? rec.comboConfigByVariantId?.[r.variantId] : rec.comboConfig || rec.comboConfigByVariantId) continue;
      const config = { entreeItemId: rec.id, drinkGroup: drinkGroup(null, combo.url) };
      const def = byItemName.get(tokens(cfg.combos?.defaultDrink ?? ""));
      if (def && config.drinkGroup.options.some(o => o.itemId === idOf.get(def))) config.defaultDrinkId = idOf.get(def);
      const comps = others.flatMap(x => Array(Number(x.g.dq) || 1).fill(x).map(() => ({ x, r: defOf(x) })));
      const pickers = others.filter(x => x.refs.length > 1);
      const mealId = idOf.get(combo), bundleId = `${mealId}-bundle`;
      let rest = comps;
      if (pickers.length && pickers.length <= 2) {
        const [first, second] = pickers;
        config.sideGroup = { required: true, minSelections: 1, maxSelections: 1, options: first.refs.map(y => toOption(y.r)) };
        config.defaultSideId = defOf(first).itemId;
        const firstAt = comps.findIndex(c => c.x === first);
        rest = comps.filter((_, i) => i !== firstAt);
        if (second) {
          const secondAt = rest.findIndex(c => c.x === second);
          const fixed = rest.filter((_, i) => i !== secondAt);
          config.bundleOptions = second.refs.map(({ r: o }) => ({ id: `${bundleId}-${slug(o.name)}`, label: [...fixed.map(c => nameOf(c.r)), o.name].join(" + "), mealItemId: mealId,
            components: [...fixed.map(c => asComp(c.r)), asComp(o)] }));
          config.defaultBundleId = config.bundleOptions.find(o => o.components.at(-1).itemId === defOf(second).itemId)?.id ?? config.bundleOptions[0].id;
          rest = null;
        }
      } else if (pickers.length > 2) gaps.push({ name: `${rec.name}: combo swaps`, reasons: [`${combo.name} lets you swap ${pickers.length} of its items; Make it a combo offers their defaults`], level: 2 });
      if (rest?.length) { config.bundleOptions = [{ id: bundleId, label: rest.map(c => nameOf(c.r)).join(" + "), mealItemId: mealId, components: rest.map(c => asComp(c.r)) }]; config.defaultBundleId = bundleId; }
      if (r.variantId) rec.comboConfigByVariantId = { ...(rec.comboConfigByVariantId ?? {}), [r.variantId]: config };
      else rec.comboConfig = config;
      comboLinks.linked.push(`${rec.name}${r.variantId ? ` (${r.variantId.replace(rec.id + "-", "")})` : ""} -> ${combo.name}`);
    }
    const linkedIds = new Set(menuItems.filter(m => m.comboConfig || m.comboConfigByVariantId).map(m => m.id));
    for (const m of menuItems) if (!linkedIds.has(m.id) && cfg.mainCategories.includes(m.category) && !m.sourceOnly)
      comboLinks.skipped.push(`${m.name}: no combo on the menu is built on it`);
  }
  for (const [itemId, { name, found }] of hiddenParts) {
    menuItems.push({ id: itemId, name, image: "/logo.svg", category: "Bundles", categories: ["Bundles"], servingType: "single",
      sourceOnly: true, nutrition: panel(found.nutrition), defaultOrder: menuItems.length,
      source: source([], { trialKind: "bundle part" }, { method: /^derived/.test(found.from) ? "calculated" : "published", panel: found.from, matchedBy: "bundle part", ...(/^derived/.test(found.from) ? { estimated: true, note: cfg.derivedParts?.[name]?.why } : {}) }) });
    entries.push({ id: itemId, kind: "item", keys: [`name:bundle-part/${norm(name)}/${found.nutrition.calories}`] });
  }
  // Sides that aren't menu items of their own: hidden records the add-on groups point at.
  for (const [itemId, { addOn }] of extraAddons) {
    menuItems.push({ id: itemId, name: addOn.name, image: "/logo.svg", category: "Sauces", categories: ["Sauces"], servingType: "addon",
      addonEligible: true, sourceOnly: true, nutrition: panel(addOn.nutrition), defaultOrder: menuItems.length,
      source: source([], { trialKind: "served-with side" }, { method: "published", panel: addOn.from, matchedBy: "served-with side" }) });
    entries.push({ id: itemId, kind: "item", keys: [`name:sauces/${norm(addOn.name)}`] });
  }
  if (customize.items && !cfg.app.ingredientEdits) gaps.push({ name: `Ingredient edits (${customize.items} items, ${customize.options} options)`, reasons: [`captured with full macros for ${customize.withMacros}; not yet sent to the app's edit screen`], level: 2 });
  if (fillingItems.length) gaps.push({ name: `Ingredient edits: protein swaps on ${fillingItems.length} items with fillings`, reasons: [`each version's own filling has Remove, Easy and Extra; swapping to a filling that isn't a version (beans, potatoes) is not offered: ${fillingItems.join(", ")}`], level: 2 });
  if (proteinMisses.length) gaps.push({ name: `Ingredient edits: no protein edits on ${proteinMisses.length} versions`, reasons: [`that version's item page was not captured: ${proteinMisses.join(", ")}`], level: 2 });
  if (easyHeld.length) gaps.push({ name: `Ingredient edits: "Easy" held on ${easyHeld.length} options`, reasons: [`the item page's Easy is neither half, 0 nor double the regular, so it is held for review: ${easyHeld.join(", ")}`], level: 2 });
  if (easyLeftOut) gaps.push({ name: `Ingredient edits: "Easy" portions (${easyLeftOut} options)`, reasons: [`calculated, not published: the item page lists these Easy portions as 0 or as double the regular, so Easy is half the regular value: ${[...easyOdd].map(([n, c]) => `${n} (${c})`).join(", ")}`], level: 2 });
  if (editSkips.length) gaps.push({ name: `Ingredient edits: ${editSkips.length} items with sizes or fillings`, reasons: [`edits are captured for the default version only, so they are held: ${editSkips.join(", ")}`], level: 2 });
  for (const miss of slotMisses) gaps.push({ name: `${miss.context}: ${miss.option}`, reasons: [`bundle option left out: ${miss.why}`], level: 2 });
  const restaurant = {
    entry: { id: cfg.id, name: `${cfg.name} — Staged Preview`, logo: "/logo.svg", cover: "", menuFile: "lib/restaurantImports/published.json",
      isMacroFriendly: false, nutritionSourceUrl: cfg.app.nutritionPage,
      nutritionSourceAttribution: `${cfg.name} menu, item pages and the nutrition table linked from its website. Ingredient edits (Remove, Easy, Extra, Add) use the calories on each item page, with macros from Taco Bell's Nutrition Calculator. Trial import, not published.`,
      lastUpdated: nut.retrievedAt, description: "Trial import: whole-item nutrition and listed variants. Isolated staged preview; not published." },
    menu: { hasBuildYourOwn: false, items: menuItems, ingredients: ingredientRecords, addonGroups,
      ...(Object.keys(editRules).length ? { customizationRules: { ingredientCategories: editRules } } : {}) },
    registry: { restaurantId: cfg.id, version: 1, entries },
    reviewSha256: createHash("sha256").update(JSON.stringify(result.items)).digest("hex"),
    sampledLocation: { kind: "public_menu", label: cfg.app.storeLabel, locationUrl: cfg.app.storeUrl, menuUrl: cfg.app.storeUrl },
    knownGaps: gaps,
  };
  // The same structural rules the app's checkRuntimeMenu applies to a menu with no builders or ingredients.
  const errors = [];
  const dupes = (label, ids) => ids.forEach((v, i) => ids.indexOf(v) !== i && errors.push(`${label} id "${v}" is used more than once`));
  const okPanel = (p) => ["calories", "protein", "carbs", "totalFat"].every(k => Number.isFinite(p[k])) && Object.entries(p).every(([k, v]) => k === "placeholder" || (Number.isFinite(v) && v >= 0));
  dupes("item", menuItems.map(i => i.id));
  // Calories are always required; a macro may be missing (the app shows a dash), never null or negative.
  const okPartial = (p) => Number.isFinite(p.calories) && Object.entries(p).every(([k, v]) => k === "placeholder" || (Number.isFinite(v) && v >= 0));
  for (const i of menuItems) {
    if (!(cfg.app.showPartial ? okPartial : okPanel)(i.nutrition)) errors.push(`${i.id}: bad nutrition`);
    if (!order.includes(i.category)) errors.push(`${i.id}: category "${i.category}" is not in app.categoryOrder`);
    if (cfg.combos?.category && i.category === cfg.combos.category && i.source.generated.menu.trialKind !== "combo")
      errors.push(`${i.id}: a single item is in ${cfg.combos.category}; give it a categoryOverrides entry`);
    dupes(`${i.id} variant`, (i.variants ?? []).map(v => v.id));
    for (const v of i.variants ?? []) if (!okPanel(v.nutrition)) errors.push(`${v.id}: bad nutrition`);
    if (i.defaultVariantId && !i.variants.some(v => v.id === i.defaultVariantId)) errors.push(`${i.id}: default variant missing`);
  }
  const ids = new Set(menuItems.map(i => i.id));
  for (const i of menuItems) for (const config of [i.comboConfig, ...Object.values(i.comboConfigByVariantId ?? {})].filter(Boolean)) {
    for (const b of config.bundleOptions ?? []) for (const c of [{ itemId: b.mealItemId }, ...b.components]) {
      if (!ids.has(c.itemId)) errors.push(`${i.id}: combo points at missing item ${c.itemId}`);
      const target = menuItems.find(x => x.id === c.itemId);
      if (c.variantId && !target?.variants?.some(v => v.id === c.variantId)) errors.push(`${i.id}: combo points at missing variant ${c.variantId}`);
    }
    for (const o of config.sideGroup?.options ?? []) {
      const target = menuItems.find(x => x.id === o.itemId);
      if (!target) errors.push(`${i.id}: combo side ${o.itemId} missing`);
      if (o.fixedVariantId && !target?.variants?.some(v => v.id === o.fixedVariantId)) errors.push(`${i.id}: combo side variant ${o.fixedVariantId} missing`);
    }
    if (config.defaultSideId && !config.sideGroup?.options.some(o => o.itemId === config.defaultSideId)) errors.push(`${i.id}: default combo side missing`);
    for (const o of config.drinkGroup.options) {
      const target = menuItems.find(x => x.id === o.itemId);
      if (!target) errors.push(`${i.id}: drink ${o.itemId} missing`);
      if (o.fixedVariantId && !target?.variants?.some(v => v.id === o.fixedVariantId)) errors.push(`${i.id}: drink variant ${o.fixedVariantId} missing`);
    }
  }
  for (const i of menuItems) for (const slot of i.bundle?.slots ?? []) {
    for (const o of slot.options) {
      const target = menuItems.find(x => x.id === o.itemId);
      if (!target) errors.push(`${i.id} ${slot.id}: option ${o.itemId} missing`);
      else if (o.variantId && !target.variants?.some(v => v.id === o.variantId)) errors.push(`${i.id} ${slot.id}: variant ${o.variantId} missing`);
      else if (o.variantIds?.some(id => !target.variants?.some(v => v.id === id))) errors.push(`${i.id} ${slot.id}: a listed version is missing`);
    }
    if (slot.kind === "fixed" && slot.options.length !== 1) errors.push(`${i.id} ${slot.id}: a fixed slot needs exactly one option`);
    for (const d of slot.defaultItemIds ?? []) if (!slot.options.some(o => o.itemId === d)) errors.push(`${i.id} ${slot.id}: default ${d} is not an option`);
  }
  dupes("ingredient", ingredientRecords.map(i => i.id));
  const ingredientIdSet = new Set(ingredientRecords.map(i => i.id));
  for (const i of menuItems) for (const id of [...(i.ingredients ?? []), ...(i.customization?.ingredientCategories ?? []).flatMap(c => c.ingredients)])
    if (!ingredientIdSet.has(id)) errors.push(`${i.id}: ingredient ${id} missing`);
  for (const g of ingredientRecords) if (!Number.isFinite(g.nutrition.calories) || Object.values(g.nutrition).some(v => !Number.isFinite(v) || v < 0)) errors.push(`${g.id}: bad ingredient nutrition`);
  for (const [ref, g] of Object.entries(addonGroups)) for (const a of g.itemIds) if (!ids.has(a)) errors.push(`add-on group ${ref}: ${a} missing`);
  if (errors.length) { console.error("App format errors:\n" + errors.join("\n")); process.exit(1); }
  writeFileSync(resolve(dir, "trial/app-preview.json"), JSON.stringify(restaurant, null, 2) + "\n");
  console.log(`bundles: ${menuItems.filter(i => i.bundle).length} (${menuItems.filter(i => i.bundle).map(i => `${i.name}: ${i.bundle.slots.map(sl => sl.kind + (sl.quantity ? "x" + sl.quantity : "") + "/" + sl.options.length).join(" ")}`).join("; ")})`);
  console.log(`ingredient edits: ${editItems} items, ${ingredientRecords.length} ingredient records, ${easyEmitted} easy portions sent, ${easyLeftOut} of them calculated as half, ${fillingItems.length} items with fillings, ${editSkips.length} items held`);
  if (exactTotals.length) console.log(`bundle totals rounded once from unrounded parts: ${exactTotals.join("; ")}`);
  console.log(`add-on groups: ${Object.keys(addonGroups).length}; bundle options left out: ${slotMisses.length}`);
  console.log(`app-preview.json: ${menuItems.length} items (${menuItems.filter(i => !i.sourceOnly).length} shown), ${menuItems.filter(i => i.variants).length} with variants, ${attached.size} items with "Make it a combo", ${gaps.length} known gaps`);
  const linkedBase = menuItems.filter(i => !/\bcombo\b/i.test(i.name) && !i.bundle && (i.comboConfig || Object.keys(i.comboConfigByVariantId ?? {}).length));
  console.log(`combo links: ${linkedBase.length} base items offer "Make it a combo" (${comboLinks.linked.length} added by the combo-page rule)`);
  for (const l of comboLinks.linked) console.log(`  + ${l}`);
  for (const l of comboLinks.skipped) console.log(`  - ${l}`);
  if (process.argv.includes("--stage")) {
    const { stage } = await import("./import-core.mjs");
    console.log(`staged preview now holds: ${stage(restaurant).join(", ")}`);
  }
}
