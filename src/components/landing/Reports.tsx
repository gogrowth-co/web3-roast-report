import React from 'react';
import { REPORTS } from './links';
import ethena from '@/assets/logos/ethena.png';
import sky from '@/assets/logos/sky.png';
import eigencloud from '@/assets/logos/eigencloud.png';
import jito from '@/assets/logos/jito.png';
import hyperliquid from '@/assets/logos/hyperliquid.png';

const ROWS = [
  { site: 'ethena.fi', kind: 'Synthetic dollar', logo: ethena, score: 75, ok: true, old: 'Digital Dollars for the Internet Economy', fix: 'USDe: The synthetic dollar for the Internet Economy', href: REPORTS.ethena },
  { site: 'sky.money', kind: 'Stablecoin yield', logo: sky, score: 68, ok: true, old: 'Put yours to work through Sky.money', fix: 'Put yours to work through Sky.money, a non-custodial stablecoin yield platform.', href: REPORTS.sky },
  { site: 'eigencloud.xyz', kind: 'Restaking, AI compute', logo: eigencloud, score: 56, ok: false, old: 'The open stack for open intelligence', fix: 'EigenCloud: An open network for AI compute, agents, and research', href: REPORTS.eigencloud },
  { site: 'jito.network', kind: 'Solana staking', logo: jito, score: 54, ok: false, old: 'The Market Layer of Solana', fix: 'Jito: The Market Layer for Solana Liquid Staking and Trading', href: REPORTS.jito },
  { site: 'hyperliquid.xyz', kind: 'Perps exchange', logo: hyperliquid, score: 50, ok: false, old: 'Infrastructure to House All Finance', fix: 'Trade Crypto, Commodities, Indices, and FX onchain', href: REPORTS.hyperliquid },
];

const Reports = () => (
  <section id="reports" className="lp-sec">
    <div className="top">
      <h2>11 of 23 top DeFi homepages<br />failed the 5-second test.</h2>
      <p className="note">In December 2026 I ran 23 of the biggest DeFi homepages through the same tool you are about to use. The most common miss: a headline that names a &quot;layer&quot; or &quot;infrastructure&quot; and never says what you can do. Five of them, reports published in full:</p>
    </div>
    <div className="ledger paper">
      <div className="lg-row lg-head" aria-hidden="true"><span>PAGE</span><span>SCORE</span><span>ON THE PAGE</span><span>THE REPORT SAYS TO WRITE</span><span></span></div>
      {ROWS.map((r) => (
        <div className="lg-row" key={r.site}>
          <div className="site"><img className="plogo" src={r.logo} alt="" width={40} height={40} loading="lazy" /><div>{r.site}<small>{r.kind}</small></div></div>
          <div className={`lg-score${r.ok ? ' ok' : ''}`}>{r.score}<small>/100</small></div>
          <div className="q-old"><span className="strike">{r.old}</span></div>
          <div className="q-new"><span className="hl">{r.fix}</span></div>
          <a className="open" href={r.href} target="_blank" rel="noopener">Open report<span className="lp-sr"> for {r.site}</span></a>
        </div>
      ))}
      <div className="hand">Ethena and Sky passed. <b>I published those too.</b></div>
    </div>
    <p className="fine">Public homepages, run by the live tool on 1 Dec 2026, one run each; compound.finance and raydium.io were run again on 2 Dec after the tool learned to skip their notice and disclaimer pop-ups (both passed). Each report scores six parts of the page: hero, message, call to action, proof, flow and Web3 fit. Not affiliated with any of these teams. A tool that says every page is broken is a sales pitch, not a diagnosis.</p>
  </section>
);

export default Reports;
