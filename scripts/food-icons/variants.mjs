// Variants of shared foods (spicy vs crispy vs grilled, diced vs slivered onion...)
// and the sauce cards. Keys are dotted, general to specific: lib/foodIcons.ts falls
// back one level at a time ("chicken.nugget.spicy" -> "chicken.nugget") when a key
// has no drawing, and adds a prep word ("spicy", "diced") when a child key exists.
import { ICONS, shade, c, e, p, s, r, EDGE, LEAF } from "./icons.mjs";

const flecks = (pts, cols = ["#B3261E", "#8E1B10"]) => pts.map(([x, y], i) => r(x, y, 2.4, 1.2, 0.6, cols[i % 2], ` transform="rotate(${i * 37} ${x} ${y})"`)).join("");
const FILLET = "M8 27Q5 20 11 15Q15 9 23 11Q30 8 36 13Q43 17 41 25Q43 32 36 35Q30 40 22 38Q13 39 10 33Q6 31 8 27Z";
const BUMPS = [[16, 19], [25, 16], [33, 20], [20, 28], [30, 29], [14, 30], [37, 27]];
const NUG = [["M6 30Q4 22 11 21Q16 17 21 22Q26 25 23 32Q20 38 13 37Q7 36 6 30Z", 13, 28], ["M22 19Q21 11 29 10Q37 9 40 16Q43 24 35 26Q26 28 22 19Z", 31, 17], ["M25 34Q26 27 33 28Q41 29 41 35Q40 41 33 41Q25 41 25 34Z", 33, 34]];
const nuggets = (cols, mark) => NUG.map(([d, x, y], i) => p(d, cols[i]) + mark(x, y)).join("");
const CHUNKS = [[10, 24], [20, 18], [29, 24], [16, 32], [27, 33], [34, 15], [37, 30]];
const chunks = (cols, extra = () => "") => CHUNKS.map(([x, y], i) => r(x, y, 9, 8, 2, cols[i % cols.length], ` transform="rotate(${i * 23 - 20} ${x + 4.5} ${y + 4})"`) + extra(x, y, i)).join("");
const STRANDS = ["M8 16Q20 10 34 16", "M10 22Q24 17 40 23", "M7 29Q20 25 33 30", "M12 35Q26 31 41 36", "M16 41Q26 38 34 41", "M22 12Q32 9 40 12"];
const strands = (cols, w) => STRANDS.map((d, i) => s(d, cols[i % cols.length], w)).join("");
const PULLED = (a, b, c2, hi) => s("M8 30Q14 22 20 28T32 26T40 30", a, 4) + s("M10 37Q17 31 24 36T38 35", b, 4) + s("M12 21Q18 15 25 20T38 19", c2, 4) + s("M18 26L22 22M30 32L33 29", hi, 2);
const rings = (col, inner, seeds) => [[16, 18], [31, 20], [22, 33]].map(([x, y]) => c(x, y, 9, col) + c(x, y, 6.8, inner) + [[0, -3], [2.6, 1.5], [-2.6, 1.5]].map(([dx, dy]) => c(x + dx, y + dy, 1.3, seeds)).join("")).join("");
const SLICE = "M7 13H41V29Q41 33 38 32Q36 31 36 35Q36 40 32.5 39.5Q30 39 30 35V33H7Z";
const DOME = (fill, base) => p("M6 30Q6 12 24 12Q42 12 42 30Z", fill) + r(6, 30, 36, 6, 3, base);
const shreds = (cols) => ["M8 14L20 18", "M24 10L38 16", "M10 22L24 26", "M28 20L40 26", "M6 31L18 35", "M22 30L36 34", "M12 40L26 42", "M30 38L41 40", "M16 12L14 22", "M34 28L30 36"].map((d, i) => s(d, cols[i % 2], 3)).join("");

export const VARIANTS = {
  // ---------- chicken: grilled = char lines, crispy = breading bumps, spicy = orange-red + flecks ----------
  "chicken.crispy.spicy": p(FILLET, "#D9622B") + BUMPS.map(([x, y]) => c(x, y, 2.2, "#EE8A4E")).join("") + flecks([[14, 24], [22, 14], [29, 23], [35, 30], [19, 33], [27, 34], [33, 15]]),
  "chicken.nugget.grilled": nuggets(["#E6B77A", "#EBC28A", "#DDAA6A"], (x, y) => s(`M${x - 4} ${y - 2}L${x + 2} ${y + 4}M${x} ${y - 4}L${x + 5} ${y + 1}`, "#A86E34", 1.8)),
  "chicken.nugget.spicy": nuggets(["#D9622B", "#E0743A", "#CF5A24"], (x, y) => c(x, y, 1.6, "#EE8A4E") + r(x + 2, y + 2, 2.4, 1.2, 0.6, "#9C2316")),
  "chicken.tender.spicy": ICONS["chicken.tender"].replace(/#E3A44A/g, "#E0743A").replace(/#D08A2A/g, "#D9622B").replace(/#EDB056/g, "#EE8A4E") + flecks([[20, 21], [30, 22], [22, 35], [32, 36]]),
  "chicken.chopped": chunks(["#E6B77A", "#D8A363"], (x, y) => s(`M${x + 2} ${y + 2}L${x + 6} ${y + 6}`, "#A86E34", 1.4)),
  "chicken.al-pastor": chunks(["#C4462A", "#D9622B"]) + r(22, 27, 5, 4, 1, "#F6C93A") + r(32, 22, 4, 4, 1, "#F6C93A"),
  "chicken.glazed": chunks(["#A85A22", "#8E4A1A"], (x, y) => e(x + 3, y + 2.5, 2.4, 1.2, "#F3C27A")),
  "chicken.shredded": PULLED("#E6B77A", "#D8A363", "#EBC28A", "#F6DDB2"),
  // ---------- other proteins ----------
  "fish.fillet": r(8, 12, 32, 24, 6, "#E3B062") + [[14, 18], [22, 16], [31, 18], [17, 27], [27, 25], [34, 30], [12, 31], [24, 32]].map(([x, y]) => c(x, y, 1.8, "#F0CB86")).join("") + p("M30 36L40 36L40 30Z", "#F4EBD2"),
  "pork.carnitas": PULLED("#B9773E", "#9A5E2E", "#C98A4E", "#E0B07A"),
  "beef.barbacoa": PULLED("#6E3420", "#58291A", "#7E3E26", "#A0553A"),
  "patty.quarter": e(24, 31, 18, 9, "#4E2C1A") + r(6, 22, 36, 9, 0, "#5E3620") + e(24, 22, 18, 8.5, "#8A5636") + s("M14 20L20 25M21 18L28 25M29 18L34 23", "#5E3620", 2.2),
  "bacon.crumbles": [[10, 28], [17, 20], [24, 30], [31, 22], [36, 32], [20, 37], [28, 14], [13, 36]].map(([x, y], i) => p(`M${x} ${y}l5 -2l2 4l-5 3z`, i % 2 ? "#C0503A" : "#9E3B28") + c(x + 3, y + 1, 0.9, "#F4B9A2")).join(""),
  "egg.folded": r(7, 14, 34, 20, 8, "#F7D35A") + r(7, 14, 34, 6, 3, "#FBE48E") + s("M12 27Q24 30 36 27", "#E8B830", 1.6),
  "egg.sliced": [[15, 24], [33, 24]].map(([x, y]) => e(x, y, 10, 13, "#FBF8F0", ' stroke="#E6DCC4" stroke-width="1.5"') + c(x, y + 1, 5.5, "#F5B427")).join(""),
  "egg.white": p("M9 25Q6 15 16 12Q22 6 31 10Q42 11 41 22Q44 32 35 36Q27 42 18 38Q8 36 9 25Z", "#FBF8F0", ' stroke="#E6DCC4" stroke-width="1.5"') + e(22, 21, 6, 3, "#FFFFFF"),
  // ---------- onions: shape = cut, color = cooking ----------
  "onion.diced": [[10, 14], [19, 11], [29, 13], [36, 20], [13, 23], [23, 21], [31, 26], [9, 32], [18, 30], [27, 34], [36, 33], [21, 39]].map(([x, y], i) => r(x, y, 6, 6, 1.4, i % 3 ? "#F7F1F7" : "#EEDDF0", ` stroke="#C9A3CF" stroke-width="1" transform="rotate(${i * 17} ${x + 3} ${y + 3})"`)).join(""),
  "onion.slivered": strands(["#E3CBE6", "#F1E3F2"], 2.4),
  "onion.grilled": strands(["#B9773E", "#8E5328", "#C98A4E"], 3.2) + c(20, 24, 1.2, "#5E3418") + c(30, 32, 1.2, "#5E3418"),
  "onion.pickled": strands(["#D9488A", "#F08AB8"], 2.8),
  "onion.green": [[10, 30], [18, 24], [26, 32], [33, 22], [14, 38], [30, 38], [22, 16], [38, 32]].map(([x, y], i) => c(x, y, 3.6, i % 2 ? "#5FA83A" : "#7CC144") + c(x, y, 1.6, "#E3F2D9")).join(""),
  // ---------- peppers ----------
  "pepper.jalapeno.sliced": rings("#2E7D32", "#B6D98A", "#F4F1D8"),
  "pepper.banana": rings("#E8C33A", "#F7E08A", "#FBF3C9"),
  "pepper.green": [[8, 20, -20], [24, 14, 15], [16, 32, 30], [30, 30, -10]].map(([x, y, a]) => p(`M${x} ${y}q7 -7 14 0`, "none", ` stroke="#3E8E41" stroke-width="5" stroke-linecap="round" transform="rotate(${a} ${x + 7} ${y})"`)).join(""),
  "pepper.bell.crispy": [[8, 18, "#E0A040"], [14, 28, "#D7263D"], [22, 14, "#E0A040"], [26, 26, "#C9822A"], [30, 34, "#D7263D"]].map(([x, y, f], i) => r(x, y, 14, 5, 2.5, f, ` transform="rotate(${i * 21 - 25} ${x + 7} ${y + 2.5})"`)).join(""),
  // ---------- greens ----------
  "lettuce.shredded": shreds(["#C4E08A", "#9CCC5A"]),
  "lettuce.romaine": p("M14 42Q6 26 14 10Q20 4 24 6Q28 4 34 10Q42 26 34 42Z", "#5E9E34") + p("M17 40Q11 26 17 13Q24 8 31 13Q37 26 31 40Z", "#8CC152") + s("M24 41V10", "#E3F2D9", 2.2),
  "lettuce.arugula": [[14, 28, -30], [24, 22, 0], [34, 28, 30], [24, 34, 0]].map(([x, y, a]) => p(`M${x} ${y + 12}Q${x - 7} ${y} ${x - 3} ${y - 8}Q${x} ${y - 4} ${x + 3} ${y - 8}Q${x + 7} ${y} ${x} ${y + 12}Z`, "#4C8B2B", ` transform="rotate(${a} ${x} ${y})"`)).join(""),
  "lettuce.wrap": LEAF("#9CCC5A", "#5E9A2E") + r(14, 20, 20, 8, 4, "#D8902F", ' opacity="0.9"'),
  "cabbage.slaw": p("M6 22H42Q41 36 30 39H18Q7 36 6 22Z", "#E9E4DA", EDGE) + e(24, 22, 18, 5, "#F4F1E4") + s("M12 21L20 23M22 19L30 22M28 23L36 21M16 23L24 21", "#9CCC5A", 1.8) + s("M14 20L22 19M30 20L34 23", "#B48ACB", 1.8) + s("M19 22L25 23", "#F28C28", 1.6),
  // ---------- cheese ----------
  "cheese.pepper-jack": p(SLICE, "#F6EDCF") + r(7, 13, 34, 4, 0, "#FBF5E3") + [[15, 22], [25, 26], [33, 20], [18, 29], [28, 19], [35, 27], [12, 27]].map(([x, y], i) => c(x, y, 1.3, i % 2 ? "#D7263D" : "#3E8E41")).join(""),
  "cheese.colby-jack": p(SLICE, "#F6EDCF") + p("M7 13H18Q24 20 16 26Q10 30 7 33Z", "#F2A62B") + p("M24 13H33Q30 22 36 27Q40 30 41 29V24Q34 22 37 13Z", "#F2A62B"),
  "cheese.parmesan": [[8, 30, 20], [18, 18, -15], [24, 32, 10], [30, 20, -30], [12, 22, 35]].map(([x, y, a]) => p(`M${x} ${y}l12 -3l3 4l-12 3z`, "#F3E6BE", ` stroke="#E0CE96" stroke-width="1" transform="rotate(${a} ${x + 6} ${y})"`)).join(""),
  "cheese.blue": [[12, 32, 7], [21, 28, 6], [30, 33, 7], [25, 20, 6], [35, 24, 5], [16, 22, 5]].map(([x, y, sz], i) => r(x - sz / 2, y - sz / 2, sz, sz, 1.5, "#F7F5EE", `${EDGE} transform="rotate(${i * 17} ${x} ${y})"`) + c(x, y, 1.1, "#4E6E9A")).join(""),
  "cheese.feta": [[12, 32, 8], [22, 28, 8], [32, 33, 8], [26, 18, 8], [36, 22, 7], [15, 21, 7]].map(([x, y, sz], i) => r(x - sz / 2, y - sz / 2, sz, sz, 1, "#FFFFFF", `${EDGE} transform="rotate(${i * 11} ${x} ${y})"`)).join(""),
  // ---------- bread ----------
  "bun.sesame": DOME("#E0A050", "#F0CF94") + [[13, 22], [19, 16], [26, 15], [31, 18], [36, 24], [18, 24], [28, 22], [23, 27], [33, 28], [14, 28]].map(([x, y], i) => e(x, y, 1.5, 0.8, "#FBF3DC", ` transform="rotate(${i * 31} ${x} ${y})"`)).join(""),
  "bun.brioche": DOME("#B9652A", "#F0CF94") + e(18, 18, 6, 2.5, "#D88A4A"),
  "bun.potato": DOME("#E8B85A", "#F6DC9C") + e(18, 18, 6, 2.5, "#F2CF7E"),
  "muffin.english": r(8, 15, 32, 9, 4, "#F2E3C6") + r(8, 24, 32, 9, 4, "#E8D2A8") + [[12, 17], [20, 18], [30, 17], [36, 19], [15, 30], [26, 31], [34, 29]].map(([x, y]) => c(x, y, 1, "#C9A77A")).join(""),
  // ---------- toppings ----------
  "tomato.grape": [[16, 20], [30, 18], [22, 32], [35, 31]].map(([x, y]) => e(x, y, 7, 6, "#D93A2B") + e(x - 2, y - 2, 2, 1.2, "#F07A6A")).join("") + s("M30 12V9", "#5E9A2E", 2),
  "corn.roasted": [[10, 14], [18, 12], [26, 14], [34, 12], [14, 21], [22, 20], [30, 21], [38, 20], [10, 28], [18, 28], [26, 29], [34, 28], [14, 35], [22, 36], [30, 35]].map(([x, y], i) => r(x, y, 5, 5, 1.6, i % 4 === 1 ? "#B9772A" : "#F2BF3A")).join(""),
  "beans.corn": [[10, 16], [24, 12], [34, 20], [14, 32], [28, 30]].map(([x, y]) => e(x, y, 3.6, 2.4, "#2E2224")).join("") + [[18, 20], [30, 14], [22, 26], [36, 30], [10, 24], [20, 36], [32, 38]].map(([x, y]) => r(x, y, 4.5, 4.5, 1.4, "#F2BF3A")).join(""),
  "pickles.relish": p("M6 22H42Q41 36 30 39H18Q7 36 6 22Z", "#E9E4DA", EDGE) + e(24, 22, 18, 5, "#7FA83A") + [[14, 21], [20, 23], [26, 20], [32, 22], [18, 20], [29, 23.5]].map(([x, y]) => r(x, y, 2.4, 2.4, 0.6, "#B8D46A")).join(""),
  "seeds.pepitas": [[12, 18, 20], [22, 14, -10], [32, 18, 40], [16, 30, -30], [27, 28, 10], [36, 32, -20], [22, 38, 30]].map(([x, y, a]) => e(x, y, 5, 2.8, "#6E9B3A", ` transform="rotate(${a} ${x} ${y})"`)).join(""),
  granola: [[10, 26, 6, "#C98A4E"], [20, 20, 5, "#B9773E"], [30, 26, 6, "#D99A55"], [16, 34, 5, "#B9773E"], [27, 36, 5, "#C98A4E"], [37, 32, 4, "#D99A55"]].map(([x, y, rr, f]) => c(x, y, rr, f)).join("") + c(24, 28, 1.5, "#6B3E26") + c(34, 21, 1.5, "#6B3E26"),
  "fruit.strawberry": p("M24 42Q10 30 12 20Q14 12 24 14Q34 12 36 20Q38 30 24 42Z", "#D7263D") + p("M16 13Q24 6 32 13Q28 16 24 14Q20 16 16 13Z", "#4C9A2A") + [[19, 22], [27, 21], [23, 28], [17, 30], [30, 29], [24, 35]].map(([x, y]) => e(x, y, 0.8, 1.3, "#FBE08A")).join(""),
  "fruit.blueberry": [[16, 28], [30, 30], [23, 18], [34, 18], [22, 37]].map(([x, y]) => c(x, y, 7, "#3B4FA0") + c(x, y - 1, 1.6, "#1E2A66") + e(x - 3, y - 3, 1.6, 1, "#6A7DC9")).join(""),
};

// ---------- sauces: a name card in the sauce's family color, and a clear dish of the sauce ----------
const lum = (h) => { const n = parseInt(h.slice(1), 16); const ch = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]; };
// Near-white sauces (mayo, ranch, sour cream) need a card that isn't the sauce color.
const pale = (h) => { const n = parseInt(h.slice(1), 16); const ch = [n >> 16, (n >> 8) & 255, n & 255]; return lum(h) > 0.6 && (Math.max(...ch) - Math.min(...ch)) / 255 < 0.35; };
const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/'/g, "&#39;");
// 48x48 like every icon: card behind (right), dish in front (left).
export function sauceCard(label, sauce, card) {
  const bg = card ?? (pale(sauce) ? "#6B5B4B" : lum(sauce) > 0.3 ? shade(sauce, -0.12) : shade(sauce, -0.22));
  const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const ink = contrast(lum(bg), 1) >= contrast(lum(bg), lum("#1F1C18")) ? "#FFFFFF" : "#1F1C18";
  const lines = label.split("\n");
  const longest = Math.max(...lines.map((t) => t.length));
  const fs = longest > 10 ? 5.2 : longest > 8 ? 5.8 : longest > 6 ? 6.6 : 7.4;
  const y0 = lines.length === 1 ? 19.5 : lines.length === 2 ? 16.5 : 14;
  const text = lines.map((t, i) => `<text x="30.5" y="${(y0 + i * (fs + 0.8)).toFixed(1)}" text-anchor="middle" font-family="Inter,-apple-system,Helvetica,Arial,sans-serif" font-weight="800" font-size="${fs}" fill="${ink}">${esc(t)}</text>`).join("");
  return r(15, 4, 31, 34, 3.5, bg) + text
    + p("M2.5 32Q3 43 16 44Q29 43 29.5 32Z", "#FFFFFF", ' opacity="0.3"')
    + p("M4 33Q5 41.5 16 42.5Q27 41.5 28 33Z", sauce)
    + e(16, 33, 12, 2.6, shade(sauce, 0.18))
    + e(16, 32, 13.5, 3.5, "none", ' stroke="#FFFFFF" stroke-opacity="0.75" stroke-width="1"')
    + s("M6 36Q8 40 12 41", "#FFFFFF", 1, ' opacity="0.55"');
}

// key -> [card label (\n = line break), sauce color, card color (omit: darker sauce color)].
// Pale sauces get a standard card so the white dish shows (Ranch is green).
const CREAM = "#2E5E8C";
export const SAUCES = {
  generic: ["Sauce", "#C9A27E"],
  ketchup: ["Ketchup", "#C1271B", "#B3261E"],
  mustard: ["Mustard", "#E9B820"],
  mayo: ["Mayo", "#F3ECCF", CREAM],
  bbq: ["BBQ", "#5E2412"],
  "bbq.honey": ["Honey\nBBQ", "#6A2B17"],
  ranch: ["Ranch", "#F2EEE2", "#3F7D4A"],
  "ranch.avocado": ["Avocado\nRanch", "#C9D79A", "#3F7D4A"],
  "ranch.spicy": ["Spicy\nRanch", "#E9A27A", "#3F7D4A"],
  "honey-mustard": ["Honey\nMustard", "#E0B13E"],
  buffalo: ["Buffalo", "#D9541E"],
  hot: ["Hot\nSauce", "#B3261E"],
  sriracha: ["Sriracha", "#D2452A"],
  "sweet-sour": ["Sweet &\nSour", "#E8892C"],
  polynesian: ["Poly-\nnesian", "#E46A2E"],
  "sweet-chili": ["Sweet\nChili", "#E2513C"],
  tartar: ["Tartar", "#EDE6C8", CREAM],
  marinara: ["Marinara", "#B8322A"],
  salsa: ["Salsa", "#C4432C"],
  picante: ["Picante", "#B5381F"],
  red: ["Red\nSauce", "#A5301F"],
  pizza: ["Pizza\nSauce", "#B8322A"],
  green: ["Green\nSauce", "#6DA83E"],
  "avocado-verde": ["Avocado\nVerde", "#8DB04A"],
  "cilantro-lime": ["Cilantro\nLime", "#C9D9A0", "#4E8A35"],
  skhug: ["Skhug", "#3F7A2A"],
  "tomatillo-green": ["Tomatillo\nGreen", "#7C9A3A"],
  "tomatillo-red": ["Tomatillo\nRed", "#9E2A16"],
  cheese: ["Cheese\nSauce", "#F3B31B", "#C77F00"],
  "cheese.queso-blanco": ["Queso\nBlanco", "#F4EBCB", "#8A6D3B"],
  "cheese.swiss": ["Swiss\nCheese", "#F1E2A8", "#8A6D3B"],
  "sour-cream": ["Sour\nCream", "#FBFAF5", CREAM],
  "sour-cream.supreme": ["Supreme", "#F6EFE6", CREAM],
  "spicy-mayo": ["Spicy\nMayo", "#EE8A4E"],
  "creamy-jalapeno": ["Creamy\nJalapeño", "#E7C48A", "#3E7A2C"],
  "creamy-spicy": ["Creamy\nSpicy", "#EE9A5E"],
  royal: ["Royal\nSauce", "#F0C79A", "#8A5A3A"],
  zesty: ["Zesty", "#EE8A4E"],
  "spicy-glaze": ["Spicy\nGlaze", "#C2361E"],
  "spicy-pepper": ["Spicy\nPepper", "#E06A2C"],
  "big-mac": ["Big Mac\nSauce", "#F0B58A", "#B4572A"],
  a1: ["A.1.", "#4A1E12"],
  canes: ["Cane's\nSauce", "#E9A46A", "#B8562A"],
  "chick-fil-a": ["Chick-fil-A\nSauce", "#E5A35A", "#B4642A"],
  signature: ["Signature\nSauce", "#E9A26A", "#A8562A"],
  caesar: ["Caesar", "#EFE4C2", "#6B5B4B"],
  "creamy-salsa": ["Creamy\nSalsa", "#EBAE7E"],
  garlic: ["Garlic", "#F1EAD2", "#6B5B4B"],
  goddess: ["Greek\nGoddess", "#C9D79A", "#4E8A35"],
  gravy: ["Gravy", "#D8CCB0", "#7A6A50"],
  harissa: ["Harissa", "#A3261E"],
  "harissa.vinaigrette": ["Hot\nHarissa", "#B5381F"],
  tahini: ["Tahini", "#D9C29A", "#7A6A50"],
  tzatziki: ["Tzatziki", "#E4EEDA", "#4E7A5A"],
  "yogurt-dill": ["Yogurt\nDill", "#E9F0DE", "#4E7A5A"],
  vinaigrette: ["Vinai-\ngrette", "#C98B2E"],
  "vinaigrette.balsamic": ["Balsamic", "#5A2A1E"],
  "vinaigrette.greek": ["Greek", "#D9B25A"],
  "vinaigrette.italian": ["Italian", "#E0A64A"],
  "vinaigrette.pomegranate": ["Pome-\ngranate", "#9E1F3A"],
  "vinaigrette.apple-cider": ["Apple\nCider", "#D6953A"],
  "creamy-dressing": ["Dressing", "#EFE4C2", "#6B5B4B"],
};
