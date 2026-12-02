import React from 'react';
import UrlForm from './UrlForm';
import ProofSheet from '@/components/landing/ProofSheet';
import { HERO_INPUT_ID } from '@/components/landing/links';
import '@/components/landing/landing.css';

const HeroSection = () => (
  <section id="hero-section" className="lp lp-hero">
    <div className="lp-hero-left">
      <div className="lp-kicker">Free · 20 seconds · No account</div>
      <h1>Your page, marked up. With the <span className="mk">exact words</span> to fix it.</h1>
      <p className="lp-sub">Paste your URL. I show you what a stranger understands in 5 seconds, then hand you <strong>3 fixes with the text to paste</strong>.</p>
      <UrlForm id={HERO_INPUT_ID} variant="hero" />
      <p className="lp-meta">Tuned for Web3. Works on any landing page. <b>Full report free</b> with your email.</p>
    </div>
    <div className="lp-proofwrapper">
      <div className="lp-proofcol"><ProofSheet /></div>
      <p className="lp-hero-cap"><b>Illustration: a typical DeFi homepage, marked up the way your report marks up yours.</b> Ondara is made up. Your page is real.</p>
    </div>
  </section>
);

export default HeroSection;
