"use client";
import { useRef, useState } from "react";
import Link from "@/components/native/NativeLink";
import { FormSheet } from "@/components/native/kit/Sheet";
import Tabs from "@/components/native/kit/Tabs";
import NativeRestaurantLogo from "@/components/native/restaurants/NativeRestaurantLogo";
import { card, field, muted, soft } from "@/components/native/saved/savedStyles";
import {
  FEEDBACK_TOPICS, LIMITS, LOCATION_COUNTS, restaurantKey, sendSubmission,
  type FeedbackMessage, type RestaurantRequest, type Submission,
} from "@/lib/feedback/submission";
import { getAllRestaurants } from "@/lib/restaurants";

// Profile > About forms (audit A3.6). Both send only what is typed here to the
// website (lib/feedback/submission.ts); the note under each says so.
const restaurants = getAllRestaurants();
const label = `mt-4 block text-sm font-semibold ${soft}`;
const firstLabel = label.replace("mt-4", "mt-1");
const note = `mt-4 text-[13px] leading-[18px] ${muted}`;
const FAILED = "Couldn’t send. Check your connection and try again.";

function useSend(onSent: (text: string) => void) {
  const [state, setState] = useState<"idle" | "sending" | "failed">("idle");
  const send = async (submission: Submission, thanks: string) => {
    setState("sending");
    if (await sendSubmission(submission)) onSent(thanks);
    else setState("failed");
  };
  return { sending: state === "sending", failed: state === "failed", send };
}

export function RequestRestaurantSheet({ onClose, onSent }: { onClose: () => void; onSent: (text: string) => void }) {
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [link, setLink] = useState("");
  const [locations, setLocations] = useState<RestaurantRequest["locations"]>();
  const first = useRef<HTMLInputElement>(null);
  const { sending, failed, send } = useSend(onSent);
  const key = restaurantKey(name);
  // Already in the app: same name, or the start of one once it's distinctive.
  const match = key.length >= 3 ? restaurants.find((r) => { const k = restaurantKey(r.name); return k === key || (key.length >= 5 && k.startsWith(key)); }) : undefined;
  const ready = Boolean(name.trim() && city.trim() && state.trim()) && !sending;
  return (
    <FormSheet title="Request a restaurant" onClose={onClose} initialFocusRef={first} tall
      onSubmit={() => { if (ready) void send({ kind: "restaurant", name, city, state, link, locations }, "Thanks! Request sent"); }}
      secondary={{ label: "Cancel", onClick: onClose }}
      primary={{ label: sending ? "Sending…" : "Send request", disabled: !ready }}>
      <label className={firstLabel}>
        Restaurant name
        <input ref={first} type="text" value={name} maxLength={LIMITS.name} autoComplete="off" autoCapitalize="words" enterKeyHint="next" placeholder="e.g. Shake Shack" onChange={(e) => setName(e.target.value)} className={field} />
      </label>
      {match ? (
        <div role="status" className={`mt-2.5 flex items-center gap-3 rounded-2xl p-3 ${card}`}>
          <NativeRestaurantLogo src={match.logo} size={36} />
          <p className="min-w-0 flex-1 text-sm leading-[18px]"><span className="block font-bold">{match.name} is already here</span><span className={muted}>You can still send it for a missing location.</span></p>
          <Link href={`/restaurant/${match.id}`} onClick={onClose} className="shrink-0 rounded-full px-3 py-2 text-sm font-bold text-accent-strong active:bg-slate-100 focus-ring">Open</Link>
        </div>
      ) : null}
      <div className="grid grid-cols-[1.4fr_1fr] gap-2.5">
        <label className={label}>
          City
          <input type="text" value={city} maxLength={LIMITS.city} autoComplete="off" autoCapitalize="words" enterKeyHint="next" placeholder="Your city" onChange={(e) => setCity(e.target.value)} className={field} />
        </label>
        <label className={label}>
          State
          <input type="text" value={state} maxLength={LIMITS.state} autoComplete="off" autoCapitalize="characters" enterKeyHint="next" placeholder="CA" onChange={(e) => setState(e.target.value)} className={field} />
        </label>
      </div>
      <label className={label}>
        Website or Instagram <span className={`font-medium ${muted}`}>(optional)</span>
        <input type="text" inputMode="url" value={link} maxLength={LIMITS.link} autoComplete="off" autoCapitalize="none" autoCorrect="off" enterKeyHint="done" placeholder="shakeshack.com or @shakeshack" onChange={(e) => setLink(e.target.value)} className={field} />
      </label>
      <p className={label}>How many locations? <span className={`font-medium ${muted}`}>(optional)</span></p>
      <Tabs role="choice" size="s" label="How many locations" className="mt-[7px]" value={locations} onChange={setLocations}
        options={LOCATION_COUNTS.map((count) => ({ value: count, label: count }))} />
      {failed ? <p role="alert" className="mt-4 text-sm font-semibold text-error">{FAILED}</p> : null}
      <p className={note}>We only receive what you type here, so we know which restaurants to add next. No name, email or device details are sent.</p>
    </FormSheet>
  );
}

const TOPIC_LABELS: Record<FeedbackMessage["topic"], string> = { Bug: "Bug", "Nutrition looks off": "Nutrition", Idea: "Idea", Other: "Other" };

export function FeedbackSheet({ onClose, onSent }: { onClose: () => void; onSent: (text: string) => void }) {
  const [topic, setTopic] = useState<FeedbackMessage["topic"]>("Bug");
  const [message, setMessage] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const { sending, failed, send } = useSend(onSent);
  const ready = Boolean(message.trim()) && !sending;
  return (
    <FormSheet title="Send feedback" onClose={onClose} initialFocusRef={box} tall
      onSubmit={() => { if (ready) void send({ kind: "feedback", topic, message }, "Thanks! Feedback sent"); }}
      secondary={{ label: "Cancel", onClick: onClose }}
      primary={{ label: sending ? "Sending…" : "Send feedback", disabled: !ready }}>
      <p className={firstLabel}>What’s it about?</p>
      <Tabs role="choice" size="s" label="What’s it about" className="mt-[7px]" value={topic} onChange={setTopic}
        options={FEEDBACK_TOPICS.map((t) => ({ value: t, label: TOPIC_LABELS[t] }))} />
      <label className={label}>
        Message
        <textarea ref={box} value={message} maxLength={LIMITS.message} rows={6}
          placeholder={topic === "Nutrition looks off" ? "Which restaurant and item, and what looks wrong?" : topic === "Bug" ? "What happened, and on which screen?" : "Tell us what you think"}
          onChange={(e) => setMessage(e.target.value)} className={`${field} h-auto min-h-[148px] resize-none py-3 text-[16px] font-medium leading-[22px]`} />
      </label>
      {failed ? <p role="alert" className="mt-4 text-sm font-semibold text-error">{FAILED}</p> : null}
      <p className={note}>We only receive your message and topic, to fix problems and improve the app. No name, email or device details are sent, so we can’t reply.</p>
    </FormSheet>
  );
}
