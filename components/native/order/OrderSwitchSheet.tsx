"use client";
import { ArrowRight } from "lucide-react";
import { FormSheet } from "@/components/native/kit/Sheet";
import NativeRestaurantLogo from "@/components/native/restaurants/NativeRestaurantLogo";
import { soft } from "@/components/native/saved/savedStyles";
import { countLabel } from "@/lib/native/savedLibrary";
import type { RestaurantIndexEntry } from "@/types/restaurant";

// Adding from another restaurant while an order is open (the app's version of
// CrossRestaurantCartDialog, Tef 2026-12-14): the logos say what changes,
// Start new order is the main button and Keep both the second.
export default function OrderSwitchSheet({ current, next, count, onReplace, onKeepBoth, onClose }: {
  current: RestaurantIndexEntry[];
  next: RestaurantIndexEntry[];
  count: number;
  onReplace: () => void;
  onKeepBoth: () => void;
  onClose: () => void;
}) {
  const names = (list: RestaurantIndexEntry[]) => list.map((r) => r.name).join(" and ");
  return (
    <FormSheet title="Start a new order?" onClose={onClose}
      secondary={{ label: "Keep both", onClick: onKeepBoth }}
      primary={{ label: "Start new order", onClick: onReplace }}>
      <div className="flex items-center justify-center gap-4 py-3" aria-hidden="true">
        <span className="flex">
          {current.slice(0, 3).map((r, index) => <span key={r.id} className={`flex rounded-full ring-2 ring-slate-50 dark:ring-app-background ${index ? "-ml-3" : ""}`}><NativeRestaurantLogo src={r.logo} size={56} /></span>)}
        </span>
        <ArrowRight size={22} strokeWidth={2.4} className="text-slate-400" />
        <span className="flex">
          {next.slice(0, 3).map((r, index) => <span key={r.id} className={`flex rounded-full ring-2 ring-slate-50 dark:ring-app-background ${index ? "-ml-3" : ""}`}><NativeRestaurantLogo src={r.logo} size={56} /></span>)}
        </span>
      </div>
      <p className={`mt-2 text-center text-base leading-[22px] ${soft}`}>
        Your order has {countLabel(count)} from {names(current)}. Start a new one with {names(next)}, or keep both in this order.
      </p>
    </FormSheet>
  );
}
