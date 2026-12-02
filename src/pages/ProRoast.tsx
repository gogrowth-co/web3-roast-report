import { useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Copy, Printer } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import SEO from "@/components/SEO";

// Pro Roast v1 order page (spec locked by Gabriel 2026-12-02). One page, three
// readers: the buyer before delivery (status + 3 optional questions), the
// buyer after delivery (the pack), and Gabriel with ?admin=<token> from his
// alert email (the pack, his Loom link, approve and send, refund, rebuild).

/* eslint-disable @typescript-eslint/no-explicit-any */
type Pack = any;
interface Order {
  key: string; status: string; url: string | null; dueBy?: string; paid?: boolean; intake: { audience?: string; action?: string; competitor?: string } | null;
  delivered?: boolean; deliveredAt?: string | null; loomUrl?: string | null; note?: string | null; pack?: Pack | null; reroast?: any; refunded?: boolean;
  heatmapImages?: Record<string, string> | null; admin?: boolean; email?: string; amount?: string; error?: string | null; attempts?: number; intakeAfterBuild?: boolean; heatmap?: any;
}

const call = async (body: Record<string, unknown>) => {
  const { data, error } = await supabase.functions.invoke("pro-roast", { body });
  if (error) {
    let msg = error.message;
    try { msg = (await (error as { context?: Response }).context?.json())?.error ?? msg; } catch { /* keep */ }
    throw new Error(msg);
  }
  return data;
};

const domainOf = (u?: string | null) => (u ?? "").replace(/^https?:\/\//, "").replace(/\/$/, "");
const due = (iso?: string) => (iso ? new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
const SCORE_LABELS: Record<string, string> = { clarity: "Clarity", relevance: "Relevance", value: "Value", differentiation: "Differentiation", trust: "Trust" };

function loomEmbed(url: string): string | null {
  const loom = /loom\.com\/share\/([a-f0-9]+)/i.exec(url);
  if (loom) return `https://www.loom.com/embed/${loom[1]}`;
  const yt = /(?:youtu\.be\/|v=)([\w-]{11})/.exec(url);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  const vimeo = /vimeo\.com\/(\d+)/.exec(url);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return null;
}

const Section = ({ n, title, sub, children }: { n?: string; title: string; sub?: string; children: React.ReactNode }) => (
  <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 sm:p-7 break-inside-avoid">
    <div className="mb-4">
      {n && <div className="text-xs font-semibold tracking-widest text-web3-orange mb-1">{n}</div>}
      <h2 className="text-xl sm:text-2xl font-bold text-white">{title}</h2>
      {sub && <p className="text-sm text-gray-400 mt-1">{sub}</p>}
    </div>
    {children}
  </section>
);

const Dots = ({ score }: { score: number }) => (
  <span className="inline-flex gap-1 align-middle" aria-label={`${score} of 5`}>
    {[1, 2, 3, 4, 5].map((i) => (
      <span key={i} className={`h-2.5 w-2.5 rounded-full ${i <= score ? (score <= 2 ? "bg-red-400" : score === 3 ? "bg-amber-400" : "bg-green-400") : "bg-zinc-700"}`} />
    ))}
  </span>
);

const Chip = ({ s }: { s: string }) => {
  const c = s === "pass" || s === "proven" ? "bg-green-500/15 text-green-300" : s === "weak" || s === "vague" ? "bg-amber-500/15 text-amber-300" : "bg-red-500/15 text-red-300";
  return <span className={`inline-block rounded px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${c}`}>{s}</span>;
};

function CopyBtn({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" className="print:hidden inline-flex items-center gap-1 text-xs text-web3-purple hover:underline" onClick={() => { navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1500); }}>
      {ok ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {ok ? "Copied" : "Copy"}
    </button>
  );
}

function Intake({ order, onSaved }: { order: Order; onSaved: () => void }) {
  const [audience, setAudience] = useState(order.intake?.audience ?? "");
  const [action, setAction] = useState(order.intake?.action ?? "");
  const [competitor, setCompetitor] = useState(order.intake?.competitor ?? "");
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(!order.intake);
  if (!editing) {
    return (
      <div className="rounded-lg bg-zinc-800/60 p-4 text-sm text-gray-300">
        <p className="font-semibold text-white mb-1">Got your answers. They go into the readers and the rewrites.</p>
        <button className="text-web3-purple hover:underline" onClick={() => setEditing(true)}>Change them</button>
      </div>
    );
  }
  return (
    <form className="space-y-4" onSubmit={async (e) => {
      e.preventDefault(); setSaving(true);
      try { await call({ action: "intake", key: order.key, audience, visitorAction: action, competitor }); toast.success("Saved. Thank you."); setEditing(false); onSaved(); }
      catch (err) { toast.error(err instanceof Error ? err.message : "Could not save"); }
      finally { setSaving(false); }
    }}>
      <label className="block"><span className="text-sm font-medium text-white">Who is the page for?</span>
        <Input value={audience} onChange={(e) => setAudience(e.target.value)} maxLength={300} placeholder="e.g. DeFi users who already hold ETH and want yield" className="mt-1" /></label>
      <label className="block"><span className="text-sm font-medium text-white">What should a visitor do on it?</span>
        <Input value={action} onChange={(e) => setAction(e.target.value)} maxLength={300} placeholder="e.g. deposit into a vault, join the waitlist, read the docs" className="mt-1" /></label>
      <label className="block"><span className="text-sm font-medium text-white">Your main competitor?</span>
        <Input value={competitor} onChange={(e) => setCompetitor(e.target.value)} maxLength={300} placeholder="e.g. Aave, or the protocol people compare you with" className="mt-1" /></label>
      <p className="text-xs text-gray-400">All optional. Skip any you like: I infer the rest from your page.</p>
      <Button type="submit" disabled={saving} className="bg-web3-orange text-web3-dark hover:bg-web3-orange/90">{saving ? "Saving..." : "Save my answers"}</Button>
    </form>
  );
}

function AdminBar({ order, refresh }: { order: Order; refresh: () => void }) {
  const [loom, setLoom] = useState(order.loomUrl ?? "");
  const [note, setNote] = useState(order.note ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  const admin = new URLSearchParams(window.location.search).get("admin") ?? "";
  const run = async (action: string, extra: Record<string, unknown> = {}, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(action);
    try { await call({ action, key: order.key, admin, ...extra }); toast.success(action === "approve" ? "Sent to the buyer." : action === "refund" ? "Refunded." : "Rebuilding: about 2 minutes."); refresh(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
    finally { setBusy(null); }
  };
  const checks = order.pack?.checks;
  return (
    <div className="print:hidden rounded-xl border-2 border-web3-orange/60 bg-web3-orange/5 p-5 space-y-4">
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-gray-300">
        <span><b className="text-white">Admin view</b></span>
        <span>Status: <b className="text-white">{order.status}</b>{order.refunded ? " (refunded)" : ""}</span>
        <span>Buyer: {order.email ?? "unknown"}</span><span>Paid: {order.amount}</span><span>Due: {due(order.dueBy)}</span>
        <span>Heatmap: {order.heatmap?.state ?? "pending"}{order.heatmap?.backend ? ` (${order.heatmap.backend})` : ""}</span>
      </div>
      {order.error && <p className="text-sm text-red-300">Last build error: {order.error}</p>}
      {order.intakeAfterBuild && <p className="text-sm text-amber-300">The buyer answered the questions after the pack was built. Rebuild to use them.</p>}
      {checks && (!checks.fixesOk || !checks.scrapeOk || checks.quoteWarnings?.length > 0) && (
        <p className="text-sm text-amber-300">Check before sending: {[!checks.fixesOk && "fewer than 5 fixes", !checks.scrapeOk && "page text could not be read (judged from the screenshot)", checks.quoteWarnings?.length && `${checks.quoteWarnings.length} quote(s) not found on the page`].filter(Boolean).join("; ")}.</p>
      )}
      {order.status === "review" && (
        <div className="grid gap-3 sm:grid-cols-[1fr_auto] items-end">
          <div className="space-y-2">
            <Input value={loom} onChange={(e) => setLoom(e.target.value)} placeholder="Your Loom link (loom.com/share/...)" />
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional: one line from you on top of the pack" rows={2} maxLength={600} />
          </div>
          <Button disabled={!loom || !!busy} onClick={() => run("approve", { loomUrl: loom, note }, "Send the pack and your video to the buyer now?")} className="bg-web3-orange text-web3-dark hover:bg-web3-orange/90">{busy === "approve" ? "Sending..." : "Approve and send"}</Button>
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        {["review", "failed", "paid"].includes(order.status) && <Button variant="outline" disabled={!!busy} onClick={() => run("rebuild", {}, "Build the pack again? The current one is replaced.")}>{busy === "rebuild" ? "Starting..." : "Rebuild pack"}</Button>}
        {!order.refunded && <Button variant="outline" className="border-red-500/50 text-red-300" disabled={!!busy} onClick={() => run("refund", {}, "Refund this order in full? The buyer gets an email.")}>{busy === "refund" ? "Refunding..." : "Refund in full"}</Button>}
      </div>
    </div>
  );
}

function PackView({ order }: { order: Order }) {
  const p: Pack = order.pack;
  const [view, setView] = useState<"heatmap" | "screenshot" | "fog">("heatmap");
  const images = order.heatmapImages ?? order.heatmap?.images ?? {};
  const embed = order.loomUrl ? loomEmbed(order.loomUrl) : null;
  if (!p) return null;
  const a = p.attention;
  return (
    <div className="space-y-6">
      {(order.note || order.loomUrl) && (
        <Section title="My walkthrough" sub="10 minutes over your page and this pack.">
          {order.note && <p className="text-gray-200 mb-4">{order.note}</p>}
          {embed ? (
            <div className="aspect-video w-full overflow-hidden rounded-lg border border-zinc-800 print:hidden"><iframe src={embed} className="h-full w-full" allowFullScreen title="Pro Roast video" /></div>
          ) : order.loomUrl ? <a className="text-web3-purple underline" href={order.loomUrl} target="_blank" rel="noreferrer">Watch the video</a> : null}
          {order.loomUrl && <p className="hidden print:block text-sm">Video: {order.loomUrl}</p>}
        </Section>
      )}

      {p.verdict && (
        <div className="rounded-xl border-l-4 border-web3-orange bg-zinc-900 p-5"><div className="text-xs font-semibold tracking-widest text-web3-orange mb-1">THE SHORT VERSION</div><p className="text-lg text-white">{p.verdict}</p></div>
      )}

      <Section n="01" title="Three Web3 readers" sub="Simulated readers, not a panel of real people: each one reads your page for the first time and answers where am I, what can I do here, why should I.">
        <div className="grid gap-4 lg:grid-cols-3">
          {p.readers?.map((r: any) => (
            <div key={r.id} className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-4 space-y-3">
              <div><div className="font-bold text-white">{r.label}</div><div className="text-xs text-gray-500">{r.brief}</div></div>
              {r.quote && <blockquote className="border-l-2 border-web3-purple pl-3 italic text-gray-200">"{r.quote}"</blockquote>}
              <dl className="text-sm space-y-1.5">
                <div><dt className="text-gray-500 text-xs">What is it?</dt><dd className="text-gray-200">{r.whatIsIt}</dd></div>
                <div><dt className="text-gray-500 text-xs">What can I do here?</dt><dd className="text-gray-200">{r.whatCanIDo}</dd></div>
                <div><dt className="text-gray-500 text-xs">Why should I?</dt><dd className="text-gray-200">{r.whyShouldI}</dd></div>
              </dl>
              <table className="w-full text-sm"><tbody>
                {Object.entries(SCORE_LABELS).map(([k, label]) => (
                  <tr key={k} title={r.scores?.[k]?.why}><td className="py-0.5 text-gray-400">{label}</td><td className="text-right"><Dots score={r.scores?.[k]?.score ?? 1} /></td></tr>
                ))}
              </tbody></table>
              <p className="text-sm"><span className="text-gray-500">Next: </span><span className="text-gray-200">{r.nextStep}</span></p>
              <p className="text-sm"><span className="text-gray-500">Would change my mind: </span><span className="text-gray-200">{r.missing}</span></p>
            </div>
          ))}
        </div>
        {p.readerAverages && (
          <div className="mt-4 flex flex-wrap gap-4 text-sm text-gray-300">
            {Object.entries(SCORE_LABELS).map(([k, label]) => <span key={k}>{label} <b className="text-white">{p.readerAverages[k]}</b>/5</span>)}
          </div>
        )}
      </Section>

      <Section n="02" title="Where the eye goes" sub="Predicted attention in the first seconds on your hero (1440 x 900). A prediction from a saliency model, not tracking of real visitors.">
        {a ? (
          <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
            <div>
              <div className="mb-2 flex gap-2 print:hidden">
                {(["heatmap", "fog", "screenshot"] as const).filter((v) => images[v]).map((v) => (
                  <button key={v} onClick={() => setView(v)} className={`rounded px-3 py-1 text-xs ${view === v ? "bg-web3-orange text-web3-dark" : "bg-zinc-800 text-gray-300"}`}>{v === "fog" ? "What gets seen" : v === "heatmap" ? "Heatmap" : "Your page"}</button>
                ))}
              </div>
              {images[view] ? <img src={images[view]} alt={`${view} of the hero`} className="w-full rounded-lg border border-zinc-800" /> : <p className="text-gray-400 text-sm">No image.</p>}
            </div>
            <div className="space-y-3 text-sm">
              {a.topHeadline && <p><span className="text-gray-400">Headline</span> "{a.topHeadline.text}" gets <b className="text-white">{a.topHeadline.share}%</b> of attention.</p>}
              {a.topCta && <p><span className="text-gray-400">Main button</span> "{a.topCta.text}" gets <b className={a.ctaBelowAverage ? "text-red-300" : "text-green-300"}>{a.topCta.share}%</b>. Landing pages average about 4% on the main button.</p>}
              {a.others?.length > 0 && (
                <div>
                  <div className="text-xs uppercase tracking-wide text-gray-500 mb-1">What else pulls the eye</div>
                  <table className="w-full"><tbody>
                    {a.others.map((o: any, i: number) => (
                      <tr key={i}><td className="py-0.5 pr-2 text-gray-300">{o.text}</td><td className="w-1/3"><div className="h-2 rounded bg-zinc-800"><div className="h-2 rounded bg-web3-purple" style={{ width: `${Math.min(100, o.share * 4)}%` }} /></div></td><td className="text-right text-white w-14">{o.share}%</td></tr>
                    ))}
                  </tbody></table>
                </div>
              )}
            </div>
          </div>
        ) : <p className="text-gray-400 text-sm">Your page blocked our attention capture, so this pack is judged from the page itself.</p>}
      </Section>

      <Section n="03" title="Web3 trust check" sub="What a careful visitor looks for before connecting a wallet or depositing.">
        {p.benchmark && (
          <p className="mb-4 text-sm text-gray-300">Your free report score is <b className="text-white">{p.benchmark.score}</b>. It beats <b className="text-white">{p.benchmark.beats} of {p.benchmark.of}</b> top DeFi homepages I ran through the same test (median {p.benchmark.median}; {p.benchmark.failed} of them failed the 5-second test). Highest: {p.benchmark.top?.join(", ")}.</p>
        )}
        <div className="divide-y divide-zinc-800">
          {p.trust?.map((t: any, i: number) => (
            <div key={i} className="grid gap-2 py-3 sm:grid-cols-[160px_80px_1fr]">
              <div className="font-semibold text-white">{t.check}</div><div><Chip s={t.status} /></div>
              <div className="text-sm"><p className="text-gray-400">{t.onPage}</p>{t.status !== "pass" && t.fix && <p className="text-gray-200 mt-1">Fix: {t.fix}</p>}</div>
            </div>
          ))}
        </div>
      </Section>

      <Section n="04" title={`${p.fixes?.length ?? 0} fixes, in the order I would ship them`} sub="Each one quotes your page and gives the text to paste.">
        <ol className="space-y-4">
          {p.fixes?.map((f: any, i: number) => (
            <li key={i} className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-4 break-inside-avoid">
              <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="font-bold text-white">{i + 1}. {f.title}</h3><span className="text-xs text-gray-500">{f.where}{f.effort ? ` · ${f.effort}` : ""}</span></div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 text-sm">
                <div><div className="text-xs uppercase tracking-wide text-gray-500 mb-1">On your page</div><p className="text-gray-300">{f.onPage}</p></div>
                <div><div className="flex items-center justify-between text-xs uppercase tracking-wide text-gray-500 mb-1"><span>Replace with</span><CopyBtn text={f.replaceWith} /></div><p className="text-white font-medium">{f.replaceWith}</p></div>
              </div>
              {f.why && <p className="mt-3 text-sm text-gray-400">Why: {f.why}</p>}
            </li>
          ))}
        </ol>
      </Section>

      <Section n="05" title="Three hero options" sub="Pick one, or mix the parts.">
        <div className="grid gap-4 lg:grid-cols-3">
          {p.heroRewrites?.map((h: any, i: number) => (
            <div key={i} className="rounded-lg border border-zinc-800 bg-web3-dark-deep p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-web3-orange mb-2">{h.angle}</div>
              <p className="text-lg font-bold text-white">{h.headline}</p><p className="mt-1 text-sm text-gray-300">{h.subhead}</p>
              <span className="mt-3 inline-block rounded bg-web3-orange px-3 py-1 text-sm font-semibold text-web3-dark">{h.cta}</span>
              <div className="mt-2"><CopyBtn text={`${h.headline}\n${h.subhead}\n${h.cta}`} /></div>
            </div>
          ))}
        </div>
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section n="06" title="Words a newcomer won't get">
          <table className="w-full text-sm"><tbody>{p.jargon?.map((j: any, i: number) => <tr key={i} className="border-b border-zinc-800 last:border-0"><td className="py-2 pr-3 font-semibold text-white align-top">{j.term}</td><td className="py-2 text-gray-300">{j.plain}</td></tr>)}</tbody></table>
        </Section>
        <Section n="07" title="Every big claim, checked">
          <div className="space-y-3 text-sm">{p.claims?.map((c: any, i: number) => <div key={i}><div className="flex items-start gap-2"><Chip s={c.status} /><span className="text-white">"{c.claim}"</span></div>{c.note && <p className="mt-1 text-gray-400">{c.note}</p>}</div>)}</div>
        </Section>
      </div>

      {p.sectionOrder?.length > 0 && (
        <Section n="08" title="The order of your homepage" sub={p.sectionOrderWhy}>
          <ol className="flex flex-wrap gap-2 text-sm">{p.sectionOrder.map((s: string, i: number) => <li key={i} className="rounded bg-zinc-800 px-3 py-1.5 text-gray-200"><span className="text-web3-orange font-semibold mr-1">{i + 1}</span>{s}</li>)}</ol>
        </Section>
      )}

      {order.reroast && (
        <Section title="30 days later" sub="The same page through the same test.">
          <p className="text-gray-200">Score {order.reroast.before} then, <b className="text-white">{order.reroast.after}</b> now.</p>
        </Section>
      )}
    </div>
  );
}

const ProRoast = () => {
  const { key = "" } = useParams();
  const [params] = useSearchParams();
  const admin = params.get("admin");
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["pro", key, admin],
    queryFn: async () => (await call({ action: "get", key, ...(admin ? { admin } : {}) })) as Order,
    // Poll while the order is moving, so the buyer and Gabriel see it change.
    refetchInterval: (query) => {
      const s = (query.state.data as Order | undefined)?.status;
      return s && ["pending_payment", "paid", "building"].includes(s) ? 8000 : false;
    },
  });
  const order = q.data;
  const refresh = () => qc.invalidateQueries({ queryKey: ["pro", key, admin] });
  const domain = domainOf(order?.url);
  const showPack = !!order?.pack && (order.delivered || order.admin);

  const steps = useMemo(() => {
    const s = order?.status ?? "";
    const idx = s === "pending_payment" ? 0 : s === "paid" || s === "building" ? 1 : s === "review" ? 2 : s === "delivered" ? 3 : 1;
    return ["Payment", "Building your pack", "Gabriel records your video", "In your inbox"].map((label, i) => ({ label, done: i < idx || s === "delivered", now: i === idx && s !== "delivered" }));
  }, [order?.status]);

  return (
    <div className="min-h-screen bg-web3-dark print:bg-white">
      <SEO title={`Pro Roast${domain ? `: ${domain}` : ""}`} description="Your Web3 ROAST Pro Roast." noIndex />
      <div className="mx-auto max-w-6xl px-4 py-10 space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <a href="/" className="text-sm font-semibold text-web3-orange">Web3 ROAST</a>
            <h1 className="text-3xl sm:text-4xl font-bold text-white mt-1">Pro Roast{domain ? <span className="text-gray-400">: {domain}</span> : null}</h1>
          </div>
          {showPack && <Button variant="outline" className="print:hidden" onClick={() => window.print()}><Printer className="h-4 w-4 mr-2" />Save as PDF</Button>}
        </header>

        {q.isLoading && <p className="text-gray-400">Loading your order...</p>}
        {q.error && <p className="text-gray-300">I could not find this order. Check the link in your email, or reply to that email and I will sort it out.</p>}

        {order?.admin && <AdminBar order={order} refresh={refresh} />}

        {order && !order.delivered && (
          <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
            <Section title={order.status === "pending_payment" ? "Confirming your payment..." : "Your Pro Roast is on its way"} sub={order.dueBy ? `In your inbox by ${due(order.dueBy)}, or your money back.` : undefined}>
              <ol className="space-y-3">
                {steps.map((st) => (
                  <li key={st.label} className="flex items-center gap-3">
                    <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${st.done ? "bg-green-500 text-web3-dark" : st.now ? "bg-web3-orange text-web3-dark animate-pulse" : "bg-zinc-800 text-gray-500"}`}>{st.done ? <Check className="h-4 w-4" /> : ""}</span>
                    <span className={st.done || st.now ? "text-white" : "text-gray-500"}>{st.label}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-5 text-sm text-gray-400">Three Web3 readers react to your page, an attention map shows where the eye goes, your trust signals are checked against 23 top DeFi homepages, and I record a 10-minute video over at least 5 fixes. I email you the link to this page when it is ready.</p>
            </Section>
            <Section title="Three quick questions" sub="They make the readers and the rewrites about your situation.">
              <Intake order={order} onSaved={refresh} />
            </Section>
          </div>
        )}

        {order && showPack && <PackView order={order} />}

        {order?.delivered && (
          <div className="print:hidden rounded-xl border border-web3-purple/30 bg-web3-gray p-6 text-sm text-gray-300">
            Questions about the pack? Reply to the email it came with; it comes to me. Want me to go further than the homepage? <a className="text-web3-purple underline" href="https://mangabeira.net/services/web3-growth-audit?utm_source=web3roast&utm_medium=pro_pack&utm_campaign=pro_to_audit" target="_blank" rel="noreferrer">See the Growth Audit</a>.
          </div>
        )}
      </div>
    </div>
  );
};

export default ProRoast;
