/**
 * Movement profile PDF — the print twin of /coach/movement-profile (Load Intelligence tab).
 * Same engine output (fmpWeek) and the same sentences (fmpWeek/text), layered read:
 * <Verdict> (rule-computed, neutral: shown, not judged) → <FactRow> the day → <FactRow> the week so far →
 * day-by-day / per-player / previous-weeks tables → method + source. No AI. Never the readiness colour.
 */
import { Document, View } from "@react-pdf/renderer";
import { BrandPage, Bullets, FactRow, Provenance, Section, Table, Verdict, downloadPdf, fileSafe, type Col } from "@/components/pdf/brand";
import { FMP_BANDS, FMP_LABEL } from "@/lib/micropulse/sessionEnough";
import type { MovementPage } from "@/lib/micropulse/fmpWeek";
import { dayHeadline, dayLabel, fmtDur, fmtX, mdDayLine, mdName, mdResearchSource, mdResearchText, weekCountText, type MpLang } from "@/lib/micropulse/fmpWeek/text";

type Bi = { en: string; is: string };

export function MovementProfilePdfDoc({ page, teamName, lang }: { page: MovementPage; teamName: string; lang: MpLang }) {
  const IS = lang === "IS";
  const L = (b: Bi) => (IS ? b.is : b.en);
  const day = page.day!, week = page.week!, d = page.date!;
  const name = (iso: string, opts?: Intl.DateTimeFormatOptions) => dayLabel(iso, lang, opts);
  const weekdayShort = name(d, { weekday: "short" });
  const hasUsual = week.bands.some((b) => b.usualByNowX != null);
  const band = (k: (typeof FMP_BANDS)[number]) => L(FMP_LABEL[k]);
  const pct = (v: number | null) => (v == null ? "-" : `${v}%`);

  const bandCols = (flex = 1): Col[] => FMP_BANDS.map((b): Col => ({ label: band(b), flex, align: "right" }));
  const mdT = page.md ?? null;
  const mdLine = mdDayLine(page, lang);
  const mdCites = mdT?.citations ?? [];

  return (
    <Document title={`${L({ en: "Movement profile", is: "Hreyfiprófíll" })} - ${teamName} - ${d}`}>
      <BrandPage
        doc={L({ en: "Movement profile", is: "Hreyfiprófíll" })}
        context={`${teamName} · ${d}`}
        title={L({ en: "Movement profile", is: "Hreyfiprófíll" })}
        kicker={L({ en: "Load Intelligence", is: "Álagsgreining" })}
        subtitle={`${name(page.weekStart!, { day: "numeric", month: "short" })} – ${name(d, { weekday: "short", day: "numeric", month: "short" })} · ${weekCountText(week.sessions, week.matches, lang)}`}
        chips={[{ text: L({ en: "Shown, not judged", is: "Sýnt, ekki metið" }) }]}
        note={L({ en: "Catapult Football Movement Profile vs each player's own match. Shown, not judged. Never the readiness colour.", is: "Catapult Football Movement Profile miðað við eigin leik hvers leikmanns. Sýnt, ekki metið. Aldrei readiness-liturinn." })}
      >
        <Verdict
          label={L({ en: "Shown, not judged", is: "Sýnt, ekki metið" })}
          headline={dayHeadline(page, lang)}
          body={L({
            en: `Week so far: ${weekCountText(week.sessions, week.matches, "EN")}. No study gives a target for these movement types, so the numbers are compared with each player's own match, not judged.`,
            is: `Vikan hingað til: ${weekCountText(week.sessions, week.matches, "IS")}. Engin rannsókn gefur markmið fyrir þessar hreyfingar, svo tölurnar eru bornar saman við eigin leik hvers leikmanns en ekki metnar.`,
          })}
          confidence={day.profile ? L({ en: `Day: median of ${day.profile.players} players`, is: `Dagur: miðgildi ${day.profile.players} leikmanna` }) : undefined}
        />

        <Section
          wrap={false}
          title={L({ en: `The day - ${name(d)}`, is: `Dagurinn - ${name(d)}` })}
          hint={L({ en: "Squad median of players with a full session · % of the player's own match", is: "Miðgildi leikmanna með fulla æfingu · % af eigin leik leikmanns" })}
        >
          {day.profile ? (
            <FactRow facts={day.profile.bands.map((b) => ({
              value: pct(b.pctOfMatch),
              label: band(b.key),
              sub: L({ en: `${fmtDur(b.actualS)} in the session · ${fmtDur(b.matchS)} in a match`, is: `${fmtDur(b.actualS)} á æfingu · ${fmtDur(b.matchS)} í leik` }),
            }))} />
          ) : (
            <Bullets items={[L({ en: "Fewer than 3 players with a full session that day, so no squad picture.", is: "Færri en 3 leikmenn með fulla æfingu þann dag, svo engin mynd af hópnum." })]} />
          )}
        </Section>

        <Section
          wrap={false}
          title={L({ en: "The week so far", is: "Vikan hingað til" })}
          hint={L({
            en: `Each player's total from Monday (sessions and matches) ÷ own match = × a match · median of ${week.players} players${hasUsual ? ` · usual = the team's median of the last ${week.prior.length} weeks, a comparison, not a target` : ""}`,
            is: `Samtala hvers leikmanns frá mánudegi (æfingar og leikir) ÷ eigin leikur = × leikur · miðgildi ${week.players} leikmanna${hasUsual ? ` · venjulega = miðgildi liðsins síðustu ${week.prior.length} vikna, samanburður, ekki markmið` : ""}`,
          })}
        >
          <FactRow facts={week.bands.map((b) => ({
            value: fmtX(b.soFarX),
            label: band(b.key),
            sub: b.usualByNowX != null || b.usualWeekX != null
              ? L({ en: `usual by ${weekdayShort} ${fmtX(b.usualByNowX)} · full week ${fmtX(b.usualWeekX)}`, is: `venjulega fram að þessum degi ${fmtX(b.usualByNowX)} · heil vika ${fmtX(b.usualWeekX)}` })
              : L({ en: "no usual week yet", is: "engin venjuleg vika enn" }),
          }))} />
        </Section>

        {mdT && mdT.rows.some((r) => r.days > 0) && (
          <Section
            wrap={false}
            title={L({ en: "By match day: what the team usually does", is: "Eftir leikdegi: það sem liðið gerir venjulega" })}
            hint={L({
              en: `${name(mdT.from, { day: "numeric", month: "short" })} – ${name(mdT.to, { day: "numeric", month: "short" })} · median of full sessions, % of own match · "-" = fewer than 3 days · a comparison, not a target`,
              is: `${name(mdT.from, { day: "numeric", month: "short" })} – ${name(mdT.to, { day: "numeric", month: "short" })} · miðgildi fullra æfinga, % af eigin leik · „-“ = færri en 3 dagar · samanburður, ekki markmið`,
            })}
          >
            {mdLine && <Bullets items={[mdLine]} />}
            <Table
              dense
              size={8}
              cols={[{ label: "MD", width: 96 }, ...bandCols(), { label: L({ en: "Days", is: "Dagar" }), width: 34, align: "right" }]}
              rows={mdT.rows.map((r) => [
                `${mdName(r.md)}${r.md === mdT.selectedMd ? L({ en: " (this day)", is: " (þessi dagur)" }) : ""}`,
                ...FMP_BANDS.map((b) => pct(r.pct[b])),
                String(r.days),
              ])}
            />
            <Bullets size={8} items={[
              L({ en: "Research beside it, for related GPS measures on the day type the calendar plans (a different measure from these bands: counts and metres, not seconds in a movement class, so the numbers don't carry over):", is: "Rannsóknir til hliðsjónar, fyrir skyldar GPS-mælingar á þeirri dagsgerð sem dagatalið setur (önnur mæling en þessi bönd: fjöldi og metrar, ekki sekúndur í hreyfiflokki, svo tölurnar flytjast ekki yfir):" }),
              ...mdT.rows.filter((r) => r.research).map((r) => `${mdName(r.md)} - ${mdResearchText(r.research!, lang)}${mdResearchSource(r.research!) ? ` (${mdResearchSource(r.research!)})` : ""}`),
            ]} />
          </Section>
        )}

        <Section title={L({ en: "Day by day", is: "Dag fyrir dag" })} hint={L({ en: "Squad median, % of a match", is: "Miðgildi hóps, % af leik" })}>
          <Table
            dense
            size={8}
            cols={[{ label: L({ en: "Day", is: "Dagur" }), flex: 1.3 }, ...bandCols(), { label: L({ en: "Players", is: "Leikmenn" }), width: 50, align: "right" }]}
            rows={week.days.filter((x) => !x.after).map((x) => [
              `${name(x.date, { weekday: "short", day: "numeric", month: "short" })}${x.isMatch ? L({ en: " · match", is: " · leikur" }) : ""}`,
              ...FMP_BANDS.map((b) => (x.profile ? pct(x.profile.bands.find((c) => c.key === b)?.pctOfMatch ?? null) : "-")),
              x.players ? String(x.players) : L({ en: "no session", is: "engin æfing" }),
            ])}
          />
        </Section>

        {/* Starts a new page: the squad read fills page 1, and a heading alone at its foot reads badly. */}
        <Section break title={L({ en: `The day per player - ${name(d)}`, is: `Dagurinn á leikmann - ${name(d)}` })} hint={L({ en: "Each cell: min:sec · % of the player's own match. (s) = shortened session, not in the median. (t) = team match used (fewer than 3 own near-full matches).", is: "Hver reitur: mín:sek · % af eigin leik leikmanns. (s) = stytt æfing, ekki í miðgildinu. (t) = leikur liðs notaður (færri en 3 eigin næstum-heilir leikir)." })}>
          <Table
            dense
            size={8}
            cols={[{ label: L({ en: "Player", is: "Leikmaður" }), flex: 1.5 }, ...bandCols()]}
            rows={day.players.map((p) => [
              `${p.name}${p.partial ? " (s)" : ""}${p.refSource === "team" ? " (t)" : ""}`,
              ...FMP_BANDS.map((b) => { const c = p.bands.find((x) => x.key === b); return `${fmtDur(c?.actualS ?? null)} · ${pct(c?.pctOfMatch ?? null)}`; }),
            ])}
          />
        </Section>

        <Section title={L({ en: "The week so far per player (× a match)", is: "Vikan hingað til á leikmann (× leikur)" })}>
          <Table
            dense
            size={8}
            cols={[{ label: L({ en: "Player", is: "Leikmaður" }), flex: 1.5 }, { label: L({ en: "Sessions", is: "Æfingar" }), width: 46, align: "right" }, { label: L({ en: "Matches", is: "Leikir" }), width: 42, align: "right" }, ...bandCols()]}
            rows={week.perPlayer.map((p) => [p.name, String(p.sessions), String(p.matches), ...FMP_BANDS.map((b) => fmtX(p.x[b]))])}
          />
        </Section>

        {week.prior.length > 0 && (
          <Section title={L({ en: "Previous weeks (squad median, × a match)", is: "Fyrri vikur (miðgildi hóps, × leikur)" })} hint={L({ en: `Each cell: full week · up to ${weekdayShort}. A week with two matches reads higher.`, is: "Hver reitur: heil vika · fram að sama vikudegi. Vika með tvo leiki verður hærri." })}>
            <Table
              dense
              size={8}
              cols={[{ label: L({ en: "Week of", is: "Vika frá" }), flex: 1 }, { label: L({ en: "Sessions", is: "Æfingar" }), width: 46, align: "right" }, { label: L({ en: "Matches", is: "Leikir" }), width: 42, align: "right" }, ...bandCols(1.2)]}
              rows={week.prior.map((w) => [
                name(w.weekStart, { day: "numeric", month: "short" }), String(w.sessions), String(w.matches),
                ...FMP_BANDS.map((b) => `${fmtX(w.weekX[b])} · ${fmtX(w.byNowX[b])}`),
              ])}
            />
          </Section>
        )}

        <View wrap={false}>
          <Section title={L({ en: "How it's calculated", is: "Hvernig þetta er reiknað" })}>
            <Bullets size={8.25} items={[
              L({ en: "Catapult's Football Movement Profile: the seconds the movement sensor classed as fast running in a line (Running High), moderate-pace running in a line (Running Medium), sharp speed changes and turns (Dynamic High) and moderate ones (Dynamic Medium). Works indoors too.", is: "Football Movement Profile frá Catapult: sekúndurnar sem hreyfiskynjarinn flokkaði sem hratt hlaup í beinni línu (Running High), miðlungshratt hlaup í beinni línu (Running Medium), snarpar hraðabreytingar og stefnubreytingar (Dynamic High) og miðlungs (Dynamic Medium). Mælist líka innanhúss." }),
              L({ en: "Each player's match = median of the player's own near-full matches (80+ min, last ~11 weeks), the team's when there are fewer than 3. The same matches as the \"Did we do enough?\" card.", is: "Leikur hvers leikmanns = miðgildi eigin næstum-heilu leikja leikmanns (80+ mín, síðustu ~11 vikur), liðsins ef þeir eru færri en 3. Sömu leikir og spjaldið „Gerðum við nóg?“." }),
              L({ en: "Shown, never judged: no study gives a share of a match per day or per week for these bands. The team's previous weeks are what the team usually does, not what it should do.", is: "Sýnt, aldrei metið: engin rannsókn gefur hlutfall af leik á dag eða viku fyrir þessi bönd. Fyrri vikur liðsins eru það sem liðið gerir venjulega, ekki það sem það á að gera." }),
              L({ en: "By match day: each training day in the last 200 days gets its MD from the fixtures (a day right after a game is MD+1 or MD+2 and is left out). The verdict on accelerations and braking is on the \"Did we do enough?\" card.", is: "Eftir leikdegi: hver æfingadagur síðustu 200 daga fær MD út frá leikjum (dagur strax eftir leik er MD+1 eða MD+2 og er ekki með). Dómurinn um hraðanir og hemlanir er á spjaldinu „Gerðum við nóg?“." }),
            ]} />
            <Provenance>{`${L({ en: "Rule-computed, no AI. Source", is: "Reiknað eftir reglum, engin gervigreind. Heimild" })}: ${[...page.citations, ...mdCites].join("; ")}.`}</Provenance>
          </Section>
        </View>
      </BrandPage>
    </Document>
  );
}

export async function downloadMovementProfilePdf(page: MovementPage, teamName: string, lang: MpLang) {
  await downloadPdf(() => <MovementProfilePdfDoc page={page} teamName={teamName} lang={lang} />, `${fileSafe(`movement-profile-${teamName}-${page.date}`)}.pdf`);
}
