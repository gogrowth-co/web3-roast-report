// Pro Roast v1 (spec locked by Gabriel 2026-12-02:
// marketing/_handoffs/web3-roast-landing-2026-12-02/pro-roast-spec-v1.md).
//
// One function, several actions:
//   public   offer | by-session | get | intake
//   Gabriel  approve | refund | rebuild        (admin token from his alert email)
//   internal worker-queue | worker-result | sweep   (x-pro-secret header: the VPS
//            heatmap worker and the pg_cron sweep)
//
// Order life: pending_payment (checkout) -> paid (Stripe) -> building -> review
// (pack ready, Gabriel records his Loom) -> delivered. Refunds are a stamp
// (refunded_at), not a status: a late order is refunded and still delivered.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@14.21.0?target=deno";
import { buildPack, type Intake } from "./pack.ts";
import { PRO, currentOffer } from "../_shared/pro.ts";
import { REPLY_TO, SITE, proAlertEmail, proDeliveredEmail, proRefundedEmail, proReroastEmail, sendEmail } from "../_shared/email.ts";
import { submitHubspotForm } from "../_shared/hubspot.ts";
import { scrapeWebsiteContent } from "../analyze-web3/scraper.ts";
import { buildPageContext } from "../analyze-web3/openai.ts";
import { generateFreeReport } from "../analyze-web3/report.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-pro-secret",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// deno-lint-ignore no-explicit-any
type Row = any;

const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", { auth: { persistSession: false } });
const aiKeys = () => ({ geminiApiKey: Deno.env.get("GEMINI_API_KEY"), geminiApiKey2: Deno.env.get("GEMINI_API_KEY_2"), openRouterApiKey: Deno.env.get("OPENROUTER_API_KEY") });
const stripe = () => new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", { apiVersion: "2023-10-16", httpClient: Stripe.createFetchHttpClient() });

const packLink = (r: Row) => `${SITE}/pro/${r.key}`;
const adminLink = (r: Row) => `${SITE}/pro/${r.key}?admin=${r.admin_token}`;
const AUDIT_LINK = "https://mangabeira.net/services/web3-growth-audit?utm_source=web3roast&utm_medium=email&utm_campaign=pro_reroast";
export const dueText = (iso: string | null) => {
  if (!iso) return "unknown";
  const d = new Date(iso);
  return d.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC";
};
const money = (r: Row) => (r.amount_cents != null ? `$${(r.amount_cents / 100).toFixed(2)}${r.founding ? " (founding)" : ""}` : "unknown");

function background(p: Promise<unknown>) {
  // deno-lint-ignore no-explicit-any
  const rt = (globalThis as any).EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(p);
  else p.catch((e) => console.error(e));
}

async function alert(kind: Parameters<typeof proAlertEmail>[0]["kind"], r: Row, note?: string) {
  const m = proAlertEmail({ kind, url: r.url, email: r.email, amount: money(r), dueBy: dueText(r.deadline_at), adminLink: adminLink(r), note });
  await sendEmail({ to: REPLY_TO, subject: m.subject, html: m.html, text: m.text, idempotencyKey: `pro-alert-${kind}-${r.id}${kind === "failed" ? `-${r.attempts}` : ""}` });
}

async function loadRoast(roastId: string | null) {
  if (!roastId) return null;
  const { data: anon } = await supabase.from("anonymous_roasts").select("url, screenshot_url, score, ai_analysis").eq("id", roastId).maybeSingle();
  if (anon) return anon;
  const { data: signed } = await supabase.from("roasts").select("url, screenshot_url, score, ai_analysis").eq("id", roastId).maybeSingle();
  return signed ?? null;
}

/** Claims a paid order and builds its pack. Safe to call twice: only one caller wins the claim. */
async function build(id: string, from: string[] = ["paid"]) {
  const { data: claimed } = await supabase.from("pro_roasts")
    .update({ status: "building", build_started_at: new Date().toISOString() })
    .eq("id", id).in("status", from).select("*");
  const r = claimed?.[0];
  if (!r) return { ok: false, reason: "not claimable" };
  try {
    const roast = await loadRoast(r.roast_id);
    const pack = await buildPack({
      url: r.url ?? roast?.url,
      screenshotUrl: r.heatmap?.screenshotUrl ?? roast?.screenshot_url ?? null,
      free: roast?.ai_analysis ?? null,
      freeScore: roast?.ai_analysis?.overallScore ?? roast?.score ?? null,
      heatmap: r.heatmap?.scores ?? null,
      intake: r.intake as Intake | null,
      aiKeys: aiKeys(),
      firecrawlApiKey: Deno.env.get("FIRECRAWL_API_KEY"),
      elfaApiKey: Deno.env.get("ELFA_API_KEY"),
    });
    const { data: done } = await supabase.from("pro_roasts")
      .update({ status: "review", pack, pack_ready_at: new Date().toISOString(), error: null })
      .eq("id", id).select("*");
    await alert("ready", done?.[0] ?? r, pack.checks.fixesOk ? undefined : `Only ${pack.fixes.length} fixes: rebuild or add your own in the video`);
    return { ok: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("pro build failed:", msg);
    const attempts = (r.attempts ?? 0) + 1;
    const status = attempts >= 3 ? "failed" : "paid";
    const { data: back } = await supabase.from("pro_roasts").update({ status, error: msg.slice(0, 500), attempts }).eq("id", id).select("*");
    if (status === "failed") await alert("failed", back?.[0] ?? r, msg.slice(0, 200));
    return { ok: false, reason: msg };
  }
}

async function refund(r: Row, reason: "late" | "requested") {
  if (r.refunded_at) return { ok: true, already: true };
  if (!r.payment_intent) return { ok: false, error: "no payment_intent on this order" };
  await stripe().refunds.create({ payment_intent: r.payment_intent, reason: "requested_by_customer", metadata: { pro_roast: r.id, why: reason } }, { idempotencyKey: `pro-refund-${r.id}` });
  const { data } = await supabase.from("pro_roasts").update({ refunded_at: new Date().toISOString(), refund_reason: reason }).eq("id", r.id).select("*");
  const row = data?.[0] ?? r;
  if (r.email) {
    const m = proRefundedEmail({ url: r.url, late: reason === "late", packLink: packLink(r) });
    await sendEmail({ to: r.email, subject: m.subject, html: m.html, text: m.text, idempotencyKey: `pro-refunded-${r.id}`, tags: m.tags });
  }
  await alert("refunded", row, reason === "late" ? "48 hours passed without delivery: refunded automatically" : "Refunded from the order page");
  return { ok: true };
}

async function deliver(r: Row, loomUrl: string, note: string | null) {
  const reroastDue = new Date(Date.now() + PRO.reroastDays * 86_400_000).toISOString();
  const { data } = await supabase.from("pro_roasts")
    .update({ status: "delivered", loom_url: loomUrl, note, delivered_at: new Date().toISOString(), reroast_due_at: reroastDue })
    .eq("id", r.id).eq("status", "review").select("*");
  const row = data?.[0];
  if (!row) return { ok: false, error: "order is not waiting for review" };
  if (row.email) {
    const m = proDeliveredEmail({ url: row.url, packLink: packLink(row), fixes: row.pack?.fixes?.length ?? PRO.minFixes });
    await sendEmail({ to: row.email, subject: m.subject, html: m.html, text: m.text, idempotencyKey: `pro-delivered-${row.id}`, tags: m.tags });
    if (row.amount_cents) await submitHubspotForm({ form: "proRoast", email: row.email, fields: { mangabeira_lead_product: "web3_roast", web3_roast_page_url: row.url, web3_roast_stage: "pro_roast_delivered" }, pageUri: packLink(row), pageName: "Web3 ROAST: Pro Roast delivered" });
  }
  return { ok: true };
}

async function reroast(r: Row) {
  const roast = await loadRoast(r.roast_id);
  const scraped = await scrapeWebsiteContent(r.url, Deno.env.get("FIRECRAWL_API_KEY"));
  const report = await generateFreeReport(r.url, scraped.screenshotUrl ?? null, buildPageContext(scraped), scraped, aiKeys());
  const before = Number(roast?.ai_analysis?.overallScore ?? roast?.score ?? 0);
  const after = Number(report.overallScore ?? 0);
  const result = {
    at: new Date().toISOString(), before, after,
    passBefore: roast?.ai_analysis?.fiveSecond?.pass ?? null, passAfter: report.fiveSecond?.pass ?? null,
    categoryBefore: roast?.ai_analysis?.categoryScores ?? null, categoryAfter: report.categoryScores ?? null,
  };
  const { data } = await supabase.from("pro_roasts").update({ reroast: result, reroast_done_at: result.at }).eq("id", r.id).is("reroast_done_at", null).select("id");
  if (data?.length && r.email) {
    const m = proReroastEmail({ url: r.url, before, after, passBefore: result.passBefore, passAfter: result.passAfter, packLink: packLink(r), auditLink: AUDIT_LINK });
    await sendEmail({ to: r.email, subject: m.subject, html: m.html, text: m.text, idempotencyKey: `pro-reroast-${r.id}`, tags: m.tags });
  }
  return result;
}

/** Every 10 minutes from pg_cron. Each step is one alert per order, never a batch. */
async function sweep() {
  const now = Date.now();
  const iso = (ms: number) => new Date(now - ms).toISOString();
  const out: Record<string, number> = { built: 0, retried: 0, warned: 0, refunded: 0, rerun: 0 };

  // 1. No heatmap 30 minutes after payment (worker down, site blocks it): build without it.
  const { data: waiting } = await supabase.from("pro_roasts").select("id").eq("status", "paid").lt("paid_at", iso(30 * 60_000)).limit(3);
  for (const w of waiting ?? []) { await build(w.id); out.built++; }
  // 2. A build that died mid-way (function killed) is retried after 15 minutes.
  const { data: stuck } = await supabase.from("pro_roasts").select("id").eq("status", "building").lt("build_started_at", iso(15 * 60_000)).limit(3);
  for (const s of stuck ?? []) { await build(s.id, ["building"]); out.retried++; }
  // 3. 12 hours left and not delivered: tell Gabriel once.
  const { data: late } = await supabase.from("pro_roasts").select("*").in("status", ["paid", "building", "review", "failed"]).is("warned_at", null)
    .lt("paid_at", iso(PRO.warnAfterHours * 3_600_000));
  for (const r of late ?? []) {
    await supabase.from("pro_roasts").update({ warned_at: new Date().toISOString() }).eq("id", r.id);
    await alert("warn", r); out.warned++;
  }
  // 4. 48 hours passed and not delivered: refund automatically (the pack still goes out).
  const { data: overdue } = await supabase.from("pro_roasts").select("*").in("status", ["paid", "building", "review", "failed"]).is("refunded_at", null).lt("deadline_at", new Date(now).toISOString());
  for (const r of overdue ?? []) {
    if (!r.amount_cents) continue; // no-cost order: nothing to refund
    try { await refund(r, "late"); out.refunded++; } catch (e) { console.error("auto refund failed", r.id, e instanceof Error ? e.message : e); }
  }
  // 5. Day 30: the same page through the same test, before and after to the buyer.
  const { data: due } = await supabase.from("pro_roasts").select("*").eq("status", "delivered").is("reroast_done_at", null).lt("reroast_due_at", new Date(now).toISOString()).limit(2);
  for (const r of due ?? []) {
    try { await reroast(r); out.rerun++; } catch (e) { console.error("reroast failed", r.id, e instanceof Error ? e.message : e); }
  }
  return out;
}

function publicView(r: Row, admin: boolean) {
  const delivered = r.status === "delivered";
  return {
    key: r.key,
    status: r.status,
    url: r.url,
    dueBy: r.deadline_at,
    paid: !!r.paid_at,
    intake: r.intake ?? null,
    delivered,
    deliveredAt: r.delivered_at,
    loomUrl: delivered || admin ? r.loom_url : null,
    note: delivered || admin ? r.note : null,
    pack: delivered || admin ? r.pack : null,
    // The heatmap pictures belong to the pack the buyer sees (scores stay admin-only).
    heatmapImages: delivered || admin ? r.heatmap?.images ?? null : null,
    reroast: r.reroast ?? null,
    refunded: !!r.refunded_at,
    ...(admin ? { admin: true, email: r.email, amount: money(r), error: r.error, attempts: r.attempts, intakeAfterBuild: !!(r.intake_at && r.pack_ready_at && r.intake_at > r.pack_ready_at), heatmap: r.heatmap ?? null, editedAt: r.edited_at ?? null, hasOriginal: !!r.pack_original } : {}),
  };
}

const KEY_RE = /^[0-9a-f]{24}$/;
const clean = (v: unknown, n = 300) => (typeof v === "string" ? v.trim().slice(0, n) : "");

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action ?? "");

    // ---- internal: VPS heatmap worker and pg_cron
    if (["worker-queue", "worker-result", "sweep"].includes(action)) {
      const secret = Deno.env.get("PRO_ROAST_INTERNAL_SECRET");
      if (!secret || req.headers.get("x-pro-secret") !== secret) return json({ error: "forbidden" }, 403);
      if (action === "sweep") return json(await sweep());
      if (action === "worker-queue") {
        const { data } = await supabase.from("pro_roasts").select("id, key, url").eq("status", "paid").is("heatmap", null).order("paid_at").limit(1);
        const r = data?.[0];
        if (!r) return json({ job: null });
        // Mark it taken so a second worker pass does not run it twice.
        await supabase.from("pro_roasts").update({ heatmap: { state: "running", at: new Date().toISOString() } }).eq("id", r.id).is("heatmap", null);
        return json({ job: r });
      }
      // worker-result
      const { data: r } = await supabase.from("pro_roasts").select("*").eq("id", body.id).maybeSingle();
      if (!r) return json({ error: "no such order" }, 404);
      let heatmap: Row = { state: "failed", error: clean(body.error, 400), at: new Date().toISOString() };
      if (body.ok && body.scores) {
        const urls: Record<string, string> = {};
        for (const [name, b64] of Object.entries(body.images ?? {})) {
          if (!/^(heatmap|screenshot|fog|full_screenshot|full_heatmap|full_fog)$/.test(name) || typeof b64 !== "string") continue;
          const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
          const jpg = name.startsWith("full_");
          const path = `${r.key}/${name}.${jpg ? "jpg" : "png"}`;
          const { error } = await supabase.storage.from("pro-roast").upload(path, bytes, { contentType: jpg ? "image/jpeg" : "image/png", upsert: true });
          if (!error) urls[name] = supabase.storage.from("pro-roast").getPublicUrl(path).data.publicUrl;
          else console.error("upload failed", path, error.message);
        }
        heatmap = { state: "done", at: new Date().toISOString(), scores: body.scores, images: urls, screenshotUrl: urls.screenshot ?? null, backend: body.scores?.backend_used ?? null };
      }
      await supabase.from("pro_roasts").update({ heatmap }).eq("id", r.id);
      if (r.status === "paid") background(build(r.id));
      return json({ ok: true, heatmap: heatmap.state });
    }

    // ---- public
    if (action === "offer") return json(await currentOffer(supabase));

    if (action === "by-session") {
      const sid = clean(body.sessionId, 200);
      if (!/^cs_(live|test)_[A-Za-z0-9]+$/.test(sid)) return json({ error: "bad session" }, 400);
      const { data } = await supabase.from("pro_roasts").select("key, status, amount_cents").eq("session_id", sid).maybeSingle();
      return json(data ? { key: data.key, status: data.status, amount: data.amount_cents } : { key: null });
    }

    const key = clean(body.key, 40);
    if (!KEY_RE.test(key)) return json({ error: "not found" }, 404);
    const { data: r } = await supabase.from("pro_roasts").select("*").eq("key", key).maybeSingle();
    if (!r) return json({ error: "not found" }, 404);
    // The thank-you page can land before Stripe's webhook: show "confirming", accept the intake.
    if (r.status === "pending_payment" && action === "get") return json({ key: r.key, status: r.status, url: r.url, intake: r.intake ?? null });
    if (r.status === "pending_payment" && action !== "intake") return json({ error: "not found" }, 404);
    const admin = typeof body.admin === "string" && body.admin.length > 20 && body.admin === r.admin_token;

    if (action === "get") return json(publicView(r, admin));

    if (action === "intake") {
      if (r.status === "delivered") return json({ error: "already delivered" }, 409);
      const intake = { audience: clean(body.audience), action: clean(body.visitorAction), competitor: clean(body.competitor) };
      await supabase.from("pro_roasts").update({ intake, intake_at: new Date().toISOString() }).eq("id", r.id);
      return json({ ok: true });
    }

    // ---- Gabriel
    if (!admin) return json({ error: "forbidden" }, 403);
    if (action === "approve") {
      const loom = clean(body.loomUrl, 500);
      if (!/^https:\/\/(www\.)?(loom\.com|youtu\.be|youtube\.com|vimeo\.com|drive\.google\.com)\//.test(loom)) return json({ error: "Paste a Loom, YouTube, Vimeo or Drive link" }, 400);
      return json(await deliver(r, loom, clean(body.note, 600) || null));
    }
    if (action === "refund") return json(await refund(r, "requested"));
    // Gabriel edits the pack in place before (or after) sending it. The pack as
    // built is kept once, so "Undo my edits" can bring it back.
    if (action === "save-pack") {
      if (!["review", "delivered"].includes(r.status)) return json({ error: `cannot edit a ${r.status} order` }, 409);
      const pack = body.pack;
      if (!pack || typeof pack !== "object" || !Array.isArray(pack.fixes) || !Array.isArray(pack.readers)) return json({ error: "not a pack" }, 400);
      if (JSON.stringify(pack).length > 600_000) return json({ error: "pack too large" }, 413);
      // Fields that come from the system, not from writing, stay as built.
      const kept = { version: r.pack?.version, builtAt: r.pack?.builtAt, buildMs: r.pack?.buildMs, url: r.pack?.url, checks: r.pack?.checks, attention: r.pack?.attention, benchmark: r.pack?.benchmark };
      const next = { ...pack, ...kept, editedAt: new Date().toISOString() };
      const update: Record<string, unknown> = { pack: next, edited_at: next.editedAt };
      if (!r.pack_original) update.pack_original = r.pack;
      const { error } = await supabase.from("pro_roasts").update(update).eq("id", r.id);
      if (error) return json({ error: error.message }, 500);
      return json({ ok: true, editedAt: next.editedAt });
    }
    if (action === "undo-edits") {
      if (!r.pack_original) return json({ ok: true, nothing: true });
      await supabase.from("pro_roasts").update({ pack: r.pack_original, pack_original: null, edited_at: null }).eq("id", r.id);
      return json({ ok: true });
    }
    if (action === "rebuild") {
      if (!["review", "failed", "paid"].includes(r.status)) return json({ error: `cannot rebuild a ${r.status} order` }, 409);
      await supabase.from("pro_roasts").update({ status: "paid", attempts: 0, pack_original: null, edited_at: null }).eq("id", r.id);
      background(build(r.id));
      return json({ ok: true });
    }
    return json({ error: "unknown action" }, 400);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("pro-roast error:", msg);
    return json({ error: msg }, 500);
  }
});
