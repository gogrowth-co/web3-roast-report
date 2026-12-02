import React from 'react';
import founderPhoto from '@/assets/gabriel-mangabeira.jpg';
import { AUDIT_FOUNDER } from '@/components/landing/links';

const FounderSection = () => (
  <section id="founder" className="lp-sec">
    <div className="polaroid paper">
      <span className="tape" />
      <img src={founderPhoto} alt="Gabriel Mangabeira" width={512} height={512} loading="lazy" />
      <span className="pol-cap">Gabriel</span>
    </div>
    <div>
      <p className="quote">I built this to do, in 30 seconds, the first thing I do on every page: <em>find what a stranger misses, and the exact words that would fix it.</em></p>
      <p className="bio">I&apos;m Gabriel Mangabeira. I&apos;ve worked on growth with DeFi protocols, wallets and exchanges across the USA, Latin America and Europe. The free report fixes the words on your page today. The Pro Roast and the Growth Audit work on the strategy behind them. Different jobs, both worth doing.</p>
      <div className="method"><span>METHOD</span>Message teardown, adapted for Web3: clarity, relevance, proof, then action.</div>
      <div className="flinks"><a className="link" href={AUDIT_FOUNDER} target="_blank" rel="noopener">How I work with teams ↗</a></div>
    </div>
  </section>
);

export default FounderSection;
