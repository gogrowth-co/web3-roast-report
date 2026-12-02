// Pro Roast v1 offer rules (spec locked by Gabriel 2026-12-02:
// marketing/_handoffs/web3-roast-landing-2026-12-02/pro-roast-spec-v1.md).
export const PRO = {
  foundingPriceCents: 4900,
  priceCents: 9900,
  foundingOrders: 20, // the first 20 paid orders get the founding price
  weeklyCap: 5, // orders per week (Monday 00:00 UTC)
  deliveryHours: 48,
  warnAfterHours: 36, // alert Gabriel when a paid order is still not delivered
  reroastDays: 30,
  minFixes: 5,
} as const;

// deno-lint-ignore no-explicit-any
type Db = any;

/** Monday 00:00 UTC of the week containing d. */
export function weekStart(d = new Date()): Date {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dow = (x.getUTCDay() + 6) % 7; // Monday = 0
  x.setUTCDate(x.getUTCDate() - dow);
  return x;
}

export const randomHex = (bytes: number) =>
  Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, "0")).join("");

/** What the next buyer pays and whether this week still has room. */
export async function currentOffer(supabase: Db, now = new Date()) {
  const ws = weekStart(now);
  const { count: paidTotal } = await supabase.from("pro_roasts").select("id", { count: "exact", head: true }).not("paid_at", "is", null).gt("amount_cents", 0);
  const { count: paidThisWeek } = await supabase.from("pro_roasts").select("id", { count: "exact", head: true }).gte("paid_at", ws.toISOString()).gt("amount_cents", 0);
  // Open checkouts hold a seat for their 30 minutes, so a burst cannot oversell the week.
  const { count: openCheckouts } = await supabase.from("pro_roasts").select("id", { count: "exact", head: true })
    .eq("status", "pending_payment").gte("created_at", new Date(now.getTime() - 30 * 60_000).toISOString());
  const paid = paidTotal ?? 0;
  const taken = (paidThisWeek ?? 0) + (openCheckouts ?? 0);
  const founding = paid < PRO.foundingOrders;
  const next = new Date(ws.getTime() + 7 * 86_400_000);
  return {
    priceCents: founding ? PRO.foundingPriceCents : PRO.priceCents,
    founding,
    foundingLeft: Math.max(0, PRO.foundingOrders - paid),
    soldOut: taken >= PRO.weeklyCap,
    seatsLeft: Math.max(0, PRO.weeklyCap - taken),
    reopensAt: next.toISOString(),
  };
}
