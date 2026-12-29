// One rule everywhere (Tef, 2026-12-23): one letter per size, two only where one would clash (XS, XL, Sh, Tr).
// Kids stays a word: a lone K does not read as a size.
// Short size names for two-to-a-row grid cards, where full names get cut off (Round 10 Z1, Tef 2026-12-14).
// Starbucks prints no official letters; T, G, V, Tr are what baristas say. Unknown names stay as they are.
const LETTERS: Record<string, string> = {
  short: "Sh", tall: "T", grande: "G", venti: "V", trenta: "Tr",
  "extra small": "XS", small: "S", medium: "M", large: "L", "extra large": "XL", regular: "R", kids: "Kids",
};

export function sizeLetters(label: string): string {
  return LETTERS[label.trim().toLowerCase()] ?? label;
}
