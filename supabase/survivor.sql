-- LAST CALL: daily Bitcoin survivor. Free to enter. Run after schema.sql, prices.sql and contests.sql. Safe to run again.
--
-- Seasons last up to 14 days (first season starts Dec 7, 2026); the next season starts the day after one ends. All times UTC.
-- Each day is a round: call whether BTC closes the day (next 00:00 UTC) higher or lower than it opened (00:00 UTC).
-- Calls lock at 00:00 UTC when the round starts. A wrong or missing call costs a life; no lives left = out.
-- Entry and the one free second chance are open until round 3 locks (the first two days).
-- Inviting friends: each friend who joins the season gives you +1 life (max 2 per season).
-- If every remaining player would be knocked out in the same round, nobody is.
-- With at least 10 entrants, the season ends as soon as 3 or fewer remain (from round 3 on) and they split the pot.
-- Otherwise it runs all 14 rounds; if more than 3 are left (or fewer than 10 entered), the pot rolls into the next season.

-- ---------- settings ----------
insert into public.app_settings values ('survivor_seed_cents', '10000') on conflict (key) do nothing;   -- $100 added each season
insert into public.app_settings values ('survivor_min_entrants', '10') on conflict (key) do nothing;

-- The weekly profit contest's budget moves into the Survivor pot; the monthly contest stays.
delete from public.contest_prizes where period_type = 'week';
alter table public.contest_winners drop constraint if exists contest_winners_period_type_check;
alter table public.contest_winners add constraint contest_winners_period_type_check check (period_type in ('week','month','survivor'));

alter table public.profiles add column if not exists referred_by uuid references public.profiles(id) on delete set null;

-- ---------- tables ----------
create table if not exists public.sv_seasons (
  id int primary key,                          -- season number
  starts_on date not null unique,
  ends_on date not null,
  pot_cents bigint not null,
  status text not null default 'open' check (status in ('open','paid','rolled')),
  carry_cents bigint not null default 0,
  finished_at timestamptz
);
alter table public.sv_seasons add column if not exists carry_cents bigint not null default 0;
alter table public.sv_seasons add column if not exists prize_extra text;     -- e.g. 'plus a week in Cancun (ARV $1,800)'
alter table public.sv_seasons add column if not exists sponsor text;         -- e.g. 'Sunset Travel Club'
create table if not exists public.sv_entries (
  season_id int not null references public.sv_seasons(id),
  user_id uuid not null references public.profiles(id) on delete cascade,
  lives int not null default 1,
  alive boolean not null default true,
  active_since timestamptz not null default now(),
  reentries int not null default 0,
  bonus_lives int not null default 0,
  out_round date,
  created_at timestamptz not null default now(),
  primary key (season_id, user_id)
);
create table if not exists public.sv_picks (
  season_id int not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  round_date date not null,
  direction text not null check (direction in ('up','down')),
  picked_at timestamptz not null default now(),
  primary key (season_id, user_id, round_date)
);
create table if not exists public.sv_rounds (
  season_id int not null references public.sv_seasons(id),
  round_date date not null,
  open_price numeric,
  close_price numeric,
  result text not null check (result in ('up','down','flat','void')),
  players int not null default 0,
  lost_life int not null default 0,
  knocked_out int not null default 0,
  forgiven boolean not null default false,
  settled_at timestamptz not null default now(),
  primary key (season_id, round_date)
);
alter table public.sv_seasons enable row level security;
alter table public.sv_entries enable row level security;
alter table public.sv_picks enable row level security;
alter table public.sv_rounds enable row level security;
revoke all on public.sv_seasons, public.sv_entries, public.sv_picks, public.sv_rounds from anon, authenticated;

-- ---------- clock and season math ----------
drop function if exists public.sv_ensure(int);
drop function if exists public.sv_season_for(date);
create or replace function public.sv_now() returns timestamptz language sql stable as $$
  select coalesce(nullif(current_setting('sv.now', true), '')::timestamptz, now())
$$;
create or replace function public.sv_today() returns date language sql stable as $$ select (public.sv_now() at time zone 'utc')::date $$;
create or replace function public.sv_lock(d date) returns timestamptz language sql immutable as $$ select (d::timestamp) at time zone 'utc' $$;

-- The season people can play: the latest one, or a fresh one starting the day after the latest finished.
create or replace function public.sv_current() returns public.sv_seasons
language plpgsql security definer set search_path = public as $$
declare s public.sv_seasons; seed bigint; st date;
begin
  seed := coalesce((select value::bigint from public.app_settings where key = 'survivor_seed_cents'), 10000);
  select * into s from public.sv_seasons order by id desc limit 1;
  if not found then
    insert into public.sv_seasons (id, starts_on, ends_on, pot_cents) values (1, date '2026-12-07', date '2026-12-20', seed)
      on conflict (id) do nothing;
    select * into s from public.sv_seasons where id = 1;
    return s;
  end if;
  if s.status = 'open' then return s; end if;
  st := greatest((s.finished_at at time zone 'utc')::date + 1, public.sv_today() + 1);
  insert into public.sv_seasons (id, starts_on, ends_on, pot_cents) values (s.id + 1, st, st + 13, seed + s.carry_cents)
    on conflict (id) do nothing;
  select * into s from public.sv_seasons where id = s.id + 1;
  return s;
end $$;

-- Next round to call: tomorrow's (or the season's first round before it starts).
create or replace function public.sv_next_round(s public.sv_seasons) returns date language sql stable as $$
  select case when public.sv_today() < s.starts_on then s.starts_on
              when public.sv_today() + 1 <= s.ends_on then public.sv_today() + 1
              else null end
$$;

-- Entry and second chances stay open until round 3 locks.
create or replace function public.sv_entry_open(s public.sv_seasons) returns boolean language sql stable as $$
  select public.sv_now() < public.sv_lock(s.starts_on + 2)
$$;

-- ---------- player actions ----------
create or replace function public.survivor_pick(p_direction text) returns json
language plpgsql security definer set search_path = public as $$
declare s public.sv_seasons; r date; e public.sv_entries; ref uuid; joined boolean := false;
begin
  if auth.uid() is null then raise exception 'Log in first'; end if;
  if exists (select 1 from public.admins where user_id = auth.uid()) then raise exception 'Admins can''t enter Candle Standing'; end if;
  if p_direction not in ('up','down') then raise exception 'Pick up or down'; end if;
  s := public.sv_current();
  if s.status <> 'open' then raise exception 'This season has ended. The next one opens shortly.'; end if;
  r := public.sv_next_round(s);
  if r is null then raise exception 'This season''s last round is locked. A new season starts right after it ends.'; end if;
  select * into e from public.sv_entries where season_id = s.id and user_id = auth.uid() for update;
  if not found then
    if not public.sv_entry_open(s) then raise exception 'Entry for this season closed after day 2. Next season starts %', s.ends_on + 1; end if;
    insert into public.sv_entries (season_id, user_id, active_since) values (s.id, auth.uid(), public.sv_now()) returning * into e;
    joined := true;
    select referred_by into ref from public.profiles where id = auth.uid();
    if ref is not null then
      update public.sv_entries set lives = lives + 1, bonus_lives = bonus_lives + 1
        where season_id = s.id and user_id = ref and alive and bonus_lives < 2;
    end if;
  end if;
  if not e.alive then raise exception 'You''re out this season%', case when e.reentries = 0 and public.sv_entry_open(s) then '. Use your free second chance to get back in.' else '.' end; end if;
  insert into public.sv_picks (season_id, user_id, round_date, direction) values (s.id, auth.uid(), r, p_direction)
    on conflict (season_id, user_id, round_date) do update set direction = excluded.direction, picked_at = public.sv_now();
  return json_build_object('round', r, 'direction', p_direction, 'joined', joined, 'locks_at', public.sv_lock(r));
end $$;

create or replace function public.survivor_second_chance() returns json
language plpgsql security definer set search_path = public as $$
declare s public.sv_seasons; e public.sv_entries;
begin
  if auth.uid() is null then raise exception 'Log in first'; end if;
  s := public.sv_current();
  select * into e from public.sv_entries where season_id = s.id and user_id = auth.uid() for update;
  if not found then raise exception 'You haven''t entered this season yet'; end if;
  if e.alive then raise exception 'You''re still in'; end if;
  if e.reentries > 0 then raise exception 'You''ve already used your second chance this season'; end if;
  if not public.sv_entry_open(s) then raise exception 'Second chances close after day 2'; end if;
  update public.sv_entries set alive = true, lives = 1, reentries = 1, out_round = null, active_since = public.sv_now()
    where season_id = s.id and user_id = auth.uid();
  return json_build_object('ok', true);
end $$;

create or replace function public.set_referrer(p_username text) returns boolean
language plpgsql security definer set search_path = public as $$
declare me public.profiles; ref uuid;
begin
  if auth.uid() is null then return false; end if;
  select * into me from public.profiles where id = auth.uid();
  if me.referred_by is not null or me.created_at < now() - interval '7 days' then return false; end if;
  select id into ref from public.profiles where lower(username) = lower(p_username) and id <> auth.uid();
  if ref is null then return false; end if;
  update public.profiles set referred_by = ref where id = auth.uid();
  return true;
end $$;

-- ---------- settlement (runs every few minutes) ----------
create or replace function public.sv_price_at(t timestamptz) returns numeric language sql stable security definer set search_path = public as $$
  select price from public.price_history where symbol = 'BTC' and at >= t and at < t + interval '30 minutes' order by at limit 1
$$;

create or replace function public.sv_finish(s public.sv_seasons) returns void
language plpgsql security definer set search_path = public as $$
declare alive_n int; entrants int; min_n int; share bigint; w record; k int := 0;
begin
  select count(*) into entrants from public.sv_entries where season_id = s.id;
  select count(*) into alive_n from public.sv_entries where season_id = s.id and alive;
  min_n := coalesce((select value::int from public.app_settings where key = 'survivor_min_entrants'), 10);
  if alive_n between 1 and 3 and entrants >= min_n then
    share := s.pot_cents / alive_n;
    for w in select e.user_id, p.username, e.lives from public.sv_entries e join public.profiles p on p.id = e.user_id
             where e.season_id = s.id and e.alive order by e.lives desc, p.username loop
      k := k + 1;
      insert into public.contest_winners (period_type, period_start, rank, user_id, username, profit, calls, prize)
        values ('survivor', s.starts_on, k, w.user_id, w.username,
                (select count(*) from public.sv_rounds where season_id = s.id),
                (select count(*) from public.sv_picks where season_id = s.id and user_id = w.user_id),
                '$' || to_char(share / 100.0, 'FM999990.00') || ' (Candle Standing season ' || s.id ||
                case when alive_n > 1 then ', pot split ' || alive_n || ' ways)' else ')' end)
        on conflict (period_type, period_start, rank) do nothing;
    end loop;
    update public.sv_seasons set status = 'paid', finished_at = public.sv_now() where id = s.id;
  else
    update public.sv_seasons set status = 'rolled', carry_cents = s.pot_cents, finished_at = public.sv_now() where id = s.id;
  end if;
end $$;

create or replace function public.survivor_tick() returns int
language plpgsql security definer set search_path = public as $$
declare s public.sv_seasons; d date; op numeric; cl numeric; res text; cand int; losers int; forgive boolean; ko int; n int := 0; alive_n int; entrants int; min_n int;
begin
  perform public.sv_current();
  create temp table if not exists sv_tmp (user_id uuid primary key, lose boolean) on commit drop;
  min_n := coalesce((select value::int from public.app_settings where key = 'survivor_min_entrants'), 10);
  for s in select * from public.sv_seasons where status = 'open' order by id loop
    d := s.starts_on;
    while d <= s.ends_on and public.sv_now() >= public.sv_lock(d + 1) + interval '1 minute' loop
      if not exists (select 1 from public.sv_rounds where season_id = s.id and round_date = d) then
        op := public.sv_price_at(public.sv_lock(d));
        cl := public.sv_price_at(public.sv_lock(d + 1));
        if op is null or cl is null then
          exit when public.sv_now() < public.sv_lock(d + 1) + interval '30 minutes';   -- wait for prices
          res := 'void';
        elsif abs(cl / op - 1) < 0.0001 then res := 'flat';
        elsif cl > op then res := 'up';
        else res := 'down';
        end if;
        -- players in the game when this round locked
        truncate sv_tmp;
        insert into sv_tmp
          select e.user_id,
                 case when res = 'void' then false
                      when pk.direction is null then true
                      when res = 'flat' then false
                      else pk.direction <> res end
          from public.sv_entries e
          left join public.sv_picks pk on pk.season_id = e.season_id and pk.user_id = e.user_id and pk.round_date = d
          where e.season_id = s.id and e.alive and e.active_since < public.sv_lock(d);
        select count(*), count(*) filter (where lose) into cand, losers from sv_tmp;
        forgive := cand > 0 and losers = cand;
        ko := 0;
        if not forgive and losers > 0 then
          update public.sv_entries e set lives = e.lives - 1 from sv_tmp t
            where e.season_id = s.id and e.user_id = t.user_id and t.lose;
          update public.sv_entries set alive = false, out_round = d where season_id = s.id and alive and lives <= 0;
          get diagnostics ko = row_count;
        end if;
        insert into public.sv_rounds (season_id, round_date, open_price, close_price, result, players, lost_life, knocked_out, forgiven)
          values (s.id, d, op, cl, res, cand, case when forgive then 0 else losers end, ko, forgive);
        n := n + 1;
        select count(*), count(*) filter (where alive) into entrants, alive_n from public.sv_entries where season_id = s.id;
        if d = s.ends_on or (d >= s.starts_on + 2 and alive_n between 1 and 3 and entrants >= min_n) then
          perform public.sv_finish(s);
          exit;
        end if;
      end if;
      d := d + 1;
    end loop;
  end loop;
  perform public.sv_current();   -- open the next season straight away if one just ended
  return n;
end $$;

-- ---------- what the page shows ----------
create or replace function public.survivor_state() returns json
language plpgsql security definer set search_path = public as $$
declare s public.sv_seasons; r date; me uuid := auth.uid(); e public.sv_entries; res json;
begin
  s := public.sv_current();
  r := public.sv_next_round(s);
  select * into e from public.sv_entries where season_id = s.id and user_id = me;
  select json_build_object(
    'season', json_build_object('id', s.id, 'starts_on', s.starts_on, 'ends_on', s.ends_on, 'pot_cents', s.pot_cents, 'status', s.status,
                                'prize_extra', s.prize_extra, 'sponsor', s.sponsor,
                                'day', greatest(0, public.sv_today() - s.starts_on + 1), 'entry_open', public.sv_entry_open(s),
                                'next_round', r, 'locks_at', case when r is null then null else public.sv_lock(r) end,
                                'entry_closes_at', public.sv_lock(s.starts_on + 2)),
    'now', public.sv_now(),
    'entrants', (select count(*) from public.sv_entries where season_id = s.id),
    'alive', (select count(*) from public.sv_entries where season_id = s.id and alive),
    'min_entrants', coalesce((select value::int from public.app_settings where key = 'survivor_min_entrants'), 10),
    'crowd', json_build_object(
      'up', (select count(*) from public.sv_picks p join public.sv_entries x on x.season_id = p.season_id and x.user_id = p.user_id and x.alive
             where p.season_id = s.id and p.round_date = r and p.direction = 'up'),
      'down', (select count(*) from public.sv_picks p join public.sv_entries x on x.season_id = p.season_id and x.user_id = p.user_id and x.alive
               where p.season_id = s.id and p.round_date = r and p.direction = 'down')),
    'rounds', coalesce((select json_agg(json_build_object('date', round_date, 'result', result, 'open', open_price, 'close', close_price,
                                                         'players', players, 'knocked_out', knocked_out, 'forgiven', forgiven) order by round_date)
                        from public.sv_rounds where season_id = s.id), '[]'::json),
    'me', case when me is null then null else json_build_object(
      'entered', e.user_id is not null, 'alive', coalesce(e.alive, false), 'lives', coalesce(e.lives, 0),
      'bonus_lives', coalesce(e.bonus_lives, 0), 'reentries', coalesce(e.reentries, 0), 'out_round', e.out_round,
      'can_second_chance', e.user_id is not null and not e.alive and e.reentries = 0 and public.sv_entry_open(s),
      'next_pick', (select direction from public.sv_picks where season_id = s.id and user_id = me and round_date = r),
      'picks', coalesce((select json_agg(json_build_object('date', round_date, 'direction', direction) order by round_date)
                         from public.sv_picks where season_id = s.id and user_id = me), '[]'::json),
      'friends', (select count(*) from public.profiles where referred_by = me),
      'is_admin', exists (select 1 from public.admins where user_id = me)) end,
    'history', coalesce((select json_agg(json_build_object('id', id, 'starts_on', starts_on, 'pot_cents', pot_cents, 'status', status, 'prize_extra', prize_extra) order by id desc)
                         from (select * from public.sv_seasons where id < s.id order by id desc limit 6) h), '[]'::json)
  ) into res;
  return res;
end $$;

-- ---------- permissions and schedule ----------
revoke execute on function public.sv_now(), public.sv_today(), public.sv_lock(date),
  public.sv_current(), public.sv_next_round(public.sv_seasons), public.sv_entry_open(public.sv_seasons), public.survivor_pick(text),
  public.survivor_second_chance(), public.set_referrer(text), public.sv_price_at(timestamptz), public.sv_finish(public.sv_seasons),
  public.survivor_tick(), public.survivor_state() from public, anon, authenticated;
grant execute on function public.survivor_state() to anon, authenticated;
grant execute on function public.survivor_pick(text), public.survivor_second_chance(), public.set_referrer(text) to authenticated;

select cron.unschedule('survivor-tick') where exists (select 1 from cron.job where jobname = 'survivor-tick');
select cron.schedule('survivor-tick', '*/5 * * * *', 'select public.survivor_tick()');
select public.survivor_tick();
