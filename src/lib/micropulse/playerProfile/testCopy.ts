/**
 * My profile (player app, 2026-12-07): the fixed English text for every test a player can see. English only, by the
 * coach's call ("players don't understand the Icelandic translations"; the page explains the player's own data).
 *
 * Plain words, no sport-science shorthand. Each test says what it measures and how it was measured. "Why it matters"
 * and "What improves it" are NOT written here: they come from the goal plans' own text (`QUALITY_WHY`), so the player
 * reads the same research lines on My profile and on My goal. Fixed text, not AI.
 */
import type { GoalQuality } from "@/lib/micropulse/goalPlan/types";

export type ProfileSection = "speed" | "jump" | "strength" | "endurance" | "cod";

export const SECTION_TITLE: Record<ProfileSection, string> = {
  speed: "Speed",
  jump: "Jump & power",
  strength: "Strength",
  endurance: "Endurance",
  cod: "Change of direction",
};

export const SECTION_ORDER: ProfileSection[] = ["speed", "jump", "strength", "endurance", "cod"];

/** Shown at the bottom when the player has nothing in a section yet. */
export const SECTION_MISSING: Record<ProfileSection, string> = {
  speed: "No sprint test yet.",
  jump: "No jump test on the force plates yet.",
  strength: "No strength test yet.",
  endurance: "No endurance test yet.",
  cod: "No change-of-direction test yet.",
};

export type TestCopy = {
  name: string;
  /** One plain line: what this test tells you. */
  measures: string;
  section: ProfileSection;
  /** The goal quality whose "why it matters / what improves it" text applies, when there is one. */
  why: GoalQuality | null;
};

export const TEST_COPY: Record<string, TestCopy> = {
  sprint_10m: { name: "10 m sprint", measures: "How fast you get going from a standstill: your first steps.", section: "speed", why: "acceleration" },
  sprint_30m: { name: "30 m sprint", measures: "How fast you cover a longer run, from the first step until you are close to full speed.", section: "speed", why: "top_speed" },
  sprint_10_30m: { name: "10–30 m in your 30 m sprint", measures: "How fast you run the last 20 m of your 30 m sprint, once you are already moving: your speed, not your start.", section: "speed", why: "top_speed" },
  top_speed: { name: "Top speed", measures: "The fastest you run, measured by your GPS vest in training and matches.", section: "speed", why: "top_speed" },
  sprint_max: { name: "Top speed test", measures: "Your fastest speed in a timed flying sprint.", section: "speed", why: "top_speed" },
  cmj_height: { name: "Jump height", measures: "How high you jump from a quick dip, with your hands on your hips: the power in your legs.", section: "jump", why: "jump" },
  cmj_rsi: { name: "Jump quickness", measures: "How high you jump for how long you take to get off the ground. Higher means more spring in less time.", section: "jump", why: "jump" },
  cmj_power: { name: "Jump power for your weight", measures: "How much power your legs make in the jump, for each kilo you weigh.", section: "jump", why: "jump" },
  imtp: { name: "Pull strength", measures: "How hard you can pull up on a fixed bar at mid-thigh height, for each kilo you weigh: your whole-body strength.", section: "strength", why: "max_strength" },
  nordic: { name: "Hamstring strength", measures: "How hard the back of your thighs can brake as you lower yourself forward (Nordic test).", section: "strength", why: null },
  groin: { name: "Groin strength", measures: "How hard you can squeeze your legs together: the strength of your inner thighs.", section: "strength", why: null },
  endurance: { name: "Endurance", measures: "How long and how hard you can keep running.", section: "endurance", why: null },
  cod_505: { name: "505 turn", measures: "How fast you stop, turn 180° and get going again over 5 m.", section: "cod", why: "braking" },
};

/** How a result was measured, in plain words. */
export const HOW_MEASURED = {
  gates: "Timing gates (VALD SmartSpeed)",
  coach: "Entered by your coach",
  gps: "GPS vest in training and matches",
  forceplates: "Force plates (VALD ForceDecks), mean of your jumps",
  forceplatesPull: "Force plates (VALD ForceDecks), mean of your pulls",
  nordbord: "NordBord (VALD)",
  forceframe: "ForceFrame (VALD)",
} as const;
