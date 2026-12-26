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
export const EMAIL_VERSIONS = { lead: "lead-v3", result: "result-v3", welcome: "welcome-v2", proConfirmed: "proconfirmed-v3", proDelivered: "prodelivered-v1", proRefunded: "prorefunded-v1", proReroast: "proreroast-v1" } as const;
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
  const offer = "Want me to go through it with you? The Pro Roast is on your results page: three Web3 readers react to your page, an attention map of your hero, at least 5 fixes in shipping order and a 10-minute video I record over it, within 48 hours. $49 for the first 20 orders.";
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
  const offer = `Want me to go through it with you? I'm Gabriel, the person behind Web3 ROAST. I'll go deeper on ${domain}: three Web3 readers react to it, an attention map shows where the eye goes, your trust signals are compared with 23 top DeFi homepages, and I record a 10-minute video over at least 5 fixes in the order I would ship them. Within 48 hours, or your money back. It is $49 for the first 20 orders, and you pay as a guest, so no account is needed.`;
  const jobs = "The free report and the video do different jobs. Both are worth doing.";
  lines.push(P(rest), button("Open my full report", opts.reportLink), P(escapeHtml(offer)), P(jobs), button("Book my Pro Roast", opts.offerLink), signOffHtml());
  text.push("", rest, "", `Open my full report: ${opts.reportLink}`, "", offer, "", jobs, "", `Book my Pro Roast: ${opts.offerLink}`, "", ...SIGN_OFF.flatMap((l) => [l, ""]).slice(0, -1));
  return { subject, html: shell(lines.join("\n"), REPORT_FOOTER, preheader), text: text.join("\n"), tags: tagsFor("lead") };
}

// Sent to the buyer when Stripe confirms a Pro Roast (stripe-webhook).
// v3 (Pro Roast spec v1, 2026-12-02): 10-minute video, private pack page, 3 optional questions.
export function proConfirmedEmail(opts: { url: string | null; packLink: string; dueBy: string }) {
  const page = opts.url ? ` for ${opts.url}` : "";
  const preheader = "Three quick questions make it about your page, not a generic one.";
  const p1 = `I got your Pro Roast order${page}. Thank you.`;
  const p2 = `Here is what happens next. My system builds your pack: three Web3 readers react to your page, an attention map of your hero, a trust check against 23 top DeFi homepages, and at least 5 fixes in the order I would ship them. Then I go through it and record a 10-minute video over it. You get the link by ${opts.dueBy}, or your money back.`;
  const p3 = "One thing helps: answer three short questions on your order page (who the page is for, what a visitor should do, your main competitor). They are optional, and they make the readers and the rewrites about your situation.";
  const html = shell([P("Hi,"), P(escapeHtml(p1)), P(escapeHtml(p2)), P(escapeHtml(p3)), button("Answer the 3 questions", opts.packLink), `<p style="margin:0;">Gabriel</p>`].join("\n"), BUYER_FOOTER, preheader);
  const text = ["Hi,", "", p1, "", p2, "", p3, "", `Answer the 3 questions: ${opts.packLink}`, "", "Gabriel"].join("\n");
  return { subject: "Your Pro Roast is confirmed", html, text, tags: tagsFor("proConfirmed") };
}

// Sent when Gabriel approves the pack (pro-roast approve).
export function proDeliveredEmail(opts: { url: string | null; packLink: string; fixes: number }) {
  const domain = opts.url ? opts.url.replace(/^https?:\/\//, "").replace(/\/$/, "") : "your page";
  const preheader = `My 10-minute video and ${opts.fixes} fixes for ${domain}, in shipping order.`;
  const p1 = `Your Pro Roast for ${domain} is ready.`;
  const p2 = `It opens with my 10-minute video. Below it: what three Web3 readers made of your page, where the eye goes on your hero, how your trust signals compare with 23 top DeFi homepages, and ${opts.fixes} fixes in the order I would ship them, each with the text to paste.`;
  const p3 = "In 30 days I run your page through the same test again and send you the before and after. If something in the pack is unclear, reply to this email. It comes to me.";
  const html = shell([P("Hi,"), P(escapeHtml(p1)), P(escapeHtml(p2)), button("Open my Pro Roast", opts.packLink), P(escapeHtml(p3)), `<p style="margin:0;">Gabriel</p>`].join("\n"), BUYER_FOOTER, preheader);
  const text = ["Hi,", "", p1, "", p2, "", `Open my Pro Roast: ${opts.packLink}`, "", p3, "", "Gabriel"].join("\n");
  return { subject: `Your Pro Roast for ${domain} is ready`, html, text, tags: tagsFor("proDelivered") };
}

// Sent when an order is refunded: 48 h missed (automatic) or on request.
export function proRefundedEmail(opts: { url: string | null; late: boolean; packLink: string }) {
  const p1 = opts.late
    ? "I promised your Pro Roast within 48 hours and I missed it. I have refunded your payment in full; it shows on your card in 5 to 10 days."
    : "I have refunded your Pro Roast in full, as you asked. It shows on your card in 5 to 10 days.";
  const p2 = opts.late ? "You still get the pack. I will send it as soon as it is ready, at no cost." : "Thank you for trying it. If you tell me what was missing, I will use it to make the next one better.";
  const html = shell([P("Hi,"), P(escapeHtml(p1)), P(escapeHtml(p2)), `<p style="margin:0;">Gabriel</p>`].join("\n"), BUYER_FOOTER, "Your Pro Roast payment is refunded.");
  const text = ["Hi,", "", p1, "", p2, "", "Gabriel"].join("\n");
  return { subject: "Your Pro Roast is refunded", html, text, tags: tagsFor("proRefunded") };
}

// Day 30: the same page through the same test again.
export function proReroastEmail(opts: { url: string; before: number; after: number; passBefore: boolean | null; passAfter: boolean | null; packLink: string; auditLink: string }) {
  const domain = opts.url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const delta = opts.after - opts.before;
  const move = delta > 0 ? `up ${delta} points` : delta < 0 ? `down ${-delta} points` : "unchanged";
  const v = (p: boolean | null) => (p === null ? "not judged" : p ? "passes" : "fails");
  const p1 = `30 days ago I roasted ${domain}. I ran it through the same test today.`;
  const p2 = `Score: ${opts.before} then, ${opts.after} now (${move}). 5-second test: ${v(opts.passBefore)} then, ${v(opts.passAfter)} now.`;
  const p3 = delta > 0
    ? "Good work. The fixes you shipped show up in the numbers. Your pack page has the rest of the list."
    : "If the fixes are not shipped yet, your pack page still has them in order, with the text to paste. The first two are usually the ones that move the score.";
  const p4 = "If you want me to go further than the homepage (the whole funnel, ads, onboarding), that is the Growth Audit.";
  const html = shell([P("Hi,"), P(escapeHtml(p1)), P(`<strong>${escapeHtml(p2)}</strong>`), P(escapeHtml(p3)), button("Open my Pro Roast", opts.packLink), P(`${escapeHtml(p4)} <a href="${opts.auditLink}">See the Growth Audit</a>.`), `<p style="margin:0;">Gabriel</p>`].join("\n"), BUYER_FOOTER, `${domain}: ${move} since your Pro Roast.`);
  const text = ["Hi,", "", p1, "", p2, "", p3, "", `Open my Pro Roast: ${opts.packLink}`, "", p4, opts.auditLink, "", "Gabriel"].join("\n");
  return { subject: `${domain}, 30 days later: ${move}`, html, text, tags: tagsFor("proReroast") };
}

// Internal alerts to Gabriel (one per event, never per item batch).
export function proAlertEmail(opts: { kind: "paid" | "ready" | "warn" | "refunded" | "failed"; url: string | null; email: string | null; amount: string; dueBy: string; adminLink: string; note?: string; source?: string }) {
  const head = {
    paid: "A Pro Roast just sold",
    ready: "Pro Roast pack ready: record your 10 minutes",
    warn: "Pro Roast due in 12 hours, not sent yet",
    refunded: "Pro Roast refunded",
    failed: "Pro Roast pack failed to build",
  }[opts.kind];
  const rows = [["Page", opts.url ?? "unknown"], ["Buyer", opts.email ?? "unknown"], ["Paid", opts.amount], ["Due by", opts.dueBy], ...(opts.source ? [["Source", opts.source]] : []), ...(opts.note ? [["Note", opts.note]] : [])];
  const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;color:#0A2540;"><h2 style="margin:0 0 12px;">${escapeHtml(head)}</h2><table style="font-size:15px;line-height:1.6;">${rows.map(([k, v]) => `<tr><td style="padding-right:12px;color:#8B9BAD;">${k}</td><td>${escapeHtml(v)}</td></tr>`).join("")}</table>${button(opts.kind === "ready" || opts.kind === "warn" ? "Review, add Loom, send" : "Open the order", opts.adminLink)}</div>`;
  const text = [head, ...rows.map(([k, v]) => `${k}: ${v}`), "", opts.adminLink].join("\n");
  return { subject: `${head}${opts.url ? `: ${opts.url.replace(/^https?:\/\//, "").replace(/\/$/, "")}` : ""}`, html, text };
}
