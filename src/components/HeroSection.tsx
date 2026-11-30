import React from 'react';
import UrlForm from './UrlForm';

// Uniswap scored 90 and still got specific feedback: the sample shows what a
// report looks like even for a strong page.
const SAMPLE_REPORT_URL = 'https://roast.mangabeira.net/share/aILvm3a5p-';

const HeroSection = () => {
  return (
    <section id="hero-section" className="pt-24 pb-12 sm:pt-32 sm:pb-16 overflow-hidden relative">
      <div className="max-w-[640px] mx-auto px-5 sm:px-6 text-left sm:text-center">
        <h1 className="text-[36px] sm:text-5xl md:text-[56px] font-extrabold mb-4 sm:mb-5 leading-[1.1] tracking-tight">
          Get a free <span className="gradient-text">Web3</span> landing page review
        </h1>

        <p className="text-base sm:text-lg text-gray-300 mb-6 sm:mb-8">
          Paste your URL to get an AI audit with a full-page screenshot and specific feedback on your messaging, trust signals, and calls to action.
        </p>

        <UrlForm />

        <p className="mt-4 text-sm">
          <a
            href={SAMPLE_REPORT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-gray-300 underline underline-offset-4 hover:text-white transition"
          >
            See a sample report
          </a>
        </p>
      </div>
    </section>
  );
};

export default HeroSection;
