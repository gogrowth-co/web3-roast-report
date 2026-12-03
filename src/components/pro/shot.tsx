import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Box, regionAround } from "./pen";

/* eslint-disable @typescript-eslint/no-explicit-any */

// The screenshots of the buyer's page plus what is needed to place a box on them.
export interface Shots {
  full?: string; fullHeat?: string; fullFog?: string;
  first?: string; heat?: string; fog?: string;
  pageW: number; pageH: number;
  /** Correction added to every box y (0 unless the pack says otherwise). */
  dy: number;
}

export const ShotCtx = createContext<Shots>({ pageW: 1440, pageH: 900, dy: 0 });
export const useShots = () => useContext(ShotCtx);

export function isBox(b: any): b is Box {
  return !!b && [b.x, b.y, b.width, b.height].every((n) => typeof n === "number" && Number.isFinite(n)) && b.width > 0 && b.height > 0;
}

/** The box as it sits on the screenshot (applies the pack's y correction), or null. */
export function useFix() {
  const s = useShots();
  return (b: any): Box | null => (isBox(b) ? { x: b.x, y: b.y + s.dy, width: b.width, height: b.height } : null);
}

/** True once the element has been on screen (so the pen draws while you watch). */
export function useSeen<T extends Element>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) return; // already in view: drawn
    setSeen(false);
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect(); } }, { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return { ref, seen };
}

/** True on phone-width screens (crops then zoom closer to stay readable). */
export function useNarrow(max = 767) {
  const q = `(max-width:${max}px)`;
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(q).matches);
  useEffect(() => {
    const m = window.matchMedia?.(q);
    if (!m) return;
    const on = () => setNarrow(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, [q]);
  return narrow;
}

export type Layer = "shot" | "heat" | "fog";

interface CropProps {
  region: Box;
  layer?: Layer;
  alt: string;
  /** SVG marks in page pixels. */
  marks?: React.ReactNode;
  /** HTML laid over the crop; place children with at(region, x, y). */
  overlay?: React.ReactNode;
  className?: string;
  /** Force the first-screen image (1440 x 900). */
  first?: boolean;
}

/** A piece of the buyer's page: the screenshot cropped to `region`, with pen marks on top. */
export function Crop({ region: R, layer = "shot", alt, marks, overlay, className = "", first }: CropProps) {
  const s = useShots();
  const { ref, seen } = useSeen<HTMLDivElement>();
  const firstOnly = first || (!s.full && R.y + R.height <= 900);
  const src = firstOnly
    ? layer === "heat" ? s.heat : layer === "fog" ? s.fog : s.first
    : layer === "heat" ? s.fullHeat : layer === "fog" ? s.fullFog : s.full;
  return (
    <div ref={ref} className={`pr-crop ${seen ? "is-seen" : "is-waiting"} ${className}`} style={{ aspectRatio: `${R.width} / ${R.height}` }}>
      {src ? (
        <img src={src} alt={alt} draggable={false}
          style={{ left: `${(-R.x / R.width) * 100}%`, top: `${(-R.y / R.height) * 100}%`, width: `${(s.pageW / R.width) * 100}%`, height: "auto" }} />
      ) : (
        <div className="pr-crop-missing">I could not capture this part of your page.</div>
      )}
      {marks && (
        <svg className="pr-marks" viewBox={`${R.x} ${R.y} ${R.width} ${R.height}`} preserveAspectRatio="none" aria-hidden="true">{marks}</svg>
      )}
      {overlay && <div className="pr-over">{overlay}</div>}
    </div>
  );
}

/** Position style for an overlay item at page point (x, y) inside region R. */
export const at = (R: Box, x: number, y: number, extra: React.CSSProperties = {}): React.CSSProperties => ({
  left: `${((x - R.x) / R.width) * 100}%`, top: `${((y - R.y) / R.height) * 100}%`, ...extra,
});

/** Same as regionAround but with the page height from context. */
export function useRegion() {
  const s = useShots();
  return (b: Box, o?: Parameters<typeof regionAround>[2]) => regionAround(b, s.full ? s.pageH : 900, o);
}

/** One pen stroke. `d` in page pixels. */
export const Pen = ({ d, w = 2.6, delay = 0, dash }: { d: string; w?: number; delay?: number; dash?: boolean }) => (
  <path className={`pen ${dash ? "pen-dash" : "pen-draw"}`} d={d} pathLength={dash ? undefined : 1} strokeWidth={w} vectorEffect="non-scaling-stroke" style={{ ["--d" as string]: `${delay}s` }} />
);

export function Section({ n, id, kicker, title, sub, children, className = "" }: { n: string; id: string; kicker: string; title: React.ReactNode; sub?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} className={`pr-sec ${className}`} aria-labelledby={`${id}-h`}>
      <header className="pr-sec-head">
        <div className="pr-kicker"><b>{n}</b> {kicker}</div>
        <h2 id={`${id}-h`}>{title}</h2>
        {sub && <p className="pr-sub">{sub}</p>}
      </header>
      {children}
    </section>
  );
}

export function CopyBtn({ text, label = "Copy" }: { text: string; label?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" className="pr-copy" onClick={() => { navigator.clipboard?.writeText(text); setOk(true); setTimeout(() => setOk(false), 1500); }}>
      {ok ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} {ok ? "Copied" : label}
    </button>
  );
}

const CHIP_WORDS: Record<string, string> = { pass: "Found", weak: "Weak", missing: "Missing", proven: "Backed up", unproven: "No proof", vague: "Vague" };
export const Chip = ({ s }: { s: string }) => {
  const tone = s === "pass" || s === "proven" ? "ok" : s === "weak" || s === "vague" ? "warn" : "bad";
  return <span className={`pr-chip ${tone}`}>{CHIP_WORDS[s] ?? s}</span>;
};
