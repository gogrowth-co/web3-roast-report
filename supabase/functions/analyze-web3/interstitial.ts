// A "we moved" page is not the founder's page (compound.finance on
// 2026-12-01: "Compound.finance is now Compound.xyz ... You will be
// automatically redirected in 9" scored 6/100). Find where it points so the
// roast judges the real site instead.
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; } };

export function interstitialTarget(text: string, links: string[] | undefined, url: string): string | null {
  const t = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!t || t.length > 1500) return null;
  if (!/\bredirect(?:ed|ing)?\b|\bhas moved\b|\bhave moved\b|\bmoved to\b|\bis now [A-Z0-9]|\bcontinue to\b/i.test(t)) return null;
  const own = host(url);
  const low = t.toLowerCase();
  const cands = (links ?? []).filter((l) => /^https?:\/\//i.test(l) && !/\/redirect\b/i.test(l) && host(l) && host(l) !== own);
  const named = cands.find((l) => low.includes(host(l)));
  if (named) return new URL(named).origin + "/";
  // The link may be missing from the scrape: take a domain the notice names.
  const m = t.match(/\b(?:is now|moved to|continue to|redirected to)\s+((?:[a-z0-9-]+\.)+[a-z]{2,})\b/i);
  if (m && host(`https://${m[1]}`) !== own) return `https://${m[1].toLowerCase()}/`;
  return null;
}
