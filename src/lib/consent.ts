// Consent choice (manga-os-v4 docs/standards/third-party-scripts.md, Token Health Scan's opt-out model; Gabriel 2026-11-30).
// index.html sets the Consent Mode defaults and window.__roastConsent before any tag loads; this module records the visitor's choice
// (cookie roast_consent, 6 months) and tells Google, Clarity and the loaded pixels at once.
// Decline takes away cookies, never measurement (rule 0): GA4 and Clarity keep running without cookies; only the cookie-only pixels
// (X, TikTok and the ChatGPT/OpenAI pixel) stop, through their ad_storage consent check in GTM-59L6ZZKM and, on the page where they
// already ran, their own consent call. This is a single-page app, so "the next page" is often a route change on the same document.
export const CONSENT_COOKIE = "roast_consent";
const SIX_MONTHS = 60 * 60 * 24 * 182;
export const CONSENT_EVENT = "roast-consent-change";

export type Choice = "allow" | "deny";

type RoastConsent = { choice: Choice | null; inside: boolean; ready: Promise<boolean> | null };
type W = Window & {
  __roastConsent?: RoastConsent;
  gtag?: (...a: unknown[]) => void;
  clarity?: (...a: unknown[]) => void;
  oaiq?: (...a: unknown[]) => void;
  ttq?: { revokeConsent?: () => void; grantConsent?: () => void; disableCookie?: () => void; enableCookie?: () => void };
};

/** A visitor outside the list closed the notice with "OK" (same cookie; it grants nothing the default had not). */
export function noticeClosed(): boolean {
  return /(?:^|; )roast_consent=ok(?:;|$)/.test(document.cookie);
}

export function closeNotice(): void {
  document.cookie = `${CONSENT_COOKIE}=ok; Max-Age=${SIX_MONTHS}; Path=/; SameSite=Lax; Secure`;
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: "ok" }));
}

export function readChoice(): Choice | null {
  const m = /(?:^|; )roast_consent=(deny|allow)/.exec(document.cookie);
  return m ? (m[1] as Choice) : null;
}

/** Whether this visitor is inside the EU/EEA/UK/CH list (time zone at once, Cloudflare's country when it answers). */
export async function isInside(): Promise<boolean> {
  const s = (window as W).__roastConsent;
  if (!s) return false;
  if (s.inside) return true;
  // the head script's fetch has no timeout of its own; never hold the bar longer than the loader waits
  const late = new Promise<boolean>((r) => setTimeout(() => r(s.inside), 1500));
  try { return s.ready ? await Promise.race([s.ready, late]) : s.inside; } catch { return s.inside; }
}

// first-party cookies the tools set; Decline removes the ones already set on this visit
const TOOL_COOKIES = /^(_ga|_gid|_gcl|_clck|_clsk|_ttp|_twclid|_tt_enable_cookie|ttcsid|muc_ads|personalization_id|guest_id|__oppref)/;

let holding = 0;

function clearToolCookies() {
  // GA and Google Ads set their cookies on the parent domain (.mangabeira.net), so every suffix of the host is tried
  const labels = location.hostname.split(".");
  const domains = [""];
  for (let i = 0; i < labels.length - 1; i++) {
    const d = labels.slice(i).join(".");
    domains.push(`; Domain=.${d}`, `; Domain=${d}`);
  }
  for (const c of document.cookie.split("; ")) {
    const name = c.split("=")[0];
    if (!TOOL_COOKIES.test(name)) continue;
    for (const domain of domains) document.cookie = `${name}=; Max-Age=0; Path=/${domain}`;
  }
}

export function choose(value: Choice): void {
  document.cookie = `${CONSENT_COOKIE}=${value}; Max-Age=${SIX_MONTHS}; Path=/; SameSite=Lax; Secure`;
  const w = window as W;
  const v = value === "allow" ? "granted" : "denied";
  try {
    w.gtag?.("consent", "update", { ad_storage: v, analytics_storage: v, ad_user_data: v, ad_personalization: v });
    w.clarity?.("consentv2", { ad_Storage: v, analytics_Storage: v });
    if (value === "deny") {
      // a pixel that already ran on this document stops here too (route changes do not reload the page)
      w.ttq?.revokeConsent?.();
      w.ttq?.disableCookie?.();
      clearToolCookies();
      w.oaiq?.("consent", false);
      try { localStorage.removeItem("oppref"); } catch { /* storage blocked */ }
      // TikTok's loaded script keeps writing its session cookies (ttcsid) on this document after revoke: clear them for as long as
      // the document lives (index.html clears any leftover on the next page load)
      if (!holding) {
        holding = window.setInterval(() => { if (readChoice() === "deny") clearToolCookies(); else { clearInterval(holding); holding = 0; } }, 1000);
        window.addEventListener("pagehide", () => { if (readChoice() === "deny") clearToolCookies(); });
      }
    } else {
      w.ttq?.enableCookie?.();
      w.ttq?.grantConsent?.();
      w.oaiq?.("consent", true);
      // GTM-59L6ZZKM fires the X, TikTok and ChatGPT pixels on this event too (once per document), so an Accept starts them without a reload
      (w as unknown as { dataLayer?: unknown[] }).dataLayer?.push({ event: "roast_consent_allow" });
    }
  } catch {
    // consent signalling never breaks the page
  }
  if (w.__roastConsent) w.__roastConsent.choice = value;
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: value }));
}

/** Ad-click ids and ad pixels may run: outside the list with no Decline, or after Accept. */
export function adsAllowed(): boolean {
  const choice = readChoice();
  if (choice) return choice === "allow";
  return !((window as W).__roastConsent?.inside);
}
