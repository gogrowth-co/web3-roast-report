import { useEffect, useState } from "react";
import { CopyBtn, Crop, Section, at, useFix, useShots } from "./shot";
import { Box } from "./pen";
import { Ed, useEdit, useShow } from "./edit";

/* eslint-disable @typescript-eslint/no-explicit-any */

type Ink = { bg: string; ink: string };
const ANGLES: Record<string, string> = {
  "category-first": "Say what it is", "outcome-first": "Lead with the payoff", "proof-first": "Lead with proof",
  "audience-first": "Name who it is for", "problem-first": "Start with the problem",
};
const angleName = (a?: string) => (a ? ANGLES[a] ?? a.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase()) : "");

/** Reads the background and the text colour inside each box of the first screenshot. */
function useInks(src: string | undefined, boxes: (Box | null)[]): (Ink | null)[] {
  const [inks, setInks] = useState<(Ink | null)[]>(boxes.map(() => null));
  const key = boxes.map((b) => (b ? `${b.x},${b.y},${b.width},${b.height}` : "-")).join("|");
  useEffect(() => {
    if (!src) return;
    let dead = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        const g = c.getContext("2d", { willReadFrequently: true });
        if (!g) return;
        g.drawImage(img, 0, 0);
        const k = img.naturalWidth / 1440;
        const out = boxes.map((b) => {
          if (!b) return null;
          const d = g.getImageData(Math.max(0, b.x * k), Math.max(0, b.y * k), Math.max(1, b.width * k), Math.max(1, b.height * k)).data;
          const counts = new Map<string, { n: number; rgb: number[] }>();
          const px: number[][] = [];
          const step = Math.max(4, Math.floor(d.length / 4 / 3000)) * 4;
          for (let i = 0; i < d.length; i += step) {
            const rgb = [d[i], d[i + 1], d[i + 2]];
            px.push(rgb);
            const q = rgb.map((v) => v >> 4).join(",");
            const e = counts.get(q);
            if (e) e.n++; else counts.set(q, { n: 1, rgb });
          }
          let bg = [255, 255, 255], best = 0;
          counts.forEach((e) => { if (e.n > best) { best = e.n; bg = e.rgb; } });
          let ink = bg, far = -1;
          for (const p of px) { const dist = (p[0] - bg[0]) ** 2 + (p[1] - bg[1]) ** 2 + (p[2] - bg[2]) ** 2; if (dist > far) { far = dist; ink = p; } }
          if (far < 2000) ink = (bg[0] + bg[1] + bg[2]) / 3 > 140 ? [22, 24, 28] : [255, 255, 255];
          return { bg: `rgb(${bg.join(",")})`, ink: `rgb(${ink.join(",")})` };
        });
        if (!dead) setInks(out);
      } catch { /* a tainted canvas: keep the plain look */ }
    };
    img.src = src;
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, key]);
  return inks;
}

/** Largest font size (page px) at which the text fits the box. */
function fit(text: string, w: number, h: number, maxFs: number, charW: number, maxLines = 3) {
  for (let fs = maxFs; fs > 8; fs -= 0.5) {
    const lines = Math.ceil((text.length * fs * charW) / w);
    if (lines <= maxLines && lines * fs * 1.18 <= h * 1.15) return { fs, lines };
  }
  return { fs: 8, lines: maxLines };
}

const cq = (px: number) => `${(px / 1440) * 100}cqw`;

export default function HeroOptions({ p, n, domain }: { p: any; n: string; domain: string }) {
  const s = useShots();
  const fix = useFix();
  const opts: any[] = Array.isArray(p.heroRewrites) ? p.heroRewrites : [];
  const hero = p.currentHero ?? {};
  const head = fix(hero.headlineBox), sub = fix(hero.subheadBox), cta = fix(hero.ctaBox);
  const inks = useInks(s.first ?? s.full, [head, sub, cta]);
  const [pick, setPick] = useState(opts.length ? 1 : 0);
  const { on } = useEdit();
  const show = useShow();
  if (!opts.length) return null;
  const canMock = !!(s.first || s.full) && !!head;
  const R: Box = { x: 0, y: 0, width: 1440, height: 900 };
  const centred = (b: Box) => Math.abs(b.x + b.width / 2 - 720) < 60;
  const variants = [{ angle: "now", headline: hero.headline, subhead: hero.subhead, cta: hero.cta }, ...opts];

  const patch = (b: Box | null, text: string | undefined, ink: Ink | null, kind: "h" | "s" | "c") => {
    if (!b) return null;
    text = text ?? "";
    const pad = kind === "c" ? 3 : 6;
    const w = kind === "c" ? Math.max(b.width, text.length * b.height * 0.62) : b.width;
    const x = kind === "c" ? b.x + b.width / 2 - w / 2 : b.x;
    const maxFs = kind === "h" ? b.height * 0.86 : kind === "s" ? Math.min(26, b.height * 0.8) : b.height * 0.8;
    const { fs } = fit(text || " ", w, b.height, maxFs, kind === "h" ? 0.62 : kind === "c" ? 0.58 : 0.52, kind === "c" ? 1 : kind === "h" ? 2 : 3);
    return (
      <div className={`pr-patch pr-patch-${kind}`} style={{
        ...at(R, x - pad, b.y - pad), width: `${((w + pad * 2) / 1440) * 100}%`, height: `${((b.height + pad * 2) / 900) * 100}%`,
        background: ink?.bg ?? (kind === "c" ? "#16181C" : "#fff"), color: ink?.ink ?? (kind === "c" ? "#fff" : "#16181C"),
        boxShadow: `0 0 ${cq(10)} ${cq(6)} ${ink?.bg ?? "#fff"}`, fontSize: cq(fs), justifyContent: centred(b) ? "center" : "flex-start", textAlign: centred(b) ? "center" : "left",
      }}>{text}</div>
    );
  };

  const mock = (v: any, i: number) => canMock ? (
    <div className="pr-mock-stage" key={i}>
      <Crop region={R} first={!!s.first} alt={i === 0 ? `Your first screen today` : `Your first screen with option ${String.fromCharCode(64 + i)} dropped in`}
        overlay={i === 0 ? undefined : <>{patch(head, v.headline, inks[0], "h")}{patch(sub, v.subhead, inks[1], "s")}{patch(cta, v.cta, inks[2], "c")}</>} />
    </div>
  ) : (
    <div className="pr-browser" key={i}>
      <div className="pr-browser-bar"><i /><i /><i /><span>{domain}</span></div>
      <div className="pr-browser-body">
        {v.headline && <p className="h">{v.headline}</p>}
        {v.subhead && <p className="s">{v.subhead}</p>}
        {v.cta && <span className="c">{v.cta}</span>}
      </div>
    </div>
  );

  return (
    <Section n={n} id="hero" kicker="HERO OPTIONS" title="Your first screen, three new ways"
      sub={canMock ? "I dropped each new headline, line and button into your own first screen, so you can see it before you build it. Pick one or mix the parts." : "Each option as it would read on your first screen. Pick one or mix the parts."}>
      <div className="pr-tabs pr-hero-tabs" role="tablist" aria-label="Hero options">
        {variants.map((v, i) => (
          <button key={i} role="tab" aria-selected={pick === i} className={pick === i ? "on" : ""} onClick={() => setPick(i)}>
            <b>{i === 0 ? "Now" : `Option ${String.fromCharCode(64 + i)}`}</b><span>{i === 0 ? "Your page today" : angleName(v.angle)}</span>
          </button>
        ))}
      </div>
      <div className="pr-hero">
        {variants.map((v, i) => (
          <div key={i} className={`pr-hero-v ${pick === i ? "on" : ""}`} role="tabpanel">
            <div className="pr-print-label">{i === 0 ? "Now" : `Option ${String.fromCharCode(64 + i)}: ${angleName(v.angle)}`}</div>
            <div className="pr-sheet pr-mock">
              <div className="pr-slug"><span>{i === 0 ? "NOW" : `OPTION ${String.fromCharCode(64 + i)} · ${angleName(v.angle).toUpperCase()}`}</span><span>{domain}</span></div>
              {mock(v, i)}
            </div>
            <div className="pr-hero-copy">
              {i === 0 && !on ? (
                <p className="pr-help">This is your first screen as a visitor sees it today. Switch to an option to see the new words in place.</p>
              ) : i === 0 ? (
                <dl>
                  <p className="pr-help">Their hero today, as I read it (used in the attention notes and the cover).</p>
                  <div><dt>Headline</dt><dd className="h"><Ed path={["currentHero", "headline"]} value={hero.headline} label="Current headline" /></dd></div>
                  <div><dt>Line under it</dt><dd><Ed path={["currentHero", "subhead"]} value={hero.subhead} label="Current line under the headline" /></dd></div>
                  <div><dt>Main button</dt><dd><Ed path={["currentHero", "cta"]} value={hero.cta} line label="Current main button" /></dd></div>
                </dl>
              ) : (
                <>
                  <dl>
                    {on && <div><dt>Tab name (the angle)</dt><dd><Ed path={["heroRewrites", i - 1, "angle"]} value={angleName(v.angle)} line label={`Option ${String.fromCharCode(64 + i)}: angle`} /></dd></div>}
                    {show(v.headline) && <div><dt>Headline</dt><dd className="h"><Ed path={["heroRewrites", i - 1, "headline"]} value={v.headline} label={`Option ${String.fromCharCode(64 + i)}: headline`} /></dd></div>}
                    {show(v.subhead) && <div><dt>Line under it</dt><dd><Ed path={["heroRewrites", i - 1, "subhead"]} value={v.subhead} label={`Option ${String.fromCharCode(64 + i)}: line under it`} /></dd></div>}
                    {show(v.cta) && <div><dt>Main button</dt><dd>{on ? <Ed path={["heroRewrites", i - 1, "cta"]} value={v.cta} line label={`Option ${String.fromCharCode(64 + i)}: main button`} /> : <span className="pr-btnmock">{v.cta}</span>}</dd></div>}
                  </dl>
                  <CopyBtn text={[v.headline, v.subhead, v.cta].filter((x) => x && String(x).trim()).join("\n")} label="Copy all three" />
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}
