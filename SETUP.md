# Predict tab setup (Supabase)

**Status (Dec 6, 2026):** project `yiewqmuxypuwskzsdkaj` created, `schema.sql` and `prices.sql` run, site connected. login URLs set. Remaining: run contests.sql, survivor.sql, sponsors.sql and stats.sql, admin, social sign-in secrets, SMTP, CAPTCHA, contact email and sponsor details.


The Predict tab needs a free Supabase project for accounts, tokens and predictions. About 15 minutes, once.

The game is free: tokens can't be bought, cashed out or traded. Real prizes are paid only through the contests in rules.html. Never add token sales while prizes exist; that combination is gambling under most state laws.

## 1. Create the project
1. Sign up at https://supabase.com and click **New project**. Any name; pick the US East region.
2. When it's ready, open **Project Settings → API** (or **Data API**). Copy:
   - **Project URL** (looks like `https://abcd1234.supabase.co`)
   - **anon / publishable key**
   Send both to Claude. They are safe to put in a public page; the database rules protect the data.
   Never share the **service_role / secret** key.

## 2. Create the database
1. Open **SQL Editor → New query**.
2. Paste all of `supabase/schema.sql` and click **Run**. It is safe to run again later.

## 3. Price updater
1. Open **SQL Editor → New query**, paste all of `supabase/prices.sql`, and click **Run**.
   It runs inside the database every minute (pg_cron + pg_net): it fetches the top 10 coins from CoinGecko,
   stores prices and history, and settles finished predictions. No edge function or secrets needed.
2. Optional: for steadier CoinGecko limits, get a free demo key and run
   `insert into public.app_settings values ('coingecko_key', 'CG-xxxx') on conflict (key) do update set value = excluded.value;`

## 4. Logins
1. **Authentication → URL Configuration**: set **Site URL** to the page address:
   `https://candlestanding.win/`
   and add the same address to **Redirect URLs**.
2. **Authentication → Providers → Email** is on by default. New players confirm their email before logging in.

## 5. Make yourself admin
After you sign up in the Predict tab and confirm your email, run this in **SQL Editor** with your email:
```sql
insert into public.admins (user_id) select id from auth.users where email = 'you@example.com';
```
Reload the page: an **Admin: players** card appears in the Predict tab with every account's username, email, join date, last login and tokens. Passwords are never visible to anyone: Supabase stores only one-way bcrypt hashes.

## 6. Before opening to the public
- **Email sending:** Supabase's built-in email is for testing and only sends a few emails per hour. Under **Authentication → Emails → SMTP Settings**, connect a real sender (Resend, Postmark or SendGrid all have free tiers) or sign-ups will stall.
- **Bot protection:** under **Authentication → Attack Protection**, turn on CAPTCHA (Cloudflare Turnstile is free). Tell Claude the site key so the sign-up form can show it.
- **Passwords:** under **Authentication → Providers → Email**, set minimum length to 8 or more.
- **Contact email:** put a real contact address in `privacy.html` and `terms.html` (the highlighted spot at the top).

## 7. Prize contests, Candle Standing and sponsors
In **SQL Editor**, run these in order (each is safe to run again):
1. `supabase/contests.sql`: 1,000 stake cap, monthly free-play prize, winners admin.
2. `supabase/survivor.sql`: Candle Standing seasons, daily rounds, lives, second chances, invite lives, pot rollover.
3. `supabase/sponsors.sql`: sponsor slots with view and click counts.
4. `supabase/avatars.sql`: player figures and cosmetic items (earned, given by admins, or sold). Then run `stats.sql` (next step) so the boards show figures.
5. `supabase/stats.sql`: public player cards, season standings and all-time leaders (usernames and results only; open calls stay hidden until they lock).
6. `supabase/cache.sql`: the database fetches the top-100 rich list once a day and shares it with every visitor; also counts visits (random browser id, no personal data) for the Admin traffic report.
7. `supabase/onchain.sql`: the database watches the labelled exchange, government and whale wallets on mempool.space and blockstream.info (6 wallets a minute, alternating explorers), keeps a shared 60-day move history and hourly totals, and serves the On-chain tab in one call (`onchain_state`). Signed-in players can add up to 5 wallets each with `oc_watch`.

Season pot: `app_settings.survivor_seed_cents` (default 10000 = $100 per season). Minimum entrants for a payout: `survivor_min_entrants` (default 10).
Sponsor ads and the season's extra prize are edited from the **Admin** card on the site.
Before the first payout, fill in the sponsor name and contact in `rules.html`.

## Game rules (enforced in the database)
- New accounts start with 1,000 tokens.
- Daily login bonus: 100 tokens, +20 per day of streak, up to 220.
- Calls: up or down on any of the top 10 coins (stablecoins and wrapped coins excluded), for 1 hour or 24 hours, 10–1,000 tokens.
- The entry price is the server's latest price when the call is placed; the exit price is the first server price at or after the close.
- Right call pays 1.9× the stake. A move under 0.01% refunds the stake. If no price arrives within 30 minutes of the close, the stake is refunded.
- Up to 25 open calls per player.

## Bot check on sign-up (Cloudflare Turnstile)
1. In Cloudflare, add a Turnstile widget for `candlestanding.win`; copy the site key and secret key.
2. Done: site key `0x4AAAAAAGjOK9Q3xkefETVo` is in `TURNSTILE_KEY` in `src/app.js`.
3. Then in Supabase: Authentication > Attack Protection > enable CAPTCHA, provider Turnstile, paste the secret key. Doing step 3 before step 2 blocks every sign-in.
