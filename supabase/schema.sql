-- BTC Watch prediction game: database schema.
-- Play money only: tokens cannot be cashed out, traded or redeemed.
-- Paste this whole file into Supabase > SQL Editor and click Run. Safe to run again.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- ---------- tables ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null check (char_length(username) between 3 and 20 and username ~ '^[A-Za-z0-9_]+$'),
  tokens bigint not null default 1000 check (tokens >= 0),
  streak int not null default 0,
  last_daily date,
  wins int not null default 0,
  losses int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.assets (
  symbol text primary key,
  name text not null,
  cg_id text not null,
  rank int,
  active boolean not null default true
);

create table if not exists public.prices (
  symbol text primary key references public.assets(symbol) on delete cascade,
  price numeric not null,
  change_24h numeric,
  updated_at timestamptz not null default now()
);

create table if not exists public.price_history (
  symbol text not null,
  price numeric not null,
  at timestamptz not null default now(),
  primary key (symbol, at)
);

create table if not exists public.predictions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  symbol text not null,
  direction text not null check (direction in ('up','down')),
  stake bigint not null check (stake between 10 and 100000),
  duration_min int not null check (duration_min in (60, 1440)),
  entry_price numeric not null,
  created_at timestamptz not null default now(),
  resolve_at timestamptz not null,
  exit_price numeric,
  status text not null default 'open' check (status in ('open','won','lost','push','void')),
  payout bigint not null default 0
);
create index if not exists predictions_open_idx on public.predictions (status, resolve_at);
create index if not exists predictions_user_idx on public.predictions (user_id, created_at desc);

create table if not exists public.token_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  delta bigint not null,
  reason text not null,
  ref text,
  created_at timestamptz not null default now()
);

create table if not exists public.purchases (
  session_id text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  tokens bigint not null,
  amount_cents int,
  created_at timestamptz not null default now()
);

-- ---------- row level security: players read, only server functions write ----------
alter table public.profiles enable row level security;
alter table public.assets enable row level security;
alter table public.prices enable row level security;
alter table public.price_history enable row level security;
alter table public.predictions enable row level security;
alter table public.token_ledger enable row level security;
alter table public.purchases enable row level security;

drop policy if exists "profiles are public" on public.profiles;
create policy "profiles are public" on public.profiles for select using (true);
drop policy if exists "assets are public" on public.assets;
create policy "assets are public" on public.assets for select using (true);
drop policy if exists "prices are public" on public.prices;
create policy "prices are public" on public.prices for select using (true);
drop policy if exists "see own predictions" on public.predictions;
create policy "see own predictions" on public.predictions for select using (auth.uid() = user_id);
drop policy if exists "see own ledger" on public.token_ledger;
create policy "see own ledger" on public.token_ledger for select using (auth.uid() = user_id);

revoke insert, update, delete on public.profiles, public.assets, public.prices, public.price_history,
  public.predictions, public.token_ledger, public.purchases from anon, authenticated;
revoke select on public.price_history, public.purchases from anon, authenticated;

-- ---------- new account: profile + 1,000 starting tokens ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare base text; uname text; n int := 0;
begin
  base := regexp_replace(coalesce(
    nullif(new.raw_user_meta_data->>'username', ''),
    nullif(new.raw_user_meta_data->>'user_name', ''),
    nullif(new.raw_user_meta_data->>'preferred_username', ''),
    nullif(new.raw_user_meta_data->'custom_claims'->>'global_name', ''),
    nullif(new.raw_user_meta_data->>'name', ''),
    nullif(new.raw_user_meta_data->>'full_name', ''),
    split_part(coalesce(new.email, ''), '@', 1)), '[^A-Za-z0-9_]', '', 'g');
  if char_length(base) < 3 then base := 'player'; end if;
  base := left(base, 16);
  uname := base;
  while exists (select 1 from public.profiles where lower(username) = lower(uname)) loop
    n := n + 1; uname := base || n;
  end loop;
  insert into public.profiles (id, username) values (new.id, uname);
  insert into public.token_ledger (user_id, delta, reason) values (new.id, 1000, 'signup bonus');
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- daily login bonus: 100, +20 per streak day, max 220 ----------
create or replace function public.claim_daily() returns json
language plpgsql security definer set search_path = public as $$
declare p public.profiles; today date := (now() at time zone 'utc')::date; s int; reward int;
begin
  if auth.uid() is null then raise exception 'Log in first'; end if;
  select * into p from public.profiles where id = auth.uid() for update;
  if not found then raise exception 'No profile for this account'; end if;
  if p.last_daily = today then
    return json_build_object('claimed', false, 'tokens', p.tokens, 'streak', p.streak);
  end if;
  s := case when p.last_daily = today - 1 then p.streak + 1 else 1 end;
  reward := 100 + least(s - 1, 6) * 20;
  update public.profiles set tokens = tokens + reward, streak = s, last_daily = today where id = p.id;
  insert into public.token_ledger (user_id, delta, reason) values (p.id, reward, 'daily login, day ' || s);
  return json_build_object('claimed', true, 'reward', reward, 'streak', s, 'tokens', p.tokens + reward);
end $$;

-- ---------- place a call: price comes from the server, never the browser ----------
create or replace function public.place_prediction(p_symbol text, p_direction text, p_stake bigint, p_minutes int) returns json
language plpgsql security definer set search_path = public as $$
declare p public.profiles; pr public.prices; open_n int; last_at timestamptz; rid bigint;
begin
  if auth.uid() is null then raise exception 'Log in first'; end if;
  if p_direction not in ('up','down') then raise exception 'Pick up or down'; end if;
  if p_minutes not in (60, 1440) then raise exception 'Pick 1 hour or 24 hours'; end if;
  if p_stake < 10 or p_stake > 100000 then raise exception 'Stake must be between 10 and 100,000 tokens'; end if;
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

-- ---------- settle finished calls: winners get 1.9x, a flat price refunds ----------
create or replace function public.resolve_predictions() returns int
language plpgsql security definer set search_path = public as $$
declare r record; xp numeric; outcome text; pay bigint; n int := 0;
begin
  for r in select * from public.predictions where status = 'open' and resolve_at <= now()
           order by resolve_at limit 1000 for update skip locked loop
    xp := null;
    select price into xp from public.price_history where symbol = r.symbol and at >= r.resolve_at order by at limit 1;
    if xp is null then
      if now() > r.resolve_at + interval '30 minutes' then
        update public.predictions set status = 'void', payout = r.stake where id = r.id;
        update public.profiles set tokens = tokens + r.stake where id = r.user_id;
        insert into public.token_ledger (user_id, delta, reason, ref) values (r.user_id, r.stake, 'refund: no price at close', r.id::text);
        n := n + 1;
      end if;
      continue;
    end if;
    if abs(xp / r.entry_price - 1) < 0.0001 then outcome := 'push'; pay := r.stake;
    elsif (r.direction = 'up' and xp > r.entry_price) or (r.direction = 'down' and xp < r.entry_price) then outcome := 'won'; pay := floor(r.stake * 1.9);
    else outcome := 'lost'; pay := 0;
    end if;
    update public.predictions set status = outcome, exit_price = xp, payout = pay where id = r.id;
    if pay > 0 then
      update public.profiles set tokens = tokens + pay where id = r.user_id;
      insert into public.token_ledger (user_id, delta, reason, ref)
        values (r.user_id, pay, case outcome when 'won' then 'prediction won' else 'flat price refund' end, r.id::text);
    end if;
    update public.profiles set wins = wins + (outcome = 'won')::int, losses = losses + (outcome = 'lost')::int where id = r.user_id;
    n := n + 1;
  end loop;
  return n;
end $$;

-- ---------- crowd view: how open calls lean, per coin ----------
create or replace function public.get_crowd() returns table (symbol text, up_n bigint, down_n bigint, up_stake bigint, down_stake bigint)
language sql security definer set search_path = public stable as $$
  select symbol,
         count(*) filter (where direction = 'up'),
         count(*) filter (where direction = 'down'),
         coalesce(sum(stake) filter (where direction = 'up'), 0)::bigint,
         coalesce(sum(stake) filter (where direction = 'down'), 0)::bigint
  from public.predictions where status = 'open' group by symbol
$$;

-- ---------- token pack purchase (called only by the Stripe webhook) ----------
create or replace function public.credit_purchase(p_user uuid, p_tokens bigint, p_session text, p_cents int) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  insert into public.purchases (session_id, user_id, tokens, amount_cents) values (p_session, p_user, p_tokens, p_cents)
    on conflict (session_id) do nothing;
  if not found then return false; end if;
  update public.profiles set tokens = tokens + p_tokens where id = p_user;
  insert into public.token_ledger (user_id, delta, reason, ref) values (p_user, p_tokens, 'token pack', p_session);
  return true;
end $$;

-- ---------- who may call what ----------
revoke execute on function public.claim_daily(), public.place_prediction(text, text, bigint, int), public.get_crowd(),
  public.resolve_predictions(), public.credit_purchase(uuid, bigint, text, int), public.handle_new_user() from public, anon, authenticated;
grant execute on function public.claim_daily(), public.place_prediction(text, text, bigint, int) to authenticated;
grant execute on function public.get_crowd() to anon, authenticated;

-- ---------- admins: owner-only view of accounts (never passwords; Supabase stores only bcrypt hashes) ----------
create table if not exists public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

create or replace function public.is_admin() returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;

create or replace function public.admin_users() returns table (
  username text, email text, created_at timestamptz, last_sign_in_at timestamptz, email_confirmed boolean,
  tokens bigint, wins int, losses int, open_calls bigint)
language plpgsql security definer set search_path = public, auth stable as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return query
    select p.username, u.email::text, u.created_at, u.last_sign_in_at, u.email_confirmed_at is not null,
           p.tokens, p.wins, p.losses,
           (select count(*) from public.predictions x where x.user_id = p.id and x.status = 'open')
    from public.profiles p join auth.users u on u.id = p.id
    order by u.created_at desc;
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
    'packs_sold', (select count(*) from public.purchases));
end $$;

-- ---------- players can delete their own account and all its data ----------
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'Log in first'; end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke execute on function public.is_admin(), public.admin_users(), public.admin_stats(), public.delete_my_account() from public, anon, authenticated;
grant execute on function public.is_admin(), public.admin_users(), public.admin_stats(), public.delete_my_account() to authenticated;
