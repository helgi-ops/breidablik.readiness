import "server-only";

import { getValdDailySnapshot } from "./snapshot";
import type { ValdDailySnapshot, ValdInjuryRiskSignals } from "./types";

export async function getValdInjuryRiskSignals(teamId: string, microplayerId: string, date: string): Promise<ValdInjuryRiskSignals> {
  return valdInjuryRiskSignalsFrom(await getValdDailySnapshot(teamId, microplayerId, date));
}

/** The same signals from a snapshot the caller already read (null = no VALD data that day). */
export function valdInjuryRiskSignalsFrom(snapshot: ValdDailySnapshot | null): ValdInjuryRiskSignals {
  if (!snapshot) {
    return {
      neuromuscularRiskFlag: false,
      reasons: ["No recent VALD data available; confidence reduced."],
    };
  }

  const neuromuscularRiskFlag = snapshot.neuromuscularFlag === "red";
  const reasons: string[] = [];

  const cmjMessage = typeof snapshot.explanation?.cmj === "object" ? String((snapshot.explanation.cmj as Record<string, unknown>).message ?? "") : "";
  if (neuromuscularRiskFlag && cmjMessage) reasons.push(cmjMessage);
  // NordBord / ForceFrame left/right gaps are not injury-risk reasons: a gap alone did not raise
  // hamstring (Opar 2015) or groin (Vigneswaran 2025) injury risk. They stay on the VALD panel.

  return { neuromuscularRiskFlag, reasons };
}
