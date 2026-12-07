-- PLAYER FIGURES. Run after stats.sql, then run stats.sql again (it shows figures on the boards). Safe to run again.
--
-- Every player gets a little figure. Items are cosmetic only: they never change lives, odds, tokens or prizes.
-- Items are free, earned from achievements, given by an admin (giveaways, sponsor prizes), or sold in the shop.
-- The shop sells looks only, so buying something can never improve anyone's chance at a prize.

alter table public.profiles add column if not exists avatar jsonb not null default '{"body":"b_mint","outfit":"o_tee"}'::jsonb;

create table if not exists public.items (
  id text primary key,
  slot text not null check (slot in ('body','outfit','hat','acc','aura','title')),
  name text not null,
  rarity text not null default 'common' check (rarity in ('common','rare','epic','legendary')),
  how text not null check (how in ('free','earn','shop','gift')),
  rule text,                -- how to earn it, shown to players
  price_cents int,          -- shop items only
  sort int not null default 0,
  active boolean not null default true
);
create table if not exists public.user_items (
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id text not null references public.items(id),
  source text not null check (source in ('earned','purchased','gift')),
  acquired_at timestamptz not null default now(),
  primary key (user_id, item_id)
);
alter table public.items enable row level security;
alter table public.user_items enable row level security;
drop policy if exists items_read on public.items;
create policy items_read on public.items for select using (active);
grant select on public.items to anon, authenticated;
revoke all on public.user_items from anon, authenticated;

insert into public.items (id, slot, name, rarity, how, rule, price_cents, sort) values
 ('b_mint','body','Mint','common','free',null,null,1),('b_sky','body','Sky','common','free',null,null,2),('b_sun','body','Sun','common','free',null,null,3),
 ('b_coral','body','Coral','common','free',null,null,4),('b_grape','body','Grape','common','free',null,null,5),('b_stone','body','Stone','common','free',null,null,6),
 ('o_tee','outfit','T-shirt','common','free',null,null,1),('o_hoodie','outfit','Hoodie','common','free',null,null,2),
 ('o_jersey','outfit','Candle Standing jersey','rare','earn','Join a Candle Standing season',null,3),
 ('o_suit','outfit','Whale suit','epic','earn','Hold 2,500 free-play tokens',null,4),
 ('o_astro','outfit','Astronaut suit','epic','shop',null,399,5),('o_tux','outfit','Tuxedo','rare','shop',null,299,6),
 ('h_party','hat','Party hat','common','earn','Make your first Candle Standing call',null,1),
 ('h_candle','hat','Launch candle','epic','earn','Join Season 1 before Dec 8, 2026, 7 PM ET',null,7),
 ('h_crown','hat','Crown','legendary','earn','Win a Candle Standing season',null,2),
 ('h_cap','hat','Trucker cap','rare','earn','Refer a friend who signs up',null,3),
 ('h_cowboy','hat','Cowboy hat','rare','shop',null,199,4),('h_wizard','hat','Wizard hat','epic','shop',null,299,5),('h_beanie','hat','Beanie','common','shop',null,99,6),
 ('a_shades','acc','Shades','rare','earn','3 right Candle Standing calls in a row',null,1),
 ('a_laser','acc','Laser eyes','epic','earn','5 right Candle Standing calls in a row',null,2),
 ('a_chain','acc','₿ chain','epic','earn','10 right Candle Standing calls',null,3),
 ('a_mono','acc','Monocle','rare','shop',null,199,4),
 ('u_green','aura','Green glow','rare','earn','Still standing at the end of a round you called',null,1),
 ('u_fire','aura','Phoenix fire','epic','earn','Use a second chance',null,2),
 ('u_gold','aura','Gold aura','legendary','earn','Win a monthly free-play prize',null,3),
 ('u_neon','aura','Neon aura','rare','shop',null,199,4),
 ('t_og','title','OG','rare','earn','Sign up before 2027',null,1),
 ('t_dayone','title','Day One','epic','earn','Join Season 1 before Dec 8, 2026, 7 PM ET',null,6),
 ('t_survivor','title','Survivor','epic','earn','Win a Candle Standing season',null,2),
 ('t_oracle','title','Oracle','epic','earn','5 right calls in a row',null,3),
 ('t_whale','title','Whale','rare','earn','Hold 2,500 free-play tokens',null,4),
 ('t_recruiter','title','Recruiter','rare','earn','Refer a friend who signs up',null,5)
on conflict (id) do update set slot = excluded.slot, name = excluded.name, rarity = excluded.rarity, how = excluded.how,
  rule = excluded.rule, price_cents = excluded.price_cents, sort = excluded.sort;

-- Grant every earned item a player qualifies for. Called by the page on load; cheap and idempotent.
create or replace function public.claim_items()
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); pr public.profiles; t record; got text[] := '{}'; it text;
begin
  if uid is null then return '[]'::jsonb; end if;
  select * into pr from public.profiles where id = uid;
  select * into t from public._sv_player_totals() x where x.user_id = uid;
  for it in
    select unnest(array[
      case when exists (select 1 from public.sv_entries where user_id = uid) then 'o_jersey' end,
      case when exists (select 1 from public.sv_picks where user_id = uid) then 'h_party' end,
      case when coalesce(t.wins,0) > 0 then 'h_crown' end,
      case when coalesce(t.wins,0) > 0 then 't_survivor' end,
      case when exists (select 1 from public.profiles r where r.referred_by = uid) then 'h_cap' end,
      case when exists (select 1 from public.profiles r where r.referred_by = uid) then 't_recruiter' end,
      case when coalesce(t.best_streak,0) >= 3 then 'a_shades' end,
      case when coalesce(t.best_streak,0) >= 5 then 'a_laser' end,
      case when coalesce(t.best_streak,0) >= 5 then 't_oracle' end,
      case when coalesce(t.right_calls,0) >= 10 then 'a_chain' end,
      case when exists (select 1 from public._sv_scored() q where q.user_id = uid and q.ok) then 'u_green' end,
      case when exists (select 1 from public.sv_entries where user_id = uid and reentries > 0) then 'u_fire' end,
      case when exists (select 1 from public.contest_winners w where w.user_id = uid and w.period_type = 'month') then 'u_gold' end,
      case when pr.tokens >= 2500 then 'o_suit' end,
      case when pr.tokens >= 2500 then 't_whale' end,
      case when pr.created_at < timestamptz '2027-01-01 00:00+00' then 't_og' end,
      case when exists (select 1 from public.sv_entries e where e.user_id = uid and e.season_id = 1 and e.active_since < timestamptz '2026-12-09 00:00+00') then 'h_candle' end,
      case when exists (select 1 from public.sv_entries e where e.user_id = uid and e.season_id = 1 and e.active_since < timestamptz '2026-12-09 00:00+00') then 't_dayone' end
    ])
  loop
    if it is not null and not exists (select 1 from public.user_items where user_id = uid and item_id = it) then
      insert into public.user_items (user_id, item_id, source) values (uid, it, 'earned') on conflict do nothing;
      got := got || it;
    end if;
  end loop;
  return to_jsonb(got);
end $$;

-- What I own (free items count as owned) and what I'm wearing.
create or replace function public.my_items()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'owned', coalesce((select jsonb_agg(i.id) from public.items i where i.active and (i.how = 'free'
                 or exists (select 1 from public.user_items u where u.user_id = auth.uid() and u.item_id = i.id))), '[]'::jsonb),
    'avatar', (select avatar from public.profiles where id = auth.uid()))
$$;

-- Put on a set of items. Only items you own; one per slot; body and outfit required.
create or replace function public.equip_avatar(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s text; v text; out jsonb := '{}'::jsonb;
begin
  if uid is null then raise exception 'Log in first'; end if;
  foreach s in array array['body','outfit','hat','acc','aura','title'] loop
    v := nullif(p->>s, '');
    if v is null then
      if s in ('body','outfit') then raise exception 'Pick a % first', s; end if;
      continue;
    end if;
    if not exists (select 1 from public.items i where i.id = v and i.slot = s and i.active
                   and (i.how = 'free' or exists (select 1 from public.user_items u where u.user_id = uid and u.item_id = v))) then
      raise exception 'You don''t own that item yet';
    end if;
    out := out || jsonb_build_object(s, v);
  end loop;
  update public.profiles set avatar = out where id = uid;
  return out;
end $$;

-- Admins can give items away: contest prizes, sponsor drops, support fixes.
create or replace function public.admin_grant_item(p_username text, p_item text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  select id into uid from public.profiles where lower(username) = lower(p_username);
  if uid is null then raise exception 'No player named %', p_username; end if;
  if not exists (select 1 from public.items where id = p_item) then raise exception 'No item %', p_item; end if;
  insert into public.user_items (user_id, item_id, source) values (uid, p_item, 'gift') on conflict do nothing;
end $$;

revoke all on function public.claim_items() from public;
revoke all on function public.my_items() from public;
revoke all on function public.equip_avatar(jsonb) from public;
revoke all on function public.admin_grant_item(text, text) from public;
grant execute on function public.claim_items() to authenticated;
grant execute on function public.my_items() to authenticated;
grant execute on function public.equip_avatar(jsonb) to authenticated;
grant execute on function public.admin_grant_item(text, text) to authenticated;
