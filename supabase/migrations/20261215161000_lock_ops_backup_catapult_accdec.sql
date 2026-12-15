-- Supabase security alert (rls_disabled_in_public, 2026-12-12): the one-off backup of accelerations / decelerations
-- taken on 2026-12-10 was left in public without RLS, and every signed-in user could read, change and delete it.
-- No code reads it. RLS on with no policy + no grants = service role only. The rows are kept.
alter table if exists public.ops_backup_catapult_accdec_2026_12_10 enable row level security;
do $$
begin
  if to_regclass('public.ops_backup_catapult_accdec_2026_12_10') is not null then
    revoke all on table public.ops_backup_catapult_accdec_2026_12_10 from public, anon, authenticated;
  end if;
end $$;
