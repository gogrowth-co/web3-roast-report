import React from 'react';
import { REPORTS } from './links';

const Steps = () => (
  <section id="how-it-works" className="lp-sec">
    <div>
      <h2>Three steps. About 30&nbsp;seconds.</h2>
      <p className="lede">No account, no call. You see what a stranger takes away from your page, then the words that would change it. The report is free with your email.</p>
    </div>
    <div>
      <div className="steps">
        <div className="step">
          <div className="num"><b>01</b> Paste</div>
          <div className="slip dark" aria-hidden="true">
            <div className="s-in"><i>https://</i>uniswap.org</div>
            <div className="s-btn">Mark up my page →</div>
          </div>
          <h3>Paste your URL</h3>
          <p>Any public page, plus your email for the report.</p>
        </div>
        <div className="step">
          <div className="num"><b>02</b> Read</div>
          <div className="slip paper">
            <div className="tag fail">5-SECOND TEST · FAIL</div>
            <div className="reads">A stranger reads it as: <b>unclear.</b></div>
            <div className="reads">Missing: <b>what it is</b> (a DEX), <b>who it is for</b> and <b>what they get.</b></div>
          </div>
          <h3>See what a stranger understands</h3>
          <p>The 5-second test, then a score for each part of the page.</p>
        </div>
        <div className="step">
          <div className="num"><b>03</b> Copy</div>
          <div className="slip paper fix">
            <div className="tag" style={{ color: 'var(--print)' }}>FIX 1 · HERO HEADLINE</div>
            <div className="lab">ON YOUR PAGE</div>
            <div className="old strike">Swap anytime, anywhere.</div>
            <div className="lab">REPLACE WITH</div>
            <div className="new"><span>Uniswap: Swap crypto anytime, anywhere.</span><span className="copy">COPY</span></div>
            <div className="fmeta"><span>EFFORT 5 MIN</span><span>WHERE HERO</span></div>
          </div>
          <h3>Copy the fixes</h3>
          <p>Ranked fixes, each quoting your page and giving the text to paste.</p>
        </div>
      </div>
      <p className="src">Real output: <a href={REPORTS.uniswap} target="_blank" rel="noopener">the uniswap.org report</a> from the live tool, 1 Dec 2026.</p>
    </div>
  </section>
);

export default Steps;
