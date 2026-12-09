import type { DecisionState, SessionMode } from "./types";
import { LOW_RATIO, RISING_RATIO, SPIKE_RATIO } from "@/lib/micropulse/spike";

export const DECISION_THRESHOLDS = {
  // One threshold set — the load-spike engine's lines (lib/micropulse/spike; Gabbett 2016).
  ACWR_HIGH: SPIKE_RATIO,
  ACWR_ELEVATED: RISING_RATIO,
  ACWR_LOW_DROP: LOW_RATIO,

  LOAD_SPIKE_HIGH: 0.3,
  LOAD_SPIKE_MODERATE: 0.2,
  LOAD_DROP_HIGH: -0.3,

  HIGH_SORENESS_BAD: 2,
  MODERATE_SORENESS_BAD: 3,

  LOW_SLEEP_BAD: 2,
  MODERATE_SLEEP_BAD: 3,

  LOW_RECOVERY_BAD: 2,
  MODERATE_RECOVERY_BAD: 3,

  HIGH_FATIGUE_BAD: 2,     // energy ≤ 2 on 1–5 scale (1=very tired, 5=very fresh)
  MODERATE_FATIGUE_BAD: 3, // energy ≤ 3 on 1–5 scale

  HIGH_STRESS_BAD: 2,      // stress/mood ≤ 2 on 1–5 scale (1=very stressed, 5=calm)
  MODERATE_STRESS_BAD: 3,

  // Z-score thresholds — MicroPulse's lines (Thornton 2019, Int J Sports Physiol Perform, reviews how to flag meaningful change)
  // Z = 0 means at own mean; negative = below baseline; lower = worse
  LOW_Z_YELLOW: -1.5,   // yellow flag threshold (MicroPulse: −1.5 to −1.99 = yellow flag)
  LOW_Z_RED: -2.0,      // red flag threshold   (MicroPulse: < −2 = red flag)

  HIGH_RISK_SCORE: 0.75,
  MODERATE_RISK_SCORE: 0.5,

  MIN_CONFIDENCE_WITHOUT_LOAD: 0.55,
  MIN_CONFIDENCE_WITHOUT_WELLNESS: 0.6,
} as const;

export const DECISION_STATE_SEVERITY: Record<DecisionState, number> = {
  GREEN: 0,
  YELLOW: 1,
  RED: 2,
  GRAY: 1,
};

export const DEFAULT_SESSION_MODE_BY_STATE: Record<DecisionState, SessionMode> = {
  GREEN: "full",
  YELLOW: "modified",
  RED: "recovery",
  GRAY: "pending",
};

export const CONFIDENCE_PENALTIES = {
  MISSING_LOAD: 0.14,
  MISSING_WELLNESS: 0.12,
  FALLBACK_ONLY: 0.1,
  CONFLICTING_INPUTS: 0.1,
  GRAY_STATE: 0.18,
  MANUAL_REVIEW: 0.1,
} as const;

export const EXPLANATION_IMPACT = {
  HIGH: 85,
  MODERATE: 65,
  LOW: 40,
  INFO: 20,
} as const;
