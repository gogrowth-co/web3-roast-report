import { ConsentLink } from '@/components/ConsentBar';
import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { REPORTS } from '@/components/landing/links';
import '@/components/landing/landing.css';

const Footer = () => {
  const { pathname } = useLocation();
  const home = pathname === '/' ? '' : '/';

  return (
    <div className="lp lp-footer-wrap">
      <footer className="lp-footer">
        <Link to="/" className="lp-logo" aria-label="Web3 ROAST home">WEB3 <b>ROAST</b></Link>
        <nav aria-label="Footer">
          <a href={REPORTS.ethena} target="_blank" rel="noopener">Sample report</a>
          <a href={`${home}#pricing`}>Pricing</a>
          <a href={`${home}#faq`}>FAQ</a>
          <Link to="/privacy">Privacy</Link>
          <ConsentLink />
        </nav>
        <span>© 2026 Gabriel Mangabeira</span>
      </footer>
    </div>
  );
};

export default Footer;
