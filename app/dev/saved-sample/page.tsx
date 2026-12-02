// TEMPORARY: fills the Saved page with sample data for review, because saving
// meals and items and finishing orders are not designed yet. Delete app/dev/ to
// remove. Only renders under `npm run dev:ios`.
import { notFound } from "next/navigation";
import { IS_CAPACITOR_BUILD } from "@/lib/buildTarget";

export default async function SavedSamplePage() {
  if (process.env.NODE_ENV !== "production") {
    if (IS_CAPACITOR_BUILD) {
      const [{ default: SavedSample }, { getRestaurantData }] = await Promise.all([import("./SavedSample"), import("@/lib/restaurants")]);
      const [chipotle, chickfila, mcdonalds] = await Promise.all(["chipotle", "chickfila", "mcdonalds"].map(getRestaurantData));
      const pick = (restaurant: typeof chipotle, word: string) => restaurant?.items.find((item) => item.name.includes(word) && !/\bmeal\b/i.test(item.name)) ?? null;
      return (
        <SavedSample
          menu={{
            fiberBowl: pick(chipotle, "High Fiber Bowl"), lowCalBowl: pick(chipotle, "Low Calorie Bowl"), chicken: pick(chipotle, "Side of Chicken"), steak: pick(chipotle, "Side of Steak"),
            nuggets: pick(chickfila, "Grilled Nuggets"), spicy: pick(chickfila, "Spicy Deluxe"), fries: pick(chickfila, "Waffle Potato Fries"), fruit: pick(chickfila, "Fruit Cup"), kale: pick(chickfila, "Kale Crunch"), egg: pick(chickfila, "Egg White Grill"), sandwich: pick(chickfila, "Grilled Chicken Sandwich"),
            muffin: pick(mcdonalds, "Egg McMuffin"),
          }}
        />
      );
    }
  }
  notFound();
}
