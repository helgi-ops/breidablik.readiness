-- The 10 m split of the SAME run on a 30 m sprint row (SmartSpeed 3-gate 30 m: middle gate at 10 m).
-- Before this the split lived only in the notes text, and the day's best 10 m row could come from another run,
-- so "30 m − 10 m" could mix two runs. Nullable: manual 30 m entries and 2-gate runs have no split.
alter table public.player_fitness_test add column if not exists split_10m_s numeric;

comment on column public.player_fitness_test.split_10m_s is
  'Seconds to 10 m in the same run as this row''s result (sprint_30m with a 10 m gate). Null when not timed.';

-- Back-fill existing SmartSpeed 30 m rows from their note ("… · 10 m 1.71 s · 10–30 m 2.39 s"), 2 decimals.
update public.player_fitness_test
set split_10m_s = (substring(notes from '· 10 m ([0-9]+\.[0-9]+) s · 10–30 m'))::numeric
where test_type = 'sprint_30m'
  and source like 'vald_smartspeed%'
  and split_10m_s is null
  and notes ~ '· 10 m [0-9]+\.[0-9]+ s · 10–30 m';
