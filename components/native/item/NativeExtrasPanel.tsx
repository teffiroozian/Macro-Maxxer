"use client";
import { useState } from "react";
import { Segmented } from "../builder/NativeOrderingBuilder";
import { CustomizeRowView, type CustomizeHandlers } from "./NativeCustomizeGroup";
import { extrasTabLabel, unitRowMacros, type CustomizeGroup } from "./nativeItemModel";
import NativeSortControl, { sortByMacros, type ChoiceSort } from "./NativeSortControl";

// Dipping sauces and condiments right on the page, for items you dip (nuggets, minis,
// strips). One tab per add-on group, dipping sauces first and open by default.
export default function NativeExtrasPanel({ title, groups, handlers }: { title: string; groups: CustomizeGroup[]; handlers: CustomizeHandlers }) {
  const [activeId, setActiveId] = useState(groups[0]?.id);
  const [sort, setSort] = useState<ChoiceSort>("lowest-calories");
  const active = groups.find((g) => g.id === activeId) ?? groups[0];
  if (!active) return null;
  return (
    <div className="flex flex-col px-5">
      {groups.length > 1 ? (
        <div className="-mx-2">
          <Segmented label={title} options={groups.map((g) => ({ id: g.id, label: extrasTabLabel(g.title) }))} selected={active.id} onSelect={setActiveId} />
        </div>
      ) : null}
      <NativeSortControl title={extrasTabLabel(active.title)} sort={sort} onChange={setSort} className="pt-1" />
      <div role="group" aria-label={extrasTabLabel(active.title)}>
        {sortByMacros(active.rows, sort, unitRowMacros, (r) => r.name === "None").map((row, index) => <CustomizeRowView key={row.key} row={row} handlers={handlers} first={index === 0} />)}
      </div>
    </div>
  );
}
