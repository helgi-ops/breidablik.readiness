-- Any test on the calendar (2026-11-30). The Periodization Hub's "Add a test" listed only the five
-- tests the plan recommends; a coach can now schedule every test the system knows: each fitness-registry
-- test (one 505 entry for both sides), IMTP, ForceFrame, the movement screen and body composition.
-- The five recommended keys keep their meaning; the extra keys are calendar entries only.
-- Keep this list in step with SCHEDULE_KEYS (src/lib/micropulse/periodization/testingSchedule.ts);
-- a unit test compares the two.
alter table public.coach_test_schedule drop constraint if exists coach_test_schedule_test_key_check;
alter table public.coach_test_schedule add constraint coach_test_schedule_test_key_check
  check (test_key in ('aerobic', 'cmj', 'maxStrength', 'nordbord', 'sprint', 'ift_30_15', 'yo_yo_ir1', 'yo_yo_ir2', 'msft_beep', 'mas_vameval', 'mas_run_4min', 'mas_run_5min', 'mas_run_6min', 'mas_tt_1000_shuttle', 'mas_tt_1200', 'mas_tt_1600', 'mas_tt_2000', 'line_drill', 'suicide_17s', 'sprint_10m', 'sprint_30m', 'sprint_max', 'cod_505', 'imtp', 'forceframe', 'movement_screen', 'body_composition'));
