"use client";
import { Bookmark, Pencil } from "lucide-react";
import { orderPlaceName } from "@/components/native/home/orderPresentation";
import type { PastOrder } from "@/lib/native/homeCollections";
import { formatOrderDay, formatOrderTime } from "@/lib/native/savedLibrary";
import type { RestaurantIndexEntry } from "@/types/restaurant";
import SavedDetailSheet from "./SavedDetailSheet";

// The one past-order sheet: Home's Previous orders and Saved's History both
// open it, so an order looks and acts the same wherever it is tapped.
export default function PastOrderSheet({ order, restaurants, onAdd, onEdit, onSave, onClose }: {
  order: PastOrder;
  restaurants: RestaurantIndexEntry[];
  onAdd: () => void;
  // Copies the order into the current one and opens it to change.
  onEdit: () => void;
  onSave: () => void;
  onClose: () => void;
}) {
  return (
    <SavedDetailSheet
      title={orderPlaceName(order.items, restaurants)}
      items={order.items}
      restaurants={restaurants}
      when={`${formatOrderDay(order.placedAt)}, ${formatOrderTime(order.placedAt)}`}
      listTitle="What you ordered"
      onClose={onClose}
      primary={{ label: "Add to order", run: onAdd }}
      actions={[{ label: "Edit", icon: Pencil, run: onEdit }, { label: "Save meal", icon: Bookmark, run: onSave }]}
    />
  );
}
