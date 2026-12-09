"use client";
import { useBrowsingHistory } from "@/lib/history/useBrowsingHistory";
import { useMenuItemSearch } from "@/lib/search/useMenuItemSearch";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import ThemeToggle from "@/components/ThemeToggle";
import HomeHeader from "./home/HomeHeader";
import CurrentOrderCard from "./home/CurrentOrderCard";
import FavoriteRestaurants from "./home/FavoriteRestaurants";
import SavedMealsCarousel from "./home/SavedMealsCarousel";
import PreviousOrdersCarousel from "./home/PreviousOrdersCarousel";
import ContinueBrowsingCarousel from "./home/ContinueBrowsingCarousel";
import JustAddedCarousel from "./home/JustAddedCarousel";
import ExploreCarousel from "./home/ExploreCarousel";
import NativeOnboarding from "./onboarding/NativeOnboarding";

// Sections hide themselves until they have something to show, so a first visit
// reads Favorites, Just added, Explore, and a returning one leads with the meal
// in progress and what they ordered before.
export default function NativeHomePage({ restaurants, itemCounts = {} }: {
  restaurants: RestaurantIndexEntry[];
  itemCounts?: Record<string, number>;
}) {
  const history = useBrowsingHistory();
  const browsed = history.entries.length > 0 || history.visits.length > 0;
  const { searchIndex } = useMenuItemSearch("", { enabled: browsed });
  return (
    <main className="native-dashboard native-nav-page native-status-scrim min-h-[var(--app-viewport-height)] bg-slate-50 pb-6 pl-[calc(18px+var(--safe-area-left))] pr-[calc(18px+var(--safe-area-right))] pt-[calc(var(--safe-area-top)+6px)] text-slate-900 dark:bg-app-background dark:text-slate-50">
      <div className="mx-auto w-full max-w-2xl">
        <HomeHeader />
        <CurrentOrderCard restaurants={restaurants} />
        <FavoriteRestaurants restaurants={restaurants} itemCounts={itemCounts} />
        <SavedMealsCarousel restaurants={restaurants} />
        <PreviousOrdersCarousel restaurants={restaurants} />
        {/* Wait for item data, or late cards shift the scroll-snapped row. */}
        {!browsed || searchIndex ? <ContinueBrowsingCarousel history={history} restaurants={restaurants} index={searchIndex ?? []} /> : null}
        <JustAddedCarousel restaurants={restaurants} />
        <ExploreCarousel restaurants={restaurants} />
        <div className="mt-8 flex justify-center"><ThemeToggle /></div>
      </div>
      <NativeOnboarding restaurants={restaurants} />
    </main>
  );
}
