import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { ConsentLink } from "@/components/ConsentBar";

// Every tool the browser loads (manga-os-v4 docs/standards/third-party-scripts.md rule 3). Keep in step with
// index.html, src/lib/consent.ts and GTM-59L6ZZKM.
const TOOLS = [
  {
    name: "Google Analytics 4",
    records: "Pages viewed, free reviews started (the reviewed site's domain only), report unlocks, sign-ups, checkouts and purchases, device and browser type, approximate location. IP addresses are not stored. With cookies allowed, Google signals may link visits to signed-in Google accounts for aggregated reports.",
    cookies: "_ga, _ga_DDHR0VPSE4 and _ga_77SVSK807V, 13 months. None after Decline, or before Accept inside the EU, EEA, UK and Switzerland.",
    processor: "Google LLC, USA (Google Ireland Ltd. for the EU, EEA and UK). Data Privacy Framework.",
    runs: "Every visit. Without cookies after Decline (anonymous pings, no visitor identifier).",
    basis: "Legitimate interest without cookies; consent for cookies inside the EU, EEA, UK and Switzerland; legitimate interest with the right to object elsewhere.",
  },
  {
    name: "Microsoft Clarity",
    records: "Clicks, scrolls, page layout and session replays with typed text masked, device and browser type.",
    cookies: "_clck, 1 year; _clsk, 1 day; on clarity.ms and bing.com, CLID (1 year), MUID (13 months), MR (7 days) and SM, ANONCHK (the visit). None after Decline, or before Accept inside the EU, EEA, UK and Switzerland.",
    processor: "Microsoft Corporation, USA (Microsoft Ireland Operations Ltd. for the EU, EEA and UK). Data Privacy Framework.",
    runs: "Every visit. Without cookies after Decline, so it cannot recognise you on a later visit.",
    basis: "Legitimate interest without cookies; consent for cookies inside the EU, EEA, UK and Switzerland; legitimate interest with the right to object elsewhere.",
  },
  {
    name: "TikTok pixel",
    records: "Page visits and site events, to measure and target our TikTok ads.",
    cookies: "_ttp, _tt_enable_cookie, ttcsid and ttcsid_D0IEQ6RC77U6ANESEF5G on this site, and _ttp on tiktok.com, 13 months.",
    processor: "TikTok Pte. Ltd., Singapore (TikTok Technology Ltd., Ireland, for the EU, EEA and UK). Transfers to Singapore, Malaysia and the USA under Standard Contractual Clauses.",
    runs: "Only with cookies allowed: never after Decline, never before Accept inside the EU, EEA, UK and Switzerland.",
    basis: "Consent inside the EU, EEA, UK and Switzerland; legitimate interest with the right to object elsewhere.",
  },
  {
    name: "Google Ads",
    records: "Visits that arrive from our Google ads and purchases, to measure those ads. Follows Google Consent Mode.",
    cookies: "_gcl_au and _gcl_aw on this site, 90 days. None after Decline, or before Accept inside the EU, EEA, UK and Switzerland.",
    processor: "Google LLC, USA (Google Ireland Ltd. for the EU, EEA and UK). Data Privacy Framework.",
    runs: "Only with cookies allowed for ad measurement; after Decline Google receives cookieless signals only.",
    basis: "Consent inside the EU, EEA, UK and Switzerland; legitimate interest with the right to object elsewhere.",
  },
  {
    name: "ChatGPT ads pixel (OpenAI)",
    records: "Page visits, free reviews started and report unlocks, to measure our ads in ChatGPT. Email-like details on the page are hashed in your browser before sending. When you buy, our server tells OpenAI about the purchase with the ad-click id from your visit.",
    cookies: "__oppref on this site (the ChatGPT ad-click id), 30 days; the same id kept in this site's local storage, 30 days.",
    processor: "OpenAI, L.L.C., USA (OpenAI Ireland Ltd. for the EU, EEA and UK).",
    runs: "Only with cookies allowed: never after Decline, never before Accept inside the EU, EEA, UK and Switzerland.",
    basis: "Consent inside the EU, EEA, UK and Switzerland; legitimate interest with the right to object elsewhere.",
  },
  {
    name: "X (Twitter) pixel",
    records: "Page visits, to measure and target our X ads.",
    cookies: "_twclid on this site when you arrive from an X ad; on x.com and twitter.com, muc_ads, personalization_id and guest_id; up to 13 months.",
    processor: "X Corp., USA (Twitter International Unlimited Company, Ireland, for the EU, EEA and UK). Standard Contractual Clauses.",
    runs: "Only with cookies allowed: never after Decline, never before Accept inside the EU, EEA, UK and Switzerland.",
    basis: "Consent inside the EU, EEA, UK and Switzerland; legitimate interest with the right to object elsewhere.",
  },
  {
    name: "Cloudflare Web Analytics",
    records: "Page views, load times and referring site, counted without identifying the visitor.",
    cookies: "None.",
    processor: "Cloudflare, Inc., USA. Data Privacy Framework.",
    runs: "Every visit, whatever you choose.",
    basis: "Legitimate interest in running and improving the service.",
  },
  {
    name: "What the site needs to work",
    records: "Your cookie choice, your sign-in session, protection against bots, and which version of the site you are served.",
    cookies: "roast_consent, 6 months; __cf_bm (Cloudflare bot protection), 30 minutes; __dpl (hosting, the site version), 7 days; the Supabase sign-in session in local storage, until you sign out.",
    processor: "Cloudflare, Inc., USA; Lovable (hosting); Supabase, Inc., USA. Data Privacy Framework or Standard Contractual Clauses.",
    runs: "Always: the site cannot work without them, and Decline does not remove them.",
    basis: "Contract and legitimate interest in a secure service; strictly necessary, so no consent is needed.",
  },
];

const Privacy = () => (
  <div className="min-h-screen flex flex-col">
    <SEO title="Privacy Policy - Web3 ROAST" description="How Web3 ROAST handles your data, cookies and the measurement tools on this site." canonicalUrl="https://roast.mangabeira.net/privacy" />
    <Header />
    <main className="flex-1 pt-28 pb-16 px-5">
      <div className="max-w-3xl mx-auto text-gray-200 text-sm sm:text-base leading-relaxed space-y-4">
        <h1 className="text-3xl sm:text-4xl font-bold text-white">Privacy Policy</h1>
        <p className="text-gray-400">Last updated: November 30th, 2026</p>
        <p>
          This policy explains how Web3 ROAST (roast.mangabeira.net, run by Gabriel Mangabeira) handles your data when you use the free
          AI landing page review, the full report and the Expert Video Roast.
        </p>

        <h2 className="text-2xl font-semibold text-white pt-4">1. What I collect</h2>
        <ul className="list-disc pl-6 space-y-1">
          <li>The address of the page you ask me to review, its screenshot and the AI report.</li>
          <li>Your email, if you ask for the full report or create an account.</li>
          <li>Payment details are handled by Stripe; I never see or store your card.</li>
          <li>How the site is used, through the tools listed below.</li>
        </ul>

        <h2 className="text-2xl font-semibold text-white pt-4">2. How I use it</h2>
        <ul className="list-disc pl-6 space-y-1">
          <li>To run the review, deliver the report and the Expert Video Roast, and email you about them.</li>
          <li>To keep the free review from being abused (daily limits per visitor).</li>
          <li>To measure and improve the site and my ads.</li>
        </ul>
        <p>Reviews you request are not published without your permission. The sample reports on the home page are of public protocol sites.</p>

        <h2 className="text-2xl font-semibold text-white pt-4">3. Where it is stored</h2>
        <p>
          Reports, emails and accounts are stored with Supabase (database, sign-in, files); screenshots are taken by APIFlash or
          ScreenshotOne; the AI review runs on Google Gemini; payments run on Stripe; the site is hosted on Lovable and served through
          Cloudflare.
        </p>

        <h2 id="cookies" className="text-2xl font-semibold text-white pt-4">4. Cookies and tracking</h2>
        <p>
          I measure how the site is used so I can improve it, and I use advertising pixels to measure my campaigns. These tools load for
          every visitor once the page has finished loading (or at your first tap, scroll or key press, if that comes sooner).
        </p>
        <ul className="list-disc pl-6 space-y-2">
          <li><strong>Outside the EU, the EEA, the UK and Switzerland</strong>, they set cookies from your first visit. You can say no at any time with "Decline" in the notice or the "Decline cookies" link at the bottom of every page.</li>
          <li><strong>Inside the EU, the EEA, the UK and Switzerland</strong>, they set no cookies and the advertising pixels stay off until you choose "Accept" in the cookie bar.</li>
          <li><strong>After "Decline"</strong>, every cookie I control is refused at once and on every later page, and the choice is remembered for 6 months (cookie <code>roast_consent</code>). Google Analytics and Microsoft Clarity keep measuring without cookies, and the Google Ads, X, TikTok and ChatGPT pixels stop. The same link lets you change your mind later.</li>
        </ul>
        <p><ConsentLink className="rounded-md border border-web3-light-gray px-3 py-1.5 text-sm font-medium hover:bg-web3-gray" /></p>

        <h3 className="text-xl font-semibold text-white pt-2">The tools, one by one</h3>
        <div className="space-y-4">
          {TOOLS.map((t) => (
            <div key={t.name} className="rounded-lg border border-web3-light-gray p-4 text-sm">
              <p className="font-semibold text-white mb-2">{t.name}</p>
              <dl className="grid gap-1 sm:grid-cols-[10rem_1fr]">
                <dt className="text-gray-400">What it records</dt><dd>{t.records}</dd>
                <dt className="text-gray-400">Cookies and lifetime</dt><dd>{t.cookies}</dd>
                <dt className="text-gray-400">Processor and transfer</dt><dd>{t.processor}</dd>
                <dt className="text-gray-400">When it runs</dt><dd>{t.runs}</dd>
                <dt className="text-gray-400">Legal basis</dt><dd>{t.basis}</dd>
              </dl>
            </div>
          ))}
        </div>

        <h3 className="text-xl font-semibold text-white pt-2">Legal bases</h3>
        <ul className="list-disc pl-6 space-y-2">
          <li><strong>What the site needs to work</strong> (security, sign-in, remembering your cookie choice): performance of the service you asked for and a legitimate interest in a secure service (GDPR art. 6(1)(b) and (f); LGPD art. 7, V and IX). Strictly necessary, so no consent is needed.</li>
          <li><strong>Measurement without cookies</strong>: a legitimate interest in running and improving the service (GDPR art. 6(1)(f); LGPD art. 7, IX, and art. 10). You can object by writing to the address below.</li>
          <li><strong>Analytics cookies and advertising pixels inside the EU, EEA, UK and Switzerland</strong>: your consent (GDPR art. 6(1)(a); ePrivacy Directive art. 5(3); UK PECR reg. 6), which you can withdraw at any time with "Decline cookies".</li>
          <li><strong>Analytics cookies and advertising pixels elsewhere</strong>: a legitimate interest in measuring the site and my campaigns (LGPD art. 7, IX, and art. 10), with your right to object at any time through "Decline" (LGPD art. 18, § 2).</li>
          <li><strong>International transfers</strong>: these providers process data outside your country, mainly in the United States (and Singapore for TikTok), under the EU-US Data Privacy Framework where certified, or Standard Contractual Clauses (GDPR art. 46; LGPD art. 33).</li>
        </ul>

        <h2 className="text-2xl font-semibold text-white pt-4">5. Your rights and contact</h2>
        <p>
          You can ask for a copy or the deletion of your data, or stop my emails at any time. Write to{" "}
          <a href="mailto:hello@mangabeira.net" className="text-web3-purple underline">hello@mangabeira.net</a>.
        </p>
        <p>Reports and account data are kept while your account or report link is in use, unless you ask me to delete them.</p>
      </div>
    </main>
    <Footer />
  </div>
);

export default Privacy;
