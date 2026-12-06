# BTC Sell-Pressure Watch

A live Bitcoin market-pressure dashboard plus a play-money prediction game.

- **Dashboard:** liquidations, funding and open interest, options, order books, volume spikes, Coinbase premium, whale and exchange wallets, miners, DEX flow, technicals (fibs, moving averages, RSI, MACD, cycle markers), sentiment, and a buy-plan playbook. All from free public APIs, in the browser.
- **Layout:** five sections, Play (home), Leaders (standings, all-time leaders, tap any name for a player card), Market (the dashboard), Free play and Me, with a bottom tab bar on phones.
- **Last Call:** a free daily Bitcoin survivor game. One higher/lower call a day; wrong call costs a life; last players standing split the season pot, which rolls over and grows when nobody wins. Free second chance in the first two days, extra lives for invites, share cards, sponsor slots with view/click reporting. Plus free-play token calls on the top 10 coins with a monthly prize. Official Rules: rules.html. Nothing can be bought. Backend: Supabase (see SETUP.md).

Files: `src/` (source), `tools/build.py` and `tools/validate.py`, `supabase/` (database and server functions), `index.html` (generated), `privacy.html`, `terms.html`. Deployment: DEPLOY.md.

Not financial advice.
