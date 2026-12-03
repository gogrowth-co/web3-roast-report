import { useEffect, useMemo, useState } from "react";
import { ShotCtx, Shots } from "./shot";
import Cover from "./Cover";
import Readers from "./Readers";
import Attention from "./Attention";
import Trust from "./Trust";
import Fixes from "./Fixes";
import HeroOptions from "./HeroOptions";
import { Claims, Jargon } from "./Words";
import SectionOrder from "./SectionOrder";
import { Ed, EditCtx, EditApi } from "./edit";
import "./pro.css";

/* eslint-disable @typescript-eslint/no-explicit-any */

function loomEmbed(url: string): string | null {
  const loom = /loom\.com\/share\/([a-f0-9]+)/i.exec(url);
  if (loom) return `https://www.loom.com/embed/${loom[1]}`;
  const yt = /(?:youtu\.be\/|v=)([\w-]{11})/.exec(url);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  const vimeo = /vimeo\.com\/(\d+)/.exec(url);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return null;
}

const NAV = [
  ["readers", "Readers"], ["attention", "Attention"], ["trust", "Trust"], ["fixes", "Fixes"],
  ["hero", "Hero options"], ["jargon", "Plain words"], ["claims", "Claims"], ["order", "Page order"],
];

/** The delivered Pro Roast pack: their own page, marked up in red pen. */
export default function PackView({ order, domain, pack, edit }: { order: any; domain: string; pack?: any; edit?: EditApi }) {
  const p = pack ?? order.pack;
  const editing = !!edit?.on;
  const images = order.heatmapImages ?? order.heatmap?.images ?? {};
  const pageHeight = Number(p?.attention?.page?.height) || 0;
  const [natH, setNatH] = useState(0);
  useEffect(() => {
    if (pageHeight || !images.full_screenshot) return;
    const img = new Image();
    img.onload = () => setNatH(Math.round((img.naturalHeight * 1440) / (img.naturalWidth || 1440)));
    img.src = images.full_screenshot;
  }, [pageHeight, images.full_screenshot]);

  const shots: Shots = useMemo(() => ({
    full: images.full_screenshot, fullHeat: images.full_heatmap, fullFog: images.full_fog,
    first: images.screenshot, heat: images.heatmap, fog: images.fog,
    pageW: 1440, pageH: pageHeight || natH || 900,
    dy: Number(p?.boxOffsetY) || 0,
  }), [images.full_screenshot, images.full_heatmap, images.full_fog, images.screenshot, images.heatmap, images.fog, pageHeight, natH, p?.boxOffsetY]);

  if (!p) return null;
  // Gabriel's note can be rewritten in the pack; it wins over the one sent with the video.
  const note: string | null = typeof p.note === "string" ? p.note : order.note ?? null;
  const embed = order.loomUrl ? loomEmbed(order.loomUrl) : null;
  const when = order.deliveredAt ?? p.builtAt;
  const date = when ? new Date(when).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
  const has: Record<string, boolean> = {
    readers: p.readers?.length > 0, attention: true, trust: p.trust?.length > 0 || !!p.benchmark, fixes: p.fixes?.length > 0 || editing,
    hero: p.heroRewrites?.length > 0, jargon: p.jargon?.length > 0, claims: p.claims?.length > 0, order: p.sectionOrder?.length > 0 || (editing && Array.isArray(p.sectionOrder)),
  };
  const nums: Record<string, string> = {};
  let k = 0;
  NAV.forEach(([id]) => { if (has[id]) nums[id] = String(++k).padStart(2, "0"); });

  return (
    <EditCtx.Provider value={edit ?? { on: false, change: () => {} }}>
    <ShotCtx.Provider value={shots}>
      <div className={`pr ${editing ? "pr-editing" : ""}`}>
        <Cover p={p} domain={domain} date={date} />

        {(note || order.loomUrl || editing) && (
          <section className="pr-sec pr-walk" aria-label="My walkthrough">
            <div className="pr-kicker"><b>VIDEO</b> MY WALKTHROUGH</div>
            <h2>I walk you through your page and this pack</h2>
            {(note || editing) && <p className="pr-hand pr-walk-note"><Ed path={["note"]} value={note} label="My note on top of the pack" placeholder="One line from you on top of the pack (empty hides it)" /></p>}
            {embed ? (
              <div className="pr-video"><iframe src={embed} allowFullScreen title="Pro Roast walkthrough video" /></div>
            ) : order.loomUrl ? <a className="pr-link" href={order.loomUrl} target="_blank" rel="noreferrer">Watch the video</a> : null}
            {order.loomUrl && <p className="pr-print-only">Video: {order.loomUrl}</p>}
          </section>
        )}

        <nav className="pr-nav" aria-label="Sections of this pack">
          {NAV.filter(([id]) => has[id]).map(([id, label]) => <a key={id} href={`#${id}`}><b>{nums[id]}</b>{label}</a>)}
        </nav>

        {has.readers && <Readers p={p} n={nums.readers} />}
        <Attention p={p} n={nums.attention} />
        {has.trust && <Trust p={p} n={nums.trust} />}
        {has.fixes && <Fixes p={p} n={nums.fixes} />}
        {has.hero && <HeroOptions p={p} n={nums.hero} domain={domain} />}
        {has.jargon && <Jargon p={p} n={nums.jargon} />}
        {has.claims && <Claims p={p} n={nums.claims} />}
        {has.order && <SectionOrder p={p} n={nums.order} />}
      </div>
    </ShotCtx.Provider>
    </EditCtx.Provider>
  );
}
