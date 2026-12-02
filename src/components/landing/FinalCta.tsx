import React from 'react';
import UrlForm from '@/components/UrlForm';

const FinalCta = () => (
  <section id="final" className="lp-sec">
    <div>
      <h2>Your page is <span className="mk">next.</span></h2>
      <p className="lede">The same red pen, on your own homepage. About 30 seconds.</p>
      <UrlForm id="final-url" variant="final" />
      <p className="lp-meta">Free with your email. Tuned for Web3, works on any landing page.</p>
    </div>
    <div className="pile" aria-hidden="true">
      <div className="pg paper g1"><div className="pslug">hyperliquid.xyz</div><div className="ph strike">Infrastructure to House All Finance</div></div>
      <div className="pg paper g2"><div className="pslug">eigencloud.xyz</div><div className="ph strike">The open stack for open intelligence</div></div>
      <div className="pg paper g3"><div className="pslug">jito.network</div><div className="ph strike">The Market Layer of Solana</div></div>
      <div className="pg paper g4">
        <div className="pslug"><span>PROOF · yourproject.com</span><span>5 SEC · ?</span></div>
        <div className="ylines"><i style={{ width: '30%' }} /><i className="big" style={{ width: '88%' }} /><i className="big" style={{ width: '64%' }} /><i style={{ width: '80%' }} /><i style={{ width: '56%' }} /><i className="btnl" /></div>
        <svg className="yo" width="250" height="78" viewBox="0 0 250 78" preserveAspectRatio="none"><path d="M24 12 C 80 2, 190 0, 232 14 C 254 30, 244 64, 200 70 C 140 78, 60 76, 26 64 C 2 54, 2 24, 34 10" fill="none" stroke="#E0261C" strokeWidth="2.4" strokeLinecap="round" /></svg>
        <div className="ynote">← Paste your URL.<br />This sheet is yours.</div>
      </div>
    </div>
  </section>
);

export default FinalCta;
