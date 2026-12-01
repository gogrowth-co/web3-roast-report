
import { corsHeaders } from './utils.ts';

const MAX_RETRIES = 3;
const RETRY_DELAY = 2000; // 2 seconds
const SCREENSHOT_TIMEOUT_MS = 25_000;
// ScreenshotOne gets its own render budget (timeout param) plus a margin
// for the HTTP round trip.
const FALLBACK_RENDER_TIMEOUT_S = 35;
const FALLBACK_FETCH_TIMEOUT_MS = 40_000;
// When APIFlash has not answered by then, start ScreenshotOne in parallel.
const HEDGE_AFTER_MS = 8_000;

async function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// The APIFlash URL carries the access key as a query param; never log it.
const redact = (url: string) => url.replace(/access_key=[^&]+/g, 'access_key=REDACTED');

// timeoutMs bounds each attempt. Without it a hung request (APIFlash on a
// heavy page can sit ~60s) times retries, and the edge runtime kills the
// whole function at its wall-clock limit before any status is written.
async function fetchWithRetry(url: string, options: RequestInit, retries = MAX_RETRIES, timeoutMs?: number): Promise<Response> {
  try {
    const response = await fetch(url, timeoutMs ? { ...options, signal: AbortSignal.timeout(timeoutMs) } : options);
    if (!response.ok) {
      throw new Error(`HTTP error! Status: ${response.status}`);
    }
    return response;
  } catch (error) {
    if (retries <= 0) {
      throw error;
    }

    console.log(`Retrying fetch to ${redact(url)}, ${retries} attempts left`);
    await delay(RETRY_DELAY);
    return fetchWithRetry(url, options, retries - 1, timeoutMs);
  }
}

export async function captureAndStoreScreenshot(
  roastId: string,
  url: string,
  supabaseUrl: string,
  supabaseKey: string,
  screenshotApiKey: string,
  fallbackApiKey?: string | null
): Promise<string> {
  console.log("Verifying 'roast-screenshots' bucket exists");
  try {
    const bucketCheckResponse = await fetchWithRetry(`${supabaseUrl}/storage/v1/bucket/roast-screenshots`, {
      headers: {
        'Authorization': `Bearer ${supabaseKey}`,
        'apikey': supabaseKey,
      }
    });

    if (!bucketCheckResponse.ok) {
      console.error("Bucket verification failed:", await bucketCheckResponse.text());
      throw new Error('Screenshot storage bucket not found. Please create it first.');
    }

    // 1) APIFlash full page, one 25s try (the report shows the whole page).
    // 2) Hedge: if APIFlash has not answered after HEDGE_AFTER_MS, start
    //    ScreenshotOne (top of the page, 1024x768, 3s after DOMContentLoaded:
    //    animated/websocket pages never reach "load") and take whichever
    //    lands first. Heavy DeFi pages (aave, pendle) used to wait the full
    //    25s APIFlash timeout before the fallback even started: 31-37s of a
    //    ~50s roast. ScreenshotOne is also the second quota when APIFlash
    //    runs out (an APIFlash error starts it at once).
    const apiflashUrl = `https://api.apiflash.com/v1/urltoimage?access_key=${screenshotApiKey}&url=${encodeURIComponent(url)}&format=jpeg&quality=90&full_page=true&dimension=1024x768`;
    const primary = (async () => {
      console.log("Capturing full page screenshot for URL:", url);
      const res = await fetchWithRetry(apiflashUrl, {}, 0, SCREENSHOT_TIMEOUT_MS);
      const blob = await res.blob();
      if (blob.size === 0) throw new Error("APIFlash returned an empty image");
      console.log("APIFlash captured the full page");
      return blob;
    })();

    let screenshotBlob: Blob;
    if (!fallbackApiKey) {
      screenshotBlob = await primary;
    } else {
      const fallbackUrl = `https://api.screenshotone.com/take?access_key=${fallbackApiKey}&url=${encodeURIComponent(url)}&full_page=false&format=jpg&image_quality=85&viewport_width=1024&viewport_height=768&block_ads=true&block_cookie_banners=true&wait_until=domcontentloaded&delay=3&timeout=${FALLBACK_RENDER_TIMEOUT_S}`;
      // Starts after HEDGE_AFTER_MS, or at once if APIFlash fails first.
      const startFallback = new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, HEDGE_AFTER_MS);
        primary.then(() => clearTimeout(timer), () => { clearTimeout(timer); resolve(); });
      });
      const fallback = startFallback.then(async () => {
        console.warn("APIFlash slow or failed, starting ScreenshotOne (top of page)");
        const res = await fetchWithRetry(fallbackUrl, {}, 0, FALLBACK_FETCH_TIMEOUT_MS);
        const blob = await res.blob();
        if (blob.size === 0) throw new Error("ScreenshotOne returned an empty image");
        console.log("ScreenshotOne captured the top of the page");
        return blob;
      });
      // If APIFlash succeeds before the hedge fires, startFallback never
      // resolves and `fallback` simply stays pending (nothing is fetched).
      screenshotBlob = await Promise.any([primary, fallback]).catch((agg) => {
        throw agg instanceof AggregateError ? agg.errors[0] : agg;
      });
    }
    console.log("Screenshot captured, size:", screenshotBlob.size, "bytes");
    
    if (screenshotBlob.size === 0) {
      console.error("Screenshot capture returned empty image");
      throw new Error("Screenshot capture returned empty image");
    }
    
    // Store the screenshot in Supabase Storage
    const screenshotPath = `screenshots/${roastId}.jpg`;
    const storageUrl = `${supabaseUrl}/storage/v1/object/roast-screenshots/${screenshotPath}`;
    
    console.log("Storing screenshot in Supabase at path:", screenshotPath);
    const storageResponse = await fetchWithRetry(storageUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${supabaseKey}`,
        'apikey': supabaseKey,
        'Content-Type': 'image/jpeg',
        'x-upsert': 'true'
      },
      body: screenshotBlob
    });

    const finalScreenshotUrl = `${supabaseUrl}/storage/v1/object/public/roast-screenshots/${screenshotPath}`;
    console.log("Full page screenshot stored successfully at:", finalScreenshotUrl);
    
    return finalScreenshotUrl;
  } catch (error) {
    console.error("Error in screenshot capture:", error);
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    throw new Error(`Screenshot capture failed: ${errorMsg}`);
  }
}
