import React from 'react';

const ITEMS = [
  ['01', '"I have to connect a wallet just to look?"', 'Give them something to see before you ask for a signature: rates, the vault, a demo.'],
  ['02', '"Cool tech. What do I get?"', 'Lead with the outcome. The chain and the architecture come second.'],
  ['03', '"Is this safe?"', 'Audits, a named team and a track record, right next to the button.'],
  ['04', '"Why would I hold this token?"', 'Say what it does for the holder, not how the supply is split.'],
  ['05', '"I don\'t speak this language."', 'Write for the person still deciding, not the one already in your Discord.'],
];

const Thoughts = () => (
  <section id="checks" className="lp-sec">
    <div>
      <h2>What your visitors think, and never type.</h2>
      <p className="lede">Five thoughts that make people close a DeFi homepage. The report looks for each one on your page and tells you what to write instead.</p>
    </div>
    <ol className="qs">
      {ITEMS.map(([n, t, d]) => (
        <li key={n}><span className="n">{n}</span><span className="t">{t}</span><span className="d">{d}</span></li>
      ))}
    </ol>
  </section>
);

export default Thoughts;
