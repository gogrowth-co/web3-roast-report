import { useEffect, useRef, useState } from "react";
import { Crop, Pen, Section, at, useFix, useShots } from "./shot";
import { Box, ovalPath, tightBox } from "./pen";

/* eslint-disable @typescript-eslint/no-explicit-any */

type Tab = "focus" | "heat" | "share" | "contrast";
type Item = { label: string; text: string; share: number; box: Box | null; main?: boolean };

const ROLE: Record<string, string> = { headline: "Headline", button: "Button", cta: "Button", image: "Image", text: "Text", logo: "Logo", nav: "Menu" };
const role = (r?: string) => ROLE[r ?? ""] ?? (r ? r.charAt(0).toUpperCase() + r.slice(1) : "Part");
/** "Image" alone says nothing when there are three: name where it sits. */
const roleAt = (r: string | undefined, b: any) => {
  const w = role(r);
  if (w !== "Image" || !b) return w;
  const cx = b.x + b.width / 2;
  return `Image, ${cx < 560 ? "left" : cx > 880 ? "right" : "centre"}`;
};
const pct = (n: any) => `${Number(n).toFixed(1).replace(/\.0$/, "")}%`;
/** A ratio of about 1 means the text has the colour of its background, which a visible button cannot: treat it as not measured. */
const measured = (r: any) => typeof r === "number" && r > 1.05;

const TABS: { id: Tab; label: string; q: string }[] = [
  { id: "focus", label: "What gets seen", q: "Are the most important things seen?" },
  { id: "heat", label: "Where the eye goes", q: "Does attention go where you want it?" },
  { id: "share", label: "Share of attention", q: "How much of the attention each part gets" },
  { id: "contrast", label: "Easy to read?", q: "Can people read your buttons?" },
];

export default function Attention({ p, n }: { p: any; n: string }) {
  const s = useShots();
  const fix = useFix();
  const a = p.attention;
  const [tab, setTab] = useState<Tab>("focus");
  const [whole, setWhole] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [open, setOpen] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  // Zooming in on a phone: start in the middle of the page, where the headline usually is.
  useEffect(() => { const el = frameRef.current; if (el && zoom) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2; }, [zoom, whole]);
  // A page barely taller than one screen has nothing more to show in "Whole page".
  const hasWhole = !!s.full && s.pageH >= 1100;
  const showWhole = whole && hasWhole;

  if (!a) {
    return (
      <Section n={n} id="attention" kicker="ATTENTION" title="Where people look">
        <p className="pr-empty">Your page blocked my attention capture, so I judged the rest of this pack from the page itself.</p>
      </Section>
    );
  }

  const five = p.fiveSecond;
  const hero = p.currentHero ?? {};
  // First screen: headline, main button, and whatever else pulls the eye.
  const firstItems: Item[] = [];
  const seen = new Set<string>();
  const push = (it: Item) => { const k = it.box ? `${it.box.x},${it.box.y},${it.box.width}` : it.text; if (seen.has(k)) return; seen.add(k); firstItems.push(it); };
  if (a.topHeadline) push({ label: "Headline", text: a.topHeadline.text, share: a.topHeadline.share, box: fix(a.topHeadline.box) });
  if (a.topCta) push({ label: "Main button", text: a.topCta.text, share: a.topCta.share, box: fix(a.topCta.box), main: true });
  (a.others ?? []).forEach((o: any) => push({ label: roleAt(o.role, o.box), text: o.text, share: o.share, box: fix(o.box) }));
  firstItems.sort((x, y) => y.share - x.share);

  const page = a.page;
  const screens: any[] = Array.isArray(page?.screens) ? page.screens : [];
  const areas: (Item & { screen: number })[] = (page?.areas ?? []).map((x: any) => ({ label: role(x.role), text: x.text, share: x.share, box: fix(x.box), screen: x.screen }));
  const low: any[] = Array.isArray(a.lowContrast) ? a.lowContrast : [];

  const items = showWhole ? areas : firstItems;
  const R: Box = showWhole ? { x: 0, y: 0, width: s.pageW, height: s.pageH } : { x: 0, y: 0, width: 1440, height: 900 };
  const layer = tab === "focus" ? "fog" : tab === "heat" ? "heat" : "shot";
  const maxShare = Math.max(1, ...items.map((i) => i.share));

  // Tiny shares only clutter the picture; they stay in the list.
  const boxes = tab === "share" ? items.filter((i) => i.box && i.share >= 0.5 && (showWhole || i.box.y < 900)) : [];
  const lows = tab === "contrast" ? low.map((l) => ({ ...l, box: fix(l.box) })).filter((l) => l.box) : [];
  // Not measurable (gradient behind it): still point at the main button, with a dashed pen.
  const unmeasured = tab === "contrast" && !showWhole && !low.length && a.topCta && a.topCta.contrast == null ? fix(a.topCta.box) : null;

  const frame = (
    <Crop region={R} layer={layer} first={!showWhole && !!s.first} alt={`${TABS.find((t) => t.id === tab)?.label} of ${showWhole ? "your whole page" : "your first screen"}`}
      marks={<>
        {boxes.map((b, i) => <rect key={i} className={`pr-abox ${b.main ? "main" : ""}`} x={b.box!.x} y={b.box!.y} width={b.box!.width} height={b.box!.height} vectorEffect="non-scaling-stroke" />)}
        {lows.map((l, i) => <Pen key={i} d={ovalPath(l.box, 20 + i, 14)} w={3} />)}
        {unmeasured && <Pen d={ovalPath(unmeasured, 27, 14)} w={2.6} dash />}
        {showWhole && screens.filter((sc) => sc.y > 0).map((sc) => <line key={sc.index} className="pr-fold" x1={0} x2={s.pageW} y1={sc.y} y2={sc.y} vectorEffect="non-scaling-stroke" />)}
      </>}
      overlay={<>
        {boxes.map((b, i) => (
          <span key={i} className={`pr-alabel ${b.main ? "main" : ""}`} style={at(R, b.box!.x, b.box!.y)}>{b.label} {pct(b.share)}</span>
        ))}
        {tab === "focus" && !showWhole && [fix(hero.headlineBox ?? a.topHeadline?.box), fix(hero.subheadBox), fix(a.topCta?.box ?? hero.ctaBox)].map((b0, i) => { const b = b0 && tightBox(b0, [hero.headline ?? a.topHeadline?.text, hero.subhead, undefined][i]); return b && (
          <span key={`q${i}`} className="pr-num" style={at(R, Math.max(24, b.x - 34), b.y + b.height / 2)}>{i + 1}</span>); })}
        {showWhole && screens.map((sc) => (
          <span key={sc.index} className="pr-screenlabel" style={{ top: `${((sc.y - R.y) / R.height) * 100}%`, right: 6 }}>SCREEN {sc.index + 1} · {pct(sc.share)}</span>
        ))}
      </>} />
  );

  // Heatmap reading: does something other than the headline or button win the first screen?
  const top = firstItems[0];
  const headShare = Number(a.topHeadline?.share ?? 0), ctaShare = Number(a.topCta?.share ?? 0);
  let heatLine = "";
  if (top && top.label !== "Headline" && top.label !== "Main button") {
    heatLine = top.share > headShare + ctaShare
      ? `${top.label.startsWith("Image") ? `The ${top.label.replace("Image, ", "")} image` : `The ${top.label.toLowerCase()} "${top.text}"`} takes ${pct(top.share)} of the looks: more than your headline and main button together (${pct(headShare + ctaShare)}).`
      : `${top.label.startsWith("Image") ? `The ${top.label.replace("Image, ", "")} image` : `"${top.text}"`} pulls more looks than your headline.`;
  } else if (top) heatLine = `Your ${top.label.toLowerCase()} gets the most looks on the first screen. That is what you want.`;

  const bars = (list: Item[], limit = 8) => (
    <ul className="pr-bars">
      {list.slice(0, limit).map((it, i) => (
        <li key={i} className={it.main ? "main" : ""}>
          <span className="pr-bar-l"><b>{it.label}</b> {it.text && it.text !== "an image" ? `"${it.text}"` : ""}</span>
          <span className="pr-bar-t"><i style={{ width: `${(it.share / maxShare) * 100}%` }} /></span>
          <span className="pr-bar-v">{pct(it.share)}</span>
        </li>
      ))}
    </ul>
  );

  const panels: Record<Tab, React.ReactNode> = {
    focus: (
      <>
        <p className="pr-help">The dark parts are what most visitors never look at in the first seconds. What stays in the light is what they take in. Three things need to be in the light:</p>
        <ol className="pr-three">
          <li className={five ? (five.pass ? "ok" : "bad") : ""}>
            <b>What is it?</b>
            <span>{a.topHeadline ? <>Your headline "{a.topHeadline.text}" gets {pct(a.topHeadline.share)} of the looks.</> : "I could not find a clear headline."}{five?.readsAs ? <> In five seconds it reads as: <em>{five.readsAs}</em></> : null}</span>
          </li>
          <li className={five?.missing ? "warn" : "ok"}>
            <b>Why should I care?</b>
            <span>{hero.subhead ? <>Your line under the headline: "{hero.subhead}"</> : "There is no line under the headline that says why it matters."}{five?.missing ? <> Still missing: {five.missing}</> : null}</span>
          </li>
          <li className={a.topCta ? (a.ctaBelowAverage ? "bad" : "ok") : "bad"}>
            <b>Where do I go next?</b>
            <span>{a.topCta ? <>Your main button "{a.topCta.text}" gets {pct(a.topCta.share)}. A main button usually gets about 4% of the first screen{a.ctaBelowAverage ? ", so yours is easy to miss." : ", so yours holds up."}</> : "I could not find a main button on the first screen."}</span>
          </li>
        </ol>
      </>
    ),
    heat: (
      <>
        <p className="pr-help">Red is where most eyes land, yellow gets a look, blue gets a glance. Ask yourself: is the red on the thing you want people to read or click?</p>
        {heatLine && <p className="pr-hand pr-callout">{heatLine}</p>}
        {bars(firstItems, 6)}
      </>
    ),
    share: showWhole ? (
      <>
        <p className="pr-help">How the looks spread down your whole page, screen by screen. Each number on a box is its share of the looks on its own screen.</p>
        {screens.length > 1 && (
          <div className="pr-screens" role="img" aria-label={`Share of looks per screen: ${screens.map((sc) => `screen ${sc.index + 1} ${pct(sc.share)}`).join(", ")}`}>
            {screens.map((sc) => {
              const m = Math.max(...screens.map((x) => x.share));
              return <div key={sc.index} className={sc.share === m ? "top" : ""}><i style={{ height: `${(sc.share / m) * 100}%` }} /><b>{pct(sc.share)}</b><span>{sc.index + 1}</span></div>;
            })}
          </div>
        )}
        <p className="pr-mini">Screens down the page (1 is the first screen)</p>
        {bars([...areas].sort((x, y) => y.share - x.share), 8)}
      </>
    ) : (
      <>
        <p className="pr-help">Each box shows the share of the first-screen looks that part gets. A main button usually gets about 4%.</p>
        {a.topCta && (
          <div className={`pr-bench ${a.ctaBelowAverage ? "bad" : "ok"}`}>
            <div className="pr-bench-track"><i className="you" style={{ left: `${Math.min(100, (ctaShare / 8) * 100)}%` }} /><i className="avg" style={{ left: "50%" }} /></div>
            <div className="pr-bench-l"><span>Your main button <b>{pct(ctaShare)}</b></span><span>Usual <b>about 4%</b></span></div>
          </div>
        )}
        {bars(firstItems, 8)}
      </>
    ),
    contrast: (
      <>
        <p className="pr-help">Text needs to stand out from its background: at least 4.5 to 1 for normal text and 3 to 1 for big text. Below that, people skim past it.</p>
        {low.length === 0 && a.topCta && a.topCta.contrast == null ? (
          <p className="pr-low-note">I could not measure your main button "{a.topCta.text}": there is a gradient or a picture behind it, so there is no single background colour to check it against. Look at it on a phone in daylight. If you have to squint, darken the button or the text.</p>
        ) : low.length === 0 ? <p className="pr-okline">Every button I checked is easy to read.</p> : (
          <ul className="pr-low">
            {low.map((l, i) => (
              <li key={i}><b>"{l.text}"</b>{measured(l.ratio) ? <> is {Number(l.ratio).toFixed(1)} to 1. Make the text or the button darker until it reaches 4.5 to 1.</> : <> flagged as low contrast, but I could not measure it reliably. Check it with a contrast checker before you change it.</>}</li>
            ))}
          </ul>
        )}
      </>
    ),
  };

  return (
    <Section n={n} id="attention" kicker="ATTENTION" title="Where people look"
      sub="I ran your page through an attention model. It predicts where eyes land in the first few seconds. It is a prediction, not a recording of real visitors.">
      <div className="pr-att-bar">
        <div className="pr-tabs" role="tablist" aria-label="Attention views">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? "on" : ""} onClick={() => setTab(t.id)}>{t.label}</button>
          ))}
        </div>
        {hasWhole && (
          <div className="pr-seg" role="group" aria-label="How much of the page">
            <button aria-pressed={!whole} className={!whole ? "on" : ""} onClick={() => setWhole(false)}>First screen</button>
            <button aria-pressed={whole} className={whole ? "on" : ""} onClick={() => setWhole(true)}>Whole page</button>
          </div>
        )}
      </div>
      <div className="pr-att">
        <div className="pr-att-frame">
          <div className={`pr-sheet pr-att-sheet ${showWhole ? "tall" : ""}`}>
            <div className="pr-slug"><span>{TABS.find((t) => t.id === tab)?.label.toUpperCase()}</span><span>{showWhole ? `WHOLE PAGE · ${s.pageH} PX` : "FIRST SCREEN · 1440 × 900"}</span></div>
            <div ref={frameRef} className={`pr-frame ${showWhole ? "whole" : ""} ${zoom ? "zoom" : ""} ${open ? "open" : ""}`} tabIndex={showWhole || zoom ? 0 : undefined}
              aria-label={showWhole ? "Whole page, scroll to see it all" : undefined}>
              <div className="pr-frame-in">{frame}</div>
            </div>
            <div className="pr-frame-tools">
              <button type="button" onClick={() => setZoom(!zoom)} aria-pressed={zoom}>{zoom ? "Fit to screen" : "Zoom in"}</button>
              {showWhole && <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? "Show less" : "Show the whole page"}</button>}
            </div>
          </div>
        </div>
        <div className="pr-att-panel">
          {TABS.map((t) => (
            <div key={t.id} className={`pr-pane ${tab === t.id ? "on" : ""}`} role="tabpanel">
              <h3>{t.q}</h3>
              {panels[t.id]}
            </div>
          ))}
        </div>
      </div>
    </Section>
  );
}
