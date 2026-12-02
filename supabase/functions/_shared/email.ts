// Single place for sender identity and the brand email shell, so moving the
// sending domain is one secret (EMAIL_FROM), not a code change per function.
// The default stays the already-verified legacy sender until the new domain
// is verified in Resend; sending from an unverified domain would be rejected.
export const FROM = Deno.env.get("EMAIL_FROM") ?? "Web3ROAST <contact@email.web3roast.com>";
export const REPLY_TO = "gmangabeira@gmail.com";
export const SITE = "https://roast.mangabeira.net";

export const escapeHtml = (s: string): string =>
  s.replace(/[&<>"']/g, (c) =>
    c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : c === '"' ? "&quot;" : "&#39;");

// Raw fetch, not the SDK: v2 of the resend package can't set Idempotency-Key,
// which makes retried calls (claim, Stripe webhook) safe against duplicates.
export async function sendEmail(opts: {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey: string;
  /** Template and copy version, sent as Resend tags so versions can be compared (A/B). */
  tags?: { name: string; value: string }[];
}): Promise<{ ok: boolean; error?: string }> {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) {
    console.error("Email skipped: RESEND_API_KEY not set");
    return { ok: false, error: "RESEND_API_KEY not set" };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "Idempotency-Key": opts.idempotencyKey,
      },
      body: JSON.stringify({
        from: FROM,
        to: [opts.to],
        reply_to: REPLY_TO,
        subject: opts.subject,
        html: opts.html,
        ...(opts.tags?.length ? { tags: opts.tags } : {}),
        text: opts.text,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      const detail = `${res.status} ${(await res.text()).slice(0, 240)}`;
      console.error("Resend rejected email (non-fatal):", detail);
      return { ok: false, error: detail };
    }
    return { ok: true };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error("Email send failed (non-fatal):", detail);
    return { ok: false, error: detail };
  }
}

// Copy v2 (2026-12-02, Gabriel: "i'm the person, so say it... want me to go through?").
// The reviewed copy lives in the Google Doc "Web3 ROAST emails" (Drive); every
// send carries its template and version as Resend tags, so a later B version
// can be compared against this one. Change the copy there first, then here,
// and bump the version.
export const EMAIL_VERSIONS = { lead: "lead-v2", result: "result-v2", welcome: "welcome-v2", proConfirmed: "proconfirmed-v2" } as const;
export const tagsFor = (template: keyof typeof EMAIL_VERSIONS) => [
  { name: "template", value: template },
  { name: "version", value: EMAIL_VERSIONS[template] },
];

const SIGNUP_FOOTER = "You are getting this because you signed up at roast.mangabeira.net.";
const REPORT_FOOTER = "You are getting this because you asked for this report at roast.mangabeira.net.";
const BUYER_FOOTER = "You are getting this because you ordered a Pro Roast at roast.mangabeira.net.";

// The preheader is the grey line inboxes show after the subject.
function shell(inner: string, footer: string, preheader: string): string {
  return `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
<div style="background:#F5F7FA;padding:24px 12px;">
<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;background:#FFFFFF;border-radius:8px;padding:32px;color:#0A2540;font-size:16px;line-height:1.6;">
${inner}
<p style="margin:28px 0 0;font-size:13px;line-height:1.5;color:#8B9BAD;">Gabriel Mangabeira, Web3 ROAST. ${escapeHtml(footer)}</p>
</div></div>`;
}

const P = (html: string) => `<p style="margin:0 0 16px;">${html}</p>`;
const button = (label: string, href: string) =>
  `<p style="margin:24px 0;"><a href="${href}" style="background:#FFB800;color:#0A2540;font-weight:bold;text-decoration:none;padding:12px 24px;border-radius:8px;display:inline-block;">${escapeHtml(label)}</a></p>`;

// AI text sometimes carries markdown emphasis; plain email shouldn't show it.
const clip = (raw: string, n: number) => {
  const s = raw.replace(/[*_`]+/g, "").trim();
  return s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, "") + "...";
};

type Fix =
  | { kind: "paste"; title: string; onPage: string | null; replaceWith: string; where: string }
  | { kind: "plain"; issue: string; fix: string };

// deno-lint-ignore no-explicit-any
function pickFix(a: any): Fix | null {
  const rank = (sev: unknown) => {
    const s = String(sev ?? "").toLowerCase();
    return s.includes("high") || s.includes("crit") ? 0 : s.includes("med") || s.includes("imp") ? 1 : s.includes("low") || s.includes("min") ? 2 : 3;
  };
  // Report v2: the first ship-today fix, quoting the page, with the text to paste.
  // deno-lint-ignore no-explicit-any
  const top = Array.isArray(a?.topFixes) ? a.topFixes.find((f: any) => f?.title && f?.replaceWith) : undefined;
  if (top) {
    const missing = top.onPageType === "missing" || /^nothing\b/i.test(String(top.onPage ?? ""));
    return { kind: "paste", title: String(top.title), onPage: missing || !top.onPage ? null : String(top.onPage), replaceWith: String(top.replaceWith), where: String(top.where ?? "") };
  }
  // Older reports have no paste text: show the finding as it is.
  const fixMap = Array.isArray(a?.rawAnalysis?.fixMap) ? a.rawAnalysis.fixMap : [];
  const fromMap = [...fixMap].filter((f) => f?.issue && f?.suggestedFix).sort((x, y) => rank(x.severity) - rank(y.severity))[0];
  if (fromMap) return { kind: "plain", issue: String(fromMap.issue), fix: String(fromMap.suggestedFix) };
  const fb = Array.isArray(a?.feedback) ? a.feedback : [];
  const f = [...fb].filter((x) => x?.category && x?.feedback).sort((x, y) => rank(x.severity) - rank(y.severity))[0];
  return f ? { kind: "plain", issue: String(f.category), fix: String(f.feedback) } : null;
}

const BOX = "margin:0 0 16px;padding:14px 16px;background:#F5F7FA;border-radius:8px;";
const LABEL = "display:block;font-size:12px;letter-spacing:0.06em;text-transform:uppercase;color:#8B9BAD;";

function fixBlock(fix: Fix): { html: string; text: string[] } {
  if (fix.kind === "plain") {
    return {
      html: `<p style="${BOX}"><strong>${escapeHtml(clip(fix.issue, 160))}</strong><br>${escapeHtml(clip(fix.fix, 420))}</p>`,
      text: [clip(fix.issue, 160), clip(fix.fix, 420)],
    };
  }
  const where = fix.where ? ` (${clip(fix.where, 80)})` : "";
  const now = fix.onPage
    ? `<span style="${LABEL}">On your page${escapeHtml(where)}</span><span style="text-decoration:line-through;color:#8B9BAD;">${escapeHtml(clip(fix.onPage, 220))}</span><br><br>`
    : `<span style="${LABEL}">Missing from your page${escapeHtml(where)}</span>`;
  const verb = fix.onPage ? "Replace with" : "Add";
  return {
    html: `<p style="${BOX}"><strong>${escapeHtml(clip(fix.title, 160))}</strong><br><br>${now}<span style="${LABEL}">${verb}</span><strong>${escapeHtml(clip(fix.replaceWith, 420))}</strong></p>`,
    text: [
      clip(fix.title, 160),
      fix.onPage ? `On your page${where}: "${clip(fix.onPage, 220)}"` : `Missing from your page${where}.`,
      `${verb}: "${clip(fix.replaceWith, 420)}"`,
    ],
  };
}

// deno-lint-ignore no-explicit-any
function summary(opts: { url: string; analysis: any }) {
  let domain = opts.url;
  try { domain = new URL(opts.url).hostname.replace(/^www\./, ""); } catch { /* keep raw */ }
  const a = opts.analysis ?? {};
  const score: number | null = typeof a.overallScore === "number" ? a.overallScore : null;
  const cats = Object.entries(a.categoryScores ?? {}).filter(([, v]) => typeof v === "number") as [string, number][];
  cats.sort((x, y) => y[1] - x[1]);
  const weakest = cats.length > 1 ? cats[cats.length - 1] : undefined;
  const scoreLine = `${score != null ? ` It scored ${score}/100` : ""}${score != null && weakest ? `, and the weakest section is ${weakest[0]} (${weakest[1]}%)` : ""}${score != null ? "." : ""}`;
  return { domain, score, scoreLine, fix: pickFix(a) };
}

const SIGN_OFF = ["Reply to this email and it comes straight to me.", "Gabriel"];
const signOffHtml = () => SIGN_OFF.map((l, i) => i === SIGN_OFF.length - 1 ? `<p style="margin:0;">${l}</p>` : P(l)).join("\n");

// Sent when a signed-in user claims a roast (claim-roast).
// deno-lint-ignore no-explicit-any
export function resultEmail(opts: { url: string; analysis: any; roastId: string }) {
  const { domain, score, scoreLine, fix } = summary(opts);
  const link = `${SITE}/results/${opts.roastId}`;
  const subject = score != null ? `Your roast of ${domain} is saved (${score}/100)` : `Your roast of ${domain} is saved`;
  const preheader = "It lives in your dashboard now. Here is the fix I would start with.";
  const lines = [P("Hi,"), P(`Your roast of ${escapeHtml(domain)} is saved to your account.${escapeHtml(scoreLine)}`)];
  const text = ["Hi,", "", `Your roast of ${domain} is saved to your account.${scoreLine}`];
  if (fix) {
    const b = fixBlock(fix);
    lines.push(P("If you only have a minute, start here:"), b.html);
    text.push("", "If you only have a minute, start here:", ...b.text);
  }
  const rest = "Every fix is in the report, and the report stays in your dashboard, so you can come back to it any time.";
  const offer = "Want me to go through it with you? The Pro Roast is on your results page: a 20-minute video I record on your page, in your inbox within 48 hours, for $49.";
  lines.push(P(rest), button("Open my report", link), P(offer), signOffHtml());
  text.push("", rest, "", `Open my report: ${link}`, "", offer, "", ...SIGN_OFF.flatMap((l) => [l, ""]).slice(0, -1));
  return { subject, html: shell(lines.join("\n"), SIGNUP_FOOTER, preheader), text: text.join("\n"), tags: tagsFor("result") };
}

export function welcomeEmail() {
  const preheader = "Paste a URL and see what a stranger takes away from your page.";
  const body = "Paste your homepage URL and in about 30 seconds you see what a stranger takes away from it, a score for each section, and every fix I find, ranked, each with the exact words to paste.";
  const scope = "It is tuned for Web3, and it works on any landing page.";
  const html = shell([P("Hi,"), P("Your Web3 ROAST account is ready."), P(body), P(scope), button("Mark up my page", SITE), signOffHtml()].join("\n"), SIGNUP_FOOTER, preheader);
  const text = ["Hi,", "", "Your Web3 ROAST account is ready.", "", body, "", scope, "", `Mark up my page: ${SITE}`, "", ...SIGN_OFF.flatMap((l) => [l, ""]).slice(0, -1)].join("\n");
  return { subject: "Your Web3 ROAST account is ready", html, text, tags: tagsFor("welcome") };
}

// Sent when an anonymous visitor gives an email to get the full report
// (capture-lead). Carries the report link (works on any device, via the lead
// token) and the Pro Roast offer, which used to be shown only after signup.
// deno-lint-ignore no-explicit-any
export function leadEmail(opts: { url: string; analysis: any; reportLink: string; offerLink: string }) {
  const { domain, score, scoreLine, fix } = summary(opts);
  const subject = score != null ? `Your full roast of ${domain} (${score}/100)` : `Your full roast of ${domain}`;
  const preheader = "The full report, plus the first fix you can paste into your page today.";
  const lines = [P("Hi,"), P(`Your full report on ${escapeHtml(domain)} is ready.${escapeHtml(scoreLine)}`)];
  const text = ["Hi,", "", `Your full report on ${domain} is ready.${scoreLine}`];
  if (fix) {
    const b = fixBlock(fix);
    lines.push(P("Here is the fix I would ship first:"), b.html);
    text.push("", "Here is the fix I would ship first:", ...b.text);
  }
  const rest = "The rest is in the report: a score for each section and every fix I found, ranked, each with the text to paste. The link opens on any device.";
  const offer = `Want me to go through it with you? I'm Gabriel, the person behind Web3 ROAST. I'll record a 20-minute video on ${domain}: why each fix matters and the order I would ship them. You get it within 48 hours with at least 5 specific fixes, or your money back. It is $49, once, and you pay as a guest, so no account is needed.`;
  const jobs = "The free report and the video do different jobs. Both are worth doing.";
  lines.push(P(rest), button("Open my full report", opts.reportLink), P(escapeHtml(offer)), P(jobs), button("Book my Pro Roast", opts.offerLink), signOffHtml());
  text.push("", rest, "", `Open my full report: ${opts.reportLink}`, "", offer, "", jobs, "", `Book my Pro Roast: ${opts.offerLink}`, "", ...SIGN_OFF.flatMap((l) => [l, ""]).slice(0, -1));
  return { subject, html: shell(lines.join("\n"), REPORT_FOOTER, preheader), text: text.join("\n"), tags: tagsFor("lead") };
}

// Sent to the buyer when Stripe confirms a Pro Roast (stripe-webhook).
export function proConfirmedEmail(opts: { url: string | null }) {
  const page = opts.url ? ` for ${opts.url}` : "";
  const preheader = "Your video arrives within 48 hours. Here is what helps meanwhile.";
  const p1 = `I got your Pro Roast order${page}. Thank you.`;
  const p2 = "Here is what happens next. I record a 20-minute video on your page: the reason behind each fix, in the order I would ship them. It lands in your inbox within 48 hours, with at least 5 specific fixes. If it doesn't, you get your money back.";
  const p3 = "While you wait, two things help:";
  const p4 = "1. Ship the paste-ready fixes from your free report. They are already written, and the video builds on them.";
  const p5 = "2. Reply to this email with some context: the goal of the page, who it is for, and anything you already tried. It comes straight to me, and it makes the video about your situation instead of a generic page.";
  const html = shell([P("Hi,"), P(escapeHtml(p1)), P(p2), P(p3), P(p4), P(p5), `<p style="margin:0;">Gabriel</p>`].join("\n"), BUYER_FOOTER, preheader);
  const text = ["Hi,", "", p1, "", p2, "", p3, "", p4, "", p5, "", "Gabriel"].join("\n");
  return { subject: "Your Pro Roast is confirmed", html, text, tags: tagsFor("proConfirmed") };
}
