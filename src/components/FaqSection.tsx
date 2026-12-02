import React, { useState } from 'react';

const FAQ: { q: string; a: string }[] = [
  { q: 'What exactly do I get for free?', a: 'The full report: the 5-second test, a score for each part of your page and every fix it finds, ranked, each quoting your page and giving the text to paste. You get it with your email. No card, no call.' },
  { q: 'Does it work if my project is not Web3?', a: 'Yes. It is tuned for Web3, but the checks (clarity, relevance, proof, action) work on any landing page, and the report judges your page against its own goal. The Web3-only points, like wallets and audits, simply do not apply.' },
  { q: 'How accurate is it?', a: 'It is an AI first pass, not a verdict. It reads your live page the way a stranger would and quotes what it finds, so you can check each point yourself. Scores move a few points between runs of the same page, so trust the fixes more than the number.' },
  { q: 'What is the Pro Roast, and what is the guarantee?', a: 'The Pro Roast goes deeper than the free report. Three simulated Web3 readers (a DeFi native, a fund analyst and a newcomer from X) say what they make of your page and score it. An attention map shows where the eye goes on your hero. Your trust signals are checked against 23 top DeFi homepages. Then I record a 10-minute video over at least 5 fixes, in the order I would ship them. It arrives within 48 hours, or you get your money back automatically, and 30 days later I run your page through the same test again. It is $49 for the first 20 orders, then $99, and I take 5 a week.' },
  { q: 'When do I need the Growth Audit?', a: 'When the words are not the whole problem: positioning, the funnel and the strategy behind the page. It is for teams and is scoped with you, with the scope and price on mangabeira.net. Start with the free report if you are not sure.' },
  { q: 'Is my URL kept private?', a: 'I use your URL only to make your report: a screenshot of the public page, its text and the AI review. The report opens only in your browser or through the link in your email, which carries its own key, and it stays private unless you share it. Your email gets the report and my replies. You can ask me to delete all of it at any time.' },
];

const FaqSection = () => {
  const [open, setOpen] = useState(0);
  return (
    <section id="faq" className="lp-sec">
      <div><h2>Questions.</h2><p className="lede">Short answers to what people ask first.</p></div>
      <div className="faq">
        {FAQ.map((f, i) => {
          const isOpen = open === i;
          return (
            <div className={`qa${isOpen ? ' is-open' : ''}`} key={f.q}>
              <h3 style={{ font: 'inherit' }}>
                <button type="button" className="q" aria-expanded={isOpen} aria-controls={`faq-a-${i}`} id={`faq-q-${i}`} onClick={() => setOpen(isOpen ? -1 : i)}>
                  <span>{f.q}</span><i aria-hidden="true">{isOpen ? '−' : '+'}</i>
                </button>
              </h3>
              <p className="a" id={`faq-a-${i}`} role="region" aria-labelledby={`faq-q-${i}`} hidden={!isOpen}>{f.a}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default FaqSection;
