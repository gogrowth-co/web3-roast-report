import { BarChart3, Sprout, Terminal, User } from "lucide-react";
import { Section } from "./shot";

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
  const readers: any[] = Array.isArray(p.readers) ? p.readers : [];
  if (!readers.length) return null;
  const avg = p.readerAverages;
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
        {readers.map((r) => {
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
              {r.quote && <blockquote className="pr-quote"><span aria-hidden="true">“</span>{r.quote}</blockquote>}
              <dl className="pr-qa">
                <div><dt>What they think it is</dt><dd>{r.whatIsIt}</dd></div>
                <div><dt>What they think they can do</dt><dd>{r.whatCanIDo}</dd></div>
                <div><dt>Why they would bother</dt><dd>{r.whyShouldI}</dd></div>
              </dl>
              <ul className="pr-scores">
                {SCORE_WORDS.map(([k, w]) => r.scores?.[k] && (
                  <li key={k} title={r.scores[k].why}><span>{w}</span><Meter v={r.scores[k].score} label={w} /></li>
                ))}
              </ul>
              <details className="pr-why">
                <summary>Why these scores</summary>
                <ul>{SCORE_WORDS.map(([k, w]) => r.scores?.[k]?.why && <li key={k}><b>{w}:</b> {r.scores[k].why}</li>)}</ul>
              </details>
              <footer className="pr-reader-foot">
                {r.nextStep && <div className="pr-next"><span>What they do next</span><b>{nextWords(r.nextStep)}</b></div>}
                {r.missing && <p className="pr-hand pr-win">What would win them over: {r.missing}</p>}
              </footer>
            </article>
          );
        })}
      </div>
    </Section>
  );
}
