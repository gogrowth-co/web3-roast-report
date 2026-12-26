
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@14.21.0?target=deno";
import { currentOffer, randomHex } from "../_shared/pro.ts";
import { sourceLabel } from "../_shared/source.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-pro-secret',
};

// Account has exactly one OpenAI Ads pixel (confirmed via the live
// mangabeira.net GTM container) -- not a secret, it's already public in
// every page that loads the oaiq snippet.
const CHATGPT_ADS_PIXEL_ID = "5VyEFmoMWcYdYkCjg6DrYR";

// x-forwarded-for can be a comma-separated proxy chain ("client, proxy1,
// proxy2") -- take the client's own address (the first entry) and validate
// it's plausibly an IP before sending it, rather than risk the whole raw
// header string being rejected or silently dropped as a bad match signal.
const IP_RE = /^(?:\d{1,3}\.){3}\d{1,3}$|^[0-9a-fA-F:]+:[0-9a-fA-F:]*$/;
function firstValidIp(...candidates: (string | null)[]): string | null {
  for (const raw of candidates) {
    if (!raw) continue;
    const first = raw.split(',')[0].trim();
    if (IP_RE.test(first)) return first;
  }
  return null;
}

// Per https://developers.openai.com/ads/conversions-api: match identifiers
// must be SHA-256, lowercase 64-char hex, of the UTF-8-normalized value.
async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input.trim().toLowerCase());
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Fire-and-forget, same pattern as the fulfillment alert: a rejected or
// unreachable Conversions API call must never fail checkout creation. Capped
// with an abort timeout -- without one, an await on a stalled endpoint would
// block returning the Stripe checkout URL to the customer.
async function sendConversionEvent(params: {
  type: string;
  amount: number; // integer, currency's minor unit (cents for USD), NOT decimal dollars
  currency: string;
  sourceUrl: string;
  eventId: string;
  email?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  oppref?: string | null;
}) {
  try {
    const capiKey = Deno.env.get('CHATGPT_ADS_CONVERSION_KEY');
    if (!capiKey) {
      console.error('Conversion event skipped: CHATGPT_ADS_CONVERSION_KEY not set');
      return;
    }
    // No oppref (OpenAI's own click-attribution id) is captured on the
    // frontend yet -- these events rely on the user object below for
    // probabilistic match-rate attribution in the meantime. Follow-up:
    // capture oppref on ad landing and thread it through to checkout.
    const user: Record<string, unknown> = {};
    if (params.email) user.emails_sha256 = [await sha256Hex(params.email)];
    if (params.ipAddress) user.ip_address = params.ipAddress;
    if (params.userAgent) user.user_agent = params.userAgent;

    const res = await fetch(`https://bzr.openai.com/v1/events?pid=${CHATGPT_ADS_PIXEL_ID}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${capiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        validate_only: false,
        integration_source: 'web3-roast-server',
        events: [{
          id: params.eventId,
          type: params.type,
          timestamp_ms: Date.now(),
          action_source: 'web',
          source_url: params.sourceUrl,
          ...(params.oppref ? { oppref: params.oppref } : {}),
          ...(Object.keys(user).length > 0 ? { user } : {}),
          data: { type: 'contents', amount: params.amount, currency: params.currency.toUpperCase() },
        }],
      }),
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) {
      console.error(`Conversion event rejected (non-fatal): HTTP ${res.status}`, await res.text());
    }
  } catch (error) {
    console.error('Failed to send conversion event (non-fatal):', error);
  }
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');

    // Parse request body
    const requestData = await req.json();
    const { roastId, oppref: rawOppref, sessionId, leadToken, gaClientId: rawGaClientId } = requestData;
    // GA4 client id ("123.456") so the server-side purchase event lands in
    // the buyer's own session. Anything else is dropped.
    const gaClientId = typeof rawGaClientId === 'string' && /^\d{1,20}\.\d{1,20}$/.test(rawGaClientId)
      ? rawGaClientId
      : null;
    // Stripe metadata values are capped at 500 chars -- an oversized or
    // malformed oppref must never be able to break checkout creation itself.
    // OpenAI's own identifiers are short opaque strings; 200 chars is
    // generous headroom while staying well under Stripe's limit.
    const oppref = typeof rawOppref === 'string' && rawOppref.length > 0 && rawOppref.length <= 200
      ? rawOppref
      : null;

    if (!roastId) {
      throw new Error('Missing roast ID');
    }

    // The price is never taken from the client. It used to accept a
    // client-supplied priceId, falling back to a hardcoded price if absent --
    // that fallback (price_1RJbftD41aNWIHmddbD7SvEo) turned out to be a real,
    // active $149 price on the same product as the intended $49 one
    // (price_1RLzE6D41aNWIHmdgGD6v8J2, verified directly against Stripe
    // before this fix). A crafted request with no priceId would have charged
    // $149 instead of $49. The server now reads the one price it will ever
    // charge from its own secret, full stop.
    const priceId = Deno.env.get('STRIPE_PRICE_ID');
    if (!priceId) {
      throw new Error('STRIPE_PRICE_ID is not configured');
    }

    // Initialize Stripe with the secret key from environment variables
    const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') || '', {
      apiVersion: '2023-10-16',
    });

    // Initialize Supabase client with service role key for admin operations
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false }
    });

    // Signed-in buyer, if the bearer is a user JWT. The public anon key is a
    // JWT too but resolves to no user, which means an anonymous buyer.
    let user: { id: string; email?: string } | null = null;
    if (authHeader?.startsWith('Bearer ')) {
      const { data } = await supabase.auth.getUser(authHeader.replace('Bearer ', ''));
      user = data?.user ?? null;
    }

    // Anonymous buyer (gtm-roast-20): no account needed. They must own the
    // anonymous roast, by browser session id or by the lead token from the
    // report email. Stripe collects the email when we don't have one.
    let anonymousRoastId: string | null = null;
    let knownEmail: string | null = user?.email ?? null;
    if (!user) {
      const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (typeof roastId !== 'string' || !UUID_REGEX.test(roastId)) {
        throw new Error('Invalid roast ID');
      }
      const { data: anonRoast } = await supabase
        .from('anonymous_roasts')
        .select('id, session_id')
        .eq('id', roastId)
        .maybeSingle();
      const { data: leads } = await supabase
        .from('roast_leads')
        .select('email, token, created_at')
        .eq('anonymous_roast_id', roastId)
        .order('created_at', { ascending: false });
      const tokenLead = typeof leadToken === 'string' ? (leads ?? []).find((l) => l.token === leadToken) : undefined;
      const ownsBySession = !!anonRoast && typeof sessionId === 'string' && anonRoast.session_id === sessionId;
      if (!anonRoast || (!ownsBySession && !tokenLead)) {
        throw new Error('Roast not found');
      }
      anonymousRoastId = anonRoast.id;
      // Prefill only from the buyer's own emailed link; several people can
      // unlock one roast, so the session's latest lead may be someone else.
      knownEmail = tokenLead?.email ?? null;
    }

    const origin = req.headers.get('origin') ?? '';
    const backToResults = `${origin}/results/${roastId}${typeof leadToken === 'string' && leadToken ? `?k=${encodeURIComponent(leadToken)}` : ''}`;

    // Pro Roast v1 (Gabriel 2026-12-02): 5 orders a week, $49 for the first
    // 20 paid orders, then $99. The amount is decided here, never by the
    // client; the product stays the one STRIPE_PRICE_ID belongs to.
    const offer = await currentOffer(supabase);
    if (offer.soldOut) {
      return new Response(
        JSON.stringify({ error: 'sold_out', soldOut: true, reopensAt: offer.reopensAt }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 409 },
      );
    }
    const basePrice = await stripe.prices.retrieve(priceId);
    const productId = typeof basePrice.product === 'string' ? basePrice.product : basePrice.product.id;
    const lineItem = basePrice.unit_amount === offer.priceCents
      ? { price: priceId, quantity: 1 }
      : { price_data: { currency: basePrice.currency, product: productId, unit_amount: offer.priceCents }, quantity: 1 };

    // Look up the page this roast is about, for the order row.
    let roastUrl: string | null = null;
    // Where the buyer came from: kept on the scan, copied to the order and to Stripe.
    let source: Record<string, string> | null = null;
    let traffic = 'unknown';
    {
      const { data: a } = await supabase.from('anonymous_roasts').select('url, source, traffic').eq('id', roastId).maybeSingle();
      roastUrl = a?.url ?? null;
      source = a?.source ?? null;
      traffic = a?.traffic ?? 'unknown';
      if (!roastUrl) {
        const { data: s } = await supabase.from('roasts').select('url, source').eq('id', roastId).maybeSingle();
        roastUrl = s?.url ?? null;
        source = s?.source ?? null;
        if (source) traffic = 'outside';
      }
    }

    // Live replay of the whole Pro Roast path (done means replayed live):
    // with the internal secret, the session carries a one-time 100% coupon,
    // so a real Stripe checkout and webhook run at no cost. A no-cost order
    // never counts as a sale (offer counts, conversions, refunds skip it).
    const internalSecret = Deno.env.get('PRO_ROAST_INTERNAL_SECRET');
    let discounts: { coupon: string }[] | undefined;
    if (requestData.replay === true && internalSecret && req.headers.get('x-pro-secret') === internalSecret) {
      const coupon = await stripe.coupons.create({
        percent_off: 100, duration: 'once', max_redemptions: 1,
        redeem_by: Math.floor(Date.now() / 1000) + 3600, name: 'Pro Roast live replay',
      });
      discounts = [{ coupon: coupon.id }];
      traffic = 'test';
    }

    // Create a Stripe checkout session
    const session = await stripe.checkout.sessions.create({
      ...(knownEmail ? { customer_email: knownEmail } : {}),
      line_items: [lineItem],
      ...(discounts ? { discounts } : {}),
      // An open checkout holds one of the week's seats; 30 minutes is Stripe's minimum.
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
      mode: 'payment',
      // {CHECKOUT_SESSION_ID} is a literal Stripe template placeholder --
      // Stripe substitutes the real session id before redirecting. Lets
      // OrderComplete.tsx look up which purchase just completed and its
      // real amount, for revenue tracking (gtm-roast-04).
      success_url: `${req.headers.get('origin')}/order-complete?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: backToResults,
      // Carried through to the webhook via the Stripe event itself, so the
      // fulfillment alert can say which project needs the video without a
      // schema change or an extra purchases<->roasts join.
      // origin lets the webhook build the correct order-complete URL for the
      // conversion event's source_url -- without it, a purchase started on
      // roast.mangabeira.net would get misreported as the old domain.
      // oppref is OpenAI's ad-click attribution id (captured client-side on
      // landing, see analytics.ts) -- stored here so stripe-webhook can
      // forward it with the order_created event too, once the sale is real.
      // ga_cid lets stripe-webhook send the GA4 purchase server-side, into the
      // buyer's own session, whether or not they ever reach /order-complete.
      metadata: { roastId, origin, oppref: oppref ?? '', ga_cid: gaClientId ?? '', product: 'pro_roast_v1', traffic_source: sourceLabel(source), traffic, founding: offer.founding ? '1' : '0' },
    });

    // Save the checkout session to the purchases table
    const { error: insertError } = await supabase
      .from('purchases')
      .insert({
        user_id: user?.id ?? null,
        anonymous_roast_id: anonymousRoastId,
        email: knownEmail,
        session_id: session.id,
        price_id: priceId,
        status: 'pending',
        amount: session.amount_total ? session.amount_total / 100 : 0,
      });

    if (insertError) {
      console.error('Error inserting purchase record:', insertError);
    }

    // The Pro Roast order itself, so the thank-you page can take the intake
    // before or after Stripe's webhook lands.
    const { error: proError } = await supabase.from('pro_roasts').insert({
      key: randomHex(12),
      admin_token: randomHex(24),
      session_id: session.id,
      roast_id: roastId,
      url: roastUrl,
      email: knownEmail,
      amount_cents: session.amount_total ?? offer.priceCents,
      founding: offer.founding,
      source,
      traffic,
    });
    if (proError) console.error('Error inserting pro_roasts row:', proError);

    // Real checkout-intent signal for the ChatGPT Ads campaigns pointing at
    // roast.mangabeira.net -- until this existed, those campaigns had zero
    // conversion data from Roast traffic (no OpenAI pixel was ever installed
    // here). Matches the account's existing checkout_started event type, so
    // it feeds straight into the conversion_event_setting_ids campaigns
    // already reference -- no new event or campaign change needed.
    if (!discounts) await sendConversionEvent({
      type: 'checkout_started',
      amount: session.amount_total ?? 0, // Stripe's amount_total is already in cents
      currency: session.currency ?? 'usd',
      sourceUrl: `${req.headers.get('origin')}/results/${roastId}`,
      eventId: `${session.id}:checkout_started`,
      email: knownEmail,
      ipAddress: firstValidIp(req.headers.get('cf-connecting-ip'), req.headers.get('x-forwarded-for')),
      userAgent: req.headers.get('user-agent'),
      oppref,
    });

    // Return the checkout session URL
    return new Response(
      JSON.stringify({ url: session.url }),
      { 
        headers: { 
          ...corsHeaders,
          'Content-Type': 'application/json' 
        },
        status: 200 
      }
    );
  } catch (error) {
    console.error('Error creating checkout session:', error);
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMsg }),
      { 
        headers: { 
          ...corsHeaders,
          'Content-Type': 'application/json' 
        },
        status: 500 
      }
    );
  }
});
