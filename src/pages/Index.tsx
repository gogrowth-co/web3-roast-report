import React from 'react';
import Header from '@/components/Header';
import HeroSection from '@/components/HeroSection';
import Steps from '@/components/landing/Steps';
import Reports from '@/components/landing/Reports';
import Pricing from '@/components/landing/Pricing';
import Thoughts from '@/components/landing/Thoughts';
import FounderSection from '@/components/FounderSection';
import FaqSection from '@/components/FaqSection';
import FinalCta from '@/components/landing/FinalCta';
import Footer from '@/components/Footer';
import SEO from '@/components/SEO';
import '@/components/landing/landing.css';

const Index = () => {
  return (
    <div className="lp lp-page">
      <SEO
        title="Web3 ROAST: your landing page, marked up, with the words to fix it"
        description="Paste your URL. In about 30 seconds see what a stranger understands on your page, then get ranked fixes, each with the text to paste. Free with your email. Tuned for Web3."
        canonicalUrl="https://roast.mangabeira.net"
      />
      <Header />
      <main>
        <HeroSection />
        <Steps />
        <Reports />
        <Pricing />
        <Thoughts />
        <FounderSection />
        <FaqSection />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
};

export default Index;
