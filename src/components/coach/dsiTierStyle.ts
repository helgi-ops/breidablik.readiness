/**
 * One look for a DSI third everywhere a coach sees it (2026-12-04): the DSI page and the badges on /coach/strength.
 * Plain words first (no "ballistic" / "concurrent" jargon), colours from the design tokens.
 */
import type { DsiSessionTier } from "@/lib/micropulse/strengthProgramming/dsiRule";

export type Bi = { en: string; is: string };

export const DSI_TIER_STYLE: Record<DsiSessionTier, { word: Bi; dot: string; chip: string }> = {
  ballistic: { word: { en: "Strong — use it faster", is: "Sterkur — nýta hraðar" }, dot: "bg-[#8c9bf3]", chip: "bg-[#eef0fd] text-[#3445c9]" },
  concurrent: { word: { en: "Balanced", is: "Í jafnvægi" }, dot: "bg-slate-400", chip: "bg-slate-100 text-slate-700" },
  max_strength: { word: { en: "Fast — build more strength", is: "Hraður — byggja meiri styrk" }, dot: "bg-[#2740e6]", chip: "bg-[#2740e6] text-white" },
};
