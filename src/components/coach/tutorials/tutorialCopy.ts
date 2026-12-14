/**
 * Coach tutorial content — bilingual, one entry per coach page.
 *
 * Source: docs/MicroPulse-notkun-leidarvisir.pdf (the coach usage guide, already
 * EN+IS). Surfaced as a "How to use this page" overlay from each page's header
 * (see CoachTutorialModal + PagePurpose). Text-only + one embedded overview video
 * on `today`; no screenshots (they go stale). Plain language, explainability-first
 * — the same "verdict → why → details" spirit the pages themselves follow.
 *
 * To add a tutorial to another page: add a slug here and pass it to that page's
 * <PagePurpose tutorial="…" />. The link only appears where a slug exists.
 */

export type Bi = { en: string; is: string };

export type TutorialSlug =
  | "overview"
  | "today"
  | "squad"
  | "load-rpe"
  | "heart-rate-intelligence"
  | "readiness-outlook"
  | "week-setup"
  | "command-center"
  | "needs-attention"
  | "decision-summary"
  | "unfamiliar-load"
  | "load-intelligence"
  | "load-verdict"
  | "gps-load-signals"
  | "foster-monotony-strain"
  | "md-hsr-comparison"
  | "mli"
  | "metabolic-load"
  | "quadrant"
  | "indoor-load"
  | "decel-intelligence"
  | "ima-intelligence"
  | "weekly-ima"
  | "ima-free-running"
  | "stride-length"
  | "match-movement"
  | "player-game-report"
  | "match-intensity"
  | "position-comparison"
  | "post-match-recovery"
  | "train-like-you-play"
  | "weekly-periodization"
  | "injury-pattern-analysis"
  | "hsr-intelligence"
  | "return-to-training"
  | "injury-rtp"
  | "progressive-overload"
  | "custom-programmes"
  | "strength-build"
  | "force-plate-assessment"
  | "readiness-swings"
  | "readiness-trends"
  | "player-stats"
  | "player-stats-basketball"
  | "total-player-analysis"
  | "power-curve-intelligence"
  | "availability-board"
  | "game-plan-fit"
  | "form-vs-state"
  | "conditioning"
  | "hr-ex-protocol"
  | "isometric-protocols";

export type TutorialSection = { heading: Bi; body: Bi[] };

export type Tutorial = {
  title: Bi;
  intro?: Bi;
  /** Third-party embed URL (iframe), overview video for this page (optional). */
  videoEmbedUrl?: string;
  /**
   * Responsive-iframe aspect ratio as a padding-top %, taken from the embed's own
   * wrapper. Defaults to "56.25%" (16:9); set e.g. "75%" for a 4:3 source so the
   * video fills the frame without letterboxing.
   */
  videoAspectPaddingTop?: string;
  sections: TutorialSection[];
  /** Optional "go deeper" link to a full blog/education article (rendered as a
   *  link at the foot of the overlay). Same-origin path, e.g. /blog/<slug>. */
  furtherReading?: { label: Bi; href: string };
};

// Overview video for the Today tutorial (Vimeo embed) — a fresh walkthrough of
// how the whole Today page works, matching the current layout (Command Center →
// Needs attention → Decision Summary → S&C signals). 16:9 embed, so the entry no
// longer sets videoAspectPaddingTop. The completeness test allows `today` to
// carry a page-overview video.
const TODAY_VIDEO: string | undefined =
  "https://player.vimeo.com/video/1213817578?h=a74b01ae69&badge=0&autopause=0&player_id=0&app_id=58479";

// The whole-system intro ("How to use MicroPulse — the system looks big, you only
// need Today", a ~4-min overview; source deck docs/MicroPulse-how-to-use-Pictory.pptx).
// Powers the `overview` slug, opened from the "How MicroPulse works" button in the
// Today tab bar (next to the Today page walkthrough). 16:9.
const OVERVIEW_VIDEO =
  "https://player.vimeo.com/video/1212261552?h=0c3eb76e3d&badge=0&autopause=0&player_id=0&app_id=58479";

// Decel Intelligence page walkthrough (Vimeo). Content mirrors
// docs/load-guides/MicroPulse-Decel-Intelligence-full-page-explained.pdf.
const DECEL_VIDEO =
  "https://player.vimeo.com/video/1212263631?h=5652ad6f84&badge=0&autopause=0&player_id=0&app_id=58479";

// IMA Intelligence page walkthrough (Vimeo). Content mirrors
// docs/load-guides/MicroPulse-IMA-Intelligence-full-page-explained.pdf.
const IMA_VIDEO =
  "https://player.vimeo.com/video/1212270885?h=e7fee7a2f0&badge=0&autopause=0&player_id=0&app_id=58479";

// Match Movement page walkthrough (Vimeo). Content mirrors
// docs/load-guides/MicroPulse-Match-Movement-full-page-explained.pdf.
const MATCH_MOVEMENT_VIDEO =
  "https://player.vimeo.com/video/1212417376?h=bffde1c0ce&badge=0&autopause=0&player_id=0&app_id=58479";
const READINESS_SWINGS_VIDEO =
  "https://player.vimeo.com/video/1215482326?h=2633ff82c4&title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479";
const READINESS_TRENDS_VIDEO =
  "https://player.vimeo.com/video/1215487856?h=51dcb9d9b7&title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479";
const PLAYER_GAME_REPORT_VIDEO =
  "https://player.vimeo.com/video/1212439785?h=2fa2fe312f&title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479";
const WEEKLY_PERIODIZATION_VIDEO =
  "https://player.vimeo.com/video/1215527384?h=19259f1c4b&title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479";
// Player Season Analysis page walkthrough (Vimeo) — Wyscout/StatsBomb season read.
const PLAYER_SEASON_ANALYSIS_VIDEO =
  "https://player.vimeo.com/video/1216775685?h=0bd715c1d4&title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479";
// Total Player Analysis page walkthrough (Vimeo) — footballer + athlete dual read.
const TOTAL_PLAYER_ANALYSIS_VIDEO =
  "https://player.vimeo.com/video/1216778412?h=d2a89df9c6&title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479";

// Indoor Load page walkthrough (Vimeo). Content mirrors
// docs/load-guides/MicroPulse-Indoor-Load-full-page-explained.pdf.
const INDOOR_LOAD_VIDEO =
  "https://player.vimeo.com/video/1212426403?h=8bfdc0ca29&badge=0&autopause=0&player_id=0&app_id=58479";

// Quadrant Intelligence page walkthrough (Vimeo). Content mirrors
// docs/load-guides/MicroPulse-Load-Quadrant-guide.pdf.
const QUADRANT_VIDEO =
  "https://player.vimeo.com/video/1212433865?h=4f2266a7c3&badge=0&autopause=0&player_id=0&app_id=58479";

// Position Comparison page walkthrough (Vimeo). Content mirrors
// docs/load-guides/MicroPulse-Position-Comparison-full-page-explained.pdf.
const POSITION_COMPARISON_VIDEO =
  "https://player.vimeo.com/video/1212444461?h=248ab8e3ff&title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479";

// Post-match Recovery page walkthrough (Vimeo). Content mirrors
// docs/load-guides/MicroPulse-Post-match-Recovery-full-page-Pictory.pptx (EN-only
// source — the Icelandic below is translated, not lifted from the deck).
const POST_MATCH_RECOVERY_VIDEO =
  "https://player.vimeo.com/video/1212447762?h=272986f3fd&badge=0&autopause=0&player_id=0&app_id=58479";

// Train like you Play page walkthrough (Vimeo). Content mirrors
// docs/load-guides/MicroPulse-Train-like-you-Play-full-page-explained.pdf.
const TRAIN_LIKE_YOU_PLAY_VIDEO =
  "https://player.vimeo.com/video/1212456357?h=78f5d93153&badge=0&autopause=0&player_id=0&app_id=58479";

// Injury Pattern Analysis page walkthrough (Vimeo). Content mirrors
// docs/load-guides/MicroPulse-Injury-Pattern-Analysis-full-page-explained.pdf.
// The page is /coach/injuries (no PagePurpose there — opened via CoachTutorialButton).
const INJURY_PATTERN_VIDEO =
  "https://player.vimeo.com/video/1212461431?h=51fdcef6e0&badge=0&autopause=0&player_id=0&app_id=58479";

// HSR Intelligence page walkthrough (Vimeo). Content mirrors
// docs/load-guides/MicroPulse-HSR-Intelligence-full-page-explained.pdf.
const HSR_VIDEO =
  "https://player.vimeo.com/video/1212478746?h=bca1c2d026&title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479";

// Return-to-Training page walkthrough (Vimeo). Content mirrors
// docs/load-guides/MicroPulse-Return-to-Training-full-page-explained.pdf.
// This embed is 4:3 (the deck gave padding-top 75%), so the entry sets
// videoAspectPaddingTop to fill the frame without letterboxing.
const RETURN_TO_TRAINING_VIDEO =
  "https://player.vimeo.com/video/1212559489?h=69dfd294cc&badge=0&autopause=0&player_id=0&app_id=58479";

// Week Setup page walkthrough (Vimeo). Content mirrors
// docs/load-guides/MicroPulse-Week-Setup-full-page-explained.pdf.
const WEEK_SETUP_VIDEO =
  "https://player.vimeo.com/video/1212562893?h=4499ed9ccc&badge=0&autopause=0&player_id=0&app_id=58479";

// Squad (S&C surface) tab walkthrough (Vimeo). Content mirrors
// docs/load-guides/MicroPulse-Squad-full-page-explained.pdf. The Squad tab lives on
// the Dashboard (?tab=squad) — opened via CoachTutorialButton in its header.
const SQUAD_VIDEO =
  "https://player.vimeo.com/video/1212673411?h=82d20a9d63&badge=0&autopause=0&player_id=0&app_id=58479";

// Load & RPE tab walkthrough (Vimeo). Content mirrors
// docs/load-guides/MicroPulse-Load-and-RPE-full-page-explained.pdf. This is the
// internal-load hub tab on the Dashboard (?tab=load), distinct from the external
// Load Intelligence page — opened via CoachTutorialButton in its header.
const LOAD_RPE_VIDEO =
  "https://player.vimeo.com/video/1212714454?h=06793c9915&badge=0&autopause=0&player_id=0&app_id=58479";

// Progressive Overload build-plan walkthrough (Vimeo). Content mirrors
// docs/load-guides/MicroPulse-Progressive-Overload-full-page-explained.pdf.
// This embed is 4:3 (the deck gave padding-top 75%), so the entry sets
// videoAspectPaddingTop to fill the frame without letterboxing.
const PROGRESSIVE_OVERLOAD_VIDEO =
  "https://player.vimeo.com/video/1212718673?h=d6875c2b0d&badge=0&autopause=0&player_id=0&app_id=58479";

// Custom Programmes (strength microdose builder) walkthrough (Vimeo). Content mirrors
// docs/load-guides/MicroPulse-Custom-Programmes-full-page-explained.pdf. Page is
// /coach/custom-templates (no PagePurpose there — opened via CoachTutorialButton).
const CUSTOM_PROGRAMMES_VIDEO =
  "https://player.vimeo.com/video/1212921107?h=a0797157bc&badge=0&autopause=0&player_id=0&app_id=58479";

// Injury / RTP tab walkthrough (Vimeo). Content mirrors
// docs/load-guides/MicroPulse-Injury-RTP-full-page-explained.pdf. The tab lives on
// the Dashboard (RtpTab.tsx, /coach?tab=rtp) — opened via CoachTutorialButton there.
const INJURY_RTP_VIDEO =
  "https://player.vimeo.com/video/1212618014?h=5790c4dc6b&badge=0&autopause=0&player_id=0&app_id=58479";

// Heart Rate Intelligence page walkthrough (Vimeo). Content mirrors
// docs/load-guides/MicroPulse-Heart-Rate-Intelligence-full-page-explained.pdf.
const HEART_RATE_VIDEO =
  "https://player.vimeo.com/video/1213085669?h=88c22b780e&badge=0&autopause=0&player_id=0&app_id=58479";

// Load Intelligence page walkthrough (Vimeo). Content mirrors
// docs/load-guides/MicroPulse-Load-Intelligence-full-page-explained.pdf. 16:9 embed.
const LOAD_INTELLIGENCE_VIDEO =
  "https://player.vimeo.com/video/1213297766?h=0c22269176&badge=0&autopause=0&player_id=0&app_id=58479";

// Metabolic Load Score card walkthrough (Vimeo). Accompanies the 'metabolic-load'
// section how-to on the Load Intelligence page. 16:9 embed.
const METABOLIC_LOAD_VIDEO =
  "https://player.vimeo.com/video/1213511173?h=0af8b120bc&title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479";

// Mechanical Load Index (MLI) card walkthrough (Vimeo). Accompanies the 'mli'
// section how-to on the Load Intelligence page. 16:9 embed.
const MLI_VIDEO =
  "https://player.vimeo.com/video/1213516101?h=566224f04a&title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479";

// Training Monotony & Strain card walkthrough (Vimeo). Accompanies the
// 'foster-monotony-strain' section how-to on the Load Intelligence page. 16:9 embed.
const FOSTER_MONOTONY_STRAIN_VIDEO =
  "https://player.vimeo.com/video/1213520802?h=cb827e1baa&title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479";

// Needs attention panel walkthrough (Vimeo). Accompanies the 'needs-attention'
// section how-to on the coach Today page. 16:9 embed.
const NEEDS_ATTENTION_VIDEO =
  "https://player.vimeo.com/video/1213613807?h=9a56989c69&title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479";

// Decision Summary card walkthrough (Vimeo). Accompanies the 'decision-summary'
// section how-to on the coach Today page. 16:9 embed.
const DECISION_SUMMARY_VIDEO =
  "https://player.vimeo.com/video/1213623232?h=94e587a71a&title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479";

// Today Command Center walkthrough (Vimeo). Accompanies the 'command-center'
// section how-to — the squad hero at the top of the coach Today page. 16:9 embed.
const COMMAND_CENTER_VIDEO =
  "https://player.vimeo.com/video/1213815115?h=453ae63e87&badge=0&autopause=0&player_id=0&app_id=58479";

// Unfamiliar Load card walkthrough (Vimeo). Accompanies the 'unfamiliar-load'
// section how-to on the coach Today page. 16:9 embed.
const UNFAMILIAR_LOAD_VIDEO =
  "https://player.vimeo.com/video/1213661380?h=65b117b841&title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479";

// Weekly IMA Load card walkthrough (Vimeo). Accompanies the 'weekly-ima' section
// how-to on the IMA Intelligence page — how to read the projection dial. 16:9 embed.
const WEEKLY_IMA_VIDEO =
  "https://player.vimeo.com/video/1213848475?h=bc44f60edd&title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479";

// IMA Free Running distance card walkthrough (Vimeo). Accompanies the
// 'ima-free-running' section how-to on the IMA Intelligence page — distance in
// long continuous runs (IMA FR runs ≥18 s; bout-duration bands, not
// speed) + total + ACWR. 16:9 embed.
const IMA_FREE_RUNNING_VIDEO =
  "https://player.vimeo.com/video/1213855401?h=8e52b262d2&title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479";

// Stride Length card walkthrough (Vimeo). Accompanies the 'stride-length' section
// how-to on the IMA Intelligence page — "is he still pushing or just turning his
// legs over?" (distance ÷ strides in long continuous runs ≥18 s). 16:9 embed.
const STRIDE_LENGTH_VIDEO =
  "https://player.vimeo.com/video/1213879045?h=919ac1919c&title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479";

export const TUTORIALS: Record<TutorialSlug, Tutorial> = {
  "isometric-protocols": {
    title: { en: "How to use the Isometric Protocols", is: "Hvernig á að nota Ísómetrísku prótokollin" },
    intro: {
      en: "This is a library of evidence-based isometric protocols — pushing/holding against a resistance that does not move — for rehab, injury prevention, performance and low-fatigue maintenance. Filter by category, open a protocol for its phases, dose and citations, and copy the exercises to your session. Below is the short 'why' behind the method; the full evidence write-up is linked at the foot.",
      is: "Þetta er safn af evidence-based ísómetrískum prótokollum — að ýta/halda gegn mótstöðu sem hreyfist ekki — fyrir endurhæfingu, forvarnir, frammistöðu og lág-þreytu viðhald. Síaðu eftir flokki, opnaðu prótokoll fyrir fasa, skammt og heimildir, og afritaðu æfingarnar í æfinguna þína. Hér að neðan er stutta „af hverju“ á bak við aðferðina; full yfirferð er tengd neðst.",
    },
    sections: [
      {
        heading: { en: "Push vs hold — pick by goal", is: "Ýta á móti halda — veldu eftir markmiði" },
        body: [
          {
            en: "There are two kinds and they adapt the body differently. Overcoming ('push', PIMA) drives against something fixed — best for maximal strength and rate of force. Yielding ('hold', HIMA) resists a load to keep a position — best for muscle/tissue (thickness, tendon) and controlled-load tolerance in rehab. Each protocol here is tagged with its type so you can match the method to the target.",
            is: "Til eru tvær gerðir sem aðlaga líkamann ólíkt. Overcoming („ýta“, PIMA) ýtir gegn föstu — best fyrir hámarksstyrk og krafthraða. Yielding („halda“, HIMA) heldur stöðu gegn álagi — best fyrir vöðva/vef (þykkt, sin) og stýrt álagsþol í endurhæfingu. Hvert prótokoll er merkt með sinni gerð svo þú getir passað aðferðina við markmiðið.",
          },
        ],
      },
      {
        heading: { en: "Dose — hold long, several angles, keep it in", is: "Skammtur — haltu lengi, nokkur horn, haltu því inni" },
        body: [
          {
            en: "For strength that transfers, use ~3–5 second sustained holds near-maximal for a handful of quality reps — a longer sustained hold beats a quick pulse (rapid ~1-second reps stay the pick for pure rate of force). Train two or three joint angles across the movement (e.g. 90° and 120° knee), biased to longer muscle lengths. Keep a small dose in the programme year-round rather than in on/off blocks.",
            is: "Fyrir styrk sem yfirfærist, notaðu ~3–5 sekúndna haldnar lotur nálægt hámarki fyrir nokkrar gæða-endurtekningar — lengra hald slær hraða púlsinn (hraðar ~1 sek endurtekningar eru enn valið fyrir hreinan krafthraða). Æfðu tvö til þrjú liðhorn yfir hreyfinguna (t.d. 90° og 120° hné), með áherslu á lengri vöðvalengd. Haltu litlum skammti inni í prógramminu allt árið frekar en í á/af blokkum.",
          },
        ],
      },
      {
        heading: { en: "When to use it", is: "Hvenær á að nota það" },
        body: [
          {
            en: "Isometrics load the athlete meaningfully with far less fatigue than heavy dynamic lifting, so lean on them close to a match or in congested weeks when you want the strength stimulus without paying for it on match day. A brief maximal isometric — an isometric mid-thigh pull — also primes power/sprint/plyo work if done a minute or two before. For tendon, favour short, frequent held loading.",
            is: "Ísómetría hleður íþróttamanninn marktækt með mun minni þreytu en þung dýnamísk lyfting, svo reiddu þig á hana nálægt leik eða í leikjaþéttum vikum þegar þú vilt styrktar-áreitið án þess að borga fyrir það á leikdegi. Stutt hámarks ísómetría — ísómetrískt mid-thigh pull — örvar líka afl-/sprett-/plyo-vinnu ef gert mínútu eða tvær á undan. Fyrir sin, veldu stutt, tíð haldin álög.",
          },
          {
            en: "Honesty note: the once-popular claim that a bout of isometrics gives immediate pain relief in tendinopathy has not consistently replicated — use isometrics there for load tolerance and adaptation at low irritability, not a promise of instant analgesia. Screening/training support only; pain or red flags go to the clinician.",
            is: "Heiðarleiki: sú vinsæla fullyrðing að ein lota af ísómetríu gefi tafarlausa verkjastillingu í tendinopathy hefur ekki staðist áreiðanlega — notaðu ísómetríu þar fyrir álagsþol og aðlögun með lágri ertingu, ekki loforð um tafarlausa verkjastillingu. Aðeins skimunar-/þjálfunarstuðningur; verkir eða rauð flögg fara til sjúkraþjálfara/læknis.",
          },
        ],
      },
      {
        heading: { en: "Measure it", is: "Mældu það" },
        body: [
          {
            en: "Isometrics reward measurement. The isometric mid-thigh pull on a force plate gives peak force, rate of force development (often more sensitive to fatigue than peak force) and left/right asymmetry from a single test; paired with a countermovement jump, the ratio (dynamic strength index) tells you whether the athlete needs more maximal strength or more fast/ballistic work. Re-test every few weeks to see the strength actually show up.",
            is: "Ísómetría verðlaunar mælingu. Ísómetrískt mid-thigh pull á kraftplötu gefur hámarkskraft, krafthraða (oft næmara fyrir þreytu en hámarkskraftur) og vinstri/hægri ósamhverfu úr einu prófi; parað við countermovement-stökk segir hlutfallið (dynamic strength index) þér hvort íþróttamaðurinn þarf meiri hámarksstyrk eða meiri hraða/ballistíska vinnu. Endur-prófaðu á nokkurra vikna fresti til að sjá styrkinn skila sér.",
          },
        ],
      },
    ],
    furtherReading: {
      label: { en: "Read the full evidence article", is: "Lesa alla fræðslugreinina" },
      href: "/blog/isometrisk-styrktarthjalfun-lidsithrottir",
    },
  },
  overview: {
    title: { en: "How MicroPulse works", is: "Hvernig MicroPulse virkar" },
    intro: {
      en: "The system looks big — but you only need one page. MicroPulse does a lot (training load, player wellness, return-to-training, match reports, strength planning, CMJ & force tests), so it looks complex. You don't need all of it every day: there's one page that pulls it together. This is the three-minute daily routine for the head coach.",
      is: "Kerfið lítur stórt út — en þú þarft bara eina síðu. MicroPulse gerir margt (æfingaálag, líðan leikmanna, endurkomu, leikjaskýrslur, styrktarskipulag, CMJ- og kraftpróf), svo það lítur flókið út. Þú þarft ekki allt af því á hverjum degi: það er ein síða sem dregur það saman. Þetta er þriggja mínútna dagleg rútína aðalþjálfarans.",
    },
    videoEmbedUrl: OVERVIEW_VIDEO,
    sections: [
      {
        heading: { en: "Meet Today — your home screen", is: "Kynntu þér Today — heimaskjáinn þinn" },
        body: [
          {
            en: "Today reads every signal and gives one answer per player. Most “pages” are just tabs on Today (trends, volatility, neuromuscular fatigue, strength, MD comparison, return-to-training) — they open inside Today, not separate places to learn. The standalone “Intelligence” pages (Load, Indoor, Decel, IMA) are optional deep-dives: you open them to answer “why”, not as part of the daily routine.",
            is: "Today les öll merkin og gefur eitt svar á leikmann. Flestar „síður“ eru bara flipar á Today (þróun, óstöðugleiki, taugavöðva-þreyta, styrkur, MD-samanburður, endurkoma) — þær opnast inni í Today, ekki sérstakir staðir til að læra. Sjálfstæðu „Intelligence“-síðurnar (Load, Indoor, Decel, IMA) eru valkvæðar djúpkafanir: þú opnar þær til að svara „af hverju“, ekki sem hluta af daglegu rútínunni.",
          },
        ],
      },
      {
        heading: { en: "Your morning: three minutes", is: "Morgunninn þinn: þrjár mínútur" },
        body: [
          {
            en: "1) Open Today and read the top verdict with the confidence beside it. 2) Read the squad split — ready / modified / recovery; a green squad means carry on. 3) Check the flagged players — each amber or red gets an action and a reason you can act on. If nobody is flagged, you're done.",
            is: "1) Opnaðu Today og lestu efstu niðurstöðuna með örygginu við hliðina. 2) Lestu skiptingu hópsins — klár / aðlagað / endurheimt; grænn hópur þýðir haltu áfram. 3) Athugaðu flögguðu leikmennina — hver gulur eða rauður fær aðgerð og ástæðu sem þú getur brugðist við. Ef enginn er flaggaður ertu búinn.",
          },
          {
            en: "The layered read lets you choose the depth: the verdict — one colour, one sentence (~5 s); the why — two or three plain facts, no click needed (~15 s); the details — tables, ACWR, jargon, only if you open them. And it tells you when it doesn't know: every verdict shows how much data is behind it, and missing is shown as missing, never as zero.",
            is: "Lagskipti lesturinn lætur þig velja dýptina: niðurstaðan — einn litur, ein setning (~5 sek); ástæðan — tvær til þrjár einfaldar staðreyndir, enginn smellur (~15 sek); smáatriðin — töflur, ACWR, fagorð, bara ef þú opnar þau. Og það segir þér þegar það veit ekki: hver niðurstaða sýnir hversu mikil gögn eru á bak við hana, og það sem vantar er sýnt sem vantandi, aldrei sem núll.",
          },
        ],
      },
      {
        heading: { en: "What you keep fed", is: "Hvað þú þarft að halda við" },
        body: [
          {
            en: "Today reads everything automatically — but only what arrives. Five small inputs keep it accurate: check-ins (players, before training — your job is the reminder), week setup (once a week: matches and day tags), match minutes (after each match), RPE / post-training (one number after a session), and approving players (when a badge shows in Admin). None takes long; skip them and Today just gets more cautious than it needs to be.",
            is: "Today les allt sjálfkrafa — en aðeins það sem berst. Fimm lítil inntök halda því réttu: check-in (leikmenn, fyrir æfingu — þitt hlutverk er áminningin), vikuskipulag (einu sinni í viku: leikir og dagmerki), leikmínútur (eftir hvern leik), RPE / post-training (ein tala eftir æfingu), og að samþykkja leikmenn (þegar merki birtist í Admin). Ekkert tekur langan tíma; sleppirðu þeim verður Today bara varkárara en það þarf.",
          },
          {
            en: "The reminder is the coach's job. A coach's start-of-day nudge drives more check-ins than automated push notifications — our own club data, not a guess. Check-ins are the core signal behind the colour, and the best compliance we've seen comes from the coach who reminds, not the club with the most automation.",
            is: "Áminningin er hlutverk þjálfarans. Morgunhvatning frá þjálfara skilar fleiri check-in en sjálfvirkar push-tilkynningar — okkar eigin félagsgögn, ekki ágiskun. Check-in eru kjarnamerkið á bak við litinn, og besta skráningarhlutfallið sem við höfum séð kemur frá þjálfaranum sem minnir á, ekki félaginu með mestu sjálfvirknina.",
          },
        ],
      },
      {
        heading: { en: "Go deeper only to answer “why”", is: "Farðu dýpra aðeins til að svara „af hverju“" },
        body: [
          {
            en: "Open a deep page only when you have a question: “Building or easing?” → Load Intelligence. “Runs a lot but feels harder?” → Quadrant. “Indoor load, no GPS?” → Indoor Load. “Under on hard stops?” → Decel Intelligence. “Ramp back after injury?” → Return-to-Training. “Is it delivering? (for the board)” → Injury Pattern Analysis. Same layered read everywhere — even the deep pages open with a one-word verdict.",
            is: "Opnaðu djúpa síðu aðeins þegar þú hefur spurningu: „Að byggja upp eða létta?“ → Load Intelligence. „Hleypur mikið en finnst þyngra?“ → Quadrant. „Innanhússálag, enginn GPS?“ → Indoor Load. „Undir í hörðum stöðvunum?“ → Decel Intelligence. „Uppbygging eftir meiðsli?“ → Return-to-Training. „Skilar þetta? (fyrir stjórn)“ → Injury Pattern Analysis. Sami lagskipti lesturinn alls staðar — jafnvel djúpu síðurnar opnast með eins-orðs niðurstöðu.",
          },
        ],
      },
      {
        heading: { en: "It advises. You decide.", is: "Það ráðleggur. Þú ákveður." },
        body: [
          {
            en: "Daily: open Today, read the split, check any non-green colour, remind players. Weekly: set up the week, enter match minutes, log injuries as they happen. Rules decide, the AI explains — never the other way round. Override anything; it's logged with a reason.",
            is: "Daglega: opnaðu Today, lestu skiptinguna, athugaðu hvern lit sem er ekki grænn, minntu leikmenn á. Vikulega: settu upp vikuna, sláðu inn leikmínútur, skráðu meiðsli þegar þau verða. Reglurnar ákveða, gervigreindin útskýrir — aldrei öfugt. Hnekktu hverju sem er; það er skráð með ástæðu.",
          },
        ],
      },
    ],
  },
  today: {
    title: { en: "How to use the Today page", is: "Hvernig á að nota Today-síðuna" },
    intro: {
      en: "Today is the command center — the one page a coach opens every morning and the only one he needs if all is well. It reads every signal from every other page and returns a single decision per player, built in layers: a five-second verdict on top, the plain “why” and the 2–3 players who need attention without a click, and the full per-player detail plus the S&C signals behind toggles. This is the page the whole system exists to produce.",
      is: "Today er stjórnstöðin — eina síðan sem þjálfarinn opnar á hverjum morgni og sú eina sem hann þarf ef allt er í lagi. Hún les öll merkin frá öllum hinum síðunum og skilar einni ákvörðun á leikmann, byggð í lögum: fimm sekúndna niðurstaða efst, einfalt „af hverju“ og þeir 2–3 leikmenn sem þurfa athygli án þess að smella, og full per-leikmann sundurliðun auk S&C-merkja á bak við flipa. Þetta er síðan sem allt kerfið er til að framleiða.",
    },
    ...(TODAY_VIDEO ? { videoEmbedUrl: TODAY_VIDEO } : {}),
    sections: [
      {
        heading: { en: "Read the page in 30 seconds", is: "Lestu síðuna á 30 sekúndum" },
        body: [
          {
            en: "Read the verdict and the confidence — if it's all green, that's all you need. Scan the “Needs attention” names. If a player is flagged, open his drawer for the “why” + the counterfactual. The Decision Summary gives the per-player decision; the S&C signals sit in their own box below. Everything else is one toggle away.",
            is: "Lestu niðurstöðuna og öryggið — ef allt er grænt er það allt sem þú þarft. Skoðaðu „Needs attention“ nöfnin. Ef leikmaður er flaggaður, opnaðu spjaldið hans fyrir „af hverju“ + mótdæmið. Decision Summary gefur per-leikmann ákvörðunina; S&C-merkin sitja í sínum eigin kassa fyrir neðan. Allt annað er einum flipa undan.",
          },
        ],
      },
      {
        heading: { en: "The command-center verdict (the 5-second read)", is: "Stjórnstöðvar-niðurstaðan (5-sek lesturinn)" },
        body: [
          {
            en: "At the top is one sentence (“Rest day — no session for the squad”) with the confidence beside it (e.g. “High confidence · 24/25 checked in”). Four tiles split the squad: READY / MODIFIED / RECOVERY and the outlook for tomorrow. “Auto-lock 30 min before session” freezes the decision so everyone sees the same answer. This is all most days need.",
            is: "Efst er ein setning („Rest day — no session for the squad“) með örygginu við hliðina (t.d. „High confidence · 24/25 checked in“). Fjórar flísar skipta hópnum: READY / MODIFIED / RECOVERY og útlit á morgun. „Auto-lock 30 mín fyrir æfingu“ frystir ákvörðunina svo allir sjái sama svar. Þetta er allt sem flestir dagar þurfa.",
          },
        ],
      },
      {
        heading: { en: "The plain “why” (without a click)", is: "Einfalt „af hverju“ (án smells)" },
        body: [
          {
            en: "Below the verdict come two or three plain-language facts (“day off — no planned load”, “1 player is volatile — send a quick check-in”). “Needs attention” names the flagged players (alert / watch), so attention goes first where it's needed. This is visible without opening anything — the 10–15 second read.",
            is: "Undir niðurstöðunni koma tveir til þrír einfaldir punktar á mannamáli („frídagur — ekkert planað álag“, „1 leikmaður er óstöðugur — sendu skjót check-in“). „Needs attention“ nefnir flögguðu leikmennina (alert / watch) svo athyglin fari fyrst þangað sem hún þarf. Þetta sést án þess að opna nokkuð — 10–15 sekúndna lesturinn.",
          },
        ],
      },
      {
        heading: { en: "The player drawer — the layered read for one", is: "Leikmannaspjaldið — lagskipti lesturinn fyrir einn" },
        body: [
          {
            en: "Click a player and the full layered read opens for him: the verdict (e.g. “Recovery — lighter session”), the score and change from yesterday, the reason in plain language (“yesterday's load was 65% above usual, PL 1.65×”), the unfamiliar-load chips, the counterfactual (“if readiness had been green not red → yellow”), an AI summary (labelled, 7d/14d), the confidence (signals, baseline maturity), and the S&C drill-down. All five manifesto rules in one panel.",
            is: "Þegar smellt er á leikmann opnast allt lagskipta lesturinn fyrir hann: niðurstaðan (t.d. „Recovery — lighter session“), skorið og breyting frá gær, ástæðan á mannamáli („álag gærdagsins var 65% yfir venju, PL 1,65×“), unfamiliar-load flísar, mótdæmið („ef reiðuskor hefði verið grænt en ekki rautt → gult“), AI-samantekt (merkt, 7d/14d), öryggið (merki, þroski grunnlínu), og S&C-sundurliðun. Öll fimm reglur handbókarinnar í einu spjaldi.",
          },
        ],
      },
      {
        heading: { en: "Decision Summary (per player)", is: "Decision Summary (per leikmann)" },
        body: [
          {
            en: "Further down sits the Decision Summary: one card per player with the trend from yesterday (“↓ worse than yesterday” or “↑↑ much better”), the decision (session type / OFF / “check-in noted for continuity”), the wellness scores (sleep/soreness/energy/mood) and the load line (distance, body load, high-speed, sprint, accels, braking, muscle load, metabolic). Nothing hidden — a per-player view with the reasoning visible.",
            is: "Neðar situr Decision Summary: eitt kort á leikmann með þróuninni frá gær („↓ verri en í gær“ eða „↑↑ mun betri“), ákvörðuninni (æfingategund / OFF / „check-in skráð fyrir samfellu“), líðanartölunum (svefn/eymsli/orka/skap) og álagslínunni (vegalengd, body load, háhraði, spretti, hröðun, hemlun, muscle load, metabolic). Ekkert falið — per-leikmann yfirlit með rökunum sýnilegum.",
          },
        ],
      },
      {
        heading: { en: "Squad detail — fatigue mix & compliance", is: "Hóp-smáatriði — þreytumunstur & skil" },
        body: [
          {
            en: "The squad read that used to live in a separate “morning briefing” now sits inline in the Command Center — no extra click. A slim strip under the counts shows the fatigue mix (how many players carry mechanical, metabolic or global fatigue) and RPE coverage (how many logged their session rating); the check-in count sits up in the masthead beside the confidence. Together they are your data-completeness read — how much of today's picture rests on real submissions — before you lean on the verdict.",
            is: "Hóp-lesturinn sem áður bjó í sérstöku „morgunyfirliti“ situr nú innbyggður í stjórnstöðinni — enginn auka smellur. Grönn ræma undir talningunum sýnir þreytumunstrið (hversu margir bera vélræna, efnaskipta eða heildar þreytu) og RPE-þekju (hversu margir skráðu álagsmat); innskráningar-talningin situr efst í hausnum við hlið vissunnar. Saman eru þau gagna-fullnustu lesturinn þinn — hversu mikið af mynd dagsins hvílir á raunverulegum skráningum — áður en þú styðst við dóminn.",
          },
        ],
      },
      {
        heading: { en: "Unfamiliar load & S&C signals", is: "Unfamiliar load & S&C-merki" },
        body: [
          {
            en: "The deepest layer weaves the other pages together: Recovery watch (players still below baseline post-match — the RTP integration, with “escalate”), Spiking alerts (squad load, high-intensity running — with a link to the relevant Load/IMA page), and Unfamiliar load (who's moving differently than usual — a descriptive signal, not an injury prediction, e.g. “28% this week vs his usual 11%”). This is the S&C surface beneath the head-coach surface.",
            is: "Dýpsta lagið tvinnar saman hinar síðurnar: Recovery watch (leikmenn enn undir grunnlínu eftir leik — RTP-tengingin, með „escalate“), Spiking viðvaranir (hópálag, háákefðarhlaup — með hlekk á viðeigandi Load/IMA-síðu), og Unfamiliar load (hverjir hreyfa sig öðruvísi en venjulega — lýsandi merki, ekki meiðslaspá, t.d. „28% í viku vs venjuleg 11%“). Þetta er S&C-yfirborðið undir aðalþjálfara-yfirborðinu.",
          },
        ],
      },
      {
        heading: { en: "Everything else feeds Today", is: "Allt hitt nærir Today" },
        body: [
          {
            en: "Today is the aggregator: it surfaces the key signals from Load Intelligence, Decel, IMA, Post-match Recovery, RTP and the rest, so the coach doesn't have to open each one. The deeper pages are one click away when he wants the “why” — but Today carries the decision. That's why the system “looks complex” but is really one page: the others are its depth.",
            is: "Today er samnefnarinn: hún dregur fram lykilmerkin frá Load Intelligence, Decel, IMA, Post-match Recovery, RTP og hinum, svo þjálfarinn þurfi ekki að opna hverja fyrir sig. Dýpri síðurnar eru einum smelli undan þegar hann vill „af hverju“ — en Today ber ákvörðunina. Þess vegna „lítur kerfið flókið út“ en er í raun ein síða: hinar eru dýptin á bak við hana.",
          },
        ],
      },
      {
        heading: { en: "Explainable by design (the five rules on one screen)", is: "Útskýranlegt í hönnun (fimm reglurnar á einum skjá)" },
        body: [
          {
            en: "All five manifesto rules are visible on Today: (1) the layered read (verdict → why → detail), (2) every verdict shows its confidence (check-in coverage), (3) missing is shown as missing (compliance), (4) every flag gets a counterfactual, (5) AI labels itself as AI and cites its signals. The point: one page that answers “what do I do today, per player” — with the reasoning, the confidence and the S&C depth all reachable but never in the way.",
            is: "Allar fimm reglur handbókarinnar sjást á Today: (1) lagskipti lesturinn (niðurstaða → af hverju → smáatriði), (2) hver niðurstaða sýnir öryggi sitt (check-in þekja), (3) það sem vantar er sýnt sem vantandi (compliance), (4) hvert flagg fær mótdæmi, (5) AI er merkt sem AI og vitnar í merkin sín. Kjarninn: ein síða sem svarar „hvað á ég að gera í dag, á hvern leikmann“ — með rökunum, örygginu og S&C-dýptinni öllum aðgengilegum en aldrei í veginum.",
          },
        ],
      },
    ],
  },

  squad: {
    title: { en: "How to use the Squad page", is: "Hvernig á að nota Squad-síðuna" },
    intro: {
      en: "The Squad page is the S&C surface — the full per-player drill-down behind Today's head-coach verdict. For each player it lays out every engine's output: the readiness decision, injury risk, external load, fatigue & adaptation, the auto-planned session and neural load — each with its own “why”, confidence and coach action. Here the coach (or S&C coach) audits it all and overrides if needed. This is the depth that Today simplifies.",
      is: "Squad-síðan er S&C-yfirborðið — fulla per-leikmann dýptin á bak við head-coach-niðurstöðu Today. Fyrir hvern leikmann leggur hún fram afurð hverrar vélar: readiness-ákvörðun, meiðslaáhættu, external load, fatigue & adaptation, sjálfvirku æfinguna og neural load — hver með sínu eigin „af hverju“, öryggi og coach action. Hér skoðar þjálfarinn (eða styrktarþjálfarinn) allt og hnekkir ef þarf. Þetta er dýptin sem Today einfaldar.",
    },
    videoEmbedUrl: SQUAD_VIDEO,
    sections: [
      {
        heading: { en: "Read the page in 30 seconds", is: "Lestu síðuna á 30 sekúndum" },
        body: [
          {
            en: "Read the player's status and the “why”. Open the readiness decision for the WHY + coach action. If you need it: injury risk, the weekly ACWR flags, and the adapted session. Override with FULL/REDUCED/RECOVERY if you disagree. And remember: every engine shows its reasoning and confidence — the coach decides.",
            is: "Lestu stöðu leikmannsins og „af hverju“. Opnaðu readiness-ákvörðunina fyrir WHY + coach action. Ef þú þarft: meiðslaáhættu, weekly ACWR flöggin, og aðlöguðu æfinguna. Hnekktu með FULL/REDUCED/RECOVERY ef þú ert ósammála. Og mundu: hver vél sýnir sín rök og öryggi — þjálfarinn ákveður.",
          },
        ],
      },
      {
        heading: { en: "Team flags, filters, and override", is: "Hópflögg, síur og yfirtaka" },
        body: [
          {
            en: "At the top are the day's flags (e.g. Low readiness 2, Pain flag 3, Neural bias applied 2), filters by colour (All / Red / Yellow / Green) and a “Re-run engine”. Per player there are FULL / REDUCED / RECOVERY buttons — the coach can override the engine's call, and the override is logged. The engine advises; the coach decides.",
            is: "Efst eru dagsins flögg (t.d. Low readiness 2, Pain flag 3, Neural bias applied 2), síur eftir lit (All / Red / Yellow / Green) og „Re-run engine“. Fyrir hvern leikmann eru FULL / REDUCED / RECOVERY hnappar — þjálfarinn getur hnekkt ákvörðun vélarinnar, og yfirtakan er skráð. Vélin ráðleggur; þjálfarinn ákveður.",
          },
        ],
      },
      {
        heading: { en: "The player card (the 5-second read)", is: "Leikmannakortið (5-sek lesturinn)" },
        body: [
          {
            en: "The status (e.g. “YELLOW · 18”, MD context, Neural bias, ↑ Load) and a plain “why” (“load above usual · neural load high”). Three tiles: Today (z versus his usual), vs yesterday (Δ) and rating (0–10, 5 = squad average). Plus “Open chat”. This is the head-coach read for one player before drilling in — click through for the depth.",
            is: "Staðan (t.d. „YELLOW · 18“, MD-samhengi, Neural bias, ↑ Load) og einfalt „af hverju“ („load above usual · neural load high“). Þrjár flísar: Today (z gagnvart hans venju), vs yesterday (Δ) og rating (0–10, 5 = hópmeðaltal). Auk „Opna spjall“. Þetta er head-coach lesturinn fyrir einn leikmann áður en kafað er dýpra — smelltu fyrir dýptina.",
          },
        ],
      },
      {
        heading: { en: "Readiness decision + injury risk (two engines)", is: "Readiness-ákvörðun + meiðslaáhætta (tvær vélar)" },
        body: [
          {
            en: "The readiness verdict (e.g. RED · high confidence) carries three things: WHY (PlayerLoad elevated vs 28-day baseline, decel/accel load above norm, rising neural load), COACH ACTION (protect painful tissue, reduce external load, cap intensity), and TOMORROW'S OUTLOOK (if improves→yellow / holds→red / declines→red) with the honest caveat “limited history — forecast confidence low”.",
            is: "Readiness-niðurstaðan (t.d. RED · high confidence) ber þrennt: WHY (PlayerLoad hækkað vs 28-daga grunnlínu, hemlunar/hröðunar-álag yfir venju, rising neural load), COACH ACTION (verndaðu aumt vef, minnkaðu ytra álag, toppaðu ákefð), og TOMORROW'S OUTLOOK (if improves→yellow / holds→red / declines→red) með heiðarlega fyrirvaranum „limited history — forecast confidence low“.",
          },
          {
            en: "Injury risk is a separate engine beside readiness (e.g. MODERATE · high confidence): its own WHY (fatigue remains elevated while recovery markers are below normal) and RECOMMENDATION (control high-speed/explosive volume, modify total load, monitor in warm-up/first block, prioritise recovery). Injury risk is not the same as readiness — two engines, each with its own reasoning.",
            is: "Meiðslaáhætta er sín eigin vél við hlið readiness (t.d. MODERATE · high confidence): eigin WHY (þreyta enn hækkuð meðan endurheimtarmerki eru undir venju) og RECOMMENDATION (stýrðu háhraða/sprengiálagi, minnkaðu heildarálag, fylgstu með í upphitun/fyrsta blokk, forgangsraðaðu endurheimt). Meiðslaáhætta er ekki það sama og readiness — tvær vélar, hvor með sín rök.",
          },
        ],
      },
      {
        heading: { en: "Readiness inputs + external load", is: "Readiness inntök + external load" },
        body: [
          {
            en: "Readiness inputs show the player's actual check-in: fatigue/energy, sleep quality/duration, stress/mood, muscle soreness, the baseline maturity (n), when it was logged, and the supporting metrics (z, Δz). Nothing hidden — the objective input the engine ran on, so you see exactly what drove the verdict.",
            is: "Readiness inntök sýna raunverulega líðanarskráningu leikmannsins: fatigue/energy, sleep quality/duration, stress/mood, muscle soreness, þroska grunnlínu (n), hvenær skráð, og stuðningsmælikvarða (z, Δz). Ekkert falið — hlutlæga inntakið sem vélin keyrði á, svo þú sérð nákvæmlega hvað dró niðurstöðuna.",
          },
          {
            en: "External load has two views: Today vs team (where his load sits against the squad today — accel/decel, velocity bands, player load, distance, coloured) and Weekly load (7D/28D/ACWR per metric, with spiking ACWRs flagged red, e.g. tot accels 1.90, HIR dist 2.28). So you see both today's snapshot and the rolling ratio — and which dimension is rising.",
            is: "External load hefur tvær sýnir: Today vs team (hvar álag hans situr gagnvart hópnum í dag — hröðun/hemlun, velocity-bönd, player load, vegalengd, litað) og Weekly load (7D/28D/ACWR á hvern mælikvarða, með toppandi ACWR-um flögguðum rauðum, t.d. tot accels 1,90, HIR dist 2,28). Svo þú sérð bæði dagsins mynd og rúllandi hlutfallið — og hvaða vídd er að rísa.",
          },
        ],
      },
      {
        heading: { en: "Fatigue & adaptation + the auto-planned session", is: "Fatigue & adaptation + sjálfvirka æfingin" },
        body: [
          {
            en: "The fatigue type (tissue or neural) and severity, its drivers (high decel/accel load yesterday), and — the key bit — the concrete modifiers it prescribes: −40% volume, recovery bias, swap ballistic elements, add tendon reload, neural bias −8% volume. The engine doesn't just flag fatigue; it turns it into an adapted session.",
            is: "Þreytutegundin (tissue eða neural) og alvarleiki, drifþættirnir (hátt hemlunar/hröðunar-álag í gær), og — það sem skiptir mestu — áþreifanlegu breytingarnar sem hún ávísar: −40% rúmmál, recovery bias, skipta út ballistic þáttum, bæta við tendon reload, neural bias −8% rúmmál. Vélin flaggar ekki bara þreytu; hún breytir henni í aðlagaða æfingu.",
          },
          {
            en: "The training session shows the auto session decision (e.g. Reset/Recovery) with its confidence (inputs, missing, fallbacks) and the actual plan (warm-up, support isometrics). Neural load is its own engine (rising/declining, next-day risk, score) with the bias it applied (e.g. −8% volume). Both feed the final call — and each states its reasoning.",
            is: "Training session sýnir sjálfvirku session-ákvörðunina (t.d. Reset/Recovery) með öryggi (inputs, missing, fallbacks) og raunverulega planinu (upphitun, support isometrics). Neural load er sín eigin vél (rising/declining, next-day risk, score) með biasnum sem hún beitti (t.d. −8% rúmmál). Báðar nærar lokaákvörðunina — og hvor um sig segir sín rök.",
          },
        ],
      },
      {
        heading: { en: "Two surfaces: Today vs Squad", is: "Tvö yfirborð: Today vs Squad" },
        body: [
          {
            en: "Today is the head-coach surface (the verdict); Squad is the S&C surface (the full audit). Same truth, two depths: the head coach gets the answer on Today, the S&C coach gets the whole workbench here, and both can override with a logged reason. One verdict, visible everywhere; the reasoning lives here.",
            is: "Today er head-coach yfirborðið (niðurstaðan); Squad er S&C-yfirborðið (fulla endurskoðunin). Sami sannleikur, tvær dýptir: aðalþjálfarinn fær svarið á Today, styrktarþjálfarinn fær allan vinnubekkinn hér, og báðir geta hnekkt með skráðri ástæðu. Ein niðurstaða, sýnileg alls staðar; rökin liggja hér.",
          },
        ],
      },
    ],
  },
  "load-rpe": {
    title: { en: "How to use the Load & RPE tab", is: "Hvernig á að nota Load & RPE flipann" },
    intro: {
      en: "Where Load Intelligence analyses external (GPS) load, this tab handles the internal side — it's the internal-load hub. It monitors RPE compliance (did everyone submit?), cross-checks the subjective RPE against objective heart-rate load, and computes each player's internal-load ACWR — plus a player historical lookup. It's the operational surface that keeps the internal-load feed honest.",
      is: "Þar sem Load Intelligence greinir ytra (GPS) álag sér þessi flipi um innra álagið — hann er innra-álags miðstöðin. Hann fylgist með RPE-skráningarhlutfalli (skiluðu allir?), ber huglæga RPE saman við hlutlægt púlsálag, og reiknar innra-álags ACWR hvers leikmanns — auk sögulegrar leikmannafyrirspurnar. Þetta er rekstrar-yfirborðið sem heldur innra-álags fæðunni heiðarlegri.",
    },
    videoEmbedUrl: LOAD_RPE_VIDEO,
    sections: [
      {
        heading: { en: "Read the page in 30 seconds", is: "Lestu síðuna á 30 sekúndum" },
        body: [
          {
            en: "Start with the compliance (is the RPE feed complete?). Read the HR cross-check line (does heart rate agree with RPE?). Check the ACWR risk counts and who needs attention. And remember: sRPE is the internal backbone; HR corroborates it; ACWR is a reference, not a prediction; and no-data is never zero.",
            is: "Byrjaðu á skráningarhlutfallinu (er RPE-fæðan heil?). Lestu HR-krosscheck línuna (er púlsinn sammála RPE?). Skoðaðu ACWR-áhættutalningarnar og hverjir þurfa athygli. Og mundu: sRPE er innri burðarásinn; HR staðfestir hann; ACWR er viðmið en ekki spá; og no-data er aldrei núll.",
          },
        ],
      },
      {
        heading: { en: "Session-RPE compliance", is: "Session-RPE skráningarhlutfall" },
        body: [
          {
            en: "First comes the operational gate: total submissions, how many are missing, and the compliance % (e.g. 28/28, 100%), with lists of who submitted and who's missing. Because RPE is a coach/player input, this is where you see whether the feed is actually being kept up — it's the backbone of readiness on every tier.",
            is: "Fyrst kemur rekstrar-hliðið: heildarfjöldi skráninga, hvað vantar, og hlutfall (t.d. 28/28, 100%), með listum yfir þá sem skiluðu og þá sem vantar. Af því RPE er inntak frá þjálfara/leikmanni er þetta staðurinn þar sem þú sérð hvort fæðunni er raunverulega haldið við — hún er undirstaða reiðuskorsins á öllum þrepum.",
          },
        ],
      },
      {
        heading: { en: "sRPE = the internal-load number (Foster)", is: "sRPE = innra-álags talan (Foster)" },
        body: [
          {
            en: "Session-RPE (how hard it felt, 0–10) times duration (min) gives the internal load in AU (Foster 2001). It's a cheap load measure, valid across many kinds of training — no hardware needed — which is why it's the backbone of readiness. Each submission shows the player's load with an intensity label (moderate/high); total daily load, average RPE and yesterday's load sit up top.",
            is: "Session-RPE (hversu erfitt það var, 0–10) margfaldað með tímalengd (mín) gefur innra álagið í AU (Foster 2001). Þetta er ódýr álagsmælikvarði sem stenst fyrir margs konar þjálfun — enginn vélbúnaður þarf — og þess vegna er hann burðarás reiðuskorsins. Hver skráning sýnir álag leikmannsins með ákefðar-merki (moderate/high); heildar dagsálag, meðal-RPE og gærdagsins álag efst.",
          },
        ],
      },
      {
        heading: { en: "The HR cross-check (the clever bit)", is: "Púls-krosscheck (klóka atriðið)" },
        body: [
          {
            en: "HR load (Edwards' summated-heart-rate-zone TRIMP, adapted to Catapult's 8 bands) compared to sRPE. Does the objective heart rate corroborate the subjective RPE? “HR load matches RPE across the squad” is reassurance; a divergence is a flag (someone under- or over-rating the effort). HR is read on the player's own norm, never as an absolute AU comparable to sRPE (Edwards 1993; Impellizzeri 2004).",
            is: "Púlsálag (Edwards' summated-heart-rate-zone TRIMP, aðlagað að 8 böndum Catapult) borið saman við sRPE. Staðfestir hlutlægi púlsinn huglæga RPE-ið? „HR load matches RPE across the squad“ er traustvekjandi; frávik er flagg (einhver van- eða ofmetur áreynsluna). HR er lesið á eigin norm leikmannsins, aldrei sem alger AU samanburðarhæfur við sRPE (Edwards 1993; Impellizzeri 2004).",
          },
          {
            en: "Honest by design: the HR read carries its limits on screen. HR is read only against the player's own norm (band weights, not calibrated %HRmax cuts); %HRmax needs each athlete's HRmax set in OpenField; and only players who wore the belt on skin have HR — the rest are shown as no-data, never zero (the null-vs-zero discipline). It says what it can't measure.",
            is: "Heiðarleg í eðli sínu: HR-lesturinn ber takmörk sín á skjánum. HR er lesið aðeins gagnvart eigin norm leikmannsins (bandavægi, ekki kvarðaðar %HRmax skurðir); %HRmax krefst þess að HRmax hvers íþróttamanns sé sett í OpenField; og aðeins leikmenn sem báru beltið á húð hafa HR — hinir eru sýndir sem no-data, aldrei núll (null-vs-zero aginn). Hún segir hvað hún getur ekki mælt.",
          },
        ],
      },
      {
        heading: { en: "Internal-load ACWR (risk overview)", is: "Innra-álags ACWR (áhættuyfirlit)" },
        body: [
          {
            en: "The acute:chronic ratio computed on sRPE (internal load) over 28 days, per player, with a zone (undertrain <0.8 / optimal 0.8–1.3 / caution 1.3–1.5 / high >1.5) and a 4-week sparkline. The counts (e.g. 1 high-risk, 5 caution, 19 optimal) and the named “need attention” list. This is the internal counterpart to the external ACWR elsewhere — and the honest caveat holds: a reference, not a predictor (Impellizzeri 2020).",
            is: "Acute:chronic hlutfallið reiknað á sRPE (innra álagi) yfir 28 daga, per leikmann, með svæði (undertrain <0,8 / optimal 0,8–1,3 / caution 1,3–1,5 / high >1,5) og 4-vikna sparkline. Talningarnar (t.d. 1 high-risk, 5 caution, 19 optimal) og nafngreinda „need attention“ listann. Þetta er innra hliðstæðan við ytra ACWR annars staðar — og heiðarlegi fyrirvarinn stendur: viðmið, ekki forspá (Impellizzeri 2020).",
          },
        ],
      },
      {
        heading: { en: "Internal vs external + player lookup", is: "Innra á móti ytra + leikmannafyrirspurn" },
        body: [
          {
            en: "The tab pairs the internal signals (RPE, HR) with a glimpse of external (yesterday's GPS load: distance, velocity bands, accel/decel). Internal = what it cost the player; external = what was done. Reading them together is the coupling — the same idea as Load Intelligence, from the internal side.",
            is: "Flipinn parar innri merkin (RPE, HR) við innsýn í ytra (gærdagsins GPS-álag: vegalengd, velocity-bönd, hröðun/hemlun). Innra = hvað það kostaði leikmanninn; ytra = hvað var gert. Að lesa þau saman er samspilið — sama hugmynd og í Load Intelligence, frá innri hliðinni.",
          },
          {
            en: "At the top is a historical lookup tool: pick a player and a date → all their load, wellness, ACWR and risk data for that day. The audit tool — reconstruct any player's state on any past day, for a review or a “what happened” question.",
            is: "Efst er sögulegt fyrirspurnartól: veldu leikmann og dagsetningu → öll álags-, líðanar-, ACWR- og áhættugögn fyrir þann dag. Endurskoðunartólið — endurgerðu stöðu hvaða leikmanns sem er á hvaða liðnum degi sem er, fyrir starfsmannasamtal eða „hvað gerðist“ spurningu.",
          },
        ],
      },
    ],
  },
  "heart-rate-intelligence": {
    title: { en: "How to use Heart Rate Intelligence", is: "Hvernig á að nota Púls-greiningu" },
    intro: {
      en: "Heart Rate Intelligence is the objective cross-check on the subjective effort rating. sRPE is what the player says the session cost; heart rate is what his heart actually did. This page compares them — on each player's own norm — and when they disagree, the gap itself is the signal. Built on Edwards 1993 and Impellizzeri 2004. It's a cross-check to investigate, never an injury flag; HR is the aerobic lens only.",
      is: "Heart Rate Intelligence er hlutlægi krosscheckið á huglæga áreynslumatið. sRPE er það sem leikmaðurinn segir að lotan hafi kostað; púlsinn er það sem hjartað gerði í raun. Þessi síða ber þau saman — á eigin norm hvers leikmanns — og þegar þau stangast á er bilið sjálft merkið. Byggt á Edwards 1993 og Impellizzeri 2004. Þetta er krosscheck til að skoða, aldrei meiðslamerki; púlsinn er loftháða linsan eingöngu.",
    },
    videoEmbedUrl: HEART_RATE_VIDEO,
    sections: [
      {
        heading: { en: "Read the page in 30 seconds", is: "Lestu síðuna á 30 sekúndum" },
        body: [
          {
            en: "Read the verdict and the belt coverage. Is anyone flagged? Hidden load → plan recovery as if the session was harder; low demand → usually fine if it was strength work. Open a flagged player for the reason + the counterfactual. And remember: own-norm only, a cross-check not an injury flag, no-data ≠ zero, HR = the aerobic lens.",
            is: "Lestu niðurstöðuna og beltaþekjuna. Er einhver flaggaður? Falið álag → skipuleggðu endurheimt eins og lotan hafi verið erfiðari; lágt drif → yfirleitt í lagi ef þetta var styrktarvinna. Opnaðu flaggaðan leikmann fyrir ástæðuna + mótdæmið. Og mundu: eigin-norm eingöngu, krosscheck en ekki meiðslamerki, no-data ≠ núll, HR = loftháða linsan.",
          },
        ],
      },
      {
        heading: { en: "The verdict + belt coverage (the honesty gate)", is: "Niðurstaðan + beltaþekja (heiðarleika-hliðið)" },
        body: [
          {
            en: "One sentence: “Effort ratings and heart rate disagree for 5 of 24 on a belt — 5 worked harder than they logged.” Belt coverage (e.g. 24/25) is the first thing shown — because only players who wore the belt on skin have HR, and no belt = no-data, never zero. Confidence states how many have %HRmax set.",
            is: "Ein setning: „Áreynslumat og púls stangast á hjá 5 af 24 með belti — 5 unnu meira en þeir skráðu.“ Beltaþekjan (t.d. 24/25) er það fyrsta sem birtist — því aðeins leikmenn sem báru beltið á húð hafa púls, og ekkert belti = no-data, aldrei núll. Öryggið segir hversu margir hafa %HRmax stillt.",
          },
        ],
      },
      {
        heading: { en: "Two ways they can disagree — and why the gap matters", is: "Tvær leiðir til að stangast á — og af hverju bilið skiptir máli" },
        body: [
          {
            en: "Hidden load: the heart worked harder than he rated → possibly an under-reported session; plan recovery as if it was harder. Low cardiac demand: rated hard but the heart stayed low → e.g. strength/skills work (little aerobic demand) or an over-rated effort.",
            is: "Falið álag: hjartað vann meira en hann mat lotuna → hugsanlega vanmetin lota; skipuleggðu endurheimt eins og hún hafi verið erfiðari. Lágt hjarta-drif: mat hátt en hjartað hélst lágt → t.d. styrktar-/tækniæfing (lítið þolálag) eða ofmetin áreynsla.",
          },
          {
            en: "Heart rate mostly shows the aerobic cost; sRPE is a global measure of internal load (Impellizzeri 2004 — in young players the two agreed moderately to strongly). So a gap is worth a look: MicroPulse reads hidden load as possible anaerobic or under-rated work, and low demand as strength work or over-rating.",
            is: "Púlsinn sýnir mest loftháða kostnaðinn; sRPE er heildarmæling á innra álagi (Impellizzeri 2004 — hjá ungum leikmönnum fóru þau saman í meðallagi til sterkt). Bilið er því þess virði að skoða: MicroPulse les falið álag sem mögulega loftfirrða eða vanmetna vinnu, og lágt drif sem styrktarvinnu eða ofmat.",
          },
        ],
      },
      {
        heading: { en: "Own-norm indices — the defensible read", is: "Eigin-norm vísitölur — verjandi lesturinn" },
        body: [
          {
            en: "Everything is an index: 100 = the player's own average session. HR index vs sRPE index; the gap = HR index − sRPE index; beyond ±25 = diverging, within = ordinary wobble. Not comparable between players — the bands are ordinal, not calibrated %HRmax cuts, so absolute HR load isn't comparable to sRPE. The only defensible comparison is a player against himself.",
            is: "Allt er vísitala: 100 = meðallota leikmannsins sjálfs. HR-vísitala vs sRPE-vísitala; bilið = HR-vísitala − sRPE-vísitala; umfram ±25 = ósamræmi, innan þess = venjulegt flökt. Ekki hægt að bera saman milli leikmanna — böndin eru röð, ekki kvörðuð %HRmax-mörk, svo alger HR-álag er ekki sambærilegt við sRPE. Eini verjandi samanburðurinn er leikmaður við sjálfan sig.",
          },
        ],
      },
      {
        heading: { en: "%HRmax with provenance", is: "%HRmax með uppruna" },
        body: [
          {
            en: "%HRmax needs the player's HRmax. The system uses the best available in order: coach-set → observed belt peak → age estimate (Tanaka 2001 / Gulati 2010 for women). An age estimate is marked “≈” and does NOT lift confidence — only real measurement does. A per-player setter lets you override with a measured value. The number carries its own provenance.",
            is: "%HRmax þarf HRmax leikmannsins. Kerfið notar bestu heimild í röð: stillt af þjálfara → mælt hámark úr beltinu → aldurs-áætlun (Tanaka 2001 / Gulati 2010 fyrir konur). Aldurs-áætlun er merkt „≈“ og hækkar EKKI vissuna — aðeins raunmæling gerir það. Per-leikmann reitur leyfir þér að yfirskrifa með mældu gildi. Talan ber sinn eigin uppruna.",
          },
        ],
      },
      {
        heading: { en: "How hard was the session", is: "Hve erfið var lotan" },
        body: [
          {
            en: "Catapult's 8 ordinal bands grouped into three — Low (1–3), Moderate (4–5), High (6–8) — shown as minutes + %, blue → red. Order only, not HR zones (band boundaries are set in OpenField, not calibrated %HRmax). The full 8-band breakdown is one click deeper, with bpm shown only where reliable.",
            is: "Átta raðbönd Catapult hópuð í þrennt — Low (1–3), Moderate (4–5), High (6–8) — sýnd sem mínútur + %, blátt → rautt. Aðeins röð, ekki púls-svæði (bandamörk stillt í OpenField, ekki kvörðuð %HRmax). Full 8-banda sundurliðun er einum smelli dýpra, með bpm aðeins þar sem áreiðanlegt.",
          },
        ],
      },
      {
        heading: { en: "Confidence + honest limits", is: "Vissa + heiðarleg takmörk" },
        body: [
          {
            en: "A player needs enough belt sessions for a mature baseline AND HRmax set for calibrated %HRmax; thin data = low confidence, stated plainly, never a verdict. And HR is mainly the aerobic/ANS lens — MicroPulse never reads it as a fatigue or performance score (HR as a measure of internal load: Dellal 2012; Achten & Jeukendrup 2003). No belt / no HRmax → no-data, never zero.",
            is: "Leikmaður þarf nógu margar beltis-lotur fyrir þroskaða grunnlínu OG HRmax stillt fyrir kvarðaða %HRmax; þunn gögn = lítil vissa, sagt hreint út, aldrei sem dómur. Og púlsinn er fyrst og fremst loftháða/ANS linsan — MicroPulse les hann aldrei sem þreytu- eða afkastaskor (púls sem mæling á innra álagi: Dellal 2012; Achten & Jeukendrup 2003). Ekkert belti / engin HRmax → no-data, aldrei núll.",
          },
        ],
      },
      {
        heading: { en: "What's coming (v2)", is: "Hvað er á leiðinni (v2)" },
        body: [
          {
            en: "v1 is the HR-vs-sRPE cross-check. v2 adds HRex (submaximal fitness marker — one of the most useful HR monitoring measures, Buchheit 2014), HRR (recovery), %HRreserve (comparable across players, Dellal 2012), and conditioning-dose verification (time in the red zone as a T@VO2max proxy). The page names these as “out of scope v1” — each read against its own measurement error and smallest worthwhile change, as Buchheit 2014 advises.",
            is: "v1 er HR-vs-sRPE krosscheckið. v2 bætir við HRex (submax form-merki — einn gagnlegasti HR-mælikvarðinn í vöktun, Buchheit 2014), HRR (endurheimt), %HR-forða (samanburðarhæft milli leikmanna, Dellal 2012), og conditioning-dose staðfestingu (tími í rauða svæðinu sem T@VO2max-proxy). Síðan nefnir þetta sjálf sem „out of scope v1“ — hvert lesið m.v. eigin mæliskekkju og minnstu marktæku breytingu, eins og Buchheit 2014 ráðleggur.",
          },
        ],
      },
    ],
  },
  "readiness-outlook": {
    title: { en: "How to use the Readiness Outlook", is: "Hvernig á að nota Readiness Outlook" },
    intro: {
      en: "Today's traffic light tells you how a player feels right now. The Outlook is the other half — a heads-up. From the load you've PLANNED for the rest of the week it flags who is likely to come in below his usual, and on which day, early enough to change the plan. It's a forecast from a small, transparent model (Perri 2021, Rossi 2022, Rothschild 2024), never a fact and never today's colour.",
      is: "Umferðarljósið segir hvernig leikmanni líður núna. Outlook er hin hliðin — fyrirvari. Út frá álaginu sem þú hefur PLANAÐ út vikuna flaggar það hverjir eru líklegir til að mæta undir sinni venju, og hvaða dag, nógu snemma til að breyta planinu. Þetta er spá úr litlu, gagnsæju líkani (Perri 2021, Rossi 2022, Rothschild 2024), aldrei staðreynd og aldrei dagsform dagsins.",
    },
    sections: [
      {
        heading: { en: "Read it in 20 seconds", is: "Lestu það á 20 sekúndum" },
        body: [
          {
            en: "Green = the planned week looks fine, nobody projected to dip. Amber/red = one or more players likely to come in below their usual on a specific day. Open a flagged player for the reason and a fix. It updates live as you edit the week — no need to save first.",
            is: "Grænt = plánaða vikan lítur vel út, enginn spáður niðri. Gult/rautt = einn eða fleiri líklega undir sinni venju tiltekinn dag. Opnaðu flaggaðan leikmann fyrir ástæðu og lagfæringu. Það uppfærist í rauntíma þegar þú breytir vikunni — óþarfi að vista fyrst.",
          },
        ],
      },
      {
        heading: { en: "It's against his OWN norm", is: "Það er miðað við HANS EIGIN venju" },
        body: [
          {
            en: "A “dip” doesn't mean he's in the red — it means he's likely BELOW his own usual wellness. Labels are relative: Below his usual → A touch below → His usual → Above his usual. So it catches a dip for HIM even when the raw number stays high — the same personal-norm logic the rest of MicroPulse uses.",
            is: "„Dýfa“ þýðir ekki að hann sé í rauðu — hún þýðir að hann er líklega UNDIR sinni venjulegu líðan. Flokkar eru afstæðir: Undir sinni venju → Örlítið undir → Sitt venjulega → Yfir venju. Þannig sést dýfa fyrir HANN þótt talan sé há í algildu — sama persónu-norm rökfræði og allt MicroPulse notar.",
          },
        ],
      },
      {
        heading: { en: "Act on a flag — and the counterfactual", is: "Bregstu við flaggi — og mótdæminu" },
        body: [
          {
            en: "Every flagged player shows the main driver in plain words (e.g. “this week's load is high”) and a counterfactual you can act on: “ease the heavy day before it ~15% → the dip lifts”. You change the plan; the forecast just explains. It never auto-edits your week.",
            is: "Hver flaggaður leikmaður sýnir aðal-ástæðuna á mannamáli (t.d. „álag vikunnar er hátt“) og mótdæmi sem þú getur brugðist við: „léttu þunga daginn á undan ~15% → dýfan minnkar“. Þú breytir planinu; spáin útskýrir bara. Hún breytir aldrei vikunni sjálf.",
          },
        ],
      },
      {
        heading: { en: "Live on Week Setup", is: "Lifandi á Vikuskipulagi" },
        body: [
          {
            en: "On Week Setup the Outlook reads the week you're editing. Toggle a day's intent (make Wednesday heavier, add a recovery day) and watch the forecast react — plan heavy, see who's projected to dip, ease it, and see the dip clear. On Load Intelligence it's a read-only glance of the saved plan.",
            is: "Á Vikuskipulagi les Outlook vikuna sem þú ert að breyta. Skiptu um áform á degi (gerðu miðvikudag þyngri, bættu við endurheimtardegi) og fylgstu með spánni bregðast við — plánaðu þungt, sjáðu hverjir eru spáðir niðri, léttu það, og sjáðu dýfuna hverfa. Á Load Intelligence er það skrifvarið yfirlit yfir vistaða planið.",
          },
        ],
      },
      {
        heading: { en: "Confidence + the honest limits", is: "Vissa + heiðarleg takmörk" },
        body: [
          {
            en: "It shows how much it beats a naive “assume steady” baseline — small lift means the squad has just been stable, not a strong prediction. Only players with enough of their own history get a forecast (“forecast for N”); the rest are left out, never guessed. And it's load-only: load explains only part of wellness (Perri 2021) — sleep, school/work and life move it too, so read it as a nudge, not a verdict. It sharpens as the club builds more history.",
            is: "Það sýnir hversu mikið það slær „giska á óbreytt“ viðmið — lítil framför þýðir að hópurinn hefur einfaldlega verið stöðugur, ekki sterk forspá. Aðeins leikmenn með næga eigin sögu fá spá („spá fyrir N“); hinir eru skildir eftir, aldrei giskað. Og það byggir á álagi einu saman: álag skýrir aðeins hluta af líðan (Perri 2021) — svefn, skóli/vinna og lífið hreyfa líka við henni, svo lestu sem ábendingu, ekki dóm. Það verður skarpara eftir því sem félagið safnar meiri sögu.",
          },
        ],
      },
    ],
  },
  "week-setup": {
    title: { en: "How to use Week Setup", is: "Hvernig á að nota Vikuskipulag" },
    intro: {
      en: "This is the upstream page — the weekly configuration that tells the whole system what a normal training day looks like. In three steps you set the week's dates and match count, its intensity, and the day-by-day plan sent to each player. Its most important output is the MD-day tag on each day, because every other page (load, readiness) reads “what's normal today” from it. Five minutes a week that the whole system depends on.",
      is: "Þetta er uppstreymissíðan — vikuuppsetningin sem segir öllu kerfinu hvað eðlilegur æfingadagur lítur út fyrir. Í þremur skrefum stillir þú dagsetningar vikunnar og fjölda leikja, ákefðina, og dag-fyrir-dag planið sem er sent til hvers leikmanns. Mikilvægasta afurðin er MD-daga merkingin á hvern dag, því allar hinar síðurnar (álag, reiðuskor) lesa „hvað er eðlilegt í dag“ úr henni. Fimm mínútur á viku sem allt kerfið treystir á.",
    },
    videoEmbedUrl: WEEK_SETUP_VIDEO,
    sections: [
      {
        heading: { en: "Use the page in 30 seconds", is: "Notaðu síðuna á 30 sekúndum" },
        body: [
          {
            en: "Step 1: set the dates and match count. Step 3: review the day-by-day plan (the MD tags and the session types). Read the microcycle suggestions and either follow or ignore them. Click “Activate” to send. And remember: the MD tag is what every other page reads.",
            is: "Skref 1: settu dagsetningar og fjölda leikja. Skref 3: yfirfarðu dag-fyrir-dag planið (MD-merkin og æfingategundirnar). Lestu microcycle-tillögurnar og annaðhvort fylgdu þeim eða hunsaðu. Smelltu á „Activate“ til að senda. Og mundu: MD-merkið er það sem allar hinar síðurnar lesa.",
          },
        ],
      },
      {
        heading: { en: "The three-step wizard", is: "Þriggja skrefa hjálparinn" },
        body: [
          {
            en: "Step 1 (Week type): the week's dates, the season (preseason / in-season / playoffs / off-season) and the match count (none / 1 / 2). Step 2 (Setup): intensity and manual control. Step 3 (Review & Activate): the day-by-day plan as players will see it, then “Activate → send to players”. A clear linear flow that ends in activation.",
            is: "Skref 1 (Week type): dagsetningar vikunnar, tímabil (preseason / in-season / playoffs / off-season) og fjöldi leikja (enginn / 1 / 2). Skref 2 (Setup): ákefð og handvirk stjórn. Skref 3 (Review & Activate): dag-fyrir-dag planið eins og leikmenn sjá það, og svo „Activate → send to players“. Skýrt línulegt flæði sem endar á virkjun.",
          },
        ],
      },
      {
        heading: { en: "MD-day tagging — the key output", is: "MD-daga merkingin — lykilafurðin" },
        body: [
          {
            en: "Each day gets a tag relative to match day: MD (the game), MD+1, MD+2 … and MD-1 before a match. This is the single most important thing the page produces, because Load Intelligence, readiness and the rest read “what's normal load for this day” from it. Without it, the system can't tell a match from a session.",
            is: "Hver dagur fær merki gagnvart leikdegi: MD (leikur), MD+1, MD+2 … og MD-1 fyrir leik. Þetta er það mikilvægasta sem síðan framleiðir, því Load Intelligence, reiðuskorið og allt hitt les „hvað er eðlilegt álag þennan dag“ úr merkingunni. Án hennar getur kerfið ekki aðgreint leik frá æfingu.",
          },
          {
            en: "When the week is activated, each player gets the right training day: a session type (GAME, OFF, RECOVERY or TRAIN) and a plain label (FORCE, POLISH/CALM, ACTIVATION and so on). The coach sets the week once; the whole squad gets it. This is what gets sent.",
            is: "Þegar vikan er virkjuð fær hver leikmaður réttan æfingadag: æfingategund (GAME, OFF, RECOVERY eða TRAIN) og einfaldan merkimiða (FORCE, POLISH/CALM, ACTIVATION o.s.frv.). Þjálfarinn stillir vikuna einu sinni; allur hópurinn fær hana. Þetta er það sem er sent.",
          },
        ],
      },
      {
        heading: { en: "Team breaks — humane by design", is: "Frí hópsins — mannúðlegt í eðli sínu" },
        body: [
          {
            en: "During a declared break players get a full rest: no reminders, no missed-check-in flags, and break days don't count against streak or compliance. The system also eases the return afterwards. So it reads a break as a break — not as a collapse in load or a lapse in discipline.",
            is: "Á skráðu fríi fá leikmenn fullt frí: engar áminningar, engin „vantar skráningu“ flögg, og frídagar teljast ekki gegn streaki eða skráningarhlutfalli. Kerfið mildar líka endurkomuna á eftir. Þannig les það frí sem frí — ekki sem hrun í álagi eða skort á aga.",
          },
        ],
      },
      {
        heading: { en: "Season-aware + manual override", is: "Tímabilsvitund + handvirk yfirtaka" },
        body: [
          {
            en: "Choosing the season shifts the week's intent — preparation, competition, playoffs or off-season call for a different shape. A manual override (“allow manual week setup”) lets the coach control day-to-day intent even when there are matches in the week — useful in preseason. Same frame, different intent by season.",
            is: "Val á tímabili breytir ásetningi vikunnar — undirbúningur, keppni, úrslitakeppni eða undirbúningstímabil kalla á ólíka lögun. Handvirk yfirtaka („allow manual week setup“) leyfir þjálfaranum að stýra ásetningi dag frá degi jafnvel þótt leikir séu í vikunni — gagnlegt á undirbúningstímabili. Sami rammi, ólíkur ásetningur eftir tímabili.",
          },
        ],
      },
      {
        heading: { en: "Microcycle review (Buchheit 2024)", is: "Microcycle-yfirferð (Buchheit 2024)" },
        body: [
          {
            en: "Once the week is built, an automatic, research-based review checks the shape and flags points — e.g. “move the rest day to MD+2” (fewer non-contact injuries, clearest with 3 or 7 days between matches — Buchheit 2023b, 56 team-seasons), or “place heavy eccentric work early, not late” (prolonged muscle damage / soreness). These are explicitly suggestions, not blocks — the coach decides, with the principle and citation shown.",
            is: "Þegar vikan er byggð fer sjálfvirk, rannsóknabyggð yfirferð yfir lögunina og bendir á atriði — t.d. „færðu frídaginn á MD+2“ (færri meiðsli án snertingar, skýrast þegar 3 eða 7 dagar eru milli leikja — Buchheit 2023b, 56 lið-tímabil), eða „settu þunga eccentric-vinnu snemma, ekki seint“ (langvarandi vöðvaskaði / eymsli). Þetta eru beinlínis tillögur, ekki hindranir — þjálfarinn ræður, með reglunni og heimildinni sýndri.",
          },
          {
            en: "Why it matters: this is the input that makes every downstream page fair. It's one of the small set of weekly coach inputs — skip it and the load model can't tell a match from a session and the MD logic breaks. A five-minute weekly setup that gives everything else its context: match days, intent, breaks — and sends each player the right day.",
            is: "Af hverju hún skiptir máli: þetta er inntakið sem gerir allar niðurstreymissíður sanngjarnar. Það er eitt af litla settinu af vikulegum inntökum þjálfarans — sleppirðu því getur álagslíkanið ekki aðgreint leik frá æfingu og MD-lógíkin brotnar. Fimm mínútna vikuuppsetning sem gefur öllu hinu samhengi: leikdaga, ásetning, frí — og sendir hverjum leikmanni réttan dag.",
          },
        ],
      },
    ],
  },

  "command-center": {
    title: { en: "How to read the Command Center", is: "Hvernig á að lesa Stjórnstöðina" },
    videoEmbedUrl: COMMAND_CENTER_VIDEO,
    intro: {
      en: "This is the top of your morning: one hero that answers “what's today?” for the whole squad in a glance, before you look at any single player. It leads with a colour verdict — Ready, Caution or High risk — a one-sentence summary, and the squad counts. It is deliberately the FIRST thing you read: get the shape of the day here, then drop into Needs attention (who) and Decision Summary (what to do) below.",
      is: "Þetta er efst á morgninum þínum: ein stjórnstöð sem svarar „hvernig er dagurinn?“ fyrir allan hópinn í einu augnakasti, áður en þú horfir á nokkurn einn leikmann. Hún leiðir með lit-dómi — Klárt, Varúð eða Há áhætta — einnar setningar samantekt, og hóp-talningum. Hún er vísvitandi það FYRSTA sem þú lest: náðu forminu á deginum hér, farðu svo niður í Þarfnast athygli (hverjir) og Ákvörðunar-yfirlit (hvað á að gera).",
    },
    sections: [
      {
        heading: { en: "The verdict + confidence", is: "Dómurinn + vissan" },
        body: [
          {
            en: "The coloured pill is the squad verdict for today: READY (green) — the squad is largely good to train as planned; CAUTION (amber) — a few players need a lighter or changed plan; HIGH RISK (red) — several are in recovery, tread carefully. Right next to it sits the honesty that makes the verdict trustworthy: a confidence level driven purely by how many players have actually checked in — High at 80%+, Medium at 50%+, Low below that, with the exact “N/M checked in” shown. A confident-looking verdict on 5 of 24 check-ins is a Low-confidence read; the card tells you so instead of hiding it.",
            is: "Litaða merkið er hóp-dómurinn fyrir daginn: KLÁRT (grænt) — hópurinn er að mestu góður í að æfa eins og planað; VARÚÐ (gult) — nokkrir þurfa léttara eða breytt plan; HÁ ÁHÆTTA (rautt) — margir í endurheimt, farðu varlega. Við hliðina situr heiðarleikinn sem gerir dóminn traustan: vissu-stig sem ræðst eingöngu af því hversu margir hafa raunverulega skráð sig — Hátt við 80%+, Miðlungs við 50%+, Lágt þar undir, með nákvæmt „N/M innskráð“ sýnt. Sannfærandi dómur á 5 af 24 skráningum er lág-vissu lestur; kortið segir þér það í stað þess að fela það.",
          },
        ],
      },
      {
        heading: { en: "The summary + actions", is: "Samantektin + aðgerðir" },
        body: [
          {
            en: "Under the verdict, one plain sentence states the picture — e.g. “The squad is largely ready — 18 of 24 in full training. 3 need a changed plan today.” — followed by up to three suggested actions. It is written to be read out loud in a staff meeting: no jargon, no numbers to decode, just what today is and what to do about it. The reasoning behind any single player is one scroll away; this is the headline, not the whole story.",
            is: "Undir dómnum segir ein einföld setning myndina — t.d. „Liðið er að mestu klárt — 18 af 24 í fullri æfingu. 3 þurfa breytt plan í dag.“ — og svo allt að þrjár tillögur að aðgerðum. Hún er skrifuð til að lesa upphátt á starfsmannafundi: ekkert hrognamál, engar tölur að afkóða, bara hvernig dagurinn er og hvað á að gera í því. Rökin á bak við einstakan leikmann eru einu skruni í burtu; þetta er fyrirsögnin, ekki öll sagan.",
          },
        ],
      },
      {
        heading: { en: "The counts + tomorrow", is: "Talningarnar + á morgun" },
        body: [
          {
            en: "Four tiles give the squad breakdown at a glance: Ready (cleared for the planned session), Modified (a lighter or changed plan), Recovery (needs rest), and Tomorrow — a forward look at the next session's expected load band, so you can plan two days at once rather than one. These are the same numbers every other Today surface uses, computed once, so the hero can never quietly disagree with the lists below it.",
            is: "Fjórir reitir gefa hóp-sundurliðunina í einu augnakasti: Klárir (klárir í fyrirhugaða æfingu), Breytt (léttara eða breytt plan), Hvíld (þarf hvíld), og Á morgun — framsýn á væntanlegt álagsband næstu æfingar, svo þú getir skipulagt tvo daga í einu frekar en einn. Þetta eru sömu tölur og allir aðrir Today-fletir nota, reiknaðar einu sinni, svo stjórnstöðin getur aldrei þögult verið ósammála listunum fyrir neðan.",
          },
        ],
      },
      {
        heading: { en: "Fatigue mix + RPE line", is: "Þreytumunstur + RPE lína" },
        body: [
          {
            en: "A slim strip at the bottom adds two squad-level details when there's something to show: the fatigue mix — how many players are carrying mechanical (muscle/tendon), metabolic (engine) or global (whole-system) fatigue — and RPE coverage, how many logged their session rating. Together with the check-in count in the masthead, that's your data-completeness read: it tells you how much of today's picture rests on real submissions versus gaps, before you lean on the verdict.",
            is: "Grönn ræma neðst bætir við tveimur hóp-atriðum þegar það er eitthvað að sýna: þreytumunstrið — hversu margir bera vélræna (vöðva/sina), efnaskipta (þolfæri) eða heildar (allt kerfið) þreytu — og RPE-þekju, hversu margir skráðu álagsmat æfingar. Ásamt innskráningar-talningunni efst er það gagna-fullnustu lesturinn þinn: það segir þér hversu mikið af mynd dagsins hvílir á raunverulegum skráningum á móti götum, áður en þú styðst við dóminn.",
          },
        ],
      },
      {
        heading: { en: "What it is, and isn't", is: "Hvað hún er, og er ekki" },
        body: [
          {
            en: "The Command Center is the squad-level “how's today” — deliberately not a per-player list. Who to look at lives in Needs attention right below it; what to do with each of them lives in Decision Summary. Rules produce the verdict and the counts; any summary sentence only phrases them, never overrides them; and the confidence line is always in view so you weigh the whole read for exactly what the data supports. Closes Gabbett's monitoring cycle at the top — one glance, then act.",
            is: "Stjórnstöðin er hóp-stigs „hvernig er dagurinn“ — vísvitandi ekki per-leikmanns listi. Við hvern á að líta býr í Þarfnast athygli beint fyrir neðan; hvað á að gera við hvern þeirra býr í Ákvörðunar-yfirliti. Reglur búa til dóminn og talningarnar; hvaða samantektar-setning sem er orðar þær aðeins, tekur aldrei fram fyrir þær; og vissu-línan er alltaf sýnileg svo þú vegir allan lesturinn nákvæmlega eftir því sem gögnin styðja. Lokar vöktunarhring Gabbett efst — eitt augnakast, svo aðgerð.",
          },
        ],
      },
    ],
  },

  "needs-attention": {
    title: { en: "How to read Needs attention", is: "Hvernig á að lesa Þarfnast athygli" },
    videoEmbedUrl: NEEDS_ATTENTION_VIDEO,
    intro: {
      en: "This is the one list you act on every morning: who to look at today, in priority order, with the reason and how much to trust it already attached. It reads the same canonical verdict the whole app shows (his readiness colour), adds anyone carrying an injury, and leaves everyone who is genuinely ready off the list. If it says “Everyone ready”, you are done — the panel earns that sentence, it doesn't pad the list to look busy.",
      is: "Þetta er eini listinn sem þú vinnur eftir á hverjum morgni: við hvern á að líta í dag, í forgangsröð, með ástæðunni og hversu mikið má treysta henni þegar áföstum. Hann les sama canonical dóminn og allt appið sýnir (readiness-litinn hans), bætir við hverjum sem ber meiðsli, og sleppir öllum sem eru raunverulega klárir. Ef hann segir „Allir klárir“ ertu búinn — spjaldið vinnur sér inn þá setningu, það fyllir ekki listann til að sýnast upptekið.",
    },
    sections: [
      {
        heading: { en: "The 5-second read", is: "5-sekúndna lesturinn" },
        body: [
          {
            en: "The list is grouped by what you can do about it, most urgent first: Alert today (act now) · In rehabilitation (being managed) · Injured — not training · Watch today (keep an eye on). Each group shows a count, so you read “1 alert, 2 in rehab, 3 to watch” at a glance without scanning every name. The urgent groups are open; the quieter ones collapse but still list their players' names on the right, so nothing is hidden — just folded.",
            is: "Listinn er flokkaður eftir því hvað þú getur gert í málinu, brýnast fyrst: Áríðandi í dag (bregstu við núna) · Í endurhæfingu (í umsjón) · Meiddir — ekki æfing · Fylgjast með í dag (hafðu auga með). Hver flokkur sýnir talningu, svo þú lest „1 áríðandi, 2 í endurhæfingu, 3 að fylgjast með“ í einu augnabliki án þess að skanna hvert nafn. Brýnu flokkarnir eru opnir; rólegri flokkarnir leggjast saman en telja samt upp nöfn leikmanna til hægri, svo ekkert er falið — aðeins brotið saman.",
          },
        ],
      },
      {
        heading: { en: "Reading one row", is: "Að lesa eina línu" },
        body: [
          {
            en: "A row is deliberately minimal: name, one right-side signal, and a chevron. The status lives on the GROUP, not repeated on every row, so a row stays a single glance. Tap any name to open the player drawer — that is where the full story sits: the verdict, its confidence (how much data is behind it), the plain-language drivers of why he dropped, and the one change that would have flipped him back to green (the counterfactual). The list tells you WHO and roughly why; the drawer tells you the rest.",
            is: "Lína er vísvitandi lágmarks: nafn, eitt merki til hægri, og ör. Staðan býr á FLOKKNUM, ekki endurtekin á hverri línu, svo lína helst eitt augnakast. Smelltu á hvaða nafn sem er til að opna leikmanns-gluggann — þar situr öll sagan: dómurinn, vissan hans (hversu mikil gögn liggja á bak við), drifþættirnir á mannamáli um af hverju hann datt niður, og eina breytingin sem hefði fleytt honum aftur í grænt (counterfactual). Listinn segir þér HVER og gróflega af hverju; glugginn segir þér afganginn.",
          },
        ],
      },
      {
        heading: { en: "The day-over-day arrow", is: "Dag-frá-degi örin" },
        body: [
          {
            en: "The right-side signal is usually the change since yesterday, because a coach acts on change faster than on a state: ↑↑ better, ↓↓ worse, ● new today. A player who has been yellow for three days needs a different answer than one who flipped from green to yellow this morning — the arrow makes that visible. Crucially, the arrow is only drawn when the comparison is trustworthy. If today's or yesterday's reading is an estimate, or today's row isn't a fresh check-in, no worse/better arrow is shown — a confident “↓↓ worse” built on a guess is the single most misleading thing this panel could say, so it doesn't say it.",
            is: "Merkið til hægri er venjulega breytingin frá í gær, því þjálfari bregst hraðar við breytingu en ástandi: ↑↑ skárra, ↓↓ verra, ● nýtt í dag. Leikmaður sem hefur verið gulur í þrjá daga þarf annað svar en sá sem fór úr grænu í gult í morgun — örin gerir það sýnilegt. Það sem skiptir máli: örin er aðeins dregin þegar samanburðurinn er áreiðanlegur. Ef mæling dagsins eða gærdagsins er áætluð, eða lína dagsins er ekki nýtt checkin, er engin verra/skárra ör sýnd — sannfærandi „↓↓ verra“ byggt á ágiskun er það villandi­asta sem þetta spjald gæti sagt, svo það segir það ekki.",
          },
        ],
      },
      {
        heading: { en: "Estimated vs measured — the honesty", is: "Áætlað vs mælt — heiðarleikinn" },
        body: [
          {
            en: "When a player doesn't check in, the system still estimates a verdict from his last ten days — better than a blank card — but it must never impersonate a real answer. So an estimated verdict carries an “estimated” tag and is capped below a hard alert: it stays visible for you to see, but it can't fire the same red alarm a measured check-in does. Two more tags do the same honest job: “provisional” means the flag rests on thin data or a young personal baseline (a red on five days of history is on thinner ice than one on twenty-five), and “not today” means the row is an older reading, not a fresh check-in. A tag never removes a concern — it tells you how firmly to lean on it.",
            is: "Þegar leikmaður skráir sig ekki áætlar kerfið samt dóm út frá síðustu tíu dögum hans — betra en autt kort — en það má aldrei þykjast vera raunverulegt svar. Því ber áætlaður dómur „áætlað“ merki og er þakinn undir hörðu áríðandi: hann helst sýnilegur svo þú sjáir hann, en getur ekki hringt sömu rauðu viðvöruninni og mælt checkin gerir. Tvö merki til viðbótar vinna sama heiðarlega verk: „bráðabirgða“ þýðir að flaggið hvílir á þunnum gögnum eða ungri persónulegri grunnlínu (rautt á fimm dögum af sögu er á þynnri ís en rautt á tuttugu og fimm), og „ekki í dag“ þýðir að línan er eldri mæling, ekki nýtt checkin. Merki fjarlægir aldrei áhyggju — það segir þér hversu fast megi styðjast við hana.",
          },
        ],
      },
      {
        heading: { en: "What it never does", is: "Hvað það gerir aldrei" },
        body: [
          {
            en: "Missing data is never treated as “fine”: no check-in, no baseline and no load all read as no-data and are labelled, never quietly counted as green. Injury status comes from the injury log a coach maintains, not from a readiness colour, so a green, fit-feeling player who is actually injured is still pinned in the injured group — and a resolved injury drops off on its own. The colour on every row is the same canonical verdict the player, the report and the export all see, so the whole club is reading one number. And nothing here overrides you: the panel surfaces and explains, you decide. Grounded in Gabbett's monitoring cycle (collect → analyse → communicate → decide) and Rebelo 2026 (judging each player against his own baseline).",
            is: "Gögn sem vantar eru aldrei meðhöndluð sem „í lagi“: ekkert checkin, engin grunnlína og ekkert álag lesast öll sem engin-gögn og eru merkt, aldrei þögult talin græn. Meiðslastaða kemur úr meiðslaskránni sem þjálfari heldur við, ekki úr readiness-lit, svo grænn leikmaður sem líður vel en er í raun meiddur er samt festur í meidda flokknum — og gróið meiðsli dettur af sjálfu sér. Liturinn á hverri línu er sami canonical dómurinn og leikmaðurinn, skýrslan og útflutningurinn sjá öll, svo allur klúbburinn les eina tölu. Og ekkert hér tekur fram fyrir hendurnar á þér: spjaldið sýnir og útskýrir, þú ákveður. Byggt á vöktunarhring Gabbett (safna → greina → miðla → ákveða) og Rebelo 2026 (hver leikmaður metinn m.v. eigin grunnlínu).",
          },
        ],
      },
    ],
  },

  "decision-summary": {
    title: { en: "How to read the Decision Summary", is: "Hvernig á að lesa Ákvörðunar-yfirlitið" },
    videoEmbedUrl: DECISION_SUMMARY_VIDEO,
    intro: {
      en: "Needs attention tells you WHO to look at; this card tells you WHAT to do with each of them in today's session. Every player gets one training action — Full · Modified · Reduced · Recovery · Hold — decided by the rules from his readiness and load, with a one-line why. It is the “Decide” step of the day: read it top-down, act on anyone who isn't Full, and the plan for the session is set.",
      is: "Þarfnast athygli segir þér VIÐ HVERN á að líta; þetta kort segir þér HVAÐ á að gera við hvern þeirra í æfingu dagsins. Hver leikmaður fær eina æfinga-aðgerð — Full · Modified · Reduced · Recovery · Hold — ákveðna af reglunum út frá readiness og álagi hans, með einnar línu af hverju. Þetta er „Ákveða“ skref dagsins: lestu ofan frá, bregstu við hverjum sem er ekki Full, og planið fyrir æfinguna er sett.",
    },
    sections: [
      {
        heading: { en: "The 5-second read", is: "5-sekúndna lesturinn" },
        body: [
          {
            en: "Players are sorted worst-first, so the ones whose session changes float to the top. The “Show only attention” toggle collapses the list to exactly those — anyone the rules put on Recovery, Reduced, Modified or Hold, plus anyone injured or with a sprint-exposure flag — so on a busy morning you see the handful that need a decision, not the whole squad. Everyone else is Full: cleared for the planned session, nothing to change.",
            is: "Leikmenn eru raðaðir verstir-fyrst, svo þeir sem breyta æfingunni fljóta efst. „Sýna aðeins athygli“ rofinn þrengir listann í nákvæmlega þá — hvern sem reglurnar setja á Recovery, Reduced, Modified eða Hold, auk hvers sem er meiddur eða með sprett-álags flagg — svo á annasömum morgni sérðu þá fáu sem þarfnast ákvörðunar, ekki allan hópinn. Allir aðrir eru Full: klárir í fyrirhugaða æfingu, engu að breyta.",
          },
        ],
      },
      {
        heading: { en: "Reading one player", is: "Að lesa einn leikmann" },
        body: [
          {
            en: "Each card shows the action, a colour, and a short why. Tap it to open the player modal — that is the S&C depth: the actual check-in he submitted (fatigue, sleep, stress, soreness) with baseline maturity, the load signals behind the call, the one change that would move him back to Full (the counterfactual), his sprint exposure band, and any injury context with an estimated return. The card is the decision; the modal is the evidence, so you can see it — and override it — for what it is.",
            is: "Hvert kort sýnir aðgerðina, lit, og stutt af hverju. Smelltu til að opna leikmanns-gluggann — þar er S&C dýptin: raunverulega líðanarskráningin sem hann sendi (þreyta, svefn, streita, harðsperrur) með þroska grunnlínu, álagsmerkin á bak við kallið, eina breytingin sem myndi færa hann aftur í Full (counterfactual), sprett-álags bandið hans, og hvaða meiðsla-samhengi sem er með áætlaðri endurkomu. Kortið er ákvörðunin; glugginn er sönnunargögnin, svo þú sérð hana — og hnekkir henni — eftir því sem hún er.",
          },
        ],
      },
      {
        heading: { en: "Action vs colour — why the counts differ", is: "Aðgerð vs litur — af hverju talningarnar eru ólíkar" },
        body: [
          {
            en: "This card and the Needs attention panel answer two different questions, so their counts can differ on purpose. Needs attention counts players FLAGGED by their readiness colour or an injury — “who is off today”. This card counts players whose SESSION changes — “whose plan I have to adjust”. A green, fit-feeling player can still be put on a Reduced session after a heavy match block; a yellow player might still train Full. Same squad, two honest lenses — read the panel to know who to talk to, read this to know what to write on the plan.",
            is: "Þetta kort og Þarfnast athygli spjaldið svara tveimur ólíkum spurningum, svo talningar þeirra mega vera ólíkar viljandi. Þarfnast athygli telur leikmenn sem eru FLAGGAÐIR af readiness-lit eða meiðslum — „hver er ekki í lagi í dag“. Þetta kort telur leikmenn sem breyta ÆFINGU — „hvers plani ég þarf að breyta“. Grænn leikmaður sem líður vel getur samt farið á Reduced æfingu eftir þungan leikjakafla; gulur leikmaður gæti samt æft Full. Sami hópur, tvær heiðarlegar linsur — lestu spjaldið til að vita við hvern á að tala, lestu þetta til að vita hvað á að skrifa á planið.",
          },
        ],
      },
      {
        heading: { en: "When a verdict is estimated", is: "Þegar dómur er áætlaður" },
        body: [
          {
            en: "If a player didn't check in, his row carries an “estimated” tag: the action is a best guess from his last ten days, not a read of how he actually feels today. Treat it as a placeholder — a nudge to get a real check-in from him before you lock a Reduced or Recovery session on an estimate. The same honesty runs across the app: an estimate is shown, never disguised as a measurement, and it is kept out of his personal baseline so the norm stays clean.",
            is: "Ef leikmaður skráði sig ekki ber lína hans „áætlað“ merki: aðgerðin er besta ágiskun út frá síðustu tíu dögum hans, ekki lestur á því hvernig honum líður raunverulega í dag. Meðhöndlaðu það sem staðgengil — ábendingu um að ná raunverulegri skráningu frá honum áður en þú læsir Reduced eða Recovery æfingu á áætlun. Sami heiðarleiki gengur um allt appið: áætlun er sýnd, aldrei dulbúin sem mæling, og henni er haldið utan við persónulega grunnlínu hans svo venjan haldist hrein.",
          },
        ],
      },
      {
        heading: { en: "What it never does", is: "Hvað það gerir aldrei" },
        body: [
          {
            en: "Rules decide the action; any AI layer only explains it, never the other way round. The action is a suggested training decision, not a verdict colour — the readiness colour stays the one canonical verdict the whole app shows, and this card sits next to it, not on top of it. Every override you make is logged with a reason, so the plan carries its own audit trail, and nothing here acts for you: it proposes, you decide. This closes Gabbett's monitoring loop — collect, analyse, communicate, decide — at the one point where a decision actually gets made.",
            is: "Reglur ákveða aðgerðina; AI-lagið útskýrir hana aðeins, aldrei öfugt. Aðgerðin er tillaga að æfinga-ákvörðun, ekki dóms-litur — readiness-liturinn er áfram eini canonical dómurinn sem allt appið sýnir, og þetta kort situr við hlið hans, ekki ofan á honum. Hver breyting sem þú gerir er skráð með ástæðu, svo planið ber sína eigin endurskoðunar-slóð, og ekkert hér gerir fyrir þig: það leggur til, þú ákveður. Þetta lokar vöktunarhring Gabbett — safna, greina, miðla, ákveða — á þeim eina stað þar sem ákvörðun er raunverulega tekin.",
          },
        ],
      },
    ],
  },

  "unfamiliar-load": {
    title: { en: "How to read Unfamiliar load", is: "Hvernig á að lesa Óvanalega hreyfingu" },
    videoEmbedUrl: UNFAMILIAR_LOAD_VIDEO,
    intro: {
      en: "Most load tools ask “who trained hard?”. This one asks a better question: “is he still moving like himself?”. The insight (Niklas Virtanen / Catapult) is that the signal isn't HIGH load — a player can handle a lot of his usual work — it's UNFAMILIAR load: doing more than he's used to, or moving in a different shape than his own norm. Every player here is compared only to himself; anyone moving like his usual self simply doesn't appear.",
      is: "Flest álags-verkfæri spyrja „hver æfði mikið?“. Þetta spyr betri spurningar: „hreyfir hann sig eins og hann sjálfur?“. Innsæið (Niklas Virtanen / Catapult) er að merkið er ekki HÁTT álag — leikmaður ræður við mikið af sinni venjulegu vinnu — heldur ÓVANALEGT álag: að gera meira en hann er vanur, eða hreyfa sig í öðru formi en hans eigin venja. Hver leikmaður hér er borinn saman aðeins við sjálfan sig; hver sem hreyfir sig eins og venjulega birtist einfaldlega ekki.",
    },
    sections: [
      {
        heading: { en: "The 5-second read", is: "5-sekúndna lesturinn" },
        body: [
          {
            en: "Each row names the player and, in one plain sentence, what drifted, why it matters, and what you might do — you don't have to hunt across cards. A tag says the kind of drift: “doing more than usual” (intensity), “moving differently” (a changed movement shape), or “more + differently” (both). The header counts them — how many to look at, and how many of those are sharp spikes. If the card says “all within range”, everyone is moving like himself and there's nothing to chase.",
            is: "Hver lína nefnir leikmanninn og, í einni einfaldri setningu, hvað breyttist, af hverju það skiptir máli, og hvað þú gætir gert — þú þarft ekki að leita á milli korta. Merki segir tegund fráviks: „gerir meira en venjulega“ (ákefð), „hreyfir sig öðruvísi“ (breytt hreyfiform), eða „meira + öðruvísi“ (hvort tveggja). Hausinn telur þau — hversu marga á að skoða, og hversu mörg þeirra eru skörp frávik. Ef kortið segir „allir innan venju“ hreyfa sig allir eins og þeir sjálfir og ekkert er að elta.",
          },
        ],
      },
      {
        heading: { en: "Drift vs a sharp spike", is: "Frávik vs skarpt frávik" },
        body: [
          {
            en: "A drift is a gradual move away from his own norm — worth watching. A sharp spike (the ⚡ badge) is a sudden jump well above his usual, a confident, big departure in a single session — that is the one to act on first. Both are measured in the player's own standard deviations, so “above usual” means above HIS usual, not a squad average or a generic target. This is the same movement-load idea behind the “Unfamiliar load” chips on the Decision Summary and Needs attention rows — this card is the full driver-layer explanation beneath those glance-level flags.",
            is: "Frávik er hægfara færsla frá hans eigin venju — þess virði að fylgjast með. Skarpt frávik (⚡ merkið) er snöggt stökk vel yfir hans venju, öruggt, stórt frávik í einni æfingu — það á að bregðast fyrst við því. Bæði eru mæld í hans eigin staðalfrávikum, svo „yfir venju“ þýðir yfir HANS venju, ekki hópmeðaltali eða almennu markmiði. Þetta er sama hreyfi-álags hugmyndin og „Óvanalegt álag“ chippin á Decision Summary og Needs attention línunum — þetta kort er full drifþátta-útskýring undir þeim glans-flöggum.",
          },
        ],
      },
      {
        heading: { en: "Confident vs calibrating", is: "Öruggt vs í kvörðun" },
        body: [
          {
            en: "The signal is only as good as the history behind it. A row tells you how many training days its baseline rests on and how many movement components it could read; when that's still thin the card marks it as calibrating — read it as a direction, not a conclusion, and it firms up as more sessions bank. A confident row rests on a mature personal norm across enough components to trust. Same honesty as everywhere: the card never hides how sure it is.",
            is: "Merkið er aðeins jafn gott og sagan á bak við það. Lína segir þér á hversu mörgum æfingadögum grunnlínan hvílir og hversu marga hreyfi-þætti hún gat lesið; þegar það er enn þunnt merkir kortið hana sem í kvörðun — lestu hana sem stefnu, ekki niðurstöðu, og hún styrkist eftir því sem fleiri æfingar safnast. Örugg lína hvílir á þroskaðri persónulegri venju yfir nægjanlega marga þætti til að treysta. Sami heiðarleiki og alls staðar: kortið felur aldrei hversu visst það er.",
          },
        ],
      },
      {
        heading: { en: "Show signals — the S&C layer", is: "Sýna merki — S&C lagið" },
        body: [
          {
            en: "The plain verdict is on top; the numbers hide behind “Show signals”. Open it and you get the per-component table — side-to-side running, explosiveness, deceleration share, high-speed share and so on — each with a plain magnitude (“above usual”, “well above usual”) and the z-score alongside for the S&C eye. That is the layered read: a head coach acts on the sentence; the S&C coach checks exactly which movement component moved and by how much.",
            is: "Einfaldi dómurinn er efst; tölurnar fela sig á bak við „Sýna merki“. Opnaðu og þú færð töfluna per þátt — hlið-til-hliðar hlaup, sprengikraftur, hemlunar-hlutfall, háhraða-hlutfall og svo framvegis — hvert með einfaldri stærð („yfir venju“, „langt yfir venju“) og z-gildinu við hliðina fyrir S&C augað. Þetta er lagskipti lesturinn: aðalþjálfari bregst við setningunni; S&C þjálfarinn athugar nákvæmlega hvaða hreyfi-þáttur færðist og um hversu mikið.",
          },
        ],
      },
      {
        heading: { en: "Dismiss, and what it never claims", is: "Vísa frá, og hvað það fullyrðir aldrei" },
        body: [
          {
            en: "If you know why a player moved differently — a new role, a one-off drill, a known niggle — dismiss the row with a reason; the dismissal is logged so the picture stays honest and auditable. And hold the one caveat firmly: this is a descriptive behaviour signal — “he moved differently than himself” — NOT an injury prediction. Movement drift is worth a look and a conversation, not an alarm. It routes your attention (Niklas Virtanen / Catapult 2026); it never decides for you, and it never dresses a description up as a forecast.",
            is: "Ef þú veist af hverju leikmaður hreyfði sig öðruvísi — nýtt hlutverk, stök æfing, þekkt eymsli — vísaðu línunni frá með ástæðu; frávísunin er skráð svo myndin haldist heiðarleg og endurskoðanleg. Og haltu fast í einn fyrirvara: þetta er lýsandi hegðunar-merki — „hann hreyfði sig öðruvísi en hann sjálfur“ — EKKI meiðslaspá. Hreyfi-frávik er þess virði að kíkja á og ræða, ekki viðvörun. Það beinir athygli þinni (Niklas Virtanen / Catapult 2026); það ákveður aldrei fyrir þig, og það klæðir aldrei lýsingu upp sem spá.",
          },
        ],
      },
    ],
  },

  "load-intelligence": {
    title: { en: "How to use Load Intelligence", is: "Hvernig á að nota Álagsgreiningu" },
    intro: {
      en: "Load Intelligence tells the squad's external-load story on one screen, head-coach layer first. The top card gives a one-line trend verdict — is the squad building, steady or easing — and names who is driving it. Below sit a forward Readiness Outlook and, behind “Show S&C details”, the full GPS engine: six risk tiles, plain-language cohort alerts and a per-player table. Everything is each player versus his OWN 28-day Catapult baseline — never a generic norm — and a blank cell is “—” (no pod, or a lower Catapult tier), never 0.",
      is: "Álagsgreining segir ytra-álags söguna í einum skjá, aðalþjálfara-lagið fyrst. Efsta kortið gefur eina-línu niðurstöðu um þróun — er hópurinn að þyngjast, stöðugur eða að léttast — og nefnir hverjir keyra hana. Fyrir neðan er framvirk Readiness Outlook og, á bak við „Show S&C details“, full GPS-vél: sex áhættureitir, viðvaranir á mannamáli og tafla per leikmann. Allt er hver leikmaður vs hans EIGIN 28-daga Catapult-baseline — aldrei almennt viðmið — og auður reitur er „—“ (enginn pod, eða lægri Catapult-pakki), aldrei 0.",
    },
    videoEmbedUrl: LOAD_INTELLIGENCE_VIDEO,
    sections: [
      {
        heading: { en: "Read the page in 30 seconds", is: "Lestu síðuna á 30 sekúndum" },
        body: [
          {
            en: "Read only the top card first: the one-line verdict (building / steady / easing) and the “needs attention” list naming players with why (e.g. “Höskuldur · spiking — high braking load”). If nothing there worries you, you're done — most days you never open the detail. Open “Show S&C details” only when you want to see WHICH mechanism (braking, high-speed, accumulation) is behind a name.",
            is: "Lestu bara efsta kortið fyrst: eina-línu niðurstöðuna (building / steady / easing) og „needs attention“ listann sem nefnir leikmenn með ástæðu (t.d. „Höskuldur · spiking — high braking load“). Ef ekkert þar veldur þér áhyggjum ertu búinn — flesta daga opnarðu aldrei smáatriðin. Opnaðu „Show S&C details“ aðeins þegar þú vilt sjá HVAÐA vél (hemlun, háhraði, uppsöfnun) er á bak við nafn.",
          },
        ],
      },
      {
        heading: { en: "The verdict card — building, steady or easing", is: "Niðurstöðukortið — building, steady eða easing" },
        body: [
          {
            en: "The head-coach layer, and most days the only layer you need. It reads the squad's load trend across dimensions (braking load, training monotony and more), states it in one word, and shows its confidence — how many dimensions it could measure and how many days of baseline sit behind it. The “needs attention” list turns that into named players with a plain reason (“building — high braking load”, “spiking — training monotony”), so you know who to talk to before any table.",
            is: "Aðalþjálfara-lagið, og flesta daga eina lagið sem þú þarft. Það les álagsþróun hópsins yfir víddir (hemlunar-álag, æfinga-einsleitni og fleira), segir hana í einu orði, og sýnir vissu sína — hversu margar víddir það gat mælt og hversu marga daga af baseline liggja á bak við. „Needs attention“ listinn breytir því í nefnda leikmenn með einfaldri ástæðu („building — high braking load“, „spiking — training monotony“), svo þú vitir við hvern á að tala áður en nokkur tafla kemur.",
          },
        ],
      },
      {
        heading: { en: "Readiness Outlook — the week ahead", is: "Readiness Outlook — vikan framundan" },
        body: [
          {
            en: "A forward-looking, clearly-labelled AI forecast — distinct from today's load — of how the planned week should sit versus each player's own wellness norm. It names the players a heavy plan is most likely to dip, with the why and a confidence figure, and a plain “what to do” line. Treat it as a stability check on the plan, not a verdict: it nudges, it does not decide.",
            is: "Framvirk, skýrt merkt AI-spá — aðgreind frá álagi dagsins — um hvernig áætluð vika ætti að sitja vs eigin líðanar-viðmið hvers leikmanns. Hún nefnir leikmennina sem þungt plan er líklegast til að draga niður, með ástæðu og vissu-tölu, og einfaldri „hvað á að gera“ línu. Lestu hana sem stöðugleika-athugun á planinu, ekki niðurstöðu: hún ýtir við, hún ákveður ekki.",
          },
        ],
      },
      {
        heading: { en: "Show S&C details — the GPS engine", is: "Show S&C details — GPS-vélin" },
        body: [
          {
            en: "This is the S&C drill-down, and it opens with its own one-sentence GPS verdict naming anyone in the high band. Six tiles count how many players sit in each risk cluster — High load, Elevated load, Decel burden↑, Eccentric-dominant, HID% fatigue, Residual decel. The cohort alerts below turn those counts into named, plain-language actions: high decel burden → avoid COD-heavy drills; HID% fatigue → lower high-speed work despite stable distance; eccentric-dominant + decel → ACL / quadriceps / patellar-tendon risk; accumulated 3-day decel → recovery priority. This is still the “why”, one layer below the verdict.",
            is: "Þetta er S&C-sundurliðunin, og hún opnast með sinni eigin eina-setningar GPS-niðurstöðu sem nefnir hvern sem er í háa bilinu. Sex reitir telja hversu margir leikmenn eru í hverjum áhættuklasa — High load, Elevated load, Decel burden↑, Eccentric-dominant, HID% fatigue, Residual decel. Viðvaranirnar fyrir neðan breyta þeirri talningu í nefndar aðgerðir á mannamáli: high decel burden → forðastu COD-þungar æfingar; HID% fatigue → minnka háhraða-vinnu þrátt fyrir stöðuga vegalengd; eccentric-dominant + decel → ACL / framanlæri / patellar-sin áhætta; uppsafnað 3-daga decel → bati í forgang. Þetta er enn „af hverju“, einu lagi undir niðurstöðunni.",
          },
        ],
      },
      {
        heading: { en: "The per-player table (tap the “i” for cut-offs)", is: "Taflan per leikmann (ýttu á „i“ fyrir mörkin)" },
        body: [
          {
            en: "One row per player, six columns — each with an “i” carrying the exact bands. Load is the day's overall state vs his 28-day norm, blended from five GPS signals. Decel Burden is the braking cost on muscle (weighted toward high-intensity braking). Acc:Dec is the telling one: ECC (heavy braking) may raise knee (ACL) load, CON (heavy acceleration) is assumed to load the hamstring / glute (MicroPulse's read) — the same “high load” is a different conversation by direction. HID% carries a fatigue arrow that only flags when high-speed share drops sharply AND distance stays stable (same ground, top speeds not reached). Res. Decel is 3-day accumulation — it catches the third hard day a single-day view hides. PL Spike is today's PlayerLoad against his 28-day average. Read direction and accumulation, not just size.",
            is: "Ein röð per leikmann, sex dálkar — hver með „i“ sem ber nákvæmu böndin. Load er heildarstaða dagsins vs 28-daga venju hans, blönduð úr fimm GPS-merkjum. Decel Burden er hemlunar-kostnaðurinn á vöðva (vegið í átt að há-ákefðar hemlun). Acc:Dec er sá afhjúpandi: ECC (mikil hemlun) gæti aukið álag á krossband (ACL), CON (mikil hröðun) er talin hlaða aftanlæri / rass (mat MicroPulse) — sama „high load“ er ólíkt samtal eftir stefnu. HID% ber þreytuör sem flaggar aðeins þegar háhraða-hlutfall fellur snöggt OG vegalengd helst stöðug (sama vegalengd, toppahraði næst ekki). Res. Decel er 3-daga uppsöfnun — hún grípur þriðja harða daginn sem eins-dags sýn felur. PL Spike er Player Load dagsins á móti 28-daga meðaltali hans. Lestu stefnu og uppsöfnun, ekki bara stærð.",
          },
        ],
      },
      {
        heading: { en: "The honesty the page keeps", is: "Heiðarleikinn sem síðan heldur" },
        body: [
          {
            en: "Every number is the player versus his own 28-day self, never a generic norm. A blank cell is “—” (no pod that day, or a lower Catapult tier that doesn't expose the feed), never a zero. And every flag names the research on why that signal matters (the cut-offs are MicroPulse's) — McBurnie 2022 (deceleration mechanics), Harper 2019 (fewer hard accels and decels in the 2nd half), Harper & Kiely 2018 (why repeated hard braking builds fatigue), Gabbett 2016 (acute:chronic spikes). The numbers tell you where to look; you make the call.",
            is: "Sérhver tala er leikmaðurinn vs hans eigin 28-daga sjálf, aldrei almennt viðmið. Auður reitur er „—“ (enginn pod þann dag, eða lægri Catapult-pakki sem sýnir ekki gögnin), aldrei núll. Og hvert flagg vísar í rannsókn á því af hverju merkið skiptir máli (mörkin eru viðmið MicroPulse) — McBurnie 2022 (hemlunar-líffræði), Harper 2019 (færri harðar hraðanir og hemlanir í seinni hálfleik), Harper & Kiely 2018 (af hverju endurtekin hörð hemlun safnar þreytu), Gabbett 2016 (bráð:langvinnt topp). Tölurnar segja þér hvar á að horfa; þú tekur ákvörðunina.",
          },
        ],
      },
    ],
  },

  "load-verdict": {
    title: { en: "How to read the load verdict", is: "Hvernig á að lesa álagsdóminn" },
    intro: {
      en: "The top card is the head-coach layer: ONE rules-based verdict for the whole squad's training load this week — Sustainable, Building, Spiking or Under-loaded — plus a sentence naming who is behind it. Rules decide the band; any AI only ever explains, never overrides. Read the coloured pill and the sentence; if it says Sustainable and no one needs attention, you are done.",
      is: "Efsta kortið er aðalþjálfara-lagið: EINN regluknúinn dómur um æfingaálag alls hópsins þessa viku — Sustainable, Building, Spiking eða Under-loaded — auk setningar sem nefnir hverjir eru á bak við hann. Reglur ákveða bandið; AI útskýrir aðeins, aldrei tekur yfir. Lestu litaða merkið og setninguna; ef það segir Sustainable og enginn þarfnast athygli ertu búinn.",
    },
    sections: [
      {
        heading: { en: "The four verdicts", is: "Dómarnir fjórir" },
        body: [
          {
            en: "Sustainable (green) — load sits in the squad's normal rhythm. Building (amber) — load is climbing: the acute:chronic ratio has drifted into the 1.3–1.5 “watch” band, or Foster monotony is rising. Spiking (red) — a sharp jump: ACWR above 1.5, or braking / high-speed running ≥ 2 SD above a player's own norm. Under-loaded (blue) — ACWR below 0.8: the squad is training light and drifting under-prepared. The bands use the same cut-points as the per-player ACWR, so the card and the players agree.",
            is: "Sustainable (grænt) — álag situr í venjulegum takti hópsins. Building (gult) — álag er að klifra: bráða:krónísk hlutfallið hefur reikað í 1,3–1,5 „watch“ bandið, eða Foster einhæfni er að hækka. Spiking (rautt) — snöggt stökk: ACWR yfir 1,5, eða hemlun / háhraðahlaup ≥ 2 SD yfir eigin venju leikmanns. Under-loaded (blátt) — ACWR undir 0,8: hópurinn æfir létt og verður vanbúinn. Böndin nota sömu mörk og ACWR per leikmann, svo kortið og leikmennirnir eru sammála.",
          },
        ],
      },
      {
        heading: { en: "Confidence — never hidden", is: "Vissa — aldrei falin" },
        body: [
          {
            en: "The line under the verdict shows its own confidence: a level, how many of the five interpretation dimensions the club's data tier supports, and how many days of baseline sit behind it. Fewer dimensions means a lower Catapult tier doesn't expose some signals. A thin baseline is the biggest caveat — at three days or fewer the card says so in plain words: read it as a direction, not a conclusion, and it firms up as the week banks sessions.",
            is: "Línan undir dómnum sýnir sína eigin vissu: stig, hversu margar af fimm túlkunar-víddum gagna-þrep félagsins styður, og hversu marga daga af grunnlínu liggja á bak við. Færri víddir þýða að lægra Catapult-þrep sýnir ekki sum merki. Þunn grunnlína er stærsti fyrirvarinn — við þrjá daga eða færri segir kortið það berum orðum: lestu það sem stefnu, ekki niðurstöðu, og það styrkist eftir því sem vikan safnar æfingum.",
          },
        ],
      },
      {
        heading: { en: "The signal tiles", is: "Merkja-reitirnir" },
        body: [
          {
            en: "Each tile is a squad count — how many players are elevated on that one signal, not a verdict. Braking load (McBurnie 2022 high-intensity deceleration burden). High-speed running (spikes vs the player's norm). Acute load spike (ACWR above 1.5) — this flags the SIZE of the jump, whether the load moved into unfamiliar territory, NOT injury risk: ACWR is not a validated injury predictor (Impellizzeri 2020). Monotony (Foster — how same the load is day to day; high monotony raises strain).",
            is: "Hver reitur er hóp-talning — hversu margir leikmenn eru hækkaðir á því eina merki, ekki dómur. Braking load (McBurnie 2022 háákefðar-hemlunarálag). High-speed running (stökk m.v. venju leikmanns). Acute load spike (ACWR yfir 1,5) — þetta sýnir STÆRÐ stökksins, hvort álagið fór inn á óþekkt svæði, EKKI meiðsla-áhættu: ACWR er ekki staðfest meiðsla-spá (Impellizzeri 2020). Monotony (Foster — hversu eins álagið er dag frá degi; mikil einhæfni eykur strain).",
          },
        ],
      },
      {
        heading: { en: "Needs attention — who to talk to", is: "Þarfnast athygli — við hvern á að tala" },
        body: [
          {
            en: "The list turns the verdict into named players: first name · his own band · his top driver in plain words (“spiking — high braking load”, “building — training monotony”). Hover a chip for the full driver list with z-scores; “Show all players” opens the whole table. Every player is judged against his OWN norm, and a signal must be at least 1 SD above that norm to be named a driver (metabolic power needs 1.5 — it's a more contested signal, so the card won't over-name it).",
            is: "Listinn breytir dómnum í nefnda leikmenn: fornafn · hans eigið band · efsti drifþáttur á mannamáli („spiking — high braking load“, „building — training monotony“). Farðu yfir merki fyrir fullan drifþátta-lista með z-gildum; „Show all players“ opnar alla töfluna. Hver leikmaður er metinn m.v. SÍNA EIGIN venju, og merki verður að vera a.m.k. 1 SD yfir þeirri venju til að vera nefnt drifþáttur (efnaskiptaafl þarf 1,5 — umdeildara merki, svo kortið of-nefnir það ekki).",
          },
        ],
      },
      {
        heading: { en: "The honesty it keeps", is: "Heiðarleikinn sem það heldur" },
        body: [
          {
            en: "Rules decide the band — any AI layer only explains it, never the other way round. ACWR tells you a jump was big, not that an injury is coming. Everything is the player versus his own norm, never a generic target, and the confidence line is always in view so you weigh the verdict for what it's worth. The papers behind it: McBurnie 2022 (braking), Foster (monotony / strain), Impellizzeri 2020 (the ACWR caveat), di Prampero (metabolic power).",
            is: "Reglur ákveða bandið — AI-lagið útskýrir það aðeins, aldrei öfugt. ACWR segir þér að stökk var stórt, ekki að meiðsli séu á leiðinni. Allt er leikmaðurinn vs sín eigin venja, aldrei almennt markmið, og vissu-línan er alltaf sýnileg svo þú vegir dóminn eftir því sem hann er verður. Rannsóknirnar á bak við: McBurnie 2022 (hemlun), Foster (einhæfni / strain), Impellizzeri 2020 (ACWR-fyrirvarinn), di Prampero (efnaskiptaafl).",
          },
        ],
      },
    ],
  },

  "gps-load-signals": {
    title: { en: "How to read the GPS load signals", is: "Hvernig á að lesa GPS-álagsmerkin" },
    intro: {
      en: "Every load app shows you WHAT the numbers are. This card answers WHY a player is flagged, WHAT to do, and HOW MUCH to trust it. Read it top-down — verdict headline → cohort alerts → tiles → table — and hold two rules: everything is the player vs his OWN 28-day Catapult baseline (never a generic norm), and a blank cell is “—” (no pod, or a lower Catapult tier), never 0.",
      is: "Öll álags-forrit sýna þér HVAÐ tölurnar eru. Þetta kort svarar AF HVERJU leikmaður er flaggaður, HVAÐ á að gera, og HVERSU MIKIÐ má treysta því. Lestu ofan frá — niðurstaða → cohort-viðvaranir → reitir → tafla — og mundu tvennt: allt er leikmaðurinn vs hans EIGIN 28-daga Catapult-baseline (aldrei almennt viðmið), og auður reitur er „—“ (enginn pod, eða lægri Catapult-pakki), aldrei 0.",
    },
    sections: [
      {
        heading: { en: "The 5-second read", is: "5-sekúndna lesturinn" },
        body: [
          {
            en: "The top line states the squad's load in one sentence and names anyone in the high band — e.g. “GPS load is in a normal range across the squad today.” That headline is the verdict; everything below is the drill-down. Under it sit the cohort alerts (the plain “why”), then six KPI tiles, then the per-player table. That order IS the layered read.",
            is: "Efsta línan segir álag hópsins í einni setningu og nefnir hvern sem er í háa bilinu — t.d. „GPS-álag er í eðlilegu bili hjá öllum í dag.“ Sú setning er niðurstaðan; allt fyrir neðan er sundurliðun. Undir henni eru cohort-viðvaranir (einfalda „af hverju“), svo sex KPI-reitir, svo taflan per leikmann. Sú röð ER lagskipti lesturinn.",
          },
        ],
      },
      {
        heading: { en: "Load — the overall verdict", is: "Load — heildar-niðurstaðan" },
        body: [
          {
            en: "The day's overall external load vs his own 28-day baseline — a weighted blend of five GPS signals (high-intensity running 0.34, deceleration 0.26, density 0.20, max-velocity 0.14, sprint/band-6 0.06). NORMAL (green) = at/below his usual, ELEVATED (amber) = above, HIGH (red) = well above, “—” = no pod today.",
            is: "Heildar ytra álag dagsins vs hans eigin 28-daga baseline — vegin blanda fimm GPS-merkja (háhraðahlaup 0.34, hemlun 0.26, þéttleiki 0.20, hámarkshraði 0.14, sprett/band-6 0.06). NORMAL (grænt) = á/undir venju, ELEVATED (gult) = yfir, HIGH (rautt) = vel yfir, „—“ = enginn pod í dag.",
          },
          {
            en: "Why > what: open the player to see which sub-signals pushed him up (e.g. “decel + density elevated, running normal”). A thin early-season baseline makes a HIGH provisional — trust it less. Evidence: acute-vs-chronic external load (Gabbett 2016; Bowen 2017).",
            is: "Af hverju > hvað: opnaðu leikmanninn til að sjá hvaða undirmerki ýttu honum upp (t.d. „decel + þéttleiki hækkað, hlaup eðlilegt“). Þunn baseline snemma á tímabili gerir HIGH bráðabirgða — treystu því minna. Rannsókn: bráð vs langvinnt ytra álag (Gabbett 2016; Bowen 2017).",
          },
        ],
      },
      {
        heading: { en: "Decel Burden — braking load on muscle", is: "Decel Burden — hemlunar-álag á vöðva" },
        body: [
          {
            en: "How much braking load landed on his muscles: 65% high-intensity decel efforts (Band 2–3, < −3 m/s²) + 35% total, vs his 28-day baseline. Bands: low < 0.20, moderate 0.20–0.45, elevated 0.45–0.70, high ≥ 0.70.",
            is: "Hversu mikið hemlunar-álag lenti á vöðvum hans: 65% há-ákefðar decelerations (Band 2–3, < −3 m/s²) + 35% heildar, vs 28-daga baseline. Bönd: low < 0.20, moderate 0.20–0.45, elevated 0.45–0.70, high ≥ 0.70.",
          },
          {
            en: "Deceleration is the eccentric side of load that can drive fatigue and tissue damage — that's why it's a burden, not just a count. A high player triggers the cohort alert “avoid COD-heavy drills”; it eases back to elevated when his high-intensity braking returns toward norm. Needs the Band 2–3 feed (lower Catapult tiers don't expose it → “—”, never 0). Bands are MicroPulse's; why braking matters: Harper & Kiely 2018; McBurnie 2022.",
            is: "Hemlun er sá eccentric hluti álags sem getur valdið þreytu og vefjaskaða — þess vegna er þetta „burden“, ekki bara talning. Leikmaður í high kveikir cohort-viðvörun „forðastu COD-þungar æfingar“; það lækkar aftur í elevated þegar há-ákefðar hemlun færist að venju. Þarf Band 2–3 gögnin (lægri Catapult-pakkar sýna þau ekki → „—“, aldrei 0). Böndin eru viðmið MicroPulse; af hverju hemlun skiptir máli: Harper & Kiely 2018; McBurnie 2022.",
          },
        ],
      },
      {
        heading: { en: "Acc:Dec — ECC / BAL / CON (which tissue)", is: "Acc:Dec — ECC / BAL / CON (hvaða vefur)" },
        body: [
          {
            en: "The balance of high-intensity accelerations vs decelerations. ECC (< 0.7, orange) = heavy braking: hard braking can drive quadriceps activation up to 161% MVC and may raise knee (ACL) load. BAL (0.7–1.3) = even mix. CON (> 1.3, blue) = heavy acceleration (a hamstring + glute link is assumed, not from a study).",
            is: "Jafnvægi há-ákefðar accelerations vs decelerations. ECC (< 0.7, appelsínugult) = mikil hemlun: hörð hemlun getur keyrt virkni framanlærisvöðva upp í 161% af hámarks-kreppu og gæti aukið álag á krossband. BAL (0.7–1.3) = jafnt. CON (> 1.3, blátt) = mikil hröðun (tenging við aftanlæri og rass er ágiskun, ekki úr rannsókn).",
          },
          {
            en: "The clearest case of why > what: the same “high load” is a different conversation by direction. Very low effort counts are a directional hint only (the code floors the denominator at 0.5 to avoid divide-by-zero). Evidence for the braking side: McBurnie 2022; the 0.7 / 1.3 lines are MicroPulse's.",
            is: "Skýrasta dæmið um af hverju > hvað: sama „high load“ er ólíkt samtal eftir stefnu. Mjög fáar efforts eru aðeins vísbending um stefnu (kóðinn setur nefnarann í lágmark 0.5 til að forðast deilingu með núlli). Rannsókn fyrir hemlunarhliðina: McBurnie 2022; línurnar 0,7 / 1,3 eru viðmið MicroPulse.",
          },
        ],
      },
      {
        heading: { en: "HID% — high-speed share + fatigue arrow", is: "HID% — háhraða-hlutfall + þreytuör" },
        body: [
          {
            en: "Share of running that was high-speed: (Band 5 + Band 6) ÷ total (Band 5 ≈ 19.8–25.2, Band 6 > 25.2 km/h). Arrow vs his 7-day average: ↑ up ≥ 10%, → within ±10%, ↓ down ≥ 10%, ↓↓ down ≥ 20%.",
            is: "Hlutfall hlaups sem var háhraða: (Band 5 + Band 6) ÷ heildar (Band 5 ≈ 19.8–25.2, Band 6 > 25.2 km/klst). Ör vs 7-daga meðaltal: ↑ upp ≥ 10%, → innan ±10%, ↓ niður ≥ 10%, ↓↓ niður ≥ 20%.",
          },
          {
            en: "The fatigue flag fires ONLY when HID% drops ≥ 20% AND total distance is stable — same ground covered, top speeds not reached (MicroPulse reads this as possible neuromuscular fatigue). A drop on a genuinely light day is not a flag. Ignored when the 7-day HID% is < 0.05 (too little high-speed history). MicroPulse's rule, not from a study (Harper 2019 only shows hard accelerations and decelerations drop from the 1st to the 2nd half).",
            is: "Þreytuflaggið kviknar AÐEINS þegar HID% fellur ≥ 20% OG heildar-vegalengd er stöðug — sama vegalengd, toppahraði næst ekki (MicroPulse les þetta sem mögulega tauga-vöðva þreytu). Fall á raunverulega léttum degi er ekki flagg. Hunsað þegar 7-daga HID% er < 0.05 (of lítil háhraða-saga). Regla MicroPulse, ekki úr rannsókn (Harper 2019 sýnir aðeins að hörðum hröðunum og hemlunum fækkar frá fyrri til seinni hálfleiks).",
          },
        ],
      },
      {
        heading: { en: "Res. Decel — 3-day accumulation", is: "Res. Decel — 3-daga uppsöfnun" },
        body: [
          {
            en: "Not today alone — braking load stacked over three days, weighted today ×1.0, yesterday ×0.6, two days ago ×0.3 (a 0–100+ index). NORMAL < 60, ELEVATED 60–100, CAUTION 100–135, HIGH ≥ 135.",
            is: "Ekki bara í dag — hemlunar-álag uppsafnað yfir þrjá daga, vegið í dag ×1.0, í gær ×0.6, fyrir tveimur dögum ×0.3 (0–100+ vísitala). NORMAL < 60, ELEVATED 60–100, CAUTION 100–135, HIGH ≥ 135.",
          },
          {
            en: "Catches the “third hard day in a row” a single-day view misses — a player can look fine today and still be in CAUTION. It eases after a genuinely low-braking day. Cohort alert: “accumulated decel load (3 days) — recovery priority”. The 3-day weights and bands are MicroPulse's; Harper & Kiely 2018 describe how repeated hard braking can build up fatigue and tissue damage (editorial, not a tested rule).",
            is: "Grípur „þriðja harða daginn í röð“ sem eins-dags sýn missir — leikmaður getur litið vel út í dag og samt verið í CAUTION. Það lækkar eftir raunverulega létt-hemlunar dag. Cohort-viðvörun: „uppsafnað decel-álag (3 dagar) — bati í forgang“. Vægi og bönd 3-daga summunnar eru viðmið MicroPulse; Harper & Kiely 2018 lýsa því hvernig endurtekin hörð hemlun getur hlaðið upp þreytu og vefjaskaða (ritstjórnargrein, ekki prófuð regla).",
          },
        ],
      },
      {
        heading: { en: "PL Spike — total volume", is: "PL Spike — heildarmagn" },
        body: [
          {
            en: "Today's total Player Load ÷ his 28-day average — one “how big was today” multiplier. grey < 1.15×, amber 1.15–1.5×, red ≥ 1.5×.",
            is: "Heildar Player Load dagsins ÷ 28-daga meðaltal hans — ein „hversu stór var dagurinn“ margfeldi. grátt < 1.15×, gult 1.15–1.5×, rautt ≥ 1.5×.",
          },
          {
            en: "The blunt volume check behind the specific columns — read it WITH them: 1.6× + ECC + high decel is a very different day from 1.6× balanced and low-decel. Early-season the 28-day denominator is unstable, so treat spikes as provisional. The cut-offs are MicroPulse's; Gabbett 2016's 1.5 compares a week with the prior 4 weeks, not one day.",
            is: "Einfalda magn-mælingin á bak við sértæku dálkana — lestu hana MEÐ þeim: 1.6× + ECC + high decel er allt annar dagur en 1.6× í jafnvægi og lág-decel. Snemma á tímabili er 28-daga nefnarinn óstöðugur, svo lestu topp sem bráðabirgða. Mörkin eru viðmið MicroPulse; 1.5 hjá Gabbett 2016 ber viku saman við síðustu 4 vikur, ekki einn dag.",
          },
        ],
      },
      {
        heading: { en: "Tiles & cohort alerts — the plain why", is: "Reitir & cohort-viðvaranir — einfalda af hverju" },
        body: [
          {
            en: "The six tiles count how many players sit in each cluster (High / Elevated load, Decel burden↑, Eccentric dom., HID% fatigue, Residual decel). The cohort alerts turn those counts into named, plain-language actions: high decel burden → avoid COD-heavy drills; HID% fatigue → lower high-speed work despite stable distance; eccentric + decel → ACL / quad / patellar risk; 3-day decel → recovery priority. This is the layer a head coach lives in — the table below is the S&C drill-down.",
            is: "Reitirnir sex telja hversu margir leikmenn eru í hverjum klasa (High / Elevated load, Decel burden↑, Eccentric dom., HID% fatigue, Residual decel). Cohort-viðvaranirnar breyta þeirri talningu í nefndar, einfaldar aðgerðir: high decel burden → forðastu COD-þungar æfingar; HID% fatigue → minnka háhraða-vinnu þrátt fyrir stöðuga vegalengd; eccentric + decel → ACL / framanlæri / patellar áhætta; 3-daga decel → bati í forgang. Þetta er lagið sem aðalþjálfari býr í — taflan að neðan er S&C-sundurliðunin.",
          },
        ],
      },
      {
        heading: { en: "What to remember", is: "Það sem á að muna" },
        body: [
          {
            en: "Player vs his own 28-day self, never a generic norm. “—” = no data, never zero. Direction matters as much as size (ECC vs CON; HID% only flags with stable distance; residual catches accumulation a single day hides). Read top-down: headline → alerts → tiles → table. Every flag names the research on why that signal matters (the cut-offs are MicroPulse's; McBurnie 2022, Harper 2019, Harper & Kiely 2018, Gabbett 2016) — that provenance is the point.",
            is: "Leikmaður vs hans eigin 28-daga sjálf, aldrei almennt viðmið. „—“ = engin gögn, aldrei núll. Stefna skiptir jafn miklu og stærð (ECC vs CON; HID% flaggar aðeins með stöðugri vegalengd; residual grípur uppsöfnun sem einn dagur felur). Lestu ofan frá: fyrirsögn → viðvaranir → reitir → tafla. Hvert flagg vísar í rannsókn á því af hverju merkið skiptir máli (mörkin eru viðmið MicroPulse; McBurnie 2022, Harper 2019, Harper & Kiely 2018, Gabbett 2016) — sú rekjanleiki er kjarninn.",
          },
        ],
      },
    ],
  },

  "foster-monotony-strain": {
    title: { en: "How to read Monotony & Strain", is: "Hvernig á að lesa Monotony & Strain" },
    videoEmbedUrl: FOSTER_MONOTONY_STRAIN_VIDEO,
    intro: {
      en: "Per-player monotony and strain monitoring (Foster 1998: most illnesses came when an athlete's strain passed his own threshold). The idea is that variability matters as well as volume — a player loading 600 AU every single day trains more monotonously than one alternating 400/800 for the same total. It reads each player's own last 7 days, so it catches the grind a weekly total hides.",
      is: "Eftir-leikmanns vöktun á einhæfni og strain (Foster 1998: flest veikindi komu þegar strain íþróttamanns fór yfir hans eigin mörk). Hugmyndin er að breytileiki skiptir máli, ekki bara magn — leikmaður sem hleður 600 AU alla daga æfir einhæfar en sá sem skiptist á 400/800 fyrir sama heildarmagn. Hún les síðustu 7 daga hvers leikmanns, svo hún grípur maukið sem vikutala felur.",
    },
    sections: [
      {
        heading: { en: "What the two numbers measure", is: "Hvað mælitölurnar tvær mæla" },
        body: [
          {
            en: "Monotony = mean weekly load ÷ standard deviation — how SAME each day's training is. Strain = weekly load × monotony — it fuses volume and sameness into one signal, which beats either metric alone. Two players with the identical weekly load can have very different strain: the one who trains evenly is fine, the one with all-the-same days is not.",
            is: "Monotony = meðal-vikuálag ÷ staðalfrávik — hversu LÍK æfingar eru dag frá degi. Strain = vikuálag × monotony — hún sameinar magn og einsleitni í eitt merki, sem er sterkara en hvor mæling fyrir sig. Tveir leikmenn með sama vikuálag geta haft mjög ólíkan strain: sá sem æfir jafnt er í lagi, sá sem hefur alla dagana eins er það ekki.",
          },
        ],
      },
      {
        heading: { en: "The bands", is: "Böndin" },
        body: [
          {
            en: "Monotony: ≤ 1.5 safe · 1.5–2.0 watch · > 2.0 high (overtraining risk from low day-to-day variation). Strain: ≤ 4000 AU safe · 4000–6000 watch · > 6000 danger (illness/injury zone). Each player's row shows both, and the combined flag is the WORSE of the two. The 4000 strain watch line was recalibrated in 2026 against ~4,500 real player-weeks, so it fits this population, not a textbook default.",
            is: "Monotony: ≤ 1,5 öruggt · 1,5–2,0 fylgjast með · > 2,0 hátt (overtraining-áhætta af litlum breytileika milli daga). Strain: ≤ 4000 AU öruggt · 4000–6000 fylgjast með · > 6000 hætta (veikinda/meiðsla-svæði). Röð hvers leikmanns sýnir bæði, og sameinaða flaggið er VERRA af tveimur. 4000 strain-mörkin voru endurkvörðuð 2026 gegn ~4.500 raun-leikmannavikum, svo þau passa þennan hóp, ekki kennslubókar-sjálfgildi.",
          },
        ],
      },
      {
        heading: { en: "sRPE or volume — check the badge", is: "sRPE eða magn — athugaðu merkið" },
        body: [
          {
            en: "The badge by the title tells you which input it used. The canonical Foster method is sRPE × duration (effort × minutes) — the strongest version. When RPE compliance is too low to trust, it falls back to training volume (total distance) — a weaker signal but still useful, and clearly labelled so you know you're reading the fallback, not the real thing.",
            is: "Merkið við titilinn segir þér hvaða inntak var notað. Hefðbundna Foster-aðferðin er sRPE × tími (áreynsla × mínútur) — sterkasta útgáfan. Þegar RPE compliance er of lítil til að treysta fellur hún aftur á æfingamagn (heildarvegalengd) — veikara merki en samt nytsamlegt, og skýrt merkt svo þú vitir að þú lesir varaleiðina, ekki það raunverulega.",
          },
        ],
      },
      {
        heading: { en: "The coach lever", is: "Þjálfara-aðgerðin" },
        body: [
          {
            en: "The fix for high monotony is not less work — it's more variation. Vary intensity day to day (a clearly hard day, a clearly easy day) even if the total weekly volume stays exactly the same, and monotony falls, which pulls strain down with it. That's why this card sits next to the load numbers: it tells you to reshape the week, not just shrink it.",
            is: "Lausnin við hárri monotony er ekki minni vinna — hún er meiri breytileiki. Breyttu ákefð milli daga (skýrt harður dagur, skýrt léttur dagur) jafnvel þótt heildar vikumagn haldist nákvæmlega eins, og monotony fellur, sem dregur strain niður með sér. Þess vegna situr þetta kort við hlið álagstalnanna: það segir þér að endurmóta vikuna, ekki bara minnka hana.",
          },
        ],
      },
      {
        heading: { en: "The limits it keeps", is: "Mörkin sem það heldur" },
        body: [
          {
            en: "It needs at least two days of load in the window; with only one day, or when every day is identical (standard deviation ≈ 0, the classic Foster divide-by-zero), monotony can't be computed and the row stays blank rather than showing a fake number. Everything is the player's own rolling 7-day window. Evidence: the monotony/strain method is Foster 1998; the cut-offs are MicroPulse's.",
            is: "Hún þarf a.m.k. tvo daga af álagi í glugganum; með aðeins einum degi, eða þegar allir dagar eru eins (staðalfrávik ≈ 0, klassíska Foster deiling-með-núlli), er ekki hægt að reikna monotony og röðin helst auð frekar en að sýna falska tölu. Allt er eigin 7-daga rúllandi gluggi leikmannsins. Rannsókn: monotony/strain aðferðin er úr Foster 1998; mörkin eru viðmið MicroPulse.",
          },
        ],
      },
    ],
  },

  "md-hsr-comparison": {
    title: { en: "How to read MD HSR exposure", is: "Hvernig á að lesa MD HSR exposure" },
    intro: {
      en: "A periodization check, not a fatigue one: it asks whether each player has run enough FAST metres this week to survive match day. High-speed running (> 19.8 km/h, GPS V5+V6) over the last 7 days is compared to that player's own match-day demand. The Buchheit rule: reach ≥ 95% of your MD demand by MD-1 and you enter the match prepared; sit under 80% across the cycle and match-day acute-injury risk climbs.",
      is: "Þetta er periodization-athugun, ekki þreytu-athugun: hún spyr hvort hver leikmaður hafi hlaupið nóg af HRÖÐUM metrum þessa viku til að lifa leikdaginn af. Háhraðahlaup (> 19,8 km/klst, GPS V5+V6) síðustu 7 daga er borið saman við leikdags-kröfu hans sjálfs. Buchheit-reglan: náðu ≥ 95% af MD-kröfunni fyrir MD-1 og þú mætir tilbúinn; sittu undir 80% yfir hringinn og acute-injury áhætta á leikdegi eykst.",
    },
    sections: [
      {
        heading: { en: "The % of MD and its four flags", is: "% af MD og flöggin fjögur" },
        body: [
          {
            en: "The core number is HSR 7d ÷ MD baseline × 100. UNDER (< 80%) — high match-day injury risk; consider fewer minutes or a longer warm-up. WATCH (80–95%) — top up high-speed work in the MD-1 session. READY (95–110%) — the sweet spot, he has matched his usual demand. OVER (> 110%) — ease the last session to avoid pre-match fatigue. Under-exposed players sort to the top of the list, because they carry the highest risk into the next match. The status is informational — the coach decides whether to act.",
            is: "Kjarna-talan er HSR 7d ÷ MD baseline × 100. UNDER (< 80%) — há meiðsla-áhætta á leikdegi; íhugaðu færri mínútur eða lengri upphitun. WATCH (80–95%) — bættu við háhraða-vinnu í MD-1 æfingu. READY (95–110%) — kjörsvæðið, hann hefur náð sinni venjulegu kröfu. OVER (> 110%) — mýktu síðustu æfingu til að forðast pre-match fatigue. Van-útsettir leikmenn raðast efst á listann, því þeir bera mesta áhættu inn í næsta leik. Staðan er til upplýsingar — þjálfari ákveður hvort hann bregst við.",
          },
        ],
      },
      {
        heading: { en: "Where the MD baseline comes from — two strategies", is: "Hvaðan MD baseline kemur — tvær leiðir" },
        body: [
          {
            en: "Match-derived (preferred) — when the player has at least one real match in the last 90 days (≥ 30 minutes played, DNPs excluded), the baseline is the median HSR from his OWN matches. That's the honest reference: it's exactly what the match demanded of him. Synthetic (fallback) — pre-season or no matches yet, so it uses the top 10% of his own training sessions as a proxy MD demand. Weaker, but it keeps the card useful from day one instead of going dark for six weeks. A header badge tells you which one is in play.",
            is: "Match-derived (valið sjálfkrafa) — þegar leikmaðurinn á a.m.k. einn raunverulegan leik síðustu 90 daga (≥ 30 mínútur spilaðar, DNP undanskilin) er baseline miðgildi HSR úr HANS EIGIN leikjum. Það er heiðarlega viðmiðið: nákvæmlega það sem leikurinn krafðist af honum. Synthetic (varaleið) — undirbúningstímabil eða engir leikir enn, svo hún notar top 10% hans eigin æfinga sem staðgengil fyrir MD-kröfu. Veikara, en heldur kortinu nytsamlegu frá fyrsta degi í stað þess að vera dimmt í sex vikur. Merki í haus segir hvor leiðin er í gangi.",
          },
        ],
      },
      {
        heading: { en: "Why HSR, not total distance", is: "Af hverju HSR, ekki heildarvegalengd" },
        body: [
          {
            en: "Total distance can look completely normal while the fast metres are missing — and it's the repeated high speeds that a match demands and that build tolerance to them. In Australian football, injury risk was highest when chronic load was low (Stares 2018, observational): a player who never trains near match speed may be under-prepared for it, whatever his total volume says. Read this as “is he ready for the intensity of Saturday”, separate from how tired he is.",
            is: "Heildarvegalengd getur litið alveg eðlilega út þótt hröðu metrarnir vanti — og það eru endurteknu háu hraðarnir sem leikur krefst og sem byggja upp þol fyrir þeim. Í áströlskum fótbolta var meiðslaáhætta mest þegar langtímaálag var lágt (Stares 2018, athugunarrannsókn): leikmaður sem æfir aldrei nálægt leikhraða getur verið vanbúinn fyrir hann, sama hvað heildarmagnið segir. Lestu þetta sem „er hann tilbúinn fyrir ákefð laugardagsins“, aðskilið frá því hversu þreyttur hann er.",
          },
        ],
      },
      {
        heading: { en: "The limits it keeps", is: "Mörkin sem það heldur" },
        body: [
          {
            en: "Everything is the player versus his own match demand, never a squad target — a winger and a centre-back are held to different bars. HSR is GPS V5+V6 (> 19.8 km/h) over the last 7 days including today; no pod or no high-speed data shows “—”, never a 0. The 95% MD-1 line is MicroPulse's rule, not from a study. Evidence: Stares 2018 (Australian football: injury risk was highest when chronic load was low; observational).",
            is: "Allt er leikmaðurinn vs hans eigin leik-krafa, aldrei hóp-markmið — kantmaður og miðvörður eru mældir á ólíkum mörkum. HSR er GPS V5+V6 (> 19,8 km/klst) síðustu 7 daga að deginum í dag meðtöldum; enginn pod eða engin háhraða-gögn sýna „—“, aldrei 0. 95% MD-1 línan er viðmið MicroPulse, ekki úr rannsókn. Rannsókn: Stares 2018 (ástralskur fótbolti: meiðslaáhætta mest þegar langtímaálag var lágt; athugunarrannsókn).",
          },
        ],
      },
    ],
  },

  mli: {
    title: { en: "How to read the Mechanical Load Index", is: "Hvernig á að lesa Vélrænt álagsskor (MLI)" },
    videoEmbedUrl: MLI_VIDEO,
    intro: {
      en: "MLI folds the punishing, joint-and-tendon-loading actions Catapult sees — deceleration, acceleration, change of direction and density — into one 0–100 score, each measured against the player's OWN 28-day baseline. Where the load verdict asks “how much did he do”, MLI asks “how mechanically hard was it on muscle, joints and tendons”. Two players can cover the same distance and carry very different MLI.",
      is: "MLI fléttar hörðu, liða- og sina-lestandi hreyfingarnar sem Catapult sér — hemlun, hröðun, stefnubreytingar og density — í eitt 0–100 skor, hvert mælt gegn EIGIN 28-daga baseline leikmannsins. Þar sem álagsdómurinn spyr „hversu mikið gerði hann“, spyr MLI „hversu vélrænt hart var það á vöðva, liði og sinar“. Tveir leikmenn geta hlaupið sömu vegalengd og borið mjög ólíkt MLI.",
    },
    sections: [
      {
        heading: { en: "The score and its bands", is: "Skorið og böndin" },
        body: [
          {
            en: "A 0–100 index vs the player's own 28-day norm: LOW < 40 · MODERATE 40–55 · HIGH 55–70 · VERY HIGH 70–85 · EXTREME ≥ 85. It's weighted toward braking, because deceleration is the eccentric, tissue-damaging side of load: deceleration 40% of the score, change of direction 25%, acceleration 20%, density / impacts 15%. That's why a stop-start, cutting session scores higher than a straight-line run of the same distance.",
            is: "0–100 vísitala vs eigin 28-daga venju leikmanns: LOW < 40 · MODERATE 40–55 · HIGH 55–70 · VERY HIGH 70–85 · EXTREME ≥ 85. Hún er vegin í átt að hemlun, því hemlun er sá eccentric, vefja-skaðandi hluti álags: hemlun 40% af skorinu, stefnubreytingar 25%, hröðun 20%, density / impacts 15%. Þess vegna skorar stopp-og-fara, klippandi æfing hærra en beint hlaup á sömu vegalengd.",
          },
        ],
      },
      {
        heading: { en: "Residual MLI — 3-day accumulation", is: "Uppsafnað MLI — 3-daga uppsöfnun" },
        body: [
          {
            en: "Not today alone — mechanical load stacked over three days, weighted today ×1.0, yesterday ×0.6, two days ago ×0.3. NORMAL < 70 · ELEVATED 70–110 · CAUTION 110–135 · HIGH ≥ 135. This is what catches the player who looks fine today but hasn't recovered between sessions; the “residual elevated” count in the header names how many of them to watch even when today's MLI is calm.",
            is: "Ekki bara í dag — vélrænt álag uppsafnað yfir þrjá daga, vegið í dag ×1.0, í gær ×0.6, fyrir tveimur dögum ×0.3. NORMAL < 70 · ELEVATED 70–110 · CAUTION 110–135 · HIGH ≥ 135. Þetta grípur leikmanninn sem lítur vel út í dag en hefur ekki náð bata milli æfinga; „residual elevated“ talan í hausnum segir hversu marga á að fylgjast með jafnvel þegar MLI dagsins er rólegt.",
          },
        ],
      },
      {
        heading: { en: "Flags & sub-scores — the shape of the load", is: "Flögg & undirskor — lögun álagsins" },
        body: [
          {
            en: "The sub-scores show WHICH action drove the number; the flags fire when one runs well over the player's own norm. Decel spike — high-intensity braking ≥ 1.35× his baseline. CoD spike — change-of-direction ≥ 1.4×. Dense mechanical — player-load-per-minute ≥ 1.3× and IMA total ≥ 1.25× together (a compressed, high-intensity session). A flag tells you the shape of the load, so you can adjust the right thing — cut the cutting drills, not the running.",
            is: "Undirskorin sýna HVAÐA hreyfing keyrði töluna; flöggin kvikna þegar ein fer vel yfir eigin venju leikmanns. Decel spike — háákefðar hemlun ≥ 1,35× hans baseline. CoD spike — stefnubreytingar ≥ 1,4×. Dense mechanical — player-load-á-mínútu ≥ 1,3× og IMA total ≥ 1,25× saman (þjöppuð, háákefðar æfing). Flagg segir þér lögun álagsins, svo þú stillir rétta hlutinn — sleppa klippingunum, ekki hlaupinu.",
          },
        ],
      },
      {
        heading: { en: "Confidence & when it's blank", is: "Vissa & hvenær það er autt" },
        body: [
          {
            en: "Confidence tracks how much history the score rests on: high needs at least 80% input coverage and five or more baseline days; thinner data drops it to medium or low, and the card says why. The whole card is hidden for Core / Lite Catapult tiers that never expose the Band 2–3 accel/decel efforts MLI is built from — that's no data, not a zero. Everything is the player against his own 28-day self, and the eccentric-braking emphasis follows the deceleration-injury literature (McBurnie 2022).",
            is: "Vissa fylgir því hversu mikla sögu skorið hvílir á: high þarf a.m.k. 80% inntaks-þekju og fimm eða fleiri baseline-daga; þynnri gögn lækka það í medium eða low, og kortið segir af hverju. Allt kortið er falið fyrir Core / Lite Catapult-þrep sem sýna aldrei Band 2–3 accel/decel efforts sem MLI er byggt á — það eru engin gögn, ekki núll. Allt er leikmaðurinn gegn eigin 28-daga sjálfi, og áherslan á eccentric-hemlun fylgir hemlunar-meiðsla rannsóknum (McBurnie 2022).",
          },
        ],
      },
    ],
  },

  "metabolic-load": {
    title: { en: "How to read the Metabolic Load Score", is: "Hvernig á að lesa Metabolic Load Score" },
    videoEmbedUrl: METABOLIC_LOAD_VIDEO,
    intro: {
      en: "This scores the ENERGY cost of the session, not just the distance. Built on di Prampero / Osgnach metabolic power, it counts the cost of accelerating and running at speed together — a hard acceleration burns energy like a fast run even when the GPS speed is modest. So it catches the stop-start, high-acceleration worker whose distance total under-rates him. One 0–100 number vs the player's own 28-day baseline.",
      is: "Þetta skorar ORKU-kostnað æfingarinnar, ekki bara vegalengdina. Byggt á di Prampero / Osgnach metabolic power telur það kostnaðinn við hröðun og hraða saman — hörð hröðun brennir orku eins og hratt hlaup jafnvel þegar GPS-hraðinn er hóflegur. Svo það grípur stopp-og-fara, háhröðunar leikmanninn sem vegalengdin vanmetur. Ein 0–100 tala vs eigin 28-daga baseline leikmannsins.",
    },
    sections: [
      {
        heading: { en: "The score and its four bands", is: "Skorið og böndin fjögur" },
        body: [
          {
            en: "The score is centred at 50 = the player's usual: score = 50 + 15 × the weighted z-composite of his signals against his own 28-day norm. LOW < 35 · MODERATE 35–55 · HIGH 55–75 · VERY HIGH ≥ 75. It's built from four inputs, weighted toward time and distance in the high-energy zone rather than a single peak: high-metabolic-load distance 40%, time above the HML threshold 30%, peak metabolic power 20%, average metabolic power 10%.",
            is: "Skorið er miðjað við 50 = venja leikmannsins: skor = 50 + 15 × vegin z-samsetning merkja hans gegn eigin 28-daga venju. LOW < 35 · MODERATE 35–55 · HIGH 55–75 · VERY HIGH ≥ 75. Það er byggt úr fjórum inntökum, vegið í átt að tíma og vegalengd í há-orku svæðinu frekar en einum toppi: high-metabolic-load vegalengd 40%, tími yfir HML þröskuldi 30%, peak metabolic power 20%, meðal metabolic power 10%.",
          },
        ],
      },
      {
        heading: { en: "What High Metabolic Load actually means", is: "Hvað High Metabolic Load þýðir í raun" },
        body: [
          {
            en: "High Metabolic Load is the energetic equivalent of running above roughly 25.5 W/kg — a combined cost of speed AND acceleration, not speed alone. That's why a player who accelerates hard, repeatedly, can carry high metabolic load at a modest top speed. This is the energy-system (aerobic/anaerobic) demand — a different axis from the mechanical, joint-and-tendon demand the MLI card measures. Read them side by side: a session can be metabolically brutal but mechanically light, or the reverse.",
            is: "High Metabolic Load er orku-ígildi þess að hlaupa yfir u.þ.b. 25,5 W/kg — sameinaður kostnaður hraða OG hröðunar, ekki hraða eins. Þess vegna getur leikmaður sem hröðar hart, aftur og aftur, borið hátt metabolic load á hóflegum toppahraða. Þetta er orkukerfis-krafan (þolað/óþolað) — annar ás en vélræna, liða-og-sina krafan sem MLI kortið mælir. Lestu þau hlið við hlið: æfing getur verið efnaskiptalega grimm en vélrænt létt, eða öfugt.",
          },
        ],
      },
      {
        heading: { en: "Fatigue type & the recommendation", is: "Þreytu-tegund & tillagan" },
        body: [
          {
            en: "Each flagged player carries a fatigue-type chip and a recommendation. Metabolic fatigue = high energy-system load — the lever is fewer high-intensity intervals, not less total volume. Global fatigue = high perceived effort even when the external load isn't that high — that points at recovery, sleep and wellness, not the session. The chip is derived by cross-reading his external metabolic load against his own RPE, so it tells you WHICH kind of tired he is and therefore what to actually change.",
            is: "Hver flaggaður leikmaður ber þreytu-tegundar merki og tillögu. Metabolic fatigue = hátt orkukerfis-álag — aðgerðin er færri háákefðar-lotur, ekki minna heildarmagn. Global fatigue = há upplifuð áreynsla jafnvel þegar ytra álagið er ekki hátt — það bendir á bata, svefn og líðan, ekki æfinguna. Merkið er leitt út með því að lesa ytra metabolic load hans á móti eigin RPE, svo það segir HVAÐA tegund þreytu hann er í og þar með hverju á að breyta.",
          },
        ],
      },
      {
        heading: { en: "Confidence & when it's blank", is: "Vissa & hvenær það er autt" },
        body: [
          {
            en: "It needs di Prampero metabolic power and time-above-HML, which lower Catapult tiers (Core / Lite) don't expose — they carry HML distance only, so for those squads the whole card is hidden and the load story lives in Squad Load instead. That's no data, never a zero. Confidence tracks how many of the signals were present and how mature the baseline is (at least six samples over 28 days), and it needs at least two valid signals to produce a score at all. Everything is the player against his own 28-day self. Evidence: di Prampero 2005, Osgnach 2010 (metabolic power in football).",
            is: "Það þarf di Prampero metabolic power og tíma-yfir-HML, sem lægri Catapult-þrep (Core / Lite) sýna ekki — þau bera aðeins HML vegalengd, svo fyrir þau lið er allt kortið falið og álagssagan býr í Squad Load í staðinn. Það eru engin gögn, aldrei núll. Vissa fylgir því hversu mörg merki voru til staðar og hversu þroskuð baseline er (a.m.k. sex sýni yfir 28 daga), og hún þarf a.m.k. tvö gild merki til að framleiða skor yfirhöfuð. Allt er leikmaðurinn gegn eigin 28-daga sjálfi. Rannsókn: di Prampero 2005, Osgnach 2010 (metabolic power í fótbolta).",
          },
        ],
      },
    ],
  },

  quadrant: {
    title: { en: "How to use Quadrant Intelligence", is: "Hvernig á að nota Quadrant" },
    intro: {
      en: "The Quadrant plots external load (how much a player runs) against internal cost (how hard it feels to him). Players in the top right carry a lot of both — the zone to watch. Its job is to spot hidden fatigue before GPS moves. Works on both Pro and Lite.",
      is: "Quadrant ber ytra álag (hversu mikið leikmaðurinn hleypur) saman við innra álag (hversu erfitt honum finnst það). Leikmenn efst til hægri bera mikið af hvoru tveggja — svæðið sem vert er að fylgjast með. Hlutverk hennar er að sjá falda þreytu áður en GPS breytist. Virkar á bæði Pro og Lite.",
    },
    videoEmbedUrl: QUADRANT_VIDEO,
    sections: [
      {
        heading: { en: "How to read it", is: "Hvernig á að lesa hana" },
        body: [
          {
            en: "The top-left box, “Decoupled”, is the most telling: the player isn't running more than usual but it feels much harder — a possible early sign of fatigue (Halson 2014).",
            is: "Reiturinn efst til vinstri, „Decoupled“, er sá áhugaverðasti: leikmaðurinn hleypur ekki meira en venjulega en finnst það mun erfiðara — mögulegt snemmbúið merki um þreytu (Halson 2014).",
          },
          {
            en: "The dividing lines sit at the squad median, so a player's position is always relative to the day — not a fixed threshold.",
            is: "Línurnar liggja um miðgildi hópsins, svo staðsetning leikmanns er alltaf afstæð við daginn — ekki fastur þröskuldur.",
          },
        ],
      },
      {
        heading: { en: "When to open it", is: "Hvenær á að opna hana" },
        body: [
          {
            en: "Open it when the numbers look normal but someone “feels” tired — the decoupled box often shows before any GPS number departs from normal.",
            is: "Opnaðu hana þegar tölurnar líta eðlilega út en einhver „finnst“ þreyttur — decoupled-reiturinn sést oft áður en nokkur GPS-tala víkur frá venju.",
          },
          {
            en: "The research behind it: Gabbett 2016 (internal and external load, read together); Halson 2014 (a gap between the two may reveal fatigue).",
            is: "Rannsóknirnar á bak við hana: Gabbett 2016 (innra og ytra álag lesið saman); Halson 2014 (misræmi milli þeirra getur bent til þreytu).",
          },
        ],
      },
    ],
  },

  "indoor-load": {
    title: { en: "How to use Indoor Load Intelligence", is: "Hvernig á að nota Indoor Load" },
    intro: {
      en: "This page exists for one reason: GPS does not work indoors. Rather than show zero, MicroPulse deliberately discards the GPS signals and computes load from the inertial sensors alone (IMU) — Football Movement Profile stride bands, player load and deceleration. It auto-detects indoor sessions and compares each to the player's own indoor baseline (100 = his average). An indoor score is deliberately not comparable to an outdoor one — and the page says so plainly. For an Icelandic club, where much of the year is played indoors, this is not an edge case but the core.",
      is: "Þessi síða er til af einni ástæðu: GPS virkar ekki innanhúss. Í stað þess að sýna núll hendir MicroPulse GPS-merkjunum viljandi og reiknar álagið úr hröðunarmælunum einum (IMU) — Football Movement Profile stride-böndum, player load og hemlun. Kerfið greinir sjálfkrafa innanhússæfingar og ber hverja saman við eigin innanhúss-grunnlínu leikmannsins (100 = hans meðaltal). Innanhússtala er viljandi ekki samanburðarhæf við útitölu — og síðan segir það hreint út. Fyrir íslenskt félag, þar sem stór hluti ársins fer fram inni, er þetta ekki jaðartilfelli heldur kjarninn.",
    },
    videoEmbedUrl: INDOOR_LOAD_VIDEO,
    sections: [
      {
        heading: { en: "Read the page in 30 seconds", is: "Lestu síðuna á 30 sekúndum" },
        body: [
          {
            en: "Start with Team Today for the split. Scan Top Concerns: who needs rest, who is in return-to-play? The heatmap shows who has been in the red repeatedly. For one player, the composite score (100 = his average) gives the answer, and “Ready today?” says what to do. Always remember: 100 is HIS indoor usual — never compared to outdoor.",
            is: "Byrjaðu á Team Today fyrir skiptinguna. Renndu yfir Top Concerns: hver þarf hvíld, hver er í endurkomu? Hitakortið sýnir hverjir hafa verið á rauðu ítrekað. Fyrir einn leikmann gefur samsetta skorið (100 = hans meðaltal) svarið, og „Ready today?“ segir hvað á að gera. Mundu alltaf: 100 er HANS venja innanhúss — aldrei borið saman við úti.",
          },
        ],
      },
      {
        heading: { en: "Why indoor numbers look different", is: "Af hverju líta innanhússtölur öðruvísi út" },
        body: [
          {
            en: "Indoors GPS has no reliable signal, so distance, high-speed running, sprints, top speed and metabolic power are dropped (Brown 2016 also found GPS metabolic power underestimates field-sport movement even outdoors). Load comes from IMU only: FMP stride bands, player load and deceleration. The score is compared to the player's own indoor baseline (100 = average), not to outdoor sessions or the squad. This is not a hidden detail — the honesty box sits at the top of the page. Requires Pro.",
            is: "Innanhúss nær GPS ekki áreiðanlegu merki, svo vegalengd, háhraðahlaupi, sprettum, hámarkshraða og metabolic power er sleppt (Brown 2016 sýndi líka að GPS-metabolic power vanmat orkunotkun í hreyfingum íþróttaleikja jafnvel utandyra). Álagið kemur eingöngu úr IMU: FMP stride-bönd, player load og hemlun. Skorið er borið saman við eigin innanhúss-grunnlínu leikmannsins (100 = meðaltal), ekki við útiæfingar eða hópinn. Þetta er ekki falið smáatriði — heiðarleikareiturinn stendur efst á síðunni. Krefst Pro.",
          },
        ],
      },
      {
        heading: { en: "Team Today + Top Concerns", is: "Team Today + Top Concerns" },
        body: [
          {
            en: "Team Today is one line splitting the squad into ready, lighter session, rest, and injury/return-to-play — the day's five-second read for a hall session. Top Concerns lists who needs attention, each with a status (e.g. “Hamstring — rehab”, “Head/Neck — RTP stage 4/5”, or “trained much harder than usual + decel:intensity imbalance”) and an action badge: Rehab, Return-to-play or Rest. Injury and RTP status is woven straight into the load view.",
            is: "Team Today er ein lína sem skiptir hópnum í klár, léttari æfingu, hvíld og meiðsli/endurkomu — fimm sekúndna lestur dagsins fyrir hallaræfingu. Top Concerns listar þá sem þurfa athygli, hvern með stöðu (t.d. „Hamstring — rehab“, „Head/Neck — RTP stage 4/5“, eða „trained much harder than usual + decel:intensity imbalance“) og aðgerðamerki: Rehab, Return-to-play eða Rest. Meiðsla- og endurkomustaða er fléttuð beint inn í álagssýnina.",
          },
        ],
      },
      {
        heading: { en: "Summary tiles + heatmap", is: "Samantektarflísar + hitakort" },
        body: [
          {
            en: "Five tiles count across the squad: players with data, heavy/spike, typical, light, and indoor sessions in the last 7 days. The 14-day heatmap is a grid of players × days — each cell one session, coloured by composite score (grey Light, blue Below, green Typical, amber Heavy, red Spike), with an inner red border marking an indoor session. In a second you see who has been in the red repeatedly.",
            is: "Fimm flísar telja yfir hópinn: leikmenn með gögn, þung/topp, dæmigerð, létt, og innanhússæfingar síðustu 7 daga. 14-daga hitakortið er rist af leikmönnum × dögum — hver reitur ein æfing, lituð eftir samsettu skori (grátt Light, blátt Below, grænt Typical, gult Heavy, rautt Spike), með rauðri innri línu sem merkir innanhússæfingu. Á sekúndu sérðu hverjir hafa verið á rauðu ítrekað.",
          },
        ],
      },
      {
        heading: { en: "The per-player list + “Ready today?”", is: "Leikmannalistinn + „Ready today?“" },
        body: [
          {
            en: "Each player row: an action badge (Rehab/RTP/Rest), the share of indoor sessions over 28 days, the composite score (100 = his average), ACWR (acute ÷ chronic) and density (d/min), with an injury line showing type, RTP stage and estimated return date. “Ready today?” turns that into an action: a one-word verdict (Rest / lighter / ready), the reason in plain language (“trained much harder than usual yesterday + ACWR 1.32 outside familiar range”), and coach guidance (“No high-intensity work — focus on mobility, recovery, light technical work”). Verdict → why → what to do.",
            is: "Hver leikmannaröð: aðgerðamerki (Rehab/RTP/Rest), hlutfall innanhússæfinga af 28 dögum, samsett skor (100 = hans meðaltal), ACWR (bráða ÷ langtíma) og þéttleiki (d/min), með meiðslalínu sem sýnir tegund, RTP-stig og áætlaðan endurkomudag. „Ready today?“ breytir því í aðgerð: niðurstaða í einu orði (Rest / lighter / ready), ástæðan á mannamáli („trained much harder than usual yesterday + ACWR 1.32 outside familiar range“), og þjálfaraleiðsögn („No high-intensity work — focus on mobility, recovery, light technical work“). Niðurstaða → af hverju → hvað á að gera.",
          },
        ],
      },
      {
        heading: { en: "Composite score + FMP distribution", is: "Samsett skor + FMP dreifing" },
        body: [
          {
            en: "The composite indoor score sets 100 as his own 28-day indoor average — so 143 is 43% above his usual (a spike), never compared to outdoor or the squad. A 14-day trend chart shows indoor vs outdoor, and three columns sit below: the latest session, the personal baseline (28d) and the last 7 days — Player Load, duration, Dynamic High%, HMLD and IMA side by side.",
            is: "Samsetta innanhússskorið setur 100 sem hans eigin 28 daga innanhússmeðaltal — svo 143 er 43% yfir hans venju (topp), aldrei borið saman við úti eða hópinn. 14-daga þróunarlínurit sýnir innanhúss á móti úti, og þrír dálkar sitja neðar: nýjasta æfingin, persónuleg grunnlína (28d) og síðustu 7 dagar — Player Load, tímalengd, Dynamic High%, HMLD og IMA hlið við hlið.",
          },
          {
            en: "The FMP movement distribution shows the shape of the session across six tiers (Very Low → Dynamic High). Lots in the low tiers = calm technical work; more in Dynamic High = an intense session. This Football Movement Profile is the heart of the indoor score.",
            is: "FMP hreyfidreifingin sýnir lögun æfingarinnar í sex þrepum (Very Low → Dynamic High). Mikið í lágum þrepum = róleg tæknivinna; meira í Dynamic High = snörp æfing. Þessi Football Movement Profile er hjartað í innanhússkorinu.",
          },
        ],
      },
    ],
  },

  "decel-intelligence": {
    title: { en: "How to use Decel Intelligence", is: "Hvernig á að nota Decel Intelligence" },
    intro: {
      en: "This page is really two engines under one roof. The top — Stride Intelligence (IMA Free Running) — is a biomechanical view of the run: cadence, stride length in long continuous runs, asymmetry and sprint exposure (from GPS). The lower half — Decel Intelligence proper (MicroPulse's module, built on McBurnie 2022) — scores the cost of braking and cutting, which running distance does not show: hard braking puts high load on the quads and may raise knee (ACL) load. Player Load ACWR sits between them.",
      is: "Þessi síða er í raun tvær vélar undir sama þaki. Efri hlutinn — Stride Intelligence (IMA Free Running) — er líffræðileg sýn á hlaupið: skreftíðni, skreflengd í löngum hlaupum, ósamhverfa og sprettálag (úr GPS). Neðri hlutinn — Decel Intelligence sjálf (eining MicroPulse, byggð á McBurnie 2022) — metur kostnaðinn við að hemla og snúa, sem hlaupavegalengd sýnir ekki: hörð hemlun leggur mikið álag á framanlæri og gæti aukið álag á krossband. Player Load ACWR situr á milli þeirra.",
    },
    videoEmbedUrl: DECEL_VIDEO,
    sections: [
      {
        heading: { en: "Read the page in 30 seconds", is: "Lestu síðuna á 30 sekúndum" },
        body: [
          {
            en: "Start with Decel:Sprint coupling (STEN) — McBurnie's primary metric, braking against GPS sprint efforts on outdoor days. Above 3.5? You're fine. Then Underload: is anyone under 50% of match demand? They're under-prepared for match braking. Finally the high-intensity CoD asymmetry: is it over 15%? Only then is it worth a look. Everything else on the page is context behind those three questions.",
            is: "Byrjaðu á Decel:Sprint coupling (STEN) — aðalmælikvarða McBurnie, hemlun á móti GPS-sprettum á útidögum. Yfir 3,5? Þá ertu í lagi. Kíktu svo á Underload: er einhver undir 50% af leikkröfu? Þeir eru vanbúnir fyrir hemlanir leiks. Loks á há-ákefðar CoD-ósamhverfuna: er hún yfir 15%? Aðeins þá er hún þess virði að skoða. Allt annað á síðunni er samhengi á bak við þessar þrjár spurningar.",
          },
        ],
      },
      {
        heading: { en: "Why a hard decel is a high-cost event (Sideris et al. 2026)", is: "Af hverju hörð hemlun er dýr (Sideris et al. 2026)" },
        body: [
          {
            en: "A maximal deceleration isn't one brake — it's spread across several foot contacts. The final plant removes the most speed, but the earlier, faster contacts absorb the most energy and carry the highest braking power (energy scales with speed²). The joint doing the work also shifts: the early contacts are knee-dominant, the final plant hip-dominant, the ankle small throughout. That's the mechanistic 'why' behind the braking-load score — and why re-introducing maximal decelerations late in a return-to-training block is a progressive knee-then-hip loading step. (Lab study, n=4 — mechanism only; the pods measure whole-event decel magnitude, not contact-level joint work, so this is context, never a per-player number or injury claim.)",
            is: "Hámarks-hemlun er ekki ein bremsa — hún dreifist á nokkrar fótsnertingar. Lokaskrefið tekur mestan hraða af, en fyrri, hraðari snertingarnar gleypa mesta orku og bera hæsta hemlunaraflið (orka vex með hraða²). Liðurinn sem vinnur verkið færist líka til: fyrri snertingar eru hné-drifnar, lokaskrefið mjaðma-drifið, ökklinn lítill allan tímann. Það er líffræðilega „af hverju“ á bak við hemlunarálags-skorið — og af hverju það að innleiða hámarks-hemlanir seint í return-to-training er stigvaxandi hné-svo-mjöðm álagsskref. (Rannsóknarstofu-rannsókn, n=4 — aðeins vélbúnaður; pod-arnir mæla heildar-hemlunarstærð, ekki lið-vinnu per snertingu, svo þetta er samhengi, aldrei tala per leikmann eða meiðsla-fullyrðing.)",
          },
        ],
      },
      {
        heading: { en: "Stride Intelligence — the four baseline cards", is: "Stride Intelligence — grunnlínukortin fjögur" },
        body: [
          {
            en: "With no session today, these compare the player to himself over a 28-day personal baseline and refresh as soon as the next training uploads: Cadence (how fast the feet turn over — a drop is often the first fatigue sign), Stride length in long continuous runs of 18 s or more (shorter strides in the same kind of sustained running can be an early fatigue sign), L/R asymmetry (a baseline card — a high number alone is not an alarm), and GPS-IMA decoupling (when he runs similar distances but the legs do more — hidden fatigue).",
            is: "Þegar engin æfing er í dag bera þessi kort leikmanninn saman við sjálfan sig á 28-daga persónulegri grunnlínu og uppfærast um leið og næsta æfing er hlaðin inn: Skreftíðni (hversu ört fæturnir stíga — lækkun er oft fyrsta þreytumerki), Skreflengd í löngum samfelldum hlaupum, 18 sek eða lengri (styttri skref í sams konar samfelldu hlaupi geta verið snemmbúið þreytumerki), L/R ósamhverfa (grunnlínukort — há tala ein og sér er ekki viðvörun) og GPS-IMA aftenging (þegar hann hleypur svipað en fæturnir vinna meira — falin þreyta).",
          },
        ],
      },
      {
        heading: { en: "Change-of-direction asymmetry", is: "Stefnubreytinga-ósamhverfa" },
        body: [
          {
            en: "Split into three intensity tiers, because asymmetry in hard actions matters more than in easy ones. MicroPulse flags only the high-intensity tier (its own lines: 9% watch · 15% concern · 18% high). Medium-intensity asymmetry is often just a positional habit; low-intensity is rarely interesting. The card states its own limit: >15% is a commonly-flagged imbalance not a validated predictor — asymmetry–injury evidence is weak (Helme 2021) and comes from strength and jump tests, not GPS turn counts.",
            is: "Skipt í þrjú ákefðarþrep, því ósamhverfa í hörðum hreyfingum skiptir meira máli en í rólegum. MicroPulse flaggar aðeins há-ákefðar þrepið (eigin línur: 9% fylgjast með · 15% áhyggjur · 18% hátt). Meðalákefðar ósamhverfa er oft bara stöðuvenja; lág-ákefðar er sjaldnast áhugaverð. Kortið segir sín eigin mörk: >15% er algengt flögg en ekki staðfestur forspárþáttur — tengsl ósamhverfu og meiðsla eru veikt studd (Helme 2021) og koma úr styrk- og stökkprófum, ekki GPS-snúningum.",
          },
        ],
      },
      {
        heading: { en: "Sprint exposure & Player Load ACWR", is: "Sprettálag & Player Load ACWR" },
        body: [
          {
            en: "Sprint exposure compares the week's GPS sprint metres and sprint efforts in training to his match-day average — roughly 100% means the week is on par with match demand. It needs GPS, so indoor or no-GPS days show “no sprint reading” rather than a guess. Malone 2018 (observational, one soccer squad): moderate weekly sprint distance went with fewer leg injuries than too little, and large week-to-week jumps went with more. Player Load ACWR is acute (7-day) over chronic (28-day) load; 0.8–1.3 is steady, over 1.5 is a spike. The card labels it itself: a reference, not a predictor (contested since Impellizzeri 2020).",
            is: "Sprettálag ber GPS-sprettmetra og sprettátök vikunnar á æfingum saman við leikdagsmeðaltal hans — um 100% þýðir að vikan er á pari við leikkröfu. Það krefst GPS, svo innanhúss- eða GPS-lausir dagar sýna „enginn sprettlestur“ í stað ágiskunar. Malone 2018 (athugunarrannsókn, einn knattspyrnuhópur): hóflegri vikulegri sprett-vegalengd fylgdu færri fótameiðsli en of lítilli, og stór stökk milli vikna fylgdu fleiri. Player Load ACWR er bráðaálag (7 daga) deilt með langtímaálagi (28 daga); 0,8–1,3 er stöðugt, yfir 1,5 er toppur. Kortið merkir það sjálft: viðmið, ekki forspá (umdeilt frá Impellizzeri 2020).",
          },
        ],
      },
      {
        heading: { en: "The six decel dimensions (MicroPulse's split, built on McBurnie 2022)", is: "Decel-víddirnar sex (skipting MicroPulse, byggð á McBurnie 2022)" },
        body: [
          {
            en: "Each has its own threshold (MicroPulse's lines, not from a paper), shown on screen. Overload — 28-day braking count vs baseline (red if over 1.5× expected). Underload — 7-day braking vs match demand (red under 50%: under-prepared). Decel:Accel coupling — braking-to-accelerating balance (healthy 0.8–1.2). Decel:Sprint coupling — MicroPulse's main risk read, braking vs strides in the longest continuous runs (≥24 s — run length, not speed) on a 1–10 STEN scale (red ≤ 2.5, watch ≤ 3.5). Exposure concentration — share of load on the single heaviest day (red over 30%). Sharp cut load — 7- vs 28-day count of sharp 70–90° cuts, where, in a lab study, the 90° cut gave the highest knee loads (Dos'Santos 2021b).",
            is: "Hver hefur sinn eigin þröskuld (línur MicroPulse, ekki úr rannsókn), sýnilegan á skjánum. Overload — 28-daga hemlunarfjöldi á móti grunnlínu (rautt ef yfir 1,5× vænt). Underload — 7-daga hemlun á móti leikkröfu (rautt undir 50%: vanbúinn). Decel:Accel coupling — jafnvægi hemlunar og hröðunar (heilbrigt 0,8–1,2). Decel:Sprint coupling — helsti áhættulestur MicroPulse, hemlun á móti skrefum í lengstu samfelldu hlaupunum (≥24 sek — lengd hlaups, ekki hraði) á 1–10 STEN kvarða (rautt ≤ 2,5, fylgjast með ≤ 3,5). Exposure concentration — hlutfall álags á þyngsta einstaka daginn (rautt yfir 30%). Sharp cut load — 7- á móti 28-daga fjölda snarpra 70–90° skurða, þar sem 90° snúningur gaf mesta hnéálagið í tilraunastofurannsókn (Dos'Santos 2021b).",
          },
        ],
      },
      {
        heading: { en: "The per-player rows", is: "Leikmannaraðirnar" },
        body: [
          {
            en: "At the bottom each player gets one row: a plain-language sentence (e.g. “recent braking < 50% of match demand — under-prepared”) and seven chips. The first six map straight to the dimensions above; the seventh, MPE Recovery, is the action — a button to assign recovery when a player is flagged. Green = fine, amber = watch, red = flagged.",
            is: "Neðst fær hver leikmaður eina röð: setningu á mannamáli (t.d. „nýleg hemlun < 50% af leikkröfu — vanbúinn“) og sjö merki. Fyrstu sex svara beint til víddanna að ofan; sjöunda, MPE Recovery, er aðgerðin — hnappur til að úthluta endurheimt þegar leikmaður er flaggaður. Grænt = í lagi, gult = fylgjast með, rautt = flaggað.",
          },
          {
            en: "Remember the honesty the page shows itself: ACWR is a “reference, not a predictor” and asymmetry is a “risk factor, not a validated predictor.” These numbers tell you where to look — they do not make the decision for you.",
            is: "Mundu heiðarleikann sem síðan sýnir sjálf: ACWR er „viðmið, ekki forspá“ og ósamhverfa er „áhættuþáttur, ekki staðfestur forspárþáttur“. Þessar tölur segja þér hvar á að horfa — þær taka ekki ákvörðunina fyrir þig.",
          },
        ],
      },
    ],
  },
  "ima-intelligence": {
    title: { en: "How to use IMA Intelligence", is: "Hvernig á að nota IMA Intelligence" },
    intro: {
      en: "IMA stands for inertial movement — accelerations, decelerations and changes of direction measured by the Catapult pod itself, independent of GPS, so it works indoors. Where the Load page asks “how much?”, this page asks “how did he move?” — a biomechanical view of a training day, everything compared to the player himself.",
      is: "IMA stendur fyrir inertial movement — hröðun, hemlun og stefnubreytingar mældar af Catapult-einingunni sjálfri, óháð GPS, svo þetta virkar innanhúss. Þar sem álag-síðan spyr „hversu mikið?“ spyr þessi síða „hvernig hreyfði hann sig?“ — líffræðileg sýn á æfingadag, allt borið saman við leikmanninn sjálfan.",
    },
    videoEmbedUrl: IMA_VIDEO,
    sections: [
      {
        heading: { en: "Read the page in 30 seconds", is: "Lestu síðuna á 30 sekúndum" },
        body: [
          {
            en: "Start with the weekly dial — are we above or below target, and where will the week land? Scan the movement verdict: who moved above their own usual? Session Shape tells you instantly whether the day was light or intense. Check high-CoD asymmetry (over 15% is worth a look) and finally stride length: is anyone pushing less? That's the hidden fatigue.",
            is: "Byrjaðu á vikumælinum — erum við yfir eða undir markmiði, og hvar endar vikan? Renndu yfir hreyfi-niðurstöðuna: hver hreyfði sig umfram sína venju? Session Shape segir strax hvort dagurinn var léttur eða snarpur. Athugaðu há-CoD ósamhverfu (yfir 15% = vert að skoða) og loks skreflengd: er einhver farinn að ýta minna? Það er falda þreytan.",
          },
        ],
      },
      {
        heading: { en: "Weekly IMA Load — the projection dial", is: "Weekly IMA Load — prójekt-mælirinn" },
        body: [
          {
            en: "The week's cumulative IMA load versus a typical week (from 8 historical weeks). The dial shows where the squad is now (Current), what's typical, and where the week will land if the current rate continues (Projected). “Day 4 of 7” tells you where in the week you are — it's a course-correction dial, visible mid-week while you can still change the plan.",
            is: "Uppsafnað IMA-álag vikunnar borið saman við dæmigerða viku (byggt á 8 sögulegum vikum). Mælirinn sýnir hvar hópurinn stendur núna (Current), hvað er dæmigert (Typical) og hvar vikan endar ef haldið er áfram á sama hraða (Projected). „Day 4 of 7“ segir hvar í vikunni þú ert — þetta er course-correction mælir, sést á miðvikudegi meðan enn má breyta.",
          },
          {
            en: "Eight sub-type cards break the week down by movement type: acceleration, deceleration, changes of direction (CoD) and strides in long continuous runs (18 s or more). So you see not just WHETHER the week is heavy but WHY — whether it's braking or change-of-direction piling up.",
            is: "Átta undirtegundakort brjóta vikuna niður eftir hreyfitegund: hröðun, hemlun, stefnubreytingar (CoD) og skref í löngum samfelldum hlaupum (18 sek eða lengri). Þannig sérðu ekki bara HVORT vikan er þung heldur AF HVERJU — er það hemlun eða stefnubreytingar sem safnast upp.",
          },
        ],
      },
      {
        heading: { en: "Movement Intelligence — the verdict", is: "Movement Intelligence — niðurstaðan" },
        body: [
          {
            en: "One plain-language sentence naming the players who moved well above their own usual today — not a squad average (e.g. “4 players ran well above their own usual today”). Chips show “player · X% of usual”. Confidence states how many were compared to their own norm. It's a personal comparison and it works indoors.",
            is: "Ein setning á mannamáli sem nefnir þá leikmenn sem hreyfðu sig langt umfram sína eigin venju í dag — ekki hópmeðaltal (t.d. „4 players ran well above their own usual today“). Merkin sýna „leikmaður · X% af venju“. Öryggið segir hversu margir voru bornir saman við sína eigin norm. Þetta er persónulegur samanburður og virkar innanhúss.",
          },
        ],
      },
      {
        heading: { en: "Session Shape — the shape of the session", is: "Session Shape — lögun æfingarinnar" },
        body: [
          {
            en: "One word for the shape of the day (Recovery / short / full) plus four tiles: total strides, strides in long continuous runs (18 s or more) and their share, L/R CoD balance at high intensity, and how many are flagged on high-CoD asymmetry (e.g. 8/19). CoD splits into three intensity tiers — MicroPulse flags only the “High (injury-relevant)” tier; that label is MicroPulse's, not a tested injury link (Helme 2021). The run-length distribution (short bursts <12 s / medium runs 12–24 s / longest runs ≥24 s) shows the shape: mostly short bursts = typical football play; more long runs = more sustained, tempo-style running. These bands measure how long each run lasted, not speed — they are not sprinting.",
            is: "Eitt orð um lögun dagsins (Recovery / short / full) auk fjögurra flísa: heildarskref, skref í löngum samfelldum hlaupum (18 sek eða lengri) og hlutfall þeirra, L/R CoD balance í háákefð, og fjöldi flaggaðra á há-CoD ósamhverfu (t.d. 8/19). CoD skiptist í þrjú ákefðarþrep — MicroPulse flaggar aðeins „High (injury-relevant)“ þrepið; merkið er MicroPulse, ekki prófuð tengsl við meiðsli (Helme 2021). Dreifingin eftir lengd hlaupa (stutt hlaup <12 sek / meðallöng hlaup 12–24 sek / lengstu hlaupin ≥24 sek) sýnir lögunina: mest stutt hlaup = dæmigerður fótboltaleikur; fleiri löng hlaup = meira samfellt, tempó-hlaup. Böndin mæla hve lengi hvert hlaup stóð, ekki hraða — þetta eru ekki sprettir.",
          },
        ],
      },
      {
        heading: { en: "Free Running Distance & Stride Length", is: "Free Running Distance & Skreflengd" },
        body: [
          {
            en: "IMA Free Running Distance is the distance (m) covered in long continuous runs of 18 s or more, split by run length (18–24 s and 24 s or more), with a total and ACWR (acute 7d ÷ chronic 28d). “Building” means load is accruing within safe bounds; a number like 0.52 shows a player well below his own norm (Gabbett).",
            is: "IMA Free Running Distance er vegalengdin (m) í löngum samfelldum hlaupum, 18 sek eða lengri, sundurliðuð eftir lengd hlaups (18–24 sek og 24 sek eða lengur), með heild og ACWR (bráða 7d ÷ langtíma 28d). „Building“ þýðir að álagið er að byggjast upp innan öruggra marka; tala eins og 0,52 sýnir leikmann langt undir sinni venju (Gabbett).",
          },
          {
            en: "Stride Length is the cleverest signal on the page. Under fatigue a player keeps his stride frequency but the stride shortens — he pushes less though the legs turn over as fast. Neither GPS distance nor cadence alone sees this; the ratio (distance ÷ strides in long continuous runs of 18 s or more) does. Compared to his own matches/big sessions and flagged if it deviates by more than 2.5 standard deviations — hidden fatigue that output numbers miss.",
            is: "Skreflengd er snjallasta merkið á síðunni. Undir þreytu heldur leikmaður skreftíðninni en skreflengdin styttist — hann ýtir minna þótt fæturnir stígi jafn ört. Hvorki GPS-vegalengd né skreftíðni ein sér sér þetta; hlutfallið (vegalengd ÷ skref í löngum samfelldum hlaupum, 18 sek eða lengri) gerir það. Borið saman við hans eigin leiki/stórar æfingar og flaggað ef það víkur meira en 2,5 staðalfrávik — falin þreyta sem output-tölur missa af.",
          },
        ],
      },
      {
        heading: { en: "Per-player breakdown", is: "Leikmannataflan" },
        body: [
          {
            en: "One row per player: total strides, the split by run length (short bursts <12 s / medium 12–24 s / longest ≥24 s), strides in long runs (18 s or more), the ratio to his own baseline (vs baseline %), and high-intensity CoD L/R with asymmetry-%. Each player expands to a full CoD breakdown (Low/Medium/High). The point of the whole page: “how” rather than “how much” — all compared to the player himself, and it works indoors where GPS does not.",
            is: "Ein röð á leikmann: heildarskref, skipting eftir lengd hlaupa (stutt hlaup <12 sek / meðallöng 12–24 sek / lengstu ≥24 sek), skref í löngum hlaupum (18 sek eða lengri), hlutfall gagnvart sinni grunnlínu (vs baseline %), og há-ákefðar CoD L/R með ósamhverfu-%. Hægt að opna hvern leikmann til að sjá fulla CoD-sundurliðun (Low/Medium/High). Kjarni síðunnar: „hvernig“ frekar en „hversu mikið“ — allt borið saman við leikmanninn sjálfan, og virkar innanhúss þar sem GPS gerir það ekki.",
          },
        ],
      },
    ],
  },

  "weekly-ima": {
    title: { en: "How to read Weekly IMA Load", is: "Hvernig á að lesa Vikulegt IMA-álag" },
    videoEmbedUrl: WEEKLY_IMA_VIDEO,
    intro: {
      en: "This dial answers one question mid-week: at the rate the squad is training, where will the week land? It tracks IMA (driver) load — the accelerations, decelerations and changes of direction the pod measures itself, so it works indoors — and adds it up as the week runs. It is a course-correction tool, not a report card: you read it on day 3 or 4 while you can still change tomorrow, not on Sunday when the week is already spent.",
      is: "Þessi mælir svarar einni spurningu í miðri viku: á þeim hraða sem hópurinn æfir, hvar endar vikan? Hann fylgist með IMA (driver) álagi — hröðun, hemlun og stefnubreytingum sem einingin mælir sjálf, svo það virkar innanhúss — og leggur það saman eftir því sem vikan líður. Þetta er course-correction verkfæri, ekki einkunnaspjald: þú lest það á degi 3 eða 4 meðan þú getur enn breytt morgundeginum, ekki á sunnudegi þegar vikan er þegar búin.",
    },
    sections: [
      {
        heading: { en: "The 5-second read", is: "5-sekúndna lesturinn" },
        body: [
          {
            en: "The big percentage is where the week is heading, not where it is right now. It compares the Projected week — today's total carried forward at the current rate — against a typical week for this squad. Green means the week is landing on par with normal; blue means it's tracking light; amber and red mean it's building toward more than usual. One glance tells you whether to hold the plan or ease off.",
            is: "Stóra prósentan er hvert vikan stefnir, ekki hvar hún er núna. Hún ber Projected vikuna — dagsins heild framreiknuð á núverandi hraða — saman við dæmigerða viku fyrir þennan hóp. Grænt þýðir að vikan endar á pari við venjulegt; blátt þýðir að hún stefnir létt; gult og rautt þýða að hún er að byggjast upp í meira en venjulega. Eitt augnakast segir þér hvort halda eigi planinu eða draga úr.",
          },
        ],
      },
      {
        heading: { en: "Current, Typical, Projected", is: "Current, Typical, Projected" },
        body: [
          {
            en: "Three numbers sit under the dial. Current is what the squad has actually banked so far this week. Typical is what a normal week totals for this squad, drawn from its own recent history — never a generic target. Projected is Current carried forward at the present rate to Sunday. The gap between Projected and Typical is the whole message: if Projected already sits well above Typical on day 4, the back half of the week needs to come down.",
            is: "Þrjár tölur sitja undir mælinum. Current er það sem hópurinn hefur raunverulega safnað það sem af er vikunni. Typical er það sem venjuleg vika telur fyrir þennan hóp, byggt á hans eigin nýlegu sögu — aldrei almennt markmið. Projected er Current framreiknað á núverandi hraða til sunnudags. Bilið milli Projected og Typical er allur boðskapurinn: ef Projected situr þegar vel yfir Typical á degi 4 þarf seinni hluti vikunnar að lækka.",
          },
        ],
      },
      {
        heading: { en: "“Day 4 of 7” — why timing matters", is: "„Day 4 of 7“ — af hverju tímasetning skiptir máli" },
        body: [
          {
            en: "The day counter and the week-progress bar tell you how far through the week the projection is reading from. Early on — day 1 or 2 — a projection rests on little, so treat it as a loose direction. By mid-week it firms up and becomes something to act on. That is the point of the dial: it lets you catch a heavy week while there are still sessions left to adjust, rather than confirming it after the fact.",
            is: "Dagateljarinn og vikuframvindu-stikan segja þér hversu langt inn í vikuna prójektið les frá. Snemma — dagur 1 eða 2 — hvílir prójekt á litlu, svo taktu því sem lauslegri stefnu. Um miðja viku styrkist það og verður eitthvað til að bregðast við. Það er tilgangur mælisins: hann leyfir þér að grípa þunga viku meðan enn eru æfingar eftir til að stilla, frekar en að staðfesta hana eftir á.",
          },
        ],
      },
      {
        heading: { en: "The sub-type cards — why, not just whether", is: "Undirtegundakortin — af hverju, ekki bara hvort" },
        body: [
          {
            en: "Below the dial the week breaks down by movement type: total IMA, acceleration, deceleration, changes of direction, and strides in long continuous runs (18 s or more). Each is its own mini-dial against its own typical. So you don't just see that the week is heavy — you see what is driving it. If deceleration and CoD are the ones spiking while running strides sit normal, you cut the cutting and braking drills, not the running.",
            is: "Undir mælinum brotnar vikan niður eftir hreyfitegund: heildar-IMA, hröðun, hemlun, stefnubreytingar, og skref í löngum samfelldum hlaupum (18 sek eða lengri). Hvert er sinn eigin smá-mælir gagnvart sinni eigin venju. Þannig sérðu ekki bara að vikan sé þung — þú sérð hvað keyrir hana. Ef hemlun og CoD eru það sem toppar meðan hlaupaskref sitja eðlileg, sleppirðu klippi- og hemlunaræfingum, ekki hlaupinu.",
          },
        ],
      },
      {
        heading: { en: "Team vs Player, and the honest limits", is: "Lið vs Leikmaður, og heiðarlegu mörkin" },
        body: [
          {
            en: "The toggle at the top switches the whole dial between the squad total and one player against his own history — useful when a single name is the one carrying the week. Hold two caveats: the projection assumes the current rate holds, so a planned recovery day or a hard session bends where it actually lands; and everything is compared to this squad's (or this player's) own baseline, never a generic norm. A blank is “—” (no pod worn, or a lower Catapult tier), never 0.",
            is: "Rofinn efst skiptir öllum mælinum milli hópheildar og eins leikmanns gagnvart hans eigin sögu — gagnlegt þegar eitt nafn er það sem ber vikuna. Haltu tveimur fyrirvörum: prójektið gerir ráð fyrir að núverandi hraði haldi, svo áætlaður endurheimtardagur eða snörp æfing beygja hvar það raunverulega endar; og allt er borið saman við þessa hóps (eða þessa leikmanns) eigin grunnlínu, aldrei almennt viðmið. Auður reitur er „—“ (enginn pod borinn, eða lægri Catapult-pakki), aldrei 0.",
          },
        ],
      },
    ],
  },

  "ima-free-running": {
    title: { en: "How to read long runs", is: "Hvernig á að lesa löng hlaup" },
    videoEmbedUrl: IMA_FREE_RUNNING_VIDEO,
    intro: {
      en: "This card is about long, continuous running: every run of 18 seconds or more without a break. The pod sorts each run by how long it lasted, not how fast it was, into bands (Catapult's IMA Free Running bands). The band edges are set in OpenField; Breiðablik changed them on 9 Nov 2026 to 0–2.5–5–8–12–18–24–30 s, so long runs (18 s or more) now show as 18–24 s, 24–30 s and 30 s or more (older sessions keep their old split: 18–21, 21–24, 24–27, 27+ s). For each band the card shows the four numbers OpenField reports side by side: how many runs, how much time, how much distance and how many strides. It answers “how much sustained running did he do, and how close is that to a match?”. It does not measure speed: sprinting comes from GPS.",
      is: "Þetta spjald fjallar um löng, samfelld hlaup: öll hlaup sem stóðu 18 sekúndur eða lengur án hlés. Einingin flokkar hvert hlaup eftir því hve lengi það stóð, ekki hve hratt það var, í bönd (IMA Free Running bönd hjá Catapult). Mörk bandanna eru stillt í OpenField; Breiðablik breytti þeim 9. nóv 2026 í 0–2,5–5–8–12–18–24–30 sek, svo löng hlaup (18 sek eða lengri) birtast nú sem 18–24 sek, 24–30 sek og 30 sek eða lengur (eldri æfingar halda gömlu skiptingunni: 18–21, 21–24, 24–27, 27+ sek). Fyrir hvert band sýnir spjaldið tölurnar fjórar sem OpenField gefur, hlið við hlið: fjölda hlaupa, tíma, vegalengd og skref. Það svarar „hversu mikið samfellt hlaup tók hann, og hve nálægt leik er það?“. Það mælir ekki hraða: sprettir koma úr GPS.",
    },
    sections: [
      {
        heading: { en: "The 5-second read", is: "5-sekúndna lesturinn" },
        body: [
          {
            en: "Read the bold line: how many long runs each player did today, how many of them were at match pace (11 km/h or faster), and the same two numbers in his match. In training most long runs are jogs, warm-up laps and jogging back between drills, so the match-pace number is the one that says how much real running he did. The lines under it explain match pace and give the time, the average run length and how stride length in training compares to a match.",
            is: "Lestu feitletruðu línuna: hve mörg löng hlaup hver leikmaður tók í dag, hve mörg þeirra voru á leikhraða (11 km/klst eða hraðar), og sömu tvær tölur í hans leik. Á æfingu eru flest löng hlaup skokk, upphitunarhringir og skokk til baka milli æfinga, svo talan á leikhraða er sú sem segir hve mikið alvöru hlaup hann tók. Línurnar undir henni útskýra leikhraða og gefa tímann, meðallengd hlaups og hvernig skreflengd á æfingum ber saman við leik.",
          },
        ],
      },
      {
        heading: { en: "The band table: runs, time, distance, strides", is: "Bandtaflan: hlaup, tími, vegalengd, skref" },
        body: [
          {
            en: "Each row is one band, and the columns are the four OpenField variables: Runs (Event Count), Time (Total Duration), Distance (Total Distance) and Strides (Stride Count). Avg run is time ÷ runs, and it should land inside the band, e.g. around 20–21 s in the 18–24 s row; that check is how you know these really are time bands. If it lands outside, the number turns amber and the card warns that the club's band settings may differ. In a match the speed is much the same in every row, about 12 km/h; in training the longest row is mostly jogging at about 9 km/h. The bottom line adds all the long-run bands up.",
            is: "Hver lína er eitt band og dálkarnir eru breyturnar fjórar úr OpenField: Hlaup (Event Count), Tími (Total Duration), Vegalengd (Total Distance) og Skref (Stride Count). Meðalhlaup er tími ÷ hlaup og á að lenda innan bandsins, t.d. um 20–21 sek í 18–24 sek línunni; á því sérðu að þetta eru í raun tímabönd. Ef það lendir utan verður talan amber og spjaldið varar við að bandastillingar liðsins geti verið aðrar. Í leik er hraðinn svipaður í öllum línum, um 12 km/klst; á æfingu er lengsta línan að mestu skokk á um 9 km/klst. Neðsta línan leggur öll löngu-hlaupa-böndin saman.",
          },
        ],
      },
      {
        heading: { en: "Indoors and GPS", is: "Innanhúss og GPS" },
        body: [
          {
            en: "Runs, time and strides come from the pod's motion sensor, so they read indoors too. Distance and metres per stride need GPS; indoors they show “—”, never a zero that would drag the totals down. When only some players had GPS, the note under the table says how many the distance covers, and metres per stride is taken over those same players.",
            is: "Hlaup, tími og skref koma úr hreyfiskynjara einingarinnar, svo þau mælast líka innanhúss. Vegalengd og metrar á skref þurfa GPS; innanhúss sýna þau „—“, aldrei núll sem drægi heildina niður. Þegar aðeins hluti leikmanna var með GPS segir nótan undir töflunni hve marga vegalengdin nær yfir, og metrar á skref eru reiknaðir yfir sömu leikmenn.",
          },
        ],
      },
      {
        heading: { en: "Where the bands come from", is: "Hvaðan böndin koma" },
        body: [
          {
            en: "Catapult confirmed it in writing (Nov 2026): IMA Free Running, which Catapult also calls Cadence, looks for a steady rhythm between peaks in the pod's PlayerLoad (that is, regular strides) and counts each unbroken stretch as one run. Each run is then put in a band by its length in seconds, not by speed. The band limits are set in OpenField under Settings → Bands and Catapult applies them when a session is processed; Breiðablik changed them on 9 Nov 2026 from 0–8–12–15–18–21–24–27 s to 0–2.5–5–8–12–18–24–30 s. MicroPulse reads every session with the limits it was recorded with, and long runs always means 18 s or more. If a player's pod is on Catapult's default 3-band setting (0–2.5–5 s and over), there is no 18 s limit, so his long runs show as “no reading”, never as 0; the card names him until his setting is fixed in OpenField. Stride rate is strides per minute from the vertical accelerometer. For speed and sprinting, use the GPS velocity bands instead.",
            is: "Catapult staðfesti þetta skriflega (nóv. 2026): IMA Free Running, sem Catapult kallar líka Cadence, leitar að jöfnum takti milli toppa í PlayerLoad einingarinnar (þ.e. reglulegum skrefum) og telur hvern óslitinn kafla sem eitt hlaup. Hvert hlaup fer svo í band eftir lengd í sekúndum, ekki hraða. Mörk bandanna eru stillt í OpenField undir Settings → Bands og Catapult beitir þeim þegar æfing er unnin; Breiðablik breytti þeim 9. nóv 2026 úr 0–8–12–15–18–21–24–27 sek í 0–2,5–5–8–12–18–24–30 sek. MicroPulse les hverja æfingu með þeim mörkum sem giltu þá, og löng hlaup þýða alltaf 18 sek eða lengri. Ef eining leikmanns er á sjálfgefnu 3-banda stillingu Catapult (0–2,5–5 sek og yfir) eru engin 18 sek mörk, svo löng hlaup hans birtast sem „engin mæling“, aldrei 0; spjaldið nefnir hann þar til stillingin er löguð í OpenField. Skreftíðni er skref á mínútu úr lóðrétta hröðunarmælinum. Fyrir hraða og spretti eru GPS-hraðaböndin rétta mælingin.",
          },
        ],
      },
      {
        heading: { en: "Players, and match pace", is: "Leikmenn, og leikhraði" },
        body: [
          {
            en: "“Show players” lists each player against his own near-full matches; click a name to open his own band table. “At match pace” is how many of his long runs averaged 11 km/h or faster, the slowest tenth of the team's own match long runs, and the column next to it is that count as a share of his match. Pace needs GPS, so indoors it shows “—”. There is no spike badge any more: on all long runs it flagged jog days, and at match pace almost all the running comes from matches, so a 7-day against 28-day ratio just follows his match minutes. Everything here is descriptive and never changes the readiness colour.",
            is: "„Sýna leikmenn“ sýnir hvern leikmann á móti eigin næstum-heilum leikjum; smelltu á nafn til að opna hans eigin bandtöflu. „Á leikhraða“ er hve mörg löng hlaup hans voru að meðaltali 11 km/klst eða hraðar, hægasti tíundi hluti langra hlaupa liðsins í leikjum, og dálkurinn við hliðina er sá fjöldi sem hlutfall af hans leik. Hraði þarf GPS, svo innanhúss stendur „—“. Spike-merkið er farið: á öllum löngum hlaupum flaggaði það skokkdaga, og á leikhraða kemur nær allt hlaupið úr leikjum, svo 7 daga á móti 28 daga hlutfall eltir bara leikmínútur hans. Allt hér er lýsandi og breytir aldrei readiness-litnum.",
          },
        ],
      },
    ],
  },

  "stride-length": {
    title: { en: "How to read Stride length", is: "Hvernig á að lesa Skreflengd" },
    videoEmbedUrl: STRIDE_LENGTH_VIDEO,
    intro: {
      en: "This is the cleverest signal on the page, and it asks one question: is he still pushing, or just turning his legs over? Under fatigue a player keeps his stride frequency — the legs turn over as fast as ever — but each stride gets shorter, so he covers less ground per step. Neither GPS distance nor cadence alone catches that; the ratio of the two does. Each player is measured against his OWN matches and big sessions, and flagged only on a real departure (2.5 standard deviations).",
      is: "Þetta er snjallasta merkið á síðunni, og það spyr einnar spurningar: er hann enn að ýta, eða bara að snúa fótunum? Undir þreytu heldur leikmaður skreftíðninni — fæturnir snúast jafn hratt og áður — en hvert skref styttist, svo hann kemst styttra á hverju skrefi. Hvorki GPS-vegalengd né skreftíðni ein sér nær því; hlutfall þeirra tveggja gerir það. Hver leikmaður er mældur gagnvart sínum EIGIN leikjum og stórum æfingum, og flaggaður aðeins við raunverulegt frávik (2,5 staðalfrávik).",
    },
    sections: [
      {
        heading: { en: "The 5-second read", is: "5-sekúndna lesturinn" },
        body: [
          {
            en: "If anyone is striding shorter than usual, a red banner names them at the top with the plain warning — pushing less though the legs turn over as fast. Below, each player gets one row: a coloured dot, his name, the verdict (shorter / normal / longer), and his stride length today versus his usual (e.g. “2.06 m vs 2.38 m”). Green is normal, so most rows are green and you don't linger; you're scanning for the flagged ones.",
            is: "Ef einhver stígur styttri skref en venjulega nefnir rauður borði hann efst með einfaldri viðvörun — ýtir minna þótt fæturnir snúist jafn hratt. Fyrir neðan fær hver leikmaður eina línu: litaðan punkt, nafnið, dóminn (styttri / eðlileg / lengri), og skreflengd hans í dag á móti hans venju (t.d. „2,06 m á móti 2,38 m“). Grænt er eðlilegt, svo flestar línur eru grænar og þú stoppar ekki; þú ert að leita að þeim flögguðu.",
          },
        ],
      },
      {
        heading: { en: "Shorter, normal or longer — and why it matters", is: "Styttri, eðlileg eða lengri — og af hverju það skiptir máli" },
        body: [
          {
            en: "Shorter than his usual is the one to notice: at the same cadence, a shorter stride means less force into the ground — often an early fatigue sign the output numbers miss, because he can still run the same distance while pushing less. Longer than usual is usually a good sign (more ground per stride) but worth a glance if it's sudden. Normal means he's striding like himself. The plain sentence under each row says which, in words, before any number.",
            is: "Styttri en hans venja er það sem á að taka eftir: við sömu skreftíðni þýðir styttra skref minni kraftur í jörðina — oft snemmt þreytumerki sem output-tölur missa af, því hann getur enn hlaupið sömu vegalengd meðan hann ýtir minna. Lengri en venjulega er yfirleitt gott merki (meiri vegalengd á skref) en þess virði að kíkja á ef það er snöggt. Eðlileg þýðir að hann stígur eins og hann sjálfur. Einfalda setningin undir hverri línu segir hvort, í orðum, á undan hverri tölu.",
          },
        ],
      },
      {
        heading: { en: "The counterfactual — what would clear the flag", is: "Gagnstæðan — hvað myndi hreinsa flaggið" },
        body: [
          {
            en: "When a player reads shorter, the row spells out exactly what it would take to read normal again — e.g. “it would read normal again at a stride length of ≥ 2.20 m”. That turns a flag into something actionable: you can see how far off his usual he actually is, not just that he's flagged. Same principle as the rest of the app — every flagged read carries the number that would clear it.",
            is: "Þegar leikmaður les styttri, útlistar línan nákvæmlega hvað þyrfti til að lesa eðlilegt aftur — t.d. „það myndi lesa eðlilegt aftur við skreflengd ≥ 2,20 m“. Það breytir flaggi í eitthvað framkvæmanlegt: þú sérð hversu langt frá hans venju hann raunverulega er, ekki bara að hann sé flaggaður. Sama regla og annars staðar í appinu — hvert flaggað gildi ber töluna sem myndi hreinsa það.",
          },
        ],
      },
      {
        heading: { en: "Confidence, and Details", is: "Áreiðanleiki, og Nánar" },
        body: [
          {
            en: "A “low conf · N” tag means the norm still rests on only N of his own matches or big sessions — under 8, it's part squad, so read it as a direction until it settles. Open “Details” for the S&C layer: the exact method (distance ÷ strides in long continuous runs of 18 s or more, from IMA free-running run length — not speed), the flag threshold in metres for his kind of session, how mature the norm is, and the citations (Girard et al. 2011; Morin et al. 2011 — sprint studies, not long runs). The verdict is on top; the maths only appears when you ask for it.",
            is: "„lítið öryggi · N“ merki þýðir að normið hvílir enn á aðeins N af hans eigin leikjum eða stórum æfingum — undir 8 er það að hluta úr hópnum, svo lestu það sem stefnu þar til það sest. Opnaðu „Nánar“ fyrir S&C-lagið: nákvæmu aðferðina (vegalengd ÷ skref í löngum samfelldum hlaupum, 18 sek eða lengri, eftir lengd hlaups í IMA — ekki hraða), flagg-þröskuldinn í metrum fyrir hans tegund æfingar, hversu þroskað normið er, og heimildirnar (Girard et al. 2011; Morin o.fl. 2011 — sprettrannsóknir, ekki löng hlaup). Dómurinn er efst; reikningurinn birtist aðeins þegar þú biður um hann.",
          },
        ],
      },
      {
        heading: { en: "The honest limit — outdoors only", is: "Heiðarlega markið — aðeins utandyra" },
        body: [
          {
            en: "Stride length is built on GPS running distance, so it only exists outdoors. On an indoor session you get strides and cadence but no distance, and the card says so plainly rather than vanishing — stride-length verdicts appear on outdoor sessions and matches. It's a personal comparison, descriptive not predictive: it points to who might be fatiguing beneath a normal-looking distance, so you can look and ask — it never decides for you.",
            is: "Skreflengd byggir á GPS-hlaupavegalengd, svo hún er aðeins til utandyra. Á innanhúss-æfingu færðu skref og skreftíðni en enga vegalengd, og kortið segir það hreint út frekar en að hverfa — skreflengdar-dómar birtast á útiæfingum og leikjum. Þetta er persónulegur samanburður, lýsandi ekki forspár: það bendir á hver gæti verið að þreytast undir venjulega-útlítandi vegalengd, svo þú getir kíkt og spurt — það ákveður aldrei fyrir þig.",
          },
        ],
      },
    ],
  },

  "match-movement": {
    title: { en: "How to use Match Movement", is: "Hvernig á að nota Match Movement" },
    intro: {
      en: "Where the IMA page shows one training day, this page compares how a single player moved across matches — his movement signature, game to game. It is descriptive and tactical — did his role change? — not injury prediction. IMA-driven on Pro, GPS movement on Lite.",
      is: "Þar sem IMA-síðan sýnir einn æfingadag ber þessi síða saman hvernig einn leikmaður hreyfði sig milli leikja — hreyfi-undirskrift hans, leik fyrir leik. Þetta er lýsandi og taktískt — breyttist hlutverk hans? — ekki meiðslaspá. IMA-drifið á Pro, GPS-hreyfing á Lite.",
    },
    videoEmbedUrl: MATCH_MOVEMENT_VIDEO,
    sections: [
      {
        heading: { en: "Read the page in 30 seconds", is: "Lestu síðuna á 30 sekúndum" },
        body: [
          {
            en: "Read the verdict sentence: did he move differently, and how? Check Accel:Decel — was he driving (>1) or reactive (<1)? The radar shape shows the whole signature at a glance. The AI paragraph gives the tactical story in plain language. And remember: this is descriptive — it tells you how the match demanded of him, not whether he is at injury risk.",
            is: "Lestu niðurstöðusetninguna: hreyfði hann sig öðruvísi, og hvernig? Kíktu á Accel:Decel — var hann drífandi (>1) eða viðbragðssamur (<1)? Radar-formið sýnir heildar-undirskriftina í einni mynd. AI-málsgreinin gefur taktísku söguna á mannamáli. Og mundu: þetta er lýsandi — það segir þér hvernig leikurinn krafðist hans, ekki hvort hann sé í meiðslahættu.",
          },
        ],
      },
      {
        heading: { en: "The comparison verdict", is: "Samanburðar-niðurstaðan" },
        body: [
          {
            en: "You pick a player, a match and a mode. One plain sentence says how he moved differently from usual (e.g. “moved differently — more long continuous running, more braking-biased”), with the key percentage shifts. Below it, single lines: IMA load/min (+34%), CoD left% (+10 pts) and so on. Confidence is based on how many of his matches feed the comparison. The rules compute the numbers — not AI.",
            is: "Þú velur leikmann, leik og ham. Ein setning á mannamáli segir hvernig hann hreyfði sig öðruvísi en venjulega (t.d. „moved differently — more long continuous running, more braking-biased“), með helstu prósentubreytingum. Undir henni koma stakar línur: IMA-álag/mín (+34%), CoD vinstri% (+10 stig) o.s.frv. Öryggið byggir á hversu margir af hans leikjum fæða samanburðinn. Reglur reikna tölurnar — ekki gervigreind.",
          },
        ],
      },
      {
        heading: { en: "AI explains — rules decide", is: "AI útskýrir — reglur ákveða" },
        body: [
          {
            en: "The clearest example of “rules decide, AI explains.” The AI writes a full paragraph interpreting the numbers — that the accel-to-braking ratio fell from 1.39 to 0.52, that left-turn bias rose from 47% to 57%, that strides in long runs nearly doubled — and draws a tactical conclusion (a reactive, defence-heavy performance, not an injury concern). But it writes only from the re-computed Catapult numbers and invents nothing. It is labelled as AI.",
            is: "Skýrasta dæmið um „reglur ákveða, gervigreind útskýrir“. AI skrifar heila málsgrein sem túlkar tölurnar — að hröðunar-á-móti-hemlunar hlutfall hafi fallið úr 1,39 í 0,52, að vinstri-beygju hlutdeild hafi hækkað úr 47% í 57%, að skref í löngum hlaupum hafi nær tvöfaldast — og dregur taktíska ályktun (viðbragðssöm, varnarþung frammistaða, ekki meiðslaáhyggja). En hún skrifar eingöngu úr endurreiknuðu Catapult-tölunum og finnur ekkert upp. Hún er merkt sem gervigreind.",
          },
        ],
      },
      {
        heading: { en: "The five movement dimensions", is: "Hreyfivíddirnar fimm" },
        body: [
          {
            en: "Each is shown “this match vs his usual.” IMA load/min = total movement work per minute. Accel:Decel = the balance of speeding up vs slowing down: above 1 = more front-foot (driving), below 1 = more reactive (braking) — this is the key dimension. CoD/min = changes of direction per minute. CoD left% = share of left turns (positional bias). Strides in long runs/min = strides taken in continuous runs of 18 s or more (sustained running, not sprinting).",
            is: "Hver er sýnd „þessi leikur á móti venju hans“. IMA load/min = heildar hreyfivinna á mínútu. Accel:Decel = jafnvægi hröðunar og hemlunar: yfir 1 = meira á framfótinn (drífandi), undir 1 = meira viðbragð (hemlandi) — þetta er lykilvíddin. CoD/min = stefnubreytingar á mínútu. CoD left% = hlutdeild vinstri-beygja (stöðuhalli). Skref í löngum hlaupum/mín = skref í samfelldum hlaupum sem vara 18 sek eða lengur (samfellt hlaup, ekki sprettir).",
          },
        ],
      },
      {
        heading: { en: "Movement shape (radar) + S&C breakdown", is: "Hreyfiform (radar) + S&C sundurliðun" },
        body: [
          {
            en: "The radar overlays “this match” (blue) on “his usual” (green) across the five axes, each normalised to the larger value — so the shape itself shows the difference at a glance: is the signature stretched toward long running, or toward braking? The by-dimension bars give the actual values.",
            is: "Radar-línuritið leggur „þennan leik“ (blátt) ofan á „venju hans“ (grænt) á fimm ásunum, hver normaliseraður að stærra gildinu — svo formið sjálft sýnir muninn í einni mynd: er undirskriftin teygð í átt að löngum hlaupum, eða að hemlun? By-dimension súlurnar gefa raungildin.",
          },
          {
            en: "Because a summary can hide where the difference sits, the S&C breakdown shows raw counts by intensity: deceleration (Low/Medium/High), change of direction (Low/Medium/High), and strides in long runs by run length (12–18 s, 18–24 s, 24 s+). The red high-intensity rows are the demanding end — a descriptive read of mechanical demand (McBurnie 2022), not injury prediction.",
            is: "Þar sem samantekt getur falið hvar munurinn liggur sýnir S&C-sundurliðunin hráar tölur eftir ákefð: hemlun (Low/Medium/High), stefnubreytingar (Low/Medium/High) og skref í löngum hlaupum eftir lengd (12–18 sek, 18–24 sek, 24+ sek). Rauðu há-ákefðar línurnar eru krefjandi endinn — lýsandi mynd af vélrænni kröfu (McBurnie 2022), ekki meiðslaspá.",
          },
        ],
      },
      {
        heading: { en: "Three comparison modes", is: "Þrír samanburðarhamir" },
        body: [
          {
            en: "Same signature, three references (top right). vs norm: this match against his own average — did he change from himself? Match A/B: two specific matches side by side — what differed between them? Squad: him against the team — does he move differently from teammates in the same role? The point of the page: a player's movement signature, game to game, to see when role or tactics change how he moves.",
            is: "Sama undirskrift, þrjú viðmið (efst í hægra horni). vs norm: þessi leikur á móti hans eigin meðaltali — breyttist hann frá sjálfum sér? Match A/B: tveir tilteknir leikir hlið við hlið — hvað var öðruvísi milli þeirra? Squad: hann á móti hópnum — hreyfir hann sig öðruvísi en liðsfélagar í sömu stöðu? Kjarni síðunnar: hreyfi-undirskrift leikmanns, leik fyrir leik, til að sjá þegar hlutverk eða taktík breytir því hvernig hann hreyfir sig.",
          },
        ],
      },
    ],
  },

  "match-intensity": {
    title: { en: "How to read Match Intensity", is: "Hvernig á að lesa Leikákefð" },
    intro: {
      en: "One question: does he still move like himself in the second half, or does he fade? This reads how much high-intensity movement a player does in the first half versus the second — measured per minute, so unequal half lengths, substitutions and stoppage time don't confound it. It's a conditioning and rotation read (Akenhead 2013; Mohr 2003), not a readiness verdict and not injury prediction — it never changes a player's traffic-light colour.",
      is: "Ein spurning: hreyfir hann sig enn eins og hann sjálfur í seinni hálfleik, eða dettur hann niður? Þetta les hversu mikla háákefðar hreyfingu leikmaður tekur í fyrri hálfleik á móti seinni — mælt á mínútu, svo ójafn hálfleikja-lengd, skiptingar og uppbótartími rugla því ekki. Þetta er úthalds- og skiptinga-lestur (Akenhead 2013; Mohr 2003), ekki readiness-dómur og ekki meiðslaspá — það breytir aldrei umferðarljósa-lit leikmanns.",
    },
    sections: [
      {
        heading: { en: "The 5-second read", is: "5-sekúndna lesturinn" },
        body: [
          {
            en: "Read the squad line first: \"2nd-half high-intensity −30%\" is the team's typical pattern across matches (match context, not a fitness read). Then the Players tab lists everyone sorted by fade, biggest drop at the top — that's who is dropping off hardest in the second half. A number is the drop in the player's own per-minute high-intensity work, second half versus first; a bigger negative is a harder fade.",
            is: "Lestu hóplínuna fyrst: „seinni-hálfleikur háákefð −30%“ er dæmigert mynstur liðsins yfir leiki (samhengi leiksins, ekki mat á formi). Svo listar Leikmenn-flipinn alla raðaða eftir fade, mesta lækkun efst — það eru þeir sem detta mest niður í seinni hálfleik. Tala er lækkunin í hans eigin háákefðar vinnu á mínútu, seinni hálfleikur á móti fyrri; stærri neikvæð tala = harðara fall.",
          },
        ],
      },
      {
        heading: { en: "Why per minute, not totals", is: "Af hverju á mínútu, ekki heildir" },
        body: [
          {
            en: "Raw first- vs second-half totals lie: halves are rarely the same length, a substitute plays only part of one, and stoppage time stretches the count. Dividing by minutes fixes all three — it compares intensity, not time on the pitch. So a player who ran hard for a short second-half cameo reads correctly, and one who coasted through a long half isn't flattered by the extra minutes.",
            is: "Hráar fyrri- vs seinni-hálfleiks heildir ljúga: hálfleikir eru sjaldan jafn langir, skiptmaður spilar bara hluta úr einum, og uppbótartími teygir töluna. Að deila með mínútum lagar allt þrennt — það ber saman ákefð, ekki tíma á velli. Svo leikmaður sem tók stutt en snarpt innhlaup í seinni hálfleik les rétt, og sá sem rúllaði í gegnum langan hálfleik fær ekki bónus fyrir auka-mínúturnar.",
          },
        ],
      },
      {
        heading: { en: "His usual, and the plain why", is: "Hans venja, og einfalda af hverju" },
        body: [
          {
            en: "A fade is read against the player himself. A natural high-drop winger isn't the same case as a centre-back who suddenly fades — so the card shows his typical fade across matches next to the latest one. It also names which movement fell most — accelerations, decelerations or changes of direction — so you know the shape of the drop, not just that there was one.",
            is: "Fade er lesið á móti leikmanninum sjálfum. Kantmaður sem dettur eðlilega mikið er ekki sama tilfelli og miðvörður sem dettur skyndilega — svo kortið sýnir hans dæmigerða fade yfir leiki við hlið nýjasta. Það nefnir líka hvaða hreyfing datt mest — hröðun, hemlun eða stefnubreytingar — svo þú vitir lögun fallsins, ekki bara að það hafi orðið.",
          },
        ],
      },
      {
        heading: { en: "Confidence, and the honest limits", is: "Vissa, og heiðarlegu mörkin" },
        body: [
          {
            en: "A match counts only if the player played meaningful minutes in BOTH halves (≥20 each) — a sub who played one half has no delta and shows \"–\", never a made-up number. Confidence is the match count behind the figure: under 3 matches it says \"building\" (a −74% off one match is not a −35% off eight). Open the detail for the per-match, half-by-half bars and supporting metrics (total IMA, HIR, player-load per minute). It appears only on outdoor matches recorded with half periods; no half data → no read, labelled.",
            is: "Leikur telur aðeins ef leikmaðurinn spilaði marktækar mínútur í BÁÐUM hálfleikjum (≥20 hvorn) — skiptmaður sem spilaði einn hálfleik hefur engan mismun og sýnir „–“, aldrei tilbúna tölu. Vissa er fjöldi leikja á bak við töluna: undir 3 leikjum segir „í byggingu“ (−74% úr einum leik er ekki −35% úr átta). Opnaðu smáatriðin fyrir per-leik, hálfleik-fyrir-hálfleik súlur og stuðningsmæla (heildar-IMA, HIR, player-load á mínútu). Þetta birtist aðeins á útileikjum sem teknir eru upp með hálfleikja-köflum; engin hálfleikja-gögn → enginn lestur, merkt.",
          },
        ],
      },
    ],
  },

  "position-comparison": {
    title: { en: "How to read Position Comparison", is: "Hvernig á að lesa Stöðu-samanburð" },
    intro: {
      en: "This page steps up from the individual to the role. It asks: how does each position play at THIS club, and how does a player compare to others in the same position? Everything is per-90 (GPS + IMA), each position gets a “Movement DNA” — the style it plays — and auto-assigned style tags. The rules decide the style; the AI only explains it.",
      is: "Þessi síða stígur upp úr einstaklingnum í hlutverkið. Hún spyr: hvernig spilar hver staða hjá ÞESSU félagi, og hvernig ber leikmaður sig saman við aðra í sömu stöðu? Allt er á 90 mínútur (GPS + IMA), hver staða fær sitt „Movement DNA“ — stílinn sem hún spilar — og sjálfvirk stíl-merki. Reglurnar ákveða stílinn; gervigreindin útskýrir hann bara.",
    },
    videoEmbedUrl: POSITION_COMPARISON_VIDEO,
    sections: [
      {
        heading: { en: "Read the page in 30 seconds", is: "Lestu síðuna á 30 sekúndum" },
        body: [
          {
            en: "Read the verdict sentence for the headline. Look at each position's Movement DNA — the largest slice is the style. The style tags give that style a name. The radar cards show the shape, and the standout marker shows who differs within a position. Remember: these are positions versus the squad, and the styles are rule-assigned — the AI only explains them.",
            is: "Lestu niðurstöðusetninguna fyrir fyrirsögnina. Skoðaðu Movement DNA hverrar stöðu — stærsta sneiðin er stíllinn. Stíl-merkin gefa nafnið á stílnum. Radar-kortin sýna formið, og sker-sig-úr merkið sýnir hverjir skera sig úr innan stöðunnar. Mundu: þetta eru stöður á móti hópnum, og stílarnir eru úthlutaðir af reglum — gervigreindin útskýrir þá bara.",
          },
        ],
      },
      {
        heading: { en: "The verdict + compare by metric", is: "Niðurstaðan + samanburður eftir mælikvarða" },
        body: [
          {
            en: "One sentence names which position leads on what — e.g. that attack and wide cover the most sprint distance while central mids change direction the most. Confidence shows how many positions and match-appearances are behind it.",
            is: "Ein setning nefnir hvaða staða leiðir í hverju — t.d. að sóknar-/kantstöður hlaupi mestan sprettvegalengd og miðjumenn breyti oftast um stefnu. Confidence sýnir hversu margar stöður og leik-viðverur liggja að baki.",
          },
          {
            en: "You pick a metric (Distance/90, HSR/90, Sprint distance/90, Top speed, Accelerations/90, Decelerations/90, Change of direction/90, Jumps/90, Player Load/90, Work rate) and each position gets a bar — a per-match average per 90. The dashed line is the squad average, so you see at once which position is above or below.",
            is: "Þú velur mælikvarða (Distance/90, HSR/90, Sprint distance/90, Top speed, Accelerations/90, Decelerations/90, Change of direction/90, Jumps/90, Player Load/90, Work rate) og hver staða fær súlu — leikjameðaltal á 90. Punktalínan er hópmeðaltalið, svo þú sérð strax hvaða staða er yfir eða undir.",
          },
        ],
      },
      {
        heading: { en: "Movement DNA — the position's signature", is: "Movement DNA — undirskrift stöðunnar" },
        body: [
          {
            en: "Each position's style is shown as relative emphasis across four axes — Speed, Agility, Engine and Aerial — computed from squad percentiles. The largest slice is the position's playing style: a centre back might be aerial-heavy, a central mid agility-heavy, a forward engine/speed-heavy.",
            is: "Stíll hverrar stöðu er sýndur sem hlutfallsleg áhersla á fjóra ása — Speed (hraði), Agility (lipurð), Engine (vél/úthald) og Aerial (loftbolti) — reiknað úr hundraðshlutum hópsins. Stærsta sneiðin er spilastíll stöðunnar: miðvörður gæti verið aerial-þungur, miðjumaður agility-þungur, sóknarmaður engine/speed-þungur.",
          },
        ],
      },
      {
        heading: { en: "Style tags — rules decide, AI explains", is: "Stíl-merkin — reglur ákveða, AI útskýrir" },
        body: [
          {
            en: "Each position gets one or more tags describing its style — “Aerial presence”, “High agility / repeat-effort”, “Engine / box-to-box”, “Speed / vertical threat” — assigned by rules from a z-score versus the other positions. “Driven by” names the metrics that produced the tag. An AI “Squad Style Overview” can then explain the whole in prose, but the rules assign the style, not the AI.",
            is: "Hver staða fær eitt eða fleiri merki sem lýsa spilastíl — „Aerial presence“, „High agility / repeat-effort“, „Engine / box-to-box“, „Speed / vertical threat“ — úthlutað af reglum út frá z-skori á móti öðrum stöðum. „Driven by“ nefnir mælikvarðana sem ollu merkinu. AI „Squad Style Overview“ getur svo útskýrt heildina í máli, en reglurnar úthluta stílnum, ekki gervigreindin.",
          },
        ],
      },
      {
        heading: { en: "Per-position radar cards", is: "Radar-kort á stöðu" },
        body: [
          {
            en: "Each position gets a card with the number of players and matches, the style tags, the “Driven by” metrics, and a radar (Dist, HSR, Sprint, Speed, Acc, Dec, CoD) against the squad median. The shape shows the position's signature. “Show players” expands to the individuals, with a marker on any player who stands out within the position.",
            is: "Hver staða fær kort með fjölda leikmanna og leikja, stíl-merkjunum, „Driven by“-mælikvörðunum, og radar (Dist, HSR, Sprint, Speed, Acc, Dec, CoD) borinn saman við miðgildi hópsins. Formið sýnir undirskrift stöðunnar. „Show players“ opnar einstaklingana, með merki á hverjum þeim leikmanni sem sker sig úr innan stöðunnar.",
          },
        ],
      },
      {
        heading: { en: "What it's for", is: "Til hvers hún er" },
        body: [
          {
            en: "Three uses: understanding each role's demands (what does a central mid actually have to do here?), judging whether a new signing fits the position's profile (recruitment), and defining the team's tactical identity. Because everything is per-90 and squad-relative, the comparison is fair. The point: the position's fingerprint, not the individual's.",
            is: "Þrjú not: að skilja kröfur hverrar stöðu (hvað þarf miðjumaður í raun að gera hjá okkur?), að meta hvort nýr leikmaður passi í prófíl stöðunnar (nýliðun), og að skilgreina taktíska sjálfsmynd liðsins. Af því allt er per-90 og afstætt við hópinn er samanburðurinn sanngjarn. Kjarninn: undirskrift stöðunnar, ekki einstaklingsins.",
          },
        ],
      },
    ],
  },
  "post-match-recovery": {
    title: { en: "How to use Post-match Recovery", is: "Hvernig á að nota Endurheimt eftir leik" },
    intro: {
      en: "After a match this page answers one question: who has bounced back, and who is still carrying it? The bottom line — feel recovers before the body does. Don't trust a green dot alone if the jump is still down; the gap between the two is the recovery you can't feel.",
      is: "Eftir leik svarar þessi síða einni spurningu: hver er kominn til baka, og hver ber leikinn enn? Kjarninn — líðanin jafnar sig á undan líkamanum. Ekki treysta grænum punkti einum ef stökkið er enn niðri; bilið þar á milli er endurheimtin sem þú finnur ekki.",
    },
    videoEmbedUrl: POST_MATCH_RECOVERY_VIDEO,
    sections: [
      {
        heading: { en: "Read it in 30 seconds", is: "Lestu hana á 30 sekúndum" },
        body: [
          {
            en: "First, the verdict — how many rebounded by MD+2. Second, the recovery curve — is the green growing day by day? Third, the dot versus the jump — a green feel with a down jump means still fatigued. And a heavy echo (high load plus still flagged) is the real one to act on.",
            is: "Fyrst niðurstaðan — hversu margir voru komnir til baka á MD+2. Svo endurheimtarkúrfan — er græna að vaxa dag frá degi? Loks punkturinn á móti stökkinu — græn líðan með lækkuðu stökki þýðir enn þreyttur. Og „heavy echo“ (mikið álag + enn flaggaður) er sá sem raunverulega þarf að bregðast við.",
          },
        ],
      },
      {
        heading: { en: "The recovery timeline", is: "Endurheimtar-tímalínan" },
        body: [
          {
            en: "The whole page rests on a known timeline: fatigue is high the day after a match (MD+1) and eases over the following days, but full recovery can take more than three days (Nédélec 2012). So the page tracks each player across MD+1, MD+2 and MD+3 and asks: has he bounced back by MicroPulse's check-days, or is he still carrying it?",
            is: "Öll síðan hvílir á þekktri tímalínu: þreytan er mikil daginn eftir leik (MD+1) og minnkar næstu daga, en full endurheimt getur tekið meira en þrjá daga (Nédélec 2012). Síðan fylgir því hverjum leikmanni yfir MD+1, MD+2 og MD+3 og spyr: náði hann sér fyrir eftirlitsdaga MicroPulse, eða ber hann leikinn enn?",
          },
        ],
      },
      {
        heading: { en: "Two reads, side by side — and the gap between them", is: "Tveir lestrar hlið við hlið — og bilið á milli" },
        body: [
          {
            en: "For every player, every day, there are two reads. The coloured dot is subjective — how he feels, from sleep, soreness and energy, versus his own norm. The percentage below it is objective — a countermovement jump (CMJ) test versus his baseline, the neuromuscular truth. Feel above, jump below.",
            is: "Fyrir hvern leikmann, hvern dag, eru tveir lestrar. Litaði punkturinn er huglægur — hvernig honum líður, út frá svefni, hörku og orku, borið saman við hans eigin venju. Prósentan fyrir neðan er hlutlæg — CMJ-stökkpróf á móti hans grunnlínu, taugavöðva-sannleikurinn. Líðan að ofan, stökk að neðan.",
          },
          {
            en: "Both are shown because a player can self-report green yet have a depressed jump — the jump measures neuromuscular fatigue directly, which a wellness score does not. When the dot says fine but the jump is still down, believe the jump: that gap is a player who thinks he's ready but may not be. Gathercole 2015 shows the jump can detect this fatigue; treating the gap as the key signal is MicroPulse's read.",
            is: "Báðir eru sýndir því leikmaður getur skráð sig grænan en samt verið með lækkað stökk — stökkið mælir taugavöðvaþreytu beint, sem líðanarskor gerir ekki. Þegar punkturinn segir í lagi en stökkið er enn niðri, trúðu stökkinu: það bil er leikmaður sem heldur að hann sé klár en er það kannski ekki. Gathercole 2015 sýnir að stökkið getur greint þessa þreytu; að líta á bilið sem lykilmerkið er mat MicroPulse.",
          },
        ],
      },
      {
        heading: { en: "The squad recovery curve", is: "Endurheimtarkúrfa hópsins" },
        body: [
          {
            en: "Three stacked bars, one per day, each split into red, yellow and green by the readiness verdict — you watch the green grow across the days. Six red on MD+1 becoming eleven green by MD+3 is a healthy rebound. If red lingers at MD+3, recovery is stalling and you have players to look at.",
            is: "Þrjár stöplasúlur, ein á dag, hver skipt í rautt, gult og grænt eftir niðurstöðunni — þú horfir á græna vaxa yfir dagana. Sex rauðir á MD+1 sem verða ellefu grænir á MD+3 er heilbrigð endurkoma. Ef rautt situr eftir á MD+3 er endurheimtin að stöðvast og þú átt leikmenn til að skoða.",
          },
        ],
      },
      {
        heading: { en: "Heavy echo vs likely not post-match", is: "Heavy echo á móti „líklega ekki eftir leik“" },
        body: [
          {
            en: "The page tells real match fatigue apart from noise. A heavy echo is high mechanical match load — decel-weighted, because high-intensity decelerations have been linked to muscle-damage markers after matches (McBurnie 2022) — plus still flagged at MD+2. That's genuine lingering fatigue: ease his plan or extend recovery. Contrast “likely not post-match”: flagged, but with low load or few minutes, so it probably isn't from the game — look elsewhere.",
            is: "Síðan greinir raunverulega leikþreytu frá suði. „Heavy echo“ er mikið vélrænt leikálag — vegið eftir hemlun, því háákefðar hemlanir hafa verið tengdar við merki um vöðvaskemmd eftir leiki (McBurnie 2022) — auk þess að vera enn flaggaður á MD+2. Það er raunveruleg viðvarandi þreyta: léttu planið hans eða lengdu endurheimtina. Berðu það saman við „líklega ekki eftir leik“: flaggaður, en með lágt álag eða fáar mínútur, svo það kemur líklega ekki úr leiknum — leitaðu annars staðar.",
          },
        ],
      },
      {
        heading: { en: "Recovery watch — when to escalate", is: "Recovery watch — hvenær á að stigmagna" },
        body: [
          {
            en: "Players still below their own baseline three days after the match get escalated — and the system doesn't just flag them. It names the driver (which subjective axis is dragging, energy or sleep, with the readiness-z) and gives an action: modify training and/or refer to physio, because they are past the expected echo. It's directional — the direction beside the colour, not the colour itself.",
            is: "Leikmenn sem eru enn undir sinni eigin grunnlínu þremur dögum eftir leik eru stigmagnaðir — og kerfið flaggar þá ekki bara. Það nefnir drifkraftinn (hvaða huglægi ás dregur niður, orka eða svefn, með readiness-z) og gefur aðgerð: breyta æfingu og/eða vísa til sjúkraþjálfara, því þeir eru komnir fram yfir væntanlegt bergmál. Þetta er stefnubundið — stefnan við hliðina á litnum, ekki liturinn sjálfur.",
          },
        ],
      },
    ],
  },
  "train-like-you-play": {
    title: { en: "How to use Train like you Play", is: "Hvernig á að nota Train like you Play" },
    intro: {
      en: "This page compares each role's training to what its matches actually demand. The principle (Gabbett 2016): train at the intensities the game asks, or the body isn't prepared. Crucially it flags under-exposure — not overload. Because movement events pile up in drills, training naturally runs above match intensity, so a high % is expected and fine; the risk is a low one.",
      is: "Þessi síða ber saman æfingar hverrar stöðu við það sem leikir hennar krefjast í raun. Grunnreglan (Gabbett 2016): æfðu á þeim ákefðum sem leikurinn kallar á, annars er líkaminn ekki undirbúinn. Lykilatriði: hún flaggar undir-áreiti — ekki ofálag. Því hreyfiatburðir hlaðast upp í æfingum keyrir æfingaálag eðlilega yfir leikákefð, svo há prósenta er væntanleg og í lagi; áhættan er lág prósenta.",
    },
    videoEmbedUrl: TRAIN_LIKE_YOU_PLAY_VIDEO,
    sections: [
      {
        heading: { en: "Read the page in 30 seconds", is: "Lestu síðuna á 30 sekúndum" },
        body: [
          {
            en: "Read the verdict: any exposure gaps? (it only fires below 50%). Look at the periodization: does the week follow the low-peak-low shape? The exposure table: amber or red cells = who to train harder, and on what. Then “How to develop him”: pick your game model and read each player's top priority. Remember: a high % is expected — the risk is a low %.",
            is: "Lestu niðurstöðuna: eru einhver exposure gaps? (kviknar aðeins undir 50%). Skoðaðu vikuskipulagið: fylgir vikan lágt-toppur-lágt forminu? Leikmannataflan: gul eða rauð hólf = hvern á að æfa harðar og á hverju. Svo „How to develop him“: veldu leikstílinn þinn og lestu efsta forgang hvers leikmanns. Mundu: há prósenta er væntanleg — áhættan er lág prósenta.",
          },
        ],
      },
      {
        heading: { en: "The principle + verdict", is: "Reglan + niðurstaðan" },
        body: [
          {
            en: "The verdict says how high the squad trains relative to match demand and how many have an “exposure gap” (e.g. “254% of match load · 0/11 with an exposure gap”). The gap fires only when best training drops below 50% of match demand — MicroPulse's line, not from a study; too little exposure went with more injuries in an observational study (Malone 2017). A high % is not overload — it's expected, because events bunch up in drills.",
            is: "Niðurstaðan segir hversu hátt hópurinn æfir miðað við leikkröfu og hversu margir eru með „exposure gap“ (t.d. „254% of match load · 0/11 með exposure gap“). Gapið kviknar aðeins þegar besta æfing fer undir 50% af leikkröfu — lína MicroPulse, ekki úr rannsókn; of lítil útsetning fylgdi fleiri meiðslum í athugunarrannsókn (Malone 2017). Há prósenta þýðir ekki ofálag — hún er væntanleg af því atburðir þéttast í æfingum.",
          },
        ],
      },
      {
        heading: { en: "Three bases, two comparisons", is: "Þrír grunnar, tveir samanburðir" },
        body: [
          {
            en: "You pick a basis: FMP (Catapult movement zones), IMA (events: accelerations, decelerations, changes of direction, jumps) or GPS. And a comparison: against the player's own match, or against the position's demand. FMP and IMA are inertial, so they work indoors where GPS doesn't. Switch basis to check another set of metrics.",
            is: "Þú velur grunn: FMP (Catapult hreyfisvæði), IMA (atburðir: hröðun, hemlun, stefnubreytingar, stökk) eða GPS. Og samanburð: við eigin leik leikmannsins eða við leikkröfu stöðunnar. FMP og IMA byggja á hröðunarmælum svo þau virka innanhúss þar sem GPS gerir það ekki. Skiptu um grunn til að athuga annað sett af mælikvörðum.",
          },
        ],
      },
      {
        heading: { en: "Weekly periodization by MD-day", is: "Vikuskipulag eftir MD-degi" },
        body: [
          {
            en: "Each training day is shown as a share of match demand against a “desirable band” — a typical periodization shape (low MD+1 and MD-1, peak mid-week). It's a reference, not a rule — adjust it to your model (Martín-García 2018; Akenhead 2016). The % is the session's total volume as a share of a full match, not per-90 (which would inflate short sessions).",
            is: "Hver æfingadagur er sýndur sem hlutfall af leikkröfu, borinn saman við „desirable band“ — dæmigerða skipulagsform (lágt MD+1 og MD-1, toppur um miðja viku). Þetta er viðmið, ekki regla — aðlagaðu að þínu módeli (Martín-García 2018; Akenhead 2016). Prósentan er heildarrúmmál æfingarinnar sem hlutfall af heilum leik, ekki per-90 (sem blési upp stuttar æfingar).",
          },
          {
            en: "On MD+1 and MD+2 the day is split in two: players who played a full shift (≥60 min, MicroPulse's line) are recovering (Recovery), while subs and limited players do a compensatory top-up to replace the match stimulus they missed — each against its own band. Starters and subs end up with different high-intensity load (Anderson 2016b; Hills 2020; Nédélec 2012).",
            is: "Á MD+1 og MD+2 er dögunum skipt í tvennt: leikmenn sem spiluðu fullan leik (≥60 mín, viðmið MicroPulse) eru að jafna sig (Recovery), en varamenn og þeir sem spiluðu lítið gera uppbótar-æfingu (Top-up) til að bæta upp leikáreitið sem þeir misstu af — hvor um sig borinn saman við sitt eigið band. Byrjunarliðsmenn og varamenn enda með ólíkt há-ákefðar álag (Anderson 2016b; Hills 2020; Nédélec 2012).",
          },
        ],
      },
      {
        heading: { en: "The exposure table (per position)", is: "Leikmannataflan (áreiti eftir stöðu)" },
        body: [
          {
            en: "For each metric and each position the table shows best training as a share of match demand, coloured: green = well trained, amber = gap (50–80%), red = under-trained (<50%). So you see at once who to train harder — and on which metric — the moment a gap opens. The 50% and 80% lines are MicroPulse's, not from a study; low high-speed exposure went with more injuries in one squad (Malone 2018).",
            is: "Fyrir hverja vídd og hverja stöðu sýnir taflan bestu æfingu sem hlutfall af leikkröfu, lituð: grænt = vel þjálfað, gult = gap (50–80%), rautt = undir-þjálfað (<50%). Þannig sést strax hvern á að æfa harðar — og á hvaða mælikvarða — um leið og gap opnast. 50% og 80% línurnar eru val MicroPulse, ekki úr rannsókn; lítil háhraða-útsetning fylgdi fleiri meiðslum í einum hópi (Malone 2018).",
          },
        ],
      },
      {
        heading: { en: "“How to develop him” — game model × movement", is: "„How to develop him“ — leikstíll × hreyfing" },
        body: [
          {
            en: "At the bottom the page gives a development emphasis per player = your game model (High press / Possession / Direct / Low block / Balanced) times how he moves. It prescribes specific work — repeated-sprint, acceleration mechanics, eccentric braking — each with the player's z-score as evidence, a method and a priority (HIGH/MODERATE). Change the game model and the emphasis changes (the game-model weighting is MicroPulse's; the methods: Taylor 2015; Morin 2016; Harper 2019; McBurnie 2022).",
            is: "Neðst gefur síðan þróunaráherslu á hvern leikmann = leikstíll félagsins (High press / Possession / Direct / Low block / Balanced) margfaldaður með því hvernig hann hreyfir sig. Hún ávísar tiltekinni vinnu — repeated-sprint, hröðunartækni, eccentric-hemlun — hverri með z-skori leikmannsins sem sönnun, aðferð og forgangi (HIGH/MODERATE). Breyttu leikstílnum og áherslan breytist (vægi leikstíls er val MicroPulse; aðferðirnar: Taylor 2015; Morin 2016; Harper 2019; McBurnie 2022).",
          },
          {
            en: "The point of the page: don't under-prepare the body for what the game asks — and when a gap opens, it says who to train harder, on what, and how, in line with how you want to play.",
            is: "Kjarni síðunnar: ekki vanbúa líkamann fyrir það sem leikurinn krefst — og þegar gap opnast segir hún hvern á að æfa harðar, á hverju, og hvernig, miðað við hvernig þú vilt spila.",
          },
        ],
      },
    ],
  },
  "injury-pattern-analysis": {
    title: { en: "How to use Injury Pattern Analysis", is: "Hvernig á að nota Meiðsla-munstursgreiningu" },
    intro: {
      en: "This is the “proof-of-ROI” page — it answers the question a board asks: is this delivering? For every recorded injury it looks back over the 14 days before and checks whether MicroPulse produced a warning signal — a yellow/red flag, a decoupling alert, or an ACWR spike. The headline is what share of injuries had a preceding warning. It is honest: it includes the ones it missed, and the number can fall as well as rise. This is a retrospective audit, not injury prediction.",
      is: "Þetta er „proof-of-ROI“ síðan — hún svarar spurningunni sem stjórn spyr: skilar þetta einhverju? Fyrir hverja skráða meiðsli lítur hún til baka yfir 14 dagana á undan og athugar hvort MicroPulse hafi gefið viðvörunarmerki — gult/rautt flagg, ósamræmisviðvörun, eða ACWR-topp. Fyrirsögnin er hvaða hlutfall meiðsla átti sér undanfarandi viðvörun. Hún er heiðarleg: hún tekur með tilvikin sem hún missti af, og talan getur lækkað eins og hún hækkar. Þetta er eftirámat, ekki meiðslaspá.",
    },
    videoEmbedUrl: INJURY_PATTERN_VIDEO,
    sections: [
      {
        heading: { en: "Read the page in 30 seconds", is: "Lestu síðuna á 30 sekúndum" },
        body: [
          {
            en: "Read the headline for the ROI story (the share with a warning). Scan the list and note the “no prior signal” cases — the honest misses. Open one injury to see the 14-day reconstruction: when the first warning came, the drivers, the decel pattern. And remember: this is a look-back audit, not a prediction — it shows whether the system warned, not what happens next.",
            is: "Lestu fyrirsögnina fyrir ROI-söguna (hlutfall með viðvörun). Renndu yfir listann og taktu eftir „no prior signal“ tilvikunum — heiðarlegu missunum. Opnaðu eina meiðsli til að sjá 14 daga endurgerðina: hvenær fyrsta viðvörunin kom, drifþættina, decel-mynstrið. Og mundu: þetta er eftirámat, ekki spá — það sýnir hvort kerfið varaði við, ekki hvað gerist næst.",
          },
        ],
      },
      {
        heading: { en: "The headline (proof of ROI)", is: "Fyrirsögnin (proof of ROI)" },
        body: [
          {
            en: "One number over the last 365 days: how many injuries had a warning signal in the days before (e.g. “26 of 31 · 84%”). Beside it: the count with a strong pattern match (≥0.5) and the average pattern score. Split by body part (hamstring, knee, ankle, groin) so you see where the patterns sit. It's computed from the club's real history — so it can fall as well as rise.",
            is: "Ein tala yfir síðustu 365 daga: hversu margar meiðsli áttu sér viðvörunarmerki dagana á undan (t.d. „26 af 31 · 84%“). Við hliðina: fjöldi með sterkt mynstursamræmi (≥0,5) og meðal-mynsturskor. Skipt eftir líkamshluta (aftanlæri, hné, ökkli, nári) svo þú sérð hvar mynstrin liggja. Reiknað úr raunverulegri sögu félagsins — svo hún getur lækkað jafnt sem hækkað.",
          },
        ],
      },
      {
        heading: { en: "Honest by design", is: "Heiðarleg í eðli sínu" },
        body: [
          {
            en: "The list shows each injury with a badge: either “preceded by warning · 100% match” or “no prior signal · 0% match”. The system does not hide the ones it missed — which is exactly why the number is credible. Because it's a retrospective read of real history, it can't flatter itself.",
            is: "Listinn sýnir hverja meiðsli með merki: annaðhvort „preceded by warning · 100% match“ eða „no prior signal · 0% match“. Kerfið felur ekki tilvikin sem það missti af — það er einmitt þess vegna sem talan er trúverðug. Þar sem hún er eftirámat úr raunverulegri sögu getur hún ekki hrósað sjálfri sér.",
          },
          {
            en: "Each injury gets a 0–1 pattern-match score for how strongly its lead-up matched a warning pattern; 0.5 or above counts as strong. The score aggregates several signals — flags, decoupling, load spikes — rather than relying on one, so it is less sensitive to chance.",
            is: "Hver meiðsli fær mynstursskor á bilinu 0–1 fyrir hversu sterkt aðdragandinn samræmdist viðvörunarmynstri; 0,5 eða hærra telst sterkt. Skorið safnar saman mörgum merkjum — flöggum, ósamræmi, álagstoppum — frekar en að treysta á eitt, svo það er ekki jafn viðkvæmt fyrir tilviljun.",
          },
        ],
      },
      {
        heading: { en: "The per-injury forensics", is: "Réttarrannsóknin á hverri meiðsli" },
        body: [
          {
            en: "Click an injury and you get a full reconstruction of the 14 days before: yellow/red days, decoupling alerts (Akubat 2014), ACWR (7d/28d), prior injuries (180 days), a VALD ForceDecks snapshot, GPS spikes (Duhig 2016), match congestion (Dupont 2010), and McBurnie deceleration intelligence. At the top: when the first warning came (“first warning sign N days before”). Every signal carries its own citation — no guesswork.",
            is: "Smelltu á meiðsli og þú færð fulla endurgerð 14 daganna á undan: gulir/rauðir dagar, ósamræmisviðvaranir (Akubat 2014), ACWR (7d/28d), fyrri meiðsli (180 daga), VALD ForceDecks mynd, GPS-toppa (Duhig 2016), leikjaþéttleika (Dupont 2010), og McBurnie decel-mat. Efst stendur hvenær fyrsta viðvörunin kom („first warning sign N days before“). Hvert merki ber sína heimild — engin ágiskun.",
          },
          {
            en: "At the bottom, a day-by-day line over every non-green day in the lead-up, with the score, the z-value and the drivers that produced the flag — e.g. “soreness 2/5”, “energy 2/5”, “acute drop Δz”, “sustained low”, “volatility” (Robertson). So you see exactly how the risk built up before the injury.",
            is: "Neðst er dag-fyrir-dag lína yfir hvern ekki-grænan dag í aðdragandanum, með skori, z-gildi og drifþáttunum sem ollu flagginu — t.d. „soreness 2/5“, „energy 2/5“, „acute drop Δz“, „sustained low“, „volatility“ (Robertson). Þannig sést nákvæmlega hvernig áhættan byggðist upp fyrir meiðslin.",
          },
        ],
      },
      {
        heading: { en: "What it is — and isn't", is: "Hvað hún er — og er ekki" },
        body: [
          {
            en: "It is a retrospective audit showing whether risk was flagged before an injury — proof the system earns its place. It is not injury prediction (no system predicts injuries reliably), and it is not where injuries are logged — that's the RTP tab. This page is read-only. The point: it's the answer to “is this delivering?”, computed from the club's real history, misses and all, so the number is proof rather than a promise.",
            is: "Hún er eftirámat sem sýnir hvort áhætta var flögguð fyrir meiðsli — sönnun þess að kerfið vinni fyrir sér. Hún er ekki meiðslaspá (ekkert kerfi spáir meiðslum áreiðanlega) og hún er ekki þar sem meiðsli eru skráð — það er gert á RTP-flipanum. Þessi síða er aðeins til aflestrar. Kjarninn: þetta er svarið við „skilar þetta einhverju?“, reiknað úr raunverulegri sögu félagsins, með missunum og öllu, svo talan sé sönnun en ekki loforð.",
          },
        ],
      },
    ],
  },
  "hsr-intelligence": {
    title: { en: "How to use HSR Intelligence", is: "Hvernig á að nota HSR Intelligence" },
    intro: {
      en: "This is the Lite-tier hamstring guard — per-player soft-tissue monitoring built on the GPS metrics every Catapult plan exposes (high-speed running, sprint, max velocity). It's the GPS counterpart to Decel Intelligence: published evidence on top-speed exposure (Malone 2017, Buchheit 2023), different inputs. Its job is to make sure each player gets enough high-speed running before a match — because both too much and too little top-speed running went with more injuries in observational studies.",
      is: "Þetta er aftanlærisvörnin á Lite-þrepi — persónulegt eftirlit með mjúkvefjaáhættu byggt á GPS-mælunum sem hver Catapult-áskrift skilar (háhraðahlaup, spretti, hámarkshraði). Hún er GPS-hliðstæða Decel Intelligence: ritrýndar rannsóknir á sprettum nærri hámarkshraða (Malone 2017, Buchheit 2023), önnur inntök. Hlutverk hennar er að tryggja að hver leikmaður fái nóg af háhraðahlaupi fyrir leik — því bæði of miklu og of litlu hámarkshraðahlaupi fylgdu fleiri meiðsli í athugunarrannsóknum.",
    },
    videoEmbedUrl: HSR_VIDEO,
    sections: [
      {
        heading: { en: "Read the page in 30 seconds", is: "Lestu síðuna á 30 sekúndum" },
        body: [
          {
            en: "Read the verdict: who's flagged and why (ramping up, or dropped off). The table is sorted red → green, so HIGH RISK sits at the top. For a flagged player, see which sub-flag drove it — HSR, Sprint or MaxV. And remember: both too much and too little are risks, and the MaxV exposure is the hamstring's inoculation for match sprints.",
            is: "Lestu niðurstöðuna: hverjir eru flaggaðir og af hverju (ramping up eða dropped off). Taflan er röðuð rautt → grænt, svo HIGH RISK er efst. Fyrir flaggaðan leikmann sjáðu hvaða undir-flagg olli — HSR, Sprint eða MaxV. Og mundu: bæði of mikið og of lítið er áhætta, og MaxV-áreitið er bólusetning aftanlærisins fyrir spretti leiks.",
          },
        ],
      },
      {
        heading: { en: "The verdict", is: "Niðurstaðan" },
        body: [
          {
            en: "One sentence names those carrying elevated high-speed-running load and those to keep an eye on. “Elevated load” means today's running is far above — or far below — the player's normal four-week pattern, or that he rarely reaches top speed. The chips classify it: “load ramping up fast”, “sprinting ramping up fast” or “load dropped off”. Confidence rests on a 4-week baseline, and both directions are flagged.",
            is: "Ein setning nefnir þá sem bera hækkað háhraðahlaupsálag og þá sem vert er að fylgjast með. „Hækkað álag“ þýðir að hlaup dagsins er langt yfir — eða langt undir — venjulegu fjögurra vikna mynstri leikmannsins, eða að hann nær sjaldan hámarkshraða. Merkin flokka það: „load ramping up fast“, „sprinting ramping up fast“ eða „load dropped off“. Öryggið hvílir á 4-vikna grunnlínu, og báðar áttir eru flaggaðar.",
          },
        ],
      },
      {
        heading: { en: "Three exposures — the heart of the page", is: "Þrjú áreiti — hjarta síðunnar" },
        body: [
          {
            en: "The page tracks three: HSR (high-speed-running distance above the threshold, with an ACWR of 7d/28d), Sprint (sprint distance, with an ACWR), and MaxV (%MAXV — how close to top speed — plus the count of sessions where ≥95% of max velocity was reached). Each exposure has its own coloured sub-flag in the table (Malone 2017; Buchheit 2023).",
            is: "Síðan fylgist með þremur: HSR (háhraðahlaupsvegalengd yfir þröskuldi, með ACWR 7d/28d), Sprint (sprettvegalengd, með ACWR), og MaxV (%MAXV — hversu nálægt hámarkshraða — auk fjölda æfinga þar sem ≥95% af hámarkshraða náðist). Hvert áreiti hefur sitt eigið litað undir-flagg í töflunni (Malone 2017; Buchheit 2023).",
          },
        ],
      },
      {
        heading: { en: "HSR distance is a dose, not the internal load (Buchheit 2021)", is: "HSR-vegalengd er skammtur, ekki innra álagið (Buchheit 2021)" },
        body: [
          {
            en: "A fixed team HSR drill — everyone runs the same box-to-box — lands very differently on each player: the same external metres cost a fit, fast player little and a less-fit, slower player a lot (modelled internal load, as W′ depletion, diverges widely on an identical drill). Individualising the run distance by each player's locomotor profile (MAS/MSS, anaerobic speed reserve) evens out the internal cost. The practical read: a fixed prescription under-prepares some and over-cooks others — which is also why substitutes and <60′ players need their own top-up, not the team dose. (Modelling study on simulated profiles — rationale for individualising HSR, not a measured per-player number, no injury claim.)",
            is: "Föst liðs-HSR-æfing — allir hlaupa sama box-to-box — lendir mjög ólíkt á hverjum leikmanni: sömu ytri metrarnir kosta fit, hraðan leikmann lítið en less-fit, hægari mikið (reiknað innra álag, sem W′-eyðing, dreifist vítt á sömu æfingu). Að einstaklingsmiða vegalengdina eftir locomotor-prófíl hvers (MAS/MSS, anaerobic speed reserve) jafnar innra kostnaðinn. Hagnýta lesningin: föst forskrift vanbýr suma og ofkeyrir aðra — þess vegna þurfa varamenn og <60′ leikmenn sinn eigin top-up, ekki liðs-skammtinn. (Líkana-rannsókn á hermuðum prófílum — rök fyrir einstaklingsmiðun HSR, ekki mæld tala per leikmann, engin meiðsla-fullyrðing.)",
          },
        ],
      },
      {
        heading: { en: "Both directions are the risk", is: "Báðar áttir eru áhætta" },
        body: [
          {
            en: "Ramping up too fast is a spike risk. But ramping down — or rarely reaching top speed — may leave the hamstring under-prepared for match sprints. In one Gaelic football squad both too little and too much top-speed running went with more injuries (Malone 2017, observational). That's why “load dropped off” is flagged alongside “ramping up fast”: this isn't only overload protection, it's under-exposure protection too.",
            is: "Að rampa upp of hratt er toppáhætta. En að rampa niður — eða ná sjaldan hámarkshraða — getur skilið aftanlærið eftir vanbúið fyrir spretti leiks. Í einum hópi í gelískum fótbolta fylgdu bæði of litlum og of miklum sprettum á hámarkshraða fleiri meiðsli (Malone 2017, athugunarrannsókn). Þess vegna er „load dropped off“ flaggað við hliðina á „ramping up fast“: þetta er ekki bara ofálagsvörn heldur líka vörn gegn undir-áreiti.",
          },
          {
            en: "MaxV is the sprint inoculation. Reaching ≥95% of max velocity regularly is what prepares the hamstring for match sprints. The %MAXV over 28 days and the count of ≥95% sessions show whether he has had that exposure — few such sessions means under-prepared for the game's top end, even if total running looks fine.",
            is: "MaxV er sprett-„bólusetningin“. Að ná ≥95% af hámarkshraða reglulega er það sem býr aftanlærið undir spretti leiks. %MAXV yfir 28 daga og fjöldi ≥95%-æfinga sýnir hvort hann hafi fengið það áreiti — fáar slíkar æfingar þýða vanbúinn fyrir topphraða leiksins, jafnvel þótt heildarhlaup líti vel út.",
          },
        ],
      },
      {
        heading: { en: "The table — worst-of-three verdict", is: "Taflan — versta af þremur ræður" },
        body: [
          {
            en: "The table is sorted by risk (red → green). Each value is coloured by its own sub-flag, and the STATUS column on the right is the worst-of-three — the combined verdict from HSR, Sprint and MaxV. So a player's status is driven by whichever exposure is worst, not the average of the three. Columns: HSR 7D/ACWR · Sprint 7D/ACWR · %MAXV · ≥95% sessions.",
            is: "Taflan er röðuð eftir áhættu (rautt → grænt). Hvert gildi er litað eftir sínu eigin undir-flaggi, og STATUS-dálkurinn lengst til hægri er versta af þremur — samsett niðurstaða úr HSR, Sprint og MaxV. Þannig ræðst staða leikmanns af því áreiti sem er verst, ekki meðaltali þeirra þriggja. Dálkar: HSR 7D/ACWR · Sprint 7D/ACWR · %MAXV · ≥95% sessions.",
          },
        ],
      },
      {
        heading: { en: "Lite tier, same evidence", is: "Lite-þrep, sama sönnun" },
        body: [
          {
            en: "HSR Intelligence is the GPS-only equivalent of Decel Intelligence. It's built on what every Catapult plan exposes — no inertial data needed — so a Lite club gets real hamstring monitoring. Its evidence is observational studies of high-speed and top-speed exposure (Malone 2017, Buchheit 2023): different inputs from Decel. The point: make sure each player gets enough — but not too much — high-speed running before a match, on the Lite tier with the same science as Pro.",
            is: "HSR Intelligence er GPS-eingöngu jafngildi Decel Intelligence. Hún byggir á því sem hver Catapult-áskrift skilar — engin hröðunarmælagögn þarf — svo Lite-félag fær raunverulegt aftanlæriseftirlit. Heimildirnar eru athugunarrannsóknir á háhraða- og hámarkshraðahlaupum (Malone 2017, Buchheit 2023): önnur inntök en í Decel. Kjarninn: passaðu að hver leikmaður fái nóg — en ekki of mikið — af háhraðahlaupi fyrir leik, á Lite-þrepi með sömu vísindum og Pro.",
          },
        ],
      },
    ],
  },
  "return-to-training": {
    title: { en: "How to use Return-to-Training", is: "Hvernig á að nota Aftur í æfingar" },
    videoAspectPaddingTop: "75%",
    intro: {
      en: "This is the return-to-training engine — an individualized ramp back from injury. It rebuilds a player's load week by week toward a ceiling that is his own healthy baseline, never a generic scale. Qualities unlock in a safe order, and the ones most likely to cause re-injury unlock last and slowest. It splits load into Engine (GPS) and Driver (IMA), controls the ramp with ACWR, monitors L/R balance, and tells the coach today's session type. It is a load framework, not medical clearance to play.",
      is: "Þetta er endurkomueiningin — einstaklingsmiðuð uppbygging til baka eftir meiðsli. Hún endurbyggir álag leikmannsins viku fyrir viku að þaki sem er hans eigin heilbrigða grunnlína, aldrei almennur kvarði. Eiginleikar opnast í öruggri röð, og þeir sem eru líklegastir til að valda endurmeiðslum opnast síðast og hægast. Hún skiptir álagi í Engine (GPS) og Driver (IMA), stýrir uppbyggingunni með ACWR, fylgist með L/R jafnvægi, og segir þjálfaranum tegund æfingar dagsins. Hún er álagsrammi, ekki læknisfræðileg heimild til að spila.",
    },
    videoEmbedUrl: RETURN_TO_TRAINING_VIDEO,
    sections: [
      {
        heading: { en: "Read the page in 30 seconds", is: "Lestu síðuna á 30 sekúndum" },
        body: [
          {
            en: "Read the header for where he is (stage, capacity, plan week). “Today's session” says what to do today — a type plus a load ceiling. The ladder shows what's unlocked and what's still locked. The injury-specific note names the slow-ramp qualities. And remember: it's a ceiling, not a floor, and a framework, not clearance to play.",
            is: "Lestu hausinn fyrir stöðuna (þrep, geta, vika í áætlun). „Today's session“ segir hvað á að gera í dag — tegund auk álagsþaks. Framvinduröðin sýnir hvað er opið og hvað er enn læst. Meiðsla-sértæka nótan segir hvaða eiginleikar rampa hægt. Og mundu: þetta er þak en ekki gólf, og rammi en ekki heimild til að spila.",
          },
        ],
      },
      {
        heading: { en: "The header — where he is", is: "Hausinn — hvar hann er staddur" },
        body: [
          {
            en: "At the top it states the player is “Currently injured / Return-to-training”, with confidence (how many healthy weeks of baseline), the layoff length, how much capacity he retained, the plan length, and the RTP stage (e.g. 3/5 · non-contact). If injury records disagree, the system says so and asks you to confirm the record rather than guessing.",
            is: "Efst stendur að leikmaðurinn sé „Meiddur núna / Aftur í æfingar“, ásamt vissu (fjöldi heilbrigðra vikna í grunnlínu), lengd fjarveru, hversu miklu getu hann hélt, lengd áætlunar, og RTP-þrepi (t.d. 3/5 · non-contact). Ef meiðslaskráningar stangast á segir kerfið það hreint út og biður þig að staðfesta skráninguna frekar en að giska.",
          },
        ],
      },
      {
        heading: { en: "Ceiling = his own healthy baseline", is: "Þakið = eigin heilbrigða grunnlína" },
        body: [
          {
            en: "Every weekly target is a share of his own healthy weekly load, not a generic number. “Load is a ceiling” — the recommended value is the most he should do, not a floor. Each target shows its percentage of the ceiling (e.g. 90% of the healthy baseline), so you see exactly where he stands against full capacity.",
            is: "Hvert vikumarkmið er hlutfall af hans eigin heilbrigðu vikuálagi, ekki almennri tölu. „Load is a ceiling“ — ráðlagða gildið er það mesta sem hann ætti að gera, ekki lágmark. Hvert markmið sýnir sitt hlutfall af þakinu (t.d. 90% af heilbrigðri grunnlínu), svo þú sérð nákvæmlega hvar hann stendur gagnvart fullri getu.",
          },
        ],
      },
      {
        heading: { en: "The progression ladder + injury-specific ramp", is: "Framvinduröðin + meiðsla-sértæk uppbygging" },
        body: [
          {
            en: "Qualities unlock across the weeks in a safe order: volume first (player load, distance, HSR in week 1), then sprint, long-run strides and accelerations (week 2), and the ones most likely to cause re-injury — high-intensity braking and change of direction — last (week 3). The risky work is added last, once the base is built.",
            is: "Eiginleikar opnast yfir vikurnar í öruggri röð: rúmmál fyrst (player load, vegalengd, háhraðahlaup í viku 1), svo spretti, skref í löngum hlaupum og hröðun (viku 2), og þeir sem eru líklegastir til að valda endurmeiðslum — háákefðar hemlun og stefnubreytingar — síðast (viku 3). Áhættusama vinnan er bætt við síðast, þegar grunnurinn er kominn.",
          },
          {
            en: "The qualities most likely to re-injure this player (e.g. weekly sprinting and change of direction) ramp more slowly (about 7%/week) and start lower than the rest. The ramp is tailored to the injury, not one-size-fits-all — a hamstring case and a knee case get a different order and pace.",
            is: "Eiginleikarnir sem eru líklegastir til að endurmeiða þennan leikmann (t.d. vikuspretti og stefnubreytingar) rampa hægar (um 7%/viku) og byrja lægra en hinir. Uppbyggingin er sérsniðin að meiðslinu, ekki ein stærð fyrir alla — sami tognunarleikmaður og hnémeiðslaleikmaður fá ólíka röð og hraða.",
          },
        ],
      },
      {
        heading: { en: "Engine/Driver targets + today's session", is: "Engine/Driver markmið + æfing dagsins" },
        body: [
          {
            en: "“Today's recommended session load” splits what's left of the week evenly across the sessions still to come, and recommends today's type (e.g. “mechanical: cutting, braking”) based on what's still outstanding. Targets split into Engine (GPS: player load, distance, HSR, sprint) and Driver (IMA: long-run strides, accels, braking, change of direction), each with “done · left” — the same Engine/Driver split as the game report.",
            is: "„Today's recommended session load“ skiptir því sem eftir er af vikunni jafnt á æfingarnar sem eftir eru, og mælir með tegund dagsins (t.d. „mechanical: cutting, braking“) eftir því hvað er enn ókomið. Markmiðin skiptast í Engine (GPS: player load, vegalengd, HSR, spretti) og Driver (IMA: skref í löngum hlaupum, hröðun, hemlun, stefnubreytingar), hvert með „done · left“ — sama Engine/Driver skipting og í leikjaskýrslunni.",
          },
        ],
      },
      {
        heading: { en: "ACWR control, L/R balance, actual vs plan", is: "ACWR-stýring, L/R jafnvægi, raun vs plan" },
        body: [
          {
            en: "The week-to-week increase keeps ACWR near 1.04 — small, safe steps rather than jumps. The system states ACWR honestly: “a spike-size descriptor, not an injury predictor” (Gabbett/Williams), so the ramp is controlled without over-claiming.",
            is: "Aukningin milli vikna heldur ACWR nálægt 1,04 — lítil, örugg skref frekar en stökk. Kerfið orðar ACWR heiðarlega: „a spike-size descriptor, not an injury predictor“ (Gabbett/Williams), svo uppbyggingin er stýrð en ekki oftúlkuð.",
          },
          {
            en: "Left/right change-of-direction balance is monitored, not ramped: after a one-sided injury a player often avoids the injured side, and the goal is to restore his normal balance. Actual load is tracked against recommended week by week — but “under” mid-week doesn't mean he's behind, only that the week is unfinished.",
            is: "Stefnubreytinga-jafnvægi milli vinstri og hægri er fylgst með, ekki rampað: eftir einhliða meiðsli forðast leikmaður oft meidda hliðina, og markmiðið er að endurheimta eðlilegt jafnvægi. Raunálag er borið saman við ráðlagt viku fyrir viku — en „under“ á miðri viku þýðir ekki að hann sé á eftir, aðeins að vikan er ókláruð.",
          },
        ],
      },
      {
        heading: { en: "What it is — and isn't", is: "Hvað hún er — og er ekki" },
        body: [
          {
            en: "It is a framework for a safe, individualized ramp back — not medical clearance to play, which is the physiotherapist's call. The player sees a simplified version in the app (which week, this week's focus, what unlocks next — no raw numbers), so he's part of the journey without drowning in detail. The point: a safe road back, tailored to the player and the injury, with the riskiest work last and the ceiling set by himself.",
            is: "Hún er rammi fyrir örugga, einstaklingsmiðaða uppbyggingu til baka — ekki læknisfræðileg heimild til að spila, það er ákvörðun sjúkraþjálfarans. Leikmaðurinn sér einfaldaða útgáfu í appinu (hvaða viku, áhersla vikunnar, hvað opnast næst — engar hráar tölur), svo hann sé með í ferðinni án þess að drukkna í smáatriðum. Kjarninn: örugg leið til baka, sniðin að leikmanninum og meiðslinu, með áhættusömustu vinnuna síðast og þakið sett af honum sjálfum.",
          },
        ],
      },
    ],
  },
  "injury-rtp": {
    title: { en: "How to use the Injury / RTP tab", is: "Hvernig á að nota Meiðsli / RTP flipann" },
    intro: {
      en: "This is the injury register and the clinical return-to-play ladder. It's where injuries are logged, and where each injured player is walked through a graduated, criteria-based return: Rest → Light aerobic → Sport-specific → Non-contact drills → Full training → Match play. A player only advances when he meets the stage's criteria — not when a set number of days pass. It's the clinical piece that ties to Return-to-Training (the load ramp) and Injury Pattern Analysis (the look-back audit).",
      is: "Þetta er meiðslaskráin og klíníski endurkomu-stiginn. Hér eru meiðsli skráð, og hér er hver meiddur leikmaður leiddur í gegnum stigskipta, skilyrða-drifna endurkomu: Rest → Light aerobic → Sport-specific → Non-contact drills → Full training → Match play. Leikmaður fer aðeins upp um þrep þegar hann uppfyllir skilyrði þrepsins — ekki þegar tiltekinn fjöldi daga líður. Þetta er klíníski hluti sem tengist Return-to-Training (álagsuppbyggingunni) og Injury Pattern Analysis (eftirámatinu).",
    },
    videoEmbedUrl: INJURY_RTP_VIDEO,
    sections: [
      {
        heading: { en: "Read the page in 30 seconds", is: "Lestu síðuna á 30 sekúndum" },
        body: [
          {
            en: "The tiles give the squad's injury picture. Each player's stage and progress dots show where he is. Open one to see the current stage's criteria — the boxes still to tick before he advances. And remember: criteria, not calendar; the ladder is the safe path, but the physio still clears.",
            is: "Flísarnar gefa meiðslamynd hópsins. Þrep og framvindupunktar hvers leikmanns sýna hvar hann er. Opnaðu einn til að sjá skilyrði núverandi þreps — reitina sem enn þarf að haka áður en hann fer upp. Og mundu: skilyrði, ekki dagatal; stiginn er örugga leiðin, en sjúkraþjálfarinn hreinsar samt.",
          },
        ],
      },
      {
        heading: { en: "The register", is: "Meiðslaskráin" },
        body: [
          {
            en: "Four tiles show the squad's picture: how many are injured, in rehabilitation, in RTP training, and how many have been cleared this period. An “Active / All” toggle and a “+ Record injury” button. This is where injuries are logged — the other injury pages are read-only. Each entry shows the player, severity, body part/type, date and current stage.",
            is: "Fjórar flísar sýna stöðu hópsins: hversu margir eru meiddir, í endurhæfingu, í RTP-þjálfun, og hversu margir hafa verið hreinsaðir á tímabilinu. „Active / All“ rofi og „+ Record injury“ hnappur. Þetta er staðurinn þar sem meiðsli eru skráð — hinar meiðslasíðurnar eru aðeins til aflestrar. Hver færsla sýnir leikmann, alvarleika, líkamshluta/tegund, dagsetningu og núverandi þrep.",
          },
        ],
      },
      {
        heading: { en: "The 5-stage RTP ladder", is: "Fimm-þrepa RTP-stiginn" },
        body: [
          {
            en: "The return follows clinically recognized stages: (1) Rest — no activity; (2) Light aerobic — walking, swimming, cycling, no resistance; (3) Sport-specific — running, straight-line movement; (4) Non-contact drills — technical and team drills without contact; (5) Full training — contact, simulated play; and finally Match play — cleared, full participant. Progress dots show where each player sits.",
            is: "Endurkoman fylgir klínískt viðurkenndum þrepum: (1) Rest — engin hreyfing; (2) Light aerobic — ganga, sund, hjól, engin mótstaða; (3) Sport-specific — hlaup, beinar hreyfingar; (4) Non-contact drills — tækni- og liðsæfingar án snertingar; (5) Full training — snerting, hermileikur; og loks Match play — hreinsaður, fullur þátttakandi. Framvindupunktar sýna hvar hver leikmaður stendur.",
          },
        ],
      },
      {
        heading: { en: "Reintroducing max decelerations (Sideris et al. 2026)", is: "Að innleiða hámarks-hemlanir aftur (Sideris et al. 2026)" },
        body: [
          {
            en: "A maximal deceleration is one of the most mechanically costly actions in the game, and the braking is distributed — the early, faster foot contacts absorb the most energy (knee-dominant) and the final plant is hip-dominant. So a hard brake late in the ladder isn't a single box to tick: treat it as a progressive knee-then-hip loading step, building braking tolerance before full-speed change-of-direction under fatigue. (Lab mechanics, n=4 — a rationale for sequencing the load, not a measured per-player metric or an injury threshold; the physio still clears.)",
            is: "Hámarks-hemlun er ein af vélrænt dýrustu hreyfingum leiksins, og hemlunin dreifist — fyrri, hraðari fótsnertingar gleypa mesta orku (hné-drifnar) og lokaskrefið er mjaðma-drifið. Þannig er hörð hemlun seint í stiganum ekki einn reitur til að haka: meðhöndlaðu hana sem stigvaxandi hné-svo-mjöðm álagsskref, byggðu hemlunarþol áður en full-hraða stefnubreytingar koma undir þreytu. (Rannsóknarstofu-vélbúnaður, n=4 — rök fyrir röðun álagsins, ekki mæld tala per leikmann né meiðsla-þröskuldur; sjúkraþjálfarinn hreinsar samt.)",
          },
        ],
      },
      {
        heading: { en: "Criteria, not calendar — the heart", is: "Skilyrði, ekki dagatal — hjartað" },
        body: [
          {
            en: "A player only advances when he meets the criteria, not when time passes. The criteria are explicit and concrete — e.g. for the non-contact stage: pain-free changes of direction, knee flexor/extensor strength symmetry ≥90% versus the uninjured side, full range of motion without pain, and more. The “Progress to [next stage]” button is only justified once the checklist is ticked.",
            is: "Leikmaður fer aðeins upp um þrep þegar hann uppfyllir skilyrðin, ekki þegar tími líður. Skilyrðin eru skýr og áþreifanleg — t.d. fyrir non-contact þrepið: sársaukalausar stefnubreytingar, styrkjafnvægi hnébeygja/réttivöðva ≥90% á móti heilbrigðu hlið, fullur hreyfiferill án sársauka, og fleira. „Progress to [næsta þrep]“ hnappurinn er aðeins réttmætur þegar gátlistinn er hakaður.",
          },
          {
            en: "Return isn't just “feels fine”. The stage criteria span four dimensions: physical capacity (strength symmetry, ROM), pain-free loading (no pain on Nordics/squats/posterior chain), psychological readiness (no fear or apprehension during sprinting), and imaging (MRI/ultrasound shows scar healing, reduced edema). All must be met before contact — which is why the ladder is safer than a calendar.",
            is: "Endurkoma er ekki bara „mér líður vel“. Skilyrði þrepanna spanna fjórar víddir: líkamlega getu (styrkjafnvægi, ROM), sársaukalaust álag (engin verkur við Nordic/hnébeygju/bakkeðju), sálrænan viðbúnað (engin hræðsla við spretti), og myndgreiningu (MRI/ómskoðun sýnir örgróun, minni bjúg). Allt þarf að vera uppfyllt áður en snerting hefst — þess vegna er stiginn öruggari en dagatal.",
          },
        ],
      },
      {
        heading: { en: "Status, auto return date, workflow", is: "Staða, sjálfvirk endurkomudagsetning, verkferli" },
        body: [
          {
            en: "A status dropdown (Rehabilitation / RTP Training / Cleared); the return date is recorded automatically when status is set to cleared. The workflow at the foot: start cautious (red/yellow), confirm with objective tests (GPS/CMJ), and choose the minimum effective dose — the smallest intervention that produces progress, not the maximum.",
            is: "Stöðuval (Rehabilitation / RTP Training / Cleared); endurkomudagsetning er skráð sjálfkrafa þegar staðan er sett á „cleared“. Verkferlið neðst: byrjaðu varlega (rautt/gult), staðfestu með hlutlægum prófum (GPS/CMJ), og veldu minnsta virka skammtinn — minnstu íhlutun sem skilar framförum, ekki hámarks.",
          },
        ],
      },
      {
        heading: { en: "How the three injury surfaces fit together", is: "Hvernig þrjár meiðslasíður tengjast" },
        body: [
          {
            en: "Injury / RTP (this tab) = the register + the clinical staging. Return-to-Training = the individualized load ramp (how much to train). Injury Pattern Analysis = the read-only look-back audit (did we warn?). One logs and stages, one prescribes load, one audits — together they cover prevention, rehab and proof. The point: a safe, staged return where each step is earned, not waited out, with the physio as the final call.",
            is: "Injury / RTP (þessi flipi) = skráin + klíníska stigskiptingin. Return-to-Training = einstaklingsmiðaða álagsuppbyggingin (hvað má æfa). Injury Pattern Analysis = eftirámatið til aflestrar (vöruðum við?). Ein skráir og stigar, ein ávísar álagi, ein endurskoðar — saman ná þær yfir forvarnir, endurhæfingu og sönnun. Kjarninn: örugg, stigskipt endurkoma þar sem hvert þrep er unnið, ekki beðið eftir, með sjúkraþjálfarann sem lokaákvörðun.",
          },
        ],
      },
    ],
  },
  "progressive-overload": {
    title: { en: "How to use Progressive Overload", is: "Hvernig á að nota Progressive Overload" },
    videoAspectPaddingTop: "75%",
    intro: {
      en: "Progressive Overload now lives in the Periodization Hub: the Meso Cycle ramp is engine-driven (volume climbs faster than HSR/sprint, each ceilinged at match), and the per-player build-up plan — a safe multi-week ramp from current baseline toward match demand — is on the Hub's Players tab. Volume ramps faster than high-speed/sprint (the hamstring risk), each KPI ceilings at match load, and weeks are held so acute load doesn't spike (ACWR is a contested reference only). Open the Periodization Hub → Players → Build-up plan.",
      is: "Progressive Overload er núna í Tímabilsskipulaginu: Mesó-lotu rampinn er vél-drifinn (magn hækkar hraðar en háhraði/sprettur, hvert við leikþak), og uppbyggingar-áætlun per leikmann — öruggur fjölvikna rampi frá núverandi grunnlínu að leikkröfu — er á Leikmenn-flipa hubbsins. Magn rampar hraðar en háhraðahlaup/spretti (aftanlærisáhættan), hvert mæligildi endar við leikálag, og vikum er haldið svo bráðaálag rjúki ekki upp (ACWR er aðeins umdeilt viðmið). Opnaðu Tímabilsskipulag → Leikmenn → Uppbyggingar-áætlun.",
    },
    videoEmbedUrl: PROGRESSIVE_OVERLOAD_VIDEO,
    sections: [
      {
        heading: { en: "Read the page in 30 seconds", is: "Lestu síðuna á 30 sekúndum" },
        body: [
          {
            en: "Read the verdict: the safe weekly build rate and who's flagged. The table shows how each KPI ramps toward match (% of match each week). The per-player column says “build faster / progress / hold”. And remember: volume fast, high-speed slow (hamstring); capped at ACWR 1.3 and match demand.",
            is: "Lestu niðurstöðuna: öruggan vikulegan uppbyggingarhraða og hverjir eru flaggaðir. Taflan sýnir hvernig hver KPI rampar að leik (% af leik hverja viku). Per-leikmann dálkurinn segir „build faster / progress / hold“. Og mundu: rúmmál hratt, háhraði hægt (aftanlæri); toppað við ACWR 1,3 og leikálag.",
          },
        ],
      },
      {
        heading: { en: "The verdict", is: "Niðurstaðan" },
        body: [
          {
            en: "One sentence: “The squad can safely train ~8% harder week-on-week; 2 players have room to build faster, 2 should hold steady.” Progressive overload = how much harder training can get each week without overloading. It carries confidence (e.g. 23/25 players, 20 training days) and per-player chips (hold steady / room to build faster).",
            is: "Ein setning: „Hópurinn getur örugglega æft ~8% harðar viku frá viku; 2 leikmenn hafa rými til að byggja hraðar, 2 ættu að halda stöðugt.“ Progressive overload = hversu miklu harðari æfingar mega verða hverja viku án ofálags. Hún ber öryggi (t.d. 23/25 leikmenn, 20 æfingadagar) og merki per leikmann (hold steady / room to build faster).",
          },
        ],
      },
      {
        heading: { en: "A ramp for every KPI toward match demand", is: "Rampi fyrir hvern KPI að leikkröfu" },
        body: [
          {
            en: "The table builds each load KPI week by week from “Now” toward “Match”. Each cell = the recommended per-session per-player target for that week, shown as a % of the squad's match reference (“%m”). The endpoint is match-ready, not arbitrary — so you know exactly when the squad reaches match load.",
            is: "Taflan byggir hvern álags-KPI viku fyrir viku frá „Now“ að „Match“. Hver reitur = ráðlagt per-session per-player markmið þeirrar viku, sýnt sem hlutfall af leikviðmiði hópsins („%m“). Endapunkturinn er leik-tilbúinn, ekki handahófskenndur — svo þú veist nákvæmlega hvenær hópurinn nær leikálagi.",
          },
        ],
      },
      {
        heading: { en: "KPI-specific ramp rates (injury-aware)", is: "Ólíkir ramphraðar per KPI (meiðsla-meðvitað)" },
        body: [
          {
            en: "Not one uniform rate. Volume (distance, Player Load) ramps fastest (+8%/week); high-speed (+5%) and sprint (+4%) ramp slowest with the tightest ceilings — by design, because large, fast rises in high-speed running went with more injuries (Malone 2018). The ramp rates are MicroPulse's. You build the engine's size faster than its top-end.",
            is: "Ekki einn samræmdur hraði. Rúmmál (vegalengd, Player Load) rampar hraðast (+8%/viku); háhraðahlaup (+5%) og spretti (+4%) rampa hægast með þrengstu þökin — viljandi, því stór og hröð aukning í háhraðahlaupi fylgdi fleiri meiðslum (Malone 2018). Hraði rampanna er val MicroPulse. Þú byggir stærð vélarinnar hraðar en topphraðann hennar.",
          },
        ],
      },
      {
        heading: { en: "Two safety ceilings", is: "Tvö öryggisþök" },
        body: [
          {
            en: "ACWR cap: every week is trimmed so the projected acute:chronic ratio stays ≤ 1.3 — a week that would spike is capped (Gabbett 2016; ACWR as context, not prediction, Impellizzeri 2020). Match ceiling: no session exceeds match demand; once a KPI reaches match load it holds (e.g. jumps at 97% = “match ceiling”). The build can't run away.",
            is: "ACWR-þak: hver vika er trimmuð svo áætlað acute:chronic hlutfall haldist ≤ 1,3 — vika sem myndi toppa er toppuð (Gabbett 2016; ACWR sem samhengi, ekki spá, Impellizzeri 2020). Leik-þak: engin æfing fer yfir leikálag; um leið og KPI nær leikálagi heldur það (t.d. stökk á 97% = „match ceiling“). Uppbyggingin getur ekki hlaupið á undan sér.",
          },
        ],
      },
      {
        heading: { en: "Per-player, ACWR-aware", is: "Per leikmann, ACWR-meðvitað" },
        body: [
          {
            en: "Each player gets his own build path based on his current ACWR: “build faster” (ACWR < 0.8, under-trained — ramp him up), “progress” (in range), or “hold” (ACWR > 1.3 — kept flat until he comes down, e.g. 347→347). So the same squad ramp is individualized: the under-trained build faster, the spiking hold steady.",
            is: "Hver leikmaður fær sína eigin uppbyggingarleið eftir núverandi ACWR: „build faster“ (ACWR < 0,8, vanþjálfaður — rampaðu hann upp), „progress“ (innan marka), eða „hold“ (ACWR > 1,3 — haldið flötu þar til hann kemur niður, t.d. 347→347). Þannig er sami hóprampi einstaklingsmiðaður: vanþjálfaðir byggja hraðar, þeir sem toppa halda kyrru.",
          },
        ],
      },
      {
        heading: { en: "Where it sits — macro / week / day", is: "Hvar hún situr — macro / vika / dagur" },
        body: [
          {
            en: "Progressive Overload is the macro planner — a multi-week preparation build. Week Setup configures each week; Pre-Session/Post-Training run and review the day. Together: the season build, the week, and the day. This is the “getting fit for the season” planner, best used in the preparation phase — a safe, injury-aware path from “where we are now” to “ready for a match”.",
            is: "Progressive Overload er macro-planinn — margra vikna undirbúnings-bygging. Week Setup stillir hverja viku; Pre-Session/Post-Training keyra og endurskoða daginn. Saman: tímabils-byggingin, vikan, og dagurinn. Þetta er „að komast í form fyrir tímabilið“-planinn, best notaður á undirbúningstímabili — örugg, meiðsla-meðvituð leið frá „hvar erum við núna“ að „tilbúin fyrir leik“.",
          },
        ],
      },
    ],
  },
  "strength-build": {
    title: { en: "How the strength build works", is: "Hvernig styrktaruppbyggingin virkar" },
    intro: {
      en: "The strength build is three independent layers, each set in its own place, and the engine weaves them into every player's session. The team palette picks WHICH exercises; the per-MD structures pick the METHOD for each matchday; the Training principles set the PRESCRIPTION (%1RM, quality, scheme). They never overwrite each other — they answer different questions — so setting a rule never changes your palette.",
      is: "Styrktaruppbyggingin er þrjú sjálfstæð lög, hvert stillt á sínum stað, og vélin fléttar þau saman í æfingu hvers leikmanns. Team palette velur HVAÐA æfingar; per-MD structures velja AÐFERÐINA fyrir hvern leikdag; Þjálfunarprinsipp setja FORSKRIFTINA (%1RM, gæði, scheme). Þau yfirskrifa aldrei hvert annað — þau svara ólíkum spurningum — svo það að setja reglu breytir aldrei palette-inu þínu.",
    },
    sections: [
      {
        heading: { en: "The three layers", is: "Lögin þrjú" },
        body: [
          { en: "Team palette — WHICH exercises. The pool you choose per slot (squat, RDL, jump…). The individualised and auto sessions build only from these, and a player's safe swaps come from here too.", is: "Team palette — HVAÐA æfingar. Poolið sem þú velur per slot (hnébeygja, RDL, hopp…). Einstaklingsmiðaða og sjálfvirka æfingin byggir aðeins úr þessum, og öruggar skiptingar leikmanns koma líka héðan." },
          { en: "Per-MD structures — the METHOD for each matchday (MD-4 French contrast, MD-2 power contrast…). This is the shape the exercises are laid out in. You edit it on the Today & send tab.", is: "Per-MD structures — AÐFERÐIN fyrir hvern leikdag (MD-4 French contrast, MD-2 power contrast…). Þetta er lögunin sem æfingarnar raðast í. Þú breytir því á Í dag & senda flipanum." },
          { en: "Training principles — the PRESCRIPTION per block × phase: the %1RM zone, the quality (hypertrophy / strength-power / power) and the set × rep scheme. This is the descriptive layer; it shapes the session content, never the readiness colour.", is: "Þjálfunarprinsipp — FORSKRIFTIN per blokk × fasa: %1RM svæðið, gæðin (hypertrophy / strength-power / power) og set × rep scheme. Þetta er lýsandi lagið; það mótar innihald æfingarinnar, aldrei reiðuskorslitinn." },
        ],
      },
      {
        heading: { en: "How the engine combines them", is: "Hvernig vélin fléttar þau saman" },
        body: [
          { en: "When a player opens today (or you send), the engine reads the context automatically — the MD day from the fixture calendar, the readiness colour, the player's own data (force-plate tests incl. DSI, movement screen, GPS), and which periodization block today sits in.", is: "Þegar leikmaður opnar daginn (eða þú sendir) les vélin samhengið sjálfkrafa — MD-daginn úr leikdagatalinu, reiðuskorslitinn, eigin gögn leikmanns (kraftplötupróf þ.m.t. DSI, hreyfiskimun, GPS), og í hvaða periodization-blokk dagurinn fellur." },
          { en: "Then it builds in order: 1) pick the day's method from your structures (or the built-in template); 2) fill the exercise slots from your palette; 3) ease the dose for readiness (yellow trims, never adds); the player's own data can add one small exercise (e.g. a low DSI adds a jump on MD-4) — DSI does not change the dose; in pre-season / off-season the player's strength goal adds one set (never more than one extra set a day); 4) lay the Build-rules prescription on top (%1RM · quality · scheme, plus a small set nudge in deload / realization / accumulation blocks).", is: "Svo byggir hún í röð: 1) velur aðferð dagsins úr þínum structures (eða innbyggt template); 2) fyllir æfinga-slottin úr palette-inu þínu; 3) mildar skammtinn fyrir readiness (gult lækkar, bætir aldrei við); eigin gögn leikmanns geta bætt við einni lítilli æfingu (t.d. lágur DSI bætir við hoppi á MD-4) — DSI breytir ekki skammtinum; á undirbúnings- og hvíldartímabili bætir styrktarmarkmið leikmanns við einu setti (aldrei meira en eitt aukasett á dag); 4) leggur Build-rules forskriftina ofan á (%1RM · gæði · scheme, auk lítils sett-nudge í deload / realization / accumulation blokkum)." },
          { en: "One writer stores the result, so there is a single source for what the player sees: your exercises, in the day's method, at the block's prescription, tuned to today.", is: "Einn writer geymir niðurstöðuna, svo það er ein heimild fyrir það sem leikmaður sér: þínar æfingar, í aðferð dagsins, á forskrift blokkarinnar, stillt að deginum." },
        ],
      },
      {
        heading: { en: "Setting a rule never changes the palette", is: "Að setja reglu breytir aldrei palette-inu" },
        body: [
          { en: "A common surprise: you set a rule on a block and it looks like it reads from the palette. It does not. The rule only adds the prescription line (%1RM · quality · scheme) on top of the session the palette + structures already produced. Exercise selection is ALWAYS the palette's job; the method is ALWAYS the structures' job.", is: "Algeng furða: þú setur reglu á blokk og það lítur út eins og hún lesi úr palette-inu. Hún gerir það ekki. Reglan bætir aðeins forskriftar-línunni (%1RM · gæði · scheme) ofan á æfinguna sem palette + structures framleiddu nú þegar. Æfingaval er ALLTAF hlutverk palette-sins; aðferðin er ALLTAF hlutverk structures." },
          { en: "So: change the rule → only the prescription line and the set count change. Change the palette → the exercises themselves change. Change the structures → the method (the layout) changes. Three controls, three independent effects.", is: "Svo: breyttu reglunni → aðeins forskriftar-línan og sett-fjöldinn breytast. Breyttu palette-inu → æfingarnar sjálfar breytast. Breyttu structures → aðferðin (lögunin) breytist. Þrír hnappar, þrjú óháð áhrif." },
        ],
      },
      {
        heading: { en: "Weekly approach — micro-dose vs traditional", is: "Vikuleg nálgun — micro-dose vs hefðbundið" },
        body: [
          { en: "Each block also has a Weekly approach — micro-dose (the default) or traditional. Like every Training principle, it NEVER changes the palette: the same exercises you chose are used either way. What changes is how the week's volume is laid out across days.", is: "Hver blokk hefur líka Vikulega nálgun — micro-dose (sjálfgefið) eða hefðbundið. Eins og öll Þjálfunarprinsipp breytir hún ALDREI palette-inu: sömu æfingar sem þú valdir eru notaðar hvort sem er. Það sem breytist er hvernig vikumagninu er dreift á dagana." },
          { en: "Micro-dose spreads the work across the training week (short, frequent). Traditional concentrates it onto the lift days you pick — the other strength days of the week become Off — and the engine scales UP the sets of the main lifts on each lift day so the WEEKLY volume is equated (Cuthbert 2021), capped at 6 sets. Power and the prevention lifts (Nordic, Copenhagen) are never scaled.", is: "Micro-dose dreifir vinnunni yfir æfingavikuna (stutt, oft). Hefðbundið þjappar henni á lyftidagana sem þú velur — hinir styrktardagar vikunnar verða Off — og vélin skalar UPP settin á aðal-lyftunum hvern lyftidag svo VIKUMAGNIÐ jafnist (Cuthbert 2021), með 6 setta þaki. Power og forvarnar-lyftur (Nordic, Copenhagen) eru aldrei skalaðar." },
          { en: "So switching micro-dose → traditional means the same palette exercises on fewer days with more sets each — not different exercises. The set scale-up only kicks in when the week actually drops days; on a normal micro-dose week, or if today is Off, it stays 1× (unchanged).", is: "Þannig þýðir micro-dose → hefðbundið sömu palette-æfingar á færri dögum með fleiri settum hver — ekki aðrar æfingar. Sett-uppskölunin virkjast aðeins þegar vikan dropar raunverulega daga; í venjulegri micro-dose viku, eða ef í dag er Off, helst hún 1× (óbreytt)." },
        ],
      },
      {
        heading: { en: "Worked example — MD-4, Transmutation in-season", is: "Dæmi — MD-4, Transmutation á keppnistímabili" },
        body: [
          { en: "The palette gives a trap-bar squat + box jump + Nordic. The structures say MD-4 = French contrast, so they are laid out as the 4-part complex. The Build rule for transmutation × in-season prescribes 70–85% · strength-power · 1–2 explosive quality sets with a ~10–20% velocity-loss cap. A green player gets the full layout; a yellow one steps the method down to Contrast and trims a set; a player with a low DSI (strong, less explosive) can get one extra jump on MD-4. The player sees the right exercises, in French-contrast shape, with the prescription line and a how-to.", is: "Palette gefur trap-bar hnébeygju + box jump + Nordic. Structures segja MD-4 = French contrast, svo þau raðast sem 4-þátta komplexið. Build-reglan fyrir transmutation × keppnistímabil setur forskriftina 70–85% · strength-power · 1–2 sprengi-gæðasett með ~10–20% hraðatap-þaki. Grænn leikmaður fær fulla lögun; gulur stígur aðferðina niður í Contrast og lækkar sett; leikmaður með lágan DSI (sterkur, minni sprengikraftur) getur fengið eitt aukahopp á MD-4. Leikmaður sér réttu æfingarnar, í French-contrast lögun, með forskriftar-línunni og leiðbeiningum." },
        ],
      },
    ],
  },
  "custom-programmes": {
    title: { en: "How to use Custom Programmes", is: "Hvernig á að nota Sérsniðin prógramm" },
    intro: {
      en: "Custom Programmes is the strength-programme builder. The core idea: you build one version — GREEN (the full ready-day session), and the system auto-generates the YELLOW (reduced) and RED (recovery/ISO) versions. A four-step wizard, three flexible ways to build the session, and a live Program Auditor that checks movement-pattern balance as you go. This is where the readiness colour becomes an actual strength session.",
      is: "Custom Programmes er styrktar-prógrammasmiðurinn. Kjarnahugmyndin: þú byggir eina útgáfu — GREEN (fulla dags-æfinguna), og kerfið býr til YELLOW (minnkaða) og RED (endurheimtar/ISO) útgáfurnar sjálfkrafa. Fjögurra skrefa hjálpari, þrjár sveigjanlegar leiðir til að byggja æfinguna, og lifandi Program Auditor sem gætir að hreyfimynstra-jafnvægi á meðan þú byggir. Þetta er þar sem reiðuskorslitirnir verða að raunverulegri styrktar-æfingu.",
    },
    videoEmbedUrl: CUSTOM_PROGRAMMES_VIDEO,
    sections: [
      {
        heading: { en: "Use the page in 30 seconds", is: "Notaðu síðuna á 30 sekúndum" },
        body: [
          {
            en: "Build GREEN (describe it, upload a file, or pick a structure). Watch the auditor for balance gaps and fix them. The YELLOW and RED are generated for you — review them. Save. And remember: you define the ready-day session; the system handles the modified and recovery days.",
            is: "Byggðu GREEN (lýstu, hladdu upp eða veldu uppbyggingu). Fylgstu með auditornum fyrir jafnvægis-eyður og lagaðu þær. YELLOW og RED eru búin til fyrir þig — yfirfarðu þau. Vistaðu. Og mundu: þú skilgreinir dags-æfinguna; kerfið sér um aðlöguðu og endurheimtar-dagana.",
          },
        ],
      },
      {
        heading: { en: "You build GREEN; the system builds YELLOW and RED", is: "Þú byggir GREEN; kerfið byggir YELLOW og RED" },
        body: [
          {
            en: "The central idea: the coach defines the full session once (GREEN, the ready-day version), and the system auto-derives YELLOW (a reduced dose — 1–2 fewer sets, same structure) and RED (warm-up + an ISO circuit + light core — no lifts, no jumps). So a player's readiness colour maps to a session variant without the coach building three.",
            is: "Miðlæga hugmyndin: þjálfarinn skilgreinir fullu æfinguna einu sinni (GREEN, dags-útgáfuna), og kerfið afleiðir sjálfkrafa YELLOW (minnkaður skammtur — 1–2 færri sett, sama uppbygging) og RED (upphitun + ISO-hringur + létt core — engar lyftur, engin hopp). Þannig kortleggst reiðuskorslitur leikmanns á æfingaútgáfu án þess að þjálfarinn byggi þrjár.",
          },
        ],
      },
      {
        heading: { en: "The wizard + three ways to build GREEN", is: "Hjálparinn + þrjár leiðir til að byggja GREEN" },
        body: [
          {
            en: "Four steps: Name & sport (team + season) → Choose MD-days → Build GREEN → Review & save. It's season-aware (preseason building, in-season maintenance, playoffs peak, off-season recovery) and MD-day-specific (GENERIC, MD-4 … MD+2), so a programme fits where it sits in the week and the season.",
            is: "Fjögur skref: Name & sport (lið + tímabil) → Choose MD-days → Build GREEN → Review & save. Tímabils-vitund (preseason bygging, in-season viðhald, playoffs toppur, off-season endurheimt) og MD-dags-sértækt (GENERIC, MD-4 … MD+2), svo prógramm passar við hvar það situr í vikunni og tímabilinu.",
          },
          {
            en: "Three ways to build GREEN: describe it in words (the AI builds the blocks from your description), upload a file (Word/Excel/PDF/text → parsed into blocks), or choose a proven structure (French contrast, García-Ramos, Tufano clusters, Oliver…). Then edit blocks and lines directly (warm-up, main block, sets, rounds, rest). Flexible input for any working style.",
            is: "Þrjár leiðir til að byggja GREEN: lýstu því í máli (gervigreindin byggir blokkirnar úr lýsingunni), hladdu upp skrá (Word/Excel/PDF/texti → greint í blokkir), eða veldu sannreynda uppbyggingu (French contrast, García-Ramos, Tufano cluster, Oliver…). Svo breytir þú blokkum og línum beint (warm-up, main block, sett, umferðir, hvíld). Sveigjanlegt inntak fyrir alla vinnustíla.",
          },
        ],
      },
      {
        heading: { en: "The Program Auditor (the guardrail)", is: "Program Auditor (öryggisnetið)" },
        body: [
          {
            en: "As you build, a live auditor checks the session: movement-pattern balance (squat/hinge/push/pull/core/carry), push:pull and knee:hip ratios, single-leg %. It flags gaps with a fix — “no hinge work → add a hinge exercise”, “no anti-rotation core → add one”. It stops you shipping a lopsided programme.",
            is: "Á meðan þú byggir athugar lifandi auditor æfinguna: hreyfimynstra-jafnvægi (squat/hinge/push/pull/core/carry), push:pull og knee:hip hlutföll, single-leg %. Hann flaggar eyður með lagfæringu — „engin hinge-vinna → bættu við hinge-æfingu“, „ekkert anti-rotation core → bættu við einni“. Hann kemur í veg fyrir að þú sendir ójafnvægt prógramm.",
          },
        ],
      },
      {
        heading: { en: "How YELLOW and RED are derived", is: "Hvernig YELLOW og RED eru afleidd" },
        body: [
          {
            en: "YELLOW = the reduced dose: same structure, 1–2 fewer sets — enough to maintain without adding fatigue on a modified day. RED = the recovery session: warm-up, an ISO circuit (hamstring, adductor/Copenhagen, calf, breathing) and light anti-rotation core — no lifts, no jumps. Evidence-based substitution so a red day still does something useful for the tissue.",
            is: "YELLOW = minnkaður skammtur: sama uppbygging, 1–2 færri sett — nóg til að viðhalda án þess að bæta við þreytu á aðlöguðum degi. RED = endurheimtaræfingin: upphitun, ISO-hringur (aftanlæri, nári/Copenhagen, kálfi, öndun) og létt anti-rotation core — engar lyftur, engin hopp. Ritrýnd útskipting svo rauður dagur geri samt eitthvað gagnlegt fyrir vefinn.",
          },
        ],
      },
      {
        heading: { en: "Individual (player) programmes + where it sits", is: "Einstaklings-prógrömm + hvar hún situr" },
        body: [
          {
            en: "You can also make an override for a specific player — e.g. injury or return-to-play — that deviates from the team baseline on the MD-days you choose, within a period. The team plan stays the baseline; the individual template only diverges where it needs to. So a player in rehab gets his own version without breaking the team build.",
            is: "Þú getur líka gert yfirtöku fyrir tiltekinn leikmann — t.d. meiðsli eða endurkomu — sem víkur frá liðsgrunninum á þeim MD-dögum sem þú velur, innan tímabils. Liðsplanið helst grunnurinn; einstaklings-sniðmátið víkur aðeins þar sem það þarf. Svo leikmaður í endurhæfingu fær sína útgáfu án þess að rjúfa liðsuppbygginguna.",
          },
          {
            en: "Where it sits: Today and Squad say green/yellow/red per player; this page defines what green/yellow/red means as an actual strength session. It's the library the daily microdose engine draws from (Rønnestad) — so the readiness verdict turns into a concrete, balanced, readiness-matched session automatically.",
            is: "Hvar hún situr: Today og Squad segja grænt/gult/rautt á hvern leikmann; þessi síða skilgreinir hvað grænt/gult/rautt þýðir sem raunveruleg styrktar-æfing. Hún er safnið sem daglega microdose-vélin sækir í (Rønnestad) — svo reiðuskorsniðurstaðan verður að áþreifanlegri, jafnvægðri, reiðuskors-samstilltri æfingu sjálfkrafa.",
          },
        ],
      },
    ],
  },

  "player-game-report": {
    title: { en: "How to read the Player Game Report", is: "Hvernig á að lesa Leikjaskýrslu leikmanns" },
    videoEmbedUrl: PLAYER_GAME_REPORT_VIDEO,
    intro: {
      en: "This is the printable player report — one player's physical performance in matches, normalised to 90 minutes so a substitute and a starter are comparable. Its central idea splits performance in two: Engine (how much he brings) and Driver (how he moves). The report prints directly and can be handed to the player in a review. Every card is explained below.",
      is: "Þetta er prentanlega leikmannaskýrslan — líkamleg frammistaða eins leikmanns í leikjum, stöðluð á 90 mínútur svo varamaður og byrjunarliðsmaður séu samanburðarhæfir. Miðlæg hugmynd hennar er að skipta frammistöðu í tvennt: Engine (hversu mikið hann skilar) og Driver (hvernig hann hreyfir sig). Skýrsluna má prenta beint og afhenda leikmanninum í starfsmannasamtölum. Hér er hvert kort útskýrt.",
    },
    sections: [
      {
        heading: { en: "A · The header + AI summary", is: "A · Hausinn + AI-samantektin" },
        body: [
          {
            en: "You pick a player and a season, and toggle between 'Per 90 min' and 'Totals'. 'Print / Save PDF' produces a clean document to hand over. The player's age and position are shown, because the interpretation takes them into account.",
            is: "Þú velur leikmann og leiktíð og skiptir milli „Per 90 min“ og „Totals“. „Print / Save PDF“ býr til hreint skjal til að afhenda. Aldur og staða leikmanns eru sýnd, því túlkunin tekur mið af þeim.",
          },
          {
            en: "The AI summary is a plain-language paragraph: where he sits in percentiles (e.g. '79th percentile' for distance), where he ranks in the squad, and the context of age and role ('a lower-intensity profile typical of his age and role'). It is written only from the numbers below and labelled as AI — data first, AI explains.",
            is: "AI-samantektin er málsgrein á mannamáli: hvar hann situr í hundraðshlutum (t.d. „79th percentile“ í vegalengd), hvar hann raðast í hópnum, og samhengi aldurs og hlutverks („lægri ákefð dæmigerð fyrir aldur hans og stöðu“). Hún er skrifuð eingöngu úr tölunum fyrir neðan og merkt sem gervigreind — gögn fyrst, AI útskýrir.",
          },
        ],
      },
      {
        heading: { en: "B · Engine vs Driver (the central idea)", is: "B · Engine vs Driver (miðlæga hugmyndin)" },
        body: [
          {
            en: "Engine (GPS): distance, high-speed running, sprints, top speed — the running he did in that game. It follows role, tactics and score, so it is not a fitness test (Bok et al. 2026) — fitness is judged by the tests.",
            is: "Engine (GPS): vegalengd, háhraðahlaup, spretti, hámarkshraði — hlaupin hans í þeim leik. Þau fylgja hlutverki, leikskipulagi og stöðu leiksins, svo þetta er ekki þolpróf (Bok o.fl. 2026) — formið er metið með prófunum.",
          },
          {
            en: "Driver (IMA): sharp accelerations and decelerations, changes of direction, jumps — how he moves. Two players can have the same engine but a very different driver: one explosive, one steady. The two radars compare each side against the squad median (Virtanen 'Data as a language', Catapult).",
            is: "Driver (IMA): snarpar hröðunar/hemlanir, stefnubreytingar, stökk — hvernig hann hreyfir sig. Tveir leikmenn geta haft sömu vél en gjörólíkan ökumann: einn drífandi og sprengikraftaður, annar jafn og úthaldsmikill. Radarnir tveir bera hvora hlið saman við miðgildi hópsins (Virtanen „Data as a language“, Catapult).",
          },
        ],
      },
      {
        heading: { en: "C · Headline tiles + Form", is: "C · Fyrirsagnaflísar + Form" },
        body: [
          {
            en: "Four headline tiles give a fast read up top: matches with GPS data, total minutes, top speed and high-speed running per 90.",
            is: "Fjórar fyrirsagnaflísar gefa fljótlestur efst: fjöldi leikja með GPS-gögn, heildarmínútur, hámarkshraði og háhraðahlaup á 90.",
          },
          {
            en: "Form — last 3 vs season (e.g. 'Trending down · last 3 of 12'): compares the last three matches to the season average and shows whether the player is trending up or down, with a percentage change on each dimension (Dist, HSR, Sprint, HML, Acc, Dec, CoD). A broad drop can be a fatigue or form signal.",
            is: "Form — síðustu 3 á móti tímabili (t.d. „Trending down · last 3 of 12“): ber síðustu þrjá leiki saman við meðaltal tímabilsins og sýnir hvort leikmaðurinn er á uppleið eða niðurleið, með prósentubreytingu á hverri vídd (Dist, HSR, Sprint, HML, Acc, Dec, CoD). Snörp lækkun víða getur verið þreytu- eða formmerki.",
          },
        ],
      },
      {
        heading: { en: "D · Per-90 vs squad", is: "D · Per-90 vs hópur" },
        body: [
          {
            en: "For each dimension (distance, HSR, sprint, top speed, acceleration, deceleration, change of direction, jumps, hard efforts, HML) you see the per-90 value, where it sits in percentiles ('top 16%'), the squad average and the player's rank (#4 of 19). So you know not just the number but where it stands versus the squad — and per-90 makes a sub and a starter comparable.",
            is: "Fyrir hverja vídd (vegalengd, HSR, spretti, hámarkshraði, hröðun, hemlun, stefnubreytingar, stökk, hörð átök, HML) sérðu gildið á 90, hvar það situr í hundraðshlutum („top 16%“), hópmeðaltalið og röð leikmannsins (#4 af 19). Þannig veistu ekki bara töluna heldur hvar hún stendur miðað við liðið — og per-90 gerir varamann og byrjunarliðsmann samanburðarhæfa.",
          },
        ],
      },
      {
        heading: { en: "E · Match-by-match + stride length", is: "E · Leik-fyrir-leik + skreflengd" },
        body: [
          {
            en: "Bar charts show each match (distance, HSR) with an average line and the opponent, and the table below gives every dimension per match. When match minutes are missing, the row is flagged 'WARM-UP IN NUMBERS' or 'ENTER MINUTES' — because without minutes a sub's warm-up is inside the figures and per-90 is unreliable (missing minutes are flagged, never hidden).",
            is: "Súlurit sýna hvern leik (vegalengd, HSR) með meðaltalslínu og andstæðingi, og taflan neðst gefur hverja vídd á leik. Þegar leikmínútur vantar er röðin merkt „WARM-UP IN NUMBERS“ eða „ENTER MINUTES“ — því án mínútna er upphitun varamanns inni í tölunum og per-90 óáreiðanlegt (vantandi mínútur eru flaggaðar, aldrei faldar).",
          },
          {
            en: "Stride length — last match (e.g. 'Normal · LOW CONF · 5 · 2.52 m vs 2.23 m'): the same stride-length signal as on the IMA page — the ratio of distance to strides in long continuous runs (18 s or more — run length, not speed) against his own big sessions. It's marked 'LOW CONF' until there are enough sessions to trust it: the system states its uncertainty.",
            is: "Stride length — síðasti leikur (t.d. „Normal · LOW CONF · 5 · 2.52 m vs 2.23 m“): sama skreflengdarmerki og á IMA-síðunni — hlutfall vegalengdar og skrefa í löngum samfelldum hlaupum (18 sek eða lengri — lengd hlaups, ekki hraði) borið saman við hans eigin stóru æfingar. Merkt „LOW CONF“ þar til nógu margar æfingar eru til að treysta því: kerfið segir óvissuna.",
          },
        ],
      },
      {
        heading: { en: "F · Read the page in 30 seconds", is: "F · Lestu síðuna á 30 sekúndum" },
        body: [
          {
            en: "Read the AI summary for the plain-language story. Compare the Engine radar with the Driver radar to see whether he's a 'big engine' or a 'sharp driver'. The form tells you if he's trending up or down. The per-90 tiles show where he ranks. Remember: per-90 makes players comparable regardless of minutes, and percentiles are against THIS squad. The point: how much, and how — in one printable report you can hand to the player himself.",
            is: "Lestu AI-samantektina fyrir söguna á mannamáli. Berðu Engine-radarinn saman við Driver-radarinn til að sjá hvort hann er „stór vél“ eða „snarpur ökumaður“. Formið segir hvort hann er á uppleið eða niðurleið. Per-90 flísarnar sýna hvar hann raðast. Mundu: per-90 gerir leikmenn samanburðarhæfa óháð mínútum, og hundraðshlutar eru miðað við ÞENNAN hóp. Kjarninn: hversu mikið, og hvernig — í einni prentanlegri skýrslu sem má afhenda leikmanninum sjálfum.",
          },
        ],
      },
    ],
  },
  "weekly-periodization": {
    title: { en: "How to read Weekly Periodization", is: "Hvernig á að lesa Vikuskipulag" },
    videoEmbedUrl: WEEKLY_PERIODIZATION_VIDEO,
    intro: {
      en: "This chart is the week's shape: for each match-day-relative day (MD+1, MD-1, MD-2…), the squad's average training volume as a share of a full match's demand. It answers 'is the week periodised?' — a taper into and out of the match, a peak mid-week. It's a reference template, not a rule.",
      is: "Þetta graf er lögun vikunnar: fyrir hvern MD-dag (MD+1, MD-1, MD-2…), meðal-æfingamagn hópsins sem hlutfall af kröfu heils leiks. Það svarar „er vikan þrepaskipt?“ — lækkun inn í og út úr leiknum, hámark mið-viku. Þetta er viðmiðunar-sniðmát, ekki regla.",
    },
    sections: [
      {
        heading: { en: "A · What each bar shows", is: "A · Hvað hver súla sýnir" },
        body: [
          {
            en: "Each bar is one MD-day, and its value is the average training volume that day as a % of a full match's total (not a per-90 rate — per-90 inflates short sessions). The 100% line marks a full match. The green band behind each bar is the desirable range for that day.",
            is: "Hver súla er einn MD-dagur, og gildi hennar er meðal-æfingamagn þess dags sem % af heildar-magni heils leiks (ekki per-90 hraði — per-90 blæs upp stuttar sessionir). 100%-línan markar heilan leik. Græna bandið á bak við hverja súlu er æskilega bilið fyrir þann dag.",
          },
        ],
      },
      {
        heading: { en: "B · Reading the shape", is: "B · Að lesa lögunina" },
        body: [
          {
            en: "The desirable band is a typical periodization shape — lowest on MD+1 and MD-1 (recovery and taper), peaking on MD-4 and falling toward the match (MD-3 a step below). It's a reference, not a rule: adjust it to your own model (Martín-García 2018; Akenhead 2016). A bar sitting in its band means the week is shaped as intended; well above or below is where you look.",
            is: "Æskilega bilið er dæmigert vikuskipulag — lægst á MD+1 og MD-1 (endurheimt og lækkun), hámark á MD-4 og lækkar svo nær leik (MD-3 skrefi neðar). Það er viðmið, ekki regla: aðlagaðu að þínu módeli (Martín-García 2018; Akenhead 2016). Súla í sínu bandi þýðir að vikan er löguð eins og til stóð; vel yfir eða undir er þar sem þú horfir.",
          },
        ],
      },
      {
        heading: { en: "C · The MD+1 / MD+2 split", is: "C · MD+1 / MD+2 skiptingin" },
        body: [
          {
            en: "MD+1 and MD+2 are split in two, because the day after a match means different things to different players. Players who played a full shift (≥60 min, MicroPulse's line) are recovering — a low day is correct. Everyone else (subs, limited or no minutes) does a compensatory 'top-up' to replace the match stimulus they missed — a higher day is correct. Each half is judged against its own desirable band (Anderson 2016b; Hills 2020; Nédélec 2012).",
            is: "MD+1 og MD+2 eru skipt í tvennt, því dagurinn eftir leik þýðir ólíka hluti fyrir ólíka leikmenn. Leikmenn sem spiluðu fullan skammt (≥60 mín, viðmið MicroPulse) eru í endurheimt — lágur dagur er réttur. Allir aðrir (varamenn, takmarkaðar eða engar mínútur) gera „top-up“ til að bæta upp leik-áreitið sem þá vantaði — hærri dagur er réttur. Hvor helmingur er metinn gegn sínu eigin æskilega bili (Anderson 2016b; Hills 2020; Nédélec 2012).",
          },
        ],
      },
      {
        heading: { en: "D · Confidence & bottom line", is: "D · Traust & niðurstaða" },
        body: [
          {
            en: "A '!' on a bar means few sessions sit behind it — low confidence, read it lightly. The bottom line: this is context on how the week is shaped, not a verdict on any player. Use it to check the taper and peak, and to see whether your subs are getting their top-up — then adjust to your own model.",
            is: "„!“ á súlu þýðir að fáar sessionir liggja að baki — lítið traust, lestu hana varlega. Niðurstaðan: þetta er samhengi um lögun vikunnar, ekki dómur um neinn leikmann. Notaðu það til að athuga lækkunina og hámarkið, og til að sjá hvort varamenn fá sitt top-up — aðlagaðu svo að þínu módeli.",
          },
        ],
      },
    ],
  },
  "readiness-trends": {
    title: { en: "How to read Readiness Trends", is: "Hvernig á að lesa Readiness-þróun" },
    videoEmbedUrl: READINESS_TRENDS_VIDEO,
    intro: {
      en: "This page isn't about today's colour — it's about one player's direction of travel over the last 30, 60 or 90 days. Is he steady, climbing, or drifting down? It splits the period in half and compares the recent half to the earlier one. Every card is explained below: what the number means, how to read it, the threshold and the citation. It's context — today's green/amber/red still comes only from today's check-in and load.",
      is: "Þessi síða snýst ekki um lit dagsins — hún snýst um stefnu eins leikmanns yfir síðustu 30, 60 eða 90 daga. Er hann stöðugur, á uppleið, eða að síga niður? Hún klofnar tímabilið í tvennt og ber nýlega helminginn saman við þann fyrri. Hér er hvert kort útskýrt: hvað talan þýðir, hvernig á að lesa hana, þröskuldurinn og heimildin. Þetta er samhengi — grænt/gult/rautt í dag kemur enn eingöngu úr innskráningu dagsins og álagi.",
    },
    sections: [
      {
        heading: { en: "A · Direction, not the snapshot", is: "A · Stefna, ekki augnablik" },
        body: [
          {
            en: "Recent vs earlier: it compares average readiness in the recent half of the period against the earlier half. Recent clearly higher → improving; clearly lower → declining; within ~1 point either way → steady. So you see the trajectory, not just the snapshot.",
            is: "Nýlegt vs fyrra: ber saman meðal-readiness í nýlega helmingi tímabilsins við fyrri helminginn. Nýlegt greinilega hærra → á uppleið; greinilega lægra → að síga; innan ~1 stigs hvorn veg → stöðugt. Þannig sérðu stefnuna, ekki bara augnabliksmyndina.",
          },
          {
            en: "The plain verdict: one line — 'readiness steady over the last 30 days' — with a trajectory badge. Under it three sentences: how average readiness moved (out of 25); whether form is above or below his own norm (STEN); and how many times the system eased the load. Verdict → why → detail.",
            is: "Dómurinn í venjulegu máli: ein lína — „readiness steady over the last 30 days“ — með stefnu-merki. Undir henni þrjár setningar: hvernig meðal-readiness færðist (af 25); hvort formið er yfir eða undir hans eigin venju (STEN); og hversu oft kerfið minnkaði álagið. Dómur → af hverju → smáatriði.",
          },
        ],
      },
      {
        heading: { en: "B · The badge and the KPIs", is: "B · Stefnu-merkið og KPI" },
        body: [
          {
            en: "The trajectory comes from a half-vs-half of his readiness (out of 25). Improving (Δ > +1): recent half clearly above the earlier — form is climbing. Steady (−1 … +1): within ~1 point either way — for most of the season this is exactly what you want. Declining (Δ < −1): recent half clearly below — worth a closer look at sleep, load, stress.",
            is: "Stefnan kemur úr helmingur-á-móti-helmingi af readiness hans (af 25). Á uppleið (Δ > +1): nýlegi helmingurinn greinilega yfir þeim fyrri — formið er að batna. Stöðugt (−1 … +1): innan ~1 stigs hvorn veg — yfir stóran hluta tímabilsins er þetta einmitt það sem þú vilt. Að síga (Δ < −1): nýlegi helmingurinn greinilega undir — þess virði að skoða svefn, álag, streitu.",
          },
          {
            en: "Five KPIs sit under the verdict, the period at a glance: average readiness (out of 25), average STEN (out of 10), check-in rate (%), Days RECOVERY and Days REDUCED — how often the system called for easing off.",
            is: "Fimm KPI sitja undir dómnum, tímabilið í hnotskurn: meðal-readiness (af 25), meðal-STEN (af 10), innskráningar-hlutfall (%), Dagar RECOVERY og Dagar REDUCED — hversu oft kerfið kallaði á minnkað álag.",
          },
        ],
      },
      {
        heading: { en: "C · STEN and the fatigue markers", is: "C · STEN og þreytu-merkin" },
        body: [
          {
            en: "STEN is a standardised 1–10 score against HIS own baseline — not the squad's. 5–6 is usual; higher = fresher than normal; lower = more fatigued. That's how you compare a player to himself, fairly (personal norm, Rebelo 2026).",
            is: "STEN er stöðluð einkunn 1–10 borin saman við HANS eigin grunnlínu — ekki liðsins. 5–6 er venjulegt; hærra = ferskari en vanalega; lægra = þreyttari. Þannig berðu leikmann saman við sjálfan sig, sanngjarnt (persónulegt norm, Rebelo 2026).",
          },
          {
            en: "RECOVERY / REDUCED counts the days the system recommended easing the load. Several of them — especially with falling readiness — is the pattern that can point to accumulating fatigue — more telling than any single bad day (Gabbett 2016, Buchheit 2014, Saw 2016). And three trend lines put subjective next to objective: readiness (0–25), STEN (1–10 with the 5–6 baseline marked), and total running distance (Catapult) per session — how he feels beside what he actually did.",
            is: "RECOVERY / REDUCED telur dagana sem kerfið mælti með minnkuðu álagi. Nokkrir slíkir — sérstaklega með fallandi readiness — er mynstrið sem getur bent á uppsafnaða þreytu — segir meira en einn slæmur dagur (Gabbett 2016, Buchheit 2014, Saw 2016). Og þrjár þróunarlínur setja huglægt við hlið hlutlægs: readiness (0–25), STEN (1–10 með 5–6 grunnlínuna merkta), og heildar-hlaupavegalengd (Catapult) per æfingu — hvernig honum líður við hlið þess sem hann raunverulega gerði.",
          },
        ],
      },
      {
        heading: { en: "D · Confidence, history and boundaries", is: "D · Öryggi, saga og mörk" },
        body: [
          {
            en: "Confidence & period: each summary says how many days it rests on. A trend from nearly every day is trustworthy; a sparse one is flagged as such (no-data ≠ zero). You can widen the lens to 60 or 90 days with one tap. And the daily history — every check-in that builds the trend, readiness, STEN and the day's action, newest first — sits under a fold: the verdict and the shape come first, the table is there only when you want to audit it.",
            is: "Öryggi og tímabil: hvert yfirlit segir á hversu mörgum dögum það byggir. Þróun úr nánast öllum dögum er traust; strjál þróun er flögguð sem slík (no-data ≠ núll). Þú getur víkkað linsuna í 60 eða 90 daga með einum smelli. Og dagleg saga — allar innskráningar sem byggja þróunina, readiness, STEN og aðgerð dagsins, nýjast fyrst — situr undir samfellu: dómurinn og formið koma fyrst, taflan er þarna aðeins þegar þú vilt sannreyna.",
          },
          {
            en: "The bottom line: a trend says more than a single day — slowly falling readiness, or a run of REDUCED days, can point to accumulating fatigue (Gabbett 2016, Buchheit 2014, Saw 2016). But it's context: today's green / amber / red comes only from today's check-in and load — this page tells you which direction he's heading.",
            is: "Niðurstaðan: þróun segir meira en einn dagur — hægt fallandi readiness, eða röð REDUCED-daga, getur bent á uppsafnaða þreytu (Gabbett 2016, Buchheit 2014, Saw 2016). En þetta er samhengi: grænt / gult / rautt í dag kemur eingöngu úr innskráningu dagsins og álagi — þessi síða segir þér í hvaða átt hann stefnir.",
          },
        ],
      },
    ],
  },
  "readiness-swings": {
    title: { en: "How to read Readiness Swings", is: "Hvernig á að lesa Readiness-sveiflur" },
    videoEmbedUrl: READINESS_SWINGS_VIDEO,
    intro: {
      en: "This page doesn't ask how ready a player is today — it asks how steady he has been, day to day, over the last 10 days. Stable is good; big swings often flag poor recovery, off-field stress or irregular sleep. The list is sorted most-volatile first. Every card is explained below: what the number means, how to read it, the threshold and the action. It's context, not a verdict — today's green/amber/red still comes only from today's check-in and load.",
      is: "Þessi síða spyr ekki hversu tilbúinn leikmaður er í dag — hún spyr hversu stöðugur hann hefur verið, dag frá degi, síðustu 10 daga. Stöðugleiki er góður; stórar sveiflur flagga oft lélega endurheimt, álag utan vallar eða óreglulegan svefn. Listinn er raðaður mest-sveiflukenndur efst. Hér er hvert kort útskýrt: hvað talan þýðir, hvernig á að lesa hana, þröskuldurinn og aðgerðin. Þetta er samhengi, ekki dómur — grænt/gult/rautt í dag kemur enn eingöngu úr innskráningu dagsins og álagi.",
    },
    sections: [
      {
        heading: { en: "A · What it measures", is: "A · Hvað þetta mælir" },
        body: [
          {
            en: "Day-to-day swing: it measures how much a player's daily readiness moves from one day to the next. A steady player is easy to plan for; a jumpy one is often carrying hidden load. Stable is good — a big swing is worth a word before you load him hard. The list is sorted most-volatile first.",
            is: "Dag-frá-degi sveifla: mælir hversu mikið dagleg reiðuskor leikmanns færist frá einum degi til þess næsta. Stöðugur leikmaður er auðvelt að skipuleggja; sá sem sveiflast ber oft falið álag. Stöðugt er gott — stór sveifla er þess virði að taka spjall áður en þú hleður hann þungt. Listinn er raðaður mest-sveiflukenndur efst.",
          },
          {
            en: "The four signals: four signals drive the swing, all on 0–100 (0 = bad, 100 = great): the check-in score; the Z-score (how today compares to his own norm) plus ΔZ (its day-to-day change); soreness (inverted — higher = less sore); and sleep (mood, energy and stress feed in too).",
            is: "Merkin fjögur: fjögur merki knýja sveifluna, öll á 0–100 (0 = slæmt, 100 = frábært): innskráningarskor; Z-skor (hvernig í dag ber saman við eigið norm) + ΔZ (dagbreytingin); harðsperrur (öfugsnúið — hærra = minni harðsperrur); og svefn (líðan, orka og streita fæða líka inn).",
          },
        ],
      },
      {
        heading: { en: "B · The score and the bands", is: "B · Skorið og böndin" },
        body: [
          {
            en: "One score 0–100 — bigger means more day-to-day movement — in three bands. Stable (0–32): steady recent profile, easy to plan for, no action. Moderate (33–65): some short-term fluctuation — keep an eye today, no need to pull back without more signals. High (66–100): marked day-to-day variability — worth a word before loading hard; check sleep, stress, soreness.",
            is: "Eitt skor 0–100 — stærra þýðir meiri dag-frá-degi hreyfing — í þremur böndum. Stöðugt (0–32): stöðugt nýlegt snið, auðvelt að skipuleggja, engin aðgerð. Miðlungs (33–65): nokkur skammtíma-sveifla — fylgstu með í dag, engin þörf á að draga úr án fleiri merkja. Há (66–100): áberandi dag-frá-degi breytileiki — þess virði að taka spjall áður en þú hleður þungt; athuga svefn, streitu, harðsperrur.",
          },
          {
            en: "How it's computed: for each signal, the change from day to day over the last week of check-ins, each signal on its own scale (so a small check-in wobble and a small sleep wobble count the same), averaged into one number. The jargon — Z-score, ΔZ, normalisation (personal norm, Rebelo 2026) — lives behind the compute toggle.",
            is: "Hvernig reiknað: fyrir hvert merki, breytingin milli daga yfir síðustu vikuna af innskráningum, hvert merki á eigin kvarða (svo lítil innskráningar-sveifla og lítil svefn-sveifla vega jafnt), og meðaltal í eina tölu. Fagmálið — Z-skor, ΔZ, normun (persónulegt norm, Rebelo 2026) — er á bak við compute-rofann.",
          },
        ],
      },
      {
        heading: { en: "C · Why and confidence", is: "C · Af hverju og öryggi" },
        body: [
          {
            en: "Never a bare number. 'Driven mostly by' names the 1–2 signals actually doing the moving — so you know whether it's his norm, his sleep or his soreness before you open any detail (the plain 'why'). And every flag gets a counterfactual: it holds the single biggest driver steady and shows the band he'd fall to — turning 'he's a bit jumpy' into 'his sleep is the whole story'.",
            is: "Aldrei ber tala. „Knúið aðallega af“ nefnir 1–2 merkin sem raunverulega sveiflast — svo þú veist hvort það er normið hans, svefninn eða harðsperrurnar áður en þú opnar smáatriði (hið einfalda „af hverju“). Og hvert flagg fær gagnávik: heldur stærsta drifkraftinum stöðugum og sýnir bandið sem hann félli í — breytir „hann er svolítið sveiflukenndur“ í „svefninn hans er öll sagan“.",
          },
          {
            en: "Confidence: each card says how many days he actually checked in. Fewer than 3 check-ins → 'not enough data', never a guessed score. Missing days show as missing — never counted as a zero (no-data ≠ zero, minimum 3 days).",
            is: "Öryggi: hvert kort segir hversu marga daga hann skráði sig í raun. Færri en 3 innskráningar → „ekki nóg gögn“, aldrei ágiskað skor. Vantandi dagar birtast sem vantandi — aldrei taldir sem núll (no-data ≠ núll, lágmark 3 dagar).",
          },
        ],
      },
      {
        heading: { en: "D · Action and boundaries", is: "D · Aðgerð og mörk" },
        body: [
          {
            en: "Each card ends with a suggestion, not an order. Moderate: keep an eye today. High: have a word before loading hard. Volatility prompts a conversation — it never cuts load on its own. The coach decides.",
            is: "Hvert kort endar á tillögu, ekki skipun. Miðlungs: fylgstu með í dag. Há: taktu spjall áður en þú hleður þungt. Sveifla vekur samtal — hún klippir aldrei álag ein og sér. Þjálfarinn ræður.",
          },
          {
            en: "The bottom line: readiness swings is context about the last 10 days — a prompt to check in, not a verdict. Today's green / amber / red comes only from today's check-in and load: a steady player can be red and a volatile one green. It tells you who is worth a word; the daily decision sits where it was.",
            is: "Niðurstaðan: readiness-sveiflur eru samhengi um síðustu 10 daga — ábending um að taka stöðuna, ekki dómur. Grænt / gult / rautt í dag kemur eingöngu úr innskráningu dagsins og álagi: stöðugur leikmaður getur verið rauður og sveiflukenndur grænn. Hún segir þér hver er þess virði að spjalla við; dagsákvörðunin situr þar sem hún var.",
          },
        ],
      },
    ],
  },
  "force-plate-assessment": {
    title: { en: "How to read the Force-Plate Assessment", is: "Hvernig á að lesa Kraftplötu-matið" },
    videoEmbedUrl: "https://player.vimeo.com/video/1215303988?h=fd90efcfcf&title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479",
    intro: {
      en: "This screen turns VALD ForceDecks force-plate tests into one readiness picture: is the player physically ready for full intensity, or does something need attention first? You read it top to bottom — verdict, then why, then the numbers. Every card is explained below: what the number means, how to read it, the threshold and the citation. It is descriptive: it tells you where to look and guides return-to-play and targeted work, but it never moves the readiness colour.",
      is: "Þessi skjár breytir VALD ForceDecks kraftplötu-prófum í eina readiness-mynd: er leikmaðurinn líkamlega tilbúinn í fulla ákefð, eða þarf eitthvað athygli fyrst? Þú lest hann ofan frá og niður — niðurstaða, svo af hverju, svo tölurnar. Hér er hvert kort útskýrt: hvað talan þýðir, hvernig á að lesa hana, þröskuldurinn og heimildin. Þetta er lýsandi: það segir þér hvert á að líta og stýrir aftur-í-leik og markvissri vinnu, en hreyfir aldrei readiness-litinn.",
    },
    sections: [
      {
        heading: { en: "A · Honesty and the verdict", is: "A · Heiðarleiki og niðurstaða" },
        body: [
          {
            en: "Partial battery banner: the strip at the top lists which tests are in (e.g. CMJ, change-of-direction) and which are still pending. A missing test shows as pending — never a zero, never a pass. So you see how complete the picture is before you trust the colour (no-data ≠ zero).",
            is: "Partial battery-borðinn: bláröndin efst segir hvaða próf eru komin (t.d. CMJ, stefnubreyting) og hver eru enn í bið. Próf sem vantar birtist sem „pending“ — aldrei sem núll og aldrei sem staðið. Þannig sérðu hversu heil myndin er áður en þú treystir litnum (no-data ≠ núll).",
          },
          {
            en: "The verdict: the colour comes from fixed clinical thresholds — the same rule for every player, every time — and shows the tally (e.g. 1 of 3 measured criteria met). Rules decide, not AI. If a coach overrides the decision, the reason is logged (auditable).",
            is: "Niðurstaðan: liturinn kemur frá föstum klínískum þröskuldum — sama regla á alla leikmenn, alltaf — og sýnir talninguna (t.d. 1 af 3 mældum skilyrðum uppfyllt). Reglur ráða, ekki AI. Ef þjálfari hnekkir ákvörðun er ástæðan skráð (yfirsýn skráð).",
          },
        ],
      },
      {
        heading: { en: "B · The why — domain status and AI", is: "B · Af hverju — svæðastaða og AI" },
        body: [
          {
            en: "Domain status: the tests are grouped into plain areas, each with its own light and one key finding (e.g. Bilateral Jump amber at 11.1% jump asymmetry; Movement Control red at 35.0% high-intensity change-of-direction asymmetry). You see the problem before opening a number — this is the ~15-second read.",
            is: "Svæðastaða: prófin eru flokkuð í einföld svæði, hvert með sínum lit og einni lykiltölu (t.d. Bilateral Jump gult við 11,1% stökk-ósamhverfu; Movement Control rautt við 35,0% stefnubreytinga-ósamhverfu í hárri ákefð). Þú sérð vandann áður en þú opnar tölu — þetta er ~15 sekúndna lesturinn.",
          },
          {
            en: "Executive summary (AI): the AI summary only rephrases the statuses the rules compute — it decides nothing. It is always labelled as AI, names the model, and a Show-facts-used button reveals the exact numbers it was given. You generate it when you want the prose; the verdict stands without it. Rules decide, AI explains.",
            is: "AI-samantekt: hún umorðar aðeins stöðurnar sem reglurnar reikna — hún ræður engu. Hún er alltaf merkt sem AI, nefnir líkanið, og „Show facts used“ sýnir nákvæmlega tölurnar sem hún fékk. Þú býrð hana til þegar þú vilt textann; niðurstaðan stendur án hennar. Reglur ráða, AI útskýrir.",
          },
        ],
      },
      {
        heading: { en: "C · The numbers — benchmarks and metric cards", is: "C · Tölurnar — benchmarks og mælikort" },
        body: [
          {
            en: "Each benchmark shows the target (the rule) next to the measurement, so the colour is never a mystery. Bilateral jump height (CMJ) is peak height in the two-legged jump — a baseline of lower-body explosiveness; above 40 cm meets the target. CMJ limb asymmetry is the left–right difference (|L−R|/avg); above ~10% is watched — a common flag line, not a tested cut-off (Parkinson 2021); a clear link to injury has not been shown (Helme 2021).",
            is: "Hvert benchmark sýnir viðmiðið (regluna) við hliðina á mælingunni, svo liturinn er aldrei ráðgáta. Bilateral jump height (CMJ) er hámarks stökkhæð í tvífætta stökkinu — grunnmælikvarði á sprengikraft neðri líkama; yfir 40 cm stenst viðmiðið. CMJ limb asymmetry er munurinn á vinstri/hægri (|L−R|/meðaltal); yfir ~10% er fylgst með — algeng viðmiðunarlína, ekki prófuð mörk (Parkinson 2021); skýr tengsl við meiðsli hafa ekki sýnt sig (Helme 2021).",
          },
          {
            en: "The CMJ card opens into detail — jump height, RSI-modified (reactive strength: how fast the landing becomes take-off), peak power and asymmetry; the CMJ is widely used to monitor neuromuscular fatigue (Claudino 2017). Change-of-Direction (14d) counts the hard cuts each side over 14 days and the gap; MicroPulse flags the high-intensity asymmetry (not tested against injury; Helme 2021) — medium/low is usually just a positional habit. Pending tests (e.g. IMTP) show dashes, not zeros; when they arrive they raise confidence in the verdict.",
            is: "CMJ-kortið opnast í smáatriði — stökkhæð, RSI-modified (viðbragðskraftur: hversu hratt lending verður að fráspyrnu), hámarksafl og ósamhverfa; CMJ er mikið notað til að fylgjast með tauga-vöðva þreytu (Claudino 2017). Change-of-Direction (14d) telur hörðu stefnubreytingarnar hvoru megin síðustu 14 daga og bilið; MicroPulse flaggar há-ákefðar ósamhverfuna (ekki prófað gegn meiðslum; Helme 2021) — miðlungs/lág er oftast bara stöðuvani. Bið-próf (t.d. IMTP) birtast með strikum, ekki núllum; þegar þau koma hækka þau öryggi niðurstöðunnar.",
          },
        ],
      },
      {
        heading: { en: "D · Coach input, recommendations and bottom line", is: "D · Mat þjálfara, tillögur og niðurstaða" },
        body: [
          {
            en: "Dynamic valgus is the one field you fill in yourself: the knee collapsing inward, judged from video. It is marked coach-assessed (manual) so it's never confused with a measured value — it keeps the coach's eye in the system without pretending to be a plate reading.",
            is: "Dynamic valgus er eina reitinn sem þú fyllir sjálfur: hné sem fellur inn, metið af myndbandi. Það er merkt „coach-assessed (manual)“ svo það ruglast aldrei við mælda tölu — heldur auga þjálfarans inni í kerfinu án þess að þykjast vera plötumæling.",
          },
          {
            en: "Recommendations follow straight from the flags (e.g. work the change-of-direction asymmetry with unilateral deceleration and cutting; monitor the jump asymmetry and re-test before full load; complete the pending tests to raise confidence). Nothing appears that doesn't trace back to a number above. Bottom line: force-plate numbers are descriptive and carry their threshold and citation — they guide return-to-play and targeted work, but green/amber/red come only from check-ins and load.",
            is: "Tillögurnar leiða beint af flöggunum (t.d. vinna í stefnubreytinga-ósamhverfunni með einfætts hemlun og cutting; fylgjast með stökk-ósamhverfunni og endurprófa fyrir fullt álag; klára biðprófin til að auka öryggi). Ekkert birtist sem ekki rekur sig í tölu ofar. Niðurstaðan: kraftplötu-tölur eru lýsandi og bera þröskuld sinn og heimild — þær stýra aftur-í-leik og markvissri vinnu, en grænt/gult/rautt kemur eingöngu úr innskráningum og álagi.",
          },
        ],
      },
    ],
  },
  "player-stats": {
    title: { en: "How to read Player Season Analysis", is: "Hvernig á að lesa Leikmanna-tímabilsgreiningu" },
    videoEmbedUrl: PLAYER_SEASON_ANALYSIS_VIDEO,
    intro: {
      en: "This page brings Wyscout football output — goals, assists, minutes, and the deep passing/shooting/duel metrics — into MicroPulse and sits it beside the physical GPS/IMA data the app already holds, so you can read what a player did on the ball next to how he moved. It is descriptive football data: it never changes a player's readiness colour or the daily training decision, and every value shows where it came from.",
      is: "Þessi síða flytur Wyscout fótbolta-afköst — mörk, stoðsendingar, mínútur, og djúpu sendinga-/skot-/einvígis-mælana — inn í MicroPulse og setur þau við hlið líkamlegu GPS/IMA gagnanna sem appið geymir nú þegar, svo þú getir lesið hvað leikmaður gerði með boltann við hlið þess hvernig hann hreyfði sig. Þetta eru lýsandi fótbolta-gögn: þau breyta aldrei reiðuskorslit leikmanns né dags-æfingaákvörðuninni, og hvert gildi sýnir hvaðan það kom.",
    },
    sections: [
      {
        heading: { en: "The three tabs", is: "Fliparnir þrír" },
        body: [
          {
            en: "Import is where you load a Wyscout export and link its players to your squad. Players shows each linked player's season football stats beside his physical season output. Matches shows the same, but per match — football and GPS/IMA for the one game. Most days you live on the Players tab; you only open Import when a new export lands.",
            is: "Innflutningur er þar sem þú hleður inn Wyscout-skrá og tengir leikmenn hennar við þinn hóp. Leikmenn sýnir árs-fótbolta-tölfræði hvers tengds leikmanns við hlið líkamlegs árs-afkasts hans. Leikir sýnir það sama, en per leik — fótbolti og GPS/IMA fyrir einn leik. Flesta daga ertu á Leikmenn-flipanum; þú opnar Innflutning aðeins þegar ný skrá kemur.",
          },
        ],
      },
      {
        heading: { en: "Import & mapping — a name is matched once", is: "Innflutningur & tenging — nafn er tengt einu sinni" },
        body: [
          {
            en: "Upload the Wyscout Excel (Advanced Search → All columns) and a season; the page parses it and matches each Wyscout name to your squad. Exact matches auto-link (green). Near-misses land in a review list for you to confirm or correct — no low-confidence guess is ever saved silently. Anyone it can't match stays visible as unmatched (never dropped, never guessed onto the wrong player). Every confirmed link is remembered, so it's a one-time cost per player.",
            is: "Hladdu upp Wyscout Excel-inu (Advanced Search → All columns) og tímabili; síðan greinir það og tengir hvert Wyscout-nafn við þinn hóp. Nákvæmar samsvaranir tengjast sjálfkrafa (grænt). Nálægar samsvaranir fara í yfirferðar-lista til að þú staðfestir eða leiðréttir — engin lág-vissu ágiskun er nokkurn tíma vistuð þögult. Þeir sem ekki tekst að tengja haldast sýnilegir sem ótengdir (aldrei hent, aldrei giskað á rangan leikmann). Hver staðfest tenging er munuð, svo það er einskiptis-kostnaður per leikmann.",
          },
        ],
      },
      {
        heading: { en: "Players — football beside physical", is: "Leikmenn — fótbolti við hlið líkamlegs" },
        body: [
          {
            en: "Each row is one player: on the left his Wyscout season football (minutes, goals, assists, xG, shots, pass %); on the right his MicroPulse physical for the same season (sessions, total distance, top speed, player load, match minutes). Open a row to see all of Wyscout's metrics and the provenance — which export, and when it synced. This is season TOTALS: it answers “what has he produced, and what has his body done, this season”.",
            is: "Hver röð er einn leikmaður: vinstra megin Wyscout árs-fótbolti hans (mínútur, mörk, stoðsendingar, xG, skot, sending %); hægra megin MicroPulse líkamlegt fyrir sama tímabil (æfingar, heildarvegalengd, hámarkshraði, player load, leikmínútur). Opnaðu röð til að sjá alla Wyscout-mælana og upprunann — hvaða skrá, og hvenær hún samstilltist. Þetta eru árs-SAMTÖLUR: það svarar „hvað hefur hann framleitt, og hvað hefur líkami hans gert, þetta tímabil“.",
          },
        ],
      },
      {
        heading: { en: "Matches — and the honest limit", is: "Leikir — og heiðarlega markið" },
        body: [
          {
            en: "The Matches tab pairs a player's football and physical for the SAME game (matched on player and match date). Right now it shows a labelled empty state — “Per-match football stats need the Wyscout Data API — not yet connected” — because Wyscout has no per-match Excel export (only a metered PDF, which we don't use), so per-match football can only come from the Wyscout Data API add-on. The view is built and ready; it fills in automatically once that API is connected. Season stats (the Players tab) work today with just the Excel export.",
            is: "Leikir-flipinn parar fótbolta og líkamlegt leikmanns fyrir SAMA leik (tengt á leikmann og leikdag). Núna sýnir hann merkta tóma stöðu — „Per-leik fótboltatölur þurfa Wyscout Data API — ekki tengt enn“ — því Wyscout hefur ekkert per-leik Excel-útflutning (aðeins mælt PDF, sem við notum ekki), svo per-leik fótbolti getur aðeins komið frá Wyscout Data API viðbótinni. Sýnin er byggð og tilbúin; hún fyllist sjálfkrafa um leið og það API er tengt. Árs-tölur (Leikmenn-flipinn) virka í dag með bara Excel-skránni.",
          },
        ],
      },
    ],
  },

  "player-stats-basketball": {
    title: { en: "How to read Player Season Analysis", is: "Hvernig á að lesa Leikmanna-tímabilsgreiningu" },
    intro: {
      en: "This page brings each player's season box-score — points, rebounds, assists, and the shooting and efficiency numbers — into MicroPulse and sits it beside the physical load the app already holds, so you can read what a player produced on the court next to how his body was working. It is descriptive basketball data: it never changes a player's readiness colour or the daily training decision, and every value shows where it came from.",
      is: "Þessi síða flytur leikjatölur hvers leikmanns á tímabilinu — stig, fráköst, stoðsendingar, og skot- og nýtingartölur — inn í MicroPulse og setur þær við hlið líkamlega álagsins sem appið geymir nú þegar, svo þú getir lesið hvað leikmaður framleiddi á vellinum við hlið þess hvernig líkami hans vann. Þetta eru lýsandi körfubolta-gögn: þau breyta aldrei reiðuskorslit leikmanns né dags-æfingaákvörðuninni, og hvert gildi sýnir hvaðan það kom.",
    },
    sections: [
      {
        heading: { en: "Stats are picked for the position", is: "Tölurnar eru valdar eftir stöðu" },
        body: [
          {
            en: "Every player shares a core — games, minutes, points, rebounds, assists and field-goal % — and then sees the stats that matter for his role: a guard's shooting, assist-to-turnover and steals; a wing's scoring and two-way work; a big's rebounding, blocks and interior efficiency. Counting stats are per game, so they compare fairly whether a player logged 300 minutes or 700.",
            is: "Allir leikmenn deila kjarna — leikir, mínútur, stig, fráköst, stoðsendingar og vallarskotnýting — og sjá svo tölurnar sem skipta máli fyrir hlutverk þeirra: skot, stoðs./tapaða og stolna hjá bakverði; skorun og tveggja-enda vinnu hjá framverði; fráköst, varin skot og nýtingu undir körfu hjá miðherja. Talningar eru per leik, svo þær bera saman sanngjarnt hvort sem leikmaður spilaði 300 eða 700 mínútur.",
          },
        ],
      },
      {
        heading: { en: "Box score beside physical load", is: "Leikjatölur við hlið líkamlegs álags" },
        body: [
          {
            en: "Each row is one player: on the left his season box-score; on the right his MicroPulse physical load for the same season (sessions, player load, match minutes). Indoor basketball has no GPS, so there's no distance or top speed — the load columns show session load only, and fill in once tracking is recorded. Open a row to see every box-score metric (true shooting %, efficiency, per-game splits) and the provenance — where the numbers came from and when.",
            is: "Hver röð er einn leikmaður: vinstra megin leikjatölur tímabilsins; hægra megin MicroPulse líkamlegt álag fyrir sama tímabil (æfingar, player load, leikmínútur). Innanhúss-körfubolti hefur engan GPS, svo það er engin vegalengd eða hámarkshraði — álags-dálkarnir sýna aðeins æfingaálag og fyllast þegar mælingar berast. Opnaðu röð til að sjá alla leikjatölu-mælana (raunskotnýtingu, nýtingarstig, per-leik skiptingar) og upprunann — hvaðan tölurnar komu og hvenær.",
          },
        ],
      },
      {
        heading: { en: "The AI summary explains, it never decides", is: "AI-samantektin útskýrir, hún ákveður aldrei" },
        body: [
          {
            en: "Open a player's card and you can generate a short AI season summary. It only rephrases the numbers already shown — it invents nothing, cites the real stats, and says nothing about readiness, fitness to play, or selection. Rules and your eye decide; the AI just puts the box score into a sentence.",
            is: "Opnaðu kort leikmanns og þú getur búið til stutta AI-samantekt tímabilsins. Hún umorðar aðeins tölurnar sem þegar eru sýndar — hún býr ekkert til, vitnar í raunverulegu tölurnar, og segir ekkert um reiðuskor, hæfi til leiks eða val. Reglur og þitt auga ákveða; AI setur bara leikjatölurnar í setningu.",
          },
        ],
      },
    ],
  },

  "total-player-analysis": {
    title: { en: "How to read Total Player Analysis", is: "Hvernig á að lesa Heildar leikmannagreiningu" },
    videoEmbedUrl: TOTAL_PLAYER_ANALYSIS_VIDEO,
    intro: {
      en: "This page reads one player on two separate axes — as a footballer (his on-the-ball season output) and as an athlete (his physical qualities from GPS, force plates and VBT) — and never blends them into a single score. It shows where he is strong and weak on each axis, whether the physical shows up on the pitch, and what training would close the gaps. It is descriptive performance context: it never changes a player's readiness colour, load, or the daily decision, and it is never a medical or injury judgement.",
      is: "Þessi síða les einn leikmann á tveimur aðskildum ásum — sem fótboltamann (afköst hans með boltann á tímabilinu) og sem íþróttamann (líkamlega eiginleika úr GPS, kraftplötum og VBT) — og blandar þeim aldrei í eina einkunn. Hún sýnir hvar hann er sterkur og veikur á hvorum ási, hvort líkamlega skilar sér á völlinn, og hvaða þjálfun myndi loka götunum. Þetta er lýsandi frammistöðu-samhengi: það breytir aldrei reiðuskorslit leikmanns, álagi né daglegu ákvörðuninni, og er aldrei læknis- eða meiðsla-mat.",
    },
    sections: [
      {
        heading: { en: "Two reads, never blended", is: "Tveir lestrar, aldrei blandað" },
        body: [
          {
            en: "Pick a player and you get two radars side by side: the footballer (his per-90 percentiles vs the squad) and the athlete (his physical qualities from GPS, force plates, VBT, strength tests and field tests — speed, accelerations and changes of direction in games, deceleration, reactive power, max strength per kg, power output, work capacity, fitness, robustness, and, when tested, hamstring and groin strength, the 10 m sprint, the 505 turn and his second-half intensity). They stay separate on purpose: a strong athlete can be a developing footballer, and the opposite, and one number would hide that. The one-line verdict at the top is the glance; the two panels are the why.",
            is: "Veldu leikmann og þú færð tvö ratsjár-kort hlið við hlið: fótboltamanninn (percentíl á 90 vs liðið) og íþróttamanninn (líkamlega eiginleika úr GPS, kraftplötum, VBT, styrkprófum og vallarprófum — hraða, hraðanir og stefnubreytingar í leikjum, hemlun, viðbragðskraft, hámarkskraft á kíló, aflframleiðslu, vinnugetu, þol, samhverfu og, þegar prófað hefur verið, aftanlæris- og nárastyrk, 10 m sprett, 505-snúning og hvernig hann heldur út leikinn). Þeir haldast aðskildir viljandi: sterkur íþróttamaður getur verið fótboltamaður í þróun, og öfugt, og ein tala myndi fela það. Ein-línu dómurinn efst er svipmyndin; kortin tvö eru af hverju.",
          },
        ],
      },
      {
        heading: { en: "Percentiles are within his own squad and position", is: "Percentíl eru innan hans eigin liðs og stöðu" },
        body: [
          {
            en: "Every quality is ranked against his own team-mates, and against the same position group where there are enough of them (it falls back to the whole squad and says so). A number like \"32 km/h\" means little on its own — the percentile tells you whether that is fast for a centre-back or ordinary for a winger. Each value carries its source and date, and a confidence, so you can see how solid the read is.",
            is: "Hver eiginleiki er raðað gegn eigin liðsfélögum, og gegn sömu stöðu þegar nógu margir eru til (fer annars í allt liðið og segir frá því). Tala eins og „32 km/klst\" segir lítið ein og sér — percentílið segir þér hvort það sé hratt fyrir miðvörð eða venjulegt fyrir kantmann. Hvert gildi ber uppruna sinn og dagsetningu, og vissu, svo þú sjáir hversu traustur lesturinn er.",
          },
        ],
      },
      {
        heading: { en: "The cross-links — does the physical show up in games?", is: "Þvert-á-ása — skilar líkamlega sér í leiki?" },
        body: [
          {
            en: "Below the radars are the translation flags — the read no siloed tool gives. They fire only when both sides have data and cite both numbers: \"gym strength not translating to the pitch\", \"covers the ground but low end-product\", \"quick, but light involvement in possession\", \"high aerobic fitness but drops off in the second half\", \"quick over 10 m in the test but few accelerations in games\", \"sharp on the 505 but few changes of direction in games\". They are descriptive associations, not predictions, and are there to start a conversation, not to grade the player.",
            is: "Undir ratsjánum eru þýðingar-flöggin — lesturinn sem ekkert sílóað verkfæri gefur. Þau kvikna aðeins þegar báðir ásar hafa gögn og vitna í báðar tölurnar: „ræktarstyrkur skilar sér ekki á völlinn\", „vinnur mikið en lítil lokaafurð\", „hraður en lítil þátttaka í uppbyggingu\", „mikið þol en dalar í seinni hálfleik\", „fljótur fyrstu 10 m í prófi en fáar hraðanir í leikjum\", „snöggur í 505 en fáar stefnubreytingar í leikjum\". Þetta eru lýsandi tengsl, ekki spár, og eru til að hefja samtal, ekki til að gefa leikmanni einkunn.",
          },
        ],
      },
      {
        heading: { en: "Analysis-only qualities, trend and the side blocks", is: "Eiginleikar bara í greiningunni, þróun og hliðarkassarnir" },
        body: [
          {
            en: "Hamstring strength (NordBord), groin strength (ForceFrame inner pads), second-half intensity (second half vs first, from 3 matches — context, not a fitness verdict), the 10 m sprint, the 505 turn and time lost turning are shown on the radar and in the table, but they never change a player's training plan — only the original qualities steer plans. The sprints and the 505 are recorded on Conditioning's team test-day table (seconds, two decimals; 505 left and right in one row); the newest test wins. Accelerations and changes of direction \"in games\" are how many he does; the 10 m sprint and the 505 are how fast he can. \"Time lost turning\" (the COD deficit, Nimphius 2016) is his 505 time minus his 10 m time from the same day: the turn on its own, so a fast sprinter is not rated a good turner just for being fast. An arrow next to a strength or gap shows its trend once there are 3 or more measurements (↗ improving, → steady, ↘ dropping). The Running profile and Left–right balance blocks are shown, not judged: speed reserve, MAS, top speed and the sprint times; and each test's left–right gap, with the 10–15 % line only where the system already has one.",
            is: "Aftanlærisstyrkur (NordBord), nárastyrkur (ForceFrame, innri púðar), heldur út leikinn (seinni á móti fyrri hálfleik, úr 3 leikjum), 10 m sprettur, 505-snúningurinn og tími sem tapast í snúningi sjást á ratsjánni og í töflunni en breyta aldrei æfingaplani leikmanns — aðeins upprunalegu eiginleikarnir stýra plönum. Sprettirnir og 505 eru skráðir í prófdagatöflu liðsins á Conditioning (sekúndur, tveir aukastafir; 505 vinstri og hægri í einni línu); nýjasta prófið ræður. Hraðanir og stefnubreytingar „í leikjum\" eru hversu margar hann gerir; 10 m og 505 eru hversu hratt hann getur. „Tími sem tapast í snúningi\" (COD deficit, Nimphius 2016) er 505-tíminn mínus 10 m tíminn af sama degi: snúningurinn einn og sér, svo hraður hlaupari fái ekki góða einkunn fyrir snúning bara af því hann er hraður. Ör við styrkleika eða veikleika sýnir þróun þegar 3 eða fleiri mælingar eru til (↗ á uppleið, → stöðugt, ↘ á niðurleið). Kassarnir Hlaupagerð og Jafnvægi vinstri og hægri eru sýndir en ekki dæmdir: hraðaforði, MAS, topphraði og spretttímar; og munur á milli hliða í hverju prófi, með 10–15 % línunni aðeins þar sem kerfið á hana nú þegar.",
          },
        ],
      },
      {
        heading: { en: "How to improve the weak areas", is: "Hvernig má bæta veiku svæðin" },
        body: [
          {
            en: "Each flagged weakness gets one training lever — low power output points to ballistic work at the optimal load, low work capacity to repeated-sprint conditioning, and so on — cited and overridable. Symmetry (left–right balance) is treated as a performance/robustness quality here; if it persists, the medical read stays in the return-to-play module, never on this page.",
            is: "Hvert flaggað veikt svæði fær eina æfingaleið — lág aflframleiðsla bendir á ballistíska vinnu á kjörálagi, lág vinnugeta á endurtekna spretti, og svo framvegis — vitnað og hægt að hnekkja. Samhverfa (vinstri–hægri jafnvægi) er meðhöndluð sem frammistöðu-/styrkleikamerki hér; haldist hún er læknis-lesturinn í return-to-play modúlinu, aldrei á þessari síðu.",
          },
        ],
      },
      {
        heading: { en: "The written read and the PDF", is: "Skrifaði lesturinn og PDF-ið" },
        body: [
          {
            en: "The coach read is written by AI and labelled as such — it only phrases the numbers the rules already computed and decides nothing. \"Download profile (PDF)\" exports the whole thing — the athlete radar, strengths and gaps, the cross-links, the qualities table with its trend column, DSI, running profile and left–right balance, and the how-to-improve — as an article you can share or print. A player only shows the axes he has data for; a footballer-only or GPS-only player still gets a valid, honest profile.",
            is: "Þjálfara-lesturinn er skrifaður af gervigreind og merktur sem slíkur — hann orðar aðeins tölurnar sem reglurnar reiknuðu og ákveður ekkert. „Sækja prófíl (PDF)\" flytur allt út — ratsjá íþróttamannsins, styrkleika og göt, þvert-á-ása, eiginleikatöfluna með þróunardálki, DSI, hlaupagerð og jafnvægi vinstri og hægri, og hvernig-má-bæta — sem grein sem þú getur deilt eða prentað. Leikmaður sýnir aðeins ásana sem hann á gögn fyrir; leikmaður með aðeins fótbolta- eða aðeins GPS-gögn fær samt gildan, heiðarlegan prófíl.",
          },
        ],
      },
    ],
  },

  "availability-board": {
    title: { en: "How to use the Availability Board", is: "Hvernig á að nota Leikmannastöðu" },
    intro: {
      en: "Before a match this page answers one question: who can I actually pick, and in what state? It is not the readiness colour on its own — a player can be green and still unavailable because he is in rehab, or red and perfectly selectable with a managed load. The board keeps availability and state apart, then combines them in a fixed order.",
      is: "Fyrir leik svarar þessi síða einni spurningu: hverja get ég raunverulega valið, og í hvaða ástandi? Það er ekki readiness-liturinn einn og sér — leikmaður getur verið grænn og samt ekki tiltækur af því hann er í endurhæfingu, eða rauður og fullkomlega valhæfur með stýrðu álagi. Taflan heldur aðgengi og ástandi aðskildu og sameinar þau svo í fastri röð.",
    },
    sections: [
      {
        heading: { en: "Read it in 20 seconds", is: "Lestu hana á 20 sekúndum" },
        body: [
          {
            en: "The top line is the whole squad in one sentence — how many are available, how many to manage, how many out. Below it, three columns: Available (pick freely), Limited (selectable but adjust something), Unavailable (injured or in rehab). Each card leads with a one-line verdict and the plain why; open it for the chips, the confidence and what would flip him to available.",
            is: "Efsta línan er allur hópurinn í einni setningu — hversu margir eru tiltækir, hversu marga þarf að stýra, hversu margir eru frá. Fyrir neðan, þrír dálkar: Tiltækir (veldu frjálst), Takmarkað (valhæfur en aðlagaðu eitthvað), Ekki tiltækir (meiddir eða í endurhæfingu). Hvert spjald byrjar á einnar-línu niðurstöðu og einföldu „af hverju“; opnaðu það fyrir merkin, vissuna og hvað myndi gera hann tiltækan.",
          },
        ],
      },
      {
        heading: { en: "Availability is gated on the medical record", is: "Aðgengi ræðst af meiðslaskránni" },
        body: [
          {
            en: "The medical record wins first, and it wins over the colour. An injured or in-rehab player is Unavailable no matter how good his morning check-in looks — a green dot never clears a player the medical staff have not. A player marked return-to-training lands in Limited: he can feature, but manage his minutes. Availability is a clinical decision (Ardern 2016), so his medical status is set on the Injuries / RTP page, not here.",
            is: "Meiðslaskráin ræður fyrst, og hún ræður umfram litinn. Meiddur leikmaður eða í endurhæfingu er Ekki tiltækur sama hversu góð morgunmælingin er — grænn punktur hreinsar aldrei leikmann sem læknateymið hefur ekki hreinsað. Leikmaður merktur aftur-í-æfingar lendir í Takmarkað: hann má spila, en stýrðu mínútunum hans. Aðgengi er læknisfræðileg ákvörðun (Ardern 2016), svo meiðslastaða hans er sett á Meiðsli / RTP síðunni, ekki hér.",
          },
        ],
      },
      {
        heading: { en: "State is the readiness colour — for cleared players only", is: "Ástand er readiness-liturinn — aðeins fyrir hreinsaða leikmenn" },
        body: [
          {
            en: "Once the medical record clears a player, his canonical readiness colour sets the state. Green is Available. Red or yellow is Limited — available, but manage the load or adjust the session. No check-in yet shows him as available but unconfirmed, with low confidence, so you know the status is assumed rather than known. It is the exact same colour the Daily Briefing shows — this page never recomputes or changes it.",
            is: "Þegar meiðslaskráin hreinsar leikmann ræður canonical readiness-liturinn hans ástandinu. Grænn er Tiltækur. Rauður eða gulur er Takmarkað — tiltækur, en stýrðu álaginu eða aðlagaðu æfinguna. Engin skráning enn sýnir hann tiltækan en óstaðfestan, með lága vissu, svo þú veist að staðan er gefin sér frekar en þekkt. Þetta er nákvæmlega sami liturinn og Daglega yfirlitið sýnir — þessi síða endurreiknar hann aldrei né breytir honum.",
          },
        ],
      },
      {
        heading: { en: "Recent load is advice, never a gate", is: "Nýlegt álag er ráðgjöf, aldrei hlið" },
        body: [
          {
            en: "A card can carry a \"manage load\" note when the player has two or more matches in the last seven days (congestion — Dupont 2010, Carling 2016) or his load has spiked well above his own recent norm (ACWR — Gabbett 2016, read as an unfamiliar spike, not a risk score; its link to injury is disputed, Impellizzeri 2020). That note is a flag for your eye; it never moves him between columns on its own. Availability and state decide the column — load only adds a caution.",
            is: "Spjald getur borið „stýra álagi“ nótu þegar leikmaður á tvo eða fleiri leiki síðustu sjö daga (þéttleiki — Dupont 2010, Carling 2016) eða álagið hans hefur rokið langt yfir hans eigin nýlegu venju (ACWR — Gabbett 2016, lesið sem óvanalegt stökk, ekki áhættutala; tengsl við meiðsli eru umdeild, Impellizzeri 2020). Sú nóta er ábending fyrir augað þitt; hún færir hann aldrei milli dálka ein og sér. Aðgengi og ástand ráða dálkinum — álag bætir aðeins við varúð.",
          },
        ],
      },
    ],
  },

  "form-vs-state": {
    title: { en: "How to read Form vs State", is: "Hvernig á að lesa Form vs ástand" },
    intro: {
      en: "Form vs State now lives inside Total Player Analysis — as a section under the footballer read for the selected player. This panel answers a question a stat sheet cannot: when a player's output dips, is it a real form problem, or was he physically compromised? A low OBV night means opposite things depending on state — green and at home it is a genuine form signal; amber-red or away to a top side, the number is suppressed by his body and the game, not his ability. Reading output without that context benches the wrong man. This lens tags each recent match's output with his readiness colour and the match context, then tells you which it is.",
      is: "Form vs ástand er núna inni í Heildar leikmannagreiningu — sem kafli undir fótboltamanns-lestrinum fyrir valinn leikmann. Þessi gluggi svarar spurningu sem tölfræðiblað getur ekki: þegar úttak leikmanns dettur, er það raunverulegt form-vandamál, eða var hann líkamlega skertur? Lélegt OBV-kvöld þýðir andstæða hluti eftir ástandi — grænn og heima er það raunverulegt form-merki; gulur-rauður eða úti gegn toppliði er talan bæld af líkamanum og leiknum, ekki getunni. Að lesa úttak án þess samhengis setur ranga manninn á bekkinn. Þessi linsa merkir úttak hvers nýlegs leiks með readiness-litnum og leiksamhenginu, og segir þér hvort er.",
    },
    sections: [
      {
        heading: { en: "Read it in 20 seconds", is: "Lestu hann á 20 sekúndum" },
        body: [
          {
            en: "Pick a player. The headline is the verdict: a genuine form dip, explained by state (not a form flag), over-performing while compromised, steady, or — honestly — not enough matches to tell yet. Below it, two or three plain facts: the raw output trend versus his own norm, the readiness mix over those matches (how many green / amber / red), and the context mix (how many away, how many versus top sides). Open “Show matches” for the per-match table: output, readiness dot, home/away, result and opponent level, one row per game.",
            is: "Veldu leikmann. Fyrirsögnin er niðurstaðan: raunveruleg form-dýfa, skýrist af ástandi (ekki form-merki), yfir-frammistaða þrátt fyrir skert ástand, stöðugt, eða — heiðarlega — ekki nógu margir leikir enn til að segja. Fyrir neðan, tvær til þrjár einfaldar staðreyndir: hráa úttaks-þróunin miðað við hans eigin venju, readiness-blandan þessa leiki (hversu margir grænir / gulir / rauðir), og samhengis-blandan (hversu margir úti, hversu margir gegn toppliðum). Opnaðu „Sýna leiki“ fyrir töfluna: úttak, readiness-punktur, heima/úti, úrslit og stig andstæðings, ein röð á leik.",
          },
        ],
      },
      {
        heading: { en: "What OBV actually measures", is: "Hvað OBV mælir í raun" },
        body: [
          {
            en: "OBV — On-Ball Value (StatsBomb's possession-value model) — is the number in every row. It asks, for each thing a player does on the ball (a pass, carry, dribble, shot, defensive action), how much that single action changed his team's probability of scoring minus their probability of conceding, based on where the ball started and ended. A through-ball that opens a chance scores positive; a loose pass that hands over a dangerous area scores negative. His match OBV is the sum for that game — one honest number for how much end-to-end value he added on the ball, richer than goals or assists because it credits the build-up, not just the finish. That is why it is the output we read against state: it moves with form and with fatigue, so the question is which one is moving it tonight.",
            is: "OBV — On-Ball Value (sóknarvirði-líkan StatsBomb) — er talan í hverri röð. Hún spyr, fyrir hvert það sem leikmaður gerir með boltann (sending, burður, rekstur, skot, varnaraðgerð), hversu mikið sú eina aðgerð breytti líkum liðsins á að skora að frádregnum líkum á að fá á sig mark, út frá því hvar boltinn byrjaði og endaði. Gegnumbrotssending sem opnar færi fær plús; töpuð sending sem afhendir hættulegt svæði fær mínus. Leiks-OBV hans er summan fyrir þann leik — ein heiðarleg tala um hversu mikið virði hann bætti við með boltanum frá enda til enda, ríkari en mörk eða stoðsendingar því hún metur uppbygginguna, ekki bara lokahnykkinn. Þess vegna er það úttakið sem við lesum á móti ástandi: það hreyfist með formi og með þreytu, svo spurningin er hvort þeirra hreyfir það í kvöld.",
          },
        ],
      },
      {
        heading: { en: "Why the same number means different things", is: "Af hverju sama talan þýðir ólíka hluti" },
        body: [
          {
            en: "Match output and running go together (Modric 2019: in one Croatian league, some running measures went with match ratings, differently by position); that his physical state shapes his output is the panel's premise. And output is conditioned by context — opponent level and home/away shape the demands (microcycle contextual variables). So a dip on his green, home matches is a real skill/form signal; a dip that lands only on his amber-red or away-to-top matches is the state and the schedule talking, and a strong number produced while compromised is genuinely excellent. The panel separates the two by comparing his clean matches (green, not away-to-a-top-side) against his own season norm — that comparison is the counterfactual it shows you.",
            is: "Úttak í leik og hlaup fara saman (Modric 2019: í einni króatískri deild fylgdu sum hlaupagildi leikeinkunn, ólíkt eftir stöðum); að líkamlegt ástand móti úttakið er grunnforsenda gluggans. Og úttak ræðst af samhengi — stig andstæðings og heima/úti móta kröfurnar (örhringrásar-samhengisbreytur). Svo dýfa í grænum heimaleikjum er raunverulegt kunnáttu-/form-merki; dýfa sem lendir aðeins í gulum-rauðum eða úti-gegn-toppi leikjum er ástandið og leikjaprógrammið að tala, og sterk tala framleidd þrátt fyrir skert ástand er raunverulega frábær. Glugginn aðskilur tvennt með því að bera hreina leiki hans (grænn, ekki úti gegn toppliði) saman við hans eigin tímabils-venju — sá samanburður er hvað-ef sem hann sýnir þér.",
          },
        ],
      },
      {
        heading: { en: "When it stays honest", is: "Þegar hann er heiðarlegur" },
        body: [
          {
            en: "It only gives a verdict when there are enough matches with both output and a readiness colour — otherwise it shows the tagged history and says plainly it cannot yet separate form from state, rather than guessing. Where the readiness colour on a match date was estimated (marked ~est), it lowers confidence and tells you, because it will not attribute a dip to a state it inferred. And it never becomes a new verdict: it is an analysis lens on past output beside the canonical readiness — it does not bench, praise, or change the daily decision. As more per-match data is entered, more players cross the threshold from tagged-history to a full read.",
            is: "Hann gefur aðeins niðurstöðu þegar nógu margir leikir eru með bæði úttak og readiness-lit — annars sýnir hann merktu söguna og segir hreinskilnislega að hann geti ekki enn aðskilið form frá ástandi, frekar en að giska. Þar sem readiness-litur á leikdegi var áætlaður (merkt ~áætl) lækkar hann vissu og segir þér það, því hann eignar ekki dýfu ástandi sem hann ályktaði. Og hann verður aldrei nýr dómur: hann er greinandi linsa á fyrra úttak við hlið canonical readiness — hann bekkjar ekki, hrósar ekki, né breytir dagsákvörðuninni. Eftir því sem fleiri per-leiks gögn eru skráð fara fleiri leikmenn yfir þröskuldinn úr merktri sögu í fullan lestur.",
          },
        ],
      },
    ],
  },

  "game-plan-fit": {
    title: { en: "How to use Game-Plan Fit", is: "Hvernig á að nota Leikáætlunar-hæfni" },
    intro: {
      en: "Before a match this page answers one question no load report or readiness colour answers on its own: is each player physically ready TODAY to do what his role will be asked to do against THIS opponent? It fuses four things you already have — the demands of his role, the opponent's style, his movement capacity, and his readiness — into one plain verdict per player. It is a planning lens beside readiness, never a replacement for it, and it never picks the team for you.",
      is: "Fyrir leik svarar þessi síða einni spurningu sem hvorki álagsskýrsla né readiness-litur svarar ein og sér: er hver leikmaður líkamlega klár Í DAG að gera það sem staða hans verður beðin um gegn ÞESSUM andstæðingi? Hún sameinar fernt sem þú átt nú þegar — kröfur stöðunnar, stíl andstæðingsins, hreyfigetu hans og readiness — í eina einfalda niðurstöðu á leikmann. Hún er plönunar-linsa við hlið readiness, aldrei í staðinn fyrir hann, og hún velur aldrei liðið fyrir þig.",
    },
    sections: [
      {
        heading: { en: "Read it in 20 seconds", is: "Lestu hana á 20 sekúndum" },
        body: [
          {
            en: "Pick the fixture at the top; the opponent's style is auto-suggested from your scouting (the ★ tag) and you can override it with one click. Each player then gets a chip — Strong, Caution, Poor or Unknown — with a one-line driver: the single thing enabling or limiting his fit today. The list sorts most-actionable first. Open a card for the plain facts, the demand-vs-capacity bars, and the what-if.",
            is: "Veldu leikinn efst; stíll andstæðingsins er sjálfkrafa lagður til úr njósninni þinni (★ merkið) og þú getur breytt honum með einum smelli. Hver leikmaður fær svo merki — Sterkt, Varúð, Veikt eða Óvíst — með einnar-línu drifkrafti: það eina sem eflir eða takmarkar hæfni hans í dag. Listinn raðast með það mikilvægasta efst. Opnaðu spjald fyrir einföldu staðreyndirnar, kröfu-vs-getu stikurnar og ef-spurninguna.",
          },
        ],
      },
      {
        heading: { en: "How the fit is built — four layers", is: "Hvernig hæfnin er byggð — fjögur lög" },
        body: [
          {
            en: "Layer 1, role demand: his position sets which movement qualities matter most — a forward is weighted to sprint and his D′ reserve, a full-back to braking and repeatable engine (MicroPulse's weights; in Modric 2019 forwards' sprint distance went with better match ratings). Layer 2, opponent: a low block taxes sustained engine and creation, a high press taxes braking and short-burst reserve. Layer 3, capacity: his own GPS/VALD qualities, ranked as a percentile within his position group. Layer 4, readiness: the canonical morning colour. The fit weights his capacity by the role×opponent demand, then gates it by readiness — the verdict is the worse of the two.",
            is: "Lag 1, kröfa stöðu: staðan hans ræður hvaða hreyfigæði skipta mestu — framherji er veginn á spretti og D′ forða, bakvörður á hemlun og endurtekna vél (vægi MicroPulse; hjá Modric 2019 fylgdu sprettmetrar framherja betri leikeinkunn). Lag 2, andstæðingur: lág vörn reynir á viðvarandi vél og sköpun, há pressa á hemlun og skammtíma-forða. Lag 3, geta: hans eigin GPS/VALD gæði, röðuð sem hundraðsröð innan stöðuhóps hans. Lag 4, readiness: canonical morgunliturinn. Hæfnin vegur getu hans eftir kröfu stöðu×andstæðings og hliðar hana svo með readiness — niðurstaðan er sú lakari af tvennu.",
          },
        ],
      },
      {
        heading: { en: "Every non-strong verdict shows what would flip it", is: "Hver niðurstaða sem er ekki sterk sýnir hvað myndi snúa henni" },
        body: [
          {
            en: "When a player is not a strong fit, the card names the single limiter and a what-if: if readiness is the drag, it tells you the fit he would have on capacity alone (\"if GREEN → strong\"); if a movement quality is short for his role, it names that quality and its percentile. That is the coaching conversation — rotate him, reduce that specific demand (fewer overlaps), or accept the caution knowingly. The engine only informs the decision; you make it, and any override is yours to log.",
            is: "Þegar leikmaður er ekki sterk hæfni nefnir spjaldið þennan eina takmarkanda og ef-spurningu: ef readiness er dragbíturinn segir það þér hæfnina sem hann hefði á getu einni saman („ef GRÆNT → sterkt“); ef hreyfigæði er of stutt fyrir stöðu hans nefnir það gæðin og hundraðsröð þeirra. Það er þjálfara-samtalið — hvíldu hann, minnkaðu þá tilteknu kröfu (færri yfirlappanir), eða samþykktu varúðina meðvitað. Vélin aðeins upplýsir ákvörðunina; þú tekur hana, og hvers kyns yfirtaka er þín að skrá.",
          },
        ],
      },
      {
        heading: { en: "When it stays quiet", is: "Þegar hún þegir" },
        body: [
          {
            en: "The fit is only shown when it can be trusted. A player with too little movement data for his role, or no readiness check-in today, reads \"not enough to judge fit today\" rather than a guessed verdict — with low confidence stated plainly. Goalkeepers are out of scope: the outfield demand model does not apply to them. And an imputed (estimated) readiness caps the confidence, so you always know when a colour is assumed rather than checked in.",
            is: "Hæfnin er aðeins sýnd þegar henni má treysta. Leikmaður með of lítil hreyfigögn fyrir stöðu sína, eða enga readiness-skráningu í dag, sýnir „ekki nóg til að dæma hæfni í dag“ frekar en ágiskaða niðurstöðu — með lága vissu sagða skýrt. Markverðir eru utan umfangs: útileikmanna-kröfulíkanið á ekki við um þá. Og áætlað (reiknað) readiness setur þak á vissuna, svo þú veist alltaf þegar litur er gefinn sér frekar en skráður inn.",
          },
        ],
      },
    ],
  },

  "power-curve-intelligence": {
    title: { en: "How to read the Power Curve", is: "Hvernig á að lesa Afl-kúrfuna" },
    videoAspectPaddingTop: "75%",
    videoEmbedUrl:
      "https://player.vimeo.com/video/1219154452?h=fc479a16e2&title=0&byline=0&portrait=0&badge=0&autopause=0&player_id=0&app_id=58479",
    intro: {
      en: "This is the movement layer — how a player moves, not how tired he is. Pick one player at the top and three reads fill in: his power curve (how hard he can go, sustained), his movement signature (which directions his high-intensity work goes), and his movement style (linear runner vs multidirectional). It's the 'beyond distance and speed' read — descriptive context, it never changes the readiness colour or the daily plan.",
      is: "Þetta er hreyfi-lagið — hvernig leikmaður hreyfir sig, ekki hversu þreyttur hann er. Veldu einn leikmann efst og þrír lestrar birtast: afl-kúrfan hans (hversu fast hann getur farið, viðvarandi), hreyfi-fingrafarið (í hvaða áttir há-ákafa vinnan hans fer), og hreyfi-stíllinn (línulegur hlaupari vs fjölstefnu). Þetta er lesturinn „umfram vegalengd og hraða“ — lýsandi samhengi, hann breytir aldrei readiness-litnum né dagsplaninu.",
    },
    sections: [
      {
        heading: { en: "One player picker, three cards", is: "Einn leikmanns-veljari, þrjú kort" },
        body: [
          {
            en: "Choose the player once in the selector at the top of the page and all three cards below update together. Every card leads with a plain one-line read; the numbers, tooltips and 'how to read this' notes sit underneath for when you want the why.",
            is: "Veldu leikmanninn einu sinni í veljaranum efst á síðunni og öll þrjú kortin fyrir neðan uppfærast saman. Hvert kort byrjar á einföldum einnar-línu lestri; tölurnar, skýringar og „hvernig á að lesa þetta“ nóturnar sitja undir fyrir þegar þú vilt af-hverju-ið.",
          },
        ],
      },
      {
        heading: { en: "The power curve — sustained intensity", is: "Afl-kúrfan — viðvarandi ákefð" },
        body: [
          {
            en: "The curve plots the player's hardest per-minute intensity over his best 1-, 3- and 5-minute windows, from the Catapult peak-period feed (auto-synced, no manual export). A curve that stays high across the windows is a durable engine — he can repeat hard efforts; one that drops off fast peaks briefly then fades. Read it as his own durability first, then vs the squad. For firmer aerobic numbers, the Conditioning page carries Critical Speed and MAS.",
            is: "Kúrfan teiknar hörðustu per-mínútu ákefð leikmannsins yfir bestu 1-, 3- og 5-mínútu gluggana hans, úr Catapult peak-period straumnum (samstillt sjálfkrafa, engin handvirk útflutning). Kúrfa sem helst há yfir gluggana er þolin vél — hann getur endurtekið hörð átök; kúrfa sem fellur hratt toppar stutt og dofnar svo. Lestu hana sem hans eigin þol fyrst, svo m.v. hópinn. Fyrir traustari loftháðar tölur ber Þrek-síðan Critical Speed og MAS.",
          },
        ],
      },
      {
        heading: { en: "Movement signature & style", is: "Hreyfi-fingrafar og -stíll" },
        body: [
          {
            en: "The signature is the IMA clock — our take on the Vector Distribution: which of the twelve directions his high-intensity accelerations, decelerations and cuts point, coloured by mechanical load (the busier the direction, the hotter the bead) and comparable to his position's average. The style card places him on one axis — linear runner ↔ multidirectional — read against the squad and his position. A linear runner isn't worse; it's a description of how he wins his metres, not a quality score. Both are IMA proxies (Green 2023; Gray/ADI), not watts.",
            is: "Fingrafarið er IMA-klukkan — okkar útgáfa af Vector Distribution: í hvaða af tólf áttunum há-ákafa hröðun, hemlun og stefnubreytingar hans vísa, litað eftir vélrænu álagi (því annasamari sem áttin er, því heitari perlan) og samanburðarhæft við meðaltal stöðunnar hans. Stíl-kortið setur hann á einn ás — línulegur hlaupari ↔ fjölstefnu — lesið m.v. hópinn og stöðuna. Línulegur hlaupari er ekki verri; það lýsir því hvernig hann vinnur metrana sína, ekki gæða-skor. Bæði eru IMA-proxy (Green 2023; Gray/ADI), ekki wött.",
          },
        ],
      },
    ],
  },

  conditioning: {
    title: { en: "How to use the Conditioning page", is: "Hvernig á að nota Þrek-síðuna" },
    intro: {
      en: "This page gathers a player's whole aerobic / energy-system profile in one place: his Critical Speed and anaerobic reserve, his MAS training zones, his standardized fitness tests, and his submaximal HR trend. Together they answer one question — how big is his aerobic engine, and is it growing? Everything here is descriptive conditioning context that feeds training targets; none of it ever touches the readiness colour or the daily plan.",
      is: "Þessi síða safnar öllum orkukerfa-prófíl leikmanns á einn stað: Critical Speed hans og loftfirrtan forða, MAS-æfingasvæðin hans, stöðluðu þolprófin hans og undirhámarks-HR þróunina. Saman svara þau einni spurningu — hversu stór er þolvélin hans og er hún að stækka? Allt hér er lýsandi þrek-samhengi sem fæðir æfingamörk; ekkert af því snertir readiness-litinn eða daglegu áætlunina.",
    },
    sections: [
      {
        heading: { en: "1 · Critical Speed + the anaerobic tank", is: "1 · Critical Speed + loftfirrti tankurinn" },
        body: [
          {
            en: "Critical Speed (CS) is the fastest pace a player can hold almost indefinitely — the ceiling of his aerobic engine. D′ (the anaerobic 'tank') is the fixed amount of high-intensity work he can do ABOVE that pace before he empties out. ASR is his speed reserve between CS and top sprint speed. Together they tell you whether a player is an engine, a sprinter, or both.",
            is: "Critical Speed (CS) er hraðasti hraðinn sem leikmaður getur haldið nánast endalaust — þak þolvélarinnar hans. D′ (loftfirrti „tankurinn“) er fast magn af háálags-vinnu sem hann getur unnið FYRIR OFAN þann hraða áður en hann tæmist. ASR er hraðaforðinn hans milli CS og hámarks-spretthraða. Saman segja þau þér hvort leikmaður er vél, spretthlaupari eða hvort tveggja.",
          },
          {
            en: "Enter a 3-minute all-out test (or let the card derive CS from the fitness tests below). The MAS zones it produces are the practical output: use them to set the speed of interval and tempo runs so conditioning is prescribed to each player's engine, not a squad-wide guess.",
            is: "Sláðu inn 3-mínútna all-out próf (eða láttu kortið leiða CS af þolprófunum hér að neðan). MAS-svæðin sem það gefur eru hagnýta afurðin: notaðu þau til að stilla hraða millibils- og tempóhlaupa svo þrek sé ávísað á vél hvers leikmanns, ekki ágiskun fyrir allt liðið.",
          },
        ],
      },
      {
        heading: { en: "2 · Standardized fitness tests", is: "2 · Stöðluð þolpróf" },
        body: [
          {
            en: "The fitness-test card stores whichever field test you run — Yo-Yo, 30-15 IFT, beep, VAMEVAL, a 4/5/6-minute run, a 1000–2000 m time trial, a line drill or a sprint — and converts it to MAS / VIFT / VO₂max on honest, cited formulas. These are the tests that FEED Critical Speed and the load targets, so re-test the same protocol each block to see real change.",
            is: "Þolpróf-kortið geymir hvaða vallarpróf sem þú keyrir — Yo-Yo, 30-15 IFT, beep, VAMEVAL, 4/5/6-mínútna hlaup, 1000–2000 m tímatöku, línupróf eða sprett — og breytir því í MAS / VIFT / VO₂max með heiðarlegum, tilvitnuðum formúlum. Þetta eru prófin sem FÆÐA Critical Speed og álagsmörkin, svo endurtaktu sama protokoll í hverjum kafla til að sjá raunverulega breytingu.",
          },
          {
            en: "The tests serve every team, including basketball — they are not GPS-gated. Keep the protocol identical (same track, same day-in-week, same rested state) so a change in the number reflects the player, not the conditions.",
            is: "Prófin þjóna hverju liði, líka körfubolta — þau eru ekki GPS-háð. Haltu protokolli eins (sama braut, sami vikudagur, sama úthvíla ástand) svo breyting í tölunni endurspegli leikmanninn, ekki aðstæðurnar.",
          },
          {
            en: "The 'Squad speed reserve' card shows every player's speed reserve (top speed minus MAS) in one view — the same numbers as each player's own card. It names who is missing a MAS test or a top speed, so after a team test day you can see at once who still needs testing. The table behind 'Show details' gives each player's running speeds at 25 / 50 / 75 % of his reserve.",
            is: "Spjaldið „Hraðaforði liðsins“ sýnir hraðaforða allra leikmanna (topphraði mínus MAS) á einum stað — sömu tölur og á spjaldi hvers leikmanns. Það nefnir hverja vantar MAS-próf eða topphraða, svo eftir prófdag liðsins sérðu strax hverjir eiga eftir að prófa. Taflan undir „Sýna nánar“ gefur hlaupahraða hvers leikmanns á 25 / 50 / 75 % af forðanum.",
          },
        ],
      },
      {
        heading: { en: "3 · Submaximal HR (HRex) trend", is: "3 · Undirhámarks-HR (HRex) þróun" },
        body: [
          {
            en: "The HRex card tracks aerobic fitness across the season WITHOUT a maximal test: run the exact same easy effort every time and watch the heart rate at that effort — as the player gets fitter, the same run costs a lower heart rate. It only works if you standardise the run precisely, so it has its own step-by-step protocol on the card's 'How to run this test' link.",
            is: "HRex-kortið fylgist með þreki yfir tímabilið ÁN hámarksprófs: keyrðu nákvæmlega sama létta álagið í hvert sinn og fylgstu með hjartslættinum við það álag — eftir því sem leikmaðurinn verður þolbetri kostar sama hlaupið lægri hjartslátt. Það virkar aðeins ef þú staðlar hlaupið nákvæmlega, svo það hefur sitt eigið skref-fyrir-skref protokoll á „Hvernig á að keyra prófið“ hlekk kortsins.",
          },
        ],
      },
      {
        heading: { en: "4 · How it fits together", is: "4 · Hvernig það passar saman" },
        body: [
          {
            en: "Read the three cards as one story: the fitness tests give the raw engine size, Critical Speed turns that into training zones, and HRex tells you week to week whether the engine is growing or fading. Use them to prescribe conditioning and judge whether a block is working.",
            is: "Lestu kortin þrjú sem eina sögu: þolprófin gefa hráa vélarstærð, Critical Speed breytir því í æfingasvæði og HRex segir þér viku frá viku hvort vélin er að stækka eða dala. Notaðu þau til að ávísa þreki og meta hvort kafli sé að virka.",
          },
          {
            en: "Everything on this page is conditioning capacity, cited to the source literature — it is descriptive and never a daily readiness signal. It informs how you train a player; it never overrides the readiness colour or the day's plan.",
            is: "Allt á þessari síðu er þrekgeta, tilvitnað í heimildir — það er lýsandi og aldrei daglegt readiness-merki. Það upplýsir hvernig þú æfir leikmann; það hnekkir aldrei readiness-litnum eða áætlun dagsins.",
          },
        ],
      },
    ],
  },
  "hr-ex-protocol": {
    title: { en: "How to run the HRex submaximal test", is: "Hvernig á að keyra HRex undirhámarks-prófið" },
    intro: {
      en: "The submaximal HR (HRex) test tracks a player's aerobic fitness across the season WITHOUT a maximal test. The idea is simple: run the exact same easy effort every time and watch the heart rate at that effort — as the player gets fitter, the same run costs a lower heart rate. It only works if you standardise everything, so this is the protocol. Descriptive — it guides conditioning, never the readiness colour.",
      is: "Undirhámarks-HR (HRex) prófið fylgist með þreki leikmanns yfir tímabilið ÁN hámarksprófs. Hugmyndin er einföld: keyrðu nákvæmlega sama létta álagið í hvert sinn og fylgstu með hjartslættinum við það álag — eftir því sem leikmaðurinn verður þolbetri kostar sama hlaupið lægri hjartslátt. Það virkar aðeins ef þú staðlar allt, svo þetta er protokollinn. Lýsandi — stýrir þreki, aldrei readiness-litnum.",
    },
    sections: [
      {
        heading: { en: "1 · Standardise everything", is: "1 · Staðlaðu allt" },
        body: [
          {
            en: "Keep the conditions identical every time: same warm-up, same time of day, same surface or treadmill, same shoes, and a broadly similar rested state. A FIXED submaximal load is the whole point — if the warm-up or speed drifts, the change in heart rate means nothing.",
            is: "Haltu aðstæðum eins í hvert sinn: sama upphitun, sami tími dags, sama undirlag eða hlaupabretti, sömu skór og svipað úthvíld ástand. FAST undirhámarks-álag er kjarninn — ef upphitun eða hraði breytist þýðir breytingin í hjartslætti ekkert.",
          },
          {
            en: "Pick one fixed speed and keep it forever — e.g. 4-5 minutes at 9 km/h on a treadmill, or a set stage of a beep / 30-15 track. Every future test must use the identical speed and duration so the numbers are comparable month to month.",
            is: "Veldu einn fastan hraða og haltu honum alltaf — t.d. 4-5 mínútur á 9 km/klst á bretti, eða fast þrep í beep / 30-15 prófi. Hvert framtíðarpróf verður að nota nákvæmlega sama hraða og lengd svo tölurnar séu samanburðarhæfar milli mánaða.",
          },
        ],
      },
      {
        heading: { en: "2 · The run + what to record", is: "2 · Hlaupið + hvað á að skrá" },
        body: [
          {
            en: "HRex = the player's MEAN heart rate over the last 30-60 seconds of the fixed run, once the heart rate has levelled off. That single number is the aerobic-fitness marker — enter it in bpm on the Submaximal HR card.",
            is: "HRex = MEÐAL-hjartsláttur leikmannsins síðustu 30-60 sekúndur af fasta hlaupinu, þegar hjartslátturinn hefur jafnað sig. Sú eina tala er þrek-mælikvarðinn — sláðu hana inn í sl/mín á Undirhámarks-HR kortinu.",
          },
          {
            en: "HRR (optional) = the heart-rate DROP over the first 60 seconds of seated recovery straight after the run (HR at stop minus HR at 60 s). A bigger drop = faster parasympathetic reactivation = better recovery. Enter it if you measured it; leave it blank otherwise.",
            is: "HRR (valfrjálst) = FALL hjartsláttar fyrstu 60 sekúndurnar í sitjandi hvíld strax eftir hlaupið (HR við stopp mínus HR eftir 60 s). Stærra fall = hraðari endurvirkjun sefkerfis = betri endurheimt. Sláðu inn ef þú mældir; skildu eftir autt annars.",
          },
          {
            en: "Log the speed and the date, then repeat the identical test every ~2-4 weeks. The value is in the trend across tests, never in a single reading.",
            is: "Skráðu hraðann og dagsetninguna, endurtaktu svo nákvæmlega sama próf á ~2-4 vikna fresti. Verðmætið er í þróuninni milli prófa, aldrei í einni mælingu.",
          },
        ],
      },
      {
        heading: { en: "3 · Reading the trend", is: "3 · Að lesa þróunina" },
        body: [
          {
            en: "Lower HRex at the same run = fitter. The card compares the latest test to the player's first-two-weeks baseline; a change of at least 1% (the smallest worthwhile change, Buchheit) is meaningful — anything smaller is noise.",
            is: "Lægra HRex við sama hlaup = betra þrek. Kortið ber nýjasta prófið saman við viðmið fyrstu tveggja vikna leikmannsins; breyting upp á a.m.k. 1% (minnsta marktæka breyting, Buchheit) er marktæk — minna en það er suð.",
          },
          {
            en: "↓ HRex together with ↑ HRR (≥7% change) = aerobic fitness improving. ↑ HRex = declining fitness OR accumulated fatigue. A 'mixed' read (HRex and HRR disagree) is genuinely ambiguous — treat it as a prompt to look closer, not a conclusion.",
            is: "↓ HRex ásamt ↑ HRR (≥7% breyting) = þrek að batna. ↑ HRex = minnkandi þrek EÐA uppsöfnuð þreyta. „Blandaður“ lestur (HRex og HRR ósammála) er raunverulega tvíræður — líttu á það sem hvatningu til að skoða nánar, ekki niðurstöðu.",
          },
        ],
      },
      {
        heading: { en: "4 · Guardrails", is: "4 · Varnaglar" },
        body: [
          {
            en: "An HR change is ambiguous on its own — heat, sleep, hydration, illness and accumulated fatigue all move HRex. Always read it alongside the training phase, recent load and wellness before acting: a rise during a hard block is expected, not a red flag.",
            is: "Breyting í hjartslætti er tvíræð ein og sér — hiti, svefn, vökvun, veikindi og uppsöfnuð þreyta hreyfa HRex öll. Lestu það alltaf samhliða æfingafasa, nýlegu álagi og líðan áður en brugðist er við: hækkun í erfiðum kafla er væntanleg, ekki viðvörun.",
          },
          {
            en: "This is a conditioning capacity read, not a daily readiness signal. It is descriptive and cited (Buchheit 2011; Schneider 2018) — it never touches the readiness colour or the daily training decision.",
            is: "Þetta er þrekgeta-lestur, ekki daglegt readiness-merki. Það er lýsandi og tilvitnað (Buchheit 2011; Schneider 2018) — það snertir aldrei readiness-litinn eða daglegu æfingaákvörðunina.",
          },
        ],
      },
    ],
  },
};
