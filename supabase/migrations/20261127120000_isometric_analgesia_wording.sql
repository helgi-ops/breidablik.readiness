-- Harmonise isometric-tendon wording across recovery/rehab protocols.
-- The immediate-analgesia claim (Rio 2015) has not consistently replicated; isometric tendon holds are
-- described as load-tolerance / tendon-adaptation work (Kubo 2001, Oranchuk 2019, Baar 2017), matching
-- src/lib/micropulse/isometrics/protocols.ts and the movement-screen correctives. Text-only change.

update recovery_protocols set sections = replace(sections::text,
  'Pain-free heavy-slow isometric holds for hamstring, quad, and calf tendons. Rio 2015 protocol — 5×45s at 70% MVC reduces patellar tendon pain and may reset tendon mechanical properties post-match.',
  'Pain-free, sustained isometric holds for the quad, calf and hamstring tendons at ~70% effort. Long holds raise tendon stiffness more than short ones (Kubo 2001), tendons adapt at ~70% effort or more (Oranchuk 2019), and short bouts work as well as long ones (Baar 2017). Aim: tendon load tolerance, not a promise of pain relief (the immediate analgesia in Rio 2015 has not consistently replicated).')::jsonb
where slug = 'md_plus_1_recovery_bundle';

update recovery_protocols set sections = replace(sections::text,
  'Pain-free heavy-slow isometric holds for hamstring, quad, and calf tendons. Rio 2015 protocol — 5×45s at ~70% MVC reduces patellar tendon pain and may reset tendon mechanical properties immediately post-match.',
  'Pain-free, sustained isometric holds for the quad, calf and hamstring tendons at ~70% effort. Long holds raise tendon stiffness more than short ones (Kubo 2001), tendons adapt at ~70% effort or more (Oranchuk 2019), and short bouts work as well as long ones (Baar 2017). Aim: tendon load tolerance, not a promise of pain relief (the immediate analgesia in Rio 2015 has not consistently replicated).')::jsonb
where slug = 'post_match_vst_reset';

-- Citation labels: keep Rio 2015, say what it found and that it has not consistently replicated.
update recovery_protocols set citations = replace(replace(replace(citations::text,
  'Rio et al. 2015 — Isometric exercise reduces patellar tendinopathy pain', 'Rio et al. 2015 — Isometric exercise reduced patellar tendon pain (small study; immediate analgesia not consistently replicated)'),
  'Rio et al. 2015 — Isometric exercise reduces patellar tendon pain', 'Rio et al. 2015 — Isometric exercise reduced patellar tendon pain (small study; immediate analgesia not consistently replicated)'),
  'Rio et al. 2015 — Isometric exercise reduces tendon pain', 'Rio et al. 2015 — Isometric exercise reduced patellar tendon pain (small study; immediate analgesia not consistently replicated)')::jsonb
where citations::text like '%Rio et al. 2015%';

-- Add the tendon-loading sources to the two bundles that carry the tendon block.
update recovery_protocols set citations = citations || '[
  {"label": "Kubo et al. 2001 — Longer isometric contractions raised tendon stiffness more than short ones", "source": "J Physiol"},
  {"label": "Oranchuk et al. 2019 — Isometric training: tendon adaptation needs roughly 70% effort or more", "source": "Scand J Med Sci Sports"},
  {"label": "Baar 2017 — Short loading bouts (~10 min) spaced ~6 h apart for tendon/ligament collagen", "source": "Sports Med"}
]'::jsonb
where slug in ('md_plus_1_recovery_bundle', 'post_match_vst_reset') and citations::text not like '%Kubo et al. 2001%';

-- Rehab stage 1: load tolerance, not a promised analgesic window.
update recovery_protocols set sections = replace(replace(replace(replace(replace(replace(replace(sections::text,
  'Stage 1 · Isometric loading — pain relief & load tolerance', 'Stage 1 · Isometric loading — load tolerance (pain-guided)'),
  'Stage 1 · Isometric adduction — pain relief & load tolerance', 'Stage 1 · Isometric adduction — load tolerance (pain-guided)'),
  'Heavy isometric quad holds give an analgesic window (reduced tendon pain for up to ~45 min) and build load tolerance.',
  'Heavy isometric quad holds build load tolerance and are well tolerated by an irritable tendon. Some players feel less pain afterwards, but an immediate pain-relief effect has not consistently replicated, so it is not promised.'),
  'Use the analgesic window before training', 'Keeps the tendon loaded when isotonic work is too painful'),
  'Isometric plantarflexion gives an analgesic window and starts loading.', 'Isometric plantarflexion starts loading at low irritability; pain relief is not guaranteed.'),
  'Isometric adduction (ball/cushion squeeze) gives an analgesic window, activates the adductors and starts loading.',
  'Isometric adduction (ball/cushion squeeze) activates the adductors and starts loading at low irritability; pain relief is not guaranteed.'),
  'Analgesic + early activation of the peroneals', 'Early, low-irritability activation of the peroneals')::jsonb
where slug in ('jumpers_knee_staged_loading', 'achilles_tendinopathy_staged_loading', 'adductor_related_groin_staged_loading', 'lateral_ankle_sprain_staged_loading');
