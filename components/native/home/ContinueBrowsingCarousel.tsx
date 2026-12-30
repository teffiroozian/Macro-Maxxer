"use client";
import Link from "@/components/native/NativeLink";
import { useRouter } from "next/navigation";
import { openOnArrival } from "@/lib/native/pendingItem";
import { slideForward } from "@/lib/native/pageTransition";
import { ChevronRight } from "lucide-react";
import NativeRestaurantLogo from "@/components/native/restaurants/NativeRestaurantLogo";
import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import { recentRestaurants, type readHistory } from "@/lib/history/browsingHistory";
import { formatRelativeTime } from "@/lib/formatRelativeTime";
import type { SearchIndexEntry } from "@/lib/search/searchIndex";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import { resolveHistoryEntry, topPicks } from "./historyPresentation";
import HistoryItemLink from "./HistoryItemLink";
export default function ContinueBrowsingCarousel({ history, restaurants, index }: {
    history: ReturnType<typeof readHistory>;
    restaurants: RestaurantIndexEntry[];
    index: SearchIndexEntry[];
}) {
    const router = useRouter();
    // The whole card opens the restaurant; an item opens over its menu, so going back lands on the menu (Tef, 2026-12-14).
    const go = (restaurantId: string) => slideForward(() => router.push(`/restaurant/${restaurantId}`));
    const resolvedHistory = { ...history, visits: history.visits.filter(v => restaurants.some(r => r.id === v.restaurantId && !r.isComingSoon)), entries: history.entries.filter(e => resolveHistoryEntry(e, index)) };
    const recent = recentRestaurants(resolvedHistory, 5);
    if (!recent.length)
        return null;
    return (
        <section className="native-home-reveal mt-8">
            <h2 className="flex h-11 items-center px-0.5 text-xl font-bold text-slate-900 dark:text-slate-50">Continue browsing</h2>
            <div className="native-home-carousel" style={{ gap: 12, scrollSnapType: "none" }} aria-label="Recently browsed restaurants">{recent.map(group => {
                const restaurant = restaurants.find(r => r.id === group.restaurantId)!;
                const viewed = group.entries.flatMap(e => resolveHistoryEntry(e, index) ?? []).slice(0, 4);
                // Fill to four with the restaurant's top picks when fewer were viewed.
                const tiles = [...viewed, ...topPicks(restaurant.id, index).filter(p => !viewed.some(v => v.href === p.href))].slice(0, 4);
                return (
                    <article key={restaurant.id} onClick={(event) => { if (!(event.target as HTMLElement).closest("a, button")) go(restaurant.id); }} className="w-[70%] cursor-pointer max-w-[320px] shrink-0 rounded-3xl border border-black/8 bg-white px-4 pb-4 pt-3.5 shadow-elev-2 dark:border-hairline dark:bg-surface-card">
                        <Link href={`/restaurant/${restaurant.id}`} aria-label={`Browse ${restaurant.name}`} className="flex h-11 items-center gap-[11px] active:opacity-80 focus-ring">
                            <NativeRestaurantLogo src={restaurant.logo} size={40} />
                            <span className="min-w-0 flex-1">
                                <span className="font-heading block truncate text-base font-bold leading-5 tracking-[-0.01em]">{restaurant.name}</span>
                                <span className="block text-[13px] leading-[17px] text-slate-500 dark:text-slate-400">{formatRelativeTime(group.lastViewedAt)}</span>
                            </span>
                            <ChevronRight size={18} strokeWidth={2.2} className="text-slate-500 dark:text-slate-400" aria-hidden="true" />
                        </Link>
                        {tiles.length ? (
                            <div className="mt-3.5 grid grid-cols-4 gap-2">{tiles.map(tile => (
                                <HistoryItemLink key={tile.href} entry={tile} label={`View ${tile.name} at ${restaurant.name}`} onOpen={tile.item ? () => { openOnArrival({ restaurantId: restaurant.id, item: tile.item! }); go(restaurant.id); } : undefined} className="min-w-0 active:scale-[.99] focus-ring">
                                    <RestaurantItemImage src={tile.image} alt="" imagePresentation={tile.imagePresentation} fallbackClassName="object-cover" containerClassName="aspect-square overflow-hidden rounded-[16px] bg-slate-100" />
                                    <p className="mt-1.5 truncate text-[12px] font-semibold">{tile.name}</p>
                                </HistoryItemLink>
                            ))}</div>
                        ) : null}
                    </article>
                );
            })}</div>
        </section>
    );
}
