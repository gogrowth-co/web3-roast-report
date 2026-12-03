import { Section } from "./shot";
import { arrowPaths } from "./pen";
import { AddItem, Ed, EdCheck, ItemTools, useEdit } from "./edit";

/* eslint-disable @typescript-eslint/no-explicit-any */

const STOP = new Set(["the", "and", "for", "with", "your", "our", "of", "a", "an", "to", "in", "on", "every", "section"]);
const words = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)));
const ALIKE: string[][] = [["proof", "trust", "trusted", "security", "audits", "social"], ["integration", "developer", "developers", "build", "builders", "sdk"], ["stats", "numbers", "scale"], ["faq", "faqs", "questions"]];
function alike(name: string, what: string, b: string) {
  const A = words(name), W = words(what), B = words(b);
  let n = 0;
  A.forEach((w) => { if (B.has(w)) n += 3; });
  W.forEach((w) => { if (B.has(w) && !A.has(w)) n += 1; });
  for (const g of ALIKE) {
    if (!g.some((w) => B.has(w))) continue;
    n += g.filter((w) => A.has(w)).length * 1 + g.filter((w) => W.has(w) && !A.has(w)).length * 0.5;
  }
  return n;
}

const ROW = 66, GAP = 10, MID = 150;

export default function SectionOrder({ p, n }: { p: any; n: string }) {
  const { on } = useEdit();
  const next: any[] = (Array.isArray(p.sectionOrder) ? p.sectionOrder : []).map((s: any) => (typeof s === "string" ? { name: s, what: "", new: false } : s));
  const now: any[] = (Array.isArray(p.currentOrder) ? p.currentOrder : []).map((s: any) => (typeof s === "string" ? { name: s } : s));
  if (!next.length && !on) return null;

  // Match each block of my order to the block it comes from today.
  const used = new Set<number>();
  const from = next.map((s) => {
    if (s.new) return -1;
    let best = -1, score = 0;
    now.forEach((o, i) => { const v = alike(s.name, s.what ?? "", o.name); if (!used.has(i) && v > score) { score = v; best = i; } });
    if (best >= 0) used.add(best);
    return best;
  });
  const dropped = now.map((_, i) => !used.has(i));
  const rows = Math.max(now.length, next.length);
  const H = rows * (ROW + GAP) - GAP;
  const y = (i: number) => i * (ROW + GAP) + ROW / 2;

  return (
    <Section n={n} id="order" kicker="PAGE ORDER" title="The order of your page"
      sub={on ? <Ed path={["sectionOrderWhy"]} value={p.sectionOrderWhy} label="Why this order" /> : p.sectionOrderWhy}>
      <div className={`pr-order ${on ? "editing" : ""}`} style={{ ["--row" as string]: `${ROW}px`, ["--gap" as string]: `${GAP}px` }}>
        {now.length > 0 && (
          <div className="pr-wire now">
            <div className="pr-wire-h">Now</div>
            <ol>
              {now.map((s, i) => (
                <li key={i} className={dropped[i] ? "gone" : ""}>
                  <span className="pr-wire-n">{i + 1}</span>
                  <div><b>{s.name}</b><i /><i className="short" /></div>
                  {dropped[i] && <em className="pr-hand">move lower or cut</em>}
                </li>
              ))}
            </ol>
          </div>
        )}
        {now.length > 0 && (
          <svg className="pr-wire-arrows" width={MID} height={H} viewBox={`0 0 ${MID} ${H}`} aria-hidden="true">
            {from.map((f, j) => f >= 0 && arrowPaths([4, y(f)], [MID - 6, y(j)], f === j ? 0 : 0.12).map((d, k) => (
              <path key={`${j}-${k}`} d={d} className={f === j ? "same" : "moved"} />
            )))}
          </svg>
        )}
        <div className="pr-wire next">
          <div className="pr-wire-h">My order</div>
          <ol>
            {next.map((s, j) => (
              <li key={j} className={s.new ? "new" : ""}>
                <span className="pr-wire-n">{j + 1}</span>
                {on ? (
                  <div className="pr-wire-ed">
                    <b><Ed path={["sectionOrder", j, "name"]} value={s.name} line label="Section name" placeholder="Section name" /></b>
                    <small><Ed path={["sectionOrder", j, "what"]} value={s.what} label="What goes in it" placeholder="What goes in it" /></small>
                    <EdCheck path={["sectionOrder", j, "new"]} value={!!s.new} label="New section" />
                    <ItemTools path={["sectionOrder"]} i={j} n={next.length} what="section" />
                  </div>
                ) : (
                  <div>
                    <b>{s.name}{s.new && <span className="pr-newtag">NEW</span>}</b>
                    {s.what ? <small>{s.what}</small> : <><i /><i className="short" /></>}
                  </div>
                )}
                {now.length > 0 && <em className="pr-was">{s.new ? "add" : from[j] >= 0 ? (from[j] === j ? "stays" : `was ${from[j] + 1}`) : ""}</em>}
              </li>
            ))}
          </ol>
          <AddItem path={["sectionOrder"]} item={{ name: "", what: "", new: true }} label="Add a section" />
        </div>
      </div>
    </Section>
  );
}
