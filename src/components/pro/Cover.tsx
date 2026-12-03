import { Crop, Pen, at, useFix, useShots } from "./shot";
import { ovalPath, tightBox, wavyPath } from "./pen";
import { Ed, useShow } from "./edit";

/* eslint-disable @typescript-eslint/no-explicit-any */

/** The opener: the short version next to their first screen, marked up like the hero proof sheet. */
export default function Cover({ p, domain, date }: { p: any; domain: string; date: string }) {
  const s = useShots();
  const show = useShow();
  const fix = useFix();
  const a = p.attention ?? {};
  const hero = p.currentHero ?? {};
  const five = p.fiveSecond;
  const head = fix(hero.headlineBox ?? a.topHeadline?.box);
  const sub = fix(hero.subheadBox);
  const cta = fix(a.topCta?.box ?? hero.ctaBox);
  const R = { x: 0, y: 0, width: 1440, height: 900 };
  const headT = head ? tightBox(head, hero.headline ?? a.topHeadline?.text) : null;
  const subT = sub ? tightBox(sub, hero.subhead) : null;
  const notes: { n: number; text: React.ReactNode; tag?: string }[] = [];
  if (five) notes.push({ n: 1, tag: `5 SEC · ${five.pass ? "PASS" : "FAIL"}`, text: <>A stranger reads it as: <b>{five.readsAs}</b></> });
  else if (hero.headline) notes.push({ n: 1, text: <>Your headline: <b>{hero.headline}</b></> });
  if (five?.missing) notes.push({ n: 2, text: <>Still missing: {five.missing}</> });
  if (a.topCta) notes.push({ n: 3, text: <><b>{a.topCta.text}</b> gets {a.topCta.share}% of the looks. {a.ctaBelowAverage ? "Under the ~4% a main button usually gets." : "About 4% is normal, so this one holds up."}</> });

  // Number the notes 1, 2, 3 in the order they show, and the marks on the screenshot to match.
  const num: Record<number, number> = {};
  notes.forEach((x, i) => { num[x.n] = i + 1; x.n = i + 1; });
  return (
    <div className="pr-cover">
      <div className="pr-cover-left">
        <div className="pr-kicker"><b>PRO ROAST</b> {domain}{date ? ` · ${date}` : ""}</div>
        <h2 className="pr-cover-h">The short version</h2>
        {show(p.verdict) && <p className="pr-verdict"><Ed path={["verdict"]} value={p.verdict} label="The short version" /></p>}
        <dl className="pr-stats">
          {p.benchmark?.score != null && <div><dt>Score</dt><dd>{p.benchmark.score}<small>/100</small></dd></div>}
          {p.benchmark?.of && <div><dt>Beats</dt><dd>{p.benchmark.beats}<small> of {p.benchmark.of}</small></dd><span>top DeFi homepages</span></div>}
          {p.fixes?.length > 0 && <div><dt>Fixes</dt><dd>{p.fixes.length}</dd><span>ready to paste</span></div>}
        </dl>
      </div>

      {(s.first || s.full) && (
        <figure className="pr-sheet pr-cover-sheet">
          <div className="pr-slug"><span>PROOF · {domain}</span><span>FIRST SCREEN · 1440 PX</span></div>
          <div className="pr-sheet-body">
            <Crop region={R} first={!!s.first} alt={`The first screen of ${domain}, marked up`}
              marks={<>
                {headT && <Pen d={ovalPath(headT, 3, 16)} w={3} delay={0.3} />}
                {subT && <Pen d={wavyPath(subT, 4)} w={2.4} delay={0.9} />}
                {cta && <Pen d={ovalPath(cta, 8, 10)} w={3} delay={1.3} />}
              </>}
              overlay={<>
                {headT && <span className="pr-num" style={at(R, Math.max(24, headT.x - headT.width * 0.04 - 46), headT.y + headT.height / 2)}>{num[1] ?? 1}</span>}
                {subT && num[2] && <span className="pr-num" style={at(R, Math.max(24, subT.x - 34), subT.y + subT.height / 2)}>{num[2]}</span>}
                {cta && num[3] && <span className="pr-num" style={at(R, Math.max(24, cta.x - cta.width * 0.04 - 40), cta.y + cta.height / 2)}>{num[3]}</span>}
              </>} />
            <div className="pr-margin">
              {notes.map((n) => (
                <div key={n.n} className="pr-mnote">
                  <span className="pr-num pr-num-static">{n.n}</span>
                  <div>{n.tag && <span className="pr-tag">{n.tag}</span>}<p className="pr-hand">{n.text}</p></div>
                </div>
              ))}
            </div>
          </div>
        </figure>
      )}
    </div>
  );
}
