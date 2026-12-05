"use client";
import { useState } from "react";
import type { MenuItem } from "@/types/menu";
import NativeImageWell from "./NativeImageWell";
import NativeStepper from "./NativeStepper";
import { NativeMacroLine } from "./NativeChoiceLayout";
import { type CustomizeGroup, type CustomizeRow } from "./nativeItemModel";
import { Radio } from "./NativeSectionCard";
import { Segmented } from "../builder/NativeOrderingBuilder";

export type CustomizeHandlers = {
  incrementIngredient: (id: string) => void;
  decrementIngredient: (id: string) => void;
  setIngredientCount: (id: string, count: number) => void;
  selectSingleIngredient: (id: string, idsInTab: string[]) => void;
  incrementSauce: (addon: MenuItem) => void;
  decrementSauce: (addon: MenuItem) => void;
  selectAddon: (ref: string, addon: MenuItem | null) => void;
};

function Row({ row, handlers, first }: { row: CustomizeRow; handlers: CustomizeHandlers; first: boolean }) {
  const t = row.target;
  const body = (
    <>
      <NativeImageWell src={row.image} className="size-12 shrink-0 rounded-[14px] p-1" />
      <span className="flex min-w-0 flex-1 flex-col gap-2 text-left">
        <span className="text-[14.5px] font-bold text-slate-900">{row.name}</span>
        <NativeMacroLine macros={row.macros} align="start" />
      </span>
    </>
  );
  const border = first ? "" : "border-t border-[#f1f5f9]";
  if (row.control.kind === "radio") {
    const onClick = () => {
      if (t.type === "ingredient") handlers.selectSingleIngredient(t.id, t.idsInTab);
      else if (t.type === "addon") handlers.selectAddon(t.ref, t.addon);
    };
    return (
      <button type="button" role="radio" aria-checked={row.control.selected} onClick={onClick} className={`flex w-full items-center gap-3 py-[10px] ${border} focus-ring`}>
        {body}<Radio selected={row.control.selected} />
      </button>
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
  return (
    <div className={`flex items-center gap-3 py-[10px] ${border}`}>
      {body}
      <NativeStepper
        name={row.name}
        count={count}
        max={max}
        min={min}
        onDecrement={() => (t.type === "sauce" ? handlers.decrementSauce(t.addon) : t.type === "ingredient" ? handlers.decrementIngredient(t.id) : undefined)}
        onIncrement={() => (t.type === "sauce" ? handlers.incrementSauce(t.addon) : t.type === "ingredient" ? handlers.incrementIngredient(t.id) : undefined)}
      />
    </div>
  );
}

// One group at a time behind plain text tabs. "Included" always comes first:
// everything already on the item, with its normal controls.
export default function NativeCustomizeGroupList({ groups, handlers }: { groups: CustomizeGroup[]; handlers: CustomizeHandlers }) {
  // A restaurant group already called "Included" folds into the Included tab.
  const isIncludedGroup = (group: CustomizeGroup) => group.title.trim().toLowerCase() === "included";
  const includedRows = groups.flatMap((group) => group.rows.filter((row) => row.included || isIncludedGroup(group)));
  const tabs = [
    ...(includedRows.length ? [{ id: "__included", title: "Included", rows: includedRows, changed: groups.some((g) => g.changed && (isIncludedGroup(g) || g.rows.some((r) => r.included))) }] : []),
    ...groups.filter((g) => !isIncludedGroup(g)).map((g) => ({ id: g.id, title: g.title, rows: g.rows, changed: g.changed })),
  ];
  const [activeId, setActiveId] = useState(tabs[0]?.id);
  const active = tabs.find((t) => t.id === activeId) ?? tabs[0];
  if (!active) return null;
  const isRadio = active.id !== "__included" && active.rows[0]?.control.kind === "radio";
  return (
    <div className="flex flex-col">
      <div role="tablist" aria-label="Customize groups" className="flex gap-5 overflow-x-auto border-b border-slate-200 px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map((tab) => {
          const on = tab.id === active.id;
          return (
            <button key={tab.id} type="button" role="tab" aria-selected={on} onClick={() => setActiveId(tab.id)}
              className={`relative flex h-11 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap font-heading text-[15px] focus-ring ${on ? "font-bold text-slate-900" : "font-semibold text-slate-500"}`}>
              {tab.title}
              {tab.changed ? <span aria-label="changed" className="size-1.5 rounded-full bg-[#2f7a5a]" /> : null}
              {on ? <span aria-hidden="true" className="absolute inset-x-0 -bottom-px h-[2.5px] rounded-full bg-[#2f7a5a]" /> : null}
            </button>
          );
        })}
      </div>
      <div role={isRadio ? "radiogroup" : "tabpanel"} aria-label={active.title} className="px-5 pt-1">
        {active.rows.map((row, index) => <Row key={row.key} row={row} handlers={handlers} first={index === 0} />)}
      </div>
    </div>
  );
}
