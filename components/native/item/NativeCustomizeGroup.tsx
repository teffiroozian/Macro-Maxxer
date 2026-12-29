"use client";
import { useRef, useState } from "react";
import type { MenuItem } from "@/types/menu";
import NativeImageWell from "./NativeImageWell";
import NativeStepper from "./NativeStepper";
import { NativeMacroLine, NativeNoneArt } from "./NativeChoiceLayout";
import { unitRowMacros, type CustomizeGroup, type CustomizeRow } from "./nativeItemModel";
import { Radio } from "./NativeSectionCard";
import { Segmented } from "../builder/NativeOrderingBuilder";
import NativeSortControl, { sortByMacros, type ChoiceSort } from "./NativeSortControl";
import { byLayer } from "./ingredientLayers";
import PartFacts from "@/components/native/nutrition/PartFacts";
import { useLongPress } from "@/hooks/useLongPress";

export type CustomizeHandlers = {
  incrementIngredient: (id: string) => void;
  decrementIngredient: (id: string) => void;
  setIngredientCount: (id: string, count: number) => void;
  selectSingleIngredient: (id: string, idsInTab: string[]) => void;
  incrementSauce: (addon: MenuItem) => void;
  decrementSauce: (addon: MenuItem) => void;
  selectAddon: (ref: string, addon: MenuItem | null) => void;
  selectVariant?: (id: string) => void;
};

// "No Meat", "No Cheese", "None": a crossed-out outline instead of an empty well.
const noneKind = (name: string) => (/^(no\b|none$)/i.test(name.trim()) ? (/meat|protein|chicken/i.test(name) ? "meat" as const : "plain" as const) : undefined);

function RowArt({ name, image }: { name: string; image?: string }) {
  const none = noneKind(name);
  if (none) return <span className="flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-slate-100 dark:bg-surface-hover"><NativeNoneArt kind={none} size={36} /></span>;
  return <NativeImageWell src={image} className="size-12 shrink-0 rounded-[14px] p-1" />;
}

function RowBody({ row }: { row: CustomizeRow }) {
  return (
    <>
      <RowArt name={row.name} image={row.image} />
      <span className="flex min-w-0 flex-1 flex-col gap-2 text-left">
        <span className="text-[14.5px] font-bold text-slate-900 dark:text-slate-50">{row.name}</span>
        <NativeMacroLine macros={row.macros} align="start" />
      </span>
    </>
  );
}

const extraOn = (row: CustomizeRow) => row.control.kind === "radio" && row.control.selected && Boolean(row.control.extra);

const Chevron = () => (
  <svg width="8" height="14" viewBox="0 0 8 14" aria-hidden="true" className="mr-1 shrink-0"><path d="m1 1 6 6-6 6" stroke="#94a3b8" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

// Press and hold a row for that ingredient's full nutrition label (Tef, 2026-12-16).
export function CustomizeRowView(props: { row: CustomizeRow; handlers: CustomizeHandlers; first: boolean }) {
  const { row } = props;
  const [facts, setFacts] = useState(false);
  const press = useLongPress(row.nutrition && noneKind(row.name) === undefined ? () => setFacts(true) : undefined);
  return (
    <div {...press} className="select-none [-webkit-touch-callout:none]">
      <CustomizeRowInner {...props} />
      {facts ? <PartFacts parts={[{ key: row.key, name: row.name, image: row.image, nutrition: row.nutrition }]} onClose={() => setFacts(false)} /> : null}
    </div>
  );
}

function CustomizeRowInner({ row, handlers, first }: { row: CustomizeRow; handlers: CustomizeHandlers; first: boolean }) {
  const t = row.target;
  const body = <RowBody row={row} />;
  const border = first ? "" : "border-t border-slate-100";
  if (row.control.kind === "radio") {
    const onClick = () => {
      if (t.type === "ingredient") handlers.selectSingleIngredient(t.id, t.idsInTab);
      else if (t.type === "addon") handlers.selectAddon(t.ref, t.addon);
      else if (t.type === "variant") handlers.selectVariant?.(t.id);
    };
    const button = (
      <button type="button" role="radio" aria-checked={row.control.selected} onClick={onClick} className={`flex w-full items-center gap-3 py-[10px] ${extraOn(row) ? "" : border} focus-ring`}>
        {body}<Radio selected={row.control.selected} />
      </button>
    );
    const extra = row.control.extra;
    if (!extra || !row.control.selected) return button;
    // The picked protein offers Regular or Extra, like a builder ingredient.
    return (
      <div className={`flex flex-col ${border}`}>
        {button}
        <Segmented label={`${row.name} portion`} options={[{ id: "0", label: "Regular" }, { id: "1", label: "Extra" }]} selected={String(Math.min(1, extra.count))}
          onSelect={(id) => handlers.setIngredientCount(extra.id, Number(id))} />
      </div>
    );
  }
  if (row.control.kind === "portion") {
    const { count, options } = row.control;
    return (
      <div className={`flex flex-col ${border}`}>
        <div className="flex items-center gap-3 py-[10px]">{body}</div>
        <Segmented label={`${row.name} portion`} options={options.map((o) => ({ id: String(o.count), label: o.label }))} selected={String(count)}
          onSelect={(id) => (t.type === "ingredient" ? handlers.setIngredientCount(t.id, Number(id)) : undefined)} />
      </div>
    );
  }
  const { count, max } = row.control;
  const min = "min" in row.control ? row.control.min : undefined;
  const increment = () => (t.type === "sauce" ? handlers.incrementSauce(t.addon) : t.type === "ingredient" ? handlers.incrementIngredient(t.id) : undefined);
  // The whole row is a toggle: at zero a tap adds one, and a picked sauce, dressing or add-on
  // comes off with another tap. Parts already on the item only use the stepper.
  // The stepper's own buttons keep working as usual.
  const tapToAdd = count === 0 && max > 0;
  const tapToClear = count > 0 && (min ?? 0) === 0 && (t.type === "sauce" || (t.type === "ingredient" && !row.included));
  const clear = () => {
    if (t.type === "sauce") for (let i = 0; i < count; i += 1) handlers.decrementSauce(t.addon);
    else if (t.type === "ingredient") handlers.setIngredientCount(t.id, 0);
  };
  const toggle = tapToAdd ? increment : tapToClear ? clear : undefined;
  return (
    <div onClick={toggle ? (e) => { if (!(e.target as HTMLElement).closest("button")) toggle(); } : undefined}
      className={`flex items-center gap-3 py-[10px] ${toggle ? "cursor-pointer active:opacity-80" : ""} ${border}`}>
      {body}
      <NativeStepper
        name={row.name}
        count={count}
        max={max}
        min={min}
        onDecrement={() => (t.type === "sauce" ? handlers.decrementSauce(t.addon) : t.type === "ingredient" ? handlers.decrementIngredient(t.id) : undefined)}
        onIncrement={increment}
      />
    </div>
  );
}

// A part of the item nobody can change: listed under Included for reference, no control.
export type FixedPart = { key: string; name: string; image?: string };

type IncludedEntry =
  | { kind: "row"; key: string; name: string; group: string; row: CustomizeRow; link?: string }
  | { kind: "fixed"; key: string; name: string; group: string; part: FixedPart };


// One group at a time behind plain text tabs. "Included" always comes first:
// everything on the item, in the order it's stacked. Parts with one pick (bun,
// protein) link to their tab; parts nobody can change are listed without a control.
export default function NativeCustomizeGroupList({ groups, handlers, initialTabId, fixed = [] }: { groups: CustomizeGroup[]; handlers: CustomizeHandlers; initialTabId?: string; fixed?: FixedPart[] }) {
  // A restaurant group already called "Included" folds into the Included tab.
  const isIncludedGroup = (group: CustomizeGroup) => group.title.trim().toLowerCase() === "included";
  const choiceGroups = groups.filter((g) => !isIncludedGroup(g));
  // The tab where an ingredient is one pick out of several.
  const singleTab = new Map<string, string>();
  choiceGroups.forEach((g) => { if (g.rows.some((r) => r.control.kind === "radio")) g.rows.forEach((r) => { if (!singleTab.has(r.key)) singleTab.set(r.key, g.id); }); });
  const seenKeys = new Set<string>();
  const entries: IncludedEntry[] = [
    ...groups.flatMap((group) => group.rows.filter((row) => (row.included || isIncludedGroup(group)) && noneKind(row.name) === undefined).map((row): IncludedEntry => ({ kind: "row", key: row.key, name: row.name, group: group.title, row, link: singleTab.get(row.key) }))),
    ...fixed.map((part): IncludedEntry => ({ kind: "fixed", key: part.key, name: part.name, group: "", part })),
  ].filter((e) => (seenKeys.has(e.key) ? false : (seenKeys.add(e.key), true)));
  const included = byLayer(entries, (e) => e.name, (e) => e.group);
  const tabs = [
    ...(included.length ? [{ id: "__included", title: "Included", rows: [] as CustomizeRow[], changed: groups.some((g) => g.changed && (isIncludedGroup(g) || g.rows.some((r) => r.included))) }] : []),
    ...byLayer(choiceGroups, (g) => g.title).map((g) => ({ id: g.id, title: g.title, rows: g.rows, changed: g.changed })),
  ];
  const [activeId, setActiveId] = useState(() => tabs.find((t) => t.id === initialTabId)?.id ?? tabs[0]?.id);
  const [sort, setSort] = useState<ChoiceSort>("lowest-calories");
  const active = tabs.find((t) => t.id === activeId) ?? tabs[0];
  // Swipe left or right across the list to move to the next or previous tab. The panel follows the
  // finger and the neighbouring tab slides in beside it, like a page (Tef, 2026-12-16).
  const swipe = useRef<{ x: number; y: number; horizontal?: boolean; lastX: number; lastT: number; v: number } | null>(null);
  const swiped = useRef(false);
  const panel = useRef<HTMLDivElement>(null);
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [settling, setSettling] = useState(false);
  const [snap, setSnap] = useState(false);
  if (!active) return null;
  const isRadio = active.id !== "__included" && active.rows[0]?.control.kind === "radio";
  const openTab = (id: string) => { setActiveId(id); document.getElementById(`customize-tab-${id}`)?.scrollIntoView({ block: "nearest", inline: "nearest" }); };
  const index = tabs.indexOf(active);
  const prev = tabs[index - 1];
  const next = tabs[index + 1];
  const endSwipe = () => {
    const s = swipe.current;
    swipe.current = null;
    setDragging(false);
    swiped.current = Boolean(s?.horizontal);
    if (!s?.horizontal || settling) return setDx(0);
    const width = panel.current?.offsetWidth ?? 360;
    // A quarter of the width, or a quick flick, turns the page.
    const forward = next && (dx <= -width / 4 || (dx < -24 && s.v < -0.35));
    const back = prev && (dx >= width / 4 || (dx > 24 && s.v > 0.35));
    const target = forward ? next : back ? prev : undefined;
    if (!target) return setDx(0);
    setSettling(true);
    setDx(forward ? -width : width);
    window.setTimeout(() => {
      setSnap(true);
      setDx(0);
      setSettling(false);
      openTab(target.id);
      requestAnimationFrame(() => requestAnimationFrame(() => setSnap(false)));
    }, 260);
  };
  const body = (tab: (typeof tabs)[number]) => tab.id === "__included"
    ? included.map((entry, row) => {
      const border = row === 0 ? "" : "border-t border-slate-100";
      if (entry.kind === "fixed") {
        return (
          <div key={entry.key} className={`flex items-center gap-3 py-[10px] ${border}`}>
            <RowArt name={entry.part.name} image={entry.part.image} />
            <span className="min-w-0 flex-1 text-left text-[14.5px] font-bold text-slate-900 dark:text-slate-50">{entry.part.name}</span>
          </div>
        );
      }
      const link = entry.link;
      if (link) {
        const linked = tabs.find((t) => t.id === link);
        return (
          <button key={entry.key} type="button" onClick={() => openTab(link)} aria-label={`${entry.row.name}. Change in ${linked?.title ?? "its tab"}`}
            className={`flex w-full cursor-pointer items-center gap-3 py-[10px] active:opacity-80 ${border} focus-ring`}>
            <RowBody row={entry.row} /><Chevron />
          </button>
        );
      }
      return <CustomizeRowView key={entry.key} row={entry.row} handlers={handlers} first={row === 0} />;
    })
    : sortByMacros(tab.rows, sort, unitRowMacros, (r) => noneKind(r.name) !== undefined).map((row, i) => <CustomizeRowView key={row.key} row={row} handlers={handlers} first={i === 0} />);
  const pad = (tab: (typeof tabs)[number]) => `min-h-[45vh] px-5 ${tab.id === "__included" ? "pt-2" : "pt-3"}`;
  // The sort row belongs to its tab's page, so it slides in with the rows instead of popping in
  // (Included keeps the stacking order, so only the choice tabs sort).
  const page = (tab: (typeof tabs)[number]) => (
    <>
      {tab.id !== "__included" ? <NativeSortControl title={tab.title} sort={sort} onChange={setSort} className="pb-1" /> : null}
      {body(tab)}
    </>
  );
  const moving = dx !== 0 || settling;
  return (
    <div className="flex flex-col">
      <div role="tablist" aria-label="Customize groups" className="flex gap-5 overflow-x-auto border-b border-slate-200 px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden dark:border-divider">
        {tabs.map((tab) => {
          const on = tab.id === active.id;
          return (
            <button key={tab.id} id={`customize-tab-${tab.id}`} type="button" role="tab" aria-selected={on} onClick={() => setActiveId(tab.id)}
              className={`relative flex h-11 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap font-heading text-[15px] focus-ring ${on ? "font-bold text-slate-900 dark:text-slate-50" : "font-semibold text-slate-500 dark:text-slate-400"}`}>
              {tab.title}
              {tab.changed ? <span aria-label="changed" className="size-1.5 rounded-full bg-[#2f7a5a]" /> : null}
              {on ? <span aria-hidden="true" className="absolute inset-x-0 -bottom-px h-[2.5px] rounded-full bg-[#2f7a5a]" /> : null}
            </button>
          );
        })}
      </div>
      <div className="overflow-x-clip">
        <div ref={panel} role={isRadio ? "radiogroup" : "tabpanel"} aria-label={active.title}
          className={`relative ${pad(active)} ${dragging || snap ? "" : "transition-transform duration-[260ms] ease-out"}`}
          style={{ touchAction: "pan-y", transform: dx ? `translateX(${dx}px)` : undefined }}
          onPointerDown={(event) => {
            // The screen's left edge belongs to the iPhone's swipe back.
            if (settling || (event.pointerType === "touch" && event.clientX < 28)) return;
            swipe.current = { x: event.clientX, y: event.clientY, lastX: event.clientX, lastT: event.timeStamp, v: 0 };
          }}
          onPointerMove={(event) => {
            const s = swipe.current; if (!s) return;
            const x = event.clientX - s.x; const y = event.clientY - s.y;
            if (s.horizontal === undefined && (Math.abs(x) > 10 || Math.abs(y) > 10)) {
              s.horizontal = Math.abs(x) > Math.abs(y) * 1.5;
              if (!s.horizontal) { swipe.current = null; return; }
              event.currentTarget.setPointerCapture(event.pointerId);
              setDragging(true);
            }
            if (!s.horizontal) return;
            const dt = event.timeStamp - s.lastT;
            if (dt > 0) s.v = (event.clientX - s.lastX) / dt;
            s.lastX = event.clientX; s.lastT = event.timeStamp;
            // No tab past the first or last: the list only gives a little.
            const edge = (x > 0 && !prev) || (x < 0 && !next);
            setDx(edge ? x / 4 : x);
          }}
          onPointerUp={endSwipe} onPointerCancel={() => { swipe.current = null; setDragging(false); setDx(0); }}
          // A swipe must not also tap the row under the finger.
          onClickCapture={(event) => { if (swiped.current) { event.stopPropagation(); event.preventDefault(); swiped.current = false; } }}>
          {page(active)}
          {/* The neighbouring tabs ride beside the panel while it moves. */}
          {moving && prev ? <div aria-hidden="true" inert className={`pointer-events-none absolute right-full top-0 w-full ${pad(prev)}`}>{page(prev)}</div> : null}
          {moving && next ? <div aria-hidden="true" inert className={`pointer-events-none absolute left-full top-0 w-full ${pad(next)}`}>{page(next)}</div> : null}
        </div>
      </div>
    </div>
  );
}
