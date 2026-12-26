// Where this visit came from (2026-12-26, paid-test readiness): the scan row keeps it, and the lead, the checkout and the
// order inherit it from the scan on the server, so every step can be read by source without a second cookie.
// Last non-direct touch, like GA4: a tagged link or an outside referrer replaces what was there; a direct visit never does.
// Kept in memory for this page load, and for 30 days in localStorage only where adsAllowed() says storage is fine
// (outside the EU/EEA/UK/CH list with no Decline, or after Accept). No click id and no personal data is stored.
import { adsAllowed } from "@/lib/consent";

export interface TrafficSource {
  source: string;
  medium: string;
  campaign?: string;
  content?: string;
  term?: string;
  referrer?: string;
  landing?: string;
}

const KEY = "roast_source";
const OWN_KEY = "roast_own";
const TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const DIRECT: TrafficSource = { source: "(direct)", medium: "(none)" };

const SEARCH: [RegExp, string][] = [
  [/(^|\.)google\.[a-z.]+$/, "google"], [/(^|\.)bing\.com$/, "bing"], [/(^|\.)duckduckgo\.com$/, "duckduckgo"],
  [/(^|\.)search\.yahoo\.com$/, "yahoo"], [/(^|\.)ecosia\.org$/, "ecosia"], [/(^|\.)search\.brave\.com$/, "brave"],
  [/(^|\.)yandex\.[a-z.]+$/, "yandex"], [/(^|\.)naver\.com$/, "naver"],
];
const AI = /(^|\.)(chatgpt\.com|chat\.openai\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|copilot\.microsoft\.com|grok\.com|deepseek\.com|mistral\.ai|meta\.ai)$/;
// Hosts a visitor passes through inside our own flow: never a source.
const OURS = /(^|\.)(roast\.mangabeira\.net|web3roast\.com|stripe\.com|accounts\.google\.com|supabase\.co|lovable\.(app|dev))$/;
// Click ids name the ad network when the link has no utm_source.
const CLICK_IDS: [string, string][] = [["gclid", "google"], ["gbraid", "google"], ["wbraid", "google"], ["msclkid", "bing"], ["oppref", "chatgpt"], ["rdt_cid", "reddit"], ["twclid", "x"], ["li_fat_id", "linkedin"], ["ttclid", "tiktok"], ["fbclid", "facebook"]];

const tidy = (v: string | null, max = 100) => (v ?? "").trim().slice(0, max) || undefined;

/** The source a URL and a referrer describe, or null when the visit is direct. */
export function readTouch(search: string, referrer: string, path = "/"): TrafficSource | null {
  const q = new URLSearchParams(search);
  let host = "";
  try { host = referrer ? new URL(referrer).hostname.replace(/^www\./, "").toLowerCase() : ""; } catch { /* not a URL */ }
  const outside = host && !OURS.test(host) ? host : undefined;
  const extra = { campaign: tidy(q.get("utm_campaign")), content: tidy(q.get("utm_content")), term: tidy(q.get("utm_term")), referrer: outside, landing: path.slice(0, 100) };
  const click = CLICK_IDS.find(([k]) => q.get(k));
  const utm = tidy(q.get("utm_source"))?.toLowerCase();
  if (utm) return { source: utm, medium: tidy(q.get("utm_medium"))?.toLowerCase() ?? (click && click[0] !== "fbclid" ? "cpc" : "(not set)"), ...extra };
  // Facebook puts fbclid on every shared link, so it says where, not that it was paid.
  if (click) return { source: click[1], medium: click[0] === "fbclid" ? "social" : "cpc", ...extra };
  if (!outside) return null;
  if (AI.test(outside)) return { source: outside, medium: "ai-assistant", ...extra };
  const engine = SEARCH.find(([re]) => re.test(outside));
  if (engine) return { source: engine[1], medium: "organic", ...extra };
  return { source: outside, medium: "referral", ...extra };
}

let current: TrafficSource | null = null;

function stored(): TrafficSource | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (s && typeof s.value?.source === "string" && s.expiresAt > Date.now()) return s.value;
  } catch { /* storage blocked or not JSON */ }
  return null;
}

/** Once per page load, before the router can change the address. */
export function captureSource(): void {
  if (typeof window === "undefined") return;
  const own = new URLSearchParams(window.location.search).get("own");
  try {
    // Gabriel's own devices: ?own=1 marks this browser, ?own=0 unmarks it. A label only: it unlocks nothing.
    if (own === "1") localStorage.setItem(OWN_KEY, "1");
    if (own === "0") localStorage.removeItem(OWN_KEY);
  } catch { /* storage blocked */ }
  const touch = readTouch(window.location.search, document.referrer, window.location.pathname);
  if (!touch) return;
  current = touch;
  if (!adsAllowed()) return;
  try { localStorage.setItem(KEY, JSON.stringify({ value: touch, expiresAt: Date.now() + TTL_MS })); } catch { /* storage blocked */ }
}

export const getSource = (): TrafficSource => current ?? stored() ?? DIRECT;

export const isOwnDevice = (): boolean => {
  try { return localStorage.getItem(OWN_KEY) === "1"; } catch { return false; }
};
