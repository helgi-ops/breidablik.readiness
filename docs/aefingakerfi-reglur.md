# Reglur æfingakerfisins (MicroPulse)

Staða 23. nóv. 2026 (commit 8d487b4). Listinn nær yfir allt sem ákveður hvað leikmaðurinn fær að æfa: styrk í sal,
markmiðsplön, vikuuppbyggingu og afhendingu á „Í dag“.

Hér er notað:

- **Regla** er auðkennið sem sést í skránni yfir breytingar (`AppliedAdaptation.ruleId`).
- **MicroPulse-regla** er regla þjálfarans eða okkar, ekki niðurstaða rannsóknar. Hún er alltaf merkt þannig.
- **Heimildir** eru aftast: full heimild fyrir hverja stutta tilvísun („Carling 2018“), og listi yfir þær sem ekki
  tókst að staðfesta.
- Skrár: `SP/` = `src/lib/micropulse/strengthProgramming/`, `GP/` = `goalPlan/`, `WS/` = `weekSetup/`,
  `PZ/` = `periodization/`.

**Liturinn er bara inntak.** Kerfið les litinn úr `v_coach_readiness_today_v8.final_color` og þýðir hann svona:

| Litur | Í kerfinu |
|---|---|
| grænn | FULL |
| gulur | MODIFIED |
| rauður | RECOVERY |
| engin röð | venjulegur dagur |

Engin regla hér reiknar litinn eða breytir honum.

---

## A. Í hvaða röð reglurnar keyra (hvað vinnur hvað)

Styrktaræfing dagsins er byggð í `buildStrengthSession` (`SP/index.ts`), í þessari röð:

1. **Hver ræður inntakinu.** Val leikmanns, styrktarmarkmið og 8 vikna markmið koma aðeins inn ef sendihátturinn
   leyfir það.
2. **Vika án leiks.** Vikuplan þjálfarans ræður:
   - styrkdagur er byggður eins og MD-4;
   - kraftdagur eins og MD-3;
   - léttur dagur eins og MD-2;
   - hvíldardagur gefur enga æfingu.
3. **Engin æfing:** dagur sem er ekki styrkdagur, eða þjálfari hefur merkt hann hvíld.
4. **Meiðsli eða endurhæfing** (`INJURY_BLOCK`): aðeins endurhæfing, engin liðsæfing.
5. **Grunnur dagsins:**
   - sniðmát fyrir MD-daginn;
   - MD+1 mínútureglan;
   - aðferð þjálfarans fyrir daginn.
   - Á gulum degi fer aðferðin eitt þrep niður.
6. **Vikureglurnar** (aðeins einstaklingsmiðað, fótbolti):
   - þungar endurtekningar;
   - léttur dagur;
   - skammtur nálægt leik (MD-2, MD-1);
   - forvörn (Nordic, Copenhagen).
7. **Öryggisreglur** (`applyAdaptationRules`): eymsli, álag, gulur/rauður dagur, og áherslur úr deficit-skránni.
   Það sem þær banna getur ekkert seinna sett inn aftur.
8. **Athugasemdir án breytingar:**
   - misstur dagur;
   - ósamhverfa;
   - hreyfiskimun (skipt um þunga lyftu ef þarf).
9. **Lyftuvalið fyllt:** listi liðsins og val leikmanns setja lyftur í kraft- og styrktarplássin.
10. **Efri hluti, markmið og viðbætur:**
    - efri hluti;
    - markmiðslyftur renna inn;
    - „skilað til baka“-sett;
    - skammtur nálægt leik endurskrifaður fyrir lyftuna sem er komin í plássið;
    - +1 sett frá markmiði og frá NordBord/ForceFrame;
    - Yuri virkjun fremst (`YURI_PRIMER`), ef hún er á lista liðsins (alla æfingadaga nema MD+1 frá 8. des. 2026).
11. **Skiptingar þjálfarans** (`COACH_OVERRIDE_APPLIED`): koma á eftir vélinni.
12. **Upphitun:** leiðréttingaræfingar og jafnvægisupphitun fara fremst.
13. **Hoppapróf (CMJ):** niðurskurður ef stökkprófið er undir bilinu.
14. **Dagsreglurnar** (`enforceDayRules`): þær skera eingöngu niður.
15. **Nýjar æfingar:** kynntar fyrst létt.
15b. **Röð æfinga** (`SESSION_ORDER`, frá 8. des. 2026): virkjun fremst á eftir upphitun, svo kraftur (power), svo
    styrkur. Færir eingöngu til, bætir aldrei við, tekur ekkert út og breytir engum skammti. Keyrir síðast.
16. **Ekki grænn dagur:**
    - það sem græna útgáfan missti vegna tíma fer líka af gula deginum;
    - gulur dagur er aldrei meiri vinna en grænn (`STRUCTURE_READINESS_DOWNGRADE_SKIPPED`).
17. **Eftir byggingu, í sendingunni:**
    - Mesó-lagið kemur ofan á: hvíldarvika, lokavika, uppbygging og undirfasi keppnistímabils.
    - Hoppaprófsskurðinum er haldið.
    - Dagsreglurnar eru keyrðar aftur.
    - Þetta á ekki við um leiðréttingarsendingu.

Í stuttu máli:

- Öryggisreglur vinna yfir lista liðsins, val leikmanns og markmið.
- Skipting þjálfarans ræður hvaða æfing er gerð, ekki skammtinum. Hún sleppur við bönn dagsins, tímaskurð og
  nýju-æfingaregluna. CMJ-skurðurinn og hámörk dagsreglnanna gilda um hana eins og aðrar æfingar, en hún heldur alltaf
  a.m.k. einu setti.

---

## 1. Tímabil og vikuuppbygging

| Regla | Hvenær | Hvað gerist | Heimild | Þjálfari / skráning |
|---|---|---|---|---|
| MD-merki dagsins (`fetchMdContextInfo`, `playerContext/domains.ts`) | Alltaf | Les leiki og GAME-raðir 4 dögum á undan og 5 á eftir og ákveður MD-daginn. Enginn leikur nálægt: MD-3 | — | Þjálfari getur gefið MD handvirkt í sendingu. Les ekki frídaga (OFF) úr vikuplaninu; handsending á OFF-degi fær línu um það (ósamræmi 11) |
| Fasi vikunnar (`resolveWeekPhase`) | Hver bygging | Fasi þjálfarans á vikunni, annars fasi tímabilsplansins. Keppni telst „inseason“ | — | Þjálfari vistar fasann |
| Fasar tímabils (`detectSeasonPhases`) | — | Undirbúningstímabil byrjar á dagsetningu þjálfarans, annars 42 dögum fyrir fyrsta leik. Undirbúningstímabil Breiðabliks 2026 byrjar 30. nóv., úr gögnum þjálfarans | — | `season_plans.overrides` |
| **`INSEASON_MD2_OFF`** (nýtt, 8d487b4) | Sjálfvirka MD-röðunin í Week setup, á keppnistímabili | Dagurinn eftir leik er MD+1 endurheimt, en sunnudagur vikunnar er áfram frí. MD+2 er **frídagur**. MD-1 er aldrei gerður að frídegi. Leikur síðustu tvo daga fyrri viku telur með | MicroPulse-regla; Buchheit 2023b | Þjálfari getur breytt hvaða degi sem er; ekki skráð. Gildir hér aðeins á keppnistímabili; Mesó-dagatalið hefur MD+2 frí í öllum fösum (ósamræmi 10) |
| **`INSEASON_THREE_IN_A_ROW`** | Keppnistímabil (eða leikur í vikunni og fasi óþekktur) | Aldrei þrír æfingadagar í röð. Leikdagur er ekki æfing. Gildir líka í Mesó-dagatalinu á keppnistímabili, þar sem dagurinn fer beint í frí (ósamræmi 9). Leggur til að fækka um frídaga í þessari röð: MD+2, MD-2, MD+3, MD+4, MD-5, MD-6 … MD-3, MD-4 síðast. Vinnan af MD-2 færist á MD-3 og MD-1 | MicroPulse-regla; Buchheit 2023b | **Aðeins ráð.** „Halda planinu“ krefst ástæðu, skráð í `session_fit_override_log` (`week_rule`) |
| **`MISSED_DAY_NOT_SHIFTED`** | MD-3 til MD-1 þegar MD-4 var sendur en ekki kláraður | Bara lína í forskoðun þjálfarans. Misstur dagur er **aldrei** færður eða bætt ofan á annan | MicroPulse-regla | Sést bara í forskoðun þjálfarans |
| Vika án leiks (`NO_MATCH_WEEK_DAY`) | Enginn leikur nálægt | Styrkdagur = MD-4, kraftdagur = MD-3, léttur dagur = MD-2, hvíld = engin æfing. Dagur sem er ekki stilltur er léttur. Ekkert vikuplan: sjálfgefið plan (mánudagur styrkur, fimmtudagur kraftur, aðrir dagar léttir) og línan `NO_MATCH_DEFAULT_PLAN` | Regla þjálfarans; sjálfgefna planið er MicroPulse-regla | `team_strength_palette.no_match_week`; færsla eina viku í senn, með Afturkalla |
| Árekstur í viku án leiks | — | Varar við styrkdegi sem lendir á frídegi og stingur upp á næsta lausa degi | — | Sama |
| MD+1 mínútur (`md1MinutesTier`) | MD+1 | Spilaði ekki eða <30 mín: styrkur (MD-4 sniðmát). 30–59 mín: endurheimt. ≥60 mín: ísómetrískt neðri hluti (2 sett) og ferskur efri hluti. Mínútur óþekktar: föst endurheimt | Carling 2018; Nédélec 2012; Anderson 2016b | — |
| Sjálfgefnir hvíldardagar | — | Sniðmát eru til fyrir MD-4, MD-3, MD-2, MD-1 og MD+1. MD+2, MD+3, MD+4, MD-5 og OFF eru hvíld nema þjálfari velji aðferð | — | `team_strength_palette.md_structures` |
| `DAY_RULE_COACH_DAY_OFF` | MD+2 eða frídagur með æfingu sem þjálfari valdi | Byggt eins og valið var; lína segir frá því | „Þjálfarinn ræður síðast“ | — |
| Hvíldarvikur (Mesó) | Tímabilsplan | Undirbúningstímabil: hvíldarvika 4. hverja viku (stillanlegt 4/5/6). **Á keppnistímabili engin sjálfvirk hvíldarvika**; létt vika er val þjálfarans (magn ×0,8, ákefð haldið) | Malone 2015; Fessi 2016; Moalla 2021; Issurin 2010 | `season_plans.overrides` |
| Undirfasi keppnistímabils | Keppni | Margir leikir eða ≤3 dagar á milli: ×0,5. Hlé eða ≥12 dagar án leiks: ×1,25 (endurbyggja styrk). Síðustu 3 vikur tímabils: ×0,6. Annars ×1. Kraftur og forvörn eru ekki skalaðar | — | Lína `SUBPHASE_*` |

---

## 2. Reglur á hvern MD-dag (`SP/dayRules.ts`)

Dagsreglurnar eru athugaðar síðast og skera aðeins niður.

- **Heimild:** vikuplön þjálfarans (UEFA Fitness B, 22. nóv.). Þetta er regla þjálfarans, ekki rannsókn.
- **Sömu reglur og aðrir dagar:**
  - MD-5, MD+3 og MD+4 nota reglur MD-4.
  - OFF notar reglur MD+2.

| Dagur | Tilgangur | Hámark | Tekið út | Hámarks hraðatap | Hraði |
|---|---|---|---|---|---|
| MD-4 | Hámarksstyrkur + kraftur | 12 þungar endurt. á lyftu; 20 snertingar; **25 mín + 8 eftir** | Ekkert til uppgjafar (verður RPE 8) | **15%** | Trap bar 0,55–0,80 m/s; Bulgarian split squat 0,41–0,50 m/s (70–80% af hámarki, Liao 2023); 2+ endurt. í varasjóði |
| MD-3 | Hraði + kraftur | **9 hlaðnar fótaendurt.** (þunga lyftan í contrast telur); 30 snertingar; 9 fallhopp; fallhæð ≤30 cm; 15 mín | Nordic, RDL (Copenhagen með eigin þyngd má) | **10%** | Hlaðið ≥0,80, ballísk ≥1,1 m/s (`DAY_RULE_ZONE` setur ≥1,1 á trap-bar hopp) |
| MD-2 | Viðhald, aðeins hratt | 6 hlaðnar endurt. (4×4 nálægt leik telst ekki með); 6 snertingar; 20 mín | **Allt þungt**; markmiðsvinna (nema markmiðslyfta nálægt leik); Nordic, RDL | **10%** | Fætur 1,0–1,3 m/s (40–55% 1RM), sama og vikureglan |
| MD-1 | Virkjun | 6 hlaðnar endurt.; 6 snertingar; 10 mín | Allt þungt; allt eccentrískt (Nordic, RDL, Copenhagen) | 10% | ≥1,1 m/s |
| MD+1 | Endurheimt + viðhald | 6 snertingar; 30 mín | Þungar fótalyftur, **nema** styrkur fyrir þá sem spiluðu lítið | — | 2–3 endurt. í varasjóði |
| MD+2 / OFF | Frí | — | Allt, en æfing sem þjálfari valdi er byggð og merkt | — | — |

**Athugun í þessari röð.** Hver breyting skráist sem `DAY_RULE_TRIM`.

1. Bönn.
2. Aldrei til uppgjafar (RPE 8).
3. Hámarks hraðatap (Pareja-Blanco 2017; Rodríguez-Rosell 2020).
4. Þungar endurtekningar á lyftu.
5. Hlaðnar endurtekningar.
6. Fallhopp, snertingar og fallhæð.
7. Ballískt svæði.
7b. **Hraðasvæðið ræður þyngdinni** (regla þjálfarans, 6. des. 2026; skráist sem `DAY_RULE_ZONE`). Ef lyfta hefur hraðasvæði (sitt eigið eða dagsins) og % af hámarki sem passar ekki við það, kemur % svæðisins í þeirri lyftu í staðinn, lesið af hraða–þyngdarlínu lyftunnar og námundað að 5%: trap bar %1RM = −68,648 × MPV + 118,79 (Gantois 2023), hnébeygja %1RM = −12,87 × MV² − 46,31 × MV + 116,3 (Sánchez-Medina 2017, Smith-vél), front squat á sömu línu og hnébeygjan, því front squat og hnébeygja missa hraða með þyngd á sama hátt (Spitz 2019), Bulgarian split squat %1RM = −115,1 × MV + 127,6 (Liao 2023). Dæmi: trap bar 85% á MD-4 verður „0,55–0,8 m/s (≈ 65–80% 1RM)“; sprengikraftsmarkmið 80–85% við 0,80–0,90 m/s verður ≈ 55–65% í trap bar og ≈ 65–70% í hnébeygju. Af hverju: % af gömlu hámarki víkur frá þyngdinni sem átti að vera, og sama % fer á ólíkum hraða í ólíkum lyftum (Weakley 2021). Lyfta sem hefur enga birta línu heldur sínu %; hraðinn ræður samt á deginum. Safety-bar squat fær ekki línu hnébeygjunnar: hún fer hraðar en bein stöng við sama % af eigin hámarki, svo línan myndi lesa hana of létta. Sama regla gildir um lyftur 8 vikna markmiðsins.
8. Tímarammi (microdose, alla daga).
9. Tímalína: sýnir tíma, sker ekkert. Síðan 5. des. 2026 aðeins ef æfingin fer yfir 25 mín. microdose-rammann (mínútur dagsins í töflunni eru viðmið: matið telur 6 mín. upphitun, svo 10 mín. á MD-1 næst aldrei).

Hvernig skorið er: eitt sett í einu, síðasta æfing fyrst, markmiðsvinna síðast. Hver æfing heldur a.m.k. einu setti
áður en æfing er tekin út. Skipting þjálfarans er aldrei tekin út vegna banns og heldur alltaf a.m.k. einu setti, en
hámörkin (sett, endurtekningar, stökk, hraðatap) gilda um hana. Línan segir „skipting þjálfara, heldur sér“.
**Stökk í French contrast (frá 8. des. 2026):** ef stökksnertingar fara yfir hámark dagsins missa stökkin í
French contrast fyrst eina endurtekningu hvert, síðasta fyrst, niður í 2 í setti. Þannig halda allar æfingar
hringjum blokkarinnar (MD-4: 3 hringir × 2 stökk = 18 snertingar í stað 27). Ef það dugar ekki eru sett tekin eins og
að ofan. Línan segir „French contrast heldur hringjunum“.

**`TIME_BUDGET_TRIM`** (alla daga, microdose, regla þjálfarans 5. des. 2026):

- **Rammi:** mest 25 mínútur fyrir æfingu, með upphitun og hvíldum (markmið 20–25).
  - Mat: sett × (30 s + hvíld), 6 mín upphitun og 5 mín liðleiki.
  - Kombó (contrast / French contrast) er metið hring fyrir hring: 30 s á milli æfinga í hringnum, svo hvíldin
    milli hringja (2–3 mín í contrast, 3 mín í French contrast).
  - Nordic og Copenhagen teljast ekki með; þær eru gerðar eftir æfingu.
- **Ef æfingin fer yfir** er skorið í þessari röð:
  1. fylling í efri hluta (ekki á MD+1 hjá þeim sem spiluðu: þá er efri hlutinn styrkvinna dagsins; aldrei á MD-3,
     ákvörðun þjálfarans 8. des. 2026, eftir að IMTP-primerinn tók tímann sem Yuri tók ekki: `UPPER_KEPT_DAYS`);
  2. C-æfing;
  3. eitt sett af B2.
- **Aldrei skorið:** B1 (þunga lyftan), upphitun, skipting þjálfarans og forvörn.
  B1 er fyrsta þunga tvífóta lyftan (≤6 endurt. í setti), annars fyrsta styrklyftan. Primer dagsins (IMTP / Yuri) er
  aldrei B1: hann er A (lagað 8. des. 2026: IMTP-primerinn stóð fremst og tók B1-sætið, svo aðallyfta með fleiri en
  6 endurtekningar í setti eða eins fótar aðallyfta missti sett í tímaskurði).
- Ef æfingin er enn of löng kemur línan „Kept: …“. Hún hverfur ef seinni skerðing (t.d. hoppprófið) kemur æfingunni undir 25 mín.
- Gulur dagur heldur aldrei því sem græni dagurinn missti.

---

## 3. Vikuleg styrkregla (`SP/weekRule.ts`, `SP/preventionRule.ts`)

Aðeins einstaklingsmiðað, fótbolti. Staðlaður sendiháttur og körfubolti sleppa þessu.

| Regla | Hvenær | Hvað gerist | Heimild | Þjálfari |
|---|---|---|---|---|
| **`WEEK_RULE_HEAVY_REPS`** | MD-5/-4/-3 í leikviku; þungir dagar í viku án leiks | **Þungar fótaendurtekningar á dag.** Á keppnistímabili og utan tímabils: MD-4 **9**, MD-3 **6** (15 á viku); utan tímabils segir línan það. Undirbúningstímabil: MD-4 **12**, MD-3 **9** (21 á viku). MD-5: 6. „Þung lyfta“ = tveggja fóta grunnlyfta með ≤6 endurt. í setti. Sett = endurt. ÷ endurt. í setti; hámark 6 sett (10 fyrir einar). Contrast hámark 5 umferðir, French contrast 3. Tvær þungar lyftur deila endurtekningum dagsins. Hvert sett stöðvast við hraðatap dagsins | Cuthbert 2021; Grgic 2018; Rønnestad 2011; Hoff & Helgerud 2004; Schoenfeld 2019 o.fl. Skiptingin milli daga er MicroPulse-regla | Endurtekningar í setti: `md_reps_per_set` (1–5) |
| Vika án leiks | Vikuplan til | 15 (keppni) eða 21 (undirbúningur) á viku. **Mest 3 þungir dagar, aldrei tveir í röð.** 6–15 endurt. á dag í 3 endurt. skrefum | Sama | Vikuplan |
| **`WEEK_RULE_LIGHT_DAY`** | Vika án leiks: 4. þungi dagurinn, við hlið þungs dags, eða utan plans | Verður léttur dagur (skammtur nálægt leik) | Sama | — |
| **`WEEK_RULE_NEAR_MATCH`** | MD-2, MD-1, léttur dagur | Hlaðna kraftlyftan verður **4×4** við 30–40% 1RM (eða 3 umferðir 3+3 með hoppi). Hvert sett stöðvast við **10%** hraðatap. **Engin þung lyfta.** MD-2: 1,0–1,3 m/s (40–55%). MD-1: ≥1,3 m/s (30–40%) | Harrison 2019; Rodríguez-Rosell 2020; Mann 2015 o.fl. 4×4 og skipting svæða eru MicroPulse-regla | — |
| **`WEEK_RULE_PREVENTION`** | Leikvika: MD-4 / MD-3 | **Nordic 4×5 á MD-4; Copenhagen 4×6 á hvora hlið á MD-3.** Ef MD-4 er hvíld fara báðar á MD-3, og öfugt. Vika án leiks: Nordic á fyrsta styrkdegi, Copenhagen á fyrsta kraftdegi. „Eftir æfingu á velli, ekki á undan“ | Arnason 2008; van der Horst 2015; Bourne 2017; Lauersen 2018 o.fl. Einn dagur á hvora er MicroPulse-regla | Hvíld á degi færir báðar |
| Sjálfgefin aðferð | — | MD-4 cluster, MD-3 French contrast. Leyfðar aðferðir á hvern dag | „Aðferðin er val þjálfarans“ | `STRUCTURE_APPLIED` |
| `UPPER_BODY_ADDED` | MD-4/-3, ekki rauður | Fótbolti á keppnistímabili: 1 lyfta, ≤2 sett: pressa á MD-4, tog hina dagana. Undirbúningstímabil: 2 lyftur, ein pressa og eitt tog (val leikmanns fyrst í hvorum flokki). Fyrsta sem fer vegna tíma | Regla MicroPulse (jafnvægi pressu og togs), ekki úr rannsókn | Listi liðsins |
| `MDPLUS1_UPPER_STRENGTH` | MD+1, spilaði ≥60 mín | 2 lyftur í efri hluta (ein pressa, eitt tog), sami skammtur og MD-4 | Carling 2018; Nédélec 2012 | — |
| `TEAM_PALETTE_APPLIED` / `PLAYER_PICK_APPLIED` | Einstaklingsmiðað | Listi þjálfarans fyllir kraft- og styrktarplássin. Val leikmanns gengur fyrst: mest 2 kraft, 3 tvífóta, 3 einfóta, 2 tog og 2 pressur í efri hluta (2026-12-05). IMTP má vera á kraftlistanum en fer aðeins í toglyftustöðuna (power contrast), aldrei í stökk- eða kaststöðu. Setur aldrei inn það sem öryggisregla bannaði, og skiptir aldrei út Nordic/Copenhagen | Ntoumanis 2021 | `player_strength_pick_events` |

---

## 4. Breytingar eftir check-in

Liturinn er notaður hér en ekki reiknaður.

| Regla | Kveikja | Áhrif |
|---|---|---|
| `STRUCTURE_READINESS_DOWNGRADE` | Gulur | Aðferðin eitt þrep niður, í sömu fjölskyldu og leyfð þann dag. Röð: French contrast > contrast = cluster hámarksstyrkur > cluster > … > bein sett |
| `STRUCTURE_READINESS_DOWNGRADE_SKIPPED` | Neðra þrepið væri meiri vinna en grænt | Aðferðin helst: „gulur dagur er aldrei meiri vinna en grænn“ |
| `VERDICT_REDUCED_VOLUME` | Gulur | Eitt sett af hverri lyftu utan upphitunar og liðleika; lína með eitt sett heldur því (23. nóv., sama regla alls staðar). Æfing löguð að getu dagsins (Greig 2020); skammturinn er MicroPulse-regla |
| `VERDICT_BLOCK` | Rauður (nema MD+1 með ≥60 mín) | Allt fer nema upphitun og liðleiki. Leiðréttingaræfingar og jafnvægisupphitun haldast |
| Engar viðbætur | Gulur eða rauður | Ekkert +1 sett frá markmiði eða prófi, ekkert „skilað til baka“. Markmiðslyftur á gulum degi: −1 sett |
| `CMJ_DROP_NOT_STACKED` | Hoppapróf niðri á degi sem check-in hefur þegar lækkað | Ekki skorið tvisvar |
| Send æfing fylgir check-in | Sjálfvirk sending, ekkert byrjað | Byggð aftur við check-in, með sama byggi og kl. 09:00 og lit dagsins. **Handsendar æfingar eru aldrei endurbyggðar** |
| Sniðmát / Custom Programme | Gulur / rauður | Gulur: −1 sett á hverja línu. Rauður: kraft- og aðalblokkir faldar. Hvíldarvika −1 í viðbót. Á æfingu sem þjálfari sendi aðeins ef litur dagsins er verri en sá sem hún var sett upp með (#12) |
| Markmiðsspjald | Gulur | Erfiðu blokkirnar teknar út, lyftur −1 sett, restin óbreytt; mínútur fylgja blokkunum sem eftir eru. Rauður: sleppt |

---

## 5. Álag, GPS og líðan (`SP/adaptationRules.ts`)

| Regla | Kveikja | Áhrif | Heimild | Staða |
|---|---|---|---|---|
| `INJURY_BLOCK` | Meiðsli / endurhæfing | Engin liðsæfing; endurhæfing | Samstaða um endurkomu | Virk |
| `SORE_HAM_NORDIC_SWAP` / `_RDL_REMOVE` | Eymsli í aftanlæri | Nordic → löng ísómetrísk brú; RDL út | Mat þjálfara; Nordic: van Dyk 2019 | Virk |
| `DECEL_BURDEN_NORDIC_REMOVE` / `_DL_SWAP` | ≥3 dagar í röð (almanaksdagar, sá síðasti í dag eða í gær) þar sem hemlunarálag æfingarinnar var HIGH miðað við 28 daga leikmannsins (GPS Band 2–3 + heildarhemlanir, `externalLoad/decelBurden.ts`, sami reikningur og GPS-spjaldið) | Nordic út; trap-bar DL → hip thrust | McBurnie 2022 | Virk frá 2026-12-08 (las áður dálk sem aldrei var til, kviknaði aldrei); þarf ≥10 GPS-daga af 28 og Band 2–3 gögn |
| `SPRINT_DROP_MTP_SWAP` / `_PLYO_REMOVE` | Hámarkshraði **í dag** ≥7% undir eigin viðmiði | MTP → IMTP; fallhopp út | Lum & Barbosa 2019; Edouard 2018 | **Nánast óvirk:** þarf GPS dagsins fyrir æfingu |
| `VBT_LOAD_REDUCTION` | Hraðatap ≤ −20% | Létt á aðallyftu | Pareja-Blanco 2017 | **Óvirk:** gögnin eru alltaf tóm |
| `COD_ASYM_MAIN_LIFT_SWAP` | Ósamhverfa í stefnubreytingum ≥15% **og** þjálfari valdi „skipta“ | Þung tvífóta lyfta → búlgörsk, veikari hlið fyrst | MicroPulse-regla; engin rannsókn hefur prófað ósamhverfu í GPS-snúningum gegn meiðslum; tengsl ósamhverfu við meiðsli almennt eru óviss (Helme 2021) | Virk eftir smell þjálfara |
| `SPRINT_EXPOSURE_UNDERLOAD` | Of lítill sprettur | Bara athugasemd | Malone 2017 | — |
| `SORE_GROIN_COPENHAGEN_REMOVE` | Eymsli í nára | Copenhagen út | — | Virk |
| `SORE_LB_DL_SWAP` | Eymsli í mjóbaki | Trap-bar DL → framhnébeygja | Gullett 2009 | Virk |
| `FOSTER_STRAIN_VOLUME_CUT` | Foster strain ≥6000 (7 dagar) | Fyrsta grunnlyfta, sett × 0,67; ekki ef hún ber þungar endurtekningar vikureglunnar (vikureglan heldur, 2026-12-06) | Foster 1998 | Virk með sRPE |
| `CONGESTED_WEEK_FLAG` | 2 leikir á 7 dögum og dagurinn í dag innan þeirra. Næsti leikur úr dagatalinu telst alltaf; leikur sem er búinn aðeins ef leikmaðurinn spilaði ≥60 mín | Bara athugasemd | Cuthbert 2021 | — |
| `LEDGER_EMPHASIS_CONFIRM` / `_ADD` | Áhersla úr deficit-skrá, ekki rauður | +1 sett: hliðarhopp, búlgörsk, Nordic eða hnébeygja eftir flokki | Deficit-skráin | Virk |
| `PALETTE_SYMMETRY_UNILATERAL` | Ósamhverfa ≥10% **og** „skipta“ | Einfóta lyfta úr lista liðsins | 10% línan er MicroPulse-regla; skýr tengsl ósamhverfu við getu eða meiðsli vantar (Bishop 2023) | Virk eftir smell |
| Frívika (send af þjálfara) | 1–21 dagur | Fast sniðmát: styrkur, rólegt hlaup, tempó, hvíld. Endurhæfing helst | Rønnestad 2011; Mujika 2000 | Þjálfari breytir áður en sent er |

Annað hlaup og þol (álagsplan, long runs, near-max o.fl.) eru markmið og ráð fyrir þjálfara, ekki það sem
leikmaðurinn fær sent. Undantekning eru vallaræfingar markmiðsplana (kafli 7).

---

## 6. Próf

| Regla | Kveikja | Áhrif | Heimild |
|---|---|---|---|
| **`CMJ_DROP_MD3`** | Hoppapróf á MD+3 undir bilinu | Æfing á MD-4/MD-5: −1 sett á hverja æfingu, Nordic 1 sett, sama hraði og þyngd | Claudino 2017; Hader 2019; Gathercole 2015 |
| **`CMJ_DROP_MD2`** | Próf á MD-2 niðri | MD-2 og MD-1: aðeins upphitun, fyrsti primer, fyrsta fótalyfta og ísómetrískt/efri | Sama |
| **`CMJ_DROP_MD1_FALLBACK`** | Ekkert MD-2 próf, MD-1 niðri | Aðeins primer | Sama |

**Hvað er fall í CMJ.** Meðaltal prófsins er borið saman við miðgildi eldri prófa leikmannsins:

- eldri próf ná 90 daga aftur, a.m.k. 3, mest 5;
- það er fall ef útkoman er undir væntanlegri dýfu eftir HSR síðasta leiks (Hader 2019) ± suð.

| Regla | Kveikja | Áhrif | Heimild |
|---|---|---|---|
| **`NORDBORD_ADDON`** | NordBord ≤14 daga gamalt, fótur ≥10% undir síðasta prófi (fyrra prófið mest 6 mánuðum eldra) | **+1 Nordic sett** (337 N sýnt sem viðmið) | Regla þjálfarans 23. nóv.; 6 mánuðir 5. des. |
| **`FORCEFRAME_ADDON`** | ForceFrame ≤21 dags, munur ≥10% milli hliða eða fall ≥10% | **+1 Copenhagen sett** | Schaber 2021 |
| **`ADDON_CAP`** | Æfingin hefur þegar fengið +1, eða dagurinn er ekki forvarnardagur vikunnar | Ekkert aukasett. Aukasettið fer aðeins á skammt vikureglunnar (einn dagur í viku), svo hámarkið gildir fyrir vikuna | — |
| **`ASYMMETRY_REVIEW`** / **`ASYMMETRY_KEPT`** | Ósamhverfa ≥10% | Tvífóta lyftan helst, flaggað fyrir þjálfara/sjúkraþjálfara. Ákvörðun **heldur í 28 daga** | 10% línan og 28 dagar eru MicroPulse-regla; skýr tengsl ósamhverfu við getu eða meiðsli vantar (Bishop 2023) |
| **`SCREEN_OHS_UNILATERAL`** | Hnébeygjuskimun ≤56 daga: hné inn eða hæll upp | Þung hnébeygja → búlgörsk; trap-bar DL → B-stance RDL. Sömu sett og þyngd | Post 2017; Krause 2015 |
| **`SCREEN_SLB_WARMUP`** | Lélegt jafnvægi á öðrum fæti | Jafnvægisæfing í upphitun | Ross & Guskiewicz 2005 |
| `CORRECTIVE_MERGED` | Leiðréttingaræfingar úr skimun | Fremsta blokk; ekki minnkuð eftir lit, helst á rauðum degi | — |

Ekkert +1 sett frá prófi kemur á gulum eða rauðum degi.

Eftirtöldum ákvörðunum má breyta:

- **Ósamhverfa:** ákvörðun þjálfarans fer í `asymmetry_reviews`. Ástæða er valfrjáls.
- **Skimun:** áhrifin hverfa þegar leikmaðurinn er skimaður aftur.

---

## 7. Markmiðsplön (`GP/`)

**Hvað er í boði og hvernig planið lítur út**

- **Markmið:** hámarkshraði, hröðun, hemlun og stökk (á velli); hámarksstyrkur, sprengikraftur og styrkur+kraftur (í
  sal).
- **Lengd og æfingar:** 8 vikur, mest 20 mín á æfingu.
  - Markmið í sal: 2 æfingar á viku.
  - Markmið á velli: 2 á keppnistímabili, 3 utan þess. Planið er byggt fyrir tímabilið sem það keyrir á (#17).
- **Yngri en 18 ára:** fá unglingaplan. Ef aldur vantar fær leikmaðurinn líka unglingaplan og planið segir hvar á að skrá fæðingardag.
- **Lokað fyrir:** óvirka leikmenn, meidda og leikmenn í endurkomuferli.
  - Hámarkshraði er ekki fyrir markverði og ekki utan fótbolta.
- **Öryggi:** gulur dagur er léttari og rauðum degi er sleppt. Meiðsli setja planið í bið. Aldrei á MD-1 eða MD+1.

**Reglur**

- **`GOAL_PLAN_PAUSED_IN_SEASON`:**
  - Markmið sem beðið er um á keppnistímabili byrjar á undirbúningstímabilinu.
  - Plan sem er í gangi fer í bið á keppnistímabili og heldur áfram á undirbúningstímabili.
  - Bið lengri en 21 dagur: byrjað aftur í viku 1.
  - Þjálfari getur haldið áfram á keppnistímabili, með ástæðu.
- **`GOAL_PRIORITY`:**
  - Eitt opið markmið í einu.
  - Meiðslaforvörnin gengur fyrst.
  - Skráð við samþykkt (van Dyk 2019; Harøy 2019).

**Staðsetning í vikunni**

- Aldrei á MD, MD-1 eða MD+1.
- Minnst 2 dagar á milli æfinga.
- Próf helst á MD+3, annars MD-2.
- Frá 30. nóv. 2026 fara lyftur markmiðs á MD-4 og svo MD-3, **aldrei á MD-2**.
- Æfing sem kemst ekki fyrir er ekki bætt upp.

**Samruni við styrktaræfinguna** (aðeins á uppbyggingartímabili)

- **`GOAL_PLAN_GYM_MERGED`:** markmiðslyfta **kemur í stað** samsvarandi lyftu liðsins; henni er ekki bætt ofan á.
  - Aldrei á rauðum degi. Gulur dagur: −1 sett (sama regla og aðrar lyftur).
  - Þungu endurtekningarnar eru lagaðar að vikureglunni.
  - Frá 5. des. 2026: ef endurtekningar áætlunarinnar í setti færu yfir þak dagsreglunnar (MD-3: 9 hlaðnar
    endurtekningar), tekur lyftan sett dagsins (t.d. 3 × 3 = 9 í stað 1 × 6). Það sem vantar upp á áætlunina er
    gert á hinum þunga degi vikunnar eins og áður.
  - Frá 6. des. 2026 (samþykkt af þjálfara): markmiðslyfta fær hámarks hraðatap dagsreglunnar (MD-4/MD-5 15%,
    MD-3 10%) í stað almennu línunnar „10–20%“. Skráð sem `DAY_RULE_TRIM` („settum er hætt við 10% hraðatap“).
- **`GOAL_PLAN_SPEED_ZONE`:** svæðin eru í m/s og fara eftir markmiði og degi.
  - Hámarksstyrkur: MD-4 0,55–0,65; MD-3 0,8–0,9.
  - Sprengikraftur: MD-4 0,8–0,9 og 1,1–1,3; MD-3 0,8–0,9 og 1,2–1,4.
  - Frá 5. des. 2026 (samþykkt af þjálfara) hafa hin markmiðin líka svæði á MD-4 (þung lyfta / hnébeygjuhopp):
    Hröðun 0,65–0,75 og 1,0–1,2; Styrkur + sprengikraftur 0,65–0,75 og 1,1–1,3; Stökk 0,70–0,80 og 1,1–1,3;
    Hámarkshraði 0,75–0,85 og 1,2–1,4. Raðað eftir hraðasvæðum Mann 2015: hröðun þyngst og hægust, hámarkshraði
    léttast og hröðust.
  - MD-3 er hraði dagurinn hjá öllum: 0,8–0,9 og 1,2–1,4.
  - Bremsun hefur ekkert svæði (hæg einfótarlyfta, engin stöng). Hröð hnébeygja stökkplansins (vikur 1–7) heldur eigin
    prófaða markhraða (Pareja-Blanco 2017).
  - Markmið með einni salur-æfingu (hröðun, stökk, hámarkshraði) fær MD-4 svæðið sitt þegar enginn leikur er nálægt.
- **`GOAL_PLAN_GYM_GIVE_BACK`:** sett sem markmiðsdagurinn gat ekki haldið eru gerð á þyngsta degi vikunnar. Aðeins á
  grænum dögum (Cuthbert 2021).
- **`GOAL_PLAN_NEAR_MATCH`:** á MD-2 og MD-1 tekur markmiðslyftan hraðaplássið sem trap-bar hopp, 4×4.
- **`PLAYER_GOAL_APPLIED` / `_PAUSED`:** „robust“ gefur +1 Nordic sett á MD-4, aðeins á undirbúnings- og
  utan tímabils.
  - Í bið á keppnistímabili, í hvíldar- og lokavikum, á gulum og rauðum dögum, í þéttri viku og eftir hemlunarálag.

**Innihald hvers plans**

- **Hámarkshraði:**
  - Mest 150 m á fullu á æfingu. Fljúgandi 10–30 m.
  - Byrjar með uppbyggingu ef enginn sprettur á 90% hefur verið í meira en 10 daga.
  - Próf í viku 3 og 8.
- **Hröðun:**
  - Sleði 15–30% hægari.
  - Undir 18 ára: enginn sleði og ekkert yfir 75%.
- **Hemlun:**
  - Of mikið álag gefur aðeins tækni.
  - Veikari fótur ≥10% fær +1 sett.
  - Dos'Santos 2019.
- **Stökk:**
  - Snertingar: byrjandi 50, miðlungs 55, lengra kominn 70.
  - Fallhopp 20 → 40 cm (Sánchez-Sixto 2021).
- **Hámarksstyrkur:**
  - 3×5 við 75–80%, svo 4×3 við 85–90%, létt í viku 7, próf í viku 8.
  - Viðbætur: iso pull og búlgörsk.
- **Sprengikraftur:**
  - 4×5 → 5×6.
  - Þung lyfta 2×3–4 við 80–85%.
  - Fallhopp mest 30 cm.
- **Lyftur almennt:**
  - Þungt við 75–85%, aldrei til uppgjafar.
  - Stöðvað við 10–20% hraðatap (á MD-4/MD-3 gildir hámark dagsreglunnar, 15% / 10%).
  - Ef hraðinn er meira en 0,06 m/s frá markinu breytist þyngdin um ±4–5%.

---

## 8. Almennar reglur

| Regla | Hvað gerist | Heimild |
|---|---|---|
| `TIME_BUDGET_TRIM` | Sjá kafla 2 | Regla þjálfarans |
| **`NEW_EXERCISE_INTRO`** / **`NEW_EXERCISE_HELD`** | Æfing sem ekki hefur verið skráð í 120 daga fer í upphitun á MD-4 eða í hvíldarviku: **2 × 5 við RPE 4–5, 1 mín hvíld**. Aðra daga er henni sleppt. Lyfta vikureglunnar (þung á MD-4/MD-3, hröð á MD-2/MD-1) heldur sér: 2 auðveld sett í upphitun og svo vinnusettin. **Óvirk þar til leikmenn skrá sett** (taflan er tóm) | MicroPulse-regla; McHugh 2003 |
| `GOAL_PRIORITY` | Eitt aðalmarkmið (kafli 7) | — |
| **`YURI_PRIMER`** (Yuri frá 6. des. 2026; **IMTP aðalprimer frá 8. des. 2026**) | Kveikt með því að setja Yuri (lárétt mjaðmaýting standandi) á kraftlista liðsins. **Primer dagsins fer fremst**, á eftir upphitun, alla æfingadaga nema **MD+1** (batadagur): **IMTP, 2 × 3 s á fullu, 90 s hvíld** (hröðunarmarkmið á undirbúnings-/utan tímabils, MD-4/MD-3: **3 sett**, líka IMTP, val þjálfarans). Á **MD-2/MD-1** er ísómetríska IMTP sniðmátsins primerinn: hún færist fremst og ekkert bætist við. **Yuri verður primer** þann dag sem IMTP er þegar í æfingunni sem vinnulyfta (t.d. markmiðslyfta hámarksstyrks) eða öryggisregla útilokar IMTP: 2 × 3 á hvorn fót með léttri teygju, 30 s (hröðun 3 × 4 með teygju eða kapli, 60 s). Gulur dagur −1 sett; rauður/hald: engin. Kemur aldrei í stað annarrar æfingar og er aldrei val leikmanns. Telst ekki í hlöðnum endurtekningum eða snertingum og er aldrei skorinn vegna tíma. Leikmaður sem hefur aldrei skráð IMTP lærir hana fyrst í upphitun á MD-4 (`NEW_EXERCISE_INTRO`). **Valkostir** (val þjálfarans): **Yuri** (á meðan leikmenn læra hana), **DB snatch** og **Jump shrug**. Leikmaður getur skipt í símanum og TV-skjárinn sýnir þá sem „eða …“. Þeir þurfa ekki að vera á lista liðsins, en öryggisregla getur tekið þá út. Valkostur fær primer-skammt dagsins, ekki eigin vinnuskammt (sett primersins; Yuri „3 á hvorn fót, létt teygja“, DB snatch „3 á hvora hlið, létt, hratt“, Jump shrug „3 @ 30% 1RM réttstöðu, hratt“; 4 og 60 s hjá hröðun). Skipt til baka = skammtur primersins aftur | Regla þjálfarans. IMTP: Lum & Barbosa 2019 (stutt hámarks-ísómetrísk átök byggja kraft með lítilli þreytu); Tsoukos 2016 (stutt hámarks-ísómetrísk átök geta bætt stökk mínútum seinna). Engar rannsóknir á Yuri sjálfri; óbeinn stuðningur: Hicks 2020; Lin 2026. Skammtar og dagar eru MicroPulse-regla |
| `MISSED_DAY_NOT_SHIFTED` | Misstur dagur ekki færður (kafli 1) | — |
| Röð í contrast | Kraftur fyrst, svo styrkur. Undantekning: French contrast byrjar á þungu lyftunni | Regla þjálfarans |
| French contrast (frá 8. des. 2026) | Fjórar æfingar aðferðarinnar í hverjum hring: þung lyfta → plyo-stökk → hlaðið stökk → **teygjustutt stökk** (Band-assisted jump: teygja fest fyrir ofan, ~30% líkamsþyngdar létt af, hámarks CMJ). Kom í stað Med-ball rotational throw, sem var útfærsla MicroPulse án rannsóknar og líkist ekki fyrri æfingunum. Stökkið telst í stökksnertingum dagsins | Elbadry 2019; Barra-Moura 2024 (unglingar í fótbolta, contrast-þjálfun bætti CMJ); Markovic 2011 (stökk með −30% líkamsþyngd: CMJ +9% á móti +3,4% með +30% hleðslu) |
| **`SESSION_ORDER`** (frá 8. des. 2026) | Síðasta skrefið: (1) virkjunarblokkin (Yuri) fremst á eftir upphitun; (2) í venjulegri blokk fara kraftæfingar (stökk, köst, ólympískar, sprettir) á undan fyrstu styrklyftunni; (3) venjuleg kraftblokk sem kemur á eftir venjulegri styrkblokk færist upp fyrir hana. **Óbreytt eftir hönnun:** blokk með aðferð (contrast, cluster o.fl.) og hlutar sem koma á eftir henni; virkjunarblokk sniðmátsins (t.d. ísómetrísk virkjun á undan léttum stökkum á MD-2/MD-1). Færir eingöngu til; ein lína í rökstuðningi ef eitthvað færist | Regla þjálfarans (æfingauppsetning: kraftur fyrst, svo styrkur) |
| RPE-aðlögun | Tillaga á spjaldi þjálfara (+2,5–5% eða −5%). Breytir aldrei æfingunni | Zourdos 2016; Helms 2016 |
| **Ráðlögð þyngd úr stangarhraða** (6. des. 2026; % → hraði frá 8. des. 2026; `vbtLoad/loadFromSpeed.ts`, `resolveLiftZone`) | Aðeins lyftur með stangarhraðamælingar (GymAware / URU): trap bar, Bulgarian split squat, bekkpressa. Engin þyngd er vistuð: hún er reiknuð úr mælingum leikmannsins í hvert sinn, svo app leikmanns, TV-skjáirnir og spjald þjálfara sýna sömu tölu og ný sett færa hana. **Hraðamarkið er fundið í þessari röð:** (1) hraðasvæði æfingarinnar sjálfrar (t.d. úr markmiðsplani); (2) hraðasvæði dagsins (MD-4, MD-3); (3) skrifað % af hámarki, breytt í hraða með línu lyftunnar í reglu 7b (trap bar Gantois 2023, Bulgarian split squat Liao 2023), aðeins innan þess álags sem rannsóknin mældi; eitt % (80%) = ±2,5 í kringum það, bil (75–80%) = bilið sjálft; (4) ekkert af þessu → engin ráðlögð þyngd, aðeins „Síðast: X kg (dags.)“. **Þyngdin**, í þessari röð: (a) lesin af eigin hraða–þyngdarlínu leikmanns (3+ þyngdir, r² ≥ 0,5, innan 90 daga); (b) **frá 8. des. 2026:** síðasta sett fært með **eigin halla leikmannsins** milli léttustu og þyngstu þyngdar hans (miðgildi hraða á hvorri), ef léttari þyngdin er mest 90% af þeirri þyngri og hallinn er á milli hálfs og tvöfalds halla hópsins (án halla hópsins dugar að þyngri þyngdin sé hægari); (c) annars síðasta sett fært með halla hópsins. Af hverju (b): leikmaður sem missir hraða hraðar en hópurinn fékk of þunga tölu (dæmi: 132,5 kg þar sem 120 kg fóru á markhraðanum hjá honum). Miðað við mitt svæði; mest 10% yfir þyngstu mældu þyngd, minnst 80% af þeirri léttustu; námundað að 2,5 kg og **aldrei yfir þakið eða undir gólfið** (námundað niður við þakið, upp við gólfið). **Gamlar tölur renna aldrei út:** mæling eldri en 56 daga heitir „upphafsþyngd“ (merkt * á TV) og leikmaður staðfestir hana með fyrsta setti. Bekkpressa hefur enga birta hraðalínu í kerfinu og fær því aðeins „Síðast“ nema æfingin beri eigið hraðasvæði. Leikmaður án mælinga: „Engin tala enn – finndu þyngdina með fyrsta setti“. Breytir aldrei æfingunni, settum eða lit | Weakley 2021 (þyngd af eigin hraðalínu); Gantois 2023; Liao 2023 (% → hraði). Röðin, 10% þakið, 56 dagar, ±2,5 og mörk eigin halla (90%, hálfur–tvöfaldur halli hópsins) eru MicroPulse-regla |
| **Eins fótar valkostir við aðallyftuna** (8. des. 2026; `SP/oneLegSwap.ts`) | Aðallyftan er áfram tvífóta lyfta liðsins (fyrsta á lista þjálfarans). Leikmaður getur skipt henni út þann dag fyrir eins fótar lyftu af lista liðsins: í appinu („Skipta um æfingu“) og sýnt á TV („eða einn fótur“). **Hvaða lyftur:** eins fótar val leikmannsins fyrst, svo listi liðsins í röð þjálfarans; mest 3. Aldrei lyfta sem öryggisregla útilokar í dag eða er þegar í æfingunni. **Skammtur — vikureglan gildir líka (ákvörðun þjálfarans 8. des. 2026):** þegar vikureglan setti aðallyftuna (þungar endurtekningar dagsins, t.d. 3 × 3 á MD-4 á keppnistímabili) tekur eins fótar lyftan sömu sett og endurtekningar **á hvorn fót**, svo hvor fótur fær þungar endurtekningar dagsins, ekki 3 × 8 úr æfingasafninu. Álag: sama % af hámarki og aðallyftan; eins fótar lyfta sem dagsreglan gefur eigið hraðabil heldur því (Bulgarian split squat á MD-4: 0,41–0,50 m/s ≈ 70–80%). Klasahlé og hraðalína tvífóta lyftunnar fylgja henni, ekki eins fótar lyftunni. Lyfta sem vikureglan setti ekki: eigin skammtur eins fótar lyftunnar fyrir daginn (endurtekningar, álag, ábending), hvíld plássins, sett plássins en aldrei fleiri en eigin sett lyftunnar. Aðeins lyfta með eigin skammt fyrir daginn er boðin; skammtur annars dags er aldrei fenginn að láni. **Dagsreglurnar eru athugaðar síðast:** valkosturinn er prófaður í æfingunni og boðinn með þeim settum sem dagsreglurnar skilja eftir (t.d. færri sett á MD-3, þar sem mest 9 hlaðnar fótaendurtekningar eru leyfðar), og aðeins ef engin önnur æfing þarf að minnka. **Á markmiðslyftu (8 vikna plan; ákvörðun þjálfarans 8. des. 2026):** eins fótar lyftan tekur skammt markmiðsins, ekki sinn eigin: sett markmiðsins, endurtekningar þess á hvorn fót, hvíld þess og sama % af hámarki. Prósentan flyst, stangarhraðinn ekki (sama % hreyfist mishratt í ólíkum lyftum): Bulgarian split squat fær hraðann sem prósentan stendur fyrir í þeirri lyftu (Liao 2023; t.d. 55–65% = 0,54–0,63 m/s í stað 0,80–0,90 í trap bar), aðrar eins fótar lyftur halda prósentunni án hraðasvæðis. Merki markmiðsins helst á æfingunni, svo markmiðsspjaldið telur lotuna. Markmiðslyfta án prósentu (hvorki skrifuð né lesanleg úr hraðasvæðinu) fær engan eins fótar valkost. **Ekki boðið:** á primer, á skiptingu þjálfarans, á léttu útgáfu vikureglunnar nálægt leik (MD-2 / MD-1), né á lyftu liðsins þegar hún er með eigið hraðasvæði eða er hraða lyfta dagsins (hraðasvæði frá 0,80 m/s, t.d. trap bar á MD-3). Við skiptin fylgir hraðasvæði og hraðatapsmark lyftunni sem þau voru sett fyrir, svo eins fótar lyftan fær aldrei svæði trap bar. Verður aldrei sjálfgefin aðallyfta: vélin setur eins fótar lyftu sjálf aðeins við staðfesta ósamhverfu (`PALETTE_SYMMETRY_UNILATERAL`). Í stað aðallyftunnar teljast eins fótar endurtekningarnar á hvorn fót sem þungar endurtekningar dagsins (`WEEK_RULE_HEAVY_REPS`) | Val leikmanns: Ntoumanis 2021. % → hraði í split squat: Liao 2023. Hvaða lyftur, skammtur og hvenær er MicroPulse-regla |
| Mesó-lag | Hvíldarvika: helmingur setta, líka þungu settin í vikureglunni (`WEEK_RULE_DELOAD`). Lokavika: −1 sett. Uppbygging (undirbúnings/utan tímabils): +1 sett. Undirfasi ×0,5/0,6/1/1,25 á aðra aðalvinnu. **Nordic og Copenhagen breytast aldrei.** Þungu endurtekningarnar breytast ekki í lokaviku, undirfasa eða uppbyggingu | Issurin 2010; Cuthbert 2021; Rønnestad 2011 |

---

## 9. Afhending og val þjálfarans

**Hvað leikmaðurinn sér á „Í dag“** (`fetchStage4Plan`), í þessari röð:

0. **Daglegt sniðmát frá þjálfara.** Þá er styrktarspjaldið ekki sýnt.
1. **Æfing sem þjálfari sendi** (`player_today_strength_override`):
   - Læst, en aðlagast ef leikmaðurinn skráir sig inn síðar á verri lit (gulur −1 sett, rauður aðeins upphitun og
     liðleiki; #12). Sjálfvirk æfing er sett upp aftur við innskráningu.
   - Sjálfvirk æfing er falin á frídegi, handsend ekki.
2. **Prógramm liðsins eða Custom Programme.** Valið eftir liði, MD-degi, lit og fasa.
3. **Eldri varaleiðir.**
4. **Sjálfgefin bygging vélarinnar.**
5. **Hvíldarspjald.**
6. **Hlaup.**

Æfingavika (`player_training_programmes`) er ekki uppspretta fyrir „Í dag“.

**Sem senda æfingu** (síðasta sending vinnur):

| Leið | `origin` | Athugið |
|---|---|---|
| Ein æfing | `session` | |
| Hópsending | `bulk` | |
| 4 vikna blokk | `block` | **Aldrei aðlöguð eftir lit.** Eina leiðin sem sýnir árekstra |
| Leiðrétting | `corrective` | Án Mesó, markmiða og skiptinga |
| Sjálfvirkt kl. 09:00 | `auto` | Ekki á frídegi; ekki ef leikmaður á þegar æfingu |
| Endurbygging við check-in | `auto` | |

**Sendihættir:**

| Háttur | Æfingin | Val leikmanns |
|---|---|---|
| Standard | Sniðmát + gulur/rauður | Ekkert |
| Individualised | Allar reglur | Aðeins prufuleikmenn |
| Individualised + goals | Allar reglur | Allir |

**Hvar val þjálfarans er skráð:**

- **Skipting á æfingu:** `strength_session_overrides`. Ástæða er valfrjáls (ósamræmi 18).
- **Ósamhverfa:** `asymmetry_reviews`.
- **Sendiháttur og sjálfvirk sending:** `teams`.
- **Aðferðir, hvíldardagar, endurtekningar í setti og vikuplan:** `team_strength_palette`.
- **„Halda planinu“:** `session_fit_override_log`.
- **Hvað fór út:** `strength_send_log`.

`rulesEngine` og `automation` búa aðeins til viðvaranir og ábendingar. Þau breyta aldrei æfingunni.

---

## D. Reglur sem eru óvirkar eða nánast óvirkar

1. `VBT_LOAD_REDUCTION`: hraðagögnin koma alltaf tóm.
2. `SPRINT_DROP_*`: þarf GPS dagsins, en æfingin er send fyrir æfingu.
3. `SPRINT_EXPOSURE_UNDERLOAD` og `CONGESTED_WEEK_FLAG` gefa bara athugasemd.
4. Allar greinar fyrir „REDUCED“ og „HOLD“: liturinn gefur þau gildi aldrei.
5. `MISSED_DAY_NOT_SHIFTED`: sést aðeins í forskoðun þjálfara.
6. `NEW_EXERCISE_*`: settaskráin er tóm.
7. Lagfæringin í þriggja-daga-reglunni er aldrei sett inn sjálfkrafa. Hún er aðeins ráð.
8. „Stronger“- og „power“-markmið leikmanns eru hætt.
9. Hámarkshraði „>21 dagur → uppbyggingarhlaup“ er aðeins texti.
10. RPE-aðlögun: aðeins á spjaldi þjálfara.
11. Hemlunar-, CMJ-, NordBord-, ForceFrame- og skimunarreglur þegja ef gögnin vantar.

## C. Ósamræmi sem fannst (þitt að ákveða)

1. ~~**MD-2 hraðatexti.**~~ **Lagað 23. nóv.:** MD-2 er aðeins hraður dagur. Dagsreglan bannar þunga lyftu, hraðatap er
   mest 10% og textinn er 1,0–1,3 m/s eins og í vikureglunni. Engin leyfð MD-2 aðferð hafði þunga lyftu. Bannið nær
   aðeins viðbótum, t.d. búlgörsku úr deficit-skránni.
2. ~~**Mesó-lagið breytir föstum skömmtum.**~~ **Lagað 23. nóv.:**
   - Nordic og Copenhagen eru eins í hverri viku, óháð blokk, lokaviku eða undirfasa.
   - Þungu endurtekningarnar og skammtur nálægt leik haldast í lokaviku og undirfasa.
   - Aðeins hvíldarvika helmingar þungu settin og segir frá því (`WEEK_RULE_DELOAD`).
3. ~~**Deficit-skráin telst ekki með.**~~ **Lagað 23. nóv.:** á degi þar sem vikureglan setti þungu endurtekningarnar
   bætir hámarksstyrks-áhersla deficit-skrárinnar engri þungri lyftu við. Hún setur heldur enga lyftu aftur inn sem
   öryggisregla skipti út. Í staðinn kemur lína um að endurtekningarnar komi úr vikureglunni.
4. ~~**MD-3 á undirbúningstímabili.**~~ **Lagað 23. nóv.:**
   - Létt hlaðið hopp í contrast-umferð (≤40% af hámarki) telst nú sem stökksnertingar (mest 30), ekki hlaðnar
     endurtekningar.
   - Undirbúningstímabil: 3×3 þungt og 3 umferðir hopp. Keppnistímabil: 2×3 og 2 umferðir.
   - Cluster (3×12 við 80%) er ekki lengur í boði á MD-3. Dagsreglan tók lyftuna alveg út.
   - Gulur leikmaður á MD-3 contrast fór áður niður í cluster og missti styrktarlyftuna. Nú fer hann í ísómetríska
     lyftu.
5. ~~**Ný æfing og B1.**~~ **Lagað 23. nóv.:** lyfta sem vikureglan setti (þunga lyftan á MD-4/MD-3, hraðalyftan á
   MD-2/MD-1) er aldrei breytt í upphitun þótt hún sé ný. Leikmaðurinn fær 2 auðveld sett í upphitun til að læra hana
   og svo vinnusett dagsins. Skammtur vikureglunnar heldur. Aðrar nýjar æfingar verða áfram upphitun.
6. ~~**CMJ-skurður og skipting þjálfarans.**~~ **Lagað 23. nóv.:** skipting þjálfarans ræður hvaða æfing er gerð,
   ekki skammtinum. Hámörk dagsreglnanna gilda nú um hana eins og CMJ-skurðurinn. Bönn dagsins og tímaskurður sleppa
   henni áfram, og hún heldur alltaf a.m.k. einu setti. Línan segir „skipting þjálfara, heldur sér“.
7. ~~**`ADDON_CAP` á viku.**~~ **Lagað 23. nóv.:** aukasett prófsins fer aðeins á forvarnarskammt vikureglunnar (Nordic
   MD-4, Copenhagen MD-3), sem er einn dagur í viku. Nordic á öðrum degi (t.d. í sniðmáti MD-5) fær ekkert aukasett og
   línan segir hvert það fer. Hámarkið +1 á viku heldur því yfir alla vikuna.
8. ~~**Þétt vika.**~~ **Lagað 23. nóv.:** 2 leikir á 7 dögum, og dagurinn í dag innan þeirra 7 daga. Leikir í
   dag og fram í tímann koma úr dagatali liðsins og teljast alltaf. Leikur sem er búinn telst aðeins ef leikmaðurinn
   spilaði ≥60 mín. Áður taldi kóðinn aðeins leiki með mínútum á 15 daga bili, svo næsti leikur taldist aldrei.
9. ~~**Tvö „í röð“-hámörk.**~~ **Lagað 23. nóv.:** á keppnistímabili fylgir Mesó-dagatalið vikureglunni: mest 2
   æfingadagar í röð og leikdagur telst ekki með. Frídagurinn er valinn eins og í vikureglunni (MD+2, MD-2, svo dagar
   lengst frá leik), svo í 8 daga viku fellur MD-5 niður og vinna dagsins færist ekki annað. Í landsleikjahléi er
   vikan þung, hlaup, frí, blandað, virkjun. Utan tímabils heldur Mesó sínu hámarki (3, leikir taldir). Dagur sem
   þjálfari festi heldur sér.
10. ~~**MD+2 er meðhöndlaður á þrjá vegu.**~~ **Lagað 23. nóv.:** MD+2 er frídagur á keppnistímabili, alls staðar.
    - Álagsplanið og periodization-líkanið segja það. Æfing sem þjálfari setur á MD+2 er val þjálfarans: létt, 35%.
    - Markmiðsplan á keppnistímabili velur ekki MD+2, nema þjálfari hafi sett æfingu þar í vikuplaninu.
    - ~~Á undirbúningstímabili og utan tímabils er MD+2 áfram æfingadagur.~~ **Leiðrétt 25. nóv. (val þjálfara):**
      MD+2 er líka frídagur á undirbúningstímabili. Mesó-dagatalið (báðar Mesó-síðurnar) hefur alltaf gert MD+1
      áfyllingu og MD+2 frí í öllum fösum, svo dagatalið breytist ekki; regluskráin sagði rangt frá því.
      Sjálfvirka MD-röðunin í Week setup (`INSEASON_MD2_OFF`) gerir þetta aðeins á keppnistímabili, en frá lotu 4
      fær Míkró vikuna úr Mesó-dagatalinu og röðunin er þá aðeins varaleið. Æfing sem þjálfari setur á MD+2 helst.
11. ~~**Handsendar æfingar á frídögum.**~~ **Lagað 23. nóv.:** eins dags sending (einn leikmaður eða hópurinn) á
    degi sem vikuplanið merkir OFF fer út, því þjálfarinn valdi hana. Hún er sett upp eftir stöðu dagsins í
    leikvikunni (vélin hefur enga æfingu fyrir OFF) og fær línuna `DAY_RULE_COACH_DAY_OFF`: „frídagur í vikuplaninu,
    sent af því þjálfarinn valdi það“. Sendingarglugginn segir það líka. 4 vikna blokk sleppir dögum sem eru OFF
    þegar hún er send og telur þá upp. Sjálfvirka sendingin sendir áfram aldrei á frídegi.
12. ~~**Handsendar æfingar fylgja aldrei check-in síðar.**~~ **Lagað 23. nóv.:** þegar leikmaður skráir sig inn
    eftir að þjálfari sendi æfingu (einn leikmaður, hópurinn eða 4 vikna blokk) og liturinn er verri en sá sem æfingin
    var sett upp með, aðlagast hún á „Í dag“. Æfingarnar sem þjálfarinn valdi haldast. Gulur: eitt sett af hverri
    línu. Rauður: aðeins upphitun og liðleiki. Lína segir „aðlagað að innskráningu dagsins“. Ekkert er minnkað
    tvisvar: æfing sett upp á gulum degi er ekki minnkuð aftur á gulum degi. Sjálfvirka sendingin er áfram sett upp
    aftur á þjóninum og leiðréttingarsending er óbreytt (`handSentAdjust.ts`).
13. ~~**Utan tímabils fær vikureglu keppnistímabils**~~ **Lagað 23. nóv.:** þjálfarinn ákvað að utan tímabils haldi
    15 á viku eins og á keppnistímabili. Markmiðið þar er að stöðva tapið og 15 er yfir þeim 12 sem héldu styrk
    (Rønnestad 2011). Línan sagði „keppnistímabil“ og segir nú „utan tímabils, heldur eins og á keppnistímabili“
    (`weekRulePhaseOf`). Sama í textanum á /coach/strength.
14. ~~**Vika án leiks og án vikuplans**~~ **Lagað 23. nóv.:** lið sem hefur ekkert vikudagaplan fær sjálfgefið plan
    (`DEFAULT_NO_MATCH_WEEK`): mánudagur styrkur (MD-4), fimmtudagur sprengikraftur (MD-3), aðrir dagar léttir.
    Vikureglan og Nordic/Copenhagen gilda þá eins og í skipulagðri viku. Línan `NO_MATCH_DEFAULT_PLAN` segir að
    sjálfgefna planið hafi verið notað og hvar má setja plan liðsins. Færsla eina viku í senn heldur sér. Um leið og
    einn dagur er stilltur gildir plan þjálfarans. Í dag (23. nóv.) hefur aðeins Breiðablik (fótbolti) plan.
    Markmiðsplön (8 vikur) raða enn eftir eigin reglu þegar ekkert plan er til.
15. ~~**`buildMesoPlan` setur hvíldarviku 4. hverja viku líka á keppnistímabili**~~ **Lagað 23. nóv.:** vika sem
    byrjar á keppnistímabili (`inSeasonRange`) fær aldrei sjálfvirka hvíldarviku, eins og í `buildMesoBlocks`. Létt
    vika á tímabili er val þjálfarans. Undirbúningstímabil heldur hvíldarviku 4. hverja viku. PDF-ið segir það í
    athugasemd. Regla sem þegar var ákveðin (6. nóv.), svo ekki spurt.
16. ~~**Gulur dagur er meðhöndlaður á fimm vegu**~~ **Lagað 23. nóv.:** ein regla fyrir lyftur á gulum degi: eitt
    sett af hverri línu. Lína með eitt sett heldur því og upphitun og liðleiki haldast.
    - Vélin: −1 sett á hverja lyftu (var um 30% af fyrstu lyftu þriggja flokka). Aðferðarþrepið helst, aldrei þyngra
      en grænn dagur. Nordic og Copenhagen eru líka línur og missa eitt sett á gulum degi.
    - Sniðmát og handsend æfing (#12): −1 sett á hverja línu, óbreytt.
    - Markmiðslyftur: −1 sett (var helmingur).
    - Markmiðsæfing á velli: allt á fullu fer út, óbreytt (textinn er lagaður í #17).
    - CMJ-skurður er annað merki (stökkpróf), ekki gulur, og er óbreyttur.
17. ~~**Markmiðsplön**~~ **Lagað 23. nóv.:**
    - Plan er byggt fyrir tímabilið sem það keyrir á. Byggingar- og viðhaldsfasi (undirbúnings- og utan tímabils)
      gefa 3 æfingar á viku (`inSeasonFor`). Plan sem er samþykkt á keppnistímabili byrjar á undirbúningstímabili og
      fær því 3 á viku. Tvö plön sem voru þegar samþykkt með 2 á viku (Breiðablik) eru látin vera.
    - Gulur dagur: allt á fullu fer út, lyftur missa eitt sett (eina gula reglan, #16), restin eins og hún er skrifuð.
      Textinn segir það sama og mínúturnar fylgja blokkunum sem eftir eru (var helmingur mínútna).
    - Aldur óþekktur: leikmaðurinn fær áfram unglingaplanið, en planið segir að fæðingardag vanti, að appið biðji um
      hann við opnun eða að stjórnandi félagsins skrái hann, og að þá megi hefja nýtt plan (`AGE_UNKNOWN_FACT`, líka
      efst á spjaldinu). Í dag (23. nóv.) vantar fæðingardag hjá 195 af 277 virkum leikmönnum.
18. ~~**Ástæður þjálfara eru valfrjálsar á sumum stöðum**~~ **Lagað 23. nóv.:** ástæða með einum smelli er krafin
    áður en vistað er (`coachReasons.ts`, `CoachReasonPicker`). „Annað“ krefst nokkurra orða. Þjónninn athugar það
    sama og skilar villu án ástæðu.
    - Skipting á æfingu: búnaður, eymsli, tækni, ósk leikmanns, annað. Tillaga gervigreindar sem þjálfari samþykkir
      fær ástæðuna „AI“ með rökum hennar.
    - Afturköllun skiptingar: ástæðan er farin, mistök, annað.
    - Ósamhverfa, einn fótur: munur staðfestur, gömul meiðsli, annað. Halda tveimur fótum: sparkfótur, prófið lítur
      ekki rétt út, sjúkraþjálfari segir í lagi, annað.
    - Saga: hver skipting, breyting og afturköllun fer í `strength_session_override_log` (hver, hvenær, frá → til,
      af hverju). Ástæðan birtist á línunni í æfingunni („Coach override: …“) og í línu ósamhverfunnar, á máli
      lesandans.
19. ~~**Sjálfgefið tungumál**~~ **Lagað 23. nóv.:** ein regla fyrir allar sendingar (`sendLangFor`): mál
    leikmannsins í appinu, annars sjálfgefið mál liðsins, annars mál þjálfarans í viðmótinu, annars enska. Gildir um
    handsenda æfingu, alla hópinn, 4 vikna blokkina og leiðréttinguna. Sjálfvirka sendingin hefur engan þjálfara:
    leikmaður → lið → enska, eins og áður. Áður féll handsend æfing á íslensku, og blokk og leiðrétting hunsuðu mál
    leikmannsins. Í dag (23. nóv.) hafa 255 af 277 virkum leikmönnum ekki tilkynnt mál og 76 lið ekkert sjálfgefið
    mál, svo íslenskur þjálfari sendir þeim áfram á íslensku.

---

## Heimildir

Fullar heimildir fyrir stuttu tilvísanirnar í reglunum hér að ofan (sótt og borið saman 23. nóv. 2026). Heimildir
fyrir allan kóða æfingakerfisins, líka það sem er ekki í þessum lista, eru í
[`heimildir-aefingakerfis.md`](heimildir-aefingakerfis.md). Sama skrá er í kóðanum:
`src/lib/micropulse/references/ruleRefs.ts` (`findRefByShort`). Próf (`references/__tests__/ruleRefs.test.ts`)
passar að hver tilvísun sé skráð, annaðhvort full eða á listanum yfir óstaðfestar.

- Anderson L, Orme P, Di Michele R, Close GL, Milsom J, Morgans R, Drust B, Morton JP. Quantification of Seasonal-Long Physical Load in Soccer Players With Different Starting Status From the English Premier League: Implications for Maintaining Squad Physical Fitness. Int J Sports Physiol Perform 2016;11(8):1038–1046. doi:10.1123/ijspp.2015-0672 PMID 26915393
- Arnason A, Andersen TE, Holme I, Engebretsen L, Bahr R. Prevention of hamstring strains in elite soccer: an intervention study. Scand J Med Sci Sports 2008;18(1):40–48. doi:10.1111/j.1600-0838.2006.00634.x PMID 17355322
- Barra-Moura H, Vieira JG, Werneck FZ, Wilk M, Pascoalini B, Queiros V, de Assis GG, Bichowska-Pawęska M, Vianna J, Vilaça-Alves J. The effect of complex contrast training with different training frequency on the physical performance of youth soccer players: a randomized study. PeerJ 2024;12:e17103. PMID 38562995
- Bishop C, de Keijzer KL, Turner AN, Beato M. Measuring Interlimb Asymmetry for Strength and Power: A Brief Review of Assessment Methods, Data Analysis, Current Evidence, and Practical Recommendations. J Strength Cond Res 2023;37(3):745–750. doi:10.1519/JSC.0000000000004384 PMID 36695841
- Bourne MN, Duhig SJ, Timmins RG, Williams MD, Opar DA, Al Najjar A, Kerr GK, Shield AJ. Impact of the Nordic hamstring and hip extension exercises on hamstring architecture and morphology: implications for injury prevention. Br J Sports Med 2017;51(5):469–477. doi:10.1136/bjsports-2016-096130 PMID 27660368
- Buchheit M, Settembre M, Hader K, McHugh D. Exposures to near-to-maximal speed running bouts during different turnarounds in elite football: association with match hamstring injuries. Biol Sport 2023;40(4):1057–1067. doi:10.5114/biolsport.2023.125595 PMID 37867737
- Buchheit M, Settembre M, Hader K, McHugh D. Planning the Microcycle in Elite Football: To Rest or Not to Rest?. Int J Sports Physiol Perform 2023;18(3):293–299. doi:10.1123/ijspp.2022-0146 PMID 36596310
- Carling C, Lacome M, McCall A, Dupont G, Le Gall F, Simpson B, Buchheit M. Monitoring of Post-match Fatigue in Professional Soccer: Welcome to the Real World. Sports Med 2018;48(12):2695–2702. doi:10.1007/s40279-018-0935-z PMID 29740792
- Claudino JG, Cronin J, Mezêncio B, McMaster DT, McGuigan M, Tricoli V, Amadio AC, Serrão JC. The countermovement jump to monitor neuromuscular status: A meta-analysis. J Sci Med Sport 2017;20(4):397–402. doi:10.1016/j.jsams.2016.08.011 PMID 27663764
- Cuthbert M, Haff GG, Arent SM, Ripley N, McMahon JJ, Evans M, Comfort P. Effects of variations in resistance training frequency on strength development in well-trained populations and implications for in-season athlete training: a systematic review and meta-analysis. Sports Med 2021;51:1967–1982.
- Dos'Santos T, McBurnie A, Comfort P, Jones PA. The effects of six-weeks change of direction speed and technique modification training on cutting performance and movement quality in male youth soccer players. Sports 2019;7(9):205. doi:10.3390/sports7090205
- Elbadry N, Hamza A, Pietraszewski P, Alexe DI, Lupu G. Effect of the French Contrast Method on Explosive Strength and Kinematic Parameters of the Triple Jump Among Female College Athletes. J Hum Kinet 2019;69:225–230. doi:10.2478/hukin-2019-0047 PMID 31666904
- Hicks DS, Schuster JG, Samozino P, Morin J-B. Improving mechanical effectiveness during sprint acceleration: practical recommendations and guidelines. Strength Cond J 2020;42(2):45–62.
- Lin et al. Acute and long-term effects of hip thrust training on athletic performance: a systematic review and meta-analysis. PeerJ 2026.
- Markovic G, Vuk S, Jaric S. Effects of jump training with negative versus positive loading on jumping mechanics. Int J Sports Med 2011;32(5):365–372. doi:10.1055/s-0031-1271678
- Tsoukos A, Bogdanis GC, Terzis G, Veligekas P. Acute Improvement of Vertical Jump Performance After Isometric Squats Depends on Knee Angle and Vertical Jumping Ability. J Strength Cond Res 2016;30(8):2250–2257. doi:10.1519/JSC.0000000000001328 PMID 26808841
- van Dyk N, Behan FP, Whiteley R. Including the Nordic hamstring exercise in injury prevention programmes halves the rate of hamstring injuries: a systematic review and meta-analysis of 8459 athletes. Br J Sports Med 2019;53(21):1362–1370. doi:10.1136/bjsports-2018-100045 PMID 30808663
- Edouard P, Mendiguchia J, Lahti J, Arnal PJ, Gimenez P, Jiménez-Reyes P, Brughelli M, Samozino P, Morin JB. Sprint Acceleration Mechanics in Fatigue Conditions: Compensatory Role of Gluteal Muscles in Horizontal Force Production and Potential Protection of Hamstring Muscles. Front Physiol 2018;9:1706. doi:10.3389/fphys.2018.01706 PMID 30555346
- Fessi MS, Zarrouk N, Di Salvo V, Filetti C, Barker AR, Moalla W. Effects of tapering on physical match activities in professional soccer players. J Sports Sci 2016;34(24):2189–2194. doi:10.1080/02640414.2016.1171891 PMID 27065344
- Foster C. Monitoring training in athletes with reference to overtraining syndrome. Med Sci Sports Exerc 1998;30(7):1164–1168. doi:10.1097/00005768-199807000-00023 PMID 9662690
- Gantois P, Fonseca FS, Nakamura FY, Fortes LS, Fernandez-Fernandez J, Batista GR. Analysis of velocity- and power-load relationships of the free-weight back-squat and hexagonal bar deadlift exercises. Biol Sport 2023;40(1):201–208. doi:10.5114/biolsport.2023.112966 PMID 36636177
- Gathercole R, Sporer B, Stellingwerff T, Sleivert G. Alternative countermovement-jump analysis to quantify acute neuromuscular fatigue. Int J Sports Physiol Perform 2015;10(1):84–92. doi:10.1123/ijspp.2013-0413 PMID 24912201
- Greig L, Stephens Hemingway BH, Aspe RR, Cooper K, Comfort P, Swinton PA. Autoregulation in Resistance Training: Addressing the Inconsistencies. Sports Med 2020;50(11):1873–1887. doi:10.1007/s40279-020-01330-8 PMID 32813181
- Grgic J, Schoenfeld BJ, Davies TB, Lazinica B, Krieger JW, Pedisic Z. Effect of Resistance Training Frequency on Gains in Muscular Strength: A Systematic Review and Meta-Analysis. Sports Med 2018;48(5):1207–1220. doi:10.1007/s40279-018-0872-x PMID 29470825
- Gullett JC, Tillman MD, Gutierrez GM, Chow JW. A biomechanical comparison of back and front squats in healthy trained individuals. J Strength Cond Res 2009;23(1):284–292. doi:10.1519/JSC.0b013e31818546bb PMID 19002072
- Hader K, Rumpf MC, Hertzog M, Kilduff LP, Girard O, Silva JR. Monitoring the Athlete Match Response: Can External Load Variables Predict Post-match Acute and Residual Fatigue in Soccer? A Systematic Review with Meta-analysis. Sports Med Open 2019;5(1):48. doi:10.1186/s40798-019-0219-7 PMID 31820260
- Harøy J, Clarsen B, Wiger EG, Øyen MG, Serner A, Thorborg K, Hölmich P, Andersen TE, Bahr R. The Adductor Strengthening Programme prevents groin problems among male football players: a cluster-randomised controlled trial. Br J Sports Med 2019;53(3):150–157. doi:10.1136/bjsports-2017-098937 PMID 29891614
- Harrison PW, James LP, McGuigan MR, Jenkins DG, Kelly VG. Resistance Priming to Enhance Neuromuscular Performance in Sport: Evidence, Potential Mechanisms and Directions for Future Research. Sports Med 2019;49(10):1499–1514. doi:10.1007/s40279-019-01136-3 PMID 31203499
- Helme M, Tee J, Emmonds S, Low C. Does lower-limb asymmetry increase injury risk in sport? A systematic review. Phys Ther Sport 2021;49:204–213. doi:10.1016/j.ptsp.2021.03.001 PMID 33770741
- Helms ER, Cronin J, Storey A, Zourdos MC. Application of the Repetitions in Reserve-Based Rating of Perceived Exertion Scale for Resistance Training. Strength Cond J 2016;38(4):42–49. doi:10.1519/SSC.0000000000000218 PMID 27531969
- Hoff J, Helgerud J. Endurance and strength training for soccer players: physiological considerations. Sports Med 2004;34(3):165–180. doi:10.2165/00007256-200434030-00003 PMID 14987126
- van der Horst N, Smits DW, Petersen J, Goedhart EA, Backx FJ. The preventive effect of the nordic hamstring exercise on hamstring injuries in amateur soccer players: a randomized controlled trial. Am J Sports Med 2015;43(6):1316–1323. doi:10.1177/0363546515574057 PMID 25794868
- Issurin VB. New horizons for the methodology and physiology of training periodization. Sports Med 2010;40(3):189–206. doi:10.2165/11319770-000000000-00000 PMID 20199119
- Krause DA, Boyd MS, Hager AN, Smoyer EC, Thompson AT, Hollman JH. Reliability and accuracy of a goniometer mobile device application for video measurement of the functional movement screen deep squat test. Int J Sports Phys Ther 2015;10(1):37–44. PMID 25709861
- Lauersen JB, Andersen TE, Andersen LB. Strength training as superior, dose-dependent and safe prevention of acute and overuse sports injuries: a systematic review, qualitative analysis and meta-analysis. Br J Sports Med 2018;52(24):1557–1563. doi:10.1136/bjsports-2018-099078 PMID 30131332
- Liao K, Bian C, Chen Z, Yuan Z, Bishop C, Han M, Li Y, Zheng Y. Repetition velocity as a measure of loading intensity in the free weight and Smith machine Bulgarian split squat. PeerJ 2023;11:e15863. doi:10.7717/peerj.15863 PMID 37601249
- Lum D, Barbosa TM. Brief Review: Effects of Isometric Strength Training on Strength and Dynamic Performance. Int J Sports Med 2019;40(6):363–375. doi:10.1055/a-0863-4539 PMID 30943568
- Malone JJ, Di Michele R, Morgans R, Burgess D, Morton JP, Drust B. Seasonal training-load quantification in elite English premier league soccer players. Int J Sports Physiol Perform 2015;10(4):489–497. doi:10.1123/ijspp.2014-0352 PMID 25393111
- Malone S, Roe M, Doran DA, Gabbett TJ, Collins K. High chronic training loads and exposure to bouts of maximal velocity running reduce injury risk in elite Gaelic football. J Sci Med Sport 2017;20(3):250–254. doi:10.1016/j.jsams.2016.08.005 PMID 27554923
- Mann JB, Ivey PA, Sayers SP. Velocity-based training in football. Strength Cond J 2015;37(6):52–57. doi:10.1519/SSC.0000000000000177
- McBurnie AJ, Harper DJ, Jones PA, Dos'Santos T. Deceleration training in team sports: another potential 'vaccine' for sports-related injury? Sports Med 2022;52:1–12. doi:10.1007/s40279-021-01583-x
- McHugh MP. Recent advances in the understanding of the repeated bout effect: the protective effect against muscle damage from a single bout of eccentric exercise. Scand J Med Sci Sports 2003;13(2):88–97. doi:10.1034/j.1600-0838.2003.02477.x PMID 12641640
- Moalla W, Fessi MS, Nouira S, Mendez-Villanueva A, Di Salvo V, Ahmaidi S. Optimal Pretaper Phase on Physical Match Performance in Professional Soccer. Int J Sports Physiol Perform 2021;16(10):1483–1489. doi:10.1123/ijspp.2020-0334 PMID 33761460
- Mujika I, Padilla S. Detraining: loss of training-induced physiological and performance adaptations. Part I: short term insufficient training stimulus. Sports Med 2000;30(2):79–87. doi:10.2165/00007256-200030020-00002 PMID 10966148
- Nédélec M, McCall A, Carling C, Legall F, Berthoin S, Dupont G. Recovery in soccer: part I - post-match fatigue and time course of recovery. Sports Med 2012;42(12):997–1015. doi:10.2165/11635270-000000000-00000 PMID 23046224
- Ntoumanis N, Ng JYY, Prestwich A, Quested E, Hancox JE, Thøgersen-Ntoumani C, Deci EL, Ryan RM, Lonsdale C, Williams GC. A meta-analysis of self-determination theory-informed intervention studies in the health domain: effects on motivation, health behavior, physical, and psychological health. Health Psychol Rev 2021;15(2):214–244. doi:10.1080/17437199.2020.1718529 PMID 31983293
- Pareja-Blanco F, Sánchez-Medina L, Suárez-Arrones L, González-Badillo JJ. Effects of velocity loss during resistance training on performance in professional soccer players. Int J Sports Physiol Perform 2017;12(4):512–519. doi:10.1123/ijspp.2016-0170
- Post EG, Olson M, Trigsted S, Hetzel S, Bell DR. The Reliability and Discriminative Ability of the Overhead Squat Test for Observational Screening of Medial Knee Displacement. J Sport Rehabil 2017;26(1). doi:10.1123/jsr.2015-0178 PMID 27834577
- Rodríguez-Rosell D, Yáñez-García JM, Mora-Custodio R, Pareja-Blanco F, Ravelo-García AG, Ribas-Serna J, González-Badillo JJ. Velocity-based resistance training: impact of velocity loss in the set on neuromuscular performance and hormonal response. Appl Physiol Nutr Metab 2020;45(8):817–828. doi:10.1139/apnm-2019-0829 PMID 32017598
- Rønnestad BR, Nymark BS, Raastad T. Effects of in-season strength maintenance training frequency in professional soccer players. J Strength Cond Res 2011;25(10):2653–2660. PMID 21873897
- Ross SE, Guskiewicz KM, Yu B. Single-leg jump-landing stabilization times in subjects with functionally unstable ankles. J Athl Train 2005;40(4):298–304. PMID 16404451
- Sánchez-Medina L, Pallarés JG, Pérez CE, Morán-Navarro R, González-Badillo JJ. Estimation of Relative Load From Bar Velocity in the Full Back Squat Exercise. Sports Med Int Open 2017;1(2):E80–E88. doi:10.1055/s-0043-102933 PMID 30539090
- Sánchez-Sixto A, Harrison AJ, Floría P. Effects of plyometric vs. combined plyometric training on vertical jump biomechanics in female basketball players. J Hum Kinet 2021;77:25–35. doi:10.2478/hukin-2021-0009
- Schaber M, Guiser Z, Brauer L, Jackson R, Banyasz J, Miletti R, Hassen-Miller A. The Neuromuscular Effects of the Copenhagen Adductor Exercise: A Systematic Review. Int J Sports Phys Ther 2021;16(5):1210–1221. doi:10.26603/001c.27975 PMID 34631242
- Schoenfeld BJ, Contreras B, Krieger J, Grgic J, Delcastillo K, Belliard R, Alto A. Resistance Training Volume Enhances Muscle Hypertrophy but Not Strength in Trained Men. Med Sci Sports Exerc 2019;51(1):94–103. doi:10.1249/MSS.0000000000001764 PMID 30153194
- Spitz RW, Gonzalez AM, Ghigiarelli JJ, Sell KM, Mangine GT. Load-Velocity Relationships of the Back vs. Front Squat Exercises in Resistance-Trained Men. J Strength Cond Res 2019;33(2):301–306. doi:10.1519/JSC.0000000000002962 PMID 30688871
- Weakley J, Mann B, Banyard H, McLaren S, Scott T, Garcia-Ramos A. Velocity-based training: from theory to application. Strength Cond J 2021;43(2):31–49.
- Zourdos MC, Klemp A, Dolan C, Quiles JM, Schau KA, Jo E, Helms E, Esgro B, Duncan S, Garcia Merino S, Blanco R. Novel resistance training-specific rating of perceived exertion scale measuring repetitions in reserve. J Strength Cond Res 2016;30(1):267–275.

### Óstaðfestar tilvísanir

Þessar standa í reglunum eins og þær voru skrifaðar. Ekki var hægt að festa þær við eina grein og ekki er giskað á þær. Þú ákveður hvort þeim er skipt út.

