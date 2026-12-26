
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import "https://deno.land/x/xhr@0.1.0/mod.ts"

import { clientIp, isPublicWebUrl } from "../_shared/url.ts";
import { cleanSource, trafficOf } from "../_shared/source.ts";
import { corsHeaders, handleErrorResponse, validateEnvironmentVars, updateRoastStatus, validateRequest } from "./utils.ts";
import { captureAndStoreScreenshot } from "./screenshot.ts";
import { buildPageContext, validateAnalysis } from "./openai.ts";
import { generateFreeReport, generateFullReport, mergeFull } from "./report.ts";
import { scrapeWebsiteContent } from "./scraper.ts";
import { interstitialTarget } from "./interstitial.ts";
import { fetchEnrichment } from "./enrichment.ts";

// The one failure the founder can act on; Results.tsx shows it as written.
const BOT_CHECK = "Our scanner could not see your page: a bot check (CAPTCHA) or an error page blocked it. Try again in a few minutes.";

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    // Extract request data
    const requestData = await req.json();
    let roastId = requestData.roastId;
    const { sessionId, url: requestedUrl } = requestData;

    // Validate environment variables (needed either way)
    const { supabaseUrl, supabaseKey, screenshotApiKey, geminiApiKey, geminiApiKey2, openRouterApiKey, firecrawlApiKey, elfaApiKey } = validateEnvironmentVars();

    // No roastId means the caller is a logged-out visitor asking for a fresh
    // free roast. anonymous_roasts INSERT is locked to service_role only
    // (see migration 20260421213859) -- the browser can't create this row
    // itself, so this function does it, using the same elevated key it
    // already holds to read/update roasts below. This is the whole fix for
    // "free tier isn't actually free": before this, the client had no way
    // to create an anonymous roast at all and UrlForm.tsx fell back to
    // forcing a login first.
    if (!roastId) {
      if (!requestedUrl || !sessionId) {
        throw new Error('Missing url or sessionId for a new anonymous roast');
      }
      // Before the daily cap and any paid work: a local file path or
      // localhost can never be screenshotted and only burns a quota slot.
      if (!isPublicWebUrl(requestedUrl)) {
        throw new Error('Please enter a public website address, like https://yourproject.xyz');
      }

      // Same-session, same-URL resubmission hits the table's own
      // unique_session_url constraint -- look this up FIRST, before charging
      // the daily cap below. A cache hit (pending/processing/completed) is
      // free to return: no new analysis, no new cost, so it must not consume
      // a quota slot -- otherwise three refreshes of an already-completed
      // result would lock a visitor out of ever seeing it again. Only a
      // brand-new row or a 'failed' row being retried triggers real paid
      // work and needs to go through the cap.
      const existingResponse = await fetch(
        `${supabaseUrl}/rest/v1/anonymous_roasts?session_id=eq.${encodeURIComponent(sessionId)}&url=eq.${encodeURIComponent(requestedUrl)}&select=id,status`,
        {
          headers: {
            'Authorization': `Bearer ${supabaseKey}`,
            'apikey': supabaseKey,
          },
        }
      );
      const existingRows = existingResponse.ok ? await existingResponse.json() : [];
      const existingRow = existingRows[0];
      const needsNewPaidWork = !existingRow || existingRow.status === 'failed';

      if (needsNewPaidWork) {
        // Daily cap per IP (not just sessionId -- that's a client-controlled
        // localStorage value, trivially reset). Each anonymous roast is a
        // real scrape + screenshot + AI call, so this is a cost guard, not a
        // UX nicety. Separate rate_limits key from the per-roastId
        // retry-throttle used further down, same check_rate_limit RPC, same
        // rate_limits table.
        // One counter per visitor: x-forwarded-for also lists our provider's own proxies, which change between requests, so the
        // whole header gave the same visitor a new allowance almost every time (37 counters for 13 visitors, 2026-12-26).
        const clientIP = clientIp(req.headers);
        const dailyCapKey = `daily-free-roast:${clientIP}`;
        console.log("Checking daily free-roast cap for key:", dailyCapKey);
        const dailyCapResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/check_rate_limit`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${supabaseKey}`,
            'apikey': supabaseKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            limit_key: dailyCapKey,
            max_requests: 3,
            window_minutes: 1440,
          }),
        });

        if (dailyCapResponse.ok) {
          const isAllowed = await dailyCapResponse.json();
          if (!isAllowed) {
            console.error("Daily free-roast cap exceeded for key:", dailyCapKey);
            throw new Error('Free roast limit reached for today. Please try again tomorrow, or sign up to continue.');
          }
        } else {
          // Fail CLOSED, not open. This is the only thing standing between
          // an anonymous visitor and unlimited NEW paid AI+screenshot calls
          // (the per-roastId throttle further down only limits repeats on a
          // roast that already exists). An RPC outage must not silently
          // remove that limit.
          console.error("Daily cap check failed, refusing to proceed:", await dailyCapResponse.text());
          throw new Error('Unable to verify roast limit right now. Please try again in a moment.');
        }
      }

      if (existingRow) {
        roastId = existingRow.id;
        if (existingRow.status === 'failed') {
          console.log("Resetting failed anonymous roast for retry:", roastId);
          await updateRoastStatus(supabaseUrl, supabaseKey, roastId, 'pending', { error_message: null }, true);
        } else {
          console.log("Reusing existing anonymous roast for this session+url:", roastId);
        }
      } else {
        const source = cleanSource(requestData.source);
        const createResponse = await fetch(`${supabaseUrl}/rest/v1/anonymous_roasts`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${supabaseKey}`,
            'apikey': supabaseKey,
            'Content-Type': 'application/json',
            'Prefer': 'return=representation',
          },
          body: JSON.stringify({
            session_id: sessionId,
            url: requestedUrl,
            status: 'pending',
            source,
            traffic: trafficOf({ source, own: requestData.own, userAgent: req.headers.get('user-agent') }),
          }),
        });

        if (!createResponse.ok) {
          const errorText = await createResponse.text();
          console.error("Failed to create anonymous roast:", errorText);
          throw new Error('Failed to start your free roast. Please try again.');
        }

        const [createdRow] = await createResponse.json();
        roastId = createdRow.id;
        console.log("Created new anonymous roast:", roastId);
      }

      // Return here, fast, without running the pipeline below. The client
      // (UrlForm.tsx) is waiting on this call synchronously to get a
      // roastId and navigate to /results/:id -- it must not block on the
      // 30-60s scrape+screenshot+AI pipeline. Results.tsx's useRoastStatus
      // hook independently calls this same function again, WITH the
      // roastId this time, to actually kick off analysis, and polls the
      // row for status the same way the existing logged-in flow already
      // does. Mirrors UrlForm's existing logged-in path exactly: create
      // the row fast, navigate, let the results page trigger the real work.
      return new Response(JSON.stringify({ success: true, roastId }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log("Starting analysis for roastId:", roastId);

    // Validate request parameters
    validateRequest(roastId);

    // Fetch the roast record from both tables
    console.log("Fetching roast details");
    let roastData;
    let isAnonymous = false;
    
    // Try roasts table first
    const roastResponse = await fetch(`${supabaseUrl}/rest/v1/roasts?id=eq.${roastId}&select=url,status,created_at,processing_started_at`, {
      headers: {
        'Authorization': `Bearer ${supabaseKey}`,
        'apikey': supabaseKey,
      }
    });
    
    if (roastResponse.ok) {
      const data = await roastResponse.json();
      if (data && data.length > 0) {
        roastData = data[0];
        console.log("Found roast in roasts table");
      }
    }
    
    // If not found, try anonymous_roasts table
    if (!roastData) {
      console.log("Roast not found in roasts table, checking anonymous_roasts");
      const anonymousResponse = await fetch(`${supabaseUrl}/rest/v1/anonymous_roasts?id=eq.${roastId}&select=url,status,session_id,created_at,processing_started_at`, {
        headers: {
          'Authorization': `Bearer ${supabaseKey}`,
          'apikey': supabaseKey,
        }
      });
      
      if (anonymousResponse.ok) {
        const data = await anonymousResponse.json();
        if (data && data.length > 0) {
          roastData = data[0];
          isAnonymous = true;
          console.log("Found roast in anonymous_roasts table");
        }
      }
    }
    
    if (!roastData) {
      console.error("Roast not found in either table");
      throw new Error('Roast not found');
    }
    
    const roast = roastData;
    if (!roast.url) {
      console.error("Roast URL is missing");
      throw new Error('Roast URL is missing');
    }
    
    // Early exit if already processing or completed (idempotent) -- unless
    // the 'processing' run is stale. The edge runtime kills a function at
    // its wall-clock limit (~150s) without running any catch, which used to
    // leave rows on 'processing' forever (gtm-roast-21). Past STALE_MS the
    // run is dead, so start it again.
    const STALE_MS = 4 * 60 * 1000;
    const startedAt = Date.parse(roast.processing_started_at ?? roast.created_at ?? '');
    const isStale = roast.status === 'processing' && Number.isFinite(startedAt) && Date.now() - startedAt > STALE_MS;
    if (isStale) {
      console.warn(`Roast ${roastId} stuck on 'processing' since ${new Date(startedAt).toISOString()}; restarting`);
    } else if (roast.status === 'processing' || roast.status === 'completed') {
      console.log("Roast already started, status:", roast.status);
      return new Response(JSON.stringify({ success: true, alreadyStarted: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Pending, a failed run the visitor retries by hand (retry: true, from
    // the Retry button, which used to hit this guard and could never recover
    // a failed roast), or stale. Automatic client retries don't send
    // retry: true, so a failing site can't burn screenshot credits in a loop;
    // the per-roast rate limit below caps manual retries too.
    const isManualRetryOfFailed = roast.status === 'failed' && requestData?.retry === true;
    if (roast.status !== 'pending' && !isManualRetryOfFailed && !isStale) {
      console.error("Roast is not in pending status:", roast.status);
      throw new Error('Roast has already been processed');
    }
    
    // For anonymous roasts, validate session ID
    // A missing sessionId used to skip this check, so anyone holding a roast
    // id could trigger (paid) analysis runs on it.
    if (isAnonymous && roast.session_id !== sessionId) {
      console.error("Session ID mismatch");
      throw new Error('Invalid session');
    }
    
    // Rate limiting: Check if this session/IP has exceeded limits (only for pending roasts)
    const clientIP = clientIp(req.headers);
    const rateLimitKey = `${sessionId || clientIP}:${roastId}`;
    
    console.log("Checking rate limit for key:", rateLimitKey);
    const rateLimitResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/check_rate_limit`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${supabaseKey}`,
        'apikey': supabaseKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        limit_key: rateLimitKey,
        max_requests: 5,
        window_minutes: 60
      })
    });
    
    if (rateLimitResponse.ok) {
      const isAllowed = await rateLimitResponse.json();
      if (!isAllowed) {
        console.error("Rate limit exceeded for key:", rateLimitKey);
        throw new Error('Rate limit exceeded. Please try again later.');
      }
    } else {
      console.warn("Rate limit check failed, proceeding anyway");
    }
    
    console.log("Found roast with URL:", roast.url);
    
    // Update status to processing
    await updateRoastStatus(supabaseUrl, supabaseKey, roastId, 'processing', { processing_started_at: new Date().toISOString() }, isAnonymous);

    try {
      // Scrape and screenshot don't depend on each other -- run them
      // concurrently instead of back-to-back to cut wall time off the
      // 30-60s pipeline by min(scrape, screenshot).
      console.log("Scraping website content and capturing screenshot concurrently");
      // Enrichment only needs the scraped links, so it starts as soon as the
      // scrape lands instead of waiting for the (usually slower) screenshot.
      const t0 = Date.now();
      const scan: Record<string, string> = {};
      // The page we judge: the visitor's URL, or where a "we moved" notice points.
      let pageUrl: string = roast.url;
      const kick = (u: string) => {
      const scrapeP = scrapeWebsiteContent(u, firecrawlApiKey)
        .then((c) => { console.log(`timing scrape_ms=${Date.now() - t0}`); return c; });
      const enrichP = scrapeP.then((c) => fetchEnrichment(c.links, elfaApiKey))
        .then((e) => { console.log(`timing scrape_plus_enrich_ms=${Date.now() - t0}`); return e; });
      const shotP = captureAndStoreScreenshot(
          roastId,
          u,
          supabaseUrl,
          supabaseKey,
          screenshotApiKey,
          Deno.env.get('SCREENSHOTONE_ACCESS_KEY'),
          scrapeP.then((c) => (c.blocked ? null : c.screenshotUrl ?? null), () => null),
          scan
        )
        .then((u) => { console.log(`timing screenshot_ms=${Date.now() - t0}`); return u; })
        // A failed or slow screenshot (timeout, APIFlash quota exhausted) no
        // longer fails the whole roast: the text analysis still runs.
        .catch((screenshotError) => {
          console.error("Screenshot unavailable, continuing without it:", screenshotError instanceof Error ? screenshotError.message : screenshotError);
          return null;
        });
      return { scrapeP, enrichP, shotP };
      };
      let { scrapeP, enrichP, shotP } = kick(pageUrl);
      let [scrapedContent, enrichment] = await Promise.all([scrapeP, enrichP]);
      const moved = scrapedContent.blocked ? null : interstitialTarget(scrapedContent.visibleText, scrapedContent.links, pageUrl);
      if (moved) {
        console.warn(`"We moved" notice on ${pageUrl}, judging ${moved} instead`);
        scan.followed = moved;
        shotP.catch(() => {});
        pageUrl = moved;
        ({ scrapeP, enrichP, shotP } = kick(pageUrl));
        [scrapedContent, enrichment] = await Promise.all([scrapeP, enrichP]);
      }
      const aiKeys = { geminiApiKey, geminiApiKey2, openRouterApiKey };
      const pageContext = buildPageContext(scrapedContent, enrichment);
      // The free report needs only the top of the page, and Firecrawl's
      // picture of it arrives with the page text and is verified (same
      // render, checked for a bot wall). Start the free report on it now
      // instead of waiting for the full-page screenshot (8-21 s).
      const earlyShot = !scrapedContent.blocked && scrapedContent.screenshotUrl ? scrapedContent.screenshotUrl : null;
      const earlyFree: Promise<any> | null = earlyShot
        ? generateFreeReport(pageUrl, earlyShot, pageContext, scrapedContent, aiKeys)
        : null;
      earlyFree?.catch(() => {});
      const finalScreenshotUrl = await shotP;
      console.log("Enrichment:", JSON.stringify(enrichment));

      // Both scanners shown a bot check: there is nothing of the site to
      // judge. Fail with a clear reason instead of grading the CAPTCHA
      // (gotoworld.today scored 0/100 that way on 2026-12-01).
      // No page text we can trust (walled, or nothing came back).
      const noText = !!scrapedContent.blocked || !scrapedContent.success || scrapedContent.visibleText.length < 50;
      if (noText && !finalScreenshotUrl) {
        throw new Error(BOT_CHECK);
      }

      let screenshotUrl = finalScreenshotUrl;
      // Free and full report start together; the free one is short and lands
      // first, so the visitor sees it while the full one is still written.
      const t1 = Date.now();
      let fullP: Promise<any> = Promise.resolve(null);
      const start = (shot: string | null) => {
        fullP.catch(() => {});
        fullP = generateFullReport(pageUrl, shot, pageContext, aiKeys);
        fullP.catch(() => {});
        return generateFreeReport(pageUrl, shot, pageContext, scrapedContent, aiKeys);
      };
      let analysis: any = null;
      if (earlyFree) {
        // The full report gets the full-page screenshot.
        fullP = generateFullReport(pageUrl, screenshotUrl ?? earlyShot, pageContext, aiKeys);
        fullP.catch(() => {});
        analysis = await earlyFree.catch((e) => {
          console.error("Early free report failed, running it on the final screenshot:", e instanceof Error ? e.message : e);
          return null;
        });
        if (analysis) scan.freeShot = 'firecrawl (early)';
      }
      if (!analysis) analysis = await start(screenshotUrl);

      // Last line: the model saw a bot check in the screenshot (an
      // unverified ScreenshotOne hedge can be walled). Swap in Firecrawl's
      // verified picture and judge again, or drop the picture.
      if (analysis.screenshotBlocked) {
        console.warn("AI reports the screenshot is a bot check");
        if (noText) {
          throw new Error(BOT_CHECK);
        }
        screenshotUrl = null;
        if (scrapedContent.screenshotUrl) {
          try {
            const res = await fetch(scrapedContent.screenshotUrl, { signal: AbortSignal.timeout(15_000) });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const blob = await res.blob();
            const path = `screenshots/${roastId}.jpg`;
            const up = await fetch(`${supabaseUrl}/storage/v1/object/roast-screenshots/${path}`, {
              method: 'POST',
              headers: { 'Authorization': `Bearer ${supabaseKey}`, 'apikey': supabaseKey, 'Content-Type': blob.type || 'image/png', 'x-upsert': 'true' },
              body: blob,
            });
            if (!up.ok) throw new Error(`storage HTTP ${up.status}`);
            screenshotUrl = `${supabaseUrl}/storage/v1/object/public/roast-screenshots/${path}?v=${Date.now()}`;
          } catch (e) {
            console.error("Verified screenshot swap failed, judging text only:", e instanceof Error ? e.message : e);
          }
        }
        analysis = await start(screenshotUrl);
        if (analysis.screenshotBlocked && screenshotUrl) {
          if (noText) throw new Error(BOT_CHECK);
          screenshotUrl = null;
          analysis = await start(null);
        }
      }

      validateAnalysis(analysis);
      scan.scrapeBlocked = String(!!scrapedContent.blocked);
      scan.screenshotBlockedByAi = String(!!analysis.screenshotBlocked);
      scan.finalScreenshot = screenshotUrl ? (screenshotUrl === finalScreenshotUrl ? (scan.source ?? 'unknown') : 'firecrawl (after AI check)') : 'none';
      scan.freeMs = String(Date.now() - t0);
      analysis.scan = scan;

      // Stage 1: the free report goes live now.
      await updateRoastStatus(supabaseUrl, supabaseKey, roastId, 'completed', {
        screenshot_url: screenshotUrl,
        ai_analysis: analysis,
        status: 'completed',
        score: analysis.overallScore,
        completed_at: new Date().toISOString()
      }, isAnonymous);
      console.log(`timing free_report_ms=${Date.now() - t1} total_ms=${Date.now() - t0}`);

      // Stage 2: the full report, folded in when it lands. A failure keeps
      // the free report and clears the pending flag so the page stops waiting.
      let final;
      try {
        final = mergeFull(analysis, await fullP);
      } catch (e) {
        console.error("Full report failed, keeping the free report:", e instanceof Error ? e.message : e);
        final = { ...analysis, fullPending: false, fullError: String(e instanceof Error ? e.message : e).slice(0, 300) };
      }
      final.scan = { ...scan, fullMs: String(Date.now() - t0) };
      await updateRoastStatus(supabaseUrl, supabaseKey, roastId, 'completed', { ai_analysis: final }, isAnonymous);
      console.log("Analysis completed and stored successfully for roastId:", roastId);
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    } catch (processingError) {
      // If there's an error during processing, update the status to failed.
      // Never leave the row on 'processing': if writing error_message fails,
      // fall back to a status-only update so the UI can show an error state.
      console.error("Error during analysis processing:", processingError);
      const errorMessage = processingError instanceof Error ? processingError.message : 'Unknown error';
      try {
        await updateRoastStatus(supabaseUrl, supabaseKey, roastId, 'failed', {
          error_message: errorMessage.slice(0, 1000)
        }, isAnonymous);
      } catch (statusError) {
        console.error("Failed to record error_message, falling back to status-only update:", statusError);
        try {
          await updateRoastStatus(supabaseUrl, supabaseKey, roastId, 'failed', {}, isAnonymous);
        } catch (fallbackError) {
          console.error("Fallback status update also failed:", fallbackError);
        }
      }
      throw processingError;
    }

  } catch (error) {
    return handleErrorResponse(error as Error, req);
  }
});
