import type { ReactNode } from "react";
import NativeDocBar from "@/components/native/NativeDocBar";
import HomeBackdrop from "@/components/home/HomeBackdrop";
import HomeSectionContainer from "@/components/home/HomeSectionContainer";
import SurfaceCard from "@/components/ui/SurfaceCard";
import { IS_CAPACITOR_BUILD } from "@/lib/buildTarget";

// Privacy and Terms. The website keeps its page look; in the app the same
// text reads like the app's own screens: the doc bar, a big left title, and
// each section on its own white card (Tef, 2026-12-14: "still shows as a web page").
export default function LegalDocument({ eyebrow, title, updated, other, children }: {
  eyebrow: string;
  title: string;
  updated: string;
  other: { href: string; label: string };
  // <section>s, each an <h2> and its paragraphs and lists.
  children: ReactNode;
}) {
  if (IS_CAPACITOR_BUILD) {
    return (
      <div className="min-h-[var(--app-viewport-height)] bg-slate-50 text-slate-900 dark:bg-app-background dark:text-slate-50">
        <NativeDocBar title="" other={other} />
        <main className="px-[18px] pb-[max(2.5rem,var(--safe-area-bottom))] pl-[calc(18px+var(--safe-area-left))] pr-[calc(18px+var(--safe-area-right))]">
          <h1 className="px-0.5 pt-2 font-heading text-[28px] font-bold leading-[1.15] tracking-[-0.02em]">{title}</h1>
          <p className="mt-1.5 px-0.5 text-[15px] text-slate-500 dark:text-slate-400">Last updated {updated}</p>
          <article className="mt-5 flex flex-col gap-3 [&>section]:rounded-3xl [&>section]:border [&>section]:border-black/[.06] [&>section]:bg-white [&>section]:px-[18px] [&>section]:py-4 dark:[&>section]:border-hairline dark:[&>section]:bg-surface-card [&_h2]:!font-heading [&_h2]:!text-[17px] [&_h2]:!leading-6 [&_h2]:!tracking-[-0.02em] [&_li]:!text-[15px] [&_li]:!leading-[23px] [&_p]:!mt-2 [&_p]:!text-[15px] [&_p]:!leading-[23px] [&_ul]:!mt-2 [&_ul]:!text-[15px]">
            {children}
          </article>
        </main>
      </div>
    );
  }
  return (
    <div className="relative isolate min-h-[var(--app-viewport-height)]">
      <HomeBackdrop />
      <main>
        <HomeSectionContainer className="pb-12 pt-8 sm:pb-16 sm:pt-12">
          <div className="mx-auto max-w-3xl">
            <div className="text-center">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent-strong">{eyebrow}</p>
              <h1 className="mt-3 font-heading text-3xl font-bold tracking-tight text-slate-950 dark:text-slate-50 sm:text-4xl">{title}</h1>
              <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">Last updated: {updated}</p>
            </div>
            <SurfaceCard as="article" radius="large" shadow="sm" padding="none" className="mt-8 space-y-9 bg-white/90 dark:bg-surface-card p-6 backdrop-blur-sm sm:p-10">
              {children}
            </SurfaceCard>
          </div>
        </HomeSectionContainer>
      </main>
    </div>
  );
}
