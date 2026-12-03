import React from "react";
import { Crop, Pen, at, useNarrow, useRegion, useShots } from "./shot";
import { Box, ovalPath, strikePaths, tickPath, tightBox, wavyPath } from "./pen";

export type Mark = "oval" | "strike" | "tick" | "wavy" | "oval+strike";

interface SpotProps {
  box: Box | null;
  /** The words inside the box, used to size the mark to the text. */
  text?: string;
  mark?: Mark;
  seed?: number;
  /** Handwritten note under the crop. */
  note?: React.ReactNode;
  /** Small tag on the crop (mono, red). */
  tag?: string;
  alt: string;
  minW?: number;
  minH?: number;
  maxH?: number;
  /** What to say on the "add it here" card when the box is null. */
  missing?: React.ReactNode;
  /** Tag on that card (defaults to NOT ON YOUR PAGE). */
  missingTag?: string;
  className?: string;
}

/** One marked spot on the buyer's page: a zoomed crop with the red pen, and a note in the margin. */
export function Spot({ box, text, mark = "oval", seed = 1, note, tag, alt, minW = 620, minH = 210, maxH = 420, missing, missingTag, className = "" }: SpotProps) {
  const s = useShots();
  const region = useRegion();
  const narrow = useNarrow();
  // On a phone the crop is ~350 px wide: zoom closer so the words stay readable.
  if (narrow && box) { minW = Math.min(minW, Math.max(box.width + 40, 400)); minH = Math.min(minH, 150); }
  const canShow = !!box && (!!s.full || (!!s.first && box.y + box.height <= 900));
  if (!box || !canShow) {
    return (
      <figure className={`pr-sheet pr-spot pr-spot-missing ${className}`}>
        <div className="pr-addhere" role="note">
          <span className="pr-tag">{missingTag ?? (box ? "NOT IN MY CAPTURE" : "NOT ON YOUR PAGE")}</span>
          <p className="pr-hand">{missing ?? "I could not find this on your page. Add it here."}</p>
        </div>
        {note && <figcaption className="pr-hand pr-spot-note">{note}</figcaption>}
      </figure>
    );
  }
  const t = tightBox(box, text);
  const R = region(box, { minW, minH, maxH });
  const marks: React.ReactNode[] = [];
  if (mark === "oval" || mark === "oval+strike") marks.push(<Pen key="o" d={ovalPath(t, seed, 14)} w={3} delay={0.15} />);
  if (mark === "strike" || mark === "oval+strike") strikePaths(t, seed).forEach((d, i) => marks.push(<Pen key={`s${i}`} d={d} w={2.8} delay={0.45 + i * 0.2} />));
  if (mark === "wavy") marks.push(<Pen key="w" d={wavyPath(t, seed)} w={2.6} delay={0.2} />);
  if (mark === "tick") marks.push(<Pen key="t" d={tickPath(Math.min(R.x + R.width - 30, t.x + t.width + 34), t.y + t.height * 0.85, Math.max(26, Math.min(48, t.height)))} w={3.2} delay={0.2} />);
  return (
    <figure className={`pr-sheet pr-spot ${className}`}>
      <Crop region={R} alt={alt} marks={marks}
        overlay={tag ? <span className="pr-tag pr-tag-on" style={{ left: 8, top: 8 }}>{tag}</span> : undefined} />
      {note && <figcaption className="pr-hand pr-spot-note">{note}</figcaption>}
    </figure>
  );
}
