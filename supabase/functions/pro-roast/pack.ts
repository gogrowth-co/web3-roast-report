// Builds the Pro Roast pack (spec v1, 2026-12-02): three simulated Web3 readers,
// the attention summary from the Attention Engine, the Web3 trust audit ranked
// against the 23 DeFi homepages, and at least 5 fixes in shipping order.
// Method sources: Wynter message testing (clarity, relevance, value,
// differentiation, verbatim reactions), Peep Laja's first-impression test
// (where am I, what can I do, why should I), Attention Insight's reading of a
// heatmap (share of attention per area, CTA average 4%).
import { callModel, buildPageContext, type AiKeys } from "../analyze-web3/openai.ts";
import { scrapeWebsiteContent, type ScrapedContent } from "../analyze-web3/scraper.ts";
import { fetchEnrichment } from "../analyze-web3/enrichment.ts";
import { checkFixes, pageTextOf, pasteText, plain, isCounterArtifact, isCosmetic, isOverlay } from "../analyze-web3/report.ts";
import { rankAgainstBenchmark } from "./benchmark.ts";
import { PRO } from "../_shared/pro.ts";

export const PACK_VERSION = 1;
export const CTA_AVERAGE_SHARE = 0.04; // Attention Insight: CTAs average 4% of attention on landing pages

const READERS = [
  { id: "defi_native", label: "DeFi native", brief: "Uses 5+ protocols weekly, reads docs and audits, compares yields and risk, allergic to vague claims and missing numbers." },
  { id: "fund_analyst", label: "Fund analyst", brief: "Screens protocols for a crypto fund or treasury: wants category, traction (TVL, volume, users), team, audits, risks and differentiation from named rivals within a minute." },
  { id: "newcomer", label: "Newcomer from X", brief: "Clicked a post on X, holds some crypto on an exchange, has never used this kind of protocol, needs plain words and a safe first step." },
] as const;

export const SCORE_KEYS = ["clarity", "relevance", "value", "differentiation", "trust"] as const;

// deno-lint-ignore no-explicit-any
type Any = any;

export interface Intake { audience?: string; action?: string; competitor?: string }

const intakeBlock = (i?: Intake | null) => {
  const rows = [
    i?.audience ? `Who the page is for (from the founder): ${i.audience}` : "",
    i?.action ? `What a visitor should do (from the founder): ${i.action}` : "",
    i?.competitor ? `Main competitor (from the founder): ${i.competitor}` : "",
  ].filter(Boolean);
  return rows.length ? `\n\n**Founder's answers (use them; they outrank your guesses):**\n${rows.join("\n")}` : "\n\n(The founder skipped the intake questions: infer audience, action and competitors from the page.)";
};

/**
 * The attention numbers a founder can act on, from the Attention Engine's
 * scored elements (above the fold only). The engine classes swap-widget
 * fields and nav links as "cta" too, so the main button is the most-seen
 * short, single-line label (uniswap.org 2026-12-02: "Get started" 5.3%, not
 * the "Buy 0 Select token $0" widget).
 */
export function attentionSummary(h: Any) {
  if (!h || !Array.isArray(h.elements)) return null;
  const above = h.elements.filter((e: Any) => !e?.below_fold);
  const pct = (x: number) => Math.round(Number(x ?? 0) * 1000) / 10;
  const label = (e: Any) => String(e?.text ?? "").replace(/\s+/g, " ").trim();
  const isButtonLabel = (e: Any) => {
    const t = String(e?.text ?? "").trim();
    return !t.includes("\n") && t.length >= 2 && t.length <= 40 && /[a-z]/i.test(t);
  };
  const byShare = (a: Any, b: Any) => b.attention_share - a.attention_share;
  const cta = above.filter((e: Any) => e.role === "cta" && isButtonLabel(e)).sort(byShare)[0] ?? null;
  const headline = above.filter((e: Any) => e.role === "headline" && label(e).length >= 4).sort(byShare)[0] ?? null;
  const others = above
    .filter((e: Any) => e !== cta && e !== headline && e.attention_share >= 0.02)
    .sort(byShare)
    .slice(0, 4)
    .map((e: Any) => ({ role: e.role, text: label(e).slice(0, 50) || (e.role === "image" ? "an image" : e.role), share: pct(e.attention_share) }));
  return {
    clarity: h.clarity ?? null,
    focalPoints: h.focal_points ?? null,
    topCta: cta ? { text: label(cta).slice(0, 60), share: pct(cta.attention_share), contrast: cta.contrast_ratio ?? null } : null,
    topHeadline: headline ? { text: label(headline).slice(0, 90), share: pct(headline.attention_share) } : null,
    others,
    ctaBelowAverage: cta ? cta.attention_share < CTA_AVERAGE_SHARE : null,
  };
}

const RULES = `Writing rules: plain English, short sentences, no em dashes, no hype, no "clearly", no "leverage", no "seamless". Quote the page exactly when you say what is on it. Never invent facts about the project (numbers, auditors, investors, partners, team, volume): when the page lacks a fact, say it is missing and write the fix with a [placeholder] for it, for example "Audited by [auditor]". Never name an auditor, investor or partner the page itself does not name. "[animated number]" in the page text marks a live counter our scanner caught moving: say "a live counter", never quote the marker. Judge the page behind cookie banners and pop-ups, never the banner itself. Return one JSON object only.`;

function readersPrompt(url: string, ctx: string, intake?: Intake | null) {
  return `You run a message test on the homepage ${url} with three simulated Web3 readers. Each one sees the screenshot and the page text for the first time and answers in their own voice.

Readers:
${READERS.map((r) => `- ${r.id} (${r.label}): ${r.brief}`).join("\n")}

Each reader knows only what the screenshot and the page text show. They do not know the brand, its history, its volume or its GitHub unless the page says it.

For each reader answer the three first-impression questions (Peep Laja): where am I / what is this, what can I do here, why should I (instead of the alternatives). Then a one or two sentence reaction quote in first person, in their voice, about the actual page. Then score the page 1 to 5 on: clarity (do I get what it is and does in 5 seconds), relevance (is it for someone like me), value (do I see what I get), differentiation (why this over the obvious alternatives, named), trust (would I connect a wallet or deposit: audits, numbers, team, risks). Give a one-line reason for every score. Calibrate: 5 = this reader would change nothing; 4 = one small gap; 3 = they get it after reading past the hero; 2 = they have to guess; 1 = they leave. A headline that does not say what the product is caps clarity at 3 for the newcomer. A page with no linked audits caps trust at 3 for the DeFi native and the fund analyst. Most homepages land between 2 and 4. Then "nextStep": what this reader would do now (connect, read docs, leave, bookmark) and "missing": the one thing that would change their mind.

${RULES}
JSON shape: {"readers":[{"id":"defi_native","whatIsIt":"","whatCanIDo":"","whyShouldI":"","quote":"","scores":{"clarity":{"score":1,"why":""},"relevance":{...},"value":{...},"differentiation":{...},"trust":{...}},"nextStep":"","missing":""}, ...3 readers]}
${ctx}${intakeBlock(intake)}`;
}

function auditPrompt(url: string, ctx: string, free: Any, attention: Any, intake?: Intake | null) {
  const known = (free?.topFixes ?? []).map((f: Any, i: number) => `${i + 1}. ${f.title}: "${f.onPage}" -> "${f.replaceWith}"`).join("\n");
  return `You are Gabriel Mangabeira, a Web3 growth marketer, writing the paid Pro Roast of the homepage ${url}. The visitor already has the free report; this must go further and be specific to this page.

Sections to return:
1. "trust": the Web3 trust audit. One row for each check: audits (named auditor, linked report), live numbers (TVL, volume, users, with a source), docs, team or backers, risk disclosure, chains and wallets supported, and "wallet ask" (does the page ask to connect or launch the app before it explains what the product does). status is "pass", "weak" or "missing"; "onPage" quotes or describes what is there; "fix" says what to add and where.
2. "heroRewrites": exactly 3 hero options, each {"angle":"", "headline":"", "subhead":"", "cta":""}: one category-first (says what it is in the first words), one outcome-first (what the user gets), one proof-first (leads with a number or proof the page actually has, or a [placeholder]). Headline at most 10 words.
3. "jargon": every term a newcomer would not understand, {"term":"", "plain":""} with a plain replacement that fits the sentence. Up to 8.
4. "claims": every big claim on the page, {"claim":"", "status":"proven"|"unproven"|"vague", "note":""}. proven = the page shows the evidence next to it.
5. "sectionOrder": the recommended order of the homepage sections, as short names, with the hero first, plus "sectionOrderWhy" in one or two sentences.
6. "fixes": at least ${PRO.minFixes} and at most 8 fixes in the order to ship them (biggest effect for the least work first). Each {"title":"", "where":"", "onPage":"", "onPageType":"copy"|"visual"|"missing", "replaceWith":"", "why":"", "effort":"5 min"|"1 hour"|"half a day"}. onPage quotes the page exactly (or "Nothing: ..." when missing). replaceWith is the finished text to paste, never an instruction. Do not repeat these fixes from the free report word for word; build on them or go deeper:
${known || "(none)"}
Swap and deposit widgets show placeholder values (0, $0, "Select token"): they are form inputs, not copy, so they are never a fix.
7. "verdict": two sentences: the main reason this page loses visitors and the one change that matters most.

${attention ? `Attention map of the hero (predicted, first seconds): headline gets ${attention.topHeadline?.share ?? "?"}% of attention, the main CTA "${attention.topCta?.text ?? "?"}" gets ${attention.topCta?.share ?? "?"}% (landing pages average 4% on the CTA), clarity ${attention.clarity ?? "?"}, focal points ${attention.focalPoints ?? "?"}. Other elements that pull the eye: ${JSON.stringify(attention.others)}. Use this in the fixes when it matters (a CTA nobody sees, an image that steals the eye).` : "No attention map for this page."}

${RULES}
${ctx}${intakeBlock(intake)}`;
}

const clamp15 = (v: unknown) => Math.max(1, Math.min(5, Math.round(Number(v) || 1)));

function cleanReaders(r: Any) {
  const list = Array.isArray(r?.readers) ? r.readers : [];
  return READERS.map((def) => {
    const x = list.find((y: Any) => y?.id === def.id) ?? {};
    const scores: Record<string, { score: number; why: string }> = {};
    for (const k of SCORE_KEYS) scores[k] = { score: clamp15(x?.scores?.[k]?.score ?? x?.scores?.[k]), why: plain(x?.scores?.[k]?.why ?? "") };
    return { id: def.id, label: def.label, brief: def.brief, whatIsIt: plain(x.whatIsIt), whatCanIDo: plain(x.whatCanIDo), whyShouldI: plain(x.whyShouldI), quote: plain(x.quote), scores, nextStep: plain(x.nextStep), missing: plain(x.missing) };
  });
}

function cleanFixes(list: Any[], freeFixes: Any[] = []) {
  const repeats = new Set(repeatedFixes(list ?? [], freeFixes));
  return (Array.isArray(list) ? list : [])
    .filter((f, i) => !isCounterArtifact(f) && !isCosmetic(f) && !isOverlay(f) && !isWidgetPlaceholder(f) && !repeats.has(i))
    .slice(0, 8)
    .map((f) => ({ title: plain(f?.title), where: String(f?.where ?? ""), onPage: plain(f?.onPage), onPageType: String(f?.onPageType ?? "copy"), replaceWith: pasteText(f), why: plain(f?.why), effort: String(f?.effort ?? "") }));
}

const squash = (t: unknown) => String(t ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Indexes of fixes whose paste text is the free report's, word for word (uniswap.org replay 2026-12-02). */
export function repeatedFixes(fixes: Any[], freeFixes: Any[]): number[] {
  const free = new Set((freeFixes ?? []).map((f: Any) => squash(f?.replaceWith)).filter((t: string) => t.length > 8));
  return (fixes ?? []).map((f, i) => (free.has(squash(f?.replaceWith)) ? i : -1)).filter((i) => i >= 0);
}

/** A swap/deposit widget's placeholder values quoted as if they were copy ("Sell 0 ETH $0"). */
export function isWidgetPlaceholder(f: Any): boolean {
  const on = String(f?.onPage ?? "");
  return /\$0(\.00)?\s*$/.test(on) || /\b(sell|buy|you pay|you receive)\s+0\b/i.test(on) || /^select token$/i.test(on.trim());
}

const unmark = (t: string) => t.replace(/\[animated number\]/g, "a live counter");

export async function buildPack(opts: {
  url: string;
  screenshotUrl: string | null;
  free: Any; // the stored free/full report (ai_analysis)
  freeScore: number | null;
  heatmap: Any | null;
  intake?: Intake | null;
  aiKeys: AiKeys;
  firecrawlApiKey?: string;
  elfaApiKey?: string;
}) {
  const started = Date.now();
  let scraped: ScrapedContent | undefined;
  try { scraped = await scrapeWebsiteContent(opts.url, opts.firecrawlApiKey); } catch (e) { console.error("pro scrape failed:", e instanceof Error ? e.message : e); }
  let enrichment;
  try { enrichment = await fetchEnrichment(scraped?.links, opts.elfaApiKey); } catch (_) { enrichment = undefined; }
  const ctx = buildPageContext(scraped, enrichment);
  const shot = opts.screenshotUrl ?? scraped?.screenshotUrl ?? null;
  const attention = attentionSummary(opts.heatmap);

  const [readersRaw, auditFirst] = await Promise.all([
    // Readers judge the page alone: the GitHub and X data are for the audit, not for first-time visitors.
    callModel(readersPrompt(opts.url, buildPageContext(scraped), opts.intake), `Run the reader test on ${opts.url}.`, shot, opts.aiKeys, "pro-readers"),
    callModel(auditPrompt(opts.url, ctx, opts.free, attention, opts.intake), `Write the Pro Roast of ${opts.url}.`, shot, opts.aiKeys, "pro-audit"),
  ]);

  let audit = auditFirst;
  const soft: string[] = [];
  const problems = checkFixes(audit?.fixes ?? [], pageTextOf(scraped), soft);
  if ((audit?.fixes?.length ?? 0) < PRO.minFixes) problems.push(`only ${audit?.fixes?.length ?? 0} fixes; write at least ${PRO.minFixes}`);
  const repeats = repeatedFixes(audit?.fixes ?? [], opts.free?.topFixes ?? []);
  if (repeats.length) problems.push(...repeats.map((i) => `fix ${i + 1} repeats the free report word for word; the buyer already has it, so go deeper or pick another`));
  const widget = (audit?.fixes ?? []).map((f: Any, i: number) => (isWidgetPlaceholder(f) ? i : -1)).filter((i: number) => i >= 0);
  if (widget.length) problems.push(...widget.map((i: number) => `fix ${i + 1} is about a widget placeholder (0, $0, Select token), not copy; pick another`));
  if (problems.length) {
    console.warn("pro audit sent back:", problems.join(" | "));
    try {
      audit = await callModel(auditPrompt(opts.url, ctx, opts.free, attention, opts.intake), `Write the Pro Roast of ${opts.url}.\nYour previous answer broke these rules:\n- ${problems.join("\n- ")}\nReturn the whole JSON again following the rules.`, shot, opts.aiKeys, "pro-audit-retry");
    } catch (e) {
      console.error("pro audit retry failed, keeping the first answer:", e instanceof Error ? e.message : e);
    }
  }

  const readers = cleanReaders(readersRaw);
  const avg: Record<string, number> = {};
  for (const k of SCORE_KEYS) avg[k] = Math.round((readers.reduce((s, r) => s + r.scores[k].score, 0) / readers.length) * 10) / 10;
  const fixes = cleanFixes(audit?.fixes, opts.free?.topFixes ?? []);

  return {
    version: PACK_VERSION,
    builtAt: new Date().toISOString(),
    buildMs: Date.now() - started,
    url: opts.url,
    screenshotUrl: shot,
    verdict: plain(audit?.verdict),
    readers,
    readerAverages: avg,
    attention,
    trust: (Array.isArray(audit?.trust) ? audit.trust : []).slice(0, 8).map((t: Any) => ({ check: plain(t?.check), status: ["pass", "weak", "missing"].includes(t?.status) ? t.status : "weak", onPage: unmark(plain(t?.onPage)), fix: unmark(plain(t?.fix)) })),
    benchmark: opts.freeScore != null ? rankAgainstBenchmark(opts.freeScore) : null,
    fiveSecond: opts.free?.fiveSecond ?? null,
    heroRewrites: (Array.isArray(audit?.heroRewrites) ? audit.heroRewrites : []).slice(0, 3).map((h: Any) => ({ angle: plain(h?.angle), headline: plain(h?.headline), subhead: plain(h?.subhead), cta: plain(h?.cta) })),
    jargon: (Array.isArray(audit?.jargon) ? audit.jargon : []).slice(0, 8).map((j: Any) => ({ term: plain(j?.term), plain: plain(j?.plain) })),
    claims: (Array.isArray(audit?.claims) ? audit.claims : []).slice(0, 10).map((c: Any) => ({ claim: plain(c?.claim), status: ["proven", "unproven", "vague"].includes(c?.status) ? c.status : "vague", note: plain(c?.note) })),
    sectionOrder: (Array.isArray(audit?.sectionOrder) ? audit.sectionOrder : []).slice(0, 12).map((s: Any) => plain(s)),
    sectionOrderWhy: plain(audit?.sectionOrderWhy),
    fixes,
    checks: { quoteWarnings: soft, sentBack: problems, scrapeOk: !!scraped?.success && !scraped?.blocked, heatmap: !!attention, fixesOk: fixes.length >= PRO.minFixes },
  };
}
