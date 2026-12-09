import Link from "@/components/native/NativeLink";
import NativeRestaurantLogo from "@/components/native/restaurants/NativeRestaurantLogo";
import { sortRestaurants } from "@/lib/native/restaurantDirectory";
import type { RestaurantIndexEntry } from "@/types/restaurant";

// Every restaurant as a logo-and-name chip, in two rows that scroll together
// freely (no snapping). The second row is nudged right so the chips stagger.
export default function ExploreCarousel({ restaurants }: { restaurants: RestaurantIndexEntry[] }) {
  const live = sortRestaurants(restaurants.filter((r) => !r.isComingSoon));
  if (!live.length) return null;
  const rows = [live.filter((_, i) => i % 2 === 0), live.filter((_, i) => i % 2 === 1)];
  return (
    <section className="mt-5">
      <h2 className="flex h-11 items-center px-0.5 text-xl font-bold text-slate-900 dark:text-slate-50">Explore restaurants</h2>
      <div className="-mx-[18px] overflow-x-auto px-[18px] pb-2.5 pt-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="All restaurants">
        <div className="inline-flex flex-col gap-2 pr-[18px]">
          {rows.map((row, index) => (
            <div key={index} className={`flex gap-2 ${index ? "pl-[22px]" : ""}`}>
              {row.map((r) => (
                <Link key={r.id} href={`/restaurant/${r.id}`} className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-black/8 bg-white pl-[5px] pr-3.5 shadow-elev-2 active:bg-slate-50 focus-ring dark:border-hairline dark:bg-surface-card dark:active:bg-surface-hover">
                  <NativeRestaurantLogo src={r.logo} size={30} />
                  <span className="text-sm font-semibold">{r.name}</span>
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
