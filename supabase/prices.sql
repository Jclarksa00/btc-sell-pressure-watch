-- Price updater that runs inside the database (no edge function needed).
-- Every minute: read the last CoinGecko reply, store top-10 prices and history, settle finished calls,
-- then ask CoinGecko for fresh prices (the reply is read on the next run). Run after schema.sql.

create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.price_requests (
  id bigint primary key,
  created_at timestamptz not null default now(),
  done boolean not null default false
);
alter table public.price_requests enable row level security;
revoke all on public.price_requests from anon, authenticated;

-- Optional: put a free CoinGecko demo key here for steadier rate limits:
--   insert into public.app_settings values ('coingecko_key', 'CG-xxxx') on conflict (key) do update set value = excluded.value;
create table if not exists public.app_settings (key text primary key, value text);
alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;

create or replace function public.refresh_prices() returns void
language plpgsql security definer set search_path = public as $$
declare
  req record; body jsonb; c jsonb; ts timestamptz := now(); n int := 0; sym text; need text[]; px numeric; cg_key text;
  stable text[] := array['usdt','usdc','dai','usde','fdusd','usds','pyusd','tusd','usdd','busd','susde','usd1','rlusd','usdtb','bsc-usd','frax','gusd','usdp','lusd','usdf','usd0','eurc','xaut','paxg','figr_heloc','buidl','usyc','ousg','bfusd','syrupusdc','usdx','usdg','usdai','usdy','gho','crvusd'];
begin
  select r.id, r.status_code, r.content into req
    from net._http_response r join public.price_requests q on q.id = r.id
    where not q.done order by r.id desc limit 1;
  if found then
    update public.price_requests set done = true where id <= req.id;
    if req.status_code = 200 then
      body := req.content::jsonb;
      select array_agg(distinct symbol) into need from public.predictions where status = 'open';
      update public.assets set active = false where true;
      for c in select value from jsonb_array_elements(body) loop
        sym := upper(c->>'symbol');
        px := nullif(c->>'current_price', '')::numeric;
        continue when px is null or px <= 0;
        continue when lower(c->>'symbol') = any(stable) or (c->>'name') ~* '(wrapped|staked|bridged|restaked)';
        if n < 10 or sym = any(coalesce(need, '{}')) then
          insert into public.assets (symbol, name, cg_id, rank, active)
            values (sym, c->>'name', c->>'id', nullif(c->>'market_cap_rank', '')::int, n < 10)
            on conflict (symbol) do update set name = excluded.name, cg_id = excluded.cg_id, rank = excluded.rank,
              active = public.assets.active or excluded.active;
          insert into public.prices (symbol, price, change_24h, updated_at)
            values (sym, px, nullif(c->>'price_change_percentage_24h', '')::numeric, ts)
            on conflict (symbol) do update set price = excluded.price, change_24h = excluded.change_24h, updated_at = excluded.updated_at;
          insert into public.price_history (symbol, price, at) values (sym, px, ts) on conflict do nothing;
          if n < 10 then n := n + 1; end if;
        end if;
      end loop;
    end if;
  end if;
  delete from public.price_history where at < now() - interval '3 days';
  delete from public.price_requests where created_at < now() - interval '1 day';
  perform public.resolve_predictions();
  select value into cg_key from public.app_settings where key = 'coingecko_key';
  insert into public.price_requests (id)
    select net.http_get(
      url := 'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=60&page=1&price_change_percentage=24h',
      headers := case when cg_key is null then '{"accept":"application/json"}'::jsonb
                      else jsonb_build_object('accept', 'application/json', 'x-cg-demo-api-key', cg_key) end,
      timeout_milliseconds := 10000);
end $$;

revoke execute on function public.refresh_prices() from public, anon, authenticated;

select cron.unschedule('refresh-prices') where exists (select 1 from cron.job where jobname = 'refresh-prices');
select cron.schedule('refresh-prices', '* * * * *', 'select public.refresh_prices()');
select public.refresh_prices();
