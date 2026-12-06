-- Weekly and monthly prize contests. Free to play: tokens can't be bought, so no purchase is ever involved.
-- Run after schema.sql and prices.sql. Safe to run again.
-- Periods are in UTC: weeks run Monday 00:00 to Sunday 23:59, months by calendar month.
-- Ranking: net tokens won on calls placed in the period (payout minus stake), at least 10 settled calls.
-- Ties: higher win rate, then whoever placed their last call first. Admins can't win.

-- No paid tokens: remove the purchase path if an earlier version created it.
drop function if exists public.credit_purchase(uuid, bigint, text, int);
drop table if exists public.purchases;

-- Stakes capped at 1,000 tokens per call (keeps one lucky all-in from deciding a contest).
alter table public.predictions drop constraint if exists predictions_stake_check;
alter table public.predictions add constraint predictions_stake_check check (stake between 10 and 1000) not valid;

create or replace function public.place_prediction(p_symbol text, p_direction text, p_stake bigint, p_minutes int) returns json
language plpgsql security definer set search_path = public as $$
declare p public.profiles; pr public.prices; open_n int; last_at timestamptz; rid bigint;
begin
  if auth.uid() is null then raise exception 'Log in first'; end if;
  if p_direction not in ('up','down') then raise exception 'Pick up or down'; end if;
  if p_minutes not in (60, 1440) then raise exception 'Pick 1 hour or 24 hours'; end if;
  if p_stake < 10 or p_stake > 1000 then raise exception 'Stake must be between 10 and 1,000 tokens'; end if;
  select x.* into pr from public.prices x join public.assets a on a.symbol = x.symbol
    where x.symbol = upper(p_symbol) and a.active;
  if not found then raise exception 'That coin is not open for predictions right now'; end if;
  if pr.updated_at < now() - interval '3 minutes' then raise exception 'Prices are updating. Try again in a minute.'; end if;
  select * into p from public.profiles where id = auth.uid() for update;
  if p.tokens < p_stake then raise exception 'Not enough tokens'; end if;
  select count(*) into open_n from public.predictions where user_id = p.id and status = 'open';
  if open_n >= 25 then raise exception 'You have 25 open calls. Wait for some to finish.'; end if;
  select max(created_at) into last_at from public.predictions where user_id = p.id;
  if last_at is not null and last_at > now() - interval '3 seconds' then raise exception 'Slow down a moment'; end if;
  update public.profiles set tokens = tokens - p_stake where id = p.id;
  insert into public.predictions (user_id, symbol, direction, stake, duration_min, entry_price, resolve_at)
    values (p.id, pr.symbol, p_direction, p_stake, p_minutes, pr.price, now() + make_interval(mins => p_minutes))
    returning id into rid;
  insert into public.token_ledger (user_id, delta, reason, ref) values (p.id, -p_stake, 'prediction stake', rid::text);
  return json_build_object('id', rid, 'entry_price', pr.price, 'tokens', p.tokens - p_stake);
end $$;

-- ---------- prizes (edit the amounts here) ----------
create table if not exists public.contest_prizes (
  period_type text not null check (period_type in ('week','month')),
  rank int not null,
  prize text not null,
  primary key (period_type, rank)
);
insert into public.contest_prizes values
  ('week', 1, '$25 gift card'), ('week', 2, '$15 gift card'), ('week', 3, '$10 gift card'),
  ('month', 1, '$50 gift card'), ('month', 2, '$30 gift card'), ('month', 3, '$20 gift card')
on conflict (period_type, rank) do update set prize = excluded.prize;
alter table public.contest_prizes enable row level security;
drop policy if exists "prizes are public" on public.contest_prizes;
create policy "prizes are public" on public.contest_prizes for select using (true);
revoke insert, update, delete on public.contest_prizes from anon, authenticated;
grant select on public.contest_prizes to anon, authenticated;

create table if not exists public.contest_winners (
  id bigint generated always as identity primary key,
  period_type text not null check (period_type in ('week','month')),
  period_start date not null,
  rank int not null,
  user_id uuid references public.profiles(id) on delete set null,
  username text not null,
  profit bigint not null,
  calls int not null,
  prize text not null,
  status text not null default 'pending' check (status in ('pending','contacted','paid','forfeited')),
  created_at timestamptz not null default now(),
  unique (period_type, period_start, rank)
);
alter table public.contest_winners enable row level security;
revoke all on public.contest_winners from anon, authenticated;

-- ---------- period math ----------
create or replace function public.period_bounds(p_type text, p_offset int default 0, out p_start timestamptz, out p_end timestamptz)
language plpgsql stable set search_path = public as $$
declare base timestamp;
begin
  if p_type = 'week' then
    base := date_trunc('week', now() at time zone 'utc') + make_interval(weeks => p_offset);
    p_start := base at time zone 'utc'; p_end := (base + interval '1 week') at time zone 'utc';
  elsif p_type = 'month' then
    base := date_trunc('month', now() at time zone 'utc') + make_interval(months => p_offset);
    p_start := base at time zone 'utc'; p_end := (base + interval '1 month') at time zone 'utc';
  else raise exception 'Period must be week or month';
  end if;
end $$;

-- Internal: every player's standing for a period (not callable by players; it includes user ids).
create or replace function public._contest_rows(p_type text, p_offset int default 0)
returns table (rank bigint, user_id uuid, username text, profit bigint, calls bigint, wins bigint, win_rate numeric, eligible boolean)
language sql stable security definer set search_path = public as $$
  with b as (select * from public.period_bounds(p_type, p_offset)),
  s as (
    select x.user_id,
           sum(x.payout - x.stake)::bigint as profit,
           count(*) as calls,
           count(*) filter (where x.status = 'won') as wins,
           count(*) filter (where x.status in ('won','lost')) as decided,
           max(x.created_at) as last_at
    from public.predictions x, b
    where x.created_at >= b.p_start and x.created_at < b.p_end and x.status <> 'open'
    group by x.user_id)
  select row_number() over (order by (s.calls >= 10 and a.user_id is null) desc, s.profit desc,
                                     (s.wins::numeric / nullif(s.decided, 0)) desc nulls last, s.last_at asc),
         s.user_id, p.username, s.profit, s.calls, s.wins,
         round(100.0 * s.wins / nullif(s.decided, 0), 1),
         (s.calls >= 10 and a.user_id is null)
  from s join public.profiles p on p.id = s.user_id
  left join public.admins a on a.user_id = s.user_id
$$;

-- Public leaderboard for a period (offset 0 = current, -1 = previous).
create or replace function public.contest_board(p_type text, p_offset int default 0)
returns table (rank bigint, username text, profit bigint, calls bigint, win_rate numeric, eligible boolean)
language sql stable security definer set search_path = public as $$
  select rank, username, profit, calls, win_rate, eligible from public._contest_rows(p_type, p_offset) order by rank limit 50
$$;

-- The signed-in player's own standing.
create or replace function public.my_contest(p_type text)
returns json language sql stable security definer set search_path = public as $$
  select coalesce((select json_build_object('rank', rank, 'profit', profit, 'calls', calls, 'win_rate', win_rate, 'eligible', eligible)
                   from public._contest_rows(p_type, 0) where user_id = auth.uid()),
                  json_build_object('rank', null, 'profit', 0, 'calls', 0, 'win_rate', null, 'eligible', false))
$$;

-- Lock in winners for finished periods (runs hourly; does nothing once a period is recorded).
create or replace function public.finalize_contests() returns int
language plpgsql security definer set search_path = public as $$
declare t text; b record; n int := 0; k int;
begin
  foreach t in array array['week','month'] loop
    select * into b from public.period_bounds(t, -1);
    if not exists (select 1 from public.contest_winners where period_type = t and period_start = (b.p_start at time zone 'utc')::date) then
      insert into public.contest_winners (period_type, period_start, rank, user_id, username, profit, calls, prize)
        select t, (b.p_start at time zone 'utc')::date, r.rank, r.user_id, r.username, r.profit, r.calls, cp.prize
        from public._contest_rows(t, -1) r
        join public.contest_prizes cp on cp.period_type = t and cp.rank = r.rank
        where r.eligible and r.profit > 0
        order by r.rank;
      get diagnostics k = row_count; n := n + k;
    end if;
  end loop;
  return n;
end $$;

-- Recent winners, public (no emails or ids).
create or replace function public.get_winners()
returns table (period_type text, period_start date, rank int, username text, profit bigint, prize text)
language sql stable security definer set search_path = public as $$
  select period_type, period_start, rank, username, profit, prize from public.contest_winners
  order by period_start desc, period_type, rank limit 30
$$;

-- Admin: winners with contact email, and marking prizes sent.
create or replace function public.admin_winners()
returns table (id bigint, period_type text, period_start date, rank int, username text, email text, profit bigint, calls int, prize text, status text)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return query select w.id, w.period_type, w.period_start, w.rank, w.username, u.email::text, w.profit, w.calls, w.prize, w.status
    from public.contest_winners w left join auth.users u on u.id = w.user_id
    order by w.period_start desc, w.period_type, w.rank limit 100;
end $$;

create or replace function public.admin_set_winner_status(p_id bigint, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if p_status not in ('pending','contacted','paid','forfeited') then raise exception 'Unknown status'; end if;
  update public.contest_winners set status = p_status where id = p_id;
end $$;

create or replace function public.admin_stats() returns json
language plpgsql security definer set search_path = public, auth stable as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return json_build_object(
    'players', (select count(*) from public.profiles),
    'new_24h', (select count(*) from auth.users where created_at > now() - interval '24 hours'),
    'active_24h', (select count(*) from auth.users where last_sign_in_at > now() - interval '24 hours'),
    'open_calls', (select count(*) from public.predictions where status = 'open'),
    'calls_24h', (select count(*) from public.predictions where created_at > now() - interval '24 hours'),
    'tokens_in_play', (select coalesce(sum(tokens), 0) from public.profiles),
    'prizes_pending', (select count(*) from public.contest_winners where status in ('pending','contacted')));
end $$;

revoke execute on function public.period_bounds(text, int), public._contest_rows(text, int), public.contest_board(text, int),
  public.my_contest(text), public.finalize_contests(), public.get_winners(), public.admin_winners(),
  public.admin_set_winner_status(bigint, text), public.admin_stats(), public.place_prediction(text, text, bigint, int) from public, anon, authenticated;
grant execute on function public.contest_board(text, int), public.get_winners() to anon, authenticated;
grant execute on function public.my_contest(text), public.admin_winners(), public.admin_set_winner_status(bigint, text),
  public.admin_stats(), public.place_prediction(text, text, bigint, int) to authenticated;

select cron.unschedule('finalize-contests') where exists (select 1 from cron.job where jobname = 'finalize-contests');
select cron.schedule('finalize-contests', '7 * * * *', 'select public.finalize_contests()');
