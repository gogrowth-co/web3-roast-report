import { useCallback, useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, PenLine, Printer } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import SEO from "@/components/SEO";
import PackView from "@/components/pro/PackView";
import { usePackEditor } from "@/components/pro/usePackEditor";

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
  editedAt?: string | null; hasOriginal?: boolean;
}
type Editor = ReturnType<typeof usePackEditor>;
const EDITABLE = ["review", "delivered"];
const hhmm = (d?: Date) => (d ? d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "");

/** Where Gabriel's edits stand, in words. */
function SaveLine({ editor }: { editor: Editor }) {
  const s = editor.state;
  if (s.kind === "saving") return <span className="text-gray-300">Saving...</span>;
  if (s.kind === "error") return <span className="text-red-300">Couldn't save. <button type="button" className="underline min-h-[40px]" onClick={() => editor.retry()}>Retry</button></span>;
  if (editor.dirty) return <span className="text-gray-300">Unsaved changes...</span>;
  if (s.kind === "saved") return <span className="text-green-300">Saved {hhmm(s.at)}</span>;
  return <span className="text-gray-400">Every change saves by itself.</span>;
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

function AdminBar({ order, refresh, editor }: { order: Order; refresh: () => void; editor: Editor }) {
  const [loom, setLoom] = useState(order.loomUrl ?? "");
  const [note, setNote] = useState(order.note ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  const admin = new URLSearchParams(window.location.search).get("admin") ?? "";
  const run = async (action: string, extra: Record<string, unknown> = {}, confirmText?: string) => {
    if (action === "approve" && editor.dirty) { toast.error("Your edits are still saving. Wait for \"Saved\", then send."); return; }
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
      {EDITABLE.includes(order.status) && order.pack && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <Button onClick={editor.toggle} aria-pressed={editor.on} className={editor.on ? "bg-web3-orange text-web3-dark hover:bg-web3-orange/90" : "bg-white text-web3-dark hover:bg-white/90"}>
            <PenLine className="h-4 w-4 mr-2" />{editor.on ? "Done editing" : "Edit pack"}
          </Button>
          <SaveLine editor={editor} />
          {(order.editedAt || editor.draft) && <span className="rounded bg-web3-orange/15 px-2 py-1 text-xs font-semibold text-web3-orange">Edited{order.editedAt ? ` ${new Date(order.editedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : ""}</span>}
          {(order.hasOriginal || editor.state.kind === "saved") && (
            <button type="button" className="min-h-[40px] text-gray-300 underline hover:text-white" onClick={async () => {
              if (!window.confirm("Undo all my edits and go back to the pack as it was built? This cannot be undone.")) return;
              try { await editor.undoAll(); toast.success("Back to the pack as built."); refresh(); } catch (e) { toast.error(e instanceof Error ? e.message : "Could not undo"); }
            }}>Undo my edits</button>
          )}
        </div>
      )}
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
        {["review", "failed", "paid"].includes(order.status) && <Button variant="outline" disabled={!!busy} onClick={() => run("rebuild", {}, order.editedAt || editor.draft ? "Build the pack again? The current one is replaced and all your edits are thrown away." : "Build the pack again? The current one is replaced.")}>{busy === "rebuild" ? "Starting..." : "Rebuild pack"}</Button>}
        {!order.refunded && <Button variant="outline" className="border-red-500/50 text-red-300" disabled={!!busy} onClick={() => run("refund", {}, "Refund this order in full? The buyer gets an email.")}>{busy === "refund" ? "Refunding..." : "Refund in full"}</Button>}
      </div>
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
  const adminToken = admin ?? "";
  const savePack = useCallback(async (pack: any) => {
    const res = await call({ action: "save-pack", key, admin: adminToken, pack });
    // Keep the page's copy in step, so leaving edit mode shows what was saved.
    qc.setQueryData(["pro", key, admin], (old: Order | undefined) => (old ? { ...old, pack: { ...pack, editedAt: res?.editedAt }, editedAt: res?.editedAt ?? old.editedAt, hasOriginal: true } : old));
    return res;
  }, [key, adminToken, admin, qc]);
  const undoEdits = useCallback(async () => { await call({ action: "undo-edits", key, admin: adminToken }); }, [key, adminToken]);
  const editor = usePackEditor({ base: order?.pack, save: savePack, undo: undoEdits });
  const canEdit = !!order?.admin && EDITABLE.includes(order?.status ?? "");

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
            <h1 className="text-3xl sm:text-4xl font-bold text-white print:text-black mt-1 [overflow-wrap:anywhere]">Pro Roast{domain ? <span className="text-gray-400">: {domain}</span> : null}</h1>
          </div>
          {showPack && <Button variant="outline" className="print:hidden" onClick={() => window.print()}><Printer className="h-4 w-4 mr-2" />Save as PDF</Button>}
        </header>

        {q.isLoading && <p className="text-gray-400">Loading your order...</p>}
        {q.error && <p className="text-gray-300">I could not find this order. Check the link in your email, or reply to that email and I will sort it out.</p>}

        {order?.admin && <AdminBar order={order} refresh={refresh} editor={editor} />}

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

        {order && showPack && (
          <PackView order={order} domain={domain}
            pack={canEdit ? editor.draft ?? undefined : undefined}
            edit={canEdit && editor.on ? { on: true, change: editor.change } : undefined} />
        )}
        {canEdit && editor.on && (
          <div className="print:hidden fixed inset-x-0 z-40 border-t border-web3-orange/50 bg-[#071829]/95 px-4 py-2 backdrop-blur" style={{ bottom: "var(--consent-h, 0px)" }} role="status">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 text-sm">
              <span className="text-white"><b>Editing the pack.</b> <SaveLine editor={editor} /></span>
              <Button size="sm" onClick={editor.toggle} className="min-h-[40px] bg-web3-orange text-web3-dark hover:bg-web3-orange/90">Done editing</Button>
            </div>
          </div>
        )}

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
