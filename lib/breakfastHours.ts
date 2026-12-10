// Chain-wide breakfast hours, only where the restaurant's official site states
// them for every location. Never guess: a restaurant missing here keeps its
// Breakfast section where it is.
//
// Chick-fil-A: not listed. chick-fil-a.com (customer-support FAQ and
// /menu/breakfast, checked 2026-12-05) gives no chain-wide breakfast time.
export type BreakfastHours = {
  // Local 24h times, "HH:MM". Breakfast is served from start until end.
  start: string;
  end: string;
  source: string;
};

export const BREAKFAST_HOURS: Record<string, BreakfastHours> = {};

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

// True when the restaurant has official hours and `now` (device local time) is outside them.
export function isOutsideBreakfastHours(hours: BreakfastHours | undefined, now: Date = new Date()): boolean {
  if (!hours) return false;
  const t = now.getHours() * 60 + now.getMinutes();
  return t < minutes(hours.start) || t >= minutes(hours.end);
}
