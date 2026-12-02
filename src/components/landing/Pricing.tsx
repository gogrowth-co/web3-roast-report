import React from 'react';
import { AUDIT_PRICING, goToHeroInput } from './links';

const Pricing = () => (
  <section id="pricing" className="lp-sec">
    <h2>One free report. Two ways to go deeper.</h2>
    <div className="ladder">
      <div className="rung r1">
        <div className="lvl"><span>01</span><span>ABOUT 30 SEC</span></div>
        <h3>Free report</h3>
        <div className="price"><b>$0</b> &nbsp;with your email</div>
        <ul><li>The 5-second test: what a stranger takes away</li><li>A score for each part of your page</li><li>Every fix it finds, ranked, each with the text to paste</li></ul>
        <div className="cta"><button type="button" className="btn-gold" onClick={goToHeroInput}>Mark up my page →</button></div>
        <span className="bar" />
      </div>
      <div className="rung r3">
        <div className="lvl"><span>02</span><span>48 H</span></div>
        <h3>Pro Roast</h3>
        <div className="price"><b>$49</b> &nbsp;founding price, first 20 orders</div>
        <ul><li>Three Web3 readers react to your page</li><li>An attention map of your hero</li><li>Your trust signals against 23 top DeFi homepages</li><li>A 10-minute video I record over at least 5 fixes, in the order I would ship them</li></ul>
        <p className="guar"><b>In 48 hours with at least 5 specific fixes,</b> or your money back.</p>
        <div className="cta"><button type="button" className="btn-line" onClick={goToHeroInput}>Book a Pro Roast</button></div>
      </div>
      <div className="rung r4">
        <div className="lvl"><span>03</span><span>FOR TEAMS</span></div>
        <h3>Growth Audit</h3>
        <div className="price">scoped with you</div>
        <ul><li>Positioning, funnel and the strategy behind the page</li><li>Scope and price on mangabeira.net</li></ul>
        <div className="cta"><a className="link" href={AUDIT_PRICING} target="_blank" rel="noopener">See the Growth Audit ↗</a></div>
      </div>
    </div>
  </section>
);

export default Pricing;
