import { CopyBtn, Section, useFix } from "./shot";
import { Spot } from "./Spot";

/* eslint-disable @typescript-eslint/no-explicit-any */

const isNothing = (s?: string) => !s || /^nothing\b/i.test(s.trim());
const after = (s: string) => { const t = s.replace(/^nothing[:.,]?\s*/i, ""); return t.charAt(0).toUpperCase() + t.slice(1); };

export default function Fixes({ p, n }: { p: any; n: string }) {
  const fix = useFix();
  const fixes: any[] = Array.isArray(p.fixes) ? p.fixes : [];
  if (!fixes.length) return null;
  const total = fixes.reduce((m, f) => m + (/(\d+)\s*min/i.test(f.effort ?? "") ? Number(/(\d+)\s*min/i.exec(f.effort)![1]) : /(\d+)\s*h/i.test(f.effort ?? "") ? Number(/(\d+)\s*h/i.exec(f.effort)![1]) * 60 : 0), 0);
  return (
    <Section n={n} id="fixes" kicker="FIXES" title={`${fixes.length} fixes, in the order I would ship them`}
      sub={<>I marked each one on your page. Copy the new text and paste it in.{total > 0 && <> All of them together: about {total >= 60 ? `${Math.round(total / 6) / 10} hours` : `${total} minutes`} of work.</>}</>}>
      <ol className="pr-fixes">
        {fixes.map((f, i) => {
          const box = fix(f.box);
          const missing = f.onPageType === "missing" || isNothing(f.onPage);
          return (
            <li key={i} className="pr-fix">
              <div className="pr-fix-text">
                <div className="pr-fix-n" aria-hidden="true">{String(i + 1).padStart(2, "0")}</div>
                <h3>{f.title}</h3>
                <div className="pr-fix-meta">
                  {f.where && <span>{f.where}</span>}
                  {f.effort && <span className="effort">{f.effort}</span>}
                </div>
                {!missing ? (
                  <p className="pr-old"><span>Now</span><s>{f.onPage}</s></p>
                ) : (
                  <p className="pr-old"><span>Now</span>{after(f.onPage ?? "") || "Not on your page."}</p>
                )}
                <div className="pr-paste">
                  <div className="pr-paste-h"><span>Paste this</span><CopyBtn text={f.replaceWith} /></div>
                  <p>{f.replaceWith}</p>
                </div>
                {f.why && <p className="pr-whyline"><span>Why it matters</span>{f.why}</p>}
              </div>
              <Spot minW={860} minH={250} maxH={460} box={missing ? null : box} text={f.onPage} mark={f.onPageType === "copy" || !f.onPageType ? "strike" : "oval"} seed={i + 11}
                tag={`FIX ${i + 1}`}
                alt={`Your page, zoomed in on fix ${i + 1}: ${f.title}`}
                note={<><span aria-hidden="true">→ </span>{f.replaceWith}</>}
                missingTag={missing ? "NOT ON YOUR PAGE" : "IN YOUR " + (f.where || "page").toUpperCase()}
                missing={missing ? <>Add it here: <b>{f.where || "where it fits best"}</b></> : <>Find this on your page and swap it: <b>"{f.onPage}"</b></>} />
            </li>
          );
        })}
      </ol>
    </Section>
  );
}
