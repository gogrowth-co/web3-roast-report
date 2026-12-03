import { BarChart3, Sprout, Terminal, User } from "lucide-react";
import { Section } from "./shot";
import { Ed, EdSelect, useEdit, useShow } from "./edit";

/* eslint-disable @typescript-eslint/no-explicit-any */

export const SCORE_WORDS: [string, string][] = [
  ["clarity", "Gets what it is"],
  ["relevance", "Feels it is for them"],
  ["value", "Sees the payoff"],
  ["differentiation", "Sees why you, not others"],
  ["trust", "Trusts it"],
];

const LOOKS: Record<string, { icon: typeof User; tone: string; tagline: string }> = {
  defi_native: { icon: Terminal, tone: "aqua", tagline: "Lives in DeFi" },
  fund_analyst: { icon: BarChart3, tone: "gold", tagline: "Checks the numbers" },
  newcomer: { icon: Sprout, tone: "green", tagline: "New to crypto" },
};

const NEXT_WORDS: Record<string, string> = {
  "read docs": "Opens your docs", bookmark: "Bookmarks it for later", leave: "Leaves the page", "connect wallet": "Connects a wallet",
  "join waitlist": "Joins the waitlist", deposit: "Makes a deposit", "follow on x": "Follows you on X", "sign up": "Signs up",
};
const nextWords = (s?: string) => (s ? NEXT_WORDS[s.toLowerCase()] ?? s.charAt(0).toUpperCase() + s.slice(1) : "");

export const Meter = ({ v, label }: { v: number; label?: string }) => {
  const n = Math.max(0, Math.min(5, Number(v) || 0));
  const tone = n <= 2 ? "bad" : n < 4 ? "warn" : "ok";
  return (
    <span className={`pr-meter ${tone}`} role="img" aria-label={`${label ? `${label}: ` : ""}${n} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= Math.round(n) ? "on" : ""} />)}
    </span>
  );
};

/** Five-point shape of one reader's scores (1 to 5). */
function Radar({ scores, tone }: { scores: any; tone: string }) {
  const c = 70, r = 50, keys = SCORE_WORDS.map(([k]) => k);
  const pt = (i: number, v: number) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / keys.length; return [c + Math.cos(a) * r * (v / 5), c + Math.sin(a) * r * (v / 5)]; };
  const ring = (v: number) => keys.map((_, i) => pt(i, v).join(",")).join(" ");
  const shape = keys.map((k, i) => pt(i, Math.max(0.4, Number(scores?.[k]?.score) || 0)).join(",")).join(" ");
  return (
    <svg className={`pr-radar ${tone}`} viewBox="16 16 108 108" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((v) => <polygon key={v} points={ring(v)} className="ring" />)}
      {keys.map((_, i) => { const [x, y] = pt(i, 5); return <line key={i} x1={c} y1={c} x2={x} y2={y} className="ring" />; })}
      <polygon points={shape} className="shape" />
    </svg>
  );
}

export default function Readers({ p, n }: { p: any; n: string }) {
  const { on } = useEdit();
  const show = useShow();
  const readers: any[] = Array.isArray(p.readers) ? p.readers : [];
  if (!readers.length) return null;
  // Averages follow the scores, so they stay right after Gabriel changes one.
  const avg: Record<string, number> | null = (() => {
    const out: Record<string, number> = {};
    for (const [k] of SCORE_WORDS) {
      const v = readers.map((r) => Number(r.scores?.[k]?.score)).filter((x) => x >= 1 && x <= 5);
      if (v.length) out[k] = Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10;
    }
    return Object.keys(out).length ? out : p.readerAverages ?? null;
  })();
  const SCORE_OPTS = [1, 2, 3, 4, 5].map((v) => ({ v, t: `${v} of 5` }));
  return (
    <Section n={n} id="readers" kicker="THE READERS" title="I sent three Web3 readers to your page"
      sub="Each one lands on it for the first time and tells me what they think it is, what they can do there and why they should care. They are simulated readers built from real Web3 profiles, not a panel of real people.">
      {avg && (
        <div className="pr-avg" aria-label="Average across the three readers, out of 5">
          <span className="pr-avg-h">All three readers, on average</span>
          <div className="pr-avg-grid">
            {SCORE_WORDS.map(([k, w]) => avg[k] != null && (
              <div key={k} className={`pr-avg-i ${avg[k] < 3 ? "bad" : avg[k] < 4 ? "warn" : "ok"}`}>
                <b>{Number(avg[k]).toFixed(1).replace(/\.0$/, "")}<small>/5</small></b><Meter v={avg[k]} label={w} /><span>{w}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="pr-readers">
        {readers.map((r, ri) => {
          const P = (...k: (string | number)[]) => ["readers", ri, ...k];
          const look = LOOKS[r.id] ?? { icon: User, tone: "aqua", tagline: "Web3 reader" };
          const Icon = look.icon;
          return (
            <article key={r.id ?? r.label} className="pr-reader">
              <header className="pr-reader-top">
                <div className={`pr-avatar ${look.tone}`} aria-hidden="true"><Icon /></div>
                <div>
                  <h3>{r.label}</h3>
                  <p className="pr-reader-tag">{look.tagline}</p>
                </div>
                {r.scores && <Radar scores={r.scores} tone={look.tone} />}
              </header>
              {r.brief && <p className="pr-reader-brief">{r.brief}</p>}
              {show(r.quote) && <blockquote className="pr-quote"><span aria-hidden="true">“</span><Ed path={P("quote")} value={r.quote} label={`${r.label}: quote`} /></blockquote>}
              <dl className="pr-qa">
                {show(r.whatIsIt) && <div><dt>What they think it is</dt><dd><Ed path={P("whatIsIt")} value={r.whatIsIt} label={`${r.label}: what they think it is`} /></dd></div>}
                {show(r.whatCanIDo) && <div><dt>What they think they can do</dt><dd><Ed path={P("whatCanIDo")} value={r.whatCanIDo} label={`${r.label}: what they think they can do`} /></dd></div>}
                {show(r.whyShouldI) && <div><dt>Why they would bother</dt><dd><Ed path={P("whyShouldI")} value={r.whyShouldI} label={`${r.label}: why they would bother`} /></dd></div>}
              </dl>
              <ul className="pr-scores">
                {SCORE_WORDS.map(([k, w]) => r.scores?.[k] && (
                  <li key={k} title={on ? undefined : r.scores[k].why}><span>{w}</span>
                    <EdSelect path={P("scores", k, "score")} value={r.scores[k].score} options={SCORE_OPTS} label={`${r.label}: ${w}`}><Meter v={r.scores[k].score} label={w} /></EdSelect>
                  </li>
                ))}
              </ul>
              <details className="pr-why" open={on || undefined}>
                <summary>Why these scores</summary>
                <ul>{SCORE_WORDS.map(([k, w]) => r.scores?.[k] && show(r.scores[k].why) && <li key={k}><b>{w}:</b> <Ed path={P("scores", k, "why")} value={r.scores[k].why} label={`${r.label}: why ${w}`} /></li>)}</ul>
              </details>
              <footer className="pr-reader-foot">
                {show(r.nextStep) && <div className="pr-next"><span>What they do next</span><b>{on ? <Ed path={P("nextStep")} value={r.nextStep} line label={`${r.label}: what they do next`} /> : nextWords(r.nextStep)}</b></div>}
                {show(r.missing) && <p className="pr-hand pr-win">What would win them over: <Ed path={P("missing")} value={r.missing} label={`${r.label}: what would win them over`} /></p>}
              </footer>
            </article>
          );
        })}
      </div>
    </Section>
  );
}
