// Traffic source of a scan, as the browser reports it (src/lib/source.ts), cleaned before it is stored. The scan row is the one
// place it lives: capture-lead, create-checkout and stripe-webhook read it from there.
export type Traffic = "outside" | "own" | "test" | "bot" | "unknown";
export type Source = Record<string, string>;

const KEYS = ["source", "medium", "campaign", "content", "term", "referrer", "landing"];
const BOT = /bot\b|crawl|spider|slurp|headless|phantom|puppeteer|playwright|python-|curl\/|wget|scrapy|go-http|java\/|axios|node-fetch|lighthouse|facebookexternalhit/i;

/** Known keys only, short strings, no control characters or markup. Null when nothing usable was sent. */
export function cleanSource(raw: unknown): Source | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out: Source = {};
  for (const k of KEYS) {
    const v = (raw as Record<string, unknown>)[k];
    if (typeof v !== "string") continue;
    // deno-lint-ignore no-control-regex
    const s = v.replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 100);
    if (s) out[k] = s;
  }
  return out.source ? out : null;
}

/** Who scanned: a test label wins over a bot, so our own automated replays stay ours. */
export function trafficOf(o: { source: Source | null; own?: unknown; userAgent?: string | null }): Traffic {
  if (/^test-/i.test(o.source?.campaign ?? "")) return "test";
  if (o.own === true) return "own";
  if (!o.userAgent || BOT.test(o.userAgent)) return "bot";
  return o.source ? "outside" : "unknown";
}

/** One line for emails and Stripe metadata: "google / cpc / roast-search-2027-01". */
export function sourceLabel(s: Source | null | undefined): string {
  if (!s?.source) return "unknown";
  return [s.source, s.medium, s.campaign, s.content].filter(Boolean).join(" / ").slice(0, 300);
}
