import React, { useState, useEffect } from 'react';
import { useSession } from '@/hooks/useSession';
import { Link, useLocation } from 'react-router-dom';
import { REPORTS } from '@/components/landing/links';
import '@/components/landing/landing.css';

const Header = () => {
  const [scrolled, setScrolled] = useState(false);
  const { session, loading } = useSession();
  const { pathname } = useLocation();
  // Anchors live on the landing page; from any other page they go there first.
  const home = pathname === '/' ? '' : '/';

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <header className={`lp lp-hdr${scrolled ? ' is-scrolled' : ''}`}>
      <Link to="/" className="lp-logo" aria-label="Web3 ROAST home">WEB3 <b>ROAST</b></Link>
      <div className="lp-hdr-right">
        <nav className="lp-nav" aria-label="Main">
          <a className="sample hide-m" href={REPORTS.ethena} target="_blank" rel="noopener">See a marked-up page</a>
          <Link className="hide-m" to="/about">About</Link>
          <a className="hide-m" href={`${home}#how-it-works`}>How it works</a>
          <a className="hide-m" href={`${home}#pricing`}>Pricing</a>
          <a className="hide-m" href={`${home}#faq`}>FAQ</a>
        </nav>
        {/* The hero form is the only call to action for visitors; signed-in users get the dashboard. */}
        {loading ? null : session ? (
          <Link to="/dashboard" className="lp-dash">Dashboard</Link>
        ) : null}
      </div>
    </header>
  );
};

export default Header;
