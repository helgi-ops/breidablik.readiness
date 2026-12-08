import * as React from "react";
import { intensityParts } from "@/lib/micropulse/vbtLoad/intensityParts";

/**
 * A dose / intensity text with the bar speed (m/s) large and the % of max small beside it: the player lifts by the
 * speed, the % is a side note (coach's call, 2026-12-08). Text with no bar speed is printed unchanged.
 * `dark` = the gym TV's dark screen; default = light surfaces (player app, main TV cards).
 */
export function IntensityText({ text, dark = false }: { text: string | null | undefined; dark?: boolean }) {
  const parts = intensityParts(text);
  if (parts.length === 1 && parts[0].kind === "text") return <>{parts[0].text}</>;
  return (
    <>
      {parts.map((p, i) =>
        p.kind === "speed" ? (
          <span key={i} className={`whitespace-nowrap font-bold tabular-nums ${dark ? "text-white" : "text-zinc-900"}`} style={{ fontSize: "1.15em" }}>{p.text}</span>
        ) : p.kind === "pct" ? (
          <span key={i} className={`whitespace-nowrap font-normal ${dark ? "text-slate-400" : "text-zinc-500"}`} style={{ fontSize: "0.82em" }}>{p.text}</span>
        ) : (
          <React.Fragment key={i}>{p.text}</React.Fragment>
        ),
      )}
    </>
  );
}
