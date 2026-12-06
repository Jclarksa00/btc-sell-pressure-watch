-- Run this AFTER deploying the update-prices function.
-- Replace YOUR-PROJECT-REF and YOUR-CRON-SECRET (the same secret you set on the function), then Run.
select cron.unschedule('update-prices') where exists (select 1 from cron.job where jobname = 'update-prices');
select cron.schedule(
  'update-prices',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://YOUR-PROJECT-REF.supabase.co/functions/v1/update-prices',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'YOUR-CRON-SECRET'),
    body := '{}'::jsonb
  );
  $$
);
