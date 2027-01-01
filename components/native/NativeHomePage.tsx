"use client";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import HomeHeader from "./home/HomeHeader";
import CurrentOrderCard from "./home/CurrentOrderCard";
import FavoriteRestaurants from "./home/FavoriteRestaurants";
import SavedMealsCarousel from "./home/SavedMealsCarousel";
import PreviousOrdersCarousel from "./home/PreviousOrdersCarousel";
import NativeOnboarding from "./onboarding/NativeOnboarding";

// Sections hide themselves until they have something to show, so a first visit
// starts at Favorites, and a returning one leads with the meal
// in progress and what they ordered before.
export default function NativeHomePage({ restaurants, itemCounts = {} }: {
  restaurants: RestaurantIndexEntry[];
  itemCounts?: Record<string, number>;
}) {
  return (
    <main className="native-dashboard native-nav-page native-status-scrim min-h-[var(--app-viewport-height)] bg-slate-50 pb-6 pl-[calc(18px+var(--safe-area-left))] pr-[calc(18px+var(--safe-area-right))] pt-[calc(var(--safe-area-top)+6px)] text-slate-900 dark:bg-app-background dark:text-slate-50">
      <div className="mx-auto w-full max-w-2xl">
        <HomeHeader />
        <CurrentOrderCard restaurants={restaurants} />
        <FavoriteRestaurants restaurants={restaurants} itemCounts={itemCounts} />
        <SavedMealsCarousel restaurants={restaurants} />
        <PreviousOrdersCarousel restaurants={restaurants} />
      </div>
      <NativeOnboarding restaurants={restaurants} />
    </main>
  );
}
