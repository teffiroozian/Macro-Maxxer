import Image from "next/image";

export default function NativeRestaurantLogo({ src, size }: { src: string; size: number }) {
  return (
    <span
      className="relative shrink-0 overflow-hidden rounded-full bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.06)]"
      style={{ width: size, height: size }}
    >
      {/* Eager and decoded at paint: a logo coming back into view shows at once, never blank for a frame. */}
      <Image src={src} alt="" fill sizes={`${size}px`} loading="eager" decoding="sync" className="object-cover" />
    </span>
  );
}
