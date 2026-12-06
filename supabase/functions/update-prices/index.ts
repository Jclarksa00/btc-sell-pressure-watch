// Supabase Edge Function: update-prices
// Runs every minute (see cron.sql). Pulls the top 10 non-stablecoin coins from CoinGecko,
// stores current prices and a price history, then settles finished predictions.
import { createClient } from "npm:@supabase/supabase-js@2";

const STABLE = new Set([
  "usdt", "usdc", "dai", "usde", "fdusd", "usds", "pyusd", "tusd", "usdd", "busd", "susde", "usd1",
  "rlusd", "usdtb", "bsc-usd", "frax", "gusd", "usdp", "lusd", "usdf", "usd0", "eurc", "xaut", "paxg",
]);
const SKIP_NAME = /wrapped|staked|bridged|restaked|liquid staking/i;

Deno.serve(async (req) => {
  const secret = Deno.env.get("CRON_SECRET");
  if (secret && req.headers.get("x-cron-secret") !== secret) {
    return new Response("forbidden", { status: 403 });
  }
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const key = Deno.env.get("COINGECKO_KEY");
  const headers: Record<string, string> = key ? { "x-cg-demo-api-key": key } : {};

  const r = await fetch(
    "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=60&page=1&price_change_percentage=24h",
    { headers },
  );
  if (!r.ok) return new Response("coingecko " + r.status, { status: 502 });
  // deno-lint-ignore no-explicit-any
  const list: any[] = await r.json();
  const top = list
    .filter((c) => c.current_price > 0 && !STABLE.has(String(c.symbol).toLowerCase()) && !SKIP_NAME.test(c.name))
    .slice(0, 10);

  // Keep pricing coins that still have open calls even if they dropped out of the top 10.
  const { data: open } = await sb.from("predictions").select("symbol").eq("status", "open");
  const need = new Set((open ?? []).map((x) => x.symbol));
  const topSyms = new Set(top.map((c) => String(c.symbol).toUpperCase()));
  const extra = list.filter((c) => need.has(String(c.symbol).toUpperCase()) && !topSyms.has(String(c.symbol).toUpperCase()));
  const all = [...top, ...extra];
  const now = new Date().toISOString();
  const sym = (c: { symbol: string }) => String(c.symbol).toUpperCase();

  await sb.from("assets").update({ active: false }).neq("symbol", "");
  const a = await sb.from("assets").upsert(
    all.map((c) => ({ symbol: sym(c), name: c.name, cg_id: c.id, rank: c.market_cap_rank, active: topSyms.has(sym(c)) })),
    { onConflict: "symbol" },
  );
  const p = await sb.from("prices").upsert(
    all.map((c) => ({ symbol: sym(c), price: c.current_price, change_24h: c.price_change_percentage_24h, updated_at: now })),
    { onConflict: "symbol" },
  );
  const h = await sb.from("price_history").insert(all.map((c) => ({ symbol: sym(c), price: c.current_price, at: now })));
  await sb.from("price_history").delete().lt("at", new Date(Date.now() - 3 * 86400e3).toISOString());
  const res = await sb.rpc("resolve_predictions");

  return Response.json({
    top: [...topSyms],
    resolved: res.data,
    errors: [a.error, p.error, h.error, res.error].filter(Boolean).map((e) => e!.message),
  });
});
