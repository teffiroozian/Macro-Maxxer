import Image from "next/image";
import { isLightCover } from "@/lib/native/brandColors";
import { COVER_HEIGHT } from "./useCoverScrolled";

export default function NativeRestaurantCover({ name, logo, cover, color, updatedLabel }: {
  name: string;
  logo: string;
  cover?: string;
  // Flat brand color; when set and there is no photo, no scrim is drawn.
  color?: string;
  updatedLabel?: string;
}) {
  const dark = Boolean(color && !cover && isLightCover(color));
  return (
    <div className="relative w-full">
    {/* Pulling the page down shows the cover's color above it, not the page's white (Tef, 2026-12-15). */}
    <div aria-hidden="true" className="absolute inset-x-0 bottom-[calc(100%-1px)] h-[100vh] bg-slate-900" style={{ backgroundColor: cover ? undefined : color }} />
    <div className="relative w-full overflow-hidden rounded-b-[30px] bg-slate-900" style={{ height: COVER_HEIGHT, backgroundColor: cover ? undefined : color }}>
      {cover ? <Image src={cover} alt="" fill priority sizes="100vw" className="object-cover" /> : null}
      {cover || !color ? (
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{ background: "linear-gradient(to bottom, rgba(15,23,42,.5), rgba(15,23,42,0) 32%, rgba(15,23,42,0) 42%, rgba(15,23,42,.84))" }}
        />
      ) : null}
      <div className="absolute inset-x-5 bottom-[18px] flex items-end gap-3">
        <span className="relative size-[60px] shrink-0 overflow-hidden rounded-full border-[3px] border-white bg-white">
          <Image src={logo} alt="" fill sizes="60px" className="object-cover" />
        </span>
        <div className="flex min-w-0 flex-col gap-[5px] pb-0.5">
          <h1 className={`font-heading text-2xl font-bold leading-[1.15] tracking-[-0.02em] ${dark ? "text-slate-900" : "text-white"}`}>{name}</h1>
          {updatedLabel ? <p className={`text-[13px] font-medium ${dark ? "text-slate-900/75" : "text-white/85"}`}>Updated {updatedLabel}</p> : null}
        </div>
      </div>
    </div>
    </div>
  );
}
