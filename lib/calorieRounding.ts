// Calories are shown the way a nutrition label prints them (21 CFR 101.9): under 5 -> 0, up to 50 -> nearest 5,
// above 50 -> nearest 10. Imported numbers stay exact in the data, so totals are summed exactly and rounded once,
// here, when shown. Display only: sorting, filters, carts and saved meals keep the exact value.
export function roundCalories(value: number): number {
  if (value < 0) return -roundCalories(-value);
  if (value < 5) return 0;
  if (value <= 50) return Math.round(value / 5) * 5;
  return Math.round(value / 10) * 10;
}

// "1,240"; "—" when unknown.
export function formatCalorieNumber(value: number | undefined | null): string {
  return typeof value === "number" && Number.isFinite(value) ? roundCalories(value).toLocaleString("en-US") : "—";
}
