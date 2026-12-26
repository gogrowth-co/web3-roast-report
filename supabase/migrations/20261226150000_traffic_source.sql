-- Every scan, lead, checkout and order readable by source (2026-12-26, paid-test readiness).
-- The source lives on the scan; leads and orders join to it. traffic says who scanned: outside, own (Gabriel's devices),
-- test (our labelled replays), bot, or unknown (before this date, or no source sent).
alter table public.anonymous_roasts
  add column if not exists source jsonb,
  add column if not exists traffic text not null default 'unknown';
alter table public.roasts
  add column if not exists source jsonb;
alter table public.pro_roasts
  add column if not exists source jsonb,
  add column if not exists traffic text not null default 'unknown';
do $$ begin
  alter table public.anonymous_roasts add constraint anonymous_roasts_traffic_check check (traffic in ('outside','own','test','bot','unknown'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.pro_roasts add constraint pro_roasts_traffic_check check (traffic in ('outside','own','test','bot','unknown'));
exception when duplicate_object then null; end $$;
do $$ begin
  -- a signed-in browser writes its own roasts row, so the size is capped here
  alter table public.roasts add constraint roasts_source_size check (source is null or pg_column_size(source) < 2000);
exception when duplicate_object then null; end $$;

-- One row per scan day and source. Leads, checkouts and orders are counted on the day of the scan they came from.
-- is_web3 is the scan's own judgement of the page: an outside scan of a page that is not Web3 is not a prospect.
create or replace view public.funnel_by_source with (security_invoker = true) as
with scans as (
  select a.id, a.created_at, a.status, a.source, a.traffic, (a.ai_analysis->>'isWeb3') = 'true' as is_web3
    from public.anonymous_roasts a
  union all
  -- signed-in scans; a claimed anonymous scan has no source here, so it is not counted twice
  select r.id, r.created_at, r.status, r.source, 'outside', (r.ai_analysis->>'isWeb3') = 'true'
    from public.roasts r where r.source is not null
), l as (
  select anonymous_roast_id as id, count(*) as n from public.roast_leads group by 1
), o as (
  select roast_id as id, count(*) as checkouts,
         count(*) filter (where paid_at is not null and amount_cents > 0) as paid,
         count(*) filter (where paid_at is not null and coalesce(amount_cents, 0) = 0) as free_tests,
         count(*) filter (where refunded_at is not null) as refunded,
         coalesce(sum(amount_cents) filter (where paid_at is not null and refunded_at is null), 0) as cents
    from public.pro_roasts group by 1
)
select (s.created_at at time zone 'America/Sao_Paulo')::date as day,
       coalesce(s.source->>'source', '(not recorded)') as source,
       coalesce(s.source->>'medium', '(not recorded)') as medium,
       coalesce(s.source->>'campaign', '') as campaign,
       coalesce(s.source->>'content', '') as content,
       s.traffic,
       count(*) as scans,
       count(*) filter (where s.status = 'completed') as reports,
       count(*) filter (where s.is_web3) as web3_scans,
       coalesce(sum(l.n), 0) as leads,
       coalesce(sum(o.checkouts), 0) as checkouts,
       coalesce(sum(o.paid), 0) as paid_orders,
       coalesce(sum(o.free_tests), 0) as free_test_orders,
       coalesce(sum(o.refunded), 0) as refunded,
       coalesce(sum(o.cents), 0) / 100.0 as revenue_usd
  from scans s left join l on l.id = s.id left join o on o.id = s.id
 group by 1, 2, 3, 4, 5, 6;
revoke all on public.funnel_by_source from anon, authenticated;
