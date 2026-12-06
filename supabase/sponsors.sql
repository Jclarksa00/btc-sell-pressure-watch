-- Sponsor and ad slots, with view/click counts for sponsor reports. Run after survivor.sql. Safe to run again.
-- Edit ads from the Admin card on the site (or the ad_slots table). Every ad shows a "Sponsored" label.

create table if not exists public.ad_slots (
  slot text primary key,
  label text not null,
  sponsor text,
  headline text,
  body text,
  cta text,
  url text check (url is null or url ~ '^https://'),
  image_url text check (image_url is null or image_url ~ '^https://'),
  active boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.ad_slots (slot, label) values
  ('survivor_presenting', 'Candle Standing: presenting sponsor (top of the game)'),
  ('survivor_out', 'Candle Standing: shown when a player is knocked out'),
  ('share_card', 'Share cards: sponsor credit line'),
  ('leaderboard', 'Leaderboards: banner'),
  ('overview', 'Dashboard Overview: sponsor card')
on conflict (slot) do update set label = excluded.label;

create table if not exists public.ad_stats (
  slot text not null references public.ad_slots(slot) on delete cascade,
  day date not null,
  views bigint not null default 0,
  clicks bigint not null default 0,
  primary key (slot, day)
);
alter table public.ad_slots enable row level security;
alter table public.ad_stats enable row level security;
drop policy if exists "live ads are public" on public.ad_slots;
create policy "live ads are public" on public.ad_slots for select using (active);
revoke insert, update, delete on public.ad_slots from anon, authenticated;
grant select on public.ad_slots to anon, authenticated;
revoke all on public.ad_stats from anon, authenticated;

-- Count a view or click (anyone; one call per page view or click).
create or replace function public.ad_event(p_slot text, p_kind text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_kind not in ('view','click') then return; end if;
  if not exists (select 1 from public.ad_slots where slot = p_slot and active) then return; end if;
  insert into public.ad_stats (slot, day, views, clicks)
    values (p_slot, (now() at time zone 'utc')::date, (p_kind = 'view')::int, (p_kind = 'click')::int)
    on conflict (slot, day) do update set views = public.ad_stats.views + excluded.views, clicks = public.ad_stats.clicks + excluded.clicks;
end $$;

-- Admin: all slots (live or not) with the last N days of numbers.
create or replace function public.admin_ads(p_days int default 30)
returns table (slot text, label text, sponsor text, headline text, body text, cta text, url text, image_url text, active boolean, views bigint, clicks bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return query select a.slot, a.label, a.sponsor, a.headline, a.body, a.cta, a.url, a.image_url, a.active,
                      coalesce(sum(st.views), 0)::bigint, coalesce(sum(st.clicks), 0)::bigint
    from public.ad_slots a left join public.ad_stats st on st.slot = a.slot and st.day > (now() at time zone 'utc')::date - p_days
    group by a.slot order by a.slot;
end $$;

create or replace function public.admin_set_ad(p_slot text, p_sponsor text, p_headline text, p_body text, p_cta text, p_url text, p_image_url text, p_active boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if p_active and (coalesce(p_sponsor, '') = '' or coalesce(p_headline, '') = '') then raise exception 'A live ad needs a sponsor name and a headline'; end if;
  update public.ad_slots set sponsor = nullif(p_sponsor, ''), headline = nullif(p_headline, ''), body = nullif(p_body, ''), cta = nullif(p_cta, ''),
    url = nullif(p_url, ''), image_url = nullif(p_image_url, ''), active = p_active, updated_at = now()
  where slot = p_slot;
  if not found then raise exception 'Unknown slot'; end if;
end $$;

-- Admin: the current Candle Standing season's extra prize and presenting sponsor.
create or replace function public.admin_set_season_prize(p_prize_extra text, p_sponsor text) returns void
language plpgsql security definer set search_path = public as $$
declare s public.sv_seasons;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  s := public.sv_current();
  update public.sv_seasons set prize_extra = nullif(p_prize_extra, ''), sponsor = nullif(p_sponsor, '') where id = s.id;
end $$;

revoke execute on function public.ad_event(text, text), public.admin_ads(int), public.admin_set_ad(text, text, text, text, text, text, text, boolean),
  public.admin_set_season_prize(text, text) from public, anon, authenticated;
grant execute on function public.ad_event(text, text) to anon, authenticated;
grant execute on function public.admin_ads(int), public.admin_set_ad(text, text, text, text, text, text, text, boolean), public.admin_set_season_prize(text, text) to authenticated;
