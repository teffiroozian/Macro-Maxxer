// In-app forms (Profile > Request a restaurant / Send feedback). Shared by the
// sheets that send them and the website route that stores them
// (app/api/feedback/route.ts), so both check the same limits.
//
// Privacy: only what the person types is sent. No name, email, device id,
// location or IP address is added or stored (see app/privacy/page.tsx).

export const LOCATION_COUNTS = ["1", "2-10", "11-100", "100+", "Not sure"] as const;
export const FEEDBACK_TOPICS = ["Bug", "Nutrition looks off", "Idea", "Other"] as const;

export type RestaurantRequest = {
  kind: "restaurant";
  name: string;
  city: string;
  state: string;
  link?: string;
  locations?: (typeof LOCATION_COUNTS)[number];
};
export type FeedbackMessage = {
  kind: "feedback";
  topic: (typeof FEEDBACK_TOPICS)[number];
  message: string;
};
export type Submission = RestaurantRequest | FeedbackMessage;

export const LIMITS = { name: 80, city: 60, state: 40, link: 200, message: 2000 } as const;

// The app is a static export with no server of its own, so it posts to the
// website. The dev server answers on its own origin.
export const FEEDBACK_ENDPOINT = process.env.NODE_ENV === "production"
  ? "https://www.macromaxxer.com/api/feedback"
  : "/api/feedback";

const text = (value: unknown, max: number) => typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";

// Returns the cleaned submission, or null when a required field is missing.
export function cleanSubmission(input: unknown): Submission | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Record<string, unknown>;
  if (raw.kind === "restaurant") {
    const name = text(raw.name, LIMITS.name);
    const city = text(raw.city, LIMITS.city);
    const state = text(raw.state, LIMITS.state);
    if (!name || !city || !state) return null;
    const link = text(raw.link, LIMITS.link);
    const locations = LOCATION_COUNTS.find((count) => count === raw.locations);
    return { kind: "restaurant", name, city, state, ...(link ? { link } : {}), ...(locations ? { locations } : {}) };
  }
  if (raw.kind === "feedback") {
    const topic = FEEDBACK_TOPICS.find((t) => t === raw.topic) ?? "Other";
    // Keep line breaks in a message; only trim it.
    const message = typeof raw.message === "string" ? raw.message.trim().slice(0, LIMITS.message) : "";
    if (!message) return null;
    return { kind: "feedback", topic, message };
  }
  return null;
}

export async function sendSubmission(submission: Submission): Promise<boolean> {
  try {
    const response = await fetch(FEEDBACK_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(submission),
    });
    return response.ok;
  } catch {
    return false;
  }
}

// "chick fil a" finds Chick-fil-A: letters and digits only, lower case.
export const restaurantKey = (name: string) => name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");
