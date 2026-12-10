import { isUsableImageSource } from "@/lib/productImageFallback";

// Combo composite: side back-left and drink back-right, with the entrée in front of both.
// Live-layered from the existing transparent product images, so any side/drink choice works
// without a generated combo image. Boxes are percentages of a square stage; each image is a
// square asset drawn with object-contain, tuned to the approved 768px product art. Used for
// the header and the Combo Meal button so both show the same picture.
const LAYOUT = {
  side: { left: "-4%", top: "4%", width: "60.5%" },
  drink: { left: "40%", top: "-4%", width: "70%" },
  entree: { left: "16%", top: "24%", width: "68%" },
  // Bowls are wide and flat: drawn bigger and a touch lower so they hold the front.
  bowl: { left: "8%", top: "22%", width: "84%" },
} as const;

export default function NativeComboHero({ itemImage, sideImage, drinkImage, className, bowl = false }: {
  itemImage?: string; sideImage?: string; drinkImage?: string; className: string; bowl?: boolean;
}) {
  const layer = (src: string | undefined, box: (typeof LAYOUT)[keyof typeof LAYOUT]) =>
    // eslint-disable-next-line @next/next/no-img-element
    src && isUsableImageSource(src) ? <img src={src} alt="" className="absolute aspect-square object-contain" style={box} /> : null;
  return (
    <div className={`overflow-hidden bg-[#f1f5f9] dark:bg-surface-hover ${className}`}>
      <div className="relative mx-auto aspect-square h-full">
        {layer(sideImage, LAYOUT.side)}
        {layer(drinkImage, LAYOUT.drink)}
        {layer(itemImage, bowl ? LAYOUT.bowl : LAYOUT.entree)}
      </div>
    </div>
  );
}
