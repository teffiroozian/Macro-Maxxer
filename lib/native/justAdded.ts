// When each restaurant arrived in the app, newest first. Home's "Just added" row
// lists the ones that are live in this build. Add a line when an import lands.
export const JUST_ADDED: { id: string; addedOn: string }[] = [
  { id: "subway", addedOn: "2026-12-07" },
  { id: "panda-express", addedOn: "2026-12-07" },
  { id: "dominos", addedOn: "2026-12-07" },
  { id: "fiveguys", addedOn: "2026-12-06" },
  { id: "canes", addedOn: "2026-12-05" },
  { id: "bk", addedOn: "2026-12-04" },
  { id: "wendys", addedOn: "2026-12-03" },
  { id: "tacobell", addedOn: "2026-12-03" },
];

// "Dec 7", read as a calendar day so time zones can't shift it.
export function formatAddedOn(day: string) {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
