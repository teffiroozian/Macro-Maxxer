"use client";
import { useCallback, useState, type UIEvent } from "react";

// Which card a snapping carousel is on, for the dots under it.
export function useCarouselPage(gap = 10) {
  const [page, setPage] = useState(0);
  const onScroll = useCallback((event: UIEvent<HTMLElement>) => {
    const el = event.currentTarget;
    const card = el.firstElementChild as HTMLElement | null;
    if (!card) return;
    // The last card can't scroll to the start, so reaching the end means the last page.
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    setPage(end ? el.children.length - 1 : Math.round(el.scrollLeft / (card.offsetWidth + gap)));
  }, [gap]);
  return { page, onScroll };
}

export default function CarouselDots({ count, page }: { count: number; page: number }) {
  if (count < 2) return null;
  return (
    <div className="mt-2 flex justify-center gap-1.5" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className={`h-1.5 rounded-full transition-[width,background-color] duration-200 motion-reduce:transition-none ${i === page ? "w-4 bg-accent" : "w-1.5 bg-slate-300"}`} />
      ))}
    </div>
  );
}
