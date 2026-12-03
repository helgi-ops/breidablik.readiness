-- Add high-intensity change-of-direction count to peak windows.
--
-- player_peak_window already carries ima_accel and ima_decel; the CTR peak-window upload now
-- also derives a peak IMA CoD window (High, Left+Right) from the fixed-time interval rows, so
-- it needs a column to land in. Descriptive load context only — never the readiness colour.

ALTER TABLE public.player_peak_window
  ADD COLUMN IF NOT EXISTS ima_cod numeric;
