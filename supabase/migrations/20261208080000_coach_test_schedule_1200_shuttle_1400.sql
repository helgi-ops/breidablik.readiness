-- Two new aerobic tests (2026-12-04, Breiðablik): 1200 m with turns (12 × 100 m, end line to end line)
-- and the 1400 m time trial. Same list as 20261130150000 plus the two keys, in SCHEDULE_KEYS order
-- (src/lib/micropulse/periodization/testingSchedule.ts); a unit test compares the two.
alter table public.coach_test_schedule drop constraint if exists coach_test_schedule_test_key_check;
alter table public.coach_test_schedule add constraint coach_test_schedule_test_key_check
  check (test_key in ('aerobic', 'cmj', 'maxStrength', 'nordbord', 'sprint', 'ift_30_15', 'yo_yo_ir1', 'yo_yo_ir2', 'msft_beep', 'mas_vameval', 'mas_run_4min', 'mas_run_5min', 'mas_run_6min', 'mas_tt_1000_shuttle', 'mas_tt_1200_shuttle', 'mas_tt_1200', 'mas_tt_1400', 'mas_tt_1600', 'mas_tt_2000', 'line_drill', 'suicide_17s', 'sprint_10m', 'sprint_30m', 'sprint_max', 'cod_505', 'imtp', 'forceframe', 'movement_screen', 'body_composition'));
