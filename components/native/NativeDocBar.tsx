"use client";
import { useRouter } from "next/navigation";
import Link from "@/components/native/NativeLink";
import { BackButton } from "@/components/native/kit/Surface";
import { IS_CAPACITOR_BUILD } from "@/lib/buildTarget";

// Privacy, Terms and the Developer page inside the app (audit A3.4): a top bar under the status
// bar with the kit back button, and a link across to the other page.
export default function NativeDocBar({ title, other }: { title: string; other?: { href: string; label: string } }) {
  const router = useRouter();
  if (!IS_CAPACITOR_BUILD) return null;
  const back = () => { if (window.history.length > 1) router.back(); else router.push("/profile"); };
  return (
    <div className="sticky top-0 z-[var(--z-sticky)] bg-slate-50/95 pt-[var(--safe-area-top)] backdrop-blur-md dark:bg-app-background/95">
      <div className="flex h-[52px] items-center gap-2 px-3.5">
        <BackButton onClick={back} aria-label="Back to Profile" />
        <span className="min-w-0 flex-1 truncate font-heading text-[17px] font-bold tracking-[-0.02em]">{title}</span>
        {other ? <Link href={other.href} replace className="flex h-11 items-center px-2 text-[15px] font-semibold text-accent-strong focus-ring">{other.label}</Link> : null}
      </div>
    </div>
  );
}
