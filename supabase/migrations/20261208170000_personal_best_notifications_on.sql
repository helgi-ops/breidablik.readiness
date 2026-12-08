-- Personal-best push ON for every player (coach decision 2026-12-08).
--
-- Until now `personal_best` was opt-in (absence of a row = OFF). It is now on
-- for all active players, and every new player starts with it on. A player can
-- still turn it off in the app (Settings → Notifications → Personal bests);
-- that writes enabled = false and is never overwritten here.
--
-- Unchanged: FREE clubs get no personal-best push (gate in
-- sendPersonalBestNudge), a push needs an active push subscription, and only
-- PBs from the last 3 days are pushed (no backlog of old records).
-- daily_outlook / daily_recap stay opt-in.

-- 1. Existing active players: on, unless a row (a player's own choice) exists.
insert into public.player_notification_preferences (player_id, notification_type, enabled)
select p.id, 'personal_best', true
from public.players p
where p.is_active is not false
on conflict (player_id, notification_type) do nothing;

-- 2. New players: start with personal-best push on.
create or replace function public.default_personal_best_pref()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.player_notification_preferences (player_id, notification_type, enabled)
  values (new.id, 'personal_best', true)
  on conflict (player_id, notification_type) do nothing;
  return new;
end;
$$;

revoke execute on function public.default_personal_best_pref() from public, anon, authenticated;

drop trigger if exists players_default_personal_best_pref on public.players;
create trigger players_default_personal_best_pref
  after insert on public.players
  for each row execute function public.default_personal_best_pref();
