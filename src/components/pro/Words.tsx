import { Chip, CopyBtn, Section, useFix } from "./shot";
import { Spot } from "./Spot";

/* eslint-disable @typescript-eslint/no-explicit-any */

export function Jargon({ p, n }: { p: any; n: string }) {
  const fix = useFix();
  const words: any[] = Array.isArray(p.jargon) ? p.jargon : [];
  if (!words.length) return null;
  const faqs = words.filter((j) => !j.explainedOnPage && j.faq?.q);
  const faqText = faqs.map((j) => `${j.faq.q}\n${j.faq.a}`).join("\n\n");
  return (
    <Section n={n} id="jargon" kicker="PLAIN WORDS" title="Words a crypto newcomer won't get"
      sub="Someone new to crypto stops at these words. I circled each one where it sits on your page, with a plain word to use instead. When your page never explains a word, I wrote the FAQ entry for you.">
      <div className="pr-words">
        {words.map((j, i) => (
          <article key={i} className="pr-word">
            <div className="pr-swap">
              <s>{j.term}</s><span aria-hidden="true">→</span><b>{j.plain}</b>
              <span className={`pr-chip ${j.explainedOnPage ? "ok" : "bad"}`}>{j.explainedOnPage ? "Explained on your page" : "Never explained"}</span>
            </div>
            <Spot box={fix(j.box)} mark="oval" seed={i + 31} minW={560} minH={180} maxH={260}
              alt={`Your page, zoomed in where it says "${j.term}"`}
              note={<>Say <b>{j.plain}</b>, or explain it once.</>}
              missingTag="COULD NOT PIN IT" missing={<>The word "{j.term}" is on your page, but I could not pin the exact spot.</>} />
            {!j.explainedOnPage && j.faq?.q && (
              <div className="pr-faq1">
                <div className="pr-paste-h"><span>Add to your FAQ</span><CopyBtn text={`${j.faq.q}\n${j.faq.a}`} /></div>
                <p className="q">{j.faq.q}</p><p className="a">{j.faq.a}</p>
              </div>
            )}
          </article>
        ))}
      </div>
      {faqs.length > 1 && (
        <div className="pr-faqblock">
          <div className="pr-paste-h"><span>Your ready-to-paste FAQ, {faqs.length} questions</span><CopyBtn text={faqText} label="Copy the whole FAQ" /></div>
          <dl>{faqs.map((j, i) => <div key={i}><dt>{j.faq.q}</dt><dd>{j.faq.a}</dd></div>)}</dl>
        </div>
      )}
    </Section>
  );
}

const CLAIM_NOTE: Record<string, string> = { proven: "Backed up on the page.", unproven: "Where is the proof?", vague: "Too vague. Put a number on it." };

export function Claims({ p, n }: { p: any; n: string }) {
  const fix = useFix();
  const claims: any[] = Array.isArray(p.claims) ? p.claims : [];
  if (!claims.length) return null;
  const count = (s: string) => claims.filter((c) => c.status === s).length;
  return (
    <Section n={n} id="claims" kicker="CLAIMS" title="Every big claim, checked"
      sub={<>Big claims sell only when the proof sits right next to them. I found {claims.length}: {count("proven")} backed up, {count("unproven")} with no proof, {count("vague")} too vague.</>}>
      <div className="pr-claims">
        {claims.map((c, i) => (
          <article key={i} className={`pr-claim ${c.status}`}>
            <div className="pr-claim-h"><Chip s={c.status} /><p>"{c.claim}"</p></div>
            {c.note && <p className="pr-claim-note">{c.note}</p>}
            <Spot box={fix(c.box)} text={c.claim} mark={c.status === "proven" ? "tick" : c.status === "vague" ? "wavy" : "oval"} seed={i + 41} minW={560} minH={180} maxH={260}
              tag={c.status === "proven" ? undefined : c.status === "vague" ? "VAGUE" : "PROOF?"}
              alt={`Your page, zoomed in on the claim: ${c.claim}`}
              note={CLAIM_NOTE[c.status]}
              missingTag="COULD NOT PIN IT" missing={<>This claim is on your page, but I could not pin the exact spot.</>} />
          </article>
        ))}
      </div>
    </Section>
  );
}
