-- SHARED DATA CACHE AND VISIT COUNTS. Run after prices.sql. Safe to run again.
--
-- 1. The top-100 Bitcoin rich list is fetched once a day by the database (pg_net) and shared with every visitor,
--    so visitors never hit Blockchair's rate limit themselves.
-- 2. Visit counts for sponsor reporting: one random browser id per visitor, no names, no IP addresses.

create table if not exists public.data_cache (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.data_cache enable row level security;
drop policy if exists data_cache_read on public.data_cache;
create policy data_cache_read on public.data_cache for select using (true);
grant select on public.data_cache to anon, authenticated;

create table if not exists public.data_requests (
  id bigint primary key,
  kind text not null,
  created_at timestamptz not null default now(),
  done boolean not null default false
);
alter table public.data_requests enable row level security;
revoke all on public.data_requests from anon, authenticated;

create or replace function public.refresh_rich() returns void
language plpgsql security definer set search_path = public as $$
declare req record; body jsonb; list jsonb;
begin
  -- read the newest finished reply
  select r.id, r.status_code, r.content into req
    from net._http_response r join public.data_requests q on q.id = r.id
    where q.kind = 'rich' and not q.done order by r.id desc limit 1;
  if found then
    update public.data_requests set done = true where kind = 'rich' and id <= req.id;
    if req.status_code = 200 then
      body := req.content::jsonb;
      select jsonb_agg(jsonb_build_object('a', x->>'address', 'bal', (x->>'balance')::numeric / 1e8))
        into list from jsonb_array_elements(body->'data') x;
      if jsonb_array_length(coalesce(list, '[]'::jsonb)) >= 50 then
        insert into public.data_cache (key, value, updated_at) values ('rich', list, now())
          on conflict (key) do update set value = excluded.value, updated_at = excluded.updated_at;
      end if;
    end if;
  end if;
  delete from public.data_requests where created_at < now() - interval '3 days';
  -- ask again when the list is a day old and nothing was asked in the last 2 hours
  if coalesce((select updated_at from public.data_cache where key = 'rich'), 'epoch') < now() - interval '22 hours'
     and not exists (select 1 from public.data_requests where kind = 'rich' and created_at > now() - interval '2 hours') then
    insert into public.data_requests (id, kind)
      select net.http_get(url := 'https://api.blockchair.com/bitcoin/addresses?s=balance(desc)&limit=100',
                          headers := '{"accept":"application/json"}'::jsonb, timeout_milliseconds := 15000), 'rich';
  end if;
end $$;
revoke execute on function public.refresh_rich() from public, anon, authenticated;
select cron.unschedule('refresh-rich') where exists (select 1 from cron.job where jobname = 'refresh-rich');
select cron.schedule('refresh-rich', '*/10 * * * *', 'select public.refresh_rich()');
select public.refresh_rich();

-- Visits: one row per browser per section per day.
create table if not exists public.page_views (
  day date not null default (now() at time zone 'utc')::date,
  vid text not null check (length(vid) between 8 and 64),
  section text not null check (length(section) <= 32),
  ref text check (length(ref) <= 100),
  primary key (day, vid, section)
);
alter table public.page_views enable row level security;
revoke all on public.page_views from anon, authenticated;

create or replace function public.track_view(p_vid text, p_section text, p_ref text default null)
returns void language sql security definer set search_path = public as $$
  insert into public.page_views (vid, section, ref)
  values (left(p_vid, 64), left(p_section, 32), nullif(left(coalesce(p_ref, ''), 100), ''))
  on conflict do nothing;
$$;
revoke all on function public.track_view(text, text, text) from public;
grant execute on function public.track_view(text, text, text) to anon, authenticated;

create or replace function public.admin_traffic(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return jsonb_build_object(
    'daily', coalesce((select jsonb_agg(x order by x.day desc) from (
        select day, count(distinct vid) as visitors, count(*) as views from public.page_views
        where day > current_date - p_days group by day) x), '[]'::jsonb),
    'visitors', (select count(distinct vid) from public.page_views where day > current_date - p_days),
    'sections', coalesce((select jsonb_agg(x order by x.visitors desc) from (
        select section, count(distinct vid) as visitors from public.page_views
        where day > current_date - p_days group by section) x), '[]'::jsonb),
    'referrers', coalesce((select jsonb_agg(x order by x.visitors desc) from (
        select ref, count(distinct vid) as visitors from public.page_views
        where day > current_date - p_days and ref is not null group by ref order by 2 desc limit 15) x), '[]'::jsonb));
end $$;
revoke all on function public.admin_traffic(int) from public;
grant execute on function public.admin_traffic(int) to authenticated;

delete from public.page_views where day < current_date - 400;

-- Every job reads its reply within a minute, so stored replies older than 15 minutes are never used again.
-- Without this, pg_net keeps hours of large replies and the database grows past the free plan's 0.5 GB.
select cron.schedule('net-cleanup', '*/5 * * * *', $$delete from net._http_response where created < now() - interval '15 minutes'$$);
