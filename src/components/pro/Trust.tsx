import { Chip, Section, useFix } from "./shot";
import { Spot } from "./Spot";
import { Ed, EdSelect, ItemTools, useEdit } from "./edit";

const TRUST_OPTS = [{ v: "pass", t: "Found" }, { v: "weak", t: "Weak" }, { v: "missing", t: "Missing" }];

/* eslint-disable @typescript-eslint/no-explicit-any */

const CHECK_WORDS: Record<string, string> = {
  audits: "Security audits", "live numbers": "Live numbers", docs: "Docs", "team or backers": "Who is behind it",
  "risk disclosure": "A risk warning", "chains and wallets supported": "Chains and wallets", "wallet ask": "No early wallet pop-up",
};
export const checkName = (c?: string) => (c ? CHECK_WORDS[c.toLowerCase()] ?? c.charAt(0).toUpperCase() + c.slice(1) : "");
const isNothing = (s?: string) => !s || /^nothing\b/i.test(s.trim());

function Benchmark({ b }: { b: any }) {
  const top = (b.top ?? []).map((t: string) => { const m = /^(.*?)\s+(\d+)$/.exec(t); return m ? { name: m[1], score: Number(m[2]) } : null; }).filter(Boolean) as { name: string; score: number }[];
  const pos = (v: number) => `${Math.max(0, Math.min(100, v))}%`;
  return (
    <div className="pr-benchmark">
      <p className="pr-help">
        Your free report score is <b>{b.score}</b>. That beats <b>{b.beats} of the {b.of}</b> top DeFi homepages I ran through the same test.
        {b.median != null && <> The one in the middle scores {b.median}</>}{b.failed != null && <>, and {b.failed} of them fail the 5-second test</>}.
      </p>
      <div className="pr-scale" role="img" aria-label={`Score scale from 0 to 100. You: ${b.score}. Middle: ${b.median}. Best: ${top.map((t) => `${t.name} ${t.score}`).join(", ")}`}>
        <div className="pr-scale-track" />
        {b.median != null && <div className="pr-scale-m med" style={{ left: pos(b.median) }}><span>middle {b.median}</span></div>}
        {top.map((t, i) => <div key={t.name} className="pr-scale-m best" style={{ left: pos(t.score) }}><span style={{ top: `${-22 - i * 16}px` }}>{t.name} {t.score}</span></div>)}
        <div className="pr-scale-m you" style={{ left: pos(b.score) }}><span>you {b.score}</span></div>
        <div className="pr-scale-ends"><span>0</span><span>100</span></div>
      </div>
      <ul className="pr-scale-legend">
        <li className="you"><i />You: <b>{b.score}</b></li>
        {b.median != null && <li className="med"><i />The middle one: <b>{b.median}</b></li>}
        {top.length > 0 && <li className="best"><i />Best: {top.map((t) => `${t.name} ${t.score}`).join(", ")}</li>}
      </ul>
    </div>
  );
}

export default function Trust({ p, n }: { p: any; n: string }) {
  const fix = useFix();
  const { on } = useEdit();
  const rows: any[] = Array.isArray(p.trust) ? p.trust : [];
  if (!rows.length && !p.benchmark) return null;
  // Problems first, then what passed.
  const order = { missing: 0, weak: 1, pass: 2 } as Record<string, number>;
  const sorted = rows.map((t, i) => ({ ...t, i })).sort((x, y) => (order[x.status] ?? 1) - (order[y.status] ?? 1) || x.i - y.i);
  const problems = sorted.filter((t) => t.status !== "pass");
  const passes = sorted.filter((t) => t.status === "pass");
  const has = (s?: string) => on || !isNothing(s);
  const q = (t: any, k: string, label: string) => on ? <Ed path={["trust", t.i, k]} value={t[k]} label={label} /> : <>"{t[k]}"</>;
  return (
    <Section n={n} id="trust" kicker="TRUST" title="Would a careful visitor trust it?"
      sub="What a careful visitor looks for before connecting a wallet or depositing. I marked where I found each one on your page, and where it should be when it is not there.">
      {p.benchmark && <Benchmark b={p.benchmark} />}
      <div className="pr-trust">
        {problems.map((t) => {
          const box = fix(t.box);
          return (
            <article key={t.i} className="pr-row">
              <div className="pr-row-text">
                <div className="pr-row-h"><h3>{checkName(t.check)}</h3>
                  <EdSelect path={["trust", t.i, "status"]} value={t.status} options={TRUST_OPTS} label={`${checkName(t.check)}: status`}><Chip s={t.status} /></EdSelect></div>
                {has(t.onPage) && <p className="pr-onpage"><span>On your page</span>{q(t, "onPage", `${checkName(t.check)}: on your page`)}</p>}
                {(on || t.fix) && <p className="pr-myfix"><span>My fix</span><Ed path={["trust", t.i, "fix"]} value={t.fix} label={`${checkName(t.check)}: my fix`} /></p>}
                <ItemTools path={["trust"]} i={t.i} n={rows.length} move={false} what="trust check" />
              </div>
              <Spot box={box} text={t.onPage} mark="oval" seed={t.i + 2} tag={t.status === "weak" ? "WEAK" : undefined}
                alt={`Your page, zoomed in where I looked for: ${checkName(t.check)}`}
                note={box ? (t.status === "weak" ? "This is all I found. Not enough." : "Here it is.") : undefined}
                missingTag={t.status === "missing" ? "NOT ON YOUR PAGE" : "HARD TO SPOT"}
                missing={t.status !== "missing" ? <>I only found a hint of it, too easy to miss: "{t.onPage}"</> : <>I looked for this all the way down your page and could not find it. See my fix.</>} />
            </article>
          );
        })}
      </div>
      {passes.length > 0 && (
        <div className="pr-passes">
          <h3 className="pr-mini-h">Already on your page</h3>
          <ul>
            {passes.map((t) => (
              <li key={t.i}>
                <div className="pr-row-h"><b>{checkName(t.check)}</b>
                  <EdSelect path={["trust", t.i, "status"]} value={t.status} options={TRUST_OPTS} label={`${checkName(t.check)}: status`}><Chip s="pass" /></EdSelect></div>
                {has(t.onPage) && <p>{q(t, "onPage", `${checkName(t.check)}: on your page`)}</p>}
                {(on || (t.fix && !/^no\b/i.test(t.fix))) && <p className="pr-hand pr-small-hand">One step better: <Ed path={["trust", t.i, "fix"]} value={t.fix} label={`${checkName(t.check)}: one step better`} /></p>}
                <ItemTools path={["trust"]} i={t.i} n={rows.length} move={false} what="trust check" />
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  );
}
