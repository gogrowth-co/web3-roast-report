import { CopyBtn, Section, useFix } from "./shot";
import { Spot } from "./Spot";
import { AddItem, Ed, EdCheck, ItemTools, useEdit, useShow } from "./edit";

const NEW_FIX = { title: "", where: "", effort: "", onPage: "", onPageType: "missing", replaceWith: "", why: "", box: null };

/* eslint-disable @typescript-eslint/no-explicit-any */

const isNothing = (s?: string) => !s || /^nothing\b/i.test(s.trim());
const after = (s: string) => { const t = s.replace(/^nothing[:.,]?\s*/i, ""); return t.charAt(0).toUpperCase() + t.slice(1); };

export default function Fixes({ p, n }: { p: any; n: string }) {
  const fix = useFix();
  const { on, change } = useEdit();
  const show = useShow();
  const fixes: any[] = Array.isArray(p.fixes) ? p.fixes : [];
  if (!fixes.length && !on) return null;
  const total = fixes.reduce((m, f) => m + (/(\d+)\s*min/i.test(f.effort ?? "") ? Number(/(\d+)\s*min/i.exec(f.effort)![1]) : /(\d+)\s*h/i.test(f.effort ?? "") ? Number(/(\d+)\s*h/i.exec(f.effort)![1]) * 60 : 0), 0);
  return (
    <Section n={n} id="fixes" kicker="FIXES" title={`${fixes.length} fixes, in the order I would ship them`}
      sub={<>I marked each one on your page. Copy the new text and paste it in.{total > 0 && <> All of them together: about {total >= 60 ? `${Math.round(total / 6) / 10} hours` : `${total} minutes`} of work.</>}</>}>
      <ol className="pr-fixes">
        {fixes.map((f, i) => {
          const box = fix(f.box);
          const missing = f.onPageType === "missing" || (!on && isNothing(f.onPage));
          const P = (k: string) => ["fixes", i, k];
          const paste = (f.replaceWith ?? "").trim();
          return (
            <li key={i} className="pr-fix">
              <div className="pr-fix-text">
                <div className="pr-fix-n" aria-hidden="true">{String(i + 1).padStart(2, "0")}</div>
                <ItemTools path={["fixes"]} i={i} n={fixes.length} what="fix" />
                {show(f.title) && <h3><Ed path={P("title")} value={f.title} line placeholder="Fix title" /></h3>}
                {(on || f.where || f.effort) && (
                  <div className="pr-fix-meta">
                    {show(f.where) && <span><Ed path={P("where")} value={f.where} line placeholder="Where on the page" /></span>}
                    {show(f.effort) && <span className="effort"><Ed path={P("effort")} value={f.effort} line placeholder="Effort, e.g. 5 min" /></span>}
                  </div>
                )}
                {on ? (
                  <div className="pr-old"><span>Now (the words on their page)</span><Ed path={P("onPage")} value={f.onPage} placeholder="What their page says today" />
                    <EdCheck path={P("onPageType")} value={f.onPageType === "missing"} values={["missing", "copy"]} label="Not on their page yet (shows the dashed add-it-here card)" /></div>
                ) : !missing ? (
                  show(f.onPage) && <p className="pr-old"><span>Now</span><s>{f.onPage}</s></p>
                ) : (
                  <p className="pr-old"><span>Now</span>{after(f.onPage ?? "") || "Not on your page."}</p>
                )}
                {(on || paste) && (
                  <div className="pr-paste">
                    <div className="pr-paste-h"><span>Paste this</span>{paste && <CopyBtn text={paste} />}</div>
                    <p><Ed path={P("replaceWith")} value={f.replaceWith} placeholder="The new text they paste in (empty hides this box)" /></p>
                  </div>
                )}
                {show(f.why) && <p className="pr-whyline"><span>Why it matters</span><Ed path={P("why")} value={f.why} placeholder="Why it matters" /></p>}
              </div>
              <Spot minW={860} minH={250} maxH={460} box={missing ? null : box} text={f.onPage} mark={f.onPageType === "copy" || !f.onPageType ? "strike" : "oval"} seed={i + 11}
                tag={`FIX ${i + 1}`}
                alt={`Your page, zoomed in on fix ${i + 1}: ${f.title}`}
                note={paste ? <><span aria-hidden="true">→ </span>{paste}</> : undefined}
                missingTag={missing ? "NOT ON YOUR PAGE" : "IN YOUR " + (f.where || "page").toUpperCase()}
                missing={missing ? <>Add it here: <b>{f.where || "where it fits best"}</b></> : <>Find this on your page and swap it: <b>"{f.onPage}"</b></>} />
            </li>
          );
        })}
      </ol>
      <AddItem path={["fixes"]} item={NEW_FIX} label="Add a fix" />
    </Section>
  );
}
