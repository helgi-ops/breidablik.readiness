"use client";

/**
 * My profile (player app, 2026-12-07): every test result the player has, each explained in plain English. English
 * only, by the coach's call, also when the app is set to Icelandic.
 *
 * Layered read (docs/explainability-first.md): (0) one sentence on what is on record and the latest result,
 * (1) 2–3 facts + what it rests on, then one card per test: name, what it measures, the number, when and how it was
 * measured, one line against the player's own best, 1–2 facts, how many tests → (2) "Behind the numbers" per card.
 *
 * Compared with the player's own history and published research groups only, never with teammates (coach's choice).
 * Reads `/api/player/my-profile` each time the page opens, so new results (e.g. after a VALD sync) show at once.
 * Rules only, no AI.
 */

import * as React from "react";
import { getSupabaseClient } from "@/lib/supabaseClient";
import ClientErrorBoundary from "@/components/util/ClientErrorBoundary";
import PlayerIntervalSessionCard from "@/components/player/PlayerIntervalSessionCard";
import PlayerPersonalBestCard from "@/components/player/PlayerPersonalBestCard";
import type { StrengthPower } from "@/lib/micropulse/playerProfile/strengthPower";
import { profileDate, RETEST_PILL, type PlayerProfile, type ProfileCard, type RetestStatus } from "@/lib/micropulse/playerProfile/buildPlayerProfile";

// A test result, not a readiness colour: worse is amber (caution), never red, and the word is always shown.
const RETEST_TONE: Partial<Record<RetestStatus, string>> = {
  better: "bg-emerald-50 text-[#1c7a4a]",
  likely_better: "bg-emerald-50/60 text-[#1c7a4a]",
  same: "bg-zinc-100 text-zinc-600",
  likely_worse: "bg-amber-50/60 text-[#9a5f12]",
  worse: "bg-amber-50 text-[#9a5f12]",
};

export default function PlayerProfilePage() {
  const [profile, setProfile] = React.useState<PlayerProfile | null>(null);
  const [state, setState] = React.useState<"loading" | "ok" | "error">("loading");

  React.useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const sb = getSupabaseClient();
        const { data: { session } } = await sb.auth.getSession();
        const token = session?.access_token;
        if (!token) { if (alive) setState("error"); return; }
        const res = await fetch("/api/player/my-profile", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
        const j = (await res.json().catch(() => null)) as { ok?: boolean; profile?: PlayerProfile } | null;
        if (!alive) return;
        if (res.ok && j?.profile && Array.isArray(j.profile.sections)) { setProfile(j.profile); setState("ok"); }
        else setState("error");
      } catch {
        if (alive) setState("error");
      }
    })();
    return () => { alive = false; };
  }, []);

  if (state === "loading") {
    return <div data-player-card="my-profile" className="rounded-2xl border border-zinc-200 bg-white p-4 text-sm text-zinc-500 shadow-sm">Loading your test results…</div>;
  }
  if (state === "error" || !profile) {
    return <div data-player-card="my-profile" className="rounded-2xl border border-zinc-200 bg-white p-4 text-sm text-zinc-600 shadow-sm">Your test results could not be loaded. Try again in a moment.</div>;
  }
  return (
    <div className="space-y-3">
      {/* A recent personal best (any test, sprints too) — silent when there is none. */}
      <ClientErrorBoundary><PlayerPersonalBestCard /></ClientErrorBoundary>
      <ProfileView profile={profile} />
      <ClientErrorBoundary><PlayerIntervalSessionCard lang="EN" /></ClientErrorBoundary>
    </div>
  );
}

/** The page body, given the built profile (split out so it can be rendered without a login). */
export function ProfileView({ profile }: { profile: PlayerProfile }) {
  // The strength and power table closes the Strength section, or Jump & power when there is no strength test.
  const powerAfter = profile.sections.some((s) => s.key === "strength") ? "strength" : "jump";
  return (
    <div className="space-y-4" data-player-card="my-profile">
      <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-400">My profile</div>
        <p className="mt-1 text-[15px] font-semibold leading-snug text-zinc-900">{profile.verdict}</p>
        {profile.facts.length ? (
          <ul className="mt-2 space-y-1 text-[13px] leading-snug text-zinc-700">
            {profile.facts.map((f, i) => (
              <li key={i} className="flex gap-2">
                <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-zinc-400" aria-hidden />
                <span>{f}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {profile.confidence ? <p className="mt-2 text-[11px] text-zinc-500">{profile.confidence}</p> : null}
      </div>

      {profile.sections.map((s) => (
        <section key={s.key} aria-label={s.title} className="space-y-2">
          <h2 className="px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500">{s.title}</h2>
          {s.cards.map((c) => (
            <ClientErrorBoundary key={c.key}><ResultCard card={c} /></ClientErrorBoundary>
          ))}
          {profile.strengthPower && s.key === powerAfter ? (
            <ClientErrorBoundary><StrengthPowerCard t={profile.strengthPower} /></ClientErrorBoundary>
          ) : null}
        </section>
      ))}

      {profile.missing.length ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white/60 p-4 text-[13px] leading-snug text-zinc-600">
          <div className="font-semibold text-zinc-700">Not tested yet</div>
          <ul className="mt-1 space-y-0.5">{profile.missing.map((m) => <li key={m}>{m}</li>)}</ul>
          <p className="mt-2 text-[11px] text-zinc-500">When your coach records a test, it appears here with what it means.</p>
        </div>
      ) : null}

      <p className="px-1 text-[11px] leading-relaxed text-zinc-500">
        Want to improve one of these? Choose an 8-week plan under My goal on Today. Rules work these numbers out; no AI
        writes them.
      </p>
    </div>
  );
}

/** Pull and jump power side by side, in total and per kilo. Own results only, not judged. */
function StrengthPowerCard({ t }: { t: StrengthPower }) {
  return (
    <div data-player-card="profile-strength-power" className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
      <h3 className="text-sm font-bold text-zinc-900">{t.title}</h3>
      <p className="mt-1 text-[14px] font-semibold leading-snug text-zinc-900">{t.headline}</p>
      <table className="mt-2 w-full text-left">
        <thead>
          <tr className="text-[11px] text-zinc-500">
            <th scope="col" className="pb-1 font-normal">Latest test</th>
            <th scope="col" className="pb-1 text-right font-normal">In total</th>
            <th scope="col" className="pb-1 text-right font-normal">Per kilo</th>
          </tr>
        </thead>
        {t.rows.map((r) => (
          <tbody key={r.key} className="border-t border-zinc-200">
            <tr>
              <th scope="row" className="pt-2 pr-2 text-[13px] font-semibold text-zinc-900">
                {r.name}
                <span className="block text-[11px] font-normal text-zinc-500">{profileDate(r.date)}{r.old ? " · old result" : ""}</span>
              </th>
              <td className="whitespace-nowrap pt-2 text-right align-top font-display text-[16px] font-bold tabular-nums text-zinc-900">{r.total}</td>
              <td className="whitespace-nowrap pt-2 pl-3 text-right align-top font-display text-[16px] font-bold tabular-nums text-zinc-900">{r.perKg}</td>
            </tr>
            {r.retest ? (
              <tr><td colSpan={3} className="pt-1 text-[12px] text-zinc-700"><span className={`mr-1.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${RETEST_TONE[r.retest.status]}`}>{r.retest.pill}</span>{r.retest.change}</td></tr>
            ) : null}
            <tr><td colSpan={3} className="pb-2 pt-0.5 text-[12px] tabular-nums text-zinc-500">{r.previous ? `Test before: ${r.previous}` : "First test: your starting point."}</td></tr>
          </tbody>
        ))}
      </table>
      <ul className="mt-1.5 space-y-1 text-[13px] leading-snug text-zinc-700">
        {t.facts.map((f) => (
          <li key={f} className="flex gap-2"><span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-zinc-400" aria-hidden /><span>{f}</span></li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-zinc-500">{t.confidence}</p>
      <details className="mt-3 group/behind">
        <summary className="flex cursor-pointer select-none list-none items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-700">
          <span className="transition group-open/behind:rotate-90">▸</span>
          Behind the numbers
        </summary>
        <ul className="mt-2 list-inside list-disc space-y-1 rounded-xl border border-zinc-200 bg-zinc-50/60 p-3 text-[12px] leading-relaxed text-zinc-700">{t.notes.map((n) => <li key={n}>{n}</li>)}</ul>
      </details>
    </div>
  );
}

function ResultCard({ card }: { card: ProfileCard }) {
  const dot = card.newBest ? "bg-[#1c7a4a]" : card.old ? "bg-zinc-300" : "bg-[#2740e6]";
  return (
    <div data-player-card={`profile-${card.key}`} className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} aria-hidden />
        <span className="text-sm font-bold text-zinc-900">{card.name}</span>
        {card.newBest ? <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[#1c7a4a]">New best</span> : null}
        {card.old ? <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-zinc-500">Old result</span> : null}
      </div>
      <p className="mt-0.5 text-[12px] leading-snug text-zinc-500">{card.measures}</p>

      <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
        <span className="font-display text-2xl font-bold tabular-nums text-zinc-900">{card.value}</span>
        <span className="text-[12px] text-zinc-500">{profileDate(card.date)} · {card.how}</span>
        {card.retest && RETEST_PILL[card.retest] ? (
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${RETEST_TONE[card.retest]}`}>{RETEST_PILL[card.retest]}</span>
        ) : null}
      </div>

      {card.stats?.length ? (
        <dl className="mt-2 grid grid-cols-3 gap-2">
          {card.stats.map((s) => (
            <div key={s.label} className="flex flex-col-reverse rounded-xl bg-zinc-50 px-2.5 py-1.5">
              <dt className="text-[11px] leading-snug text-zinc-500">{s.label}</dt>
              <dd className="font-display text-[15px] font-bold tabular-nums text-zinc-900">{s.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      <p className="mt-2 text-[14px] font-semibold leading-snug text-zinc-900">{card.verdict}</p>
      {card.facts.length ? (
        <ul className="mt-1.5 space-y-1 text-[13px] leading-snug text-zinc-700">
          {card.facts.map((f, i) => (
            <li key={i} className="flex gap-2">
              <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-zinc-400" aria-hidden />
              <span>{f}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="mt-2 text-[11px] text-zinc-500">{card.confidence}</p>

      <details className="mt-3 group/behind">
        <summary className="flex cursor-pointer select-none list-none items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-700">
          <span className="transition group-open/behind:rotate-90">▸</span>
          Behind the numbers
        </summary>
        <div className="mt-2 space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/60 p-3 text-[12px] leading-relaxed text-zinc-700">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">{card.key === "top_speed" ? "Your five fastest GPS days" : "All your tests"}</div>
            <table className="mt-1 w-full text-left tabular-nums">
              <tbody>
                {card.history.map((h) => (
                  <tr key={h.date} className="border-t border-zinc-200 first:border-0">
                    <td className="py-0.5 pr-3 text-zinc-500">{profileDate(h.date)}</td>
                    <td className="py-0.5 font-medium text-zinc-800">{h.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {card.notes.length ? (
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">How it is measured</div>
              <ul className="mt-1 list-inside list-disc space-y-1">{card.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
            </div>
          ) : null}
          {card.why ? (
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Why it matters</div>
              <p className="mt-1">{card.why.matters}</p>
              <div className="mt-2 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">What improves it</div>
              <ul className="mt-1 list-inside list-disc space-y-1">{card.why.improves.map((l, i) => <li key={i}>{l}</li>)}</ul>
              {card.why.limit ? <p className="mt-2 text-zinc-600">{card.why.limit}</p> : null}
              <p className="mt-2 text-[11px] text-zinc-500">{card.why.footer}</p>
            </div>
          ) : null}
        </div>
      </details>
    </div>
  );
}
