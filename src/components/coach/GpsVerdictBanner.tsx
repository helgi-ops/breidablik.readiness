"use client";

/**
 * GpsVerdictBanner — the explainability-first header for the GPS tab.
 *
 * GPS is objective external load. The coach's daily question is "how big was this
 * session, and is anyone spiking?" This answers it in one plain line + what to do,
 * derived from the SAME squad averages the tab already computes: today's squad average
 * for the primary metric (total distance, or Player Load for basketball) versus the
 * team's own recent 28-day norm. Sport-aware glossary one click away. Rules decide.
 *
 * All inputs are computed by the caller (where the GPS history + helpers live) and
 * passed in as plain numbers — this component only renders.
 */

import { useLang } from "@/lib/lang";
import ShowDetails from "@/components/common/ShowDetails";
import VerdictBanner, { type VerdictDriver } from "@/components/coach/VerdictBanner";
import { gpsVerdictOf, type GpsVerdictInput } from "@/lib/micropulse/load/gpsVerdict";

export type { GpsVerdictInput };

type Bi = { EN: string; IS: string };

const footballTiles: { title: Bi; body: Bi }[] = [
  { title: { EN: "Total distance", IS: "Heildar vegalengd" }, body: { EN: "Metres covered in the session — the raw volume.", IS: "Metrar farnir í lotunni — hrátt magn." } },
  { title: { EN: "High-speed / Sprint", IS: "Háhraði / Sprettur" }, body: { EN: "Distance run at high and very-high speed (Vel bands 5/6, or HSR/Sprint on Lite). The demanding, injury-relevant running.", IS: "Vegalengd á miklum og mjög miklum hraða (Vel bönd 5/6, eða HSR/Sprettur á Lite). Krefjandi, meiðsla-tengda hlaupið." } },
  { title: { EN: "Accel / Decel efforts", IS: "Hröðunar / hemlunar átök" }, body: { EN: "Count of hard accelerations and brakes (band 2-3, ≥2 m/s²). Mechanical, eccentric load.", IS: "Fjöldi harðra hröðunar og hemlana (band 2-3, ≥2 m/s²). Vélrænt, sérvirkt (eccentric) álag." } },
  { title: { EN: "Max velocity", IS: "Hámarkshraði" }, body: { EN: "Top speed hit (km/h) — a readiness/exposure signal, not a volume.", IS: "Hæsti hraði (km/klst) — merki um viðbúnað/útsetningu, ekki magn." } },
];

const basketballTiles: { title: Bi; body: Bi }[] = [
  { title: { EN: "Player Load", IS: "Player Load" }, body: { EN: "Catapult's accelerometer volume — total mechanical work, the primary indoor load metric.", IS: "Hröðunarmælis-magn Catapult — heildar vélræn vinna, aðal innandyra álagsmælikvarðinn." } },
  { title: { EN: "PL / min", IS: "PL / mín" }, body: { EN: "Player Load per minute — the intensity of the session, independent of its length.", IS: "Player Load á mínútu — ákefð lotunnar, óháð lengd hennar." } },
  { title: { EN: "IMA COD / Accel / Decel", IS: "IMA COD / Hröðun / Hemlun" }, body: { EN: "Inertial changes of direction, accelerations and decelerations — the multidirectional demand indoors.", IS: "Stefnubreytingar, hröðun og hemlun úr tregðumæli — fjölátta krafan innandyra." } },
  { title: { EN: "Jumps", IS: "Stökk" }, body: { EN: "Take-offs and landings from the inertial sensor — the vertical load a basketball session drives.", IS: "Stökk og lendingar úr tregðumæli — lóðrétta álagið sem körfuboltalota kallar á." } },
];

const sharedTiles: { title: Bi; body: Bi }[] = [
  { title: { EN: "Heavy / typical / light", IS: "Þungt / dæmigert / létt" }, body: { EN: "Today's squad average vs the team's own recent 28-day norm. ≥1.5× = a heavy day, ≤0.5× = light — a change flag, not an injury prediction.", IS: "Meðaltal liðsins í dag vs eigin 28-daga venju. ≥1.5× = þungur dagur, ≤0.5× = léttur — breytingar-merki, ekki meiðsla-spá." } },
  { title: { EN: "Coverage", IS: "Þekja" }, body: { EN: "Only players whose unit recorded a valid session appear. Rows with no reading show as no-data, never zero — so 'N of M tracked' is shown first.", IS: "Aðeins leikmenn þar sem einingin skráði gilda lotu birtast. Raðir án lesturs sýnast sem engin-gögn, aldrei núll — svo „N af M mælt“ er sýnt fyrst." } },
];

export default function GpsVerdictBanner(props: GpsVerdictInput) {
  const [lang] = useLang();
  const IS = lang === "IS";
  const pick = (b: Bi) => (IS ? b.IS : b.EN);
  const { isBasketball, tracked, rosterCount, primaryLabel, todayAvg, topMovers } = props;

  const covNote = { EN: `${tracked} of ${rosterCount} tracked`, IS: `${tracked} af ${rosterCount} mælt` };
  const drivers: VerdictDriver[] = topMovers.slice(0, 4).map((n) => ({
    label: n, tone: "neutral" as const,
    tip: { EN: "Most external load in the session", IS: "Mest ytra álag í lotunni" },
  }));

  const verdict = gpsVerdictOf(props, IS);

  const tiles = [...(isBasketball ? basketballTiles : footballTiles), ...sharedTiles];

  return (
    <div className="space-y-3">
      <VerdictBanner
        lang={IS ? "IS" : "EN"}
        kicker={isBasketball ? "IMA" : "GPS"}
        tone={verdict.tone}
        sentence={verdict.sentence}
        subtitle={verdict.subtitle}
        action={verdict.action}
        confidence={{ level: tracked >= Math.ceil(rosterCount * 0.6) ? "moderate" : "low", note: covNote }}
        drivers={drivers}
      />
      <ShowDetails label={{ EN: "How to read this tab", IS: "Hvernig á að lesa þennan flipa" }}>
        <div className="grid gap-3 text-[12px] leading-relaxed text-slate-600 sm:grid-cols-3">
          {tiles.map((t) => (
            <div key={t.title.EN}>
              <div className="font-semibold text-slate-800">{pick(t.title)}</div>
              <p>{pick(t.body)}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
          {IS
            ? `${todayAvg != null ? `Meðaltal dagsins fyrir ${pick(primaryLabel).toLowerCase()}: ${Math.round(todayAvg)}. ` : ""}Ytra álag er hlutlægt (${isBasketball ? "tregðumælir" : "GPS/tregðumælir"}); innra álag (sRPE) og púls eru hin hliðin. Reglur ákveða, ekki AI.`
            : `${todayAvg != null ? `Today's average ${pick(primaryLabel).toLowerCase()}: ${Math.round(todayAvg)}. ` : ""}External load is objective (${isBasketball ? "inertial / IMA" : "GPS/inertial"}); internal load (sRPE) and heart rate are the other side. Rules decide, not AI.`}
        </p>
      </ShowDetails>
    </div>
  );
}
