"use client";
import type { ReactNode } from "react";
import { MacroStack, MacroTotal } from "@/components/native/kit/MacroDisplay";
import { card } from "@/components/native/saved/savedStyles";

const MEAL = { calories: 640, protein: 48, carbs: 52, totalFat: 24 };
const PARTIAL = { calories: 1180, protein: 71, carbs: 96, totalFat: 52 };

function Section({ id, title, note, children }: { id: string; title: string; note: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-8 first:mt-4">
      <h2 id={id} className="px-1 font-heading text-xl font-bold tracking-[-0.02em]">{title}</h2>
      <p className="mt-1 px-1 text-sm text-slate-500 dark:text-slate-400">{note}</p>
      <div className="mt-3 flex flex-col gap-3">{children}</div>
    </section>
  );
}

function Label({ children }: { children: ReactNode }) {
  return <p className="px-1 text-xs font-bold uppercase tracking-[0.06em] text-slate-400">{children}</p>;
}

// Phone-width review page for the shared kit. One section per audit item.
export default function Kit() {
  return (
    <main className="native-nav-page mx-auto min-h-[var(--app-viewport-height)] max-w-[480px] bg-slate-50 px-4 pb-32 pt-[calc(var(--safe-area-top)+16px)] text-slate-900 dark:bg-app-background dark:text-slate-50">
      <h1 className="px-1 font-heading text-[28px] font-bold tracking-[-0.03em]">Component kit</h1>
      <p className="mt-1 px-1 text-[15px] text-slate-600 dark:text-slate-300">The shared pieces from the UI audit. Screens switch over once these look right.</p>

      <Section id="kit-macros" title="2.1 Macro display" note="One component, three sizes. Always stacked and centered, title-case labels, same colors. “—” when unknown, “+” when only part is known.">
        <Label>L · Total (Your meal card, Order overview)</Label>
        <div className={`rounded-[28px] px-5 py-[18px] ${card}`}><MacroTotal values={MEAL} /></div>

        <Label>M · Card (saved meals, menu cards, Order bar)</Label>
        <div className={`rounded-[22px] p-4 ${card}`}>
          <p className="mb-3 font-heading text-[17px] font-bold tracking-[-0.02em]">Chicken Bowl</p>
          <MacroStack values={MEAL} />
        </div>
        <div className={`rounded-[22px] p-4 ${card}`}>
          <p className="mb-3 font-heading text-[17px] font-bold tracking-[-0.02em]">Lunch combo</p>
          <MacroStack values={MEAL} align="start" />
        </div>

        <Label>M · Island total, with dividers</Label>
        <div className="rounded-[30px] bg-white p-3 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.35),0_0_0_1px_#eef2f6] dark:bg-surface-card">
          <MacroStack values={PARTIAL} coverage={{ calories: "partial", totalFat: "partial" }} dividers live />
        </div>
        <div className="rounded-[30px] bg-white p-3 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.35),0_0_0_1px_#eef2f6] dark:bg-surface-card">
          <MacroStack values={{ calories: 0, protein: 0, carbs: 0, totalFat: 0 }} dividers muted />
        </div>

        <Label>S · Rows (History, review rows, choices)</Label>
        <ul className={`rounded-[22px] px-4 ${card}`}>
          {[["Tuesday lunch", MEAL], ["Late snack", { calories: 310, protein: 9, carbs: 38, totalFat: undefined }]].map(([title, values]) => (
            <li key={title as string} className="border-t border-slate-100 py-3 first:border-t-0">
              <p className="mb-2 text-[15px] font-bold">{title as string}</p>
              <MacroStack values={values as typeof MEAL} size="s" align="start" />
            </li>
          ))}
        </ul>

        <Label>S · Grid tiles</Label>
        <div className="grid grid-cols-2 gap-2.5">
          {["Spicy Deluxe", "Grilled Nuggets"].map((name) => (
            <div key={name} className={`rounded-[20px] p-3 ${card}`}>
              <div className="mb-2.5 aspect-[4/3] rounded-2xl bg-slate-100" />
              <p className="mb-2 truncate text-sm font-bold">{name}</p>
              <MacroStack values={MEAL} size="s" compact />
            </div>
          ))}
        </div>

        <Label>S · Choice with change</Label>
        <div className={`rounded-[22px] p-4 ${card}`}>
          <p className="mb-2 text-[15px] font-bold">Large fries</p>
          <MacroStack values={{ calories: 490, protein: 6, carbs: 66, totalFat: 23 }} delta={{ calories: 170, protein: 2, carbs: 23, totalFat: 8 }} size="s" />
        </div>
      </Section>
    </main>
  );
}
