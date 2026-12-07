"use client";

/**
 * Activation menu view. Phone/desktop: region cards, tap ▶ to play the demo clip inline (library video).
 * TV (`?tv=1`): all nine regions on one screen, no buttons, plus a QR code that opens this page on a phone.
 * Bilingual (EN default, IS toggle). Rules decide nothing here — it is a static menu with cited sources.
 */

import * as React from "react";
import Image from "next/image";
import { useLang } from "@/lib/lang";
import { embedDrillVideo } from "@/components/team/sessionShared";
import type { ActivationExercise, ActivationMenu, Bi } from "@/lib/micropulse/activation/catalogue";

type Props = { menu: ActivationMenu; videos: Record<string, string>; tv: boolean };
type Playing = { name: Bi; url: string; approx: boolean; videoOf: string };

const SURFACE = "bg-[var(--surface,#f4f2ec)]";

function NewBadge({ big }: { big?: boolean }) {
  return (
    <span className={`mr-1.5 inline-block shrink-0 rounded bg-primary px-1.5 font-semibold uppercase tracking-wide text-primary-foreground ${big ? "py-0.5 text-[11px]" : "py-px text-[9px]"}`}>
      NEW
    </span>
  );
}

export default function ActivationClient({ menu, videos, tv }: Props) {
  const [lang, setLang] = useLang();
  const is = lang === "IS";
  const t = (b: Bi) => (is ? b.is : b.en);
  const [playing, setPlaying] = React.useState<Playing | null>(null);

  const urlOf = (e: ActivationExercise) => (e.videoOf ? videos[e.videoOf] : undefined);

  React.useEffect(() => {
    if (!playing) return;
    const onKey = (ev: KeyboardEvent) => { if (ev.key === "Escape") setPlaying(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [playing]);

  const header = (
    <header className="flex items-center gap-3">
      {menu.logo ? <Image src={menu.logo} alt={menu.teamName} width={tv ? 56 : 44} height={tv ? 57 : 45} className="shrink-0" /> : null}
      <div className="min-w-0 flex-1">
        <h1 className={`font-display font-extrabold leading-tight text-[#14181c] ${tv ? "text-[2.6vw]" : "text-2xl sm:text-3xl"}`}>{t(menu.title)}</h1>
        <p className={`font-semibold text-primary ${tv ? "text-[1.2vw]" : "text-sm"}`}>{t(menu.subtitle)}</p>
      </div>
      {tv ? (
        <div className="flex items-center gap-2 text-right">
          <div className="text-[0.95vw] leading-snug text-slate-600">
            <div className="font-semibold text-[#14181c]">{is ? "Myndbönd í símann" : "Videos on your phone"}</div>
            <div>{is ? "Skannaðu kóðann" : "Scan the code"}</div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- static SVG QR, no optimisation needed */}
          <img src={`/activation/${menu.slug}-qr.svg`} alt="QR" className="h-[5.2vw] w-[5.2vw] rounded bg-white p-1" />
        </div>
      ) : (
        <div className="flex shrink-0 overflow-hidden rounded-lg border border-slate-300 text-xs font-semibold">
          {(["EN", "IS"] as const).map((l) => (
            <button key={l} onClick={() => setLang(l)} className={`px-2.5 py-1 ${lang === l ? "bg-primary text-primary-foreground" : "bg-white text-slate-600"}`}>{l}</button>
          ))}
        </div>
      )}
    </header>
  );

  // TV: each row of three cards gets height in proportion to its longest list (header + research ≈ 2.5 lines),
  // so the 8-exercise Glutes card is not squeezed into the same height as the 3-exercise rows.
  const tvRows = Array.from({ length: Math.ceil(menu.regions.length / 3) }, (_, row) => {
    const longest = Math.max(...menu.regions.slice(row * 3, row * 3 + 3).map((r) => r.exercises.length));
    return `minmax(0, ${longest + 2.5}fr)`;
  }).join(" ");

  return (
    <main className={`${SURFACE} ${tv ? "h-screen overflow-hidden p-[1.2vw]" : "min-h-screen p-4 sm:p-6"}`}>
      <div className={tv ? "flex h-full flex-col gap-[0.8vw]" : "mx-auto max-w-6xl space-y-4"}>
        {header}

        {!tv ? (
          <ul className="space-y-0.5 text-[13px] text-slate-600">
            {menu.rules.map((r, i) => <li key={i}>• {t(r)}</li>)}
          </ul>
        ) : null}

        <div
          className={tv ? "grid min-h-0 flex-1 grid-cols-3 gap-[0.7vw]" : "grid gap-3 sm:grid-cols-2 lg:grid-cols-3"}
          style={tv ? { gridTemplateRows: tvRows } : undefined}
        >
          {menu.regions.map((r, i) => (
            <section key={r.id} className={`flex flex-col rounded-2xl border border-slate-200 bg-white ${tv ? "min-h-0 px-[0.9vw] py-[0.6vw]" : "p-4"}`}>
              <div className="flex items-baseline gap-2 border-b-2 border-[#14181c] pb-1">
                <span className={`font-display font-extrabold text-primary ${tv ? "text-[0.9vw]" : "text-xs"}`}>{i + 1}</span>
                <h2 className={`font-display font-extrabold text-[#14181c] ${tv ? "text-[1.35vw]" : "text-lg"}`}>{t(r.title)}</h2>
                <span className={`ml-auto font-semibold text-primary ${tv ? "text-[0.85vw]" : "text-xs"}`}>{t(r.pick)}</span>
              </div>
              <ul className={`flex-1 ${tv ? "mt-[0.3vw] space-y-[0.15vw]" : "mt-2 divide-y divide-slate-100"}`}>
                {r.exercises.map((e, k) => {
                  const url = urlOf(e);
                  return (
                    <li key={k} className={`flex items-center gap-2 ${tv ? "" : "py-1.5"}`}>
                      <div className={`flex min-w-0 flex-1 items-center font-semibold text-[#14181c] ${tv ? "text-[0.95vw]" : "text-[14px]"}`}>
                        {e.isNew ? <NewBadge big={!tv} /> : null}
                        <span className={tv ? "truncate" : ""}>{t(e.name)}</span>
                      </div>
                      <span className={`shrink-0 text-right text-slate-500 ${tv ? "text-[0.85vw]" : "text-[12px]"}`}>{t(e.dose)}</span>
                      {!tv ? (
                        url ? (
                          <button
                            onClick={() => setPlaying({ name: e.name, url, approx: !!e.videoApprox, videoOf: e.videoOf ?? "" })}
                            aria-label={is ? "Spila myndband" : "Play video"}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground active:opacity-80"
                          >▶</button>
                        ) : <span className="h-8 w-8 shrink-0" />
                      ) : null}
                    </li>
                  );
                })}
              </ul>
              <p className={`mt-1 italic text-slate-400 ${tv ? "text-[0.65vw]" : "text-[11px]"}`}>{is ? "Rannsóknir" : "Research"}: {r.research}</p>
            </section>
          ))}
        </div>

        <p className={`text-slate-500 ${tv ? "text-[0.75vw]" : "text-[12px]"}`}>
          <NewBadge /> {is ? "= bætt við úr rannsóknum (mest vöðvavirkni í rannsóknunum)." : "= added from the research (highest muscle activity in the studies)."}
          {tv ? ` ${is ? "Röð 1 → 9, svo upphitun liðsins." : "Order 1 → 9, then the team warm-up."}` : null}
        </p>
      </div>

      {playing ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setPlaying(null)}>
          <div className="w-full max-w-2xl rounded-2xl bg-white p-3" onClick={(ev) => ev.stopPropagation()}>
            <div className="mb-2 flex items-center gap-2">
              <h3 className="flex-1 font-display text-base font-bold text-[#14181c]">{t(playing.name)}</h3>
              <button onClick={() => setPlaying(null)} className="rounded-lg px-2 py-1 text-sm font-semibold text-slate-600">{is ? "Loka" : "Close"} ✕</button>
            </div>
            {(() => {
              const emb = embedDrillVideo(playing.url);
              if (emb.type === "youtube" || emb.type === "vimeo") {
                return (
                  <div className="relative w-full overflow-hidden rounded-xl bg-black" style={{ aspectRatio: "16 / 9" }}>
                    <iframe src={`${emb.src}?autoplay=1&rel=0`} title={t(playing.name)} className="absolute inset-0 h-full w-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
                  </div>
                );
              }
              if (emb.type === "file") return <video src={emb.src} controls autoPlay playsInline className="w-full rounded-xl bg-black" />;
              return <a href={emb.src} target="_blank" rel="noopener noreferrer" className="block rounded-xl bg-slate-100 px-4 py-3 text-primary">{is ? "Opna myndband" : "Open video"}</a>;
            })()}
            {playing.approx ? (
              <p className="mt-2 text-[12px] text-slate-500">
                {is ? `Myndbandið sýnir grunnútgáfuna („${playing.videoOf}“). Gerðu útgáfuna á listanum.` : `The video shows the base version (“${playing.videoOf}”). Do the version on the list.`}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </main>
  );
}
