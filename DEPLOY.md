# Deploy checklist

## Hosting
The site is static (index.html, privacy.html, terms.html). `raw.githack.com` is a development mirror: it shows a notice page first and isn't meant for production traffic.

Production options, best first:
1. **GitHub Pages (live).** `.github/workflows/pages.yml` validates and deploys on every push to `main`.
   One-time: repo **Settings → Pages → Build and deployment → Source: GitHub Actions**.
   Site: `https://candlestanding.win/` (custom domain on GitHub Pages; DNS at Cloudflare: 4 A records to GitHub, www CNAME to jclarksa00.github.io, all DNS-only)
2. **Cloudflare Pages or Netlify:** connect this GitHub repo, no build command, output folder `/`. Free, with custom domains.

After the final address is live, update Supabase **Authentication → URL Configuration** (Site URL and Redirect URLs) to it.

## Before launch
- [x] Supabase project created, `supabase/schema.sql` run
- [x] `supabase/prices.sql` run; prices refresh every minute inside the database
- [x] `SUPA_URL` and `SUPA_KEY` (publishable key) set in `src/app.js`
- [ ] You are in the `admins` table
- [ ] Custom SMTP connected (built-in email only sends a few per hour)
- [ ] CAPTCHA on for sign-ups
- [ ] Contact email filled in on privacy.html and terms.html
- [ ] Site URL in Supabase matches the production address
- [ ] Test: sign up, confirm email, daily bonus, place a 1-hour call, watch it settle, delete a test account
- [ ] `supabase/contests.sql` run; sponsor name and contact filled in on rules.html
- [ ] Never sell tokens while real prizes exist (prizes + paid entry + chance = gambling)
- [ ] Have a lawyer review rules.html, terms.html and privacy.html

## Editing workflow
1. Edit `src/shell.html` (layout) or `src/app.js` (logic). Don't edit `index.html` by hand; it's generated.
2. `python3 tools/build.py && python3 tools/validate.py` (needs Python with beautifulsoup4, and Node).
3. Commit and push. The Pages workflow re-runs validation and deploys.
