// The roast in two calls that run at the same time (2026-12-01):
//   free report: 5-second read, 3 ship-today fixes, a verdict + quick win and
//                a score per section. Short, so it lands first and the page
//                shows it while the full report is still being written.
//   full report: the full diagnosis per section, every fix ranked, the hero
//                rewrite. Shown once the visitor unlocks it.
// The method is Peep Laja's message teardown (Wynter "Do you even
// resonate"), adapted to Web3 pages. Every fix quotes the page and hands
// over the finished text; a code check sends generic fixes back once.
import { callModel, cleanScrapedText, type AiKeys, type ScrapedContent } from "./openai.ts";

export const SECTIONS = [
  { key: "heroSection", name: "Hero Section", weight: 25 },
  { key: "messagingClarity", name: "Messaging Clarity", weight: 20 },
  { key: "trustAndSocialProof", name: "Trust & Social Proof", weight: 20 },
  { key: "ctaStrategy", name: "CTA Strategy", weight: 15 },
  { key: "visualFlow", name: "Visual Flow", weight: 10 },
  { key: "web3Relevance", name: "Web3 Relevance", weight: 10 },
] as const;

const LENS = `How a first-time visitor reads a Web3 page (check every one against THIS page):
1. Five-second test: in 5 seconds, without scrolling, can a visitor say WHAT it is in plain category words (a DEX, a lending protocol, a wallet, an L2, a launchpad, a bridge), WHO it is for, and WHAT they get? The category comes before the slogan. "Compete like you mean it" loses to "All-in-one HR software".
2. The real alternative: name what the visitor would use instead (Uniswap, Aave, MetaMask, a CEX, doing it by hand) and say why this one. No differentiation = no reason to switch.
3. Proof next to every claim: TVL, volume or users with a date, a NAMED auditor with a link, years live, chains, named backers or integrations. A counter that shows 0, "$-" or animates from zero is broken proof. Only giant logos can scare off small users.
4. Show the product: the real app UI (swap box, dashboard, vault page) above the fold beats 3D coins, orbs and abstract art.
5. Words: subheads must carry a benefit ("Deliver at every step" carries nothing). Coined terms ("restaking", "intent-centric", "chain abstraction", "liquid yield") are defined in one line or dropped. "The new way to X" must say what the old way was.
6. One primary CTA with an honest label, and the page says what happens after the click. Connecting a wallet must not be the only door: let visitors see rates, docs or a demo first.
7. Doubts answered above the fold: audited by whom, custodial or not, fees, chains and wallets supported, token or KYC required.
8. Attention path: headline, then proof, then CTA, in one line of sight. Airdrop banners, price tickers, cookie walls and side CTAs that compete with the main one lose cold visitors.
9. Audience words: speak to one reader (traders, LPs, builders, institutions) in their vocabulary.
10. Broken bits visitors can see: raw code or leftover markup in the text (<Cite refs=...>, {{template}} tags, "turn123search4", lorem ipsum, "undefined", "NaN") is fix 1: quote it and say to delete it. It is never proof or credibility.

Our scanner captures the page the moment it loads. Animated counters can show 0, "$0.00M" or "[animated number]", and rotating headline words run together ("TradingHedgingEarning"). That is our capture, not what a visitor sees: never call those numbers broken or the headline a word cloud. Judge the words and numbers a visitor would see once the page settles.
A headline word marked "[rotating word, also: X / Y]" cycles on the page: the visitor sees one word at a time. Quote the headline with the first word only ("Liquid staking with stETH"), never the words together, and never raise the rotation itself as an issue.`;

const FIX_RULES = `Rules for every fix:
- "onPage" quotes what is on the page NOW: the exact copy from the scraped text or screenshot (onPageType "copy"), a precise description of the element (onPageType "visual"), or "Nothing: the page has no ..." (onPageType "missing").
- "replaceWith" is the finished thing, ready to paste: the actual headline, subhead, button label, proof line or FAQ answer; for a visual, the exact asset ("Screenshot of the swap box with ETH to USDC filled in"). Never an instruction like "make it clearer" or "Add a testimonial from a founder": write the testimonial itself with placeholders ("\"[What they got, in their words]\" [Founder name], [Project]"). The only allowed instructions are moving proof that is already on the page ("Move ... up under ...") and deleting leftover markup.
- Every fix must change what a cold visitor understands, believes or does. Never spend a fix on the logo, brand colours, badge or label size, the order of nav links, the favicon or the cookie banner.
- A disclaimer, terms or age pop-up, a cookie banner or a region notice may cover the page in the screenshot. Judge the page behind it, using the page text; never make the pop-up a fix and never score the page down for it.
- Use only facts that appear on the page or in the verified data. Never invent numbers, auditors, partners or users.
- Before you write a placeholder, look at the whole page and the screenshot: if the fact is anywhere on the page (auditor names or logos, partners, numbers, years live), use the real thing and say where to move it from ("Move the auditor names from your 'Secure and battle tested' section up under the TVL"). A bracketed placeholder ([TVL as of today]) is only for a fact the page does not have at all. Placeholders are always in square brackets, never letters like $X or Y million.
- Banned in replaceWith and quickWin: "clearly state", "benefit-driven", "compelling", "consider", "optimize", "enhance", "leverage", "improve the", "value proposition", "more engaging", "user-friendly", "seamless".
- "effort" is honest: "5 min" (copy swap), "1 hour" (new section, real numbers), "1 day" (new asset, page change).
- Write "replaceWith" in the page's own language (a Korean page gets Korean copy); everything else in English.
- Write to the founder in plain words. No em dashes.`;

// How every sentence reads (Gabriel 2026-12-01: the findings read like a
// textbook; write like a person).
const STYLE = `How to write (every verdict, diagnosis, why and summary):
- Talk to the founder like a friend who knows conversion: "you" and "your", short sentences (max 20 words), everyday words.
- Say what a visitor sees, what they think, and what it costs you. Quote the page.
- No marketing jargon: say "the top of your page" not "above the fold", "button" not "CTA", "who it's for" not "target audience" or "ICP", "proof" not "social proof".
- No lessons or textbook lines ("A strong hero section clearly states...", "Good messaging avoids..."). Give the finding, not the theory.
- When something works, say so in a few words and move on.
- Never write "clearly" ("clearly states", "clearly shows"): say "says" or "shows".
Example: "Your headline 'Trade without limits' doesn't say what this is. A visitor has to scroll to find out it's a DEX on Base. The $40M volume line is great proof, but it sits too low to be seen first."`;

const SCORE_BANDS = `Section scores, same scale every time: 0-30 broken or missing, 31-50 weak, 51-70 works with gaps, 71-85 good, 86-100 hard to improve. A visitor who cannot tell what it is caps Hero Section and Messaging Clarity at 40.`;

function freePrompt(url: string, hasShot: boolean, pageContext: string) {
  return `You audit the landing page at ${url} for its founder. The founder gets this free report first and must be able to ship your top fixes TODAY.

${LENS}

${FIX_RULES}

${SCORE_BANDS}

${STYLE}

The page is the founder's site, not our scanner's view of it: if the screenshot is a CAPTCHA, bot check or error page, set "screenshotBlocked": true, never critique the CAPTCHA, and judge from the scraped text alone. If the page is not a Web3 project at all, set "isWeb3": false and still audit it for its own goal.

Return valid JSON only:
{
  "screenshotBlocked": false,
  "isWeb3": true,
  "summary": "2 short sentences to the founder: what already works, and the one thing to fix first. Max 40 words.",
  "fiveSecond": {
    "readsAs": "What a first-time visitor would say this is after 5 seconds, in their own words (max 20 words), or 'Unclear'",
    "pass": true,
    "missing": "What they could not tell (what it is, who it is for, what they get), or '' if nothing"
  },
  "topFixes": [
    { "title": "The problem in max 8 words", "onPage": "...", "onPageType": "copy|visual|missing", "replaceWith": "...", "where": "Exactly where it goes (e.g. hero headline, under the Launch App button)", "effort": "5 min|1 hour|1 day", "why": "What the visitor gains, one sentence" }
  ],
  "sections": {
${SECTIONS.map((s) => `    "${s.key}": { "score": 0, "severity": "high|medium|low", "verdict": "One or two short sentences on what is wrong or right here, quoting the page", "quickWin": "Max 20 words: change \\"<what is there>\\" to \\"<new text>\\", or add \\"<exact text>\\" <where>" }`).join(",\n")}
  }
}
Exactly 3 topFixes, ranked by impact on a first-time visitor divided by effort. If the five-second test fails, fix 1 is the hero headline.

${hasShot ? "Use the screenshot for what is visible above the fold and the layout, and the scraped text for exact copy." : "No screenshot is available: judge from the scraped text and say nothing about colours or images you cannot see."}${pageContext}`;
}

function fullPrompt(url: string, hasShot: boolean, pageContext: string) {
  return `You write the full landing page teardown for the founder of ${url}. They already have a short free report; this is the complete one they unlocked.

${LENS}

If the page is not a Web3 project at all (a blog, an agency, a shop), skip every Web3 check above: no TVL, wallets, auditors, chains, GitHub or Crypto Twitter. Audit it for its own goal, the way its own visitors read it. Never tell the founder to build a different (Web3) page.

${FIX_RULES}

${STYLE}

Return valid JSON only:
{
  "sections": {
${SECTIONS.map((s) => `    "${s.key}": { "diagnosis": "2-4 short sentences: what a first-time visitor sees here, quoting the page, what they think, and what it costs you. Max 70 words." }`).join(",\n")}
  },
  "fixMap": [
    { "issue": "The problem in one line", "severity": "high|medium|low", "onPage": "...", "onPageType": "copy|visual|missing", "replaceWith": "...", "where": "...", "effort": "5 min|1 hour|1 day", "why": "One sentence" }
  ],
  "suggestedRewrite": {
    "headline": "A new hero headline: category + outcome, max 10 words",
    "subheadline": "Who it is for and the proof, max 25 words",
    "cta": "The primary button label, max 4 words"
  }
}
fixMap: 6 to 10 fixes, highest impact on conversions first, every one following the rules. Fewer real fixes beat padding the list with cosmetic ones. If you would describe the problem with "a bit", "slightly", "could be more" or "could benefit", it is not worth a fix: leave it out.

${hasShot ? "Use the screenshot for layout and visuals, and the scraped text for exact copy." : "No screenshot is available: judge from the scraped text only."}${pageContext}`;
}

const BANNED = /\b(clearly (state|communicate|explain|articulate)|benefit[- ]driven|compelling|consider (adding|using|including)|optimi[sz]e|enhance|leverage|improve (the|your)|value proposition|more engaging|user[- ]friendly|seamless)\b/i;

// A fix about a counter our capture caught mid-animation ("$0.00M", the
// [animated number] marker, "animated numbers appear broken"). Seen live
// 2026-12-01 in the full report of aave.com. Never a real finding.
// deno-lint-ignore no-explicit-any
export function isCounterArtifact(f: any): boolean {
  const on = String(f?.onPage ?? "");
  const head = `${f?.title ?? ""} ${f?.issue ?? ""}`;
  return /\[animated number\]|\$\s?0(?:\.0+)?\s?[KMB]\b|\b0\.00\b/.test(on)
    || /rotat(?:ing|es|ion)\b|cycling (?:word|headline)/i.test(head)
    || /animated (numbers|counters|stats)|broken (proof|numbers|counters|stats)|numbers? (appear|look|are) (broken|incomplete|zero)/i.test(head);
}

// Lecture lines the model still adds at the end ("A strong hero section
// clearly states..."): the finding is the value, the theory is noise.
const LECTURE = /^(?:A (?:strong|good|great|clear|effective)|Good|Great|Effective|Strong|Clear|The best|Best practice)\b[^.!?]*\b(?:should|clearly|is|are|offers|includes|guides|avoids|builds|uses|has)\b/;
// "clearly states" reads like a grader (Gabriel 2026-12-01).
export function noClearly(t: unknown): string {
  return String(t ?? "")
    .replace(/\bclearly (state|say|communicate|articulate)(s?)\b/gi, (_m, _v, s3) => (s3 ? "says" : "say"))
    .replace(/\bclearly (state|say|communicate|articulate)d\b/gi, "said")
    .replace(/\b(?:very |more |most )?clearly\s+/gi, "").replace(/,?\s*\bclearly\b/gi, "").trim();
}

// Leftover markup on the page (gotoworld.today's "<Cite refs=...>" tags,
// 2026-12-01): the fix is to delete it, not new copy the model writes.
const MARKUP = /<\/?[A-Za-z][^>]*>|\{\{[^}]*\}\}|\bturn\d+search\d+\b|lorem ipsum/i;
const DELETE_IT = "Delete it. Nothing goes in its place.";

// The full report has no retry: rewrite the common generic opener
// ("Consider removing X" -> "Remove X") instead of shipping it.
const E_STEMS = new Set(["remov", "us", "minimiz", "mov", "replac", "reduc", "sav", "mak", "creat", "updat", "includ", "combin", "chang", "plac", "us", "shar", "describ", "defin", "writ", "giv", "prioritiz", "rephras", "renam", "relocat", "simplif"]);
const base = (ing: string) => {
  let st = ing.slice(0, -3).toLowerCase();
  if (E_STEMS.has(st)) return st === "simplif" ? "simplify" : st + "e";
  if (st.length > 3 && /([bdgmnprt])\1$/.test(st)) st = st.slice(0, -1);
  return st;
};
function deBan(t: string): string {
  return t.replace(/\b([Cc])onsider (?=(?:a|an|the|some|one|more)\b)/g, (_m, c: string) => (c === "C" ? "Use " : "use "))
    .replace(/\b([Cc])onsider (\w+ing)\b(?:( or | and )(\w+ing)\b)?/g, (_m, c: string, v1: string, j?: string, v2?: string) => {
    const first = base(v1);
    const out = (c === "C" ? first.charAt(0).toUpperCase() + first.slice(1) : first) + (v2 ? `${j}${base(v2)}` : "");
    return out;
  });
}

// "Add a short testimonial from a founder who used your service, including
// their name, right below the button" (roast.mangabeira.net, 2026-12-01) is
// an instruction, not text to paste. Button labels that start with a verb
// ("Add liquidity", "Show me my fixes") are short and stay allowed.
const INSTRUCTION = /^(?:Add|Make|Change|Implement|Include|Create|Write|Put|Replace|Consider|Try|Ensure|Show|Display|Highlight|Combine|Reorder|Rename|Use|Update|Improve|Clarify|Increase|Reduce|Place)\b/;
// deno-lint-ignore no-explicit-any
export function isInstruction(f: any): boolean {
  const rw = String(f?.replaceWith ?? "").trim();
  if (MARKUP.test(String(f?.onPage ?? "")) || /^Move\b/.test(rw) || /^(?:Screenshot|Image|Photo|Video|Visual|GIF|Diagram)\b/i.test(rw)) return false;
  const words = rw.split(/\s+/).length;
  return INSTRUCTION.test(rw) && words >= 7 && /\b(?:your|the|section|button|instead|below|above|under|page|header|hero|label|field|banner|logo)\b/i.test(rw);
}

// Cosmetic fixes padded the full list (logo, BETA badge, cookie banner, nav
// order on roast.mangabeira.net, 2026-12-01). Not a conversion finding.
// deno-lint-ignore no-explicit-any
export function isCosmetic(f: any): boolean {
  return /\blogo\b|\bfavicon\b|cookie (?:banner|consent|bar|notice)|\bbeta\b.{0,20}\b(?:label|badge|tag)\b|brand colou?rs?/i.test(`${f?.issue ?? ""} ${f?.title ?? ""} ${f?.replaceWith ?? ""}`)
    || (/\b(?:nav|navigation|menu)\b/i.test(String(f?.issue ?? "")) && /\b(?:re)?order\w*|\bcombin\w*/i.test(String(f?.issue ?? "")));
}

// A legal or cookie pop-up over the page is not the founder's message
// (raydium.io 2026-12-01: fix 1 was "remove the pop-up", score 21/100).
// deno-lint-ignore no-explicit-any
export function isOverlay(f: any): boolean {
  const on = String(f?.onPage ?? ""), rw = String(f?.replaceWith ?? ""), all = `${f?.issue ?? ""} ${f?.title ?? ""} ${rw}`;
  return /^\s*(?:disclaimer|terms of (?:use|service)|by (?:using|accessing) this)|website-hosted user interface|\bthis "?interface"?\b.{0,40}\bopen source\b/i.test(on)
    || /\bdisclaimer\b/i.test(all)
    || /\b(?:remove|hide|close|dismiss|delay)\b.{0,30}\b(?:pop-?up|modal|disclaimer|overlay)\b/i.test(all);
}

// Hedged findings are padding: "The 'Our Services' headline could benefit
// from a clearer...", "is a bit generic" x8 (roast.mangabeira.net, 2026-12-01).
// deno-lint-ignore no-explicit-any
export function isHedged(f: any): boolean {
  return /\b(?:a bit|a little|slightly|somewhat|could be (?:more|a bit|slightly)|could benefit)\b/i.test(String(f?.issue ?? f?.title ?? ""));
}

// deno-lint-ignore no-explicit-any
export function pasteText(f: any): string {
  if (MARKUP.test(String(f?.onPage ?? ""))) return DELETE_IT;
  return deBan(noClearly(f?.replaceWith));
}

export function plain(t: unknown): string {
  const text = deBan(noClearly(String(t ?? "").replace(/\s*\[rotating word, also:[^\]]*\]/g, "").replace(/\s+—\s+|—/g, ", ")));
  // Split only at a stop followed by a space: "99.26%" stays whole.
  const sentences = text.split(/(?<=[.!?])\s+/);
  return sentences.filter((x, i) => i === 0 || !LECTURE.test(x.trim())).join(" ").trim();
}

const norm = (t: string) => t.toLowerCase().replace(/[“”"'‘’`]/g, "").replace(/\s+/g, " ").trim();

// deno-lint-ignore no-explicit-any
export function checkFixes(fixes: any[], pageText: string, soft: string[] = []): string[] {
  const problems: string[] = [];
  const page = norm(pageText);
  (fixes ?? []).forEach((f, i) => {
    const n = `fix ${i + 1}`;
    const rw = String(f?.replaceWith ?? "");
    if (!f?.onPage || String(f.onPage).trim().length < 3) problems.push(`${n}: "onPage" is empty; quote what is on the page now`);
    // Korean, Chinese, Japanese copy is short: "미국 이민 정보" is finished text.
    // Leftover markup gets "Delete it" in code, whatever the model wrote.
    const cjk = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(rw);
    if (!MARKUP.test(String(f?.onPage ?? "")) && rw.trim().length < (cjk ? 4 : 12)) problems.push(`${n}: "replaceWith" is not finished text ready to paste`);
    // "$0.00M Total Value Locked": our capture caught an animated counter at
    // zero (pendle.finance, 2026-12-01). Not a finding.
    if (isCounterArtifact(f)) problems.push(`${n}: is about an animation our scanner caught (a counter at zero or a rotating headline word), not a problem visitors have. Drop this fix and pick another`);
    // Soft: a retry cost 7 s on lido.fi and kept the placeholder; mergeFull
    // fills it from the full report instead.
    if (/\[[^\]]*audit[^\]]*\]/i.test(rw) && /audit/i.test(pageText)) soft.push(`${n}: "replaceWith" has an auditor placeholder, but the page already shows audits; use the names on the page or say which section to move them up from`);
    if (isInstruction(f)) problems.push(`${n}: "replaceWith" is an instruction ("${rw.slice(0, 50)}..."); write the actual text to paste, with [placeholders] for facts the page does not have`);
    if (isOverlay(f)) problems.push(`${n}: is about a pop-up or disclaimer over the page; judge the page behind it and fix that instead`);
    if (isCosmetic(f)) problems.push(`${n}: is cosmetic (logo, badge, nav, cookie banner); pick a fix that changes what a visitor understands or does`);
    if (BANNED.test(rw)) problems.push(`${n}: "replaceWith" uses a banned generic phrase ("${rw.match(BANNED)?.[0]}"); write the actual text`);
    if (f?.onPageType === "copy" && page.length > 200) {
      const q = norm(String(f.onPage ?? "")).slice(0, 40);
      if (q.length >= 8 && !page.includes(q)) soft.push(`${n}: "onPage" quote "${String(f.onPage).slice(0, 60)}" is not on the page; quote the page exactly or mark it "visual"`);
    }
  });
  return problems;
}

export function pageTextOf(s?: ScrapedContent): string {
  if (!s || s.blocked || !s.success) return "";
  return cleanScrapedText([s.title, s.metaDescription, s.mainHeadline, ...(s.subHeadlines ?? []), ...(s.ctaTexts ?? []), s.visibleText].join(" "));
}

const clampScore = (v: unknown) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
const sev = (v: unknown) => (v === "high" || v === "medium" || v === "low" ? v : "medium");

// The free report in the stored shape the results page already reads
// (overallScore, categoryScores, feedback[]), plus topFixes and fiveSecond.
// The overall score is the weighted mean, computed here so it is stable.
// deno-lint-ignore no-explicit-any
export async function generateFreeReport(url: string, screenshotUrl: string | null, pageContext: string, scraped: ScrapedContent | undefined, aiKeys: AiKeys): Promise<any> {
  const system = freePrompt(url, !!screenshotUrl, pageContext);
  const ask = `Audit ${url}.`;
  // No thinking on the free call: it is the one the visitor waits for.
  let r = await callModel(system, ask, screenshotUrl, aiKeys, "free", "none");
  const soft: string[] = [];
  const problems = checkFixes(r?.topFixes ?? [], pageTextOf(scraped), soft);
  if (soft.length) console.warn("Free report quotes not found on the page:", soft.join(" | "));
  if (problems.length > 0 && !r?.screenshotBlocked) {
    console.warn("Free report fixes sent back:", problems.join(" | "));
    try {
      r = await callModel(system, `${ask}\nYour previous answer broke these rules:\n- ${problems.join("\n- ")}\nReturn the whole JSON again with every fix following the rules.`, screenshotUrl, aiKeys, "free-retry", "none");
    } catch (e) {
      console.error("Free report retry failed, keeping the first answer:", e instanceof Error ? e.message : e);
    }
  }
  const sections = r?.sections ?? {};
  const categoryScores: Record<string, number> = {};
  let weighted = 0;
  const feedback = SECTIONS.map((s) => {
    const x = sections[s.key] ?? {};
    const score = clampScore(x.score);
    categoryScores[s.name] = score;
    weighted += score * s.weight;
    const verdict = plain(x.verdict);
    return { category: s.name, severity: sev(x.severity), feedback: verdict, verdict, quickWin: typeof x.quickWin === "string" ? plain(x.quickWin) : undefined };
  });
  const topFixes = (Array.isArray(r?.topFixes) ? r.topFixes : []).filter((f: any) => !isCounterArtifact(f) && !isCosmetic(f) && !isOverlay(f)).slice(0, 3).map((f: any) => ({
    title: plain(f?.title), onPage: plain(f?.onPage).replace(/^(Main Headline \(H1\)|Sub-headlines|Page Title|Meta Description|CTA Buttons):\s*/i, ""), onPageType: String(f?.onPageType ?? "copy"),
    replaceWith: pasteText(f), where: String(f?.where ?? ""), effort: String(f?.effort ?? ""), why: plain(f?.why),
  }));
  return {
    reportVersion: 2,
    stage: "free",
    // Why the free call was sent back, if it was (it costs ~8 s).
    freeRetry: problems,
    fullPending: true,
    screenshotBlocked: r?.screenshotBlocked === true,
    isWeb3: r?.isWeb3 !== false,
    fiveSecond: r?.fiveSecond ?? null,
    overview: typeof r?.summary === "string" ? plain(r.summary) : "",
    topFixes,
    overallScore: Math.round(weighted / 100),
    categoryScores,
    feedback,
    rawAnalysis: { fixMap: [], suggestedRewrite: {} },
  };
}

// deno-lint-ignore no-explicit-any
export async function generateFullReport(url: string, screenshotUrl: string | null, pageContext: string, aiKeys: AiKeys): Promise<any> {
  return await callModel(fullPrompt(url, !!screenshotUrl, pageContext), `Write the full teardown of ${url}.`, screenshotUrl, aiKeys, "full");
}

// Folds the full report into the stored free report.
// deno-lint-ignore no-explicit-any
export function mergeFull(free: any, full: any): any {
  const sections = full?.sections ?? {};
  const feedback = (free.feedback ?? []).map((f: any) => {
    const s = SECTIONS.find((x) => x.name === f.category);
    const d = s ? sections[s.key]?.diagnosis : undefined;
    return typeof d === "string" && d.trim() ? { ...f, feedback: plain(d) } : f;
  });
  const fixMap = (Array.isArray(full?.fixMap) ? full.fixMap : []).map((f: any) => ({
    issue: deBan(plain(f?.issue)), severity: sev(f?.severity),
    suggestedFix: `${pasteText(f)}${f?.where ? ` (${f.where})` : ""}`,
    onPage: plain(f?.onPage), onPageType: String(f?.onPageType ?? "copy"),
    replaceWith: pasteText(f), where: String(f?.where ?? ""), effort: String(f?.effort ?? ""), why: plain(f?.why),
  })).filter((f: any) => f.issue && f.replaceWith && !isCounterArtifact(f) && !isCosmetic(f) && !isOverlay(f) && !isInstruction(f) && !isHedged(f))
    // gotoworld.today (an immigration blog, 2026-12-01): the full report still
    // asked for TVL, wallets and a "new Web3 page". Not this founder's page.
    .filter((f: any) => free.isWeb3 !== false || !/web3|\btvl\b|wallet|crypto|on-?chain|github|auditor|defi|blockchain/i.test(`${f.issue} ${f.replaceWith}`));
  // The free call (no thinking) can still leave a placeholder the full
  // report filled with the page's own facts (lido.fi 2026-12-01: "[Auditor 1]"
  // free, "Certora, MixBytes, OpenZeppelin" full). Take the filled one.
  // Brackets, or letter stand-ins ("Over $X Billion in volume. Y Million users", jup.ag 2026-12-02).
  const PH = /\[[^\]]+\]|\$[XYZN]\b|\b[XYZN] (?:Billion|Million|Thousand|users|chains|protocols|networks)\b/;
  const words = (t: string) => (t.toLowerCase().match(/[a-z]{5,}/g) ?? []).filter((w) => !["about", "their", "there", "which", "section", "page"].includes(w));
  const topFixes = (free.topFixes ?? []).map((t: any) => {
    if (!PH.test(String(t?.replaceWith ?? ""))) return t;
    const key = words(`${t.title ?? ""}`);
    const filled = fixMap.find((f: any) => !PH.test(f.replaceWith) && key.some((w) => `${f.issue} ${f.replaceWith}`.toLowerCase().includes(w)));
    return filled ? { ...t, replaceWith: filled.replaceWith, where: filled.where || t.where } : t;
  });
  // A top fix that still says "[Auditor Name 1]" reads unfinished at the top
  // of a report (jup.ag, euler.finance, babylonlabs.io, rocketpool.net on
  // 2026-12-01). Swap it for a finished fix from the full list; the template
  // stays in the full list, where filling in a fact is expected.
  // Template junk scraped from a script (raydium.io: '&quot;],&quot;text&quot;:&quot;{0} + {1}') with nothing to paste.
  const junk = (t: any) => !String(t?.replaceWith ?? "").trim() || /&quot;|\{\d\}/.test(String(t?.onPage ?? ""));
  for (let i = 0; i < topFixes.length; i++) if (junk(topFixes[i])) topFixes[i] = { ...topFixes[i], replaceWith: "[junk]" };
  const used = new Set(topFixes.map((t: any) => String(t?.replaceWith ?? "")));
  const spare = fixMap.filter((f: any) => !PH.test(f.replaceWith) && f.replaceWith !== DELETE_IT && !used.has(f.replaceWith))
    .sort((a: any, b: any) => (a.onPageType === "copy" ? 0 : 1) - (b.onPageType === "copy" ? 0 : 1));
  // Two top fixes on the same quote read as one fix twice (compound.xyz,
  // jup.ag, euler.finance on 2026-12-02: two rewrites of the same headline).
  const quote = (t: any) => String(t?.onPage ?? "").trim().toLowerCase();
  const seen = new Set<string>();
  for (let i = 0; i < topFixes.length; i++) {
    const q = quote(topFixes[i]);
    const dup = q && !/^nothing\b/.test(q) && seen.has(q);
    if (!dup && !PH.test(String(topFixes[i]?.replaceWith ?? ""))) { if (q) seen.add(q); continue; }
    const k = spare.findIndex((f: any) => !seen.has(quote(f)) || /^nothing\b/.test(quote(f)));
    if (k < 0) continue;
    const f = spare.splice(k, 1)[0];
    topFixes[i] = { title: f.issue, onPage: f.onPage, onPageType: f.onPageType, replaceWith: f.replaceWith, where: f.where, effort: f.effort, why: f.why };
    if (quote(f)) seen.add(quote(f));
  }
  // The free call's filters can leave fewer than 3 (pendle.finance 2026-12-02:
  // a cosmetic fix dropped, "Fix These 2 Today"), while the page promises 3.
  // Top up from the full list: finished fixes on a quote not used yet.
  const kept = topFixes.filter((t: any) => t?.replaceWith !== "[junk]");
  for (const t of kept) if (quote(t)) seen.add(quote(t));
  while (kept.length < 3) {
    const k = spare.findIndex((f: any) => !used.has(f.replaceWith) && (!seen.has(quote(f)) || /^nothing\b/.test(quote(f))));
    if (k < 0) break;
    const f = spare.splice(k, 1)[0];
    used.add(f.replaceWith);
    if (quote(f)) seen.add(quote(f));
    kept.push({ title: f.issue, onPage: f.onPage, onPageType: f.onPageType, replaceWith: f.replaceWith, where: f.where, effort: f.effort, why: f.why });
  }
  return {
    ...free,
    topFixes: kept,
    stage: "full",
    fullPending: false,
    feedback,
    rawAnalysis: { ...(free.rawAnalysis ?? {}), fixMap, suggestedRewrite: full?.suggestedRewrite ?? {} },
  };
}
