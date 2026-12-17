import RestaurantItemImage from "@/components/ui/RestaurantItemImage";
import type { ItemImagePresentation } from "@/types/menu";

export const usableImage = (src?: string) => (src && src !== "none" ? src : undefined);

// A #f1f5f9 well that keeps its size when the image is missing. Photos zoom to their food, like menu cards
// (Tef, 2026-12-15: count and flavor choices looked tiny).
export default function NativeImageWell({ src, presentation, className, fill }: { src?: string; presentation?: ItemImagePresentation; className: string; fill?: number }) {
  return (
    <RestaurantItemImage
      src={usableImage(src)}
      alt=""
      imagePresentation={presentation}
      fitFood
      fitFill={fill}
      fallbackClassName="object-contain"
      containerClassName={`flex items-center justify-center overflow-hidden bg-slate-100 ${className}`}
    />
  );
}
