"use client";
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { FINDINGS, SEVERITY_LABEL, type Finding } from "./findings";

export const ActContext = createContext<(message: string) => void>(() => {});
export const useAct = () => useContext(ActContext);
export const ThemeContext = createContext<"light" | "dark">("light");

export const PAGE = 390;
export const CARD = 354;

const canvas = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d", { willReadFrequently: true });
type RGBA = [number, number, number, number];
function rgba(color: string): RGBA {
  if (!canvas) return [0, 0, 0, 0];
  canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = "#000"; canvas.fillStyle = color; canvas.fillRect(0, 0, 1, 1);
  const d = canvas.getImageData(0, 0, 1, 1).data;
  return [d[0], d[1], d[2], d[3] / 255];
}
const hex = (c: RGBA) => `#${c.slice(0, 3).map((n) => Math.round(n).toString(16).padStart(2, "0")).join("")}`;
const lum = (c: RGBA) => { const [r, g, b] = c.slice(0, 3).map((n) => { const v = n / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a: RGBA, b: RGBA) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const px = (v: string) => String(Math.round(parseFloat(v) * 10) / 10);

type Measure = { base: string; small?: string; low?: string };
function measureEl(el: HTMLElement, text: boolean): Measure {
  const s = getComputedStyle(el);
  const w = Math.round(el.offsetWidth * 10) / 10, h = Math.round(el.offsetHeight * 10) / 10;
  const r = parseFloat(s.borderTopLeftRadius);
  const parts = [`${w}×${h}`];
  if (r) parts.push(`radius ${r >= Math.min(w, h) / 2 ? "pill" : px(s.borderTopLeftRadius)}`);
  const bg = rgba(s.backgroundColor);
  if (bg[3] > 0) parts.push(`fill ${hex(bg)}${bg[3] < 1 ? ` ${Math.round(bg[3] * 100)}%` : ""}`);
  let low: string | undefined;
  if (text) {
    parts.push(`text ${px(s.fontSize)}/${s.fontWeight}`);
    if (bg[3] === 1) { const c = ratio(rgba(s.color), bg); const label = `contrast ${c.toFixed(2)}`; if (c < 4.5) low = label; else parts.push(label); }
  }
  return { base: parts.join("  ·  "), low };
}

export function Spec({ name, file, state, where, children, w, flush, white, measure, text, stage }: {
  name: string; file?: string; state?: string; where?: string; children: ReactNode; w?: number; flush?: boolean; white?: boolean;
  // Selector of the element to measure live, or true for the first element.
  measure?: string | true; text?: boolean; stage?: React.CSSProperties;
}) {
  const act = useAct();
  const ref = useRef<HTMLDivElement>(null);
  const [m, setM] = useState<Measure | null>(null);
  useEffect(() => {
    if (!measure || !ref.current) return;
    const root = ref.current;
    const run = () => {
      const el = measure === true ? root.firstElementChild : root.querySelector(measure);
      if (el instanceof HTMLElement && el.offsetWidth) { const next = measureEl(el, Boolean(text)); setM((prev) => (prev?.base === next.base && prev?.low === next.low ? prev : next)); }
    };
    const ro = new ResizeObserver(run); ro.observe(root);
    const timer = setTimeout(run, 400);
    const mo = new MutationObserver(run); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => { ro.disconnect(); mo.disconnect(); clearTimeout(timer); };
  }, [measure, text]);
  return (
    <div className="sc-spec">
      <div className="sc-cap">
        <strong>{name}{state ? <span style={{ display: "inline", fontWeight: 400 }}> · {state}</span> : null}</strong>
        {where ? <span>{where}</span> : null}
        {file ? <span style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 10.5, overflowWrap: "anywhere" }}>{file}</span> : null}
      </div>
      <div className="sc-scroll">
        <div
          ref={ref}
          className={`sc-stage${flush ? " flush" : ""}${white ? " white" : ""}`}
          style={{ width: w ? (flush ? w : w + 36) : undefined, ...stage }}
          onClickCapture={(event) => {
            const link = (event.target as HTMLElement).closest("a[href]");
            if (!link) return;
            event.preventDefault();
            act(`Would open ${link.getAttribute("href")}`);
          }}
        >{children}</div>
      </div>
      {m ? <div className="sc-meas">{m.base}{m.low ? <i>  ·  {m.low}</i> : null}</div> : null}
    </div>
  );
}

// Renders the whole real component but shows only one part of it, so the same
// role can be compared side by side without rebuilding any markup.
export function Crop({ w = CARD, sel, children }: { w?: number; sel: string; children: ReactNode }) {
  const inner = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const update = () => {
      const t = el.querySelector(sel);
      if (!(t instanceof HTMLElement)) return;
      const a = el.getBoundingClientRect(), b = t.getBoundingClientRect();
      const next = { x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height };
      setBox((p) => (p && Math.abs(p.x - next.x) + Math.abs(p.y - next.y) + Math.abs(p.w - next.w) + Math.abs(p.h - next.h) < 0.5 ? p : next));
    };
    update();
    const ro = new ResizeObserver(update); ro.observe(el);
    const mo = new MutationObserver(update); mo.observe(el, { childList: true, subtree: true });
    return () => { ro.disconnect(); mo.disconnect(); };
  }, [sel]);
  return (
    <div data-crop="" style={{ width: box?.w ?? w, height: box?.h ?? 40, overflow: "hidden" }}>
      <div ref={inner} style={{ display: "flow-root", width: w, transform: box ? `translate(${-box.x}px, ${-box.y}px)` : undefined, visibility: box ? "visible" : "hidden" }}>{children}</div>
    </div>
  );
}

export function Phone({ scene, name, where, state, query = "", height = 844 }: { scene: string; name: string; where?: string; state?: string; query?: string; height?: number }) {
  const theme = useContext(ThemeContext);
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [run, setRun] = useState(0);
  const scale = 0.8;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { setNear(true); io.disconnect(); } }, { rootMargin: "300px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div className="sc-spec">
      <div className="sc-cap" style={{ maxWidth: PAGE * scale }}><strong>{name}{state ? <span style={{ display: "inline", fontWeight: 400 }}> · {state}</span> : null}</strong>{where ? <span>{where}</span> : null}</div>
      <div ref={ref} className="sc-phone" style={{ width: PAGE * scale, height: height * scale }}>
        {near ? <iframe key={`${run}-${theme}`} title={`${name}${state ? `, ${state}` : ""}`} src={`/dev/components/frame?s=${scene}&theme=${theme}${query}`} width={PAGE} height={height} style={{ transform: `scale(${scale})` }} /> : null}
      </div>
      <div className="sc-foot"><button type="button" className="sc-btn" onClick={() => setRun((n) => n + 1)}>Reset</button></div>
    </div>
  );
}

function FindingCard({ f }: { f: Finding }) {
  return (
    <article className="sc-f" id={`f-${f.id}`}>
      <span className={`sc-sev ${f.severity}`}>{f.id} · {SEVERITY_LABEL[f.severity]}</span>
      <h3>{f.title}</h3>
      <p>{f.detail}</p>
      <code>{f.files.join("\n").split("\n").map((x, i) => <span key={i} style={{ display: "block" }}>{x}</span>)}</code>
    </article>
  );
}

export function Findings({ area }: { area: string }) {
  const list = FINDINGS.filter((f) => f.area === area);
  if (!list.length) return null;
  return <div className="sc-find">{list.map((f) => <FindingCard key={f.id} f={f} />)}</div>;
}

export function Section({ id, title, lede, area = id, children }: { id: string; title: string; lede: string; area?: string; children: ReactNode }) {
  return (
    <section className="sc-sec" id={id}>
      <h2>{title}</h2>
      <p className="sc-lede">{lede}</p>
      <div className="sc-row">{children}</div>
      <p className="sc-sub">What is inconsistent or unnecessary here</p>
      <Findings area={area} />
    </section>
  );
}
