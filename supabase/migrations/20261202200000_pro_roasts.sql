-- Pro Roast v1 (spec locked by Gabriel 2026-12-02: marketing/_handoffs/web3-roast-landing-2026-12-02/pro-roast-spec-v1.md).
-- One row per Pro Roast order, created at checkout (pending_payment) so the
-- thank-you page can save the intake before or after Stripe's webhook lands.
-- Service role only: the browser reaches it through the pro-roast function.
create table if not exists public.pro_roasts (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,            -- public, unguessable: /pro/<key>
  admin_token text not null,           -- only in Gabriel's alert emails
  session_id text not null unique,     -- Stripe checkout session
  roast_id uuid,                       -- the free report it was bought from
  url text,
  email text,
  status text not null default 'pending_payment'
    check (status in ('pending_payment','paid','building','review','delivered','refunded','failed')),
  amount_cents integer,
  founding boolean not null default true,
  intake jsonb,
  heatmap jsonb,                       -- Attention Engine result (VPS worker)
  pack jsonb,                          -- personas, trust audit, fixes
  loom_url text,
  attempts integer not null default 0,
  error text,
  paid_at timestamptz,
  deadline_at timestamptz,
  pack_ready_at timestamptz,
  warned_at timestamptz,
  delivered_at timestamptz,
  refunded_at timestamptz,
  refund_reason text,
  reroast_due_at timestamptz,
  reroast_done_at timestamptz,
  reroast jsonb,
  created_at timestamptz not null default now()
);
create index if not exists pro_roasts_status_idx on public.pro_roasts (status);
create index if not exists pro_roasts_paid_at_idx on public.pro_roasts (paid_at);
alter table public.pro_roasts enable row level security;
revoke all on public.pro_roasts from anon, authenticated;

-- Heatmaps and screenshots for the pack page. Public read by unguessable path.
insert into storage.buckets (id, name, public)
values ('pro-roast', 'pro-roast', true)
on conflict (id) do nothing;

alter table public.pro_roasts
  add column if not exists payment_intent text,       -- for refunds
  add column if not exists note text,                 -- Gabriel's line on top of the pack
  add column if not exists intake_at timestamptz,
  add column if not exists build_started_at timestamptz;

-- Sweep every 10 minutes (build fallback, 36 h warning, 48 h auto refund,
-- day-30 re-roast). The secret lives in the vault, never in this file.
create extension if not exists pg_cron;
-- select cron.schedule('pro-roast-sweep', '*/10 * * * *', $job$
--   select net.http_post(url := 'https://qdttapddgbzmmxhbmbfl.supabase.co/functions/v1/pro-roast',
--     headers := jsonb_build_object('Content-Type','application/json','x-pro-secret',(select decrypted_secret from vault.decrypted_secrets where name='pro_roast_internal_secret')),
--     body := '{"action":"sweep"}'::jsonb, timeout_milliseconds := 120000);
-- $job$);   (applied 2026-12-02 through the Management API)

-- Gabriel edits the pack before sending (2026-12-02): the built pack is kept
-- once as pack_original so his edits can be undone.
alter table public.pro_roasts
  add column if not exists pack_original jsonb,
  add column if not exists edited_at timestamptz;
