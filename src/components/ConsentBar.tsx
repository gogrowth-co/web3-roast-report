import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CONSENT_EVENT, choose, closeNotice, isInside, noticeClosed, readChoice, type Choice } from "@/lib/consent";

// The consent bar (manga-os-v4 docs/standards/third-party-scripts.md, Token Health Scan's opt-out model; Gabriel 2026-11-30).
// Inside the EU/EEA/UK/CH list it asks: nothing sets a cookie until "Accept". Outside it is a notice: the tools already run with
// cookies, and "Decline" denies every storage at once and on every later page. Either way GA4 and Clarity keep measuring without
// cookies after Decline; only the advertising pixels stop. index.html holds the defaults and the loader; src/lib/consent.ts the choice.
type Mode = "ask" | "notice" | null;

export default function ConsentBar() {
  const [mode, setMode] = useState<Mode>(null);
  const barRef = useRef<HTMLDivElement>(null);
  // Publish the bar's height so the page can keep its own content (the landing hero button) clear of it; 0 when hidden.
  useEffect(() => {
    const root = document.documentElement;
    const el = barRef.current;
    if (!mode || !el) { root.style.setProperty("--consent-h", "0px"); return; }
    const publish = () => root.style.setProperty("--consent-h", `${Math.ceil(el.getBoundingClientRect().height)}px`);
    publish();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(publish) : null;
    ro?.observe(el);
    window.addEventListener("resize", publish);
    return () => { ro?.disconnect(); window.removeEventListener("resize", publish); root.style.setProperty("--consent-h", "0px"); };
  }, [mode]);
  useEffect(() => {
    let live = true;
    const decide = async () => {
      if (readChoice()) { if (live) setMode(null); return; }
      const inside = await isInside();
      if (!live) return;
      setMode(inside ? "ask" : noticeClosed() ? null : "notice");
    };
    decide();
    const onChange = () => { decide(); };
    window.addEventListener(CONSENT_EVENT, onChange);
    return () => { live = false; window.removeEventListener(CONSENT_EVENT, onChange); };
  }, []);
  if (!mode) return null;
  const pick = (v: Choice) => { choose(v); setMode(null); };
  return (
    <div ref={barRef} role="region" aria-label="Cookie choice" data-consent-bar={mode}
      className="fixed inset-x-0 bottom-0 z-[60] border-t border-border bg-background/95 backdrop-blur px-4 py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] shadow-lg sm:py-3 sm:pb-3">
      <div className="mx-auto flex max-w-5xl flex-row items-center justify-between gap-2 sm:gap-3">
        {mode === "ask" ? (
          <p className="min-w-0 flex-1 truncate whitespace-nowrap text-xs text-muted-foreground sm:whitespace-normal sm:overflow-visible sm:text-clip sm:text-sm">
            <span className="sm:hidden">May we use cookies?</span>
            <span className="hidden sm:inline">
              May we use cookies? Google Analytics, Microsoft Clarity and the Google Ads, X, TikTok and ChatGPT ad pixels would set them
              to measure the site and our ads. If you decline, we only measure without cookies and the ad pixels stay off.
            </span>{" "}
            <Link to="/privacy#cookies" className="underline"><span className="sm:hidden">Privacy</span><span className="hidden sm:inline">Privacy policy</span></Link>
          </p>
        ) : (
          <p className="min-w-0 flex-1 truncate whitespace-nowrap text-xs text-muted-foreground sm:whitespace-normal sm:overflow-visible sm:text-clip sm:text-sm">
            <span className="sm:hidden">Analytics and ad cookies.</span>
            <span className="hidden sm:inline">
              We measure how the site is used with Google Analytics, Microsoft Clarity and the Google Ads, X, TikTok and ChatGPT ad
              pixels, which set cookies. Decline and we keep measuring without cookies and the pixels stop.
            </span>{" "}
            <Link to="/privacy#cookies" className="underline"><span className="sm:hidden">Privacy</span><span className="hidden sm:inline">Privacy policy</span></Link>
          </p>
        )}
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={() => pick("deny")} data-consent="deny"
            className="rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted sm:px-4 sm:py-2 sm:text-sm">Decline</button>
          {mode === "ask" ? (
            <button type="button" onClick={() => pick("allow")} data-consent="allow"
              className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 sm:px-4 sm:py-2 sm:text-sm">Accept</button>
          ) : (
            <button type="button" onClick={() => { closeNotice(); setMode(null); }} data-consent="ok"
              className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 sm:px-4 sm:py-2 sm:text-sm">OK</button>
          )}
        </div>
      </div>
    </div>
  );
}

/** The Decline link every visitor gets (footer, privacy page): Decline, or after it, the way back to Accept. */
export function ConsentLink({ className = "" }: { className?: string }) {
  const [choice, setChoice] = useState<Choice | null>(null);
  useEffect(() => {
    const read = () => setChoice(readChoice());
    read();
    window.addEventListener(CONSENT_EVENT, read);
    return () => window.removeEventListener(CONSENT_EVENT, read);
  }, []);
  if (choice === "deny") {
    return (
      <button type="button" data-consent-link="allow" onClick={() => choose("allow")} className={className}>
        Cookies declined (allow cookies)
      </button>
    );
  }
  return (
    <button type="button" data-consent-link="deny" onClick={() => choose("deny")} className={className}>
      Decline cookies
    </button>
  );
}
