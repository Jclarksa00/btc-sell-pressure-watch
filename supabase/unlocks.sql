-- SOCIAL UNLOCKS. Run after avatars.sql. Safe to run again.
--
-- A free cosmetic that players unlock from a post on X: the page asks them to follow, like, repost and reply,
-- then claim. X's actions can't be checked from here, so the claim only requires a logged-in account.
-- Items are cosmetic only: they never change lives, odds, tokens or prizes.

insert into public.items (id, slot, name, rarity, how, rule, price_cents, sort) values
 ('a_horn','acc','Hype megaphone','epic','gift','Unlocked from our X drop, Dec 2026',null,9),
 ('t_signal','title','Signal','epic','gift','Unlocked from our X drop, Dec 2026',null,7)
on conflict (id) do update set slot = excluded.slot, name = excluded.name, rarity = excluded.rarity, how = excluded.how,
  rule = excluded.rule, price_cents = excluded.price_cents, sort = excluded.sort;

create table if not exists public.social_unlocks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  code text not null,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, code)
);
alter table public.social_unlocks enable row level security;
revoke all on public.social_unlocks from anon, authenticated;

-- Claim a drop. Returns the item ids granted (empty if already claimed).
create or replace function public.claim_unlock(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); got text[] := '{}'; it text; items text[];
begin
  if uid is null then raise exception 'Log in first'; end if;
  if p_code = 'x1' then
    if now() >= timestamptz '2026-12-14 00:00+00' then raise exception 'This drop has ended'; end if;
    items := array['a_horn','t_signal'];
  else
    raise exception 'Unknown drop';
  end if;
  insert into public.social_unlocks (user_id, code) values (uid, p_code) on conflict do nothing;
  foreach it in array items loop
    if not exists (select 1 from public.user_items where user_id = uid and item_id = it) then
      insert into public.user_items (user_id, item_id, source) values (uid, it, 'gift') on conflict do nothing;
      got := got || it;
    end if;
  end loop;
  return to_jsonb(got);
end $$;
revoke all on function public.claim_unlock(text) from public, anon;
grant execute on function public.claim_unlock(text) to authenticated;
