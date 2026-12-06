-- PLAYER STATS AND LEADERBOARDS. Run after survivor.sql, sponsors.sql and avatars.sql. Safe to run again.
--
-- Public read-only functions: season standings, all-time leaders and a player card.
-- They return usernames and game results only: never emails or account ids.
-- A Candle Standing pick stays hidden until its round locks, so nobody can copy an open call.

-- One row per settled Candle Standing pick (rounds that went up or down), with whether it was right.
create or replace function public._sv_scored()
returns table (user_id uuid, season_id int, round_date date, direction text, result text, ok boolean)
language sql stable security definer set search_path = public as $$
  select p.user_id, p.season_id, p.round_date, p.direction, r.result, p.direction = r.result
  from public.sv_picks p
  join public.sv_rounds r on r.season_id = p.season_id and r.round_date = p.round_date
  where r.result in ('up','down')
$$;

-- Per player: calls, right calls, current run of right calls and best run.
create or replace function public._sv_player_totals()
returns table (user_id uuid, calls bigint, right_calls bigint, streak bigint, best_streak bigint, seasons bigint, wins bigint)
language sql stable security definer set search_path = public as $$
  with s as (
    select user_id, round_date, ok,
           sum(case when ok then 0 else 1 end) over (partition by user_id order by round_date, season_id) as grp
    from public._sv_scored()
  ), runs as (
    select user_id, grp, count(*) filter (where ok) as run from s group by user_id, grp
  ), cur as (
    select user_id, count(*) filter (where ok) as streak from s
    where grp = (select max(grp) from s s2 where s2.user_id = s.user_id) group by user_id
  ), tot as (
    select user_id, count(*) as calls, count(*) filter (where ok) as right_calls from s group by user_id
  )
  select e.user_id,
         coalesce(t.calls, 0), coalesce(t.right_calls, 0), coalesce(c.streak, 0),
         coalesce((select max(run) from runs where runs.user_id = e.user_id), 0),
         count(distinct e.season_id),
         (select count(*) from public.contest_winners w where w.user_id = e.user_id and w.period_type = 'survivor')
  from public.sv_entries e
  left join tot t on t.user_id = e.user_id
  left join cur c on c.user_id = e.user_id
  group by e.user_id, t.calls, t.right_calls, c.streak
$$;
revoke all on function public._sv_scored() from public, anon, authenticated;
revoke all on function public._sv_player_totals() from public, anon, authenticated;

-- Standings for one season (the current one when p_season is null).
-- "called" says whether a player has made a call for the next round, never which way.
create or replace function public.lc_standings(p_season int default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare sid int; nxt date; v jsonb;
begin
  if p_season is null then
    select id into sid from public.sv_seasons order by id desc limit 1;
  else sid := p_season; end if;
  if sid is null then return '[]'::jsonb; end if;
  select public.sv_next_round(s) into nxt from public.sv_seasons s where s.id = sid;
  select coalesce(jsonb_agg(x order by x.alive desc, x.lives desc, x.right_calls desc, x.calls asc, x.username), '[]'::jsonb) into v
  from (
    select p.username, p.avatar, e.alive, e.lives, e.out_round, e.reentries,
           (select count(*) from public._sv_scored() q where q.user_id = e.user_id and q.season_id = sid) as calls,
           (select count(*) from public._sv_scored() q where q.user_id = e.user_id and q.season_id = sid and q.ok) as right_calls,
           (nxt is not null and exists (select 1 from public.sv_picks k where k.season_id = sid and k.user_id = e.user_id and k.round_date = nxt)) as called
    from public.sv_entries e join public.profiles p on p.id = e.user_id
    where e.season_id = sid
  ) x;
  return v;
end $$;

-- All-time leaders across Candle Standing and free play. The page sorts by whichever column you pick.
create or replace function public.lc_leaders()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select p.username, p.avatar, p.tokens, p.wins as fp_wins, p.losses as fp_losses,
           coalesce(t.seasons, 0) as seasons, coalesce(t.wins, 0) as lc_wins,
           coalesce(t.calls, 0) as calls, coalesce(t.right_calls, 0) as right_calls,
           coalesce(t.streak, 0) as streak, coalesce(t.best_streak, 0) as best_streak,
           p.created_at::date as joined
    from public.profiles p
    left join public._sv_player_totals() t on t.user_id = p.id
    where not exists (select 1 from public.admins a where a.user_id = p.id)
      and (t.user_id is not null or p.wins + p.losses > 0)
    order by coalesce(t.wins, 0) desc, coalesce(t.right_calls, 0) desc, p.tokens desc
    limit 500
  ) x
$$;

-- One player's public card.
create or replace function public.player_card(p_username text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare pr public.profiles; t record; cur public.sv_seasons; e public.sv_entries; rank_tokens bigint;
begin
  select * into pr from public.profiles where lower(username) = lower(p_username);
  if not found then return null; end if;
  select * into t from public._sv_player_totals() x where x.user_id = pr.id;
  select * into cur from public.sv_seasons order by id desc limit 1;
  select * into e from public.sv_entries where season_id = cur.id and user_id = pr.id;
  select count(*) + 1 into rank_tokens from public.profiles q
    where q.tokens > pr.tokens and not exists (select 1 from public.admins a where a.user_id = q.id);
  return jsonb_build_object(
    'username', pr.username,
    'avatar', pr.avatar,
    'items', (select count(*) from public.user_items u where u.user_id = pr.id),
    'joined', pr.created_at::date,
    'is_admin', exists (select 1 from public.admins a where a.user_id = pr.id),
    'last_call', jsonb_build_object(
      'seasons', coalesce(t.seasons, 0), 'wins', coalesce(t.wins, 0),
      'calls', coalesce(t.calls, 0), 'right_calls', coalesce(t.right_calls, 0),
      'streak', coalesce(t.streak, 0), 'best_streak', coalesce(t.best_streak, 0),
      'season', case when e.user_id is null then null else jsonb_build_object(
        'id', cur.id, 'alive', e.alive, 'lives', e.lives, 'out_round', e.out_round, 'reentries', e.reentries) end,
      -- locked and settled calls only; a call for a round that hasn't locked stays private
      'recent', coalesce((select jsonb_agg(jsonb_build_object('season', k.season_id, 'date', k.round_date, 'direction', k.direction, 'result', r.result) order by k.round_date desc)
        from (select * from public.sv_picks k where k.user_id = pr.id and public.sv_now() >= public.sv_lock(k.round_date) order by k.round_date desc limit 14) k
        left join public.sv_rounds r on r.season_id = k.season_id and r.round_date = k.round_date), '[]'::jsonb),
      'won', coalesce((select jsonb_agg(jsonb_build_object('season_start', w.period_start, 'prize', w.prize) order by w.period_start desc)
        from public.contest_winners w where w.user_id = pr.id and w.period_type = 'survivor'), '[]'::jsonb)),
    'free_play', jsonb_build_object(
      'tokens', pr.tokens, 'wins', pr.wins, 'losses', pr.losses, 'token_rank', rank_tokens,
      'month_wins', (select count(*) from public.contest_winners w where w.user_id = pr.id and w.period_type = 'month'),
      'recent', coalesce((select jsonb_agg(jsonb_build_object('symbol', d.symbol, 'direction', d.direction, 'minutes', d.duration_min, 'stake', d.stake, 'status', d.status, 'payout', d.payout, 'at', d.created_at) order by d.created_at desc)
        from (select * from public.predictions d where d.user_id = pr.id and d.status <> 'open' order by d.created_at desc limit 10) d), '[]'::jsonb))
  );
end $$;

revoke all on function public.lc_standings(int) from public;
revoke all on function public.lc_leaders() from public;
revoke all on function public.player_card(text) from public;
grant execute on function public.lc_standings(int) to anon, authenticated;
grant execute on function public.lc_leaders() to anon, authenticated;
grant execute on function public.player_card(text) to anon, authenticated;
