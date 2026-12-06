-- ON-CHAIN WALLET TRACKER. Run after cache.sql. Safe to run again.
--
-- The database watches the labelled exchange, government and whale wallets (and the rich list) on public
-- block explorers, a few wallets a minute, so every visitor sees the same balances, flows and move history
-- straight away instead of each browser scanning 40 addresses and getting rate-limited.
--   oc_addr    wallets we watch, with a label and a company ("entity")
--   oc_wallet  latest balance and flows per wallet
--   oc_ledger  every move of 0.5 BTC or more seen in the last 60 days (shared by all visitors)
--   oc_hist    hourly totals, for the trend lines
-- Explorers used: mempool.space and blockstream.info (same API), alternated to stay well under their limits.

create table if not exists public.oc_addr (
  addr text primary key check (addr ~ '^(bc1|[13])[a-zA-HJ-NP-Z0-9]{20,90}$'),
  label text,
  kind text not null default 'other',          -- exchange | government | issuer | dormant | estate | other
  entity text,                                  -- Binance, Bitfinex, ... ; null = unidentified
  auto boolean not null default false,          -- found by following a big exchange transfer
  top boolean not null default false,           -- on the top-100 rich list
  added_by uuid,
  added_at timestamptz not null default now(),
  checked_at timestamptz
);
create table if not exists public.oc_wallet (
  addr text primary key references public.oc_addr on delete cascade,
  bal numeric, in24 numeric not null default 0, out24 numeric not null default 0, net7 numeric not null default 0,
  rot24 numeric not null default 0, rot7 numeric not null default 0,
  last_out timestamptz, win_from timestamptz, full_hist boolean, updated_at timestamptz
);
create table if not exists public.oc_ledger (
  addr text not null references public.oc_addr on delete cascade,
  txid text not null,
  t timestamptz not null,
  delta numeric not null,
  internal boolean not null default false,      -- an exchange moving its own coins to a new wallet
  pending boolean not null default false,
  primary key (addr, txid)
);
create index if not exists oc_ledger_t on public.oc_ledger (t desc);
create table if not exists public.oc_hist (
  t timestamptz primary key,
  ex_bal numeric, ex_in24 numeric, ex_out24 numeric, ex_net7 numeric, tracked numeric, whale_out24 numeric
);
create table if not exists public.oc_req (
  id bigint primary key, addr text not null, kind text not null, at timestamptz not null default now()
);

alter table public.oc_addr enable row level security;
alter table public.oc_wallet enable row level security;
alter table public.oc_ledger enable row level security;
alter table public.oc_hist enable row level security;
alter table public.oc_req enable row level security;
drop policy if exists oc_addr_read on public.oc_addr;     create policy oc_addr_read on public.oc_addr for select using (true);
drop policy if exists oc_wallet_read on public.oc_wallet; create policy oc_wallet_read on public.oc_wallet for select using (true);
drop policy if exists oc_ledger_read on public.oc_ledger; create policy oc_ledger_read on public.oc_ledger for select using (true);
drop policy if exists oc_hist_read on public.oc_hist;     create policy oc_hist_read on public.oc_hist for select using (true);
revoke all on public.oc_addr, public.oc_wallet, public.oc_ledger, public.oc_hist, public.oc_req from anon, authenticated;
grant select on public.oc_addr, public.oc_wallet, public.oc_ledger, public.oc_hist to anon, authenticated;

-- Seed: labelled wallets (same list as the site) and the 21-address fallback rich list.
insert into public.oc_addr (addr, label, kind, entity, auto, top) values
 ('34xp4vRoCGJym3xR7yCVPFHoCNxv4Twseo','Binance cold wallet','exchange','Binance',false,false),
 ('bc1qgdjqv0av3q56jvd82tkdjpy7gdp9ut8tlqmgrpmv24sq90ecnvqqjwvw97','Bitfinex cold wallet','exchange','Bitfinex',false,true),
 ('bc1ql49ydapnjafl5t2cp9zqpjwe6pdgmxy98859v2','Robinhood','exchange','Robinhood',false,true),
 ('bc1qm34lsc65zpw79lxes69zkqmk6ee3ewf0j77s3h','Binance hot wallet','exchange','Binance',false,false),
 ('1JbezDVd9VsK9o1Ga9UqLydeuEvhKLAPs6','Mt. Gox hot wallet','estate','Mt. Gox',false,false),
 ('3M219KR5vEneNb47ewrPfWyb5jQ2DjxRP6','Binance cold wallet 2 (attributed)','exchange','Binance',false,true),
 ('3MgEAFWu1HKSnZ5ZsC8qf61ZW18xrP5pgd','OKX cold wallet','exchange','OKX',false,true),
 ('3FM9vDYsN2iuMPKWjAcqgyahdwdrUxhbJ3','OKX wallet (single source)','exchange','OKX',false,false),
 ('bc1q0ymzksy046tv4z88ts5nmu7s574umnwmdev3rt','Kraken (attributed, unconfirmed)','exchange','Kraken',false,true),
 ('bc1qchctnvmdva5z9vrpxkkxck64v7nmzdtyxsrq64','BitMEX cold wallet','exchange','BitMEX',false,false),
 ('bc1qjasf9z3h7w3jspkhtgatgpyvvzgpa2wwd2lr0eh5tx44reyn2k7sfc27a4','Tether BTC reserve','issuer','Tether',false,true),
 ('bc1qazcm763858nkj2dj986etajv6wquslv8uxwczt','US government (seized Bitfinex-hack coins)','government','US government',false,true),
 ('bc1qa5wkgaew2dkv56kfvj49j0av5nml45x9ek9hz6','US government (seized Silk Road coins)','government','US government',false,true),
 ('bc1qd4ysezhmypwty5dnw7c8nqy5h5nxg0xqsvaefd0qn5kq32vwnwqqgv4rzr','Unattributed (possibly Bitfinex)','other',null,false,true),
 ('bc1q8yj0herd4r4yxszw3nkfvt53433thk0f5qst4g','Unidentified whale','other',null,false,true),
 ('1FeexV6bAHb8ybZjqQMjJrcCrHGW9sb6uF','Dormant since 2011 (linked to Mt. Gox theft)','dormant',null,false,true),
 ('bc1qufj6y9n2l7r738n53gydte9j65qar6ja06m33m','Binance cold wallet (followed, unverified)','exchange','Binance',true,false),
 ('bc1qthemhrvrfjprg8jgnph2pxvxl2phkznf3t77ph','Binance cold wallet (followed, unverified)','exchange','Binance',true,false),
 ('bc1qnpzv8j5q0m05s8axksa8z56mgr8h4crgpqz5mc','Binance cold wallet (followed, unverified)','exchange','Binance',true,false),
 ('bc1qhauqjz4wae4tr4f52pjze5fwsfvq44lm4ajr8y','Binance cold wallet (followed, unverified)','exchange','Binance',true,false),
 ('bc1qjvwl8s36vpd22m7sxjfg7pencmfatspst4tpe5','Binance cold wallet (followed, unverified)','exchange','Binance',true,false),
 ('bc1q70wy90qqr4vh5js7mkull8t27uagvdhxvmaejh','Binance cold wallet (followed, unverified)','exchange','Binance',true,false)
on conflict (addr) do update set label = excluded.label, kind = excluded.kind, entity = excluded.entity
  where public.oc_addr.auto = false or excluded.auto = false;

-- Ask the explorers about the 6 wallets checked longest ago (balance + latest transactions).
create or replace function public.oc_fetch() returns void
language plpgsql security definer set search_path = public as $$
declare a record; base text; i int := 0;
begin
  delete from public.oc_req where at < now() - interval '15 minutes';
  for a in select addr from public.oc_addr order by checked_at nulls first, added_at limit 6 loop
    i := i + 1;
    base := case when (extract(minute from now())::int + i) % 2 = 0 then 'https://mempool.space/api' else 'https://blockstream.info/api' end;
    insert into public.oc_req (id, addr, kind) values
      (net.http_get(url := base || '/address/' || a.addr, timeout_milliseconds := 20000), a.addr, 'bal'),
      (net.http_get(url := base || '/address/' || a.addr || '/txs', timeout_milliseconds := 20000), a.addr, 'txs');
    update public.oc_addr set checked_at = now() where addr = a.addr;
  end loop;
end $$;

-- Read the finished replies, update balances, flows and the shared move history, then save the hourly totals.
create or replace function public.oc_parse() returns void
language plpgsql security definer set search_path = public as $$
declare r record; j jsonb; wa public.oc_addr; n_conf int; got boolean := false;
begin
  for r in select q.id, q.addr, q.kind, h.status_code, h.content
             from public.oc_req q join net._http_response h on h.id = q.id order by q.id loop
    delete from public.oc_req where id = r.id;
    continue when r.status_code is distinct from 200;
    begin j := r.content::jsonb; exception when others then continue; end;
    select * into wa from public.oc_addr where addr = r.addr;
    continue when not found;
    got := true;
    if r.kind = 'bal' then
      insert into public.oc_wallet (addr, bal, updated_at)
        values (r.addr, ((j->'chain_stats'->>'funded_txo_sum')::numeric - (j->'chain_stats'->>'spent_txo_sum')::numeric) / 1e8, now())
        on conflict (addr) do update set bal = excluded.bal, updated_at = excluded.updated_at;
    elsif r.kind = 'txs' and jsonb_typeof(j) = 'array' then
      create temp table if not exists oc_tx (txid text, tt timestamptz, conf boolean, n numeric, dest text, dval numeric, internal boolean, src_same boolean) on commit drop;
      truncate oc_tx;
      insert into oc_tx (txid, tt, conf, n, dest, dval, internal, src_same)
      select x->>'txid',
             coalesce(to_timestamp((x->'status'->>'block_time')::bigint), now()),
             coalesce((x->'status'->>'confirmed')::boolean, false),
             ((select coalesce(sum((v->>'value')::numeric), 0) from jsonb_array_elements(x->'vout') v where v->>'scriptpubkey_address' = r.addr)
              - (select coalesce(sum((v->'prevout'->>'value')::numeric), 0) from jsonb_array_elements(x->'vin') v where v->'prevout'->>'scriptpubkey_address' = r.addr)) / 1e8,
             (select min(v->>'scriptpubkey_address') from jsonb_array_elements(x->'vout') v where v->>'scriptpubkey_address' is distinct from r.addr having count(*) = 1),
             (select max((v->>'value')::numeric) from jsonb_array_elements(x->'vout') v where v->>'scriptpubkey_address' is distinct from r.addr having count(*) = 1),
             false,
             wa.entity is not null and exists (select 1 from jsonb_array_elements(x->'vin') v join public.oc_addr o on o.addr = v->'prevout'->>'scriptpubkey_address'
                                                where o.addr <> r.addr and o.kind = 'exchange' and o.entity = wa.entity)
        from jsonb_array_elements(j) x;
      -- an exchange sending 100+ BTC to exactly one new address, or to another wallet of the same company, is moving its
      -- own coins; so is coin arriving from another wallet of the same company. Neither counts as in or out.
      if wa.kind = 'exchange' then
        update oc_tx t set internal = true
          where (t.n < 0 and t.dest is not null and t.dval >= 100e8
                 and (not exists (select 1 from public.oc_addr where addr = t.dest)
                      or exists (select 1 from public.oc_addr where addr = t.dest and kind = 'exchange' and entity is not distinct from wa.entity)))
             or (t.n > 0 and t.src_same);
        insert into public.oc_addr (addr, label, kind, entity, auto)
          select distinct t.dest, coalesce(wa.entity, 'Exchange') || ' wallet (followed, unverified)', 'exchange', wa.entity, true
            from oc_tx t where t.internal and t.tt > now() - interval '7 days'
              and t.dest ~ '^(bc1|[13])[a-zA-HJ-NP-Z0-9]{20,90}$'
              and (select count(*) from public.oc_addr where auto) < 150
          on conflict (addr) do nothing;
      end if;
      select count(*) filter (where conf) into n_conf from oc_tx;
      insert into public.oc_wallet (addr, in24, out24, net7, rot24, rot7, last_out, win_from, full_hist, updated_at)
      select r.addr,
             coalesce(sum(n) filter (where n > 0 and tt > now() - interval '1 day' and not internal), 0),
             coalesce(-sum(n) filter (where n < 0 and tt > now() - interval '1 day' and not internal), 0),
             coalesce(sum(n) filter (where tt > now() - interval '7 days' and not internal), 0),
             coalesce(-sum(n) filter (where internal and n < 0 and tt > now() - interval '1 day'), 0),
             coalesce(-sum(n) filter (where internal and n < 0 and tt > now() - interval '7 days'), 0),
             max(tt) filter (where n < 0), min(tt), n_conf < 25, now()
        from oc_tx
      on conflict (addr) do update set in24 = excluded.in24, out24 = excluded.out24, net7 = excluded.net7, rot24 = excluded.rot24,
        rot7 = excluded.rot7, last_out = coalesce(excluded.last_out, public.oc_wallet.last_out), win_from = excluded.win_from,
        full_hist = excluded.full_hist, updated_at = excluded.updated_at;
      insert into public.oc_ledger (addr, txid, t, delta, internal, pending)
        select r.addr, txid, tt, n, internal, not conf from oc_tx where abs(n) >= 0.5 and tt > now() - interval '60 days'
        on conflict (addr, txid) do update set t = excluded.t, pending = excluded.pending, internal = excluded.internal;
    end if;
  end loop;
  delete from public.oc_ledger where t < now() - interval '60 days' or (pending and t < now() - interval '2 days');
  if got then
    insert into public.oc_hist (t, ex_bal, ex_in24, ex_out24, ex_net7, tracked, whale_out24)
    select date_trunc('hour', now()),
           sum(w.bal) filter (where a.kind = 'exchange'), sum(w.in24) filter (where a.kind = 'exchange'),
           sum(w.out24) filter (where a.kind = 'exchange'), sum(w.net7) filter (where a.kind = 'exchange'), sum(w.bal),
           (select coalesce(-sum(l.delta), 0) from public.oc_ledger l join public.oc_addr b on b.addr = l.addr
             where b.kind <> 'exchange' and l.delta < 0 and not l.internal and l.t > now() - interval '1 day')
      from public.oc_wallet w join public.oc_addr a on a.addr = w.addr
    on conflict (t) do update set ex_bal = excluded.ex_bal, ex_in24 = excluded.ex_in24, ex_out24 = excluded.ex_out24,
      ex_net7 = excluded.ex_net7, tracked = excluded.tracked, whale_out24 = excluded.whale_out24;
    delete from public.oc_hist where t < now() - interval '400 days';
  end if;
end $$;
revoke execute on function public.oc_fetch(), public.oc_parse() from public, anon, authenticated;

-- Everything the On-chain tab needs, in one call.
create or replace function public.onchain_state() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'updated', (select max(updated_at) from public.oc_wallet),
    'wallets', coalesce((select jsonb_agg(jsonb_build_object('a', a.addr, 'l', a.label, 'k', a.kind, 'e', a.entity, 'auto', a.auto, 'top', a.top,
        'bal', round(w.bal, 3), 'in24', round(w.in24, 3), 'out24', round(w.out24, 3), 'net7', round(w.net7, 3), 'rot24', round(w.rot24, 3), 'rot7', round(w.rot7, 3),
        'last', extract(epoch from w.last_out), 'from', extract(epoch from w.win_from), 'full', w.full_hist, 'u', extract(epoch from w.updated_at))
        order by w.bal desc nulls last)
      from public.oc_addr a left join public.oc_wallet w on w.addr = a.addr), '[]'::jsonb),
    'ledger', coalesce((select jsonb_agg(x order by (x->>'t')::numeric desc) from (
        select jsonb_build_object('a', addr, 'tx', txid, 't', round(extract(epoch from t)), 'd', round(delta, 4), 'int', internal, 'p', pending) x
          from public.oc_ledger order by t desc limit 200) s), '[]'::jsonb),
    'hist', coalesce((select jsonb_agg(jsonb_build_object('t', extract(epoch from t), 'ex', ex_bal, 'in', ex_in24, 'out', ex_out24, 'n7', ex_net7, 'tr', tracked, 'wo', whale_out24) order by t)
        from public.oc_hist where t > now() - interval '90 days'), '[]'::jsonb)
  )
$$;
grant execute on function public.onchain_state() to anon, authenticated;

-- Signed-in players can add a wallet for everyone to watch (5 each, 200 in total).
create or replace function public.oc_watch(p_addr text, p_label text default null) returns text
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Log in to add a wallet'; end if;
  p_addr := trim(p_addr);
  if p_addr !~ '^(bc1|[13])[a-zA-HJ-NP-Z0-9]{20,90}$' then raise exception 'That doesn''t look like a Bitcoin address'; end if;
  if exists (select 1 from public.oc_addr where addr = p_addr) then return 'already watched'; end if;
  if (select count(*) from public.oc_addr where added_by = auth.uid()) >= 5 then raise exception 'You can add up to 5 wallets'; end if;
  if (select count(*) from public.oc_addr where added_by is not null) >= 200 then raise exception 'The shared watch list is full'; end if;
  insert into public.oc_addr (addr, label, kind, added_by) values (p_addr, nullif(left(trim(coalesce(p_label, '')), 60), ''), 'other', auth.uid());
  return 'added';
end $$;
grant execute on function public.oc_watch(text, text) to authenticated;

select cron.unschedule('oc-fetch') where exists (select 1 from cron.job where jobname = 'oc-fetch');
select cron.unschedule('oc-parse') where exists (select 1 from cron.job where jobname = 'oc-parse');
select cron.schedule('oc-fetch', '* * * * *', 'select public.oc_fetch()');
select cron.schedule('oc-parse', '* * * * *', 'select public.oc_parse()');
select public.oc_fetch();
