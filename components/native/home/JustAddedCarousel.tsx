"use client";
import Link from "@/components/native/NativeLink";
import NativeRestaurantLogo from "@/components/native/restaurants/NativeRestaurantLogo";
import { brandCoverColor, isLightCover } from "@/lib/native/brandColors";
import { formatAddedOn, JUST_ADDED } from "@/lib/native/justAdded";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import CarouselDots, { useCarouselPage } from "./CarouselDots";

// New restaurants as big brand-color cards: logo in the middle, name and the
// day it arrived. Brands don't license menu photos for apps, so no photography.
export default function JustAddedCarousel({ restaurants }: { restaurants: RestaurantIndexEntry[] }) {
  const cards = JUST_ADDED.flatMap(({ id, addedOn }) => {
    const restaurant = restaurants.find((r) => r.id === id && !r.isComingSoon);
    return restaurant ? [{ restaurant, addedOn }] : [];
  }).slice(0, 6);
  const dots = useCarouselPage();
  if (!cards.length) return null;
  return (
    <section className="mt-8">
      <h2 className="flex h-11 items-center px-0.5 text-xl font-bold text-slate-900 dark:text-slate-50">Just added</h2>
      <div className="native-home-carousel" aria-label="Restaurants just added" onScroll={dots.onScroll}>
        {cards.map(({ restaurant, addedOn }) => {
          const color = brandCoverColor(restaurant.id, restaurant.coverColor);
          const light = isLightCover(color);
          return (
            <Link key={restaurant.id} href={`/restaurant/${restaurant.id}`} style={{ background: `linear-gradient(160deg, ${color}, ${color}d9)` }} className={`relative h-[190px] w-[70%] max-w-[320px] shrink-0 snap-start overflow-hidden rounded-3xl shadow-elev-2 active:scale-[.99] motion-reduce:active:scale-100 focus-ring ${light ? "text-slate-900 dark:text-slate-50" : "text-white"}`}>
              <span className="absolute inset-0 flex items-center justify-center pb-[34px]"><span className="flex rounded-full shadow-[0_4px_14px_rgba(0,0,0,.2)]"><NativeRestaurantLogo src={restaurant.logo} size={76} /></span></span>
              {light ? null : <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/45 to-transparent to-50%" />}
              <span className={`absolute right-3 top-3 rounded-full px-2.5 py-[5px] text-xs font-bold backdrop-blur-md ${light ? "bg-black/10" : "bg-white/20"}`}>{formatAddedOn(addedOn)}</span>
              <span className="absolute bottom-3.5 left-4 right-4 truncate text-lg font-bold">{restaurant.name}</span>
            </Link>
          );
        })}
      </div>
      <CarouselDots count={cards.length} page={dots.page} />
    </section>
  );
}
