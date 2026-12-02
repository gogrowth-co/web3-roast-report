
import { extractJsonObject } from "./json-extract.ts";
// Function to perform analysis using OpenAI with retry logic
const MAX_RETRIES = 2;
const RETRY_DELAY = 3000;

async function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchWithRetry(
  url: string, 
  options: RequestInit, 
  retries = MAX_RETRIES
): Promise<Response> {
  try {
    const response = await fetch(url, options);
    if (!response.ok) {
      // Capture the provider's error body so the real cause is not lost
      let body = '';
      try {
        body = (await response.clone().text()).slice(0, 500);
      } catch (_) {
        body = '<unreadable body>';
      }
      throw new Error(`HTTP error! Status: ${response.status} - ${body}`);
    }
    return response;

  } catch (error) {
    if (retries <= 0) {
      throw error;
    }
    
    console.log(`Retrying OpenAI API request, ${retries} attempts left`);
    await delay(RETRY_DELAY);
    return fetchWithRetry(url, options, retries - 1);
  }
}

export interface ScrapedContent {
  title: string;
  metaDescription: string;
  mainHeadline: string;
  subHeadlines: string[];
  ctaTexts: string[];
  visibleText: string;
  success: boolean;
  links?: string[];
  blocked?: boolean;
}

// Three states per signal, not a boolean -- "no link found on the page" and
// "a link was found but the lookup failed" are different facts, and only
// the first is safe to state to the model as a finding.
interface GithubSignal {
  linked: boolean;
  available: boolean;
  repo?: string;
  scope?: 'repo' | 'org';
  stars?: number;
  publicRepos?: number;
  contributors?: number;
  lastCommitDate?: string | null;
}
interface SocialSignal {
  linked: boolean;
  available: boolean;
  handle?: string;
  mentionCount7d?: number;
}
export interface EnrichmentData {
  github: GithubSignal;
  social: SocialSignal;
}

export interface AiKeys {
  geminiApiKey?: string;
  geminiApiKey2?: string;
  openRouterApiKey?: string;
}

// Provider chain, tried in order. Gemini first: it is on its own key and its
// free tier covers this volume. OpenRouter is the fallback only, because it
// draws on a shared balance that other pipelines can drain.
function buildProviderChain(keys: AiKeys) {
  // extra: provider-specific body fields. Gemini 2.5 Flash thinks by default
  // (dynamic budget), which was the slowest part of a roast; a low budget
  // keeps the structured report while cutting the wait.
  const chain: { name: string; endpoint: string; key: string; model: string; extra: Record<string, unknown> }[] = [];

  if (keys.geminiApiKey) {
    chain.push({
      name: 'gemini',
      endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
      key: keys.geminiApiKey,
      model: 'gemini-2.5-flash',
      extra: { reasoning_effort: 'low' },
    });
  }
  if (keys.geminiApiKey2) {
    chain.push({
      name: 'gemini-key2',
      endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
      key: keys.geminiApiKey2,
      model: 'gemini-2.5-flash',
      extra: { reasoning_effort: 'low' },
    });
  }
  if (keys.openRouterApiKey) {
    chain.push({
      name: 'openrouter',
      endpoint: 'https://openrouter.ai/api/v1/chat/completions',
      key: keys.openRouterApiKey,
      model: 'google/gemini-2.5-flash',
      extra: { reasoning: { effort: 'low' } },
    });
  }
  return chain;
}

// Animated counters and rotating words reach the scraper as debris: digit
// rollers ("0 1 2 3 4 5 6 7 8 9"), currency rollers ("$ ¥ £ €"), suffix
// rollers ("T K M B") and 20-digit runs. Caught 2026-12-01 on uniswap, aave
// and pendle: the AI reported them as broken numbers. They become a marker.
export function cleanScrapedText(t: string): string {
  return String(t ?? '')
    .replace(/(?:[$¥£€] ){2,}[$¥£€]?/g, ' ')
    .replace(/\b(?:[TKMB] ){2,}[TKMB]\b/g, ' ')
    .replace(/(?:\d[ .,]+){5,}\d?/g, ' [animated number] ')
    .replace(/\d{20,}/g, '[animated number]')
    .replace(/(?:\s*\[animated number\]\s*)+/g, ' [animated number] ')
    .replace(/\s+/g, ' ')
    .trim();
}

// The page facts every report call reads: scraped copy plus the verified
// GitHub/X signal. Shared by the free report and the full report.
export function buildPageContext(
  scrapedContent?: ScrapedContent,
  enrichment?: EnrichmentData
): string {

  // Build context from scraped content
  let contentContext = '';
  if (scrapedContent?.blocked) {
    contentContext = `

**Scraped Page Content:** unavailable: the site showed our text scanner a bot check (CAPTCHA). Judge from the screenshot only, and never critique the bot check itself.`;
  } else if (scrapedContent && scrapedContent.success) {
    contentContext = `

**Scraped Page Content:**
- Page Title: ${cleanScrapedText(scrapedContent.title)}
- Meta Description: ${scrapedContent.metaDescription}
- Main Headline (H1): ${scrapedContent.mainHeadline}
- Sub-headlines: ${scrapedContent.subHeadlines.join(', ')}
- CTA Buttons: ${scrapedContent.ctaTexts.join(', ')}
- First 3000 characters of visible text: ${cleanScrapedText(scrapedContent.visibleText)}`;
  }

  // Real data, not vibes -- only stated as a finding when the page actually
  // linked a GitHub repo or X/Twitter handle (no guessed/fuzzy matches feed
  // this). "No repo linked" and "a repo was linked but we couldn't verify
  // it" are different facts -- only the first is safe to tell the model as
  // a finding; the second must read as unverifiable, not as evidence of
  // anything, or a transient rate limit becomes a false "no GitHub" critique.
  let enrichmentContext = '';
  const g = enrichment?.github;
  if (g?.linked && g.available) {
    // The model has no reliable sense of today's date and called a 2025
    // commit "future" -- hand it the age explicitly instead of a bare date.
    const lastIso = g.lastCommitDate ? new Date(g.lastCommitDate) : null;
    const ageDays = lastIso ? Math.max(0, Math.floor((Date.now() - lastIso.getTime()) / 86400000)) : null;
    const lastCommit = lastIso
      ? `${lastIso.toISOString().slice(0, 10)} (${ageDays} days ago; today is ${new Date().toISOString().slice(0, 10)})`
      : 'unknown';
    if (g.scope === 'org') {
      enrichmentContext += `\n- GitHub org (${g.repo}): ${g.stars} total stars across its ${g.publicRepos} most recently active public repos, last push ${lastCommit}.`;
    } else {
      const contributorsPart = typeof g.contributors === 'number' ? `, ${g.contributors}+ contributors` : '';
      enrichmentContext += `\n- GitHub (${g.repo}): ${g.stars} stars${contributorsPart}, last commit ${lastCommit}.`;
    }
  } else if (g?.linked && !g.available) {
    enrichmentContext += `\n- GitHub: a repo (${g.repo}) is linked on the page, but its data could not be verified right now -- do not treat this as evidence either way.`;
  } else {
    enrichmentContext += `\n- GitHub: no repo linked on the page.`;
  }
  const s = enrichment?.social;
  if (s?.linked && s.available) {
    enrichmentContext += `\n- X/Twitter (@${s.handle}): ${s.mentionCount7d} mentions across Crypto Twitter in the last 7 days.`;
  } else if (s?.linked && !s.available) {
    enrichmentContext += `\n- X/Twitter: a handle (@${s.handle}) is linked on the page, but mention data could not be verified right now -- do not treat this as evidence either way.`;
  } else {
    enrichmentContext += `\n- X/Twitter: no handle linked on the page.`;
  }
  const realDataBlock = `

**Real Web3 Signal (verified, not inferred from the screenshot):**${enrichmentContext}

Use this data directly for trust and Web3 credibility -- cite the actual numbers rather than guessing at "does this feel Web3-native." A linked-but-unverifiable signal is not evidence of anything and must not be cited as if it were. A genuinely missing GitHub/Twitter link is a real finding worth calling out.`;
  return `${contentContext}${realDataBlock}`;
}

// One JSON reply through the provider chain (Gemini key 1, key 2, then
// OpenRouter). A reply that is not parseable JSON counts as that provider
// failing. Returns the parsed object.
// deno-lint-ignore no-explicit-any
export async function callModel(systemPrompt: string, userText: string, screenshotUrl: string | null, aiKeys: AiKeys, label: string, geminiEffort?: 'none' | 'low'): Promise<any> {
  const providers = buildProviderChain(aiKeys);
  if (providers.length === 0) {
    throw new Error('No AI provider configured. Set GEMINI_API_KEY (or OPENROUTER_API_KEY).');
  }

  const requestBody = {
    // JSON mode: the model can only return a valid JSON object.
    response_format: { type: "json_object" },
    // Zero temperature: the same page should get the same score and advice
    // (uniswap.org at 0.2 on 2026-12-01: 58, 60, 62, 62 in four runs).
    temperature: 0,
    messages: [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: [
          { type: "text", text: userText },
          ...(screenshotUrl ? [{ type: "image_url", image_url: { url: screenshotUrl } }] : []),
        ]
      }
    ]
  };

  let aiData: any = null;
  const providerErrors: string[] = [];

  for (const provider of providers) {
    try {
      console.log(`Sending request to ${provider.name} (${provider.model})`);
      const aiStartedAt = Date.now();
      const aiResponse = await fetchWithRetry(provider.endpoint, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${provider.key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ model: provider.model, ...requestBody, ...provider.extra, ...(geminiEffort && provider.name.startsWith('gemini') ? { reasoning_effort: geminiEffort } : {}) }),
      });

      const candidate = await aiResponse.json();
      if (!candidate.choices || candidate.choices.length === 0 || !candidate.choices[0].message || !candidate.choices[0].message.content) {
        throw new Error(`Invalid response format from ${provider.name}`);
      }
      // A reply that is not parseable JSON counts as this provider failing,
      // so the next provider gets a try instead of the whole roast failing
      // (pendle.finance 2026-12-01: "Expected ',' or '}'" at line 17).
      JSON.parse(extractJsonObject(candidate.choices[0].message.content.trim()));

      aiData = candidate;
      console.log(`timing ai_ms=${Date.now() - aiStartedAt} call=${label} provider=${provider.name}`);
      console.log(`Analysis completed successfully via ${provider.name}`);
      break;
    } catch (providerError) {
      const msg = providerError instanceof Error ? providerError.message : String(providerError);
      console.error(`Provider ${provider.name} failed: ${msg}`);
      providerErrors.push(`${provider.name}: ${msg.slice(0, 200)}`);
    }
  }

  if (!aiData) {
    throw new Error(`All AI providers failed. ${providerErrors.join(' | ')}`);
  }
  return JSON.parse(extractJsonObject(aiData.choices[0].message.content.trim()));
}

// Function to validate analysis data
export function validateAnalysis(analysis: any): void {
  if (!analysis) {
    throw new Error('Analysis data is missing');
  }
  
  if (typeof analysis.overallScore !== 'number') {
    throw new Error('Incomplete analysis data: missing or invalid overallScore');
  }
  
  if (!analysis.feedback || !Array.isArray(analysis.feedback)) {
    throw new Error('Incomplete analysis data: missing feedback array');
  }
  
  if (!analysis.categoryScores || typeof analysis.categoryScores !== 'object') {
    throw new Error('Incomplete analysis data: missing category scores');
  }
}
