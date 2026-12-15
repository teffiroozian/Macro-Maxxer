"use client";
import { useRef, useState, type ReactNode } from "react";
import { FormSheet } from "@/components/native/kit/Sheet";
import { cleanMealName, MEAL_NAME_LIMIT } from "@/lib/native/savedLibrary";
import { field, muted, soft } from "./savedStyles";

export default function SavedMealNameSheet({ title, detail, preview, note, initialName = "", submitLabel, onSubmit, onClose }: {
  title: string;
  detail?: string;
  preview?: ReactNode;
  note?: string;
  initialName?: string;
  submitLabel: string;
  onSubmit: (name: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(initialName);
  const input = useRef<HTMLInputElement>(null);
  const clean = cleanMealName(name);
  return (
    <FormSheet title={title} subtitle={detail} onClose={onClose} initialFocusRef={input}
      onSubmit={() => { if (clean) onSubmit(clean); }}
      secondary={{ label: "Cancel", onClick: onClose }}
      primary={{ label: submitLabel, disabled: !clean }}>
      {preview}
      <label className={`mt-1 block text-sm font-semibold ${soft}`}>
        Meal name
        <input ref={input} type="text" value={name} maxLength={MEAL_NAME_LIMIT} autoComplete="off" enterKeyHint="done" placeholder="Name this meal" onChange={(event) => setName(event.target.value)} className={field} />
      </label>
      {note ? <p className={`mt-2 text-sm ${muted}`}>{note}</p> : null}
    </FormSheet>
  );
}
