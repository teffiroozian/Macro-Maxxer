"use client";
import type { ReactNode } from "react";
import Link from "@/components/native/NativeLink";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { card, muted } from "@/components/native/saved/savedStyles";

// Settings-style rows in rounded groups: Profile and the Developer page.
export function Row({ Icon, title, detail, children, href, onClick }: {
  Icon: LucideIcon; title: string; detail?: string; children?: ReactNode; href?: string; onClick?: () => void;
}) {
  const body = (
    <>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-surface-hover dark:text-slate-300"><Icon size={19} strokeWidth={2.1} aria-hidden="true" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15.5px] font-semibold leading-5">{title}</span>
        {detail ? <span className={`mt-px block text-[13px] leading-[17px] ${muted}`}>{detail}</span> : null}
      </span>
      {children ?? <ChevronRight size={16} strokeWidth={2.3} className="shrink-0 text-slate-400" aria-hidden="true" />}
    </>
  );
  const cls = "flex min-h-[62px] w-full cursor-pointer items-center gap-3.5 px-4 py-2 text-left active:bg-slate-50 dark:active:bg-surface-hover focus-ring";
  if (href) return href.startsWith("/") ? <Link href={href} className={cls}>{body}</Link> : <a href={href} className={cls}>{body}</a>;
  return <button type="button" onClick={onClick} className={cls}>{body}</button>;
}

export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="px-[18px] pt-[22px]">
      <h2 className={`px-1.5 pb-2 font-sans text-[13px] font-bold uppercase tracking-[0.06em] ${muted}`}>{title}</h2>
      <div className={`overflow-hidden rounded-3xl [&>*+*]:border-t [&>*+*]:border-slate-100 dark:[&>*+*]:border-divider ${card}`}>{children}</div>
    </section>
  );
}

