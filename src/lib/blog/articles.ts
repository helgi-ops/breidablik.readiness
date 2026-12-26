/**
 * Blog / fræðslugreinar fyrir MicroPulse heimasíðu.
 *
 * Hvert grein hefur IS og EN útgáfur. Efnið er geymt sem
 * Markdown-lík strengir sem birtast á /blog/[slug].
 */

export interface BlogArticle {
  slug: string;
  date: string;
  readMin: number;
  category: "meidslafovarnir" | "alagsstjornun" | "thjalfunarfraedi";
  author: string;
  titleIS: string;
  titleEN: string;
  summaryIS: string;
  summaryEN: string;
  audience: "players" | "coaches" | "both";
  sectionsIS: { heading: string; body: string }[];
  sectionsEN: { heading: string; body: string }[];
}

export const CATEGORY_LABELS: Record<BlogArticle["category"], { is: string; en: string; color: string }> = {
  meidslafovarnir: { is: "Meiðslaforvarnir", en: "Injury Prevention", color: "emerald" },
  alagsstjornun: { is: "Álagsstjórnun", en: "Load Management", color: "blue" },
  thjalfunarfraedi: { is: "Þjálfunarfræði", en: "Training Science", color: "purple" },
};

export const AUDIENCE_LABELS: Record<BlogArticle["audience"], { is: string; en: string }> = {
  players: { is: "Leikmenn", en: "Players" },
  coaches: { is: "Þjálfarar", en: "Coaches" },
  both: { is: "Leikmenn & þjálfarar", en: "Players & Coaches" },
};

export const ARTICLES: BlogArticle[] = [
  {
    slug: "reticulospinal-tract-and-strength",
    date: "2026-12-26",
    readMin: 6,
    category: "thjalfunarfraedi",
    author: "MicroPulse",
    audience: "coaches",
    titleIS: `Reticulospinal-brautin: gamla leiðin frá heilastofni að styrk`,
    titleEN: `The reticulospinal tract: an old pathway behind strength`,
    summaryIS: `Þegar þú verður sterkari breytist taugakerfið líka. Rannsóknir benda til þess að gömul braut úr heilastofninum eigi þar hlut að máli. Hér er hvað við vitum, hvað er óvíst og hvað það þýðir í lyftingasalnum.`,
    summaryEN: `When you get stronger, your nervous system changes too. Research suggests that an old pathway from the brainstem plays a part. Here is what we know, what is uncertain and what it means in the gym.`,
    sectionsIS: [
      {
        heading: `Tvær leiðir frá heila að vöðva`,
        body: `Þegar þú ákveður að lyfta einhverju þarf boðið að berast frá heilanum niður að taugafrumunum í mænunni. Leiðirnar eru nokkrar. Tvær skipta mestu hér.

Corticospinal-brautin liggur frá heilaberki niður í mænu. Hugsaðu um hana sem nákvæmu leiðina. Hún skiptir mestu í fínhreyfingum, til dæmis þegar þú hreyfir einn fingur í einu.

Reticulospinal-brautin byrjar í heilastofninum, sem er gamall hluti heilans. Hugsaðu um hana sem breiðu leiðina. Hún er yfirleitt tengd við líkamsstöðu, göngu, teygingu eftir hlutum og stórar hreyfingar þar sem margir vöðvar vinna saman (Baker, 2011).

Lengi vel skoðuðu styrktarrannsóknir nánast eingöngu þá fyrri.`,
      },
      {
        heading: `Hvað gerist þegar apar lyfta lóðum?`,
        body: `Árið 2020 þjálfuðu vísindamenn apa í að toga sífellt þyngri lóð í 8–9 vikur og prófuðu báðar brautirnar á leiðinni. Svörun við örvun reticulospinal-brautarinnar jókst. Svörun við örvun corticospinal-brautarinnar gerði það ekki (Glover og Baker, 2020).

Í seinni rannsókn voru báðar brautirnar virkar þegar kraftur var framleiddur. Frumur í heilastofni gáfu einfalt boð: meiri kraftur, hraðari boð. Frumurnar frá heilaberkinum voru fjölbreyttari, eins og þær sæju um smáatriðin (Glover og Baker, 2022).`,
      },
      {
        heading: `En hjá fólki?`,
        body: `Við getum ekki sett rafskaut í heilastofn á heilbrigðri manneskju og því er brautin prófuð óbeint. Ein aðferð er skyndilegt hátt hljóð. Þegar þú ert tilbúinn að hreyfa þig verður viðbragðið hraðara við hátt hljóð. Talið er að sú hröðun fari um heilastofninn.

Þjálfaðir bornir saman við óþjálfaða. Í einni rannsókn sýndi styrktarþjálfað fólk sterkari merki um virkni í reticulospinal-brautinni en óþjálfað (Akalu o.fl., 2024). Í annarri voru það hinir óþjálfuðu sem græddu meira á háa hljóðinu, og samt töldu höfundarnir að þjálfaði hópurinn nýtti brautina betur (Tanel o.fl., 2025). Sama próf má lesa á ólíka vegu.

Þjálfunarrannsóknir. Ein rannsókn frá 2026 fann breytingar í brautinni þegar fólk lyfti á eigin hraða en ekki þegar það fylgdi taktmæli (Akalu o.fl., 2026). Önnur frá sama ári fann engin skýr merki um það eftir sex vikna ísómetríska þjálfun, þótt karlarnir yrðu 27% sterkari (Walker o.fl., 2026).`,
      },
      {
        heading: `Hvað vitum við þá?`,
        body: `Nokkuð traust: styrkur er að hluta færni taugakerfisins og heilastofninn tekur þátt í að framleiða kraft.

Líklegt en ósannað hjá fólki: að styrktarþjálfun geri reticulospinal-brautina skilvirkari.

Óþekkt: hvaða æfing þjálfar hana best. Ef einhver selur þér „reticulospinal-æfingu“ skaltu biðja um rannsóknina.`,
      },
      {
        heading: `Hvað þýðir þetta í lyftingasalnum?`,
        body: `Þetta eru mínar ákvarðanir sem þjálfari. Þær passa við rannsóknirnar en rannsóknirnar sanna þær ekki.

Lyftu þungt og reglulega. Það er best prófaða leiðin til að verða sterkari, hvaða leið sem boðið fer.

Notaðu stórar hreyfingar. Hnébeygjur, tog og klofbeygjur láta marga vöðva vinna saman, og það er einmitt það sem brautin er yfirleitt tengd við.

Ekki stýra taktinum alltaf. Leyfðu leikmönnum að ýta stönginni upp af fullum ásetningi. Geymdu hægu talninguna þar til ástæða er til, til dæmis þegar verið er að læra hreyfingu.

Settu þunga daginn þar sem taugakerfið hefur tíma til að jafna sig. Eftir þungar hnébeygjur getur drifið til vöðvans verið minna í allt að tvo daga. Með einum leik í viku set ég hann fjórum dögum fyrir leik.`,
      },
      {
        heading: `Hvernig MicroPulse notar hugmyndina`,
        body: `MicroPulse mælir ekki þessa braut og það getur enginn gert með stökki eða hraðamæli á stöng. Það sem kerfið gerir er að setja þungu lyftuna fjórum dögum fyrir leik og fylgjast með því hvernig stökk og styrkur leikmannsins bregðast við.`,
      },
      {
        heading: `Það sem við vitum ekki enn`,
        body: `Rannsóknir á fólki eru fáar, litlar og óbeinar og niðurstöðurnar stangast á. Flestar prófa handlegg, ekki fætur. Þess vegna lýsi ég þessu sem spennandi hugmynd en ekki sem þjálfunaraðferð.`,
      },
      {
        heading: `Heimildir`,
        body: `Akalu, Y., Tallent, J., Frazer, A. K., Siddique, U., Rostami, M., Howatson, G., Walker, S., & Kidgell, D. J. (2026). Resistance training tempo selectively modulates corticospinal and reticulospinal excitability in humans. The Journal of Physiology, 604(8), 3314–3343. https://doi.org/10.1113/JP289141

Akalu, Y., Tallent, J., Frazer, A. K., Siddique, U., Rostami, M., Vallance, P., Howatson, G., Walker, S., & Kidgell, D. J. (2024). Strength-trained adults demonstrate greater corticoreticular activation versus untrained controls. European Journal of Neuroscience, 59(9), 2336–2352. https://doi.org/10.1111/ejn.16297

Baker, S. N. (2011). The primate reticulospinal tract, hand function and functional recovery. The Journal of Physiology, 589(23), 5603–5612. https://doi.org/10.1113/jphysiol.2011.215160

Glover, I. S., & Baker, S. N. (2020). Cortical, corticospinal, and reticulospinal contributions to strength training. Journal of Neuroscience, 40(30), 5820–5832. https://doi.org/10.1523/JNEUROSCI.1923-19.2020

Glover, I. S., & Baker, S. N. (2022). Both corticospinal and reticulospinal tracts control force of contraction. Journal of Neuroscience, 42(15), 3150–3164. https://doi.org/10.1523/JNEUROSCI.0627-21.2022

Tanel, M., Kidgell, D. J., Vekki, S., Ahtiainen, J. P., Gomez-Guerrero, G., Halonen, E. J., Baker, S. N., & Walker, S. (2025). Reticulospinal and corticospinal responses in long-term strength-trained and untrained adults. European Journal of Applied Physiology, 125(11), 3283–3297. https://doi.org/10.1007/s00421-025-05834-x

Walker, S., Keogh, K. E. J., Tanel, M., Baker, A. S. W., Kidgell, D. J., Baker, A. M. E., & Baker, S. N. (2026). Six weeks of isometric resistance training led to evidence of corticospinal but not reticulospinal adaptation in previously untrained adult males. Experimental Brain Research, 244, 191. https://doi.org/10.1007/s00221-026-07391-x

Athugasemd: Heimildir eru settar fram í APA 7. útgáfu stíl; atriði voru sannreynd í gögnum útgefenda og PubMed. Greinin er fræðsluefni, ekki læknisráð.`,
      },
    ],
    sectionsEN: [
      {
        heading: `Two roads from the brain to the muscle`,
        body: `When you decide to lift something, the signal has to travel from the brain down to the nerve cells in the spinal cord. There are several roads. Two matter most here.

The corticospinal tract runs from the brain's surface to the spinal cord. Think of it as the precise road. It matters most for fine control, such as moving one finger at a time.

The reticulospinal tract starts in the brainstem, an old part of the brain. Think of it as the wide road. It is usually linked to posture, walking, reaching and big movements that involve many muscles (Baker, 2011).

For a long time, strength research looked almost only at the first one.`,
      },
      {
        heading: `What happens when monkeys lift weights`,
        body: `In 2020, researchers trained monkeys to pull heavier and heavier weights for 8–9 weeks, and tested both roads along the way. Responses to stimulating the reticulospinal tract grew. Responses to stimulating the corticospinal tract did not (Glover & Baker, 2020).

In a later study, both roads were active during force production. Cells in the brainstem gave a simple signal: more force, more firing. The cells from the brain's surface were more varied, as if they handled the details (Glover & Baker, 2022).`,
      },
      {
        heading: `What about people?`,
        body: `We cannot place electrodes in a healthy person's brainstem, so researchers test it indirectly. One method is a sudden loud sound. When you are ready to move, a loud sound makes you react faster. That speed-up is thought to go through the brainstem.

Trained compared with untrained. In one study, strength-trained people showed stronger signs of reticulospinal activity than untrained people (Akalu et al., 2024). In another, it was the untrained who gained more from the loud sound, and the researchers still thought the trained group used the pathway better (Tanel et al., 2025). The same test can be read in different ways.

Training studies. One study from 2026 found changes in this pathway when people lifted at their own pace, but not when they followed a metronome (Akalu et al., 2026). Another from the same year found no clear sign of it after six weeks of isometric training, even though the men became 27% stronger (Walker et al., 2026).`,
      },
      {
        heading: `So what do we know?`,
        body: `Fairly solid: strength is partly a nervous-system skill, and the brainstem takes part in producing force.

Likely, but not proven in humans: that strength training makes the reticulospinal tract more effective.

Not known: which exercise trains it best. If someone sells you a "reticulospinal workout", ask for the study.`,
      },
      {
        heading: `What this means in the gym`,
        body: `These are my coaching decisions. They fit the research, but the research does not prove them.

Lift heavy, regularly. This is the best-tested way to get stronger, whatever road the signal takes.

Use big movements. Squats, pulls and split squats ask many muscles to work together, which is what this pathway is usually linked to.

Do not control the tempo all the time. Let players push the bar up with full intent. Save the slow count for when there is a reason, such as learning a movement.

Put the heavy day where the nervous system has time to recover. After heavy squats, the drive to the muscle can be lower for up to two days. With one match a week, I place it four days before the match.`,
      },
      {
        heading: `How MicroPulse uses the idea`,
        body: `MicroPulse does not measure this pathway, and nobody can do that with a jump or a bar-speed sensor. What it does is place the heavy lift four days before the match and follow how the player's jump and strength respond.`,
      },
      {
        heading: `What we don't know yet`,
        body: `Human studies are few, small and indirect, and their results do not agree. Most of them test the arm, not the legs. That is why I describe this as a promising idea and not as a training method.`,
      },
      {
        heading: `References`,
        body: `Akalu, Y., Tallent, J., Frazer, A. K., Siddique, U., Rostami, M., Howatson, G., Walker, S., & Kidgell, D. J. (2026). Resistance training tempo selectively modulates corticospinal and reticulospinal excitability in humans. The Journal of Physiology, 604(8), 3314–3343. https://doi.org/10.1113/JP289141

Akalu, Y., Tallent, J., Frazer, A. K., Siddique, U., Rostami, M., Vallance, P., Howatson, G., Walker, S., & Kidgell, D. J. (2024). Strength-trained adults demonstrate greater corticoreticular activation versus untrained controls. European Journal of Neuroscience, 59(9), 2336–2352. https://doi.org/10.1111/ejn.16297

Baker, S. N. (2011). The primate reticulospinal tract, hand function and functional recovery. The Journal of Physiology, 589(23), 5603–5612. https://doi.org/10.1113/jphysiol.2011.215160

Glover, I. S., & Baker, S. N. (2020). Cortical, corticospinal, and reticulospinal contributions to strength training. Journal of Neuroscience, 40(30), 5820–5832. https://doi.org/10.1523/JNEUROSCI.1923-19.2020

Glover, I. S., & Baker, S. N. (2022). Both corticospinal and reticulospinal tracts control force of contraction. Journal of Neuroscience, 42(15), 3150–3164. https://doi.org/10.1523/JNEUROSCI.0627-21.2022

Tanel, M., Kidgell, D. J., Vekki, S., Ahtiainen, J. P., Gomez-Guerrero, G., Halonen, E. J., Baker, S. N., & Walker, S. (2025). Reticulospinal and corticospinal responses in long-term strength-trained and untrained adults. European Journal of Applied Physiology, 125(11), 3283–3297. https://doi.org/10.1007/s00421-025-05834-x

Walker, S., Keogh, K. E. J., Tanel, M., Baker, A. S. W., Kidgell, D. J., Baker, A. M. E., & Baker, S. N. (2026). Six weeks of isometric resistance training led to evidence of corticospinal but not reticulospinal adaptation in previously untrained adult males. Experimental Brain Research, 244, 191. https://doi.org/10.1007/s00221-026-07391-x

Note: References are formatted in APA 7th edition style; details verified against publisher and PubMed records. This article is educational, not medical advice.`,
      },
    ],
  },
  {
    slug: "isometrics-for-tendons",
    date: "2026-12-26",
    readMin: 7,
    category: "thjalfunarfraedi",
    author: "MicroPulse",
    audience: "coaches",
    titleIS: `Ísómetría fyrir sinar: hvað hjálpar og hvað er ofmetið`,
    titleEN: `Isometrics for tendons: what helps and what is oversold`,
    summaryIS: `Sinar styrkjast þegar þær fá nógu mikið álag. Ísómetrísk höld eru góð leið til þess, en þau eru ekki töfralausn við verkjum. Hér er hvað rannsóknirnar sýna.`,
    summaryEN: `Tendons get stronger when they are loaded hard enough. Isometric holds are a good way to do it, but they are not a magic painkiller. Here is what the research shows.`,
    sectionsIS: [
      {
        heading: `Hvað þarf sin?`,
        body: `Sin tengir vöðva við bein. Í spretti eða stökki teygist hún og sprettur til baka. Stífari sin skilar krafti hraðar áfram.

Sinar aðlagast þjálfun, rétt eins og vöðvar. Í yfirliti á 61 rannsókn urðu þær greinilega stífari við álag. Efnið sjálft batnaði mikið en sinin þykknaði aðeins lítillega (Lazarczuk o.fl., 2022).`,
      },
      {
        heading: `Álagið skiptir meira máli en tegund æfingar`,
        body: `Þetta er kannski gagnlegasta niðurstaðan fyrir þjálfara. Safngreining á 27 rannsóknum fann að stærð álagsins ræður því hversu mikið sinin aðlagast. Ekki skipti máli hvort vöðvinn hélt, styttist eða lengdist (Bohm o.fl., 2015).

Í einni rannsókn þjálfaði fólk annan fótinn með miklu togi á sinina en hinn með litlu, og heildarvinnan var sú sama. Aðeins sinin í fætinum með mikla togið varð stífari (Arampatzis o.fl., 2010).

Létt höld í nokkrar mínútur eru því ekki leiðin til að styrkja sin. Þung eru það.`,
      },
      {
        heading: `Hversu lengi á að halda?`,
        body: `Í 14 vikna rannsókn á hásin gerði fólk þunga kálfaspennu fjórum sinnum í viku. Sinin varð 57% stífari þegar haldið var í 3 sekúndur og slakað í 3. Að halda í 12 sekúndur virkaði líka en minna: 25%. Hröð stökk á öðrum fæti gáfu enga skýra breytingu (Bohm o.fl., 2014).

Talan er há og kemur úr litlum hópum, 12–14 manns. Það er stefnan sem skiptir máli: þungt, í nokkrar sekúndur, oft.`,
      },
      {
        heading: `Taka ísómetrísk höld verkinn burt?`,
        body: `Hér er sagan oft sögð of vel. Árið 2015 sýndi rannsókn á sex blakspilurum með verk í sininni neðan við hnéskel að þung höld tóku verkinn næstum alveg í að minnsta kosti 45 mínútur (Rio o.fl., 2015). Niðurstaðan fór um allan heim.

Seinni rannsóknir voru hófstilltari. Hjá 21 manns minnkaði verkurinn um tæplega eitt stig af tíu strax eftir æfingu og var kominn aftur 45 mínútum síðar. Höldin voru ekki betri en venjulegar lyftur (Holden o.fl., 2020). Yfirlit á tíu rannsóknum komst að því sama: ísómetrísk þjálfun er ekki betri en venjuleg styrktarþjálfun við langvinnum sinaverkjum (Clifford o.fl., 2020).

Góðu fréttirnar eru að hvort tveggja getur virkað. Hjá 29 stökkíþróttamönnum sem héldu áfram að spila að minnsta kosti þrisvar í viku drógu báðar leiðir úr verkjum á fjórum vikum (van Ark o.fl., 2016).`,
      },
      {
        heading: `Hvers vegna nota ég þau samt?`,
        body: `Ísómetrísk höld hafa hagnýta kosti þótt þau séu engin töfralausn. Þú stýrir bæði álagi og liðhorni. Mörgum leikmönnum finnst auðveldara að þola þau þegar sin er aum. Þau þreyta fæturna minna en þungar lyftur. Og það er hægt að gera þau nánast hvar sem er.

Þetta eru ástæður til að velja þau á réttum degi, ekki til að nota þau í staðinn fyrir allt annað.`,
      },
      {
        heading: `Svona geri ég þetta`,
        body: `Svona set ég þetta upp fyrir heilbrigða leikmenn. Þetta er mín ákvörðun sem þjálfari, byggð á rannsóknunum hér að ofan.

Álag: mikið, um 80–90% af því sem leikmaðurinn getur haldið eða ýtt.

Tími: 3–5 sekúndur á, 3 sekúndur af.

Magn: 4–5 sett með 4–5 höldum.

Tíðni: tvisvar til fjórum sinnum í viku í að minnsta kosti 12 vikur. Sinar þurfa tíma.

Æfingar: kálfahald með beinu hné og með bognu hné fyrir hásin. Klofbeygjuhald eða hald í fótaréttu fyrir sinina neðan við hnéskel.

Haltu svo áfram. Höldin eru einn hluti. Sinin þarf líka þungar lyftur yfir alla hreyfinguna og síðar stökk og spretti.

Aum sin er annað mál. Þá ætti sjúkraþjálfari, osteópati eða læknir að skoða hana áður en álagið er skipulagt.`,
      },
      {
        heading: `Hvernig MicroPulse notar hugmyndina`,
        body: `Í MicroPulse er safn af ísómetrískum æfingum og hver þeirra er merkt sem ýta eða halda, svo þjálfarinn getur valið eftir markmiði. Ef leikmaður merkir við verk sér þjálfarinn það áður en æfingin er skipulögð.`,
      },
      {
        heading: `Það sem við vitum ekki enn`,
        body: `Flestar rannsóknir á stífni sina voru gerðar á heilbrigðu fullorðnu fólki, ekki íþróttafólki á miðju tímabili. Við vitum ekki með vissu að stífari sin þýði færri meiðsli. Og við vitum enn ekki hvers vegna sumir fá góða verkjastillingu af höldum en aðrir enga.`,
      },
      {
        heading: `Heimildir`,
        body: `Arampatzis, A., Peper, A., Bierbaum, S., & Albracht, K. (2010). Plasticity of human Achilles tendon mechanical and morphological properties in response to cyclic strain. Journal of Biomechanics, 43(16), 3073–3079. https://doi.org/10.1016/j.jbiomech.2010.08.014

Bohm, S., Mersmann, F., & Arampatzis, A. (2015). Human tendon adaptation in response to mechanical loading: A systematic review and meta-analysis of exercise intervention studies on healthy adults. Sports Medicine – Open, 1, 7. https://doi.org/10.1186/s40798-015-0009-9

Bohm, S., Mersmann, F., Tettke, M., Kraft, M., & Arampatzis, A. (2014). Human Achilles tendon plasticity in response to cyclic strain: Effect of rate and duration. Journal of Experimental Biology, 217(22), 4010–4017. https://doi.org/10.1242/jeb.112268

Clifford, C., Challoumas, D., Paul, L., Syme, G., & Millar, N. L. (2020). Effectiveness of isometric exercise in the management of tendinopathy: A systematic review and meta-analysis of randomised trials. BMJ Open Sport & Exercise Medicine, 6(1), e000760. https://doi.org/10.1136/bmjsem-2020-000760

Holden, S., Lyng, K., Graven-Nielsen, T., Riel, H., Olesen, J. L., Larsen, L. H., & Rathleff, M. S. (2020). Isometric exercise and pain in patellar tendinopathy: A randomized crossover trial. Journal of Science and Medicine in Sport, 23(3), 208–214. https://doi.org/10.1016/j.jsams.2019.09.015

Lazarczuk, S. L., Maniar, N., Opar, D. A., Duhig, S. J., Shield, A., Barrett, R. S., & Bourne, M. N. (2022). Mechanical, material and morphological adaptations of healthy lower limb tendons to mechanical loading: A systematic review and meta-analysis. Sports Medicine, 52(10), 2405–2429. https://doi.org/10.1007/s40279-022-01695-y

Rio, E., Kidgell, D., Purdam, C., Gaida, J., Moseley, G. L., Pearce, A. J., & Cook, J. (2015). Isometric exercise induces analgesia and reduces inhibition in patellar tendinopathy. British Journal of Sports Medicine, 49(19), 1277–1283. https://doi.org/10.1136/bjsports-2014-094386

van Ark, M., Cook, J. L., Docking, S. I., Zwerver, J., Gaida, J. E., van den Akker-Scheek, I., & Rio, E. (2016). Do isometric and isotonic exercise programs reduce pain in athletes with patellar tendinopathy in-season? A randomised clinical trial. Journal of Science and Medicine in Sport, 19(9), 702–706. https://doi.org/10.1016/j.jsams.2015.11.006

Athugasemd: Heimildir eru settar fram í APA 7. útgáfu stíl; atriði voru sannreynd í gögnum útgefenda og PubMed. Greinin er fræðsluefni, ekki læknisráð.`,
      },
    ],
    sectionsEN: [
      {
        heading: `What a tendon needs`,
        body: `A tendon connects muscle to bone. In a sprint or a jump, it stretches and springs back. A stiffer tendon passes force on faster.

Tendons adapt to training, just like muscles. In a review of 61 studies, loading made them clearly stiffer. The material itself improved a lot, while the tendon grew only a little thicker (Lazarczuk et al., 2022).`,
      },
      {
        heading: `Load matters more than the type of exercise`,
        body: `This may be the most useful finding for a coach. A meta-analysis of 27 studies found that the size of the load decides how much the tendon adapts. Whether the muscle holds, shortens or lengthens did not matter (Bohm et al., 2015).

In one study, people trained one leg with high strain and the other with low, with the same total work. Only the high-strain leg got a stiffer tendon (Arampatzis et al., 2010).

So light holds for minutes are not the way to build a tendon. Heavy is.`,
      },
      {
        heading: `How long should you hold?`,
        body: `In a 14-week study of the Achilles tendon, people did heavy calf contractions four times a week. Holding for 3 seconds and relaxing for 3 made the tendon 57% stiffer. Holding for 12 seconds also worked, but less: 25%. Fast one-legged jumps gave no clear change (Bohm et al., 2014).

The number is large, and it comes from small groups of 12–14 people. The direction is what counts: heavy, a few seconds, many times.`,
      },
      {
        heading: `Do isometrics take away pain?`,
        body: `Here the story is often told too well. In 2015, a study of six volleyball players with pain in the tendon below the kneecap found that heavy holds almost removed the pain for at least 45 minutes (Rio et al., 2015). The result travelled around the world.

Later studies were less dramatic. In 21 people, pain fell by about one point out of ten right after training, and it was back 45 minutes later. Holds were no better than ordinary lifting (Holden et al., 2020). A review of ten trials reached the same conclusion: isometric exercise is not better than ordinary strength training for long-lasting tendon pain (Clifford et al., 2020).

The good news is that both can work. In 29 jumping athletes who kept playing at least three times a week, four weeks of either type reduced pain (van Ark et al., 2016).`,
      },
      {
        heading: `Why I still use them`,
        body: `Isometrics have practical strengths, even if they are not magic. You control the load and the joint angle. Many players find them easier to tolerate when a tendon is sore. They tire the legs less than heavy lifting. And you can do them almost anywhere.

These are reasons to choose them on the right day, not to use them instead of everything else.`,
      },
      {
        heading: `How to do it`,
        body: `This is how I set it up for healthy players. It is my coaching decision, built on the studies above.

Load: hard, about 80–90% of what the player can hold or push.

Time: 3–5 seconds on, 3 seconds off.

Amount: 4–5 sets of 4–5 holds.

How often: two to four times a week, for at least 12 weeks. Tendons take time.

Exercises: calf hold with a straight knee and with a bent knee for the Achilles. Split squat or leg extension hold for the tendon below the kneecap.

Then move on. Holds are one part. The tendon also needs heavy lifting through the full movement, and later jumps and sprints.

A painful tendon is a different matter. Then a physiotherapist, an osteopath or a doctor should look at it before you plan the load.`,
      },
      {
        heading: `How MicroPulse uses the idea`,
        body: `MicroPulse has a library of isometric protocols and marks each one as a push or a hold, so the coach can choose by goal. If a player reports pain, the coach sees it before the session is planned.`,
      },
      {
        heading: `What we don't know yet`,
        body: `Most of the studies on tendon stiffness used healthy adults, not athletes in the middle of a season. We do not know for certain that a stiffer tendon means fewer injuries. And we still do not know why some people get good pain relief from holds while others get none.`,
      },
      {
        heading: `References`,
        body: `Arampatzis, A., Peper, A., Bierbaum, S., & Albracht, K. (2010). Plasticity of human Achilles tendon mechanical and morphological properties in response to cyclic strain. Journal of Biomechanics, 43(16), 3073–3079. https://doi.org/10.1016/j.jbiomech.2010.08.014

Bohm, S., Mersmann, F., & Arampatzis, A. (2015). Human tendon adaptation in response to mechanical loading: A systematic review and meta-analysis of exercise intervention studies on healthy adults. Sports Medicine – Open, 1, 7. https://doi.org/10.1186/s40798-015-0009-9

Bohm, S., Mersmann, F., Tettke, M., Kraft, M., & Arampatzis, A. (2014). Human Achilles tendon plasticity in response to cyclic strain: Effect of rate and duration. Journal of Experimental Biology, 217(22), 4010–4017. https://doi.org/10.1242/jeb.112268

Clifford, C., Challoumas, D., Paul, L., Syme, G., & Millar, N. L. (2020). Effectiveness of isometric exercise in the management of tendinopathy: A systematic review and meta-analysis of randomised trials. BMJ Open Sport & Exercise Medicine, 6(1), e000760. https://doi.org/10.1136/bmjsem-2020-000760

Holden, S., Lyng, K., Graven-Nielsen, T., Riel, H., Olesen, J. L., Larsen, L. H., & Rathleff, M. S. (2020). Isometric exercise and pain in patellar tendinopathy: A randomized crossover trial. Journal of Science and Medicine in Sport, 23(3), 208–214. https://doi.org/10.1016/j.jsams.2019.09.015

Lazarczuk, S. L., Maniar, N., Opar, D. A., Duhig, S. J., Shield, A., Barrett, R. S., & Bourne, M. N. (2022). Mechanical, material and morphological adaptations of healthy lower limb tendons to mechanical loading: A systematic review and meta-analysis. Sports Medicine, 52(10), 2405–2429. https://doi.org/10.1007/s40279-022-01695-y

Rio, E., Kidgell, D., Purdam, C., Gaida, J., Moseley, G. L., Pearce, A. J., & Cook, J. (2015). Isometric exercise induces analgesia and reduces inhibition in patellar tendinopathy. British Journal of Sports Medicine, 49(19), 1277–1283. https://doi.org/10.1136/bjsports-2014-094386

van Ark, M., Cook, J. L., Docking, S. I., Zwerver, J., Gaida, J. E., van den Akker-Scheek, I., & Rio, E. (2016). Do isometric and isotonic exercise programs reduce pain in athletes with patellar tendinopathy in-season? A randomised clinical trial. Journal of Science and Medicine in Sport, 19(9), 702–706. https://doi.org/10.1016/j.jsams.2015.11.006

Note: References are formatted in APA 7th edition style; details verified against publisher and PubMed records. This article is educational, not medical advice.`,
      },
    ],
  },
  {
    slug: "velocity-loss-stop-before-you-slow-down",
    date: "2026-12-26",
    readMin: 6,
    category: "thjalfunarfraedi",
    author: "MicroPulse",
    audience: "coaches",
    titleIS: `Hraðatap: hættu settinu áður en þú hægir of mikið á þér`,
    titleEN: `Velocity loss: stop the set before you slow down`,
    summaryIS: `Þú þarft ekki að klára þig í hverju setti til að verða sterkari. Hraðatap segir þér hvenær settið hefur skilað sínu, og fyrir stökk og spretti er minna oft betra.`,
    summaryEN: `You do not have to empty the tank in every set to get stronger. Velocity loss tells you when the set has done its job, and for jumping and sprinting, less is often better.`,
    sectionsIS: [
      {
        heading: `Hvað er hraðatap?`,
        body: `Lyftu þyngd eins hratt og þú getur. Fyrsta eða önnur endurtekning er yfirleitt hröðust. Svo hægir á stönginni, endurtekningu fyrir endurtekningu, þegar þú þreytist.

Hraðatap segir hversu miklu hægari stöngin er orðin. Ef besta endurtekningin fór á 0,80 metrum á sekúndu og sú síðasta á 0,64 hefur þú tapað 20%.

Í stað þess að skrifa „3 sett af 6“ getur þjálfarinn skrifað „3 sett, hættu við 15% tap“. Á góðum degi nær leikmaðurinn fleiri endurtekningum. Á þreyttum degi færri.`,
      },
      {
        heading: `Færri endurtekningar, sami styrkur`,
        body: `Í þekktri rannsókn tóku 22 ungir karlar hnébeygju í átta vikur. Annar hópurinn hætti hverju setti við 20% tap en hinn við 40%. Fyrri hópurinn gerði 40% færri endurtekningar. Báðir urðu jafn sterkir. Hópurinn sem hætti fyrr bætti stökkið meira: 9,5% á móti 3,5% (Pareja-Blanco o.fl., 2017).

Safngreining bendir í sömu átt. Það virðist ekki breyta styrktarframförum hversu miklum hraða þú tapar. Að hætta fyrr er aðeins betra fyrir stökk og spretti. Að fara lengra er aðeins betra fyrir vöðvavöxt (Jukic o.fl., 2023).

Þetta er ekki alltaf svona skýrt. Í seinni rannsókn með fjórum hópum, frá 0 til 40% tapi, bættu allir sig svipað í styrk, stökki og spretti (Pareja-Blanco o.fl., 2020). Minna tap er því sjaldan verra og það kostar minna.`,
      },
      {
        heading: `Hvers vegna að spara þreytuna?`,
        body: `Af því að leikmaðurinn þarf að æfa fótbolta á morgun. Sett að uppgjöf valda meiri þreytu og meiri vöðvaskemmdum dagana á eftir (Vieira o.fl., 2022).

Það gæti líka kostað snerpu. Í rannsókninni með hópunum fjórum urðu þeir sem töpuðu 40% lengur að byggja upp kraft á fyrstu augnablikunum (Pareja-Blanco o.fl., 2020).

Ef markmiðið er stærri vöðvar er þetta öðruvísi. Þá virka sett nær uppgjöf betur (Robinson o.fl., 2024). Þau eiga heima utan tímabils, ekki tveimur dögum fyrir leik.`,
      },
      {
        heading: `Hvaða tölu á að nota?`,
        body: `Þetta eru mínar reglur. Þær passa við rannsóknirnar en engin rannsókn segir að nákvæmlega þessar tölur séu réttar.

Þungur styrktardagur, langt frá leik: hættu við um 15% tap.

Sprengikraftsdagur: hættu við um 10%.

Nálægt leik: hættu við um 10%, með léttar og hraðar þyngdir.

Vöðvauppbygging utan tímabils: 20–30% er í lagi.

Mikilvægasta reglan er sú sama alls staðar: hver endurtekning á að vera eins hröð og hægt er. Ef leikmaðurinn reynir ekki segir talan ekkert.`,
      },
      {
        heading: `Ekkert tæki? Notaðu þetta`,
        body: `Þú þarft almennilegan hraðamæli á stöngina til að mæla hraðatap. Án hans geturðu samt notað hugmyndina:

Hættu settinu þegar endurtekningin er greinilega hægari en sú fyrsta.

Skildu eftir 2–3 góðar endurtekningar.

Spurðu leikmanninn: „Hvað hefðirðu getað tekið margar í viðbót?“ Það er ekki fullkomið en miklu betra en að fara að uppgjöf í hvert skipti.`,
      },
      {
        heading: `Hvernig MicroPulse notar hugmyndina`,
        body: `Í MicroPulse hefur hver dagur leikvikunnar sitt þak: 15% á þunga deginum fjórum dögum fyrir leik og 10% á sprengikraftsdeginum og nær leik. Hraðinn kemur úr URU-mæli, ekki úr síma. Þjálfarinn á síðasta orðið.`,
      },
      {
        heading: `Það sem við vitum ekki enn`,
        body: `Flestar rannsóknir nota unga karla og eina æfingu, yfirleitt hnébeygju eða bekkpressu, í um átta vikur. Við vitum minna um konur, um heil tímabil og um leikmenn sem hlaupa líka mikið. Besta talan er líklega ekki sú sama fyrir alla.`,
      },
      {
        heading: `Heimildir`,
        body: `Jukic, I., Castilla, A. P., Ramos, A. G., Van Hooren, B., McGuigan, M. R., & Helms, E. R. (2023). The acute and chronic effects of implementing velocity loss thresholds during resistance training: A systematic review, meta-analysis, and critical evaluation of the literature. Sports Medicine, 53(1), 177–214. https://doi.org/10.1007/s40279-022-01754-4

Pareja-Blanco, F., Alcazar, J., Sánchez-Valdepeñas, J., Cornejo-Daza, P. J., Piqueras-Sanchiz, F., Mora-Vela, R., Sánchez-Moreno, M., Bachero-Mena, B., Ortega-Becerra, M., & Alegre, L. M. (2020). Velocity loss as a critical variable determining the adaptations to strength training. Medicine & Science in Sports & Exercise, 52(8), 1752–1762. https://doi.org/10.1249/MSS.0000000000002295

Pareja-Blanco, F., Rodríguez-Rosell, D., Sánchez-Medina, L., Sanchis-Moysi, J., Dorado, C., Mora-Custodio, R., Yáñez-García, J. M., Morales-Alamo, D., Pérez-Suárez, I., Calbet, J. A. L., & González-Badillo, J. J. (2017). Effects of velocity loss during resistance training on athletic performance, strength gains and muscle adaptations. Scandinavian Journal of Medicine & Science in Sports, 27(7), 724–735. https://doi.org/10.1111/sms.12678

Robinson, Z. P., Pelland, J. C., Remmert, J. F., Refalo, M. C., Jukic, I., Steele, J., & Zourdos, M. C. (2024). Exploring the dose-response relationship between estimated resistance training proximity to failure, strength gain, and muscle hypertrophy: A series of meta-regressions. Sports Medicine, 54(9), 2209–2231. https://doi.org/10.1007/s40279-024-02069-2

Vieira, J. G., Sardeli, A. V., Dias, M. R., Filho, J. E., Campos, Y., Sant'Ana, L., Leitão, L., Reis, V., Wilk, M., Novaes, J., & Vianna, J. (2022). Effects of resistance training to muscle failure on acute fatigue: A systematic review and meta-analysis. Sports Medicine, 52(5), 1103–1125. https://doi.org/10.1007/s40279-021-01602-x

Athugasemd: Heimildir eru settar fram í APA 7. útgáfu stíl; atriði voru sannreynd í gögnum útgefenda og PubMed. Greinin er fræðsluefni, ekki læknisráð.`,
      },
    ],
    sectionsEN: [
      {
        heading: `What velocity loss is`,
        body: `Lift a weight as fast as you can. The first or second rep is usually the fastest. Then the bar slows down, rep by rep, as you get tired.

Velocity loss is how much slower the bar has become. If your best rep moved at 0.80 metres per second and the last one at 0.64, you have lost 20%.

Instead of writing "3 sets of 6", the coach can write "3 sets, stop at 15% loss". On a good day the player gets more reps. On a tired day, fewer.`,
      },
      {
        heading: `Fewer reps, same strength`,
        body: `In a well-known study, 22 young men squatted for eight weeks. One group stopped each set at 20% loss, the other at 40%. The first group did 40% fewer reps. Both became equally strong. The group that stopped earlier improved the jump more: 9.5% compared with 3.5% (Pareja-Blanco et al., 2017).

A meta-analysis points the same way. How much speed you lose does not seem to change strength gains. Stopping earlier is slightly better for jumps and sprints. Going further is slightly better for building muscle (Jukic et al., 2023).

It is not always that clear. In a later study with four groups, from 0 to 40% loss, all improved about the same in strength, jump and sprint (Pareja-Blanco et al., 2020). So lower loss is rarely worse, and it costs less.`,
      },
      {
        heading: `Why go lighter on the fatigue?`,
        body: `Because the player has to train football tomorrow. Sets to failure cause more tiredness and more muscle damage in the days after (Vieira et al., 2022).

There may also be a cost for speed. In the study with four groups, those who lost 40% became slower at building force in the first moments (Pareja-Blanco et al., 2020).

If the goal is bigger muscles, it is different. Then sets closer to failure work better (Robinson et al., 2024). That belongs in the off-season, not two days before a match.`,
      },
      {
        heading: `Which number should you use?`,
        body: `These are my rules. They fit the research, but no study says that exactly these numbers are right.

Heavy strength day, far from the match: stop at about 15% loss.

Power day: stop at about 10%.

Close to the match: stop at about 10%, with light and fast weights.

Muscle building in the off-season: 20–30% is fine.

The most important rule is the same for all of them: every rep should be done as fast as possible. If the player does not try, the number means nothing.`,
      },
      {
        heading: `No device? Use this`,
        body: `You need a proper bar-speed sensor to measure velocity loss. Without one, you can still use the idea:

Stop the set when the rep looks clearly slower than the first one.

Leave 2–3 good reps in the tank.

Ask the player: "How many more could you have done?" It is not perfect, but it is much better than going to failure every time.`,
      },
      {
        heading: `How MicroPulse uses the idea`,
        body: `In MicroPulse, each day of the match week has its own limit: 15% on the heavy day four days before the match, and 10% on the power day and closer to the match. Bar speed comes from a URU sensor, not from a phone. The coach has the last word.`,
      },
      {
        heading: `What we don't know yet`,
        body: `Most studies use young men and one exercise, usually the squat or bench press, for about eight weeks. We know less about women, about whole seasons and about players who also run a lot. The best number is probably not the same for everyone.`,
      },
      {
        heading: `References`,
        body: `Jukic, I., Castilla, A. P., Ramos, A. G., Van Hooren, B., McGuigan, M. R., & Helms, E. R. (2023). The acute and chronic effects of implementing velocity loss thresholds during resistance training: A systematic review, meta-analysis, and critical evaluation of the literature. Sports Medicine, 53(1), 177–214. https://doi.org/10.1007/s40279-022-01754-4

Pareja-Blanco, F., Alcazar, J., Sánchez-Valdepeñas, J., Cornejo-Daza, P. J., Piqueras-Sanchiz, F., Mora-Vela, R., Sánchez-Moreno, M., Bachero-Mena, B., Ortega-Becerra, M., & Alegre, L. M. (2020). Velocity loss as a critical variable determining the adaptations to strength training. Medicine & Science in Sports & Exercise, 52(8), 1752–1762. https://doi.org/10.1249/MSS.0000000000002295

Pareja-Blanco, F., Rodríguez-Rosell, D., Sánchez-Medina, L., Sanchis-Moysi, J., Dorado, C., Mora-Custodio, R., Yáñez-García, J. M., Morales-Alamo, D., Pérez-Suárez, I., Calbet, J. A. L., & González-Badillo, J. J. (2017). Effects of velocity loss during resistance training on athletic performance, strength gains and muscle adaptations. Scandinavian Journal of Medicine & Science in Sports, 27(7), 724–735. https://doi.org/10.1111/sms.12678

Robinson, Z. P., Pelland, J. C., Remmert, J. F., Refalo, M. C., Jukic, I., Steele, J., & Zourdos, M. C. (2024). Exploring the dose-response relationship between estimated resistance training proximity to failure, strength gain, and muscle hypertrophy: A series of meta-regressions. Sports Medicine, 54(9), 2209–2231. https://doi.org/10.1007/s40279-024-02069-2

Vieira, J. G., Sardeli, A. V., Dias, M. R., Filho, J. E., Campos, Y., Sant'Ana, L., Leitão, L., Reis, V., Wilk, M., Novaes, J., & Vianna, J. (2022). Effects of resistance training to muscle failure on acute fatigue: A systematic review and meta-analysis. Sports Medicine, 52(5), 1103–1125. https://doi.org/10.1007/s40279-021-01602-x

Note: References are formatted in APA 7th edition style; details verified against publisher and PubMed records. This article is educational, not medical advice.`,
      },
    ],
  },
  {
    slug: "strong-isnt-fast-rate-of-force-development",
    date: "2026-12-25",
    readMin: 7,
    category: "thjalfunarfraedi",
    author: "MicroPulse",
    audience: "coaches",
    titleIS: `Sterkur er ekki það sama og snöggur: hvernig taugakerfið byggir upp kraft hratt`,
    titleEN: `Strong isn't the same as fast: how your nervous system builds force quickly`,
    summaryIS: `Tveir leikmenn geta verið jafn sterkir en annar nær kraftinum miklu fyrr. Munurinn ræðst að stórum hluta af því hversu hratt taugakerfið kveikir á vöðvanum. Það er hægt að þjálfa.`,
    summaryEN: `Two players can be equally strong, yet one gets to that force much sooner. A large part of the difference is how fast the nervous system switches the muscle on. And you can train it.`,
    sectionsIS: [
      {
        heading: `Jafn sterkir, ólíkt fyrsta skref`,
        body: `Tveir leikmenn taka sömu þyngd í hnébeygju. Annar vinnur fyrstu tvo metrana í hvert skipti. Hvers vegna?

Skref í spretti bíður ekki eftir hámarkskraftinum. Fóturinn er á jörðinni í sekúndubrot en það tekur yfirleitt 0,3 sekúndur eða meira að ná fullum krafti (Aagaard o.fl., 2002). Það skiptir því ekki bara máli hversu mikinn kraft þú átt, heldur hversu mikið af honum þú nærð að nota í tæka tíð.

Þetta kallast krafthraði (rate of force development, RFD): hversu hratt krafturinn rís.`,
      },
      {
        heading: `Taugakerfið hefur tvær leiðir til að auka kraft`,
        body: `Hreyfieining er ein taugafruma og vöðvaþræðirnir sem hún stjórnar. Til að auka kraft getur taugakerfið gert tvennt:

1. Kveikt á fleiri hreyfieiningum.

2. Látið hverja þeirra senda boð hraðar. Það kallast boðtíðni (rate coding).

Við lítinn kraft skiptir mestu að kveikja á fleiri einingum. Þegar krafturinn eykst, og sérstaklega í hröðum samdrætti, vinnur boðtíðnin mestu vinnuna (Enoka og Duchateau, 2017).`,
      },
      {
        heading: `Hröðustu boðin koma á undan kraftinum`,
        body: `Árið 2019 mældu vísindamenn stakar taugafrumur á meðan 20 karlar spenntu einn vöðva framan á sköflungi eins hratt og þeir gátu. Frumurnar kviknuðu í stuttri hrinu og gátu sent meira en 200 boð á sekúndu. Boðtíðnin náði hámarki áður en krafturinn kom fram. Þeir sem höfðu hraðari taugaboð byggðu líka upp kraft hraðar (Del Vecchio o.fl., 2019b).

Stór hluti verksins er með öðrum orðum búinn áður en nokkur hreyfing sést.`,
      },
      {
        heading: `Er hægt að þjálfa þetta?`,
        body: `Já. Fjórar niðurstöður er gott að þekkja.

Hraður samdráttur með léttri þyngd. Fimm manns æfðu hraðar hreyfingar gegn 30–40% af hámarki. Á eftir kviknuðu hreyfieiningarnar fyrr og sendu boð hraðar (Van Cutsem o.fl., 1998). Þetta er mjög lítil rannsókn en hún sýnir að boðin sjálf geta breyst.

Þung styrktarþjálfun. Fimmtán karlar lyftu þungt í 14 vikur. Styrkurinn jókst um 16% og krafthraðinn um 17–26% eftir því hvaða tímagluggi var skoðaður (Aagaard o.fl., 2002).

Aðeins fjórar vikur. Boðtíðni hreyfieininga jókst eftir fjögurra vikna styrktarþjálfun (Del Vecchio o.fl., 2019a).

Ásetningurinn skiptir máli. Safngreining á 54 rannsóknum skoðaði hvaða þjálfun bætir mesta krafthraða. Hraðar hreyfingar virkuðu. Það gerðu hægar hreyfingar líka þegar fólk reyndi að hreyfa sig hratt. Hægar hreyfingar án þess ásetnings sýndu engin skýr áhrif (Blazevich o.fl., 2020).`,
      },
      {
        heading: `Hvað þýðir þetta í lyftingasalnum?`,
        body: `Rannsóknirnar styðja að nota bæði þunga og sprengikrafta vinnu og biðja um hraða. Reglurnar hér að neðan eru mínar ákvarðanir sem þjálfari, byggðar á því.

Sprengivinna fyrst. Gerðu hana á meðan leikmaðurinn er ferskur, á undan þungu settunum.

Fullur ásetningur í hverri endurtekningu. Reyndu að hreyfa stöngina hratt, líka þegar hún fer hægt.

Hættu áður en hraðinn hverfur. Hægt og þreytt stökk þjálfar ekki hröð boð.

Haltu þungum lyftum inni. Styrkurinn er þakið. Krafthraðinn segir til um hversu fljótt þú kemst þangað.

Ekki búast við endalausum framförum. Í safngreiningunni kom mest af framförunum yfirleitt á fyrstu vikunum. Breyttu áreitinu þegar framfarirnar stöðvast.`,
      },
      {
        heading: `Farðu varlega með tölurnar`,
        body: `Það er erfitt að mæla krafthraða vel (Maffiuletti o.fl., 2016). Útkoman breytist með fyrirmælunum, með því hvernig leikmaðurinn byrjar átakið og eftir því hvaða tímagluggi er notaður. Þess vegna:

Notaðu alltaf sama próf, sömu fyrirmæli og sama tímaglugga.

Berðu leikmanninn saman við sjálfan sig, ekki við töflu.

Ekki bregðast við lítilli breytingu eftir eitt próf.`,
      },
      {
        heading: `Hvernig MicroPulse notar hugmyndina`,
        body: `MicroPulse les ísómetrískt mid-thigh pull og stökkið saman. Ef leikmaður er sterkur en lengi að byggja upp kraft leggur kerfið til meiri sprengivinnu. Ef hann er snöggur en ekki sterkur leggur það til meiri styrk. Þetta er tillaga og rökin fylgja með, en þjálfarinn ákveður.`,
      },
      {
        heading: `Það sem við vitum ekki enn`,
        body: `Flestar taugafrumurannsóknirnar notuðu einn lítinn vöðva og átak án hreyfingar. Sprettur eða stökk er miklu flóknara. Við vitum að krafthraði batnar með þjálfun. Hversu mikið af því skilar sér í fyrstu tveimur metrunum í leik er óvissara.`,
      },
      {
        heading: `Heimildir`,
        body: `Aagaard, P., Simonsen, E. B., Andersen, J. L., Magnusson, P., & Dyhre-Poulsen, P. (2002). Increased rate of force development and neural drive of human skeletal muscle following resistance training. Journal of Applied Physiology, 93(4), 1318–1326. https://doi.org/10.1152/japplphysiol.00283.2002

Blazevich, A. J., Wilson, C. J., Alcaraz, P. E., & Rubio-Arias, J. A. (2020). Effects of resistance training movement pattern and velocity on isometric muscular rate of force development: A systematic review with meta-analysis and meta-regression. Sports Medicine, 50(5), 943–963. https://doi.org/10.1007/s40279-019-01239-x

Del Vecchio, A., Casolo, A., Negro, F., Scorcelletti, M., Bazzucchi, I., Enoka, R., Felici, F., & Farina, D. (2019a). The increase in muscle force after 4 weeks of strength training is mediated by adaptations in motor unit recruitment and rate coding. The Journal of Physiology, 597(7), 1873–1887. https://doi.org/10.1113/JP277250

Del Vecchio, A., Negro, F., Holobar, A., Casolo, A., Folland, J. P., Felici, F., & Farina, D. (2019b). You are as fast as your motor neurons: Speed of recruitment and maximal discharge of motor neurons determine the maximal rate of force development in humans. The Journal of Physiology, 597(9), 2445–2456. https://doi.org/10.1113/JP277396

Enoka, R. M., & Duchateau, J. (2017). Rate coding and the control of muscle force. Cold Spring Harbor Perspectives in Medicine, 7(10), a029702. https://doi.org/10.1101/cshperspect.a029702

Maffiuletti, N. A., Aagaard, P., Blazevich, A. J., Folland, J., Tillin, N., & Duchateau, J. (2016). Rate of force development: Physiological and methodological considerations. European Journal of Applied Physiology, 116(6), 1091–1116. https://doi.org/10.1007/s00421-016-3346-6

Van Cutsem, M., Duchateau, J., & Hainaut, K. (1998). Changes in single motor unit behaviour contribute to the increase in contraction speed after dynamic training in humans. The Journal of Physiology, 513(1), 295–305. https://doi.org/10.1111/j.1469-7793.1998.295by.x

Athugasemd: Heimildir eru settar fram í APA 7. útgáfu stíl; atriði voru sannreynd í gögnum útgefenda og PubMed. Greinin er fræðsluefni, ekki læknisráð.`,
      },
    ],
    sectionsEN: [
      {
        heading: `Same strength, different first step`,
        body: `Two players squat the same weight. One wins the first two metres every time. Why?

A sprint step does not wait for your maximum. The foot is on the ground for a fraction of a second, while reaching full force usually takes 0.3 seconds or more (Aagaard et al., 2002). So what counts is not only how much force you have. It is how much of it you can use in time.

Coaches call this rate of force development, or RFD: how fast force rises.`,
      },
      {
        heading: `The nervous system has two ways to get more force`,
        body: `A motor unit is one nerve cell and the muscle fibres it controls. To make more force, the nervous system can do two things:

1. Switch on more motor units.

2. Make each one fire faster. This is called rate coding.

At low force, switching on more units matters most. Above that, and especially in fast contractions, firing rate does most of the work (Enoka & Duchateau, 2017).`,
      },
      {
        heading: `The fastest firing comes before the force`,
        body: `In 2019, researchers recorded single nerve cells while 20 men pushed as fast as they could with one shin muscle. The cells switched on in a short burst and could fire more than 200 times a second. The firing peaked before the force appeared. The men whose nerve cells fired faster also built force faster (Del Vecchio et al., 2019b).

In other words, much of the job is done before you can see any movement.`,
      },
      {
        heading: `Can you train it?`,
        body: `Yes. Four findings are worth knowing.

Fast contractions with a light load. Five people trained fast movements against 30–40% of their maximum. Afterwards their motor units switched on earlier and fired faster (Van Cutsem et al., 1998). It is a very small study, but it shows that the signal itself can change.

Heavy strength training. Fifteen men did 14 weeks of heavy lifting. Their strength rose by about 16%, and their RFD by about 17–26% depending on the time window (Aagaard et al., 2002).

Only four weeks. Strength training for four weeks raised the firing rate of motor units compared with before (Del Vecchio et al., 2019a).

Intent matters. A meta-analysis of 54 studies looked at which training improves peak RFD. Fast movements worked. So did slow movements when people tried to move fast. Slow movements without that intent showed no clear effect (Blazevich et al., 2020).`,
      },
      {
        heading: `What this means in the gym`,
        body: `The research supports using both heavy and explosive work, and asking for speed. The rules below are my coaching decisions, built on that.

Explosive work first. Do it while the player is fresh, before the heavy sets.

Full intent on every rep. Try to move the bar fast, even when it moves slowly.

Stop before the speed goes. A slow, tired jump does not train a fast signal.

Keep heavy lifting in the plan. Strength is the ceiling. Speed is how quickly you get there.

Do not expect it to keep growing. In the meta-analysis, the largest gains tended to come in the first weeks. Change the stimulus when progress stops.`,
      },
      {
        heading: `Be careful with the numbers`,
        body: `RFD is hard to measure well (Maffiuletti et al., 2016). The result changes with the instructions you give, how the player starts the push and which time window you use. So:

Use the same test, the same instructions and the same time window every time.

Compare the player with himself, not with a table.

Do not react to a small change after one test.`,
      },
      {
        heading: `How MicroPulse uses the idea`,
        body: `MicroPulse reads the isometric mid-thigh pull and the jump together. If a player is strong but slow to build force, it suggests more explosive work. If he is fast but not strong, it suggests more strength. It is a suggestion with the reasons shown, and the coach decides.`,
      },
      {
        heading: `What we don't know yet`,
        body: `Most of the nerve-cell studies used one small muscle and a push without movement. A sprint or a jump is far more complex. We know that RFD improves with training. How much of that shows up in the first two metres of a match is less certain.`,
      },
      {
        heading: `References`,
        body: `Aagaard, P., Simonsen, E. B., Andersen, J. L., Magnusson, P., & Dyhre-Poulsen, P. (2002). Increased rate of force development and neural drive of human skeletal muscle following resistance training. Journal of Applied Physiology, 93(4), 1318–1326. https://doi.org/10.1152/japplphysiol.00283.2002

Blazevich, A. J., Wilson, C. J., Alcaraz, P. E., & Rubio-Arias, J. A. (2020). Effects of resistance training movement pattern and velocity on isometric muscular rate of force development: A systematic review with meta-analysis and meta-regression. Sports Medicine, 50(5), 943–963. https://doi.org/10.1007/s40279-019-01239-x

Del Vecchio, A., Casolo, A., Negro, F., Scorcelletti, M., Bazzucchi, I., Enoka, R., Felici, F., & Farina, D. (2019a). The increase in muscle force after 4 weeks of strength training is mediated by adaptations in motor unit recruitment and rate coding. The Journal of Physiology, 597(7), 1873–1887. https://doi.org/10.1113/JP277250

Del Vecchio, A., Negro, F., Holobar, A., Casolo, A., Folland, J. P., Felici, F., & Farina, D. (2019b). You are as fast as your motor neurons: Speed of recruitment and maximal discharge of motor neurons determine the maximal rate of force development in humans. The Journal of Physiology, 597(9), 2445–2456. https://doi.org/10.1113/JP277396

Enoka, R. M., & Duchateau, J. (2017). Rate coding and the control of muscle force. Cold Spring Harbor Perspectives in Medicine, 7(10), a029702. https://doi.org/10.1101/cshperspect.a029702

Maffiuletti, N. A., Aagaard, P., Blazevich, A. J., Folland, J., Tillin, N., & Duchateau, J. (2016). Rate of force development: Physiological and methodological considerations. European Journal of Applied Physiology, 116(6), 1091–1116. https://doi.org/10.1007/s00421-016-3346-6

Van Cutsem, M., Duchateau, J., & Hainaut, K. (1998). Changes in single motor unit behaviour contribute to the increase in contraction speed after dynamic training in humans. The Journal of Physiology, 513(1), 295–305. https://doi.org/10.1111/j.1469-7793.1998.295by.x

Note: References are formatted in APA 7th edition style; details verified against publisher and PubMed records. This article is educational, not medical advice.`,
      },
    ],
  },
  {
    slug: "post-activation-potentiation-honestly",
    date: "2026-12-25",
    readMin: 6,
    category: "thjalfunarfraedi",
    author: "MicroPulse",
    audience: "coaches",
    titleIS: `Þung lyfta á undan stökki: hvað gerir hún í raun?`,
    titleEN: `Heavy lift before a jump: what does it really do?`,
    summaryIS: `Þung lyfta getur gert næsta stökk eða sprett aðeins betri. Áhrifin eru raunveruleg en lítil, og þau ráðast af styrk leikmannsins og hvíldinni á milli.`,
    summaryEN: `A heavy lift can make the next jump or sprint a little better. The effect is real but small, and it depends on how strong the player is and how long you rest.`,
    sectionsIS: [
      {
        heading: `Hugmyndin`,
        body: `Þú tekur nokkrar þungar hnébeygjur. Þú hvílir. Svo stekkur þú, og stekkur aðeins hærra en venjulega.

Þetta er ein vinsælasta hugmyndin í sprengikraftsþjálfun. Þess vegna para þjálfarar þunga lyftu við stökk. En hvað sýna rannsóknirnar og hvað er óskhyggja?`,
      },
      {
        heading: `Tvennt sem heitir næstum það sama`,
        body: `Post-activation potentiation (PAP) gerist inni í vöðvanum. Eftir erfiðan samdrátt svarar vöðvinn næsta boði sterkar. Þetta varir stutt: áhrifin helmingast á um 28 sekúndum.

Post-activation performance enhancement (PAPE) er það sem þjálfarar sjá: betra stökk eða sprettur nokkrum mínútum síðar. Þá er mest af hinu eiginlega PAP horfið. Ávinningurinn kemur líklega að minnsta kosti að hluta frá heitari vöðva, meira vatni í vöðvanum og betri virkjun (Blazevich og Babault, 2019).

Þegar leikmaður stekkur hærra sex mínútum eftir hnébeygju er það því PAPE. Í flestum greinum er það enn kallað PAP.`,
      },
      {
        heading: `Hversu mikil eru áhrifin?`,
        body: `Safngreining á 47 rannsóknum fann lítil áhrif á stökk og köst og miðlungsmikil á spretti (Seitz og Haff, 2016).

Í sprettum undir 40 metrum fann yfirlit á 15 rannsóknum um 0,03 sekúndna bætingu á fyrstu 10 metrunum (de Oliveira o.fl., 2017). Það er lítið en þó ekki ekkert.

Farðu samt varlega. Ef samanburðurinn er við enga almennilega upphitun getur þunga lyftan einfaldlega verið góð upphitun. Heitari vöðvi byggir upp kraft hraðar: um 3–4% fyrir hverja gráðu (Wilson o.fl., 2025). Blazevich og Babault (2019) benda á að lítið sé til sem sýnir viðbótarávinning þegar leikmaðurinn hefur þegar hitað vel upp.`,
      },
      {
        heading: `Hverjir græða á þessu?`,
        body: `Sterkir leikmenn. Báðar stóru safngreiningarnar fundu meiri áhrif hjá sterkara og reyndara fólki (Wilson o.fl., 2013; Seitz og Haff, 2016). Nýrri greining á stökkhæð fann bætingu hjá íþróttafólki sem gat tekið að minnsta kosti tvöfalda líkamsþyngd í hnébeygju, en enga hjá hinum (Xu o.fl., 2025).

Fyrir ungan leikmann sem er ekki orðinn sterkur er besta notkunin á þungri hnébeygju að verða sterkari af henni.`,
      },
      {
        heading: `Hversu lengi á að hvíla?`,
        body: `Strax eftir þungu lyftuna er leikmaðurinn þreyttur. Síðan dvínar þreytan hraðar en ávinningurinn og það er glugginn sem þú leitar að.

Í einni safngreiningu virkaði 7–10 mínútna hvíld best. Eftir meira en 10 mínútur voru áhrifin nánast horfin (Wilson o.fl., 2013). Sterkari leikmenn þurfa mögulega styttri hvíld og veikari lengri (Seitz og Haff, 2016).

Þetta er mjög misjafnt milli fólks. Prófaðu með þínum leikmönnum: sama stökk, sama upphitun og 3, 6 og 9 mínútna hvíld, hvert á sínum degi.`,
      },
      {
        heading: `Svona nota ég þetta`,
        body: `Þetta eru mínar ákvarðanir sem þjálfari, ekki niðurstöður rannsókna.

Á æfingu: Ég para þunga lyftu við stökk af því að það sparar tíma og þjálfar styrk og hraða í sömu lotu. Ef stökkið verður líka aðeins betra er það bónus, ekki markmiðið.

Fyrir leik: Góð upphitun fyrst. Ég myndi aldrei prófa þunga lyftu í fyrsta sinn á leikdegi.

Með ungum leikmönnum: Styrkur fyrst. Pörunin má bíða.

Og ef stökkið versnar eftir þunga settið var hvíldin of stutt eða lyftan of erfið.`,
      },
      {
        heading: `Hvernig MicroPulse notar hugmyndina`,
        body: `Í MicroPulse á þung lyfta pöruð við stökk heima þremur dögum fyrir leik, á hraða- og sprengikraftsdeginum. Þyngdin fer eftir tölum leikmannsins sjálfs. Þjálfarinn getur breytt því.`,
      },
      {
        heading: `Það sem við vitum ekki enn`,
        body: `Rannsóknir nota mjög ólíkar lyftur, hvíldir og upphitanir, svo meðaltölin fela margt. Við vitum líka miklu meira um eitt stökk á einum degi en um heilt tímabil. Lítil bæting í dag sannar ekki betri þjálfunaráhrif yfir marga mánuði.`,
      },
      {
        heading: `Heimildir`,
        body: `Blazevich, A. J., & Babault, N. (2019). Post-activation potentiation versus post-activation performance enhancement in humans: Historical perspective, underlying mechanisms, and current issues. Frontiers in Physiology, 10, 1359. https://doi.org/10.3389/fphys.2019.01359

de Oliveira, J. J., Crisp, A. H., Barbosa, C. G. R., Silva, A. S., Baganha, R. J., & Verlengia, R. (2017). Effect of postactivation potentiation on short sprint performance: A systematic review and meta-analysis. Asian Journal of Sports Medicine, 8(4), e14566. https://doi.org/10.5812/asjsm.14566

Seitz, L. B., & Haff, G. G. (2016). Factors modulating post-activation potentiation of jump, sprint, throw, and upper-body ballistic performances: A systematic review with meta-analysis. Sports Medicine, 46(2), 231–240. https://doi.org/10.1007/s40279-015-0415-7

Wilson, C. J., Nunes, J. P., & Blazevich, A. J. (2025). The effect of muscle warm-up on voluntary and evoked force-time parameters: A systematic review and meta-analysis with meta-regression. Journal of Sport and Health Science, 14, 101024. https://doi.org/10.1016/j.jshs.2025.101024

Wilson, J. M., Duncan, N. M., Marin, P. J., Brown, L. E., Loenneke, J. P., Wilson, S. M. C., Jo, E., Lowery, R. P., & Ugrinowitsch, C. (2013). Meta-analysis of postactivation potentiation and power: Effects of conditioning activity, volume, gender, rest periods, and training status. Journal of Strength and Conditioning Research, 27(3), 854–859. https://doi.org/10.1519/JSC.0b013e31825c2bdb

Xu, Y., Dai, J., Liang, X., & Zhang, Y. (2025). Personalized warm-up strategies for adult athletes: A meta-analysis based on athletic level, gender, and region. Frontiers in Physiology, 16, 1706583. https://doi.org/10.3389/fphys.2025.1706583

Athugasemd: Heimildir eru settar fram í APA 7. útgáfu stíl; atriði voru sannreynd í gögnum útgefenda og PubMed. Greinin er fræðsluefni, ekki læknisráð.`,
      },
    ],
    sectionsEN: [
      {
        heading: `The idea`,
        body: `You do a few heavy squats. You rest. Then you jump, and you jump a little higher than usual.

This is one of the most popular ideas in power training. It is the reason coaches pair a heavy lift with a jump. But what does the research show, and what is wishful thinking?`,
      },
      {
        heading: `Two things with almost the same name`,
        body: `Post-activation potentiation (PAP) is something that happens inside the muscle. After a hard contraction, the muscle responds more strongly to the next signal. It is short: the effect is halved in about 28 seconds.

Post-activation performance enhancement (PAPE) is what coaches see: a better jump or sprint several minutes later. By then most of the classic PAP is gone. The gain probably comes at least partly from a warmer muscle, more water in the muscle and better activation (Blazevich & Babault, 2019).

So when a player jumps higher six minutes after a squat, that is PAPE. Most articles still call it PAP.`,
      },
      {
        heading: `How big is the effect?`,
        body: `A meta-analysis of 47 studies found a small effect on jumps and throws and a moderate one on sprints (Seitz & Haff, 2016).

For sprints under 40 metres, a review of 15 studies found about 0.03 seconds over the first 10 metres (de Oliveira et al., 2017). That is small, but it is not nothing.

Be careful, though. If the comparison is no real warm-up, the heavy lift may simply be a good warm-up. A warmer muscle produces force faster: about 3–4% for each degree (Wilson et al., 2025). Blazevich and Babault (2019) point out that there is little evidence of extra benefit when the player has already warmed up fully.`,
      },
      {
        heading: `Who gets it?`,
        body: `Strong players. Both large meta-analyses found bigger effects in stronger and more experienced people (Wilson et al., 2013; Seitz & Haff, 2016). A newer analysis of jump height found gains in athletes who could squat at least twice their body weight, and none in those who could not (Xu et al., 2025).

For a young player who is not strong yet, the best way to use a heavy squat is to get stronger from it.`,
      },
      {
        heading: `How long should you rest?`,
        body: `Right after the heavy lift the player is tired. Later the tiredness fades faster than the benefit, and that is the window you are looking for.

In one meta-analysis, 7–10 minutes of rest worked best. After more than 10 minutes the effect was almost gone (Wilson et al., 2013). Stronger players may need less rest, and weaker ones more (Seitz & Haff, 2016).

It varies a lot between people. Test it with your own players: same jump, same warm-up, and rest of 3, 6 and 9 minutes on different days.`,
      },
      {
        heading: `How I use it`,
        body: `These are my coaching decisions, not findings from a study.

In training: I pair a heavy lift with a jump because it saves time and trains strength and speed in the same block. If the jump also gets a little better, that is a bonus, not the goal.

Before a match: a good warm-up first. I would never try a heavy lift for the first time on match day.

With young players: strength first. The pairing can wait.

And if the jump gets worse after the heavy set, the rest was too short or the lift was too hard.`,
      },
      {
        heading: `How MicroPulse uses the idea`,
        body: `In MicroPulse, a heavy lift paired with jumps belongs three days before the match, the speed and power day. The weight follows from the player's own numbers. The coach can change it.`,
      },
      {
        heading: `What we don't know yet`,
        body: `Studies use very different lifts, rests and warm-ups, so the averages hide a lot. We also know much more about one jump on one day than about a whole season. A small gain today does not prove a better training effect over months.`,
      },
      {
        heading: `References`,
        body: `Blazevich, A. J., & Babault, N. (2019). Post-activation potentiation versus post-activation performance enhancement in humans: Historical perspective, underlying mechanisms, and current issues. Frontiers in Physiology, 10, 1359. https://doi.org/10.3389/fphys.2019.01359

de Oliveira, J. J., Crisp, A. H., Barbosa, C. G. R., Silva, A. S., Baganha, R. J., & Verlengia, R. (2017). Effect of postactivation potentiation on short sprint performance: A systematic review and meta-analysis. Asian Journal of Sports Medicine, 8(4), e14566. https://doi.org/10.5812/asjsm.14566

Seitz, L. B., & Haff, G. G. (2016). Factors modulating post-activation potentiation of jump, sprint, throw, and upper-body ballistic performances: A systematic review with meta-analysis. Sports Medicine, 46(2), 231–240. https://doi.org/10.1007/s40279-015-0415-7

Wilson, C. J., Nunes, J. P., & Blazevich, A. J. (2025). The effect of muscle warm-up on voluntary and evoked force-time parameters: A systematic review and meta-analysis with meta-regression. Journal of Sport and Health Science, 14, 101024. https://doi.org/10.1016/j.jshs.2025.101024

Wilson, J. M., Duncan, N. M., Marin, P. J., Brown, L. E., Loenneke, J. P., Wilson, S. M. C., Jo, E., Lowery, R. P., & Ugrinowitsch, C. (2013). Meta-analysis of postactivation potentiation and power: Effects of conditioning activity, volume, gender, rest periods, and training status. Journal of Strength and Conditioning Research, 27(3), 854–859. https://doi.org/10.1519/JSC.0b013e31825c2bdb

Xu, Y., Dai, J., Liang, X., & Zhang, Y. (2025). Personalized warm-up strategies for adult athletes: A meta-analysis based on athletic level, gender, and region. Frontiers in Physiology, 16, 1706583. https://doi.org/10.3389/fphys.2025.1706583

Note: References are formatted in APA 7th edition style; details verified against publisher and PubMed records. This article is educational, not medical advice.`,
      },
    ],
  },
  {
    slug: "microdosing-strength-in-season",
    date: "2026-12-25",
    readMin: 7,
    category: "alagsstjornun",
    author: "MicroPulse",
    audience: "coaches",
    titleIS: `Microdosing: sami styrkur, styttri æfingar`,
    titleEN: `Microdosing strength in season: same work, shorter sessions`,
    summaryIS: `Microdosing þýðir ekki að gera minna. Það þýðir að skipta vikuskammtinum í fleiri og styttri æfingar. Hér er hvað rannsóknirnar sýna, hver lágmarksskammturinn er og hvernig vikan getur litið út.`,
    summaryEN: `Microdosing does not mean doing less. It means splitting the week's work into more, shorter sessions. Here is what the research shows, what the minimum dose is and what a week can look like.`,
    sectionsIS: [
      {
        heading: `Vandinn sem allir þjálfarar þekkja`,
        body: `Tímabilið byrjar. Leikirnir koma hver á eftir öðrum og lyftingaæfingin er það fyrsta sem fær að víkja. Nokkrum vikum síðar er styrkurinn af undirbúningstímabilinu farinn að dvína.

Microdosing er eitt svar við þessu. En orðið er oft misskilið.`,
      },
      {
        heading: `Microdosing er ekki lágmarksskammtur`,
        body: `Microdosing þýðir að skipta heildarvinnu vikunnar í tíðar og stuttar æfingar (Cuthbert o.fl., 2024). Heildin er sú sama.

Lágmarksskammtur er annað: það minnsta sem þú getur gert og samt haldið því sem þú átt.

Hvort tveggja er gagnlegt. En ef þú minnkar heildina og kallar það microdosing ertu að gera minna, og það er gott að vita af því.`,
      },
      {
        heading: `Kostar það styrk að skipta vinnunni upp?`,
        body: `Það lítur ekki út fyrir það. Safngreining á vel þjálfuðu fólki fann engan skýran mun á styrk eftir æfingatíðni á 6–12 vikum (Cuthbert o.fl., 2021). Þú getur því fært vinnuna til svo hún passi við leikjadagskrána.

Í fótbolta gerðu 20 akademíuleikmenn sömu styrktaráætlun ýmist á tveimur eða fjórum æfingum í viku, fimm vikur af hvoru. Fjórar stuttar æfingar skiluðu miðlungsmeiri framförum í togprófinu og í styrk aftanlæris. Leikmennirnir kláruðu líka meira af því sem var á áætlun (Cuthbert, 2022).

Það síðasta er kannski mikilvægast. Besta áætlunin er sú sem er framkvæmd.

Þetta var lítil rannsókn úr doktorsritgerð, svo líttu á hana sem lofandi vísbendingu en ekki sönnun.`,
      },
      {
        heading: `Hversu lítið dugar til að halda styrk?`,
        body: `Fjórtán atvinnumenn í fótbolta æfðu styrk tvisvar í viku á undirbúningstímabilinu. Á tímabilinu tók helmingurinn eina æfingu í viku en hinir eina aðra hverja viku. Eftir 12 vikur hafði ein æfing í viku haldið bæði styrk og spretthraða. Ein aðra hverja viku dugði ekki (Rønnestad o.fl., 2011).

Hjá almenningi er hægt að halda styrk í allt að 32 vikur með einni æfingu í viku og einu setti í hverri æfingu, svo lengi sem þyngdin helst mikil (Spiering o.fl., 2021). Höfundarnir segja að gögnin dugi ekki til að gefa íþróttafólki nákvæmar tölur.

Mynstrið er þó skýrt: fækkaðu settum og æfingum ef þú þarft, en haltu þyngdinni.`,
      },
      {
        heading: `En stökkin?`,
        body: `52 strákar úr U17-liðum í fótbolta stunduðu stökkþjálfun í átta vikur. Einn hópur tók 82 stökk í viku á tveimur æfingum en annar 41 stökk á fjórum. Báðir bættu stökk og 10 metra sprett meira en samanburðarhópurinn og enginn munur var á milli þeirra (Liu o.fl., 2024).

Hér gerði seinni hópurinn í raun helmingi minna. Það er bæði microdosing og minni skammtur, og hjá þessum ungu leikmönnum dugði það.`,
      },
      {
        heading: `Svona getur vikan litið út`,
        body: `Þetta er dæmi um hvernig ég myndi setja hana upp með einum leik í viku. Þetta er mín ákvörðun sem þjálfari, ekki uppskrift úr rannsókn. MD-4 þýðir fjórum dögum fyrir leik. Hver æfing er 20–25 mínútur, á undan fótboltaæfingu.

MD-4: Þungir fætur. Ein lyfta á báðum fótum og ein æfing fyrir aftanlæri.

MD-3: Hraði og sprengikraftur. Lyfta pöruð við stökk og eitthvað fyrir efri hluta.

MD-2: Viðhald. Létt og hröð fótavinna og efri hluti. Ekkert þungt.

MD-1: Virkjun. Nokkrar hraðar endurtekningar, stutt og ferskt.

Leikmenn sem spiluðu lítið fá meiri vinnu daginn eftir leik. Þeir sem spiluðu mikið fá hana ekki.`,
      },
      {
        heading: `Þrenn mistök`,
        body: `Of létt. Stuttar æfingar verða auðveldlega léttar æfingar. Haltu að minnsta kosti einni þungri lyftu í vikunni.

Of mikið á hverjum degi. Ef leikmaðurinn er þreyttur eftir 20 mínútur var þetta ekki microdosing.

Engin skráning. Með mörgum litlum æfingum er auðvelt að missa yfirsýn. Leggðu vikuna saman.`,
      },
      {
        heading: `Hvernig MicroPulse notar hugmyndina`,
        body: `Á tímabilinu dreifir MicroPulse styrktarvinnunni sjálfgefið yfir leikvikuna á stuttar æfingar. Þjálfarinn getur skipt yfir í færri og lengri. Æfing dagsins lagar sig að viðbúnaði leikmannsins og þjálfarinn á síðasta orðið.`,
      },
      {
        heading: `Það sem við vitum ekki enn`,
        body: `Fáar rannsóknir hafa prófað microdosing beint og þær eru stuttar og litlar. Við vitum ekki hvort fjórar stuttar æfingar eru betri en tvær langar yfir heilt tímabil. Það sem við vitum er að skiptingin virðist ekki kosta neitt og að ein regluleg þung æfing í viku er miklu betri en engin.`,
      },
      {
        heading: `Heimildir`,
        body: `Cuthbert, M. (2022). Micro-dosing of resistance training in soccer players [Doctoral thesis, University of Salford].

Cuthbert, M., Haff, G. G., Arent, S. M., Ripley, N., McMahon, J. J., Evans, M., & Comfort, P. (2021). Effects of variations in resistance training frequency on strength development in well-trained populations and implications for in-season athlete training: A systematic review and meta-analysis. Sports Medicine, 51(9), 1967–1982. https://doi.org/10.1007/s40279-021-01460-7

Cuthbert, M., Haff, G. G., McMahon, J. J., Evans, M., & Comfort, P. (2024). Microdosing: A conceptual framework for use as programming strategy for resistance training in team sports. Strength and Conditioning Journal, 46(2), 180–201. https://doi.org/10.1519/SSC.0000000000000786

Liu, G., Wang, X., & Xu, Q. (2024). Microdosing plyometric training enhances jumping performance, reactive strength index, and acceleration among youth soccer players: A randomized controlled study design. Journal of Sports Science and Medicine, 23(2), 342–350. https://doi.org/10.52082/jssm.2024.342

Rønnestad, B. R., Nymark, B. S., & Raastad, T. (2011). Effects of in-season strength maintenance training frequency in professional soccer players. Journal of Strength and Conditioning Research, 25(10), 2653–2660. https://doi.org/10.1519/JSC.0b013e31822dcd96

Spiering, B. A., Mujika, I., Sharp, M. A., & Foulis, S. A. (2021). Maintaining physical performance: The minimal dose of exercise needed to preserve endurance and strength over time. Journal of Strength and Conditioning Research, 35(5), 1449–1458. https://doi.org/10.1519/JSC.0000000000003964

Athugasemd: Heimildir eru settar fram í APA 7. útgáfu stíl; atriði voru sannreynd í gögnum útgefenda og PubMed. Greinin er fræðsluefni, ekki læknisráð.`,
      },
    ],
    sectionsEN: [
      {
        heading: `The problem every coach knows`,
        body: `The season starts. Matches come thick and fast, and the gym session is the first thing to go. A few weeks later the strength built in pre-season is fading.

Microdosing is one answer. But the word is often misunderstood.`,
      },
      {
        heading: `Microdosing is not the minimum dose`,
        body: `Microdosing means dividing the week's total work into frequent, short sessions (Cuthbert et al., 2024). The total stays the same.

The minimum effective dose is something else: the least you can do and still keep what you have.

Both are useful. But if you cut the total and call it microdosing, you are doing less, and you should know that.`,
      },
      {
        heading: `Does splitting the work cost strength?`,
        body: `It does not look that way. A meta-analysis in well-trained people found no clear difference in strength between training frequencies over 6–12 weeks (Cuthbert et al., 2021). So you can move the work around to fit the match schedule.

In football specifically, 20 academy players did the same strength programme as two or four sessions a week, five weeks of each. The four short sessions gave moderately larger gains in the pull test and in hamstring strength. The players also completed more of the planned work (Cuthbert, 2022).

That last point may be the most important one. The best programme is the one that gets done.

This was a small study from a doctoral thesis, so read it as a promising sign, not proof.`,
      },
      {
        heading: `How little is enough to keep strength?`,
        body: `Fourteen professional footballers trained strength twice a week in pre-season. In season, half of them did one session a week and the other half one every second week. After 12 weeks, one session a week had kept their strength and sprint speed. One every second week had not (Rønnestad et al., 2011).

In the general population, strength can be kept for up to 32 weeks with one session a week and one set per exercise, as long as the weight stays heavy (Spiering et al., 2021). The authors say there is not enough data to give athletes exact numbers.

The pattern is clear, though: cut sets and sessions if you must, but keep the weight.`,
      },
      {
        heading: `What about jumps?`,
        body: `52 boys from under-17 football teams did jump training for eight weeks. One group did 82 jumps a week in two sessions, another 41 jumps in four. Both improved their jumps and their 10-metre sprint more than the control group, with no difference between the two (Liu et al., 2024).

Here the small group really did do half the work. That is both microdosing and a smaller dose, and for these young players it was enough.`,
      },
      {
        heading: `What a week can look like`,
        body: `This is an example of how I would set it up with one match a week. It is my coaching decision, not a protocol from a study. MD-4 means four days before the match. Each session is 20–25 minutes, before football training.

MD-4: Heavy legs. One two-leg lift and one hamstring exercise.

MD-3: Speed and power. A lift paired with jumps, and some upper body.

MD-2: Maintenance. Light, fast leg work and upper body. Nothing heavy.

MD-1: Activation. A few fast reps, fresh and short.

Players who did not play much get more work the day after the match. Players with big minutes do not.`,
      },
      {
        heading: `Three mistakes`,
        body: `Too light. Short sessions easily turn into easy sessions. Keep at least one heavy lift in the week.

Too much every day. If the player is tired after 20 minutes, it was not a microdose.

No record. With many small sessions, it is easy to lose count. Add up the week.`,
      },
      {
        heading: `How MicroPulse uses the idea`,
        body: `In season, MicroPulse spreads the strength work over the match week as short sessions by default. The coach can switch to fewer, longer sessions. The day's session adapts to the player's readiness, and the coach has the last word.`,
      },
      {
        heading: `What we don't know yet`,
        body: `Few studies have tested microdosing directly, and they are short and small. We do not know whether four short sessions beat two long ones over a whole season. What we do know is that the split seems to cost nothing, and that one regular heavy session a week is far better than none.`,
      },
      {
        heading: `References`,
        body: `Cuthbert, M. (2022). Micro-dosing of resistance training in soccer players [Doctoral thesis, University of Salford].

Cuthbert, M., Haff, G. G., Arent, S. M., Ripley, N., McMahon, J. J., Evans, M., & Comfort, P. (2021). Effects of variations in resistance training frequency on strength development in well-trained populations and implications for in-season athlete training: A systematic review and meta-analysis. Sports Medicine, 51(9), 1967–1982. https://doi.org/10.1007/s40279-021-01460-7

Cuthbert, M., Haff, G. G., McMahon, J. J., Evans, M., & Comfort, P. (2024). Microdosing: A conceptual framework for use as programming strategy for resistance training in team sports. Strength and Conditioning Journal, 46(2), 180–201. https://doi.org/10.1519/SSC.0000000000000786

Liu, G., Wang, X., & Xu, Q. (2024). Microdosing plyometric training enhances jumping performance, reactive strength index, and acceleration among youth soccer players: A randomized controlled study design. Journal of Sports Science and Medicine, 23(2), 342–350. https://doi.org/10.52082/jssm.2024.342

Rønnestad, B. R., Nymark, B. S., & Raastad, T. (2011). Effects of in-season strength maintenance training frequency in professional soccer players. Journal of Strength and Conditioning Research, 25(10), 2653–2660. https://doi.org/10.1519/JSC.0b013e31822dcd96

Spiering, B. A., Mujika, I., Sharp, M. A., & Foulis, S. A. (2021). Maintaining physical performance: The minimal dose of exercise needed to preserve endurance and strength over time. Journal of Strength and Conditioning Research, 35(5), 1449–1458. https://doi.org/10.1519/JSC.0000000000003964

Note: References are formatted in APA 7th edition style; details verified against publisher and PubMed records. This article is educational, not medical advice.`,
      },
    ],
  },
  {
    slug: "rpe-og-srpe-innra-alag",
    date: "2026-08-05",
    readMin: 11,
    category: "alagsstjornun",
    author: "MicroPulse",
    audience: "both",
    titleIS: "Áreynsluskyn (RPE) og session-RPE: vísindin á bak við einfaldasta álagsmælinn",
    titleEN: "RPE and session-RPE: the science behind the simplest load metric",
    summaryIS: `Ítarleg yfirferð fyrir þjálfara og íþróttafólk um Rate of Perceived Exertion (RPE) og session-RPE (sRPE) — söguna, réttmætið, formúlurnar og hvernig á að nota þetta rétt.`,
    summaryEN: `A detailed review for coaches and athletes on Rate of Perceived Exertion (RPE) and session-RPE (sRPE) — the history, the validity, the formulas, and how to use it properly.`,
    sectionsIS: [
      {
        heading: `Inngangur`,
        body: `Fátt í íþróttavísindum er jafn ódýrt, einfalt og vanmetið og ein spurning eftir æfingu: „Hversu erfið var þessi æfing, á skalanum 0–10?" Út frá því einu — margfölduðu með lengd æfingarinnar — er hægt að reikna innra þjálfunarálag hvers leikmanns, fylgjast með uppsöfnun, greina einhæfni í álagi og sjá hvaða vikur þarf að skoða betur. Þessi aðferð heitir session-RPE og hún er í dag ein mest rannsakaða og mest notaða álagsmæling í íþróttum heims (Haddad o.fl., 2017).

Þessi grein fer yfir hvaðan aðferðin kemur, hversu vel hún stenst vísindalega skoðun, hvernig hún tengist „innra vs ytra álagi", hvernig monotony og strain eru reiknuð, og — það sem mestu skiptir — hvernig á að safna og nota RPE þannig að tölurnar þýði raunverulega eitthvað.`,
      },
      {
        heading: `1. Rótin: Borg og áreynsluskynið`,
        body: `Hugtakið áreynsluskyn (rating of perceived exertion, RPE) á rætur í verkum sænska sálfræðingsins Gunnars Borg. Grundvallargrein hans, Psychophysical bases of perceived exertion (Borg, 1982), setti fram þá hugmynd að hægt sé að mæla huglæga skynjun á áreynslu á áreiðanlegan, magnbundinn hátt — að líkaminn sé í raun einn samþættur skynjari sem tekur inn merki frá vöðvum, hjarta, lungum og miðtaugakerfi og skilar einni heildartölu.

Borg þróaði tvo kvarða:

Borg 6–20 kvarðinn — hannaður þannig að talan margfölduð með 10 gæfi grófa spá um hjartsláttartíðni (RPE 13 ≈ 130 slög/mín hjá ungum einstaklingi). Talnabilið 6–20 endurspeglar hvíldar- til hámarkspúls.

Category-Ratio 10 kvarðinn (CR10) — 0 til 10 (stundum með ankeri yfir 10), sem hegðar sér eins og hlutfallskvarði og hentar betur til að lýsa vaxandi óþægindum og mæði. Það er CR10 (eða modified CR-10) sem session-RPE aðferðin notar.

Réttmæti Borg-kvarðans fyrir bæði þolþjálfun og styrktarþjálfun hefur ítrekað mælst hátt, þótt síðari greiningar bendi á að nákvæmnin sé háð aðstæðum og hvernig kvarðinn er kynntur (Borg, 1982; Haddad o.fl., 2017).`,
      },
      {
        heading: `2. Frá RPE til session-RPE: aðferð Fosters`,
        body: `Stökkið frá augnabliks-RPE yfir í nothæfan álagsmæli fyrir heilar æfingar kom frá Carl Foster og samstarfsfólki. Í grein sinni A new approach to monitoring exercise training (Foster o.fl., 2001) lögðu þau til einfalda margföldun:

session-RPE álag (AU) = RPE (CR10, 0–10) × lengd æfingar (mínútur)

Talan er í arbitrary units (AU, handahófseiningar). Ein 60 mínútna æfing sem leikmaður metur 7 gefur 420 AU; létt 30 mínútna endurheimt metin 3 gefur 90 AU. Þetta er snjallt vegna þess að álag er alltaf bæði ákefð og magn — stutt hörð æfing og löng létt æfing geta gefið sama álag, og aðferðin fangar hvort tveggja í einni tölu.

Lykilatriði: RPE er tekið fyrir æfinguna í heild, ekki á einstaka augnabliki, og helst nokkru eftir að henni lýkur (sjá kafla 6). Foster o.fl. (2001) sýndu að session-RPE fylgdi hlutlægum hjartsláttar-mælingum vel bæði í þrek- og millibilsæfingum og í körfuboltaæfingum, þótt algildu tölurnar væru ekki þær sömu.`,
      },
      {
        heading: `3. Innra vs ytra álag — hvað er RPE eiginlega að mæla?`,
        body: `Til að skilja hvað session-RPE mælir þarf greinarmuninn á ytra álagi og innra álagi (Impellizzeri, Marcora & Coutts, 2019):

Ytra álag (external load) er vinnan sem leikmaðurinn vinnur — vegalengd, háhraðahlaup, fjöldi spretta, lyftur og kíló, hröðun/hemlun. Þetta mæla GPS, hröðunarmælar og æfingaskrár.

Innra álag (internal load) er líffræðilega og sálræna svörunin við þeirri vinnu — hjartsláttur, laktat, áreynsluskyn, þreyta. Sama ytra álag getur valdið gjörólíku innra álagi hjá tveimur leikmönnum, eða hjá sama leikmanni á ferskum degi vs þreyttum.

session-RPE er mæling á innra álagi. Þar liggur styrkur hennar: hún fangar hvernig líkaminn raunverulega upplifði æfinguna, ekki bara hvað stóð á blaðinu. Impellizzeri o.fl. (2019) skilgreina innra og ytra álag sem tvo mælanlega hluta æfingaálags; lesin saman sýna þau hvað var gert (ytra álag) og hvernig leikmaðurinn réð við það (innra álag).`,
      },
      {
        heading: `4. Réttmæti og áreiðanleiki`,
        body: `Aðferðin er ekki bara þægileg — hún stenst vísindalega skoðun óvenju vel fyrir svo einfalt tæki.

Í fótbolta. Impellizzeri o.fl. (2004), í grein sem varð tímamótaverk, söfnuðu innra álagi úr 479 æfingum og báru session-RPE saman við þrjár hjartsláttar-byggðar álagsaðferðir. Allar einstaklingsbundnar fylgnitölur voru marktækar, á bilinu r = 0,50 til 0,85 (P < 0,01). Niðurstaðan: session-RPE er góður mælikvarði á heildar innra álag fótboltaæfinga — og krefst ekki dýrs búnaðar.

Yfirlitið. Í kerfisbundinni yfirferð sinni fóru Haddad o.fl. (2017) yfir bókmenntirnar frá 2001–2016. Þau fundu að 950 rannsóknir höfðu vitnað í upphaflegu Foster-greinina og að 36 rannsóknir höfðu prófað réttmæti og áreiðanleika aðferðarinnar með modified CR-10 kvarðanum. Niðurstaðan staðfesti gott réttmæti, áreiðanleika og innra samræmi session-RPE í fjölda íþrótta og hjá bæði körlum og konum.

Í styrktarþjálfun virkar aðferðin líka (Day o.fl., 2004), með þeim fyrirvara að þar endurspeglar RPE fremur staðbundna vöðvaáreynslu og óþægindi en miðlægt hjarta-/öndunarálag — svo túlka þarf tölur úr lyftingum í sínu samhengi.`,
      },
      {
        heading: `5. Monotony og strain: þegar álagið sjálft verður áhætta`,
        body: `Áður en session-RPE greinin kom út (2001) hafði Foster (1998) þegar bent á að heildarmagn álags eitt og sér segir ekki alla söguna — dreifing álagsins yfir vikuna skiptir líka máli. Út frá daglegu session-RPE álagi skilgreindi hann tvær stærðir:

Monotony (einhæfni) = meðaltal daglegs álags ÷ staðalfrávik daglegs álags (yfir vikuna). Há monotony þýðir að allir dagar eru svipaðir — engir raunverulegir hvíldardagar, enginn munur á hörðum og léttum.

Strain (álagsstreita) = vikuálag (samtala) × monotony. Þetta refsar fyrir sambland af miklu álagi og lítilli fjölbreytni.

Foster fann að stór hluti veikinda (algengt merki um ofþjálfun) kom fram þegar íþróttafólk fór yfir eigin álagsþröskulda, einkum tengt strain. Skilaboðin eru einföld og öflug: það er ekki bara hversu mikið þú þjálfar, heldur hvernig þú dreifir því — vika með háu en einhæfu álagi er áhættusamari en vika með sama heildarálagi en skýrum hörðum/léttum sveiflum.

Nýrri rannsóknir benda til einhverra tengsla milli álags og líkamsástands: hjá atvinnufótboltamönnum sem fylgt var eftir í 10 vikur (álag mælt með GPS) tengdist uppsafnað álag breytingum á líkamsástandi — skýrast styrk í hnéréttu — en fylgnin var lítil til mikil, svo álagið eitt og sér skýrði ekki breytingarnar á formi (Clemente o.fl., 2019).`,
      },
      {
        heading: `6. Hvernig á að safna session-RPE rétt`,
        body: `Aðferðin er aðeins jafn góð og gögnin sem fara inn. Hagnýtar reglur úr bókmenntunum:

1. Notaðu CR10 kvarðann (0–10) með stöðluðum orðum við tölurnar (0 = hvíld, 10 = hámarks áreynsla), og notaðu sama kvarðann alltaf.

2. Spyrðu um 30 mínútum eftir æfingu, og alltaf á sama tíma. 30 mínútur er sá tími sem session-RPE hefur jafnan notað (Christen o.fl. 2016). Rannsóknum ber ekki saman um hvort tíminn skipti máli: í styrktarþjálfun var RPE eftir 5 og 10 mínútur annað en eftir 30 mínútur (Singh o.fl. 2007), en hnefaleikarar gáfu sömu tölu eftir 10 og 30 mínútur (Uchida o.fl. 2014), og önnur rannsókn fann engan mun frá 5 mínútum upp í sólarhring (Christen o.fl. 2016). Mestu skiptir að spyrja alltaf á sama tíma.

3. Safnaðu einslega. Leikmenn eiga ekki að heyra svar hvers annars — annars hópast tölurnar saman (félagsleg áhrif).

4. Margfaldaðu með raunlengd virkrar æfingar í mínútum, ekki heildartíma með hléum ef þau eru löng.

5. Vertu samkvæm(ur). Gildið liggur í þróuninni yfir vikur og mánuði, svo aðferðin verður að vera eins í hvert sinn.`,
      },
      {
        heading: `7. Þættir sem hafa áhrif á RPE`,
        body: `RPE er huglægt, og það er bæði styrkur þess og veikleiki. Haddad o.fl. (2017) draga saman þætti sem geta breytt tölunni án þess að ytra álag breytist:

Samsetning æfingar — tíminn sem varið er á hárri ákefð mótar session-RPE meira en lengd æfingarinnar.

Líðan, svefn og streita — í stuttri, hóflegri áreynslu voru þessir þættir ekki stórir áhrifavaldar á RPE, en þeir gætu skipt meira máli við mikla ákefð. (Þetta er ekki „skekkja" — það er raunveruleg upplýsing um innra álag.)

Umhverfi og aðstæður — hiti, hæð yfir sjávarmáli, tónlist, koffín og fyrirmælin sem gefin eru geta öll hnikað RPE.

Reynsla og persónuleiki — vanari íþróttamenn og ólíkar persónugerðir kvarða áreynslu misjafnt.

Tímasetning og orðalag spurningarinnar — sbr. kafla 6.

Þetta undirstrikar að RPE á að lesa á móti eigin normi hvers leikmanns, ekki sem fastan þröskuld milli manna.`,
      },
      {
        heading: `8. Notkun í reynd`,
        body: `Vikuálag og þróun. Uppsafnað session-RPE álag per viku sýnir hvort leikmaður er að byggja upp, halda í horfinu eða safna þreytu.

Acute:Chronic Workload Ratio (ACWR). session-RPE-byggt álag er algeng undirstaða ACWR — hlutfall bráða- (t.d. 7 daga) á móti krónísku (t.d. 28 daga) álagi — sem hefur verið tengt meiðslaáhættu þegar það rís of hratt (Gabbett, 2016; Hulin o.fl., 2016). Nota ber það sem viðmið, ekki spádóm.

Huglægt vs hlutlægt. Yfirlit Saw o.fl. (2016) á 56 rannsóknum komst að því að huglæg líðanarmöt (skap, streita, endurheimt — RPE sjálft var ekki hluti af yfirlitinu) endurspegluðu bráða- og langtímaálag með meiri næmni og samræmi en mörg hlutlæg mælitæki, og að huglæg og hlutlæg möt fylgdust yfirleitt ekki að. Ásamt réttmætisrannsóknunum hér að ofan þýðir þetta að session-RPE er ekki „annars flokks" gögn þegar GPS vantar; það er gildur mælikvarði í sjálfu sér.`,
      },
      {
        heading: `9. Takmarkanir og varúð`,
        body: `RPE er ein tala og getur ekki aðgreint hvaðan þreytan kemur (miðlæg vs útlæg, efnaskipta vs vélræn). Best er að lesa það við hlið hlutlægs álags og líðan.

Í styrktarþjálfun endurspeglar það staðbundna áreynslu fremur en hjarta-/öndunarálag.

Það er háð heiðarleika og skilningi leikmannsins — kvarðinn þarf að vera kenndur og festur í rútínu.

Menningarlegur/tungumálalegur munur á orðum kvarðans getur haft áhrif; nota skal staðlaða þýðingu.`,
      },
      {
        heading: `10. Samantekt`,
        body: `session-RPE er sjaldgæft dæmi um mælitæki sem er í senn ódýrt, einfalt og vísindalega vel staðfest. Út frá Borg-kvarðanum (Borg, 1982) og margföldun Fosters (Foster o.fl., 2001) fæst mæling á innra álagi sem fylgir hjartsláttar-byggðum aðferðum vel (Impellizzeri o.fl., 2004), stenst kerfisbundna skoðun (Haddad o.fl., 2017), og gefur — í gegnum monotony og strain (Foster, 1998) — snemmviðvörun um einhæft, áhættusamt álag. Lykillinn að því að tölurnar þýði eitthvað er agi: réttur kvarði, ~30 mín eftir æfingu, einslega, samkvæmt, og alltaf lesið á móti eigin normi leikmannsins.

Hagnýt ráð í hnotskurn: notaðu CR10 × mínútur; spyrðu 30 mín eftir æfingu og einslega; fylgstu með vikuálagi, monotony (haltu henni lágri með skýrum hörðum/léttum dögum) og strain; og lestu RPE sem persónulegt merki — ekki fastan þröskuld.`,
      },
      {
        heading: `Heimildir`,
        body: `Borg, G. (1982). Psychophysical bases of perceived exertion. Medicine & Science in Sports & Exercise, 14(5), 377–381. https://pubmed.ncbi.nlm.nih.gov/7154893/

Foster, C. (1998). Monitoring training in athletes with reference to overtraining syndrome. Medicine & Science in Sports & Exercise, 30(7), 1164–1168.

Foster, C., Florhaug, J. A., Franklin, J., o.fl. (2001). A new approach to monitoring exercise training. Journal of Strength & Conditioning Research, 15(1), 109–115. https://pubmed.ncbi.nlm.nih.gov/11708692/

Impellizzeri, F. M., Rampinini, E., Coutts, A. J., Sassi, A., & Marcora, S. M. (2004). Use of RPE-based training load in soccer. Medicine & Science in Sports & Exercise, 36(6), 1042–1047.

Impellizzeri, F. M., Marcora, S. M., & Coutts, A. J. (2019). Internal and External Training Load: 15 Years On. International Journal of Sports Physiology and Performance, 14(2), 270–273. https://journals.humankinetics.com/view/journals/ijspp/14/2/article-p270.xml

Haddad, M., Stylianides, G., Djaoui, L., Dellal, A., & Chamari, K. (2017). Session-RPE Method for Training Load Monitoring: Validity, Ecological Usefulness, and Influencing Factors. Frontiers in Neuroscience, 11, 612. https://pmc.ncbi.nlm.nih.gov/articles/PMC5673663/

Day, M. L., McGuigan, M. R., Brice, G., & Foster, C. (2004). Monitoring exercise intensity during resistance training using the session RPE scale. Journal of Strength & Conditioning Research, 18(2), 353–358. https://pubmed.ncbi.nlm.nih.gov/15142026/

Saw, A. E., Main, L. C., & Gastin, P. B. (2016). Monitoring the athlete training response: subjective self-reported measures trump commonly used objective measures — a systematic review. British Journal of Sports Medicine, 50(5), 281–291.

Gabbett, T. J. (2016). The training–injury prevention paradox: should athletes be training smarter and harder? British Journal of Sports Medicine, 50(5), 273–280.

Hulin, B. T., Gabbett, T. J., o.fl. (2016). The acute:chronic workload ratio predicts injury. British Journal of Sports Medicine, 50(4), 231–236.

Halson, S. L. (2014). Monitoring training load to understand fatigue in athletes. Sports Medicine, 44(Suppl 2), S139–S147.

Clemente, F. M., Clark, C., Castillo, D., Sarmento, H., Nikolaidis, P. T., Rosemann, T., & Knechtle, B. (2019). Variations of training load, monotony, and strain and dose–response relationships with maximal aerobic speed, maximal oxygen uptake, and isokinetic strength in professional soccer players. PLoS ONE, 14(12), e0225522. https://doi.org/10.1371/journal.pone.0225522

Singh, F., Foster, C., Tod, D., & McGuigan, M. R. (2007). Monitoring different types of resistance training using session rating of perceived exertion. International Journal of Sports Physiology and Performance, 2(1), 34–45. https://pubmed.ncbi.nlm.nih.gov/19255453/

Uchida, M. C., Teixeira, L. F., Godoi, V. J., Marchetti, P. H., Conte, M., Coutts, A. J., & Bacurau, R. F. (2014). Does the timing of measurement alter session-RPE in boxers? Journal of Sports Science & Medicine, 13(1), 59–65. https://pubmed.ncbi.nlm.nih.gov/24570606/

Christen, J., Foster, C., Porcari, J. P., & Mikat, R. P. (2016). Temporal robustness of the session rating of perceived exertion. International Journal of Sports Physiology and Performance, 11(8), 1088–1093. https://pubmed.ncbi.nlm.nih.gov/26999454/

Athugasemd: Heimildir eru settar fram í APA stíl með tenglum í frumheimildir.`,
      },
    ],
    sectionsEN: [
      {
        heading: `Introduction`,
        body: `Few things in sport science are as cheap, as simple, and as underrated as one question after training: "How hard was that session, on a scale of 0–10?" From that single answer — multiplied by the session's duration — you can quantify each player's internal training load, track its accumulation, detect monotony in the load, and spot the weeks that need a closer look. This method is called session-RPE, and it is today one of the most researched and most widely used load metrics in world sport (Haddad et al., 2017).

This article covers where the method comes from, how well it holds up to scientific scrutiny, how it relates to the "internal vs external load" framework, how monotony and strain are calculated, and — most importantly — how to collect and use RPE so that the numbers actually mean something.`,
      },
      {
        heading: `1. The root: Borg and perceived exertion`,
        body: `The concept of perceived exertion (rating of perceived exertion, RPE) originates in the work of the Swedish psychologist Gunnar Borg. His foundational paper, Psychophysical bases of perceived exertion (Borg, 1982), advanced the idea that the subjective sense of effort can be measured in a reliable, quantitative way — that the body is, in effect, a single integrated sensor taking in signals from the muscles, heart, lungs and central nervous system and returning one overall number.

Borg developed two scales:

The Borg 6–20 scale — designed so that the number multiplied by 10 gives a rough estimate of heart rate (RPE 13 ≈ 130 bpm in a young person). The 6–20 range mirrors resting-to-maximal heart rate.

The Category-Ratio 10 scale (CR10) — 0 to 10 (sometimes with an anchor above 10), which behaves like a ratio scale and is better suited to describing rising discomfort and breathlessness. It is the CR10 (or modified CR-10) that the session-RPE method uses.

The validity of the Borg scale for both endurance and resistance exercise has repeatedly been shown to be high, though later analyses note that the accuracy depends on the conditions and on how the scale is presented (Borg, 1982; Haddad et al., 2017).`,
      },
      {
        heading: `2. From RPE to session-RPE: Foster's method`,
        body: `The leap from moment-to-moment RPE to a usable load metric for whole sessions came from Carl Foster and colleagues. In their paper A new approach to monitoring exercise training (Foster et al., 2001), they proposed a simple multiplication:

session-RPE load (AU) = RPE (CR10, 0–10) × session duration (minutes)

The number is expressed in arbitrary units (AU). A 60-minute session a player rates 7 gives 420 AU; a light 30-minute recovery rated 3 gives 90 AU. This is elegant because load is always both intensity and volume — a short hard session and a long easy one can produce the same load, and the method captures both in a single figure.

Key point: RPE is taken for the session as a whole, not at any single instant, and ideally some time after it finishes (see section 6). Foster et al. (2001) showed that session-RPE tracked objective heart-rate measures well in both steady-state/interval exercise and basketball practice, even though the absolute numbers were not identical.`,
      },
      {
        heading: `3. Internal vs external load — what is RPE actually measuring?`,
        body: `To understand what session-RPE measures, you need the distinction between external load and internal load (Impellizzeri, Marcora & Coutts, 2019):

External load is the work the athlete performs — distance, high-speed running, number of sprints, lifts and kilos, accelerations/decelerations. This is measured by GPS, accelerometers and training logs.

Internal load is the biological and psychological response to that work — heart rate, lactate, perceived exertion, fatigue. The same external load can produce very different internal loads in two players, or in the same player on a fresh day versus a tired one.

session-RPE is a measure of internal load. That is its strength: it captures how the body actually experienced the session, not just what was on paper. Impellizzeri et al. (2019) define internal and external load as the two measurable parts of training load; read together, they show what was done (external load) and how the player coped with it (internal load).`,
      },
      {
        heading: `4. Validity and reliability`,
        body: `The method is not just convenient — it stands up to scientific scrutiny unusually well for such a simple tool.

In soccer. Impellizzeri et al. (2004), in what became a landmark study, collected internal load from 479 training sessions and compared session-RPE against three heart-rate-based load methods. Every individual correlation was statistically significant, ranging from r = 0.50 to r = 0.85 (P < 0.01). The conclusion: session-RPE is a good indicator of the global internal load of soccer training — and it needs no expensive equipment.

The review. In their systematic review, Haddad et al. (2017) surveyed the literature from 2001–2016. They found that 950 studies had cited the original Foster paper and that 36 studies had tested the validity and reliability of the method using the modified CR-10 scale. The verdict confirmed good validity, reliability and internal consistency of session-RPE across many sports and in both men and women.

In resistance training the method also works (Day et al., 2004), with the caveat that here RPE reflects local muscular effort and discomfort more than central cardiorespiratory load — so numbers from the weight room must be interpreted in their own context.`,
      },
      {
        heading: `5. Monotony and strain: when the load itself becomes the risk`,
        body: `Before the 2001 session-RPE paper, Foster (1998) had already noted that the total volume of load alone does not tell the whole story — how the load is distributed across the week matters too. From daily session-RPE load he defined two quantities:

Monotony = mean daily load ÷ standard deviation of daily load (across the week). High monotony means every day is similar — no real rest days, no contrast between hard and easy.

Strain = weekly load (the sum) × monotony. This penalises the combination of high load and low variety.

Foster found that a large share of illnesses (a common marker of overtraining) occurred when athletes went past their own individual training thresholds, mostly related to training strain. The message is simple and powerful: it is not just how much you train, but how you distribute it — a week of high but monotonous load is riskier than a week of the same total load with clear hard/easy swings.

More recent work suggests some link between load and fitness: in professional soccer players followed over a 10-week period (load measured with GPS), accumulated load was meaningfully associated with changes in fitness — most clearly knee-extension strength — but the correlations were small to large, so load alone did not explain the fitness changes (Clemente et al., 2019).`,
      },
      {
        heading: `6. How to collect session-RPE properly`,
        body: `The method is only as good as the data going into it. Practical rules from the literature:

1. Use the CR10 scale (0–10) with standardised verbal anchors (0 = rest, 10 = maximal effort), and always use the same scale.

2. Ask about 30 minutes after the session, and always at the same time. Thirty minutes is the window session-RPE has traditionally used (Christen et al. 2016). Studies disagree on whether timing matters: in resistance training, RPE at 5 and 10 minutes differed from RPE at 30 minutes (Singh et al. 2007), but boxers gave the same rating at 10 and 30 minutes (Uchida et al. 2014), and another study found no difference anywhere from 5 minutes to 24 hours (Christen et al. 2016). What matters most is asking at the same time every time.

3. Collect it privately. Players should not hear each other's answers — otherwise the numbers cluster together (social influence).

4. Multiply by actual duration of active training in minutes, not total elapsed time including long breaks.

5. Be consistent. The value lies in the trend over weeks and months, so the method must be identical every time.`,
      },
      {
        heading: `7. Factors that influence RPE`,
        body: `RPE is subjective, and that is both its strength and its weakness. Haddad et al. (2017) summarise factors that can change the number without any change in external load:

Session make-up — time spent at high intensity shapes session-RPE more than session length does.

Wellbeing, sleep and stress — in a short sub-maximal effort these were not major drivers of RPE, but they may matter more at high intensity. (This is not "error" — it is real information about internal load.)

Environment and context — temperature, altitude, music, caffeine and the instructions given can all shift RPE.

Experience and personality — more experienced athletes and different personality types scale effort differently.

Timing and wording of the question — see section 6.

This underlines that RPE should be read against each player's own norm, not as a fixed between-person threshold.`,
      },
      {
        heading: `8. Using it in practice`,
        body: `Weekly load and trend. Accumulated session-RPE load per week shows whether a player is building, maintaining or accumulating fatigue.

Acute:Chronic Workload Ratio (ACWR). session-RPE-based load is a common basis for the ACWR — the ratio of acute (e.g. 7-day) to chronic (e.g. 28-day) load — which has been linked to injury risk when it rises too fast (Gabbett, 2016; Hulin et al., 2016). It should be used as a reference, not a prediction.

Subjective vs objective. The review by Saw et al. (2016) of 56 studies found that subjective wellbeing measures (mood, stress, recovery — RPE itself was not part of the review) reflected acute and chronic load with greater sensitivity and consistency than many objective tools, and that subjective and objective measures generally did not correlate. Together with the validity studies above, this means session-RPE is not "second-class" data when GPS is missing; it is a valid metric in its own right.`,
      },
      {
        heading: `9. Limitations and caution`,
        body: `RPE is a single number and cannot separate where the fatigue comes from (central vs peripheral, metabolic vs mechanical). It is best read alongside objective load and wellness.

In resistance training it reflects local effort more than cardiorespiratory load.

It depends on the athlete's honesty and understanding — the scale must be taught and embedded in the routine.

Cultural/linguistic differences in the scale's wording can matter; use a standardised translation.`,
      },
      {
        heading: `10. Summary`,
        body: `session-RPE is a rare example of a tool that is at once cheap, simple and scientifically well established. From the Borg scale (Borg, 1982) and Foster's multiplication (Foster et al., 2001) you get a measure of internal load that tracks heart-rate-based methods well (Impellizzeri et al., 2004), survives systematic review (Haddad et al., 2017), and — through monotony and strain (Foster, 1998) — gives early warning of monotonous, risky load. The key to making the numbers mean something is discipline: the right scale, ~30 min after the session, privately, consistently, and always read against the player's own norm.

Practical takeaways in brief: use CR10 × minutes; ask 30 min post-session and privately; track weekly load, monotony (keep it low with clear hard/easy days) and strain; and read RPE as a personal signal — not a fixed threshold.`,
      },
      {
        heading: `References`,
        body: `Borg, G. (1982). Psychophysical bases of perceived exertion. Medicine & Science in Sports & Exercise, 14(5), 377–381. https://pubmed.ncbi.nlm.nih.gov/7154893/

Foster, C. (1998). Monitoring training in athletes with reference to overtraining syndrome. Medicine & Science in Sports & Exercise, 30(7), 1164–1168.

Foster, C., Florhaug, J. A., Franklin, J., et al. (2001). A new approach to monitoring exercise training. Journal of Strength & Conditioning Research, 15(1), 109–115. https://pubmed.ncbi.nlm.nih.gov/11708692/

Impellizzeri, F. M., Rampinini, E., Coutts, A. J., Sassi, A., & Marcora, S. M. (2004). Use of RPE-based training load in soccer. Medicine & Science in Sports & Exercise, 36(6), 1042–1047.

Impellizzeri, F. M., Marcora, S. M., & Coutts, A. J. (2019). Internal and External Training Load: 15 Years On. International Journal of Sports Physiology and Performance, 14(2), 270–273. https://journals.humankinetics.com/view/journals/ijspp/14/2/article-p270.xml

Haddad, M., Stylianides, G., Djaoui, L., Dellal, A., & Chamari, K. (2017). Session-RPE Method for Training Load Monitoring: Validity, Ecological Usefulness, and Influencing Factors. Frontiers in Neuroscience, 11, 612. https://pmc.ncbi.nlm.nih.gov/articles/PMC5673663/

Day, M. L., McGuigan, M. R., Brice, G., & Foster, C. (2004). Monitoring exercise intensity during resistance training using the session RPE scale. Journal of Strength & Conditioning Research, 18(2), 353–358. https://pubmed.ncbi.nlm.nih.gov/15142026/

Saw, A. E., Main, L. C., & Gastin, P. B. (2016). Monitoring the athlete training response: subjective self-reported measures trump commonly used objective measures — a systematic review. British Journal of Sports Medicine, 50(5), 281–291.

Gabbett, T. J. (2016). The training–injury prevention paradox: should athletes be training smarter and harder? British Journal of Sports Medicine, 50(5), 273–280.

Hulin, B. T., Gabbett, T. J., et al. (2016). The acute:chronic workload ratio predicts injury. British Journal of Sports Medicine, 50(4), 231–236.

Halson, S. L. (2014). Monitoring training load to understand fatigue in athletes. Sports Medicine, 44(Suppl 2), S139–S147.

Clemente, F. M., Clark, C., Castillo, D., Sarmento, H., Nikolaidis, P. T., Rosemann, T., & Knechtle, B. (2019). Variations of training load, monotony, and strain and dose–response relationships with maximal aerobic speed, maximal oxygen uptake, and isokinetic strength in professional soccer players. PLoS ONE, 14(12), e0225522. https://doi.org/10.1371/journal.pone.0225522

Singh, F., Foster, C., Tod, D., & McGuigan, M. R. (2007). Monitoring different types of resistance training using session rating of perceived exertion. International Journal of Sports Physiology and Performance, 2(1), 34–45. https://pubmed.ncbi.nlm.nih.gov/19255453/

Uchida, M. C., Teixeira, L. F., Godoi, V. J., Marchetti, P. H., Conte, M., Coutts, A. J., & Bacurau, R. F. (2014). Does the timing of measurement alter session-RPE in boxers? Journal of Sports Science & Medicine, 13(1), 59–65. https://pubmed.ncbi.nlm.nih.gov/24570606/

Christen, J., Foster, C., Porcari, J. P., & Mikat, R. P. (2016). Temporal robustness of the session rating of perceived exertion. International Journal of Sports Physiology and Performance, 11(8), 1088–1093. https://pubmed.ncbi.nlm.nih.gov/26999454/

Note: References are formatted in APA style with links to the primary sources.`,
      },
    ],
  },
  {
    slug: "hvernig-micropulse-nemur-taugavodvathreytu",
    date: "2026-08-05",
    readMin: 9,
    category: "thjalfunarfraedi",
    author: "MicroPulse",
    audience: "coaches",
    titleIS: "Hvernig MicroPulse nemur taugavöðvaþreytu: að staðsetja þreytuna, ekki bara flagga henni",
    titleEN: "How MicroPulse Detects Neuromuscular Fatigue: Locating the Fatigue, Not Just Flagging It",
    summaryIS:
      "Stökk sem er niðri segir ekki hvar þreytan liggur. Svona staðsetur MicroPulse hana — skiptir taugavöðvaþreytu í tauga-, vefja- og kerfisþreytu út frá fasamælingum CMJ, líðanarmælingu og endurheimtarferli eftir leik — og hvers vegna það útskýrir alltaf, en tekur aldrei fram fyrir, dóminn.",
    summaryEN:
      "A jump that's down can't say where the fatigue is. This is how MicroPulse locates it — splitting neuromuscular fatigue into neural, tissue and systemic from the CMJ's phase metrics, the wellness check-in and the post-match recovery curve — and why it only ever explains, never overrides, the verdict.",
    sectionsIS: [
      {
        heading: `Stökk sem er niðri segir ekki af hverju`,
        body: `Vertical stökk með mótkreppu (countermovement jump, CMJ) — hefðbundna stökkið þar sem leikmaður dýfir sér og springur upp á kraftplötu — er eitt besta hlutlæga þreytutæki íþrótta. En eitt og sér hefur það blindan blett: það mælir heildarúttak. Lægra stökk segir að leikmaðurinn framleiddi minna, ekki hvort orsökin sé þreytt taugakerfi, skemmdur vöðvavefur eða heildar-dýfa í svefni og streitu. Lífeðlisfræðingar hafa bent á þetta í áratugi (Gandevia, 2001): sama krafttap getur átt sér mjög ólíkar rætur.

Þetta skiptir máli því lausnin er ólík fyrir hvert. Taugaþreyta er ekki alltaf farin eftir eina nótt: daginn eftir fótboltaleik gátu leikmenn enn ekki virkjað vöðvann að fullu (Brownstein o.fl., 2017) og eftir þungar hnébeygjur tók það meira en 48 klst (Thomas o.fl., 2018). Vefjaþreyta vegna eccentrískrar vöðvaskemmdar getur varað í daga og þarf álagsvernd, ekki bara hvíld. Þess vegna er gagnlega spurningin ekki „er stökkið hans niðri?" — heldur „stökkið hans er niðri, vegna hvers?" MicroPulse er byggt til að svara seinni spurningunni út frá gögnum sem það safnar nú þegar.`,
      },
      {
        heading: `Að staðsetja þreytuna: þrír ásar`,
        body: `MicroPulse skiptir taugavöðvaþreytu í þrjár merktar tegundir og les hverja úr ólíku merki sem það hefur nú þegar:

TAUGA (NEURAL) — sprengikrafts-eiginleikarnir sem taugakerfið knýr. Lækkun í hámarksafli stökksins, krafthraða (RFD — hversu hratt kraftur er byggður) eða sammiðja impúlsi er lesin sem taugahliðin. Snemmbúið RFD ræðst mikið af því hversu hratt taugakerfið kveikir á vöðvanum (Maffiuletti o.fl., 2016) og fellur meira en hámarkskraftur þegar íþróttafólk er þreytt (D'Emanuele, 2021). Stökk getur ekki sannað hvar þreytan situr, svo þessi skipting er vinnulestur MicroPulse, ekki mæling á taugakerfinu.

VEFUR (TISSUE) — vöðva-/útlægu eiginleikarnir. Þegar tímasetning stökksins breytist — lengri eccentrískur (niður) fasi, lengri samdráttartími — á meðan hæðin hreyfist varla, er leikmaðurinn hljóðlega að breyta stökkstefnu sinni til að vernda auman vef. Í einni rannsókn voru tímamælikvarðar stökksins enn lengri 72 klst eftir erfiða hlaupalotu, þegar flestir aðrir stökkmælikvarðar voru komnir í eðlilegt horf (Gathercole, 2015).

KERFI (SYSTEMIC) — heildarmyndin. Lélegur svefn, lítil orka, mikil streita og fjöl-daga lækkun í viðbúnaði úr daglegu líðanarmælingunni benda á heildarþreytu sem hvíld, ekki vefjavinna, leysir.

Daglega líðanarmælingin, CMJ og álagsgögnin kveikja hvert á sínum ási; lesin saman staðsetja þau þreytuna í stað þess að flagga henni einni.`,
      },
      {
        heading: `Aðeins hreyfing umfram eigin mæliskekkju telur`,
        body: `Kraftplata er nákvæm, en ekki hver sveifla er raunveruleg. Þreytu-næmu tímamælikvarðarnir eru líka þeir hávaðasömustu — krafthraði getur verið ~16% breytilegur milli tveggja prófa sama leikmanns, á móti ~5% fyrir stökkhæð (Gathercole, 2015). Birt hrá á móti lítilli persónulegri grunnlínu myndi sá hávaði kveikja falskt „lækkandi" flagg á venjulegum degi — klassíska of-næma-gula gildran.

Þess vegna verður hver CMJ-mælikvarði að fara umfram sína eigin mæliskekkju áður en hann flaggar: breytingin verður að vera stærri en það sem er stærra — þekktur breytileiki mælikvarðans eða breytileiki leikmannsins sjálfs — með borði. Hávaðasamur mælikvarði eins og RFD þarf mun stærri hreyfingu til að þýða eitthvað en rólegur eins og stökkhæð. Og hver samanburður er við eigin grunnlínu leikmannsins, ekki deildarmeðaltal — því þreytuþröskuldar eru einstaklingsbundnir, ekki sameiginlegir (Neyroud, 2016). MicroPulse ber líka saman meðaltal stökkva lotunnar, ekki eitt besta, sem grípur þreytu og ofurbætur áreiðanlegar en hámarks-átak (Edwards, 2018; Claudino, 2017).`,
      },
      {
        heading: `Að lesa það fyrr, og minna gróft`,
        body: `Tvær betrumbætur gera lesturinn fyrri og skarpari. Í fyrsta lagi snemmbúinn krafthraði — hversu hratt kraftur rís fyrstu 100–200 millisekúndurnar — fellur meira en hámarkskraftur þegar íþróttafólk er þreytt (D'Emanuele, 2021) og ræðst mikið af taugadrifi. Þess vegna er hann gagnlegt merki snemma. Yfirlitið bar hann saman við hámarkskraft, ekki stökkhæð. Hann er mældur sem gluggaður, kraft-normalíseraður halli (aldrei augnabliks-toppur, sem er of hávaðasamur).

Í öðru lagi er flugtíma-á-móti-samdráttartíma hlutfallið (FT:CT) — hversu mikið loft leikmaðurinn fær á hverja ýti-tíma-einingu — næmur þreytumælikvarði hjá hópíþróttafólki: eftir leik hjá atvinnumönnum í ástralskum fótbolta var það eini hoppmælikvarðinn sem lækkaði greinilega, og það var enn lægra daginn eftir (Cormack, Newton og McGuigan, 2008). MicroPulse meðhöndlar nú FT:CT sem aðal-sprengikrafts mælikvarðann og heldur RSI-modified sem aukalestri fremur en að reiða sig á hann. Ekkert af þessu fer framhjá hávaða-hliðinu að ofan — þau erfa það.`,
      },
      {
        heading: `Væntanlega endurheimtarferlið eftir leik`,
        body: `Lágt stökk tveimur dögum eftir leik getur verið fullkomlega eðlilegt — spurningin er hvort það sé lágt á væntanlega ferlinum, eða undir honum. MicroPulse líkanar væntanlegu stökk-dýfuna eftir leik fyrir hvern leikmann, drifna af því hversu mikið háhraða hlaup (>5,5 m/s) hann átti í þeim leik — ekki heildarvegalengd. Sönnunin er nákvæm: fyrir hverja 100 m af háhraða hlaupi lækkar hámarksafl CMJ um ~0,5% og vöðvaskemmdar-merki hækka ~30% við 24 klst; heildarvegalengd spáir hvorugu (Hader, 2019).

Væntanlega dýfan er dýpst fyrstu 0–48 klst og getur enn verið til staðar við 72 klst — stökk jafna sig hægar en spretthlaup (Nédélec, 2012; Silva, 2018). Kerfið byggir því væntanlegt band sem hlutfall af eigin grunnlínu leikmannsins á hverri klukkustund eftir leik og ber raunverulega stökkið hans saman við það. Innan bands → endurheimtist samkvæmt áætlun. Undir því → „endurheimtist hægar en vænst", sem fóðrar vefja-/útlæga lesturinn og sýnir þjálfaranum tölurnar: „48 klst eftir leik: stökk í 88% af grunnlínu — vænst ~92–100% miðað við háhraða hlaup leiksins → endurheimtist hægar en vænst."`,
      },
      {
        heading: `Reglur ákveða; þreytulesturinn útskýrir aðeins`,
        body: `Ein meginregla stýrir öllu þessu: taugavöðvaþreytu-lesturinn hreyfir aldrei viðbúnaðarlit leikmannsins. Umferðarljós-dómurinn sem þjálfari sér kemur frá persónu-viðmiðs viðbúnaðarvélinni; þreytutegundin er aðgreint, merkt túlkunarlag við hliðina á honum — það útskýrir og setur í samhengi, það tekur ekki fram fyrir. Grænn leikmaður sem endurheimtist hægt sýnir áfram grænt, með endurheimtar-nótuna sem viðbótar-samhengi, ekki niðurfærslu.

Lesturinn segir líka sitt eigið traust og eyður sínar heiðarlega. Ekkert nýlegt stökk, eða engin háhraða hlaupagögn fyrir leikinn, þýðir engan dóm og lækkað traust — aldrei þögult „engin þreyta". Hver drifkraftur nefnir mælikvarðann sem hann er byggður á og vitnar í greinina að baki, svo þjálfari sjái rökin og sjúkraþjálfari geti kafað ofan í þau. Þetta er öll hönnunin: mæla hlutlægt, staðsetja þreytuna, útskýra hana á mannamáli — og skilja ákvörðunina eftir hjá þjálfaranum.`,
      },
      {
        heading: `Heimildir`,
        body: `D'Emanuele, S., Maffiuletti, N. A., Tarperi, C., Rainoldi, A., Schena, F., & Boccia, G. (2021). Rate of force development as an indicator of neuromuscular fatigue: A scoping review. Frontiers in Human Neuroscience, 15, 701916. https://doi.org/10.3389/fnhum.2021.701916

Carroll, T. J., Taylor, J. L., & Gandevia, S. C. (2017). Recovery of central and peripheral neuromuscular fatigue after exercise. Journal of Applied Physiology, 122(5), 1068–1076. https://doi.org/10.1152/japplphysiol.00775.2016

Gathercole, R., Sporer, B., Stellingwerff, T., & Sleivert, G. (2015). Alternative countermovement-jump analysis to quantify acute neuromuscular fatigue. International Journal of Sports Physiology and Performance, 10(1), 84–92. https://doi.org/10.1123/ijspp.2013-0413

Edwards, T., Spiteri, T., Piggott, B., Bonhotal, J., Haff, G. G., & Joyce, C. (2018). Monitoring and managing fatigue in basketball. Sports, 6(1), 19. https://doi.org/10.3390/sports6010019

Cormack, S. J., Newton, R. U., & McGuigan, M. R. (2008). Neuromuscular and endocrine responses of elite players to an Australian rules football match. International Journal of Sports Physiology and Performance, 3(3), 359–374. https://doi.org/10.1123/ijspp.3.3.359

Claudino, J. G., Cronin, J., Mezêncio, B., McMaster, D. T., McGuigan, M., Tricoli, V., Amadio, A. C., & Serrão, J. C. (2017). The countermovement jump to monitor neuromuscular status: A meta-analysis. Journal of Science and Medicine in Sport, 20(4), 397–402. https://doi.org/10.1016/j.jsams.2016.08.011

Hader, K., Rumpf, M. C., Hertzog, M., Kilduff, L. P., Girard, O., & Silva, J. R. (2019). Monitoring the athlete match response: Can external load variables predict post-match acute and residual fatigue in soccer? A systematic review with meta-analysis. Sports Medicine – Open, 5, 48. https://doi.org/10.1186/s40798-019-0219-7

Neyroud, D., Kayser, B., & Place, N. (2016). Are there critical fatigue thresholds? Aggregated vs. individual data. Frontiers in Physiology, 7, 376. https://doi.org/10.3389/fphys.2016.00376

Nédélec, M., McCall, A., Carling, C., Legall, F., Berthoin, S., & Dupont, G. (2012). Recovery in soccer, part I: Post-match fatigue and time course of recovery. Sports Medicine, 42(12), 997–1015.

Silva, J. R., Rumpf, M. C., Hertzog, M., Castagna, C., Farooq, A., Girard, O., & Hader, K. (2018). Acute and residual soccer match-related fatigue: A systematic review and meta-analysis. Sports Medicine, 48(3), 539–583.

Brownstein, C. G., Dent, J. P., Parker, P., Hicks, K. M., Howatson, G., Goodall, S., & Thomas, K. (2017). Etiology and recovery of neuromuscular fatigue following competitive soccer match-play. Frontiers in Physiology, 8, 831. https://doi.org/10.3389/fphys.2017.00831

Thomas, K., Brownstein, C. G., Dent, J., Parker, P., Goodall, S., & Howatson, G. (2018). Neuromuscular fatigue and recovery after heavy resistance, jump, and sprint training. Medicine & Science in Sports & Exercise, 50(12), 2526–2535. https://doi.org/10.1249/MSS.0000000000001733

Maffiuletti, N. A., Aagaard, P., Blazevich, A. J., Folland, J., Tillin, N., & Duchateau, J. (2016). Rate of force development: Physiological and methodological considerations. European Journal of Applied Physiology, 116(6), 1091–1116. https://doi.org/10.1007/s00421-016-3346-6

Gandevia, S. C. (2001). Spinal and supraspinal factors in human muscle fatigue. Physiological Reviews, 81(4), 1725–1789.

Athugasemd: Heimildir eru settar fram í APA 7. útgáfu stíl; atriði voru sannreynd í gögnum útgefenda og PubMed.`,
      },
    ],
    sectionsEN: [
      {
        heading: `A jump that's down can't tell you why`,
        body: `A countermovement jump — the standard hop where a player dips and explodes upward on a force plate — is one of the best objective fatigue tools in sport. But on its own it has a blind spot: it measures net output. A lower jump tells you the player produced less, not whether the cause is a tired nervous system, damaged muscle tissue, or a whole-body dip in sleep and stress. Physiologists have made this point for decades (Gandevia, 2001): the same drop in force can come from very different places.

That matters because the fix is different for each. Neural fatigue is not always gone after one night: after a football match, players still could not fully activate the muscle a day later (Brownstein et al., 2017), and after heavy squats it took more than 48 hours (Thomas et al., 2018). Tissue fatigue from eccentric muscle damage can last for days and needs load protection, not just rest. So the useful question isn't "is his jump down?" — it's "his jump is down, because of what?" MicroPulse is built to answer the second question from data it already collects.`,
      },
      {
        heading: `Locating the fatigue: three axes`,
        body: `MicroPulse splits neuromuscular fatigue into three labelled types and reads each from a different signal it already has:

NEURAL — the explosive, nervous-system-driven qualities. A drop in the jump's peak power, rate of force development (how fast force is built) or concentric impulse is read as the neural side. Early-phase RFD depends heavily on how fast the nervous system switches the muscle on (Maffiuletti et al., 2016), and it drops more than maximal force when athletes are tired (D'Emanuele, 2021). A jump cannot prove where the fatigue sits, so this split is MicroPulse's working read, not a measurement of the nervous system.

TISSUE — the muscular/peripheral qualities. When the jump's timing changes — a longer eccentric (lowering) phase, a longer contraction time — while height barely moves, the player is quietly changing his jump strategy to protect sore tissue. In one study, time-related jump metrics were still longer 72 hours after a hard running session, when most other jump metrics were back to normal (Gathercole, 2015).

SYSTEMIC — the whole-body picture. Poor sleep, low energy, high stress and multi-day readiness declines from the daily check-in point to global fatigue that rest, not tissue work, resolves.

The daily wellness check-in, the CMJ and the load data each light up a different axis; read together they locate the fatigue rather than just flag it.`,
      },
      {
        heading: `Only a move beyond its own noise counts`,
        body: `A jump plate is precise, but not every wobble is real. The fatigue-sensitive timing metrics are also the noisiest — rate of force development can vary ~16% between two of the same player's tests, versus ~5% for jump height (Gathercole, 2015). Surfaced raw against a small personal baseline, that noise would fire a false "declining" flag on a normal day — the classic over-sensitive-yellow trap.

So every CMJ metric must clear its own measurement noise before it can flag: the change has to exceed the larger of the metric's known variability and the player's own observed variability, by a margin. A noisy metric like RFD needs a much bigger move to mean anything than a quiet one like jump height. And every comparison is against the player's own baseline, not a league average — because fatigue thresholds are individual, not shared (Neyroud, 2016). MicroPulse also compares the mean of the session's jumps, not the single best, which catches fatigue and supercompensation more reliably than a max effort (Edwards, 2018; Claudino, 2017).`,
      },
      {
        heading: `Reading it earlier, and less bluntly`,
        body: `Two refinements make the read earlier and sharper. First, early-phase rate of force development — how fast force rises in the first 100–200 milliseconds — falls more than maximal force when athletes are tired (D'Emanuele, 2021) and depends heavily on neural drive. That makes it a useful early signal. The review compared it with maximal force, not with jump height. It is measured as a windowed, force-normalised slope (never an instantaneous peak, which is too noisy).

Second, the flight-time-to-contraction-time ratio (FT:CT) — how much air the player gets per unit of push time — is a sensitive fatigue read in team-sport athletes: after an elite Australian football match it was the only jump measure with a clear drop, and it was still down the next day (Cormack, Newton & McGuigan, 2008). MicroPulse now treats FT:CT as the primary explosive-quality metric and keeps RSI-modified as a secondary read rather than leaning on it. None of these bypass the noise gate above — they inherit it.`,
      },
      {
        heading: `The expected recovery curve after a match`,
        body: `A low jump two days after a match can be completely normal — the question is whether it is low on the expected curve, or below it. MicroPulse models the expected post-match jump dip per player, driven by how much high-speed running (>5.5 m/s) he did in that match — not total distance. The evidence is specific: for every 100 m of high-speed running, CMJ peak power drops about 0.5% and muscle-damage markers rise ~30% at 24 hours; total distance predicts neither (Hader, 2019).

The expected dip is deepest in the first 0–48 hours and can still be present at 72 hours — jumps recover more slowly than sprinting (Nédélec, 2012; Silva, 2018). So the system builds an expected band as a percentage of the player's own baseline at each hour after the match, and compares his actual jump to it. Inside the band → recovering on schedule. Below it → "recovering slower than expected," which feeds the tissue/peripheral read and shows the coach the numbers: "48 h post-match: jump at 88% of baseline — expected ~92–100% for this match's high-speed running → recovering slower than expected."`,
      },
      {
        heading: `Rules decide; the fatigue read only explains`,
        body: `One principle governs all of this: the neuromuscular-fatigue read never moves the player's readiness colour. The traffic-light verdict a coach sees comes from the personal-norm readiness engine; the fatigue type is a distinct, labelled interpretation layer next to it — it explains and contextualises, it does not override. A green player recovering slowly still shows green, with the recovery note as added context, not a downgrade.

The read also states its own confidence and its gaps honestly. No recent jump, or no high-speed-running data for the match, means no verdict and lowered confidence — never a silent "no fatigue." Every driver names the metric it is built on and cites the paper behind it, so a coach can see the reasoning and a physio can drill into it. That is the whole design: measure objectively, locate the fatigue, explain it in plain language — and leave the decision with the coach.`,
      },
      {
        heading: `References`,
        body: `D'Emanuele, S., Maffiuletti, N. A., Tarperi, C., Rainoldi, A., Schena, F., & Boccia, G. (2021). Rate of force development as an indicator of neuromuscular fatigue: A scoping review. Frontiers in Human Neuroscience, 15, 701916. https://doi.org/10.3389/fnhum.2021.701916

Carroll, T. J., Taylor, J. L., & Gandevia, S. C. (2017). Recovery of central and peripheral neuromuscular fatigue after exercise. Journal of Applied Physiology, 122(5), 1068–1076. https://doi.org/10.1152/japplphysiol.00775.2016

Gathercole, R., Sporer, B., Stellingwerff, T., & Sleivert, G. (2015). Alternative countermovement-jump analysis to quantify acute neuromuscular fatigue. International Journal of Sports Physiology and Performance, 10(1), 84–92. https://doi.org/10.1123/ijspp.2013-0413

Edwards, T., Spiteri, T., Piggott, B., Bonhotal, J., Haff, G. G., & Joyce, C. (2018). Monitoring and managing fatigue in basketball. Sports, 6(1), 19. https://doi.org/10.3390/sports6010019

Cormack, S. J., Newton, R. U., & McGuigan, M. R. (2008). Neuromuscular and endocrine responses of elite players to an Australian rules football match. International Journal of Sports Physiology and Performance, 3(3), 359–374. https://doi.org/10.1123/ijspp.3.3.359

Claudino, J. G., Cronin, J., Mezêncio, B., McMaster, D. T., McGuigan, M., Tricoli, V., Amadio, A. C., & Serrão, J. C. (2017). The countermovement jump to monitor neuromuscular status: A meta-analysis. Journal of Science and Medicine in Sport, 20(4), 397–402. https://doi.org/10.1016/j.jsams.2016.08.011

Hader, K., Rumpf, M. C., Hertzog, M., Kilduff, L. P., Girard, O., & Silva, J. R. (2019). Monitoring the athlete match response: Can external load variables predict post-match acute and residual fatigue in soccer? A systematic review with meta-analysis. Sports Medicine – Open, 5, 48. https://doi.org/10.1186/s40798-019-0219-7

Neyroud, D., Kayser, B., & Place, N. (2016). Are there critical fatigue thresholds? Aggregated vs. individual data. Frontiers in Physiology, 7, 376. https://doi.org/10.3389/fphys.2016.00376

Nédélec, M., McCall, A., Carling, C., Legall, F., Berthoin, S., & Dupont, G. (2012). Recovery in soccer, part I: Post-match fatigue and time course of recovery. Sports Medicine, 42(12), 997–1015.

Silva, J. R., Rumpf, M. C., Hertzog, M., Castagna, C., Farooq, A., Girard, O., & Hader, K. (2018). Acute and residual soccer match-related fatigue: A systematic review and meta-analysis. Sports Medicine, 48(3), 539–583.

Brownstein, C. G., Dent, J. P., Parker, P., Hicks, K. M., Howatson, G., Goodall, S., & Thomas, K. (2017). Etiology and recovery of neuromuscular fatigue following competitive soccer match-play. Frontiers in Physiology, 8, 831. https://doi.org/10.3389/fphys.2017.00831

Thomas, K., Brownstein, C. G., Dent, J., Parker, P., Goodall, S., & Howatson, G. (2018). Neuromuscular fatigue and recovery after heavy resistance, jump, and sprint training. Medicine & Science in Sports & Exercise, 50(12), 2526–2535. https://doi.org/10.1249/MSS.0000000000001733

Maffiuletti, N. A., Aagaard, P., Blazevich, A. J., Folland, J., Tillin, N., & Duchateau, J. (2016). Rate of force development: Physiological and methodological considerations. European Journal of Applied Physiology, 116(6), 1091–1116. https://doi.org/10.1007/s00421-016-3346-6

Gandevia, S. C. (2001). Spinal and supraspinal factors in human muscle fatigue. Physiological Reviews, 81(4), 1725–1789.

Note: References are formatted in APA 7th edition style; details verified against publisher and PubMed records.`,
      },
    ],
  },
  {
    slug: "lidanarmaelingar-wellness-check-ins",
    date: "2026-08-05",
    readMin: 10,
    category: "alagsstjornun",
    author: "MicroPulse",
    audience: "both",
    titleIS: "Líðanarmælingar hjá íþróttafólki: Hvað segja rannsóknir um sjálfsmatsvöktun",
    titleEN: "Wellness Check-Ins for Athletes: What the Evidence Says About Self-Report Monitoring",
    summaryIS:
      "Stuttir daglegir sjálfsmatslistar — þreyta, svefn, harðsperrur, streita, skap — eru meðal útbreiddustu vöktunartækja í íþróttum. Þetta yfirlit yfir rannsóknir sýnir hvers vegna þeir eru oft næmari en dýrir hlutlægir mælikvarðar, hvernig þeir tengjast meiðslahættu og hvernig á að nota þá vel.",
    summaryEN:
      "Short daily self-report questionnaires — fatigue, sleep, soreness, stress, mood — are among the most widely used monitoring tools in sport. This review of the evidence shows why they often out-sense costly objective markers, how they relate to injury risk, and how to run them well.",
    sectionsIS: [
      {
        heading: `Útdráttur`,
        body: `„Líðanarmælingar“ hjá íþróttafólki — stuttir, sjálfsmetnir spurningalistar þar sem iðkendur meta daglega hvernig þeim líður á þáttum á borð við þreytu, svefn, harðsperrur, streitu og skap — eru orðnar eitt útbreiddasta vöktunartæki í afreks- og ungmennaíþróttum. Í þessari grein er farið yfir þær rannsóknir sem liggja að baki notkun þeirra. Heimildir sýna að huglæg sjálfsmatsgildi eru oft næmari fyrir breytingum á æfingaálagi en hlutlægir mælikvarðar sem venjulega eru safnað (Saw, Main og Gastin, 2016), að jafnvel einfaldir eins-atriða kvarðar tengjast álagi í hópíþróttum, þótt tengslin séu oftast lítil til miðlungs (Duignan o.fl., 2020), og að skert líðan tengist aukinni meiðslahættu þegar æfingaálag er mikið (Lathlean, Newstead og Gastin, 2023). Einnig er fjallað um þá hagnýtu þætti sem ráða árangri vöktunarkerfis — þátttöku, heiðarleika, hnitmiðun og viðbrögð þjálfara við gögnunum (Saw, Main og Gastin, 2015) — og settar fram gagnreyndar ráðleggingar fyrir fagfólk, með sérstakri skírskotun til knattspyrnu.`,
      },
      {
        heading: `1. Inngangur`,
        body: `Að stýra jafnvæginu milli æfingaálags og endurheimtar er kjarninn í nútíma íþróttavísindum. Sé álag of lítið er iðkandinn vanbúinn; sé það of mikið án nægrar endurheimtar færist hann nær ofþjálfun, veikindum eða meiðslum. Áskorunin fyrir þjálfara og stoðteymi er sú að innri viðbrögð iðkandans við tilteknu álagi eru mjög einstaklingsbundin og verða ekki lesin áreiðanlega út frá æfingaáætluninni einni saman. Það er þetta bil sem líðanarvöktun er ætlað að brúa.

Líðanarmæling er yfirleitt stuttur spurningalisti sem fylltur er út á hverjum morgni eða fyrir æfingu, þar sem iðkandinn metur nokkra huglæga þætti á stuttum talnakvarða. Áhrifamesta fyrirmyndin á rætur að rekja til Hooper & Mackinnon (1995), sem mæltu með sjálfsmetinni líðan sem hagnýtum vísi um ofþjálfun og endurheimt. Þekktasta form hennar, „Hooper-kvarðinn“ (svefngæði, þreyta, streita og harðsperrur), er enn í daglegri notkun þremur áratugum síðar (Nobari o.fl., 2021). Aðdráttaraflið er augljóst: mælingarnar eru ódýrar, fljótlegar, ekki inngripsmiklar og hægt er að safna þeim daglega frá heilum hópi, ólíkt blóðgildum eða prófunum á rannsóknarstofu.

En mæling er aldrei betri en vísindin að baki henni og aginn við framkvæmdina. Kaflarnir sem á eftir fylgja lýsa því hvað rannsóknir sýna í raun um réttmæti og næmi þessara tækja, tengsl þeirra við meiðsla- og veikindahættu, þá mannlegu þætti sem gera eða brjóta vöktunarkerfi, og hvernig fagfólk getur beitt heimildunum í starfi.`,
      },
      {
        heading: `2. Hvers vegna huglægir mælikvarðar eiga rétt á sér`,
        body: `Mikilvægasta staka heimildin fyrir líðanarmælingum kemur frá kerfisbundnu yfirliti Saw, Main & Gastin (2016), sem ber hinn hnyttna undirtitil „huglæg sjálfsmatsgildi slá út algenga hlutlæga mælikvarða.“ Með því að draga saman meira en fimmtíu rannsóknir komust höfundarnir að því að huglæg líðan svaraði bráðu og langvinnu æfingaálagi með meira næmi og samkvæmni en margir hlutlægir mælikvarðar á borð við hvíldarpúls, breytileika hjartsláttar, hormónagildi eða frammistöðu í stökkprófum. Það sem mestu skiptir er að huglæg gildi hneigðust til að hreyfast í þá átt sem búast mátti við — versnuðu við bráða aukningu álags og hert æfingatímabil, og bötnuðu þegar álag var minnkað, svo sem á niðurtröppunartímabili.

Þessi niðurstaða breytti sýninni á sjálfsmat úr „mjúku“ viðbótargagni yfir í sjálfstæða, frumlæga vöktunarrás. Það þýðir ekki að hlutlægir mælikvarðar séu gagnslausir; heldur að vel hannaður huglægur spurningalisti fangar heildarkostnað æfinga — líkamlegan, sálrænan og lífsstílstengdan — með hætti sem enginn einn lífmarkir ræður við (Saw, Main og Gastin, 2016).

Annað kerfisbundið yfirlit, eftir Duignan og félaga (2020), þrengdi sjónarhornið að hópíþróttum og að þeim mjög stuttu eins-atriða kvörðum sem félög nota í raun — einnar línu mat á þreytu, svefni, harðsperrum, streitu eða skapi. Í 21 rannsókn voru tengsl þessara atriða við æfingaálag allt frá engum upp í mjög mikil, en oftast lítil til miðlungs í stærstu rannsóknunum. Harðsperrur, þreyta, svefngæði, streita og skap voru algengustu atriðin. Hagnýtu skilaboðin: stuttir kvarðar geta borið merki, en val á atriðum skiptir máli, mæligæði þeirra eru enn lítt staðfest, og túlka ber niðurstöður á einstaklingsgrunni fremur en að gera ráð fyrir að þær séu einsleitar yfir allan hópinn (Duignan o.fl., 2020).`,
      },
      {
        heading: `3. Líðan, meiðsli og veikindahætta`,
        body: `Ef mælingar endurspegluðu einungis hversu þreytt íþróttafólk væri, væri gildi þeirra takmarkað. Sterkari röksemdin er sú að huglæg líðan beri upplýsingar um síðari áhættu. Brink og félagar (2010) fylgdu eftir afreksungmennum í knattspyrnu í tvö keppnistímabil: líkamlegt álag (session-RPE) tengdist bæði meiðslum og veikindum, en sálfélagsleg streita og endurheimt (spurningalisti) tengdust veikindum. Það styður þá hugmynd að ástand leikmannsins geti komið á undan áföllum, ekki einungis á eftir þeim.

Nýlega fundu Lathlean, Newstead & Gastin (2023) hjá afreksungmennum í áströlskum fótbolta að iðkendur sem greindu frá skertri líðan voru í aukinni meiðslahættu, sérstaklega þegar æfingaálag var mikið. Þessi víxlverkun — að líðan móti samband álags og meiðsla — er mikilvæg í starfi: sama erfiða æfingin getur verið vel þolanleg fyrir vel endurheimtan iðkanda en falið í sér hættu fyrir illa endurheimtan. Mæling verður því tæki til að einstaklingsmiða álag, sem bendir á hvaða iðkendur þurfa aðlögun tiltekinn dag fremur en að beita einni reglu yfir allan hópinn (Lathlean, Newstead og Gastin, 2023).

Rannsóknir í knattspyrnu sérstaklega styrkja tengslin milli uppsafnaðs álags og skynjaðrar líðanar. Nobari o.fl. (2021) fylgdust vikulega með ungum afreksiðkendum í knattspyrnu yfir heilt keppnistímabil og fundu miðlungs til mjög mikla fylgni milli vikuálags og líðanargilda — harðsperra, þreytu, streitu og Hooper-kvarðans. Sambærileg mynstur hafa sést yfir þétt leikjatímabil og í umhverfi ungmennalandsliða, þar sem líðan og sálrænir þættir breytast með ákefð og þéttleika keppni.`,
      },
      {
        heading: `4. Mannlegu þættirnir sem gera eða brjóta kerfið`,
        body: `Endurtekinn lærdómur úr heimildunum er sá að sálfræðilegir mæligæði spurningalistans skipta minna máli en hvernig hann er felldur inn í daglegt starf. Í eigindlegri viðtalsrannsókn sinni á framkvæmd bentu Saw, Main & Gastin (2015) á tvo hópa þátta sem ráða því hvort sjálfsmatskerfi virki raunverulega: mælinguna sjálfa (hversu aðgengileg hún er og hvenær hún er fyllt út) og félagslega umhverfið í kringum hana (að iðkendur, þjálfarar og starfsfólk séu með, og að iðkendur sjái að svörin skipti máli). Ótti við refsingu og óvissa um hverjir sæju gögnin leiddu til þess að iðkendur héldu sannleikanum eftir.

Nokkrar hagnýtar bilanaleiðir leiða beint af þessu. Langir eða síendurteknir spurningalistar draga úr þátttöku. Þegar iðkendur gruna að svör þeirra verði notuð gegn þeim — til dæmis til að réttlæta að þeir séu teknir úr liði — geta þeir hagrætt svörum sínum í átt að félagslega æskilegum gildum, sem eyðileggur réttmæti gagnanna hljóðlega. Og ef leikmaður greinir frá lélegum svefni eða miklum harðsperrum dag eftir dag án sýnilegrar aðlögunar af hálfu þjálfarateymisins fer æfingin að virðast tilgangslaus og þátttaka hrynur. Í viðtölum Saw og félaga (2015) nefndi starfsfólk fræðslu og endurgjöf sem betri leið til að fá iðkendur með en þrýsting. Hagnýti lærdómurinn er tvíátta samskipti fremur en eftirlit: iðkandinn leggur fram heiðarleg gögn og starfsfólkið nýtir þau með sýnilegum hætti til að styðja hann.`,
      },
      {
        heading: `5. Frá gögnum til ákvarðana`,
        body: `Að safna gildum er ekki það sama og að nýta þau. Þar sem huglægir mælikvarðar eru breytilegir og mjög einstaklingsbundnir túlkar flest fagfólk breytingu miðað við eigin grunnlínu hvers iðkanda fremur en fastan hópþröskuld. Algeng nálgun er að setja upp hlaupandi einstaklingsmeðaltal og merkja marktæk frávik frá því — til dæmis fall í líðanar-Z-gildi umfram tiltekin mörk — svo athyglinni sé beint að þeim iðkendum þar sem ástand hefur raunverulega breyst.

Líðanargögn eru öflugust þegar þau eru lesin samhliða æfingaálagi fremur en ein og sér. Víxlverkunin sem Lathlean og félagar (2023) greindu frá gefur til kynna að hin hagnýta spurning sé ekki einfaldlega „er þessi iðkandi þreyttur?“ heldur „greinir þessi iðkandi frá skertri líðan á sama tíma og álag er mikið?“ Með því að para daglega mælingu við álagsmælikvarða á borð við sRPE (session-RPE) fá starfsmenn einmitt þessa tvívíðu mynd, sem gerir kleift að taka einstaklingsmiðaðar ákvarðanir um hvort auka eigi, halda eða minnka álag hjá tilteknum iðkanda tiltekinn dag.`,
      },
      {
        heading: `6. Takmarkanir og fyrirvarar`,
        body: `Þótt heimildagrunnurinn sé styðjandi fylgja honum mikilvægir fyrirvarar. Yfirlitsgreinar benda á verulegan breytileika í því hvernig líðan er mæld, sem gerir beinan samanburð milli rannsókna erfiðan, og margir undirliggjandi spurningalistar hafa ekki verið formlega réttmætaprófaðir sem sálfræðileg mælitæki (Jeffries o.fl., 2020). Tengsl líðanar og álags eru oft hófleg að stærð og geta verið mismunandi milli einstaklinga og íþróttagreina, svo líðan ætti að upplýsa ákvarðanir fremur en að ráða þeim. Svörun og heiðarleiki eru viðvarandi ógnir: það að mæla getur breytt hegðun, og sjálfsmat er aðeins jafn sannleikanum og menningin í kringum það leyfir (Saw, Main og Gastin, 2015). Loks er stór hluti vandaðra langtímarannsókna innan tiltekinna hópa — ungmenna- og afreksknattspyrnu, áströlsks fótbolta — svo fagfólk í öðru samhengi ætti að alhæfa með varúð.`,
      },
      {
        heading: `7. Hagnýtar ráðleggingar fyrir fagfólk`,
        body: `Þegar þræðirnir eru dregnir saman styðja rannsóknirnar samræmt safn af hagnýtum meginreglum fyrir hvern þann sem heldur úti líðanarmælingum með hópi:

Hafið það stutt. Fáein vel valin eins-atriða gildi (þreyta, svefngæði, harðsperrur, streita og skap) sem hægt er að fylla út á innan við mínútu viðheldur þátttöku en varðveitir samt merkið — vel hönnuð mæling á að ná góðum gögnum með sem minnstu álagi á iðkendur og starfsfólk (Saw, Main og Gastin, 2015).

Samræmið tímasetningu. Safnið á sama tíma á hverjum degi — yfirleitt fyrst að morgni eða við komu — svo gildin séu samanburðarhæf dag frá degi.

Túlkið miðað við einstaklinginn. Notið eigin hlaupandi grunnlínu hvers iðkanda og merkið marktæk frávik, í stað þess að dæma alla eftir einum föstum þröskuldi (Saw, Main og Gastin, 2016).

Lesið líðan með álagi, ekki í staðinn fyrir það. Parið mælinguna við álagsmælikvarða; samspil skertrar líðanar og mikils álags er lykiláhættumerkið (Lathlean, Newstead og Gastin, 2023).

Lokið hringnum. Sýnið iðkendum að svör þeirra leiði til aðgerða. Sýnileg, styðjandi notkun gagnanna — fremur en þrýstingur eða refsing — styður heiðarlega og viðvarandi þátttöku (Saw, Main og Gastin, 2015).

Verndið traust. Haldið gögnunum trúnaðarmerktum og forðist að nota þau í refsiskyni, ella versna gæði skráningarinnar hljóðlega (Saw, Main og Gastin, 2015).`,
      },
      {
        heading: `8. Niðurstöður`,
        body: `Líðanarmælingar hafa áunnið sér sess í vöktun íþróttafólks, ekki vegna þess að þær séu flóknar heldur vegna þess að þær eru næmar, ódýrar og aðgerðatengdar. Rannsóknir sýna að skynjun iðkenda sjálfra á þreytu, svefni, harðsperrum og streitu svarar æfingaálagi að minnsta kosti jafn upplýsandi og margir dýrari hlutlægir mælikvarðar (Saw, Main og Gastin, 2016), að þessi skynjun ber upplýsingar um meiðsla- og veikindahættu (Brink o.fl., 2010; Lathlean, Newstead og Gastin, 2023), og að jafnvel mjög stuttir kvarðar tengjast álagi, þótt tengslin séu oftast hófleg (Duignan o.fl., 2020). Gildi þeirra ræðst þó á endanum ekki af spurningalistanum sjálfum heldur af mannlega kerfinu í kringum hann — stuttum í útfyllingu, einstaklingsmiðað túlkuðum, lesnum samhliða álagi og, umfram allt, með sýnilegum hætti notuðum (Saw, Main og Gastin, 2015). Beitt þannig verður einnar mínútu dagleg mæling eitt arðbærasta tækið sem þjálfara- og frammistöðuteymi hefur yfir að ráða.`,
      },
      {
        heading: `Heimildir`,
        body: `Brink, M. S., Visscher, C., Arends, S., Zwerver, J., Post, W. J., & Lemmink, K. A. P. M. (2010). Monitoring stress and recovery: New insights for the prevention of injuries and illnesses in elite youth soccer players. British Journal of Sports Medicine, 44(11), 809–815. https://doi.org/10.1136/bjsm.2009.069476

Nobari, H., Alves, A. R., Haghighi, H., Clemente, F. M., Carlos-Vivas, J., Pérez-Gómez, J., & Ardigò, L. P. (2021). Association between training load and well-being measures in young soccer players during a season. International Journal of Environmental Research and Public Health, 18(9), 4451. https://doi.org/10.3390/ijerph18094451

Hooper, S. L., & Mackinnon, L. T. (1995). Monitoring overtraining in athletes: Recommendations. Sports Medicine, 20(5), 321–327. https://doi.org/10.2165/00007256-199520050-00003

Duignan, C., Doherty, C., Caulfield, B., & Blake, C. (2020). Single-item self-report measures of team-sport athlete wellbeing and their relationship with training load: A systematic review. Journal of Athletic Training, 55(9), 944–953. https://doi.org/10.4085/1062-6050-0528.19

Jeffries, A. C., Wallace, L., Coutts, A. J., McLaren, S. J., McCall, A., & Impellizzeri, F. M. (2020). Athlete-reported outcome measures for monitoring training responses: A systematic review of risk of bias and measurement property quality according to the COSMIN guidelines. International Journal of Sports Physiology and Performance, 15(9), 1203–1215. https://doi.org/10.1123/ijspp.2020-0386

Lathlean, T. J. H., Newstead, S. V., & Gastin, P. B. (2023). Elite junior Australian football players with impaired wellness are at increased injury risk at high loads. Sports Health, 15(2), 218–226. https://doi.org/10.1177/19417381221087245

Saw, A. E., Main, L. C., & Gastin, P. B. (2015). Monitoring athletes through self-report: Factors influencing implementation. Journal of Sports Science & Medicine, 14(1), 137–146.

Saw, A. E., Main, L. C., & Gastin, P. B. (2016). Monitoring the athlete training response: Subjective self-reported measures trump commonly used objective measures: A systematic review. British Journal of Sports Medicine, 50(5), 281–291. https://doi.org/10.1136/bjsports-2015-094758

Athugasemd um heimildir: Titlar og heimildaskrá eru hafðir á upprunalegu (ensku) formi eins og venja er í fræðilegri tilvísun. Heimildaatriði voru yfirfarin í PubMed. Heimildir eru settar fram í APA 7. útgáfu stíl.`,
      },
    ],
    sectionsEN: [
      {
        heading: `Abstract`,
        body: `Athlete “wellness check-ins” — short, self-reported questionnaires that ask athletes to rate how they feel each day on dimensions such as fatigue, sleep, muscle soreness, stress and mood — have become one of the most widely used monitoring tools in high-performance and youth sport. This article reviews the research underpinning their use. The evidence shows that subjective self-report measures are often more sensitive to changes in training load than routinely collected objective markers (Saw, Main & Gastin, 2016), that even simple single-item scales are related to load in team sports, though mostly weakly to moderately (Duignan et al., 2020), and that impaired wellness is associated with elevated injury risk when training loads are high (Lathlean, Newstead & Gastin, 2023). It also examines the practical determinants of a monitoring system’s success — compliance, honesty, brevity and the coach’s response to the data (Saw, Main & Gastin, 2015) — and offers evidence-based recommendations for practitioners, with particular relevance to football.`,
      },
      {
        heading: `1. Introduction`,
        body: `Managing the balance between training stress and recovery sits at the heart of modern sport science. Load too little and athletes are underprepared; load too much without adequate recovery and they drift toward non-functional overreaching, illness or injury. The challenge for coaches and support staff is that the athlete’s internal response to a given training dose is highly individual and cannot be read reliably from the training plan alone. This is the gap that wellness monitoring aims to fill.

A wellness check-in is typically a brief questionnaire completed each morning or before training, in which the athlete rates several perceptual dimensions on a short numerical scale. The most influential template dates back to Hooper & Mackinnon (1995), who recommended self-rated well-being as a practical marker of overtraining and recovery. Its best-known form, the “Hooper index” (sleep quality, fatigue, stress and muscle soreness), remains in everyday use three decades later (Nobari et al., 2021). The enduring appeal is obvious: the measures are cheap, fast, non-invasive and can be collected daily from an entire squad, unlike blood markers or laboratory testing.

Yet a check-in is only as good as the science behind it and the discipline of its implementation. The sections that follow set out what the research actually demonstrates about the validity and sensitivity of these tools, their relationship to injury and illness risk, the human factors that make or break a monitoring programme, and how practitioners can apply the evidence in the field.`,
      },
      {
        heading: `2. Why subjective measures earn their place`,
        body: `The most important single piece of evidence for wellness check-ins comes from the systematic review by Saw, Main & Gastin (2016), pointedly subtitled “subjective self-reported measures trump commonly used objective measures.” Synthesising more than fifty studies, the authors found that subjective wellbeing generally responded to acute and chronic training load with greater sensitivity and consistency than many objective markers such as resting heart rate variability, hormonal panels or countermovement-jump performance. Crucially, subjective ratings tended to move in the expected direction — worsening with acute increases in load and intensified training, and improving with reduced load such as during a taper.

This finding reframed self-report from a “soft” supplement to hard physiology into a primary monitoring channel in its own right. It does not mean objective measures are worthless; rather, it means a well-designed perceptual questionnaire captures the integrated cost of training — physical, psychological and lifestyle-related — in a way that any single biomarker struggles to match (Saw, Main & Gastin, 2016).

A second systematic review by Duignan and colleagues (2020) narrowed the focus to team sports and to the very short, single-item scales that clubs actually use in practice — a one-line rating of fatigue, sleep, soreness, stress or mood. Across 21 studies, the links between these items and training load ranged from none to very large, but were mostly trivial to moderate in the largest studies. Muscle soreness, fatigue, sleep quality, stress and mood were the items used most often. The practical message: short scales can carry signal, but item selection matters, their measurement properties are still poorly established, and results should be interpreted at the individual level rather than assumed to be uniform across a squad (Duignan et al., 2020).`,
      },
      {
        heading: `3. Wellness, injury and illness risk`,
        body: `If check-ins only reflected how tired athletes felt, their value would be limited. The stronger justification is that perceptual wellness carries information about downstream risk. Brink and colleagues (2010) followed elite youth soccer players over two seasons: physical stress (session-RPE load) was related to both injuries and illnesses, while psychosocial stress and recovery (questionnaire) were related to illness. That supports the idea that a player's state can come before a breakdown, not only after it.

More recently, Lathlean, Newstead & Gastin (2023) found in elite junior Australian football players that athletes reporting impaired wellness were at increased injury risk specifically when training loads were high. This interaction — wellness moderating the load–injury relationship — is important for practice: the same heavy session may be tolerated by a well-recovered athlete and represent a hazard for a poorly recovered one. A check-in therefore becomes a tool for individualising load, flagging which athletes need modification on a given day rather than applying a blanket rule to the group (Lathlean, Newstead & Gastin, 2023).

Work in football specifically reinforces the link between accumulated load and perceived wellbeing. Nobari et al. (2021) tracked young elite soccer players week by week across a season and found moderate to very large correlations between weekly training load and wellness scores — muscle soreness, fatigue, stress and the Hooper index. Similar patterns have been observed across congested fixture periods and in youth national-team environments, where wellness and psychological variables shift with the intensity and density of competition.`,
      },
      {
        heading: `4. The human factors that make or break a system`,
        body: `A recurring lesson in the literature is that the psychometrics of the questionnaire matter less than the way it is embedded in daily practice. In their qualitative interview study of implementation, Saw, Main & Gastin (2015) identified two groups of factors that determine whether a self-report system actually works: the measure itself (how accessible it is and when it is completed) and the social environment around it (buy-in from athletes, coaches and staff, and reinforcement — athletes seeing that their answers matter). Fear of punishment and uncertainty about who could see the data led athletes to hold back the truth.

Several practical failure modes follow directly from this. Long or repetitive questionnaires erode compliance. When athletes suspect their answers will be used punitively — for example to justify dropping them — they may “game” their responses toward socially desirable scores, quietly destroying the data’s validity. And if a player reports poor sleep or high soreness day after day with no visible adjustment from the coaching staff, the exercise comes to feel pointless and completion rates collapse. In the interviews by Saw and colleagues (2015), staff named education and feedback as better routes to buy-in than pressure. The practical reading is a two-way exchange rather than surveillance: the athlete provides honest data, and the staff visibly use it to support the athlete.`,
      },
      {
        heading: `5. From data to decisions`,
        body: `Collecting scores is not the same as using them. Because perceptual measures are noisy and highly individual, most practitioners interpret change relative to each athlete’s own baseline rather than against a fixed group threshold. A common approach is to establish a rolling personal average and to flag meaningful departures from it — for instance a drop in a wellness Z-score beyond a set band — so that attention is directed to the athletes whose state has genuinely shifted.

Wellness data are most powerful when read alongside training load rather than in isolation. The interaction reported by Lathlean and colleagues (2023) implies that the actionable question is not simply “is this athlete tired?” but “is this athlete reporting impaired wellness at a time when load is also high?” Pairing a daily check-in with a session-RPE load measure gives staff exactly this two-dimensional picture, allowing individualised decisions about whether to progress, hold or reduce a given athlete’s load on a given day.`,
      },
      {
        heading: `6. Limitations and cautions`,
        body: `The evidence base, while supportive, carries important caveats. Reviews note substantial heterogeneity in how wellness is measured, making direct comparison between studies difficult, and many of the underlying questionnaires have not been formally validated as psychometric instruments (Jeffries et al., 2020). Relationships between wellness and load are frequently modest in magnitude and can differ between individuals and between sports, so wellness should inform rather than dictate decisions. Reactivity and honesty remain persistent threats: the act of measuring can change behaviour, and self-report is only as truthful as the culture around it allows (Saw, Main & Gastin, 2015). Finally, most high-quality longitudinal work sits in specific populations — youth and elite football, Australian football — so practitioners in other contexts should generalise with care.`,
      },
      {
        heading: `7. Practical recommendations for practitioners`,
        body: `Drawing the threads together, the research supports a consistent set of practical principles for anyone running wellness check-ins with a squad:

Keep it short. A handful of well-chosen single items (fatigue, sleep quality, muscle soreness, stress and mood) completed in under a minute preserves compliance while retaining signal — a well-designed measure should get quality data with minimal burden on athletes and staff (Saw, Main & Gastin, 2015).

Standardise timing. Collect at the same point each day — typically first thing in the morning or on arrival — so scores are comparable day to day.

Interpret against the individual. Use each athlete’s own rolling baseline and flag meaningful departures, rather than judging everyone against one fixed cut-off (Saw, Main & Gastin, 2016).

Read wellness with load, not instead of it. Pair the check-in with a training-load measure; the combination of impaired wellness and high load is the key risk signal (Lathlean, Newstead & Gastin, 2023).

Close the loop. Show athletes that their responses lead to action. Visible, supportive use of the data — rather than pressure or punishment — supports honest, sustained participation (Saw, Main & Gastin, 2015).

Protect trust. Keep data confidential and avoid using it punitively, or reporting quality will quietly degrade (Saw, Main & Gastin, 2015).`,
      },
      {
        heading: `8. Conclusion`,
        body: `Wellness check-ins have earned their place in athlete monitoring not because they are sophisticated but because they are sensitive, cheap and actionable. The research shows that athletes’ own perceptions of fatigue, sleep, soreness and stress respond to training load at least as informatively as many costlier objective measures (Saw, Main & Gastin, 2016), that these perceptions carry information about injury and illness risk (Brink et al., 2010; Lathlean, Newstead & Gastin, 2023), and that even very brief scales relate to training load, though mostly modestly (Duignan et al., 2020). Their value, however, is ultimately unlocked not by the questionnaire itself but by the human system around it — brief to complete, individually interpreted, read alongside load, and, above all, visibly acted upon (Saw, Main & Gastin, 2015). Used this way, a one-minute daily check-in becomes one of the highest-return tools available to a coaching and performance staff.`,
      },
      {
        heading: `References`,
        body: `Brink, M. S., Visscher, C., Arends, S., Zwerver, J., Post, W. J., & Lemmink, K. A. P. M. (2010). Monitoring stress and recovery: New insights for the prevention of injuries and illnesses in elite youth soccer players. British Journal of Sports Medicine, 44(11), 809–815. https://doi.org/10.1136/bjsm.2009.069476

Nobari, H., Alves, A. R., Haghighi, H., Clemente, F. M., Carlos-Vivas, J., Pérez-Gómez, J., & Ardigò, L. P. (2021). Association between training load and well-being measures in young soccer players during a season. International Journal of Environmental Research and Public Health, 18(9), 4451. https://doi.org/10.3390/ijerph18094451

Hooper, S. L., & Mackinnon, L. T. (1995). Monitoring overtraining in athletes: Recommendations. Sports Medicine, 20(5), 321–327. https://doi.org/10.2165/00007256-199520050-00003

Duignan, C., Doherty, C., Caulfield, B., & Blake, C. (2020). Single-item self-report measures of team-sport athlete wellbeing and their relationship with training load: A systematic review. Journal of Athletic Training, 55(9), 944–953. https://doi.org/10.4085/1062-6050-0528.19

Jeffries, A. C., Wallace, L., Coutts, A. J., McLaren, S. J., McCall, A., & Impellizzeri, F. M. (2020). Athlete-reported outcome measures for monitoring training responses: A systematic review of risk of bias and measurement property quality according to the COSMIN guidelines. International Journal of Sports Physiology and Performance, 15(9), 1203–1215. https://doi.org/10.1123/ijspp.2020-0386

Lathlean, T. J. H., Newstead, S. V., & Gastin, P. B. (2023). Elite junior Australian football players with impaired wellness are at increased injury risk at high loads. Sports Health, 15(2), 218–226. https://doi.org/10.1177/19417381221087245

Saw, A. E., Main, L. C., & Gastin, P. B. (2015). Monitoring athletes through self-report: Factors influencing implementation. Journal of Sports Science & Medicine, 14(1), 137–146.

Saw, A. E., Main, L. C., & Gastin, P. B. (2016). Monitoring the athlete training response: Subjective self-reported measures trump commonly used objective measures: A systematic review. British Journal of Sports Medicine, 50(5), 281–291. https://doi.org/10.1136/bjsports-2015-094758

Note on citations: bibliographic details were checked against PubMed records. References are formatted in APA 7th edition style.`,
      },
    ],
  },
  {
    slug: "met-taekni-meidslafovarnir",
    date: "2026-04-06",
    readMin: 5,
    category: "thjalfunarfraedi",
    author: "MicroPulse",
    audience: "both",
    titleIS: "MET tækni: Hvað muscle energy technique getur gert og hvað ekki",
    titleEN: "MET Technique: What Muscle Energy Technique Can and Cannot Do",
    summaryIS:
      "Muscle Energy Technique (MET) er virk leið til að auka hreyfigetu. Hér er hvað rannsóknirnar sýna, og hvað þær sýna ekki.",
    summaryEN:
      "Muscle Energy Technique (MET) is an active way to improve range of motion. Here is what the research shows, and what it does not.",
    sectionsIS: [
      {
        heading: "Hvað er MET?",
        body: `Muscle Energy Technique (MET) er virk teygjuaðferð þar sem leikmaðurinn spennir vöðvann létt gegn viðnámi í 5–6 sekúndur, slakar svo á og fer dýpra í teygjuna. Ólíkt óvirkri teygju er leikmaðurinn þátttakandi: vöðvinn dregst saman áður en hann er teygður.

MET er ekki ný hugmynd. Osteópatar og sjúkraþjálfarar hafa notað hana í áratugi.`,
      },
      {
        heading: "Hvernig virkar hún?",
        body: `Lengi var sagt að spennan kveikti á viðbragði (Golgi-sinaviðbragði) sem slakaði á vöðvanum. Rannsóknir á náskyldri aðferð, PNF-teygjum, styðja þá skýringu ekki. Líklegri skýring er að þú þolir meiri teygju á eftir, en nákvæmlega hvers vegna er ekki vitað (Sharman o.fl., 2006).`,
      },
      {
        heading: "Hvað sýna rannsóknirnar?",
        body: `Hreyfigeta. Safngreining á 19 rannsóknum á aftanlærisvöðvum fann aðeins meiri hreyfigetu með MET en með teygjum í sitjandi teygjuprófi, um 1,7 cm að meðaltali. Í réttiprófi á hné var enginn munur á MET og öðrum aðferðum. Höfundarnir kalla eftir betri rannsóknum (Kang o.fl., 2023).

Verkir. Yfirlit á 26 rannsóknum fann að MET getur dregið úr verkjum í mjóbaki, langvinnum hálsverkjum og langvinnum tennisolnboga, og aukið hreyfigetu þegar hún er skert (Thomas o.fl., 2019).

Meiðsli. Hvorugt yfirlitið sýnir að MET fækki meiðslum. Notaðu hana til að auka hreyfigetu, ekki sem meiðslavörn.`,
      },
      {
        heading: "Hvernig nota leikmenn MET í MicroPulse?",
        body: `Þegar leikmaður merkir í check-in að hann finni til í tilteknum vöðvahópi, sendir MicroPulse viðeigandi MET-æfingu á Today síðuna hans. Dæmi: ef leikmaður skrifar «stífur aftan í læri» fær hann Hamstring MET protocol: 3 × 5 sek spenna gegn viðnámi og svo dýpri teygja.

Þjálfarar sjá líka hvaða svæði eru oftast merkt og geta aðlagað upphitun hópsins. Skyndilegur eða mikill verkur á að fara til sjúkraþjálfara eða læknis, ekki í teygju.`,
      },
      {
        heading: "MET í stuttu máli",
        body: "1) Farðu í teygjustöðu. 2) Spenntu létt gegn viðnámi í 5 sek (um 20% af hámarki dugar). 3) Slakaðu á og farðu aðeins dýpra. 4) Endurtaktu 3 sinnum á hvora hlið. Þetta tekur um mínútu á hvern vöðvahóp.",
      },
      {
        heading: "Heimildir",
        body: `Kang, Y.-H., Ha, W.-B., Geum, J.-H., Woo, H., Han, Y.-H., Park, S.-H., & Lee, J.-H. (2023). Effect of muscle energy technique on hamstring flexibility: A systematic review and meta-analysis. Healthcare, 11(8), 1089. https://doi.org/10.3390/healthcare11081089

Sharman, M. J., Cresswell, A. G., & Riek, S. (2006). Proprioceptive neuromuscular facilitation stretching: Mechanisms and clinical implications. Sports Medicine, 36(11), 929–939. https://doi.org/10.2165/00007256-200636110-00002

Thomas, E., Cavallaro, A. R., Mani, D., Bianco, A., & Palma, A. (2019). The efficacy of muscle energy techniques in symptomatic and asymptomatic subjects: A systematic review. Chiropractic & Manual Therapies, 27, 35. https://doi.org/10.1186/s12998-019-0258-7

Athugasemd: Heimildir eru settar fram í APA 7. útgáfu stíl; atriði voru sannreynd í gögnum útgefenda og PubMed.`,
      },
    ],
    sectionsEN: [
      {
        heading: "What is MET?",
        body: `Muscle Energy Technique (MET) is an active stretching method. The athlete tenses the muscle lightly against resistance for 5–6 seconds, then relaxes and moves deeper into the stretch. Unlike passive stretching, the athlete takes part: the muscle contracts before it is stretched.

MET is not new. Osteopaths and physiotherapists have used it for decades.`,
      },
      {
        heading: "How does it work?",
        body: `The old explanation was that the contraction triggers a reflex (the Golgi tendon reflex) that relaxes the muscle. Research on a close relative, PNF stretching, does not support that. The more likely explanation is that you tolerate more stretch afterwards, but exactly why is not known (Sharman et al., 2006).`,
      },
      {
        heading: "What does the research show?",
        body: `Range of motion. A meta-analysis of 19 trials on the hamstrings found slightly more flexibility with MET than with stretching in the sit-and-reach test, about 1.7 cm on average. In a knee-extension test there was no difference between MET and other techniques. The authors ask for better studies (Kang et al., 2023).

Pain. A review of 26 studies found that MET can reduce low back pain, chronic neck pain and chronic tennis elbow, and can increase range of motion when it is limited (Thomas et al., 2019).

Injuries. Neither review shows that MET reduces injuries. Use it to improve range of motion, not as injury prevention.`,
      },
      {
        heading: "How do players use MET in MicroPulse?",
        body: `When a player reports soreness in a muscle group during check-in, MicroPulse sends a matching MET exercise to their Today page. Example: a player who writes «stiff behind the thigh» gets a Hamstring MET protocol: 3 × 5 sec of tension against resistance, then a deeper stretch.

Coaches also see which areas are reported most and can adjust the warm-up for the group. Sudden or strong pain should go to a physio or doctor, not into a stretch.`,
      },
      {
        heading: "MET in a nutshell",
        body: "1) Get into the stretch position. 2) Push lightly against resistance for 5 sec (about 20% of maximum is enough). 3) Relax and go a little deeper. 4) Repeat 3 times per side. It takes about a minute per muscle group.",
      },
      {
        heading: "References",
        body: `Kang, Y.-H., Ha, W.-B., Geum, J.-H., Woo, H., Han, Y.-H., Park, S.-H., & Lee, J.-H. (2023). Effect of muscle energy technique on hamstring flexibility: A systematic review and meta-analysis. Healthcare, 11(8), 1089. https://doi.org/10.3390/healthcare11081089

Sharman, M. J., Cresswell, A. G., & Riek, S. (2006). Proprioceptive neuromuscular facilitation stretching: Mechanisms and clinical implications. Sports Medicine, 36(11), 929–939. https://doi.org/10.2165/00007256-200636110-00002

Thomas, E., Cavallaro, A. R., Mani, D., Bianco, A., & Palma, A. (2019). The efficacy of muscle energy techniques in symptomatic and asymptomatic subjects: A systematic review. Chiropractic & Manual Therapies, 27, 35. https://doi.org/10.1186/s12998-019-0258-7

Note: References are formatted in APA 7th edition style; details verified against publisher and PubMed records.`,
      },
    ],
  },

  {
    slug: "acwr-load-management",
    date: "2026-04-04",
    readMin: 6,
    category: "alagsstjornun",
    author: "MicroPulse",
    audience: "coaches",
    titleIS: "ACWR og \u00e1lagsstj\u00f3rnun: Hva\u00f0 hlutfalli\u00f0 segir og hva\u00f0 ekki",
    titleEN: "ACWR and Load Management: What the Ratio Tells You and What It Doesn\u2019t",
    summaryIS:
      "Acute:Chronic Workload Ratio (ACWR) s\u00fdnir hve st\u00f3rt st\u00f6kk \u00ed \u00e6finga\u00e1lagi er mi\u00f0a\u00f0 vi\u00f0 undanfarnar vikur. \u00dea\u00f0 sp\u00e1ir ekki eitt og s\u00e9r fyrir um mei\u00f0sli. H\u00e9r er hvernig \u00fej\u00e1lfarar geta nota\u00f0 \u00fea\u00f0 til a\u00f0 koma auga \u00e1 sn\u00f6gg \u00e1lagsst\u00f6kk.",
    summaryEN:
      "The Acute:Chronic Workload Ratio (ACWR) shows how big a jump in training load is compared with recent weeks. On its own it does not predict injury. Here is how coaches can use it to spot sudden load spikes.",
    sectionsIS: [
      {
        heading: "Hva\u00f0 er ACWR?",
        body: `ACWR er hlutfall milli n\u00fdlegs \u00e1lags (acute, s\u00ed\u00f0ustu 7 dagar) og langt\u00edma\u00e1lags (chronic, s\u00ed\u00f0ustu 28 dagar). Ef hlutfalli\u00f0 er 1.0 \u00fe\u00fd\u00f0ir \u00fea\u00f0 a\u00f0 leikma\u00f0ur er a\u00f0 \u00fej\u00e1lfast \u00e1 sama stigi og hann hefur veri\u00f0 undanfarnar vikur.

Tim Gabbett og samstarfsf\u00f3lk vins\u00e6ldu bili\u00f0 0.8\u20131.3 sem \u201evenjulegt" \u00e1lagsbreytinga-bil. En ACWR er ekki sta\u00f0fest mei\u00f0sla-sp\u00e1 \u2014 n\u00fdrri ranns\u00f3knir (Impellizzeri o.fl. 2020) s\u00fdna a\u00f0 \u00fea\u00f0 er t\u00f6lfr\u00e6\u00f0ilega galla\u00f0 og sp\u00e1ir ekki \u00e1rei\u00f0anlega fyrir um mei\u00f0sli. R\u00e9ttari lesning: ACWR m\u00e6lir ST\u00c6R\u00d0 \u00e1lagsst\u00f6kks. \u00dea\u00f0 sem raunverulega skiptir m\u00e1li fyrir mei\u00f0sli er hvort st\u00f6kki\u00f0 \u00fdtir \u00ed\u00fer\u00f3ttamanninum inn \u00e1 \u00f3\u00feekkt \u00e1lag sem l\u00edkaminn er ekki undirb\u00fainn fyrir (Gabbett o.fl. 2016b \u2014 miki\u00f0 \u00e1lag eitt og s\u00e9r veldur ekki mei\u00f0slum; lei\u00f0in \u00feanga\u00f0 skiptir m\u00e1li).`,
      },
      {
        heading: "Hvers vegna sn\u00f6gg \u00e1lagsst\u00f6kk skipta m\u00e1li",
        body: `Tali\u00f0 er a\u00f0 hr\u00f6\u00f0 og mikil aukning \u00e1 \u00e6finga\u00e1lagi \u2014 svokalla\u00f0ir load spikes \u2014 sk\u00fdri st\u00f3ran hluta snertilausra mj\u00fakvefjamei\u00f0sla \u00ed h\u00f3p\u00ed\u00fer\u00f3ttum (Gabbett 2016). D\u00e6mi: leikma\u00f0ur kemur af mei\u00f0slum e\u00f0a fr\u00edi og fer beint \u00ed fullrar \u00e6fingar. ACWR hans fer fr\u00e1 0.5 upp \u00ed 1.8 \u00e1 einni viku.

\u00deetta \u00e1 ekki bara vi\u00f0 um GPS-\u00e1lag heldur l\u00edka RPE (perceived exertion). MicroPulse reiknar ACWR \u00fat fr\u00e1 b\u00e6\u00f0i GPS acute/chronic load og RPE-g\u00f6gnum til a\u00f0 gefa heildarbynd.`,
      },
      {
        heading: "Hvernig nota \u00fej\u00e1lfarar ACWR \u00ed MicroPulse?",
        body: `\u00c1 coach dashboard s\u00e9st ACWR fyrir hvern leikmann me\u00f0 litak\u00f3\u00f0um: bl\u00e1r (< 0.8, l\u00edti\u00f0 \u00e1lag), gr\u00e6nn (0.8\u20131.3, svipa\u00f0 og venjulega), gulur (1.3\u20131.5, h\u00e6kka\u00f0), rau\u00f0ur (> 1.5, h\u00e1tt). \u00dej\u00e1lfarar geta s\u00e9\u00f0 trend yfir vikur og brugist vi\u00f0 \u00e1\u00f0ur en \u00e1lag ver\u00f0ur of miki\u00f0.

Kerfi\u00f0 merkir l\u00edka sj\u00e1lfvirkt leikmenn me\u00f0 h\u00e1tt hlutfall og leggur til minna \u00e1lag e\u00f0a batadag. \u00dea\u00f0 er \u00e1bending til \u00fej\u00e1lfarans um st\u00f3rt \u00e1lagsst\u00f6kk, ekki mei\u00f0slasp\u00e1. \u00deetta er s\u00e9rstaklega gagnlegt \u00e1 \u00fe\u00e9ttum leikt\u00edmabilum \u00fear sem bati milli leikja er stutt.`,
      },
      {
        heading: "R\u00e1\u00f0leggingar",
        body: "Algeng \u00feumalputtaregla er a\u00f0 auka viku\u00e1lag ekki um meira en um 10% \u00e1 viku (Gabbett 2016). H\u00fan er r\u00e1\u00f0legging, ekki sanna\u00f0 mei\u00f0slamark. For\u00f0ast st\u00f3r og sn\u00f6gg st\u00f6kk: bili\u00f0 0.8\u20131.3 er gagnlegt vi\u00f0mi\u00f0 um hva\u00f0 er venjulegt \u00e1lag fyrir leikmanninn, ekki \u00f6ryggissv\u00e6\u00f0i. Byggja langt\u00edma\u00e1lag upp jafnt og \u00fe\u00e9tt. \u00cd ranns\u00f3kn \u00e1 53 r\u00fagb\u00edleikm\u00f6nnum (Hulin o.fl. 2016) fengu \u00feeir sem h\u00f6f\u00f0u h\u00e6rra langt\u00edma\u00e1lag s\u00ed\u00f0ur mei\u00f0sli \u00feegar \u00e1lagi\u00f0 j\u00f3kst h\u00f3flega, en oftar \u00feegar \u00fea\u00f0 j\u00f3kst skyndilega. Fylgjast s\u00e9rstaklega me\u00f0 leikm\u00f6nnum sem koma af mei\u00f0slum e\u00f0a fr\u00edum \u2014 \u00feeir hafa l\u00e6gra chronic load og eru vi\u00f0kv\u00e6mari.",
      },
      {
        heading: "Heimildir",
        body: `Gabbett, T. J. (2016). The training\u2013injury prevention paradox: Should athletes be training smarter and harder? British Journal of Sports Medicine, 50(5), 273\u2013280. https://doi.org/10.1136/bjsports-2015-095788

Gabbett, T. J., Hulin, B. T., Blanch, P., & Whiteley, R. (2016b). High training workloads alone do not cause sports injuries: How you get there is the real issue. British Journal of Sports Medicine, 50(8), 444–445. https://doi.org/10.1136/bjsports-2015-095567

Hulin, B. T., Gabbett, T. J., Lawson, D. W., Caputi, P., & Sampson, J. A. (2016). The acute:chronic workload ratio predicts injury: High chronic workload may decrease injury risk in elite rugby league players. British Journal of Sports Medicine, 50(4), 231\u2013236. https://doi.org/10.1136/bjsports-2015-094817

Impellizzeri, F. M., Tenan, M. S., Kempton, T., Novak, A., & Coutts, A. J. (2020). Acute:chronic workload ratio: Conceptual issues and fundamental pitfalls. International Journal of Sports Physiology and Performance, 15(6), 907\u2013913. https://doi.org/10.1123/ijspp.2019-0864

Athugasemd: Heimildir eru settar fram \u00ed APA 7. \u00fatg\u00e1fu st\u00edl; atri\u00f0i voru sannreynd \u00ed g\u00f6gnum \u00fatgefenda og PubMed.`,
      },
    ],
    sectionsEN: [
      {
        heading: "What is ACWR?",
        body: `ACWR is the ratio between recent workload (acute, last 7 days) and long-term workload (chronic, last 28 days). A ratio of 1.0 means the player is training at the same level they have been over recent weeks.

Tim Gabbett and colleagues popularised the 0.8\u20131.3 band as a "familiar" load-change range. But ACWR is not a validated injury predictor \u2014 later work (Impellizzeri et al. 2020) shows it is statistically flawed and does not reliably forecast injury. The honest reading: ACWR measures the SIZE of a load spike. What actually matters for injury is whether that spike pushes the athlete into unfamiliar load their body isn't prepared for (Gabbett et al. 2016b \u2014 high workloads alone do not cause injuries; how you get there is the real issue).`,
      },
      {
        heading: "Why sudden spikes matter",
        body: `Rapid, large increases in training load \u2014 so-called load spikes \u2014 are thought to explain a large share of non-contact soft-tissue injuries in team sports (Gabbett 2016). Example: a player returns from injury or break and goes straight into full training. Their ACWR goes from 0.5 to 1.8 in one week.

This applies not only to GPS load but also RPE (perceived exertion). MicroPulse calculates ACWR from both GPS acute/chronic load and RPE data to provide a complete picture.`,
      },
      {
        heading: "How coaches use ACWR in MicroPulse",
        body: `On the coach dashboard, ACWR for each player is shown with color codes: blue (< 0.8, low load), green (0.8\u20131.3, close to usual), yellow (1.3\u20131.5, elevated), red (> 1.5, high). Coaches can see trends over weeks and respond before load becomes excessive.

The system also automatically flags players with a high ratio and suggests reduced load or a recovery day. It is a prompt to the coach about a big load jump, not an injury forecast. This is especially useful during congested fixture periods where recovery time between matches is short.`,
      },
      {
        heading: "Key recommendations",
        body: "A common rule of thumb is to raise weekly load by no more than about 10% a week (Gabbett 2016). It is advice, not a proven injury threshold. Avoid big, sudden jumps: the 0.8\u20131.3 band is a useful guide to what is usual load for the player, not a safe zone. Build chronic load steadily. In a study of 53 rugby league players (Hulin et al. 2016), those with higher chronic load had fewer injuries when load rose moderately, but more when it spiked. Pay special attention to players returning from injury or breaks \u2014 they have lower chronic load and are more vulnerable.",
      },
      {
        heading: "References",
        body: `Gabbett, T. J. (2016). The training–injury prevention paradox: Should athletes be training smarter and harder? British Journal of Sports Medicine, 50(5), 273–280. https://doi.org/10.1136/bjsports-2015-095788

Gabbett, T. J., Hulin, B. T., Blanch, P., & Whiteley, R. (2016b). High training workloads alone do not cause sports injuries: How you get there is the real issue. British Journal of Sports Medicine, 50(8), 444–445. https://doi.org/10.1136/bjsports-2015-095567

Hulin, B. T., Gabbett, T. J., Lawson, D. W., Caputi, P., & Sampson, J. A. (2016). The acute:chronic workload ratio predicts injury: High chronic workload may decrease injury risk in elite rugby league players. British Journal of Sports Medicine, 50(4), 231–236. https://doi.org/10.1136/bjsports-2015-094817

Impellizzeri, F. M., Tenan, M. S., Kempton, T., Novak, A., & Coutts, A. J. (2020). Acute:chronic workload ratio: Conceptual issues and fundamental pitfalls. International Journal of Sports Physiology and Performance, 15(6), 907–913. https://doi.org/10.1123/ijspp.2019-0864

Note: References are formatted in APA 7th edition style; details verified against publisher and PubMed records.`,
      },
    ],
  },

  {
    slug: "ssg-design-thjalfun",
    date: "2026-04-02",
    readMin: 5,
    category: "thjalfunarfraedi",
    author: "MicroPulse",
    audience: "coaches",
    titleIS: "Small-Sided Games: Hvernig leikmannfj\u00f6ldi og vellirst\u00e6r\u00f0 breyta \u00e1laginu",
    titleEN: "Small-Sided Games: How Player Count and Pitch Size Change the Training Stimulus",
    summaryIS:
      "Small-sided games (SSG) eru kjarninn \u00ed n\u00fat\u00edma f\u00f3tbolta\u00fej\u00e1lfun. En hvernig breytir 3v3 \u00e1 litlum velli samanbori\u00f0 vi\u00f0 5v5 \u00e1 st\u00f3rum? H\u00e9r er ranns\u00f3knin \u00e1 bak vi\u00f0 drill-h\u00f6nnunina.",
    summaryEN:
      "Small-sided games (SSG) are the backbone of modern football training. But how does 3v3 on a small pitch compare to 5v5 on a large one? Here is the science behind drill design.",
    sectionsIS: [
      {
        heading: "Af hverju SSG?",
        body: `Small-sided games eru leikjatengd þjálfun þar sem leikmenn æfa í minni hópum á minna svæði. Þau eru vinsæl af því að þau sameina hlaup og boltavinnu í einni æfingu, og þjálfarinn getur stýrt álaginu með fáum breytum: fjölda leikmanna, vallarstærð, reglum og hvatningu (Hill-Haas o.fl. 2011).

Leikmaðurinn fær yfirleitt fleiri snertingar á boltann og lendir oftar í 1v1 stöðum en í 11v11 leik á sama tíma.`,
      },
      {
        heading: "Leikmannafjöldi og áhrif",
        body: `Færri leikmenn og stærra svæði á hvern leikmann hækka yfirleitt ákefðina (Hill-Haas o.fl. 2011). Í einni rannsókn á 20 áhugamönnum var 3v3 á stærri velli með hvatningu þjálfara um 91% af HRmax, en 6v6 á litlum velli án hvatningar um 84% (Rampinini o.fl. 2007). Fjöldi leikmanna, vallarstærð og hvatning þjálfara höfðu öll áhrif.

Flatarmál á hvern leikmann skiptir líka máli. Þegar svæðið í 5v5 var stækkað úr um 75 í um 275 m² á leikmann jukust hlaup, sprettir, hjartsláttartíðni og RPE (Casamichana & Castellano 2010). Á mjög litlu svæði verður leikurinn meira boltahald í þröngu rými, með minna hlaupi.`,
      },
      {
        heading: "Flatarmál á leikmann",
        body: `Kerfisbundin yfirferð Sarmento o.fl. (2018) sýndi að vallarstærð og leikmannafjöldi eru þær breytur sem mest hafa verið rannsakaðar til að stýra álagi í SSG. Bilið 75–150 m² á leikmann er vinnuregla MicroPulse, ekki tala úr rannsókn: undir um 75 m² minnkar hlaupálagið. Ef markmiðið er að ná hraðhlaupum og sprettum úr leik þarf mun stærra svæði, um 165–320 m² á leikmann eftir því hvort markmenn eru með (Riboli o.fl. 2020).

MicroPulse drill-vélsmiðja reiknar þetta sjálfvirkt: þú slærð inn leikmannafjölda og vallarstærð og kerfið gefur estimated %HRmax, hraðaprófíl og álagsflokk.`,
      },
      {
        heading: "Hagnýt ráð",
        body: "Vallarstærðirnar hér eru vinnudæmi MicroPulse, ekki úr rannsókn. Viltu meira hlaup og hærri hjartslátt? Fækkaðu leikmönnum og stækkaðu svæðið á hvern (3v3 á 40×30 m, um 200 m² á leikmann). Viltu meiri vinnu í þröngu rými og minna hlaup? Minnkaðu svæðið á hvern leikmann (5v5 á 30×20 m, um 60 m² á leikmann). Viltu nálgast hlaupin í leik? 6v6 á 50×35 m gefur um 145 m² á leikmann. Það nær heildarvegalengd leiks í leik án markmanna, en ekki hraðhlaupum og sprettum (Riboli o.fl. 2020). Notaðu MicroPulse SSG reiknivélina á drill flipanum til að sjá áhrif þessara breyta áður en þú hannar æfinguna.",
      },
      {
        heading: "Heimildir",
        body: `Casamichana, D., & Castellano, J. (2010). Time-motion, heart rate, perceptual and motor behaviour demands in small-sides soccer games: Effects of pitch size. Journal of Sports Sciences, 28(14), 1615–1623. https://doi.org/10.1080/02640414.2010.521168

Hill-Haas, S. V., Dawson, B., Impellizzeri, F. M., & Coutts, A. J. (2011). Physiology of small-sided games training in football: A systematic review. Sports Medicine, 41(3), 199–220. https://doi.org/10.2165/11539740-000000000-00000

Rampinini, E., Impellizzeri, F. M., Castagna, C., Abt, G., Chamari, K., Sassi, A., & Marcora, S. M. (2007). Factors influencing physiological responses to small-sided soccer games. Journal of Sports Sciences, 25(6), 659–666. https://doi.org/10.1080/02640410600811858

Riboli, A., Coratella, G., Rampichini, S., Cé, E., & Esposito, F. (2020). Area per player in small-sided games to replicate the external load and estimated physiological match demands in elite soccer players. PLOS ONE, 15(9), e0229194. https://doi.org/10.1371/journal.pone.0229194

Sarmento, H., Clemente, F. M., Harper, L. D., Costa, I. T. da, Owen, A., & Figueiredo, A. J. (2018). Small-sided games in soccer – a systematic review. International Journal of Performance Analysis in Sport, 18(5), 693–749. https://doi.org/10.1080/24748668.2018.1517288

Athugasemd: Heimildir eru settar fram í APA 7. útgáfu stíl; atriði voru sannreynd í gögnum útgefenda og PubMed.`,
      },
    ],
    sectionsEN: [
      {
        heading: "Why SSG?",
        body: `Small-sided games are game-based training where players train in smaller groups on reduced pitch sizes. They are popular because they combine running and ball work in one drill, and the coach can steer the load with a few levers: player number, pitch size, rules and encouragement (Hill-Haas et al. 2011).

Each player usually gets more touches on the ball and more 1v1 situations than in 11v11 play over the same time.`,
      },
      {
        heading: "Player count and its effects",
        body: `Fewer players and more area per player usually raise the intensity (Hill-Haas et al. 2011). In one study of 20 amateur players, 3v3 on a larger pitch with coach encouragement reached about 91% of HRmax, while 6v6 on a small pitch without encouragement reached about 84% (Rampinini et al. 2007). Player number, pitch size and coach encouragement each had an effect.

Area per player matters too. When the area in 5v5 was increased from about 75 to about 275 m² per player, running, sprints, heart rate and RPE all went up (Casamichana & Castellano 2010). On a very small area the game becomes more ball retention in tight space, with less running.`,
      },
      {
        heading: "Area per player",
        body: `A systematic review by Sarmento et al. (2018) found pitch area and player number to be the most-studied levers for changing the load of a small-sided game. The 75–150 m² per player band is MicroPulse's working rule, not a figure from a study: below about 75 m², running load drops. To reach match levels of high-intensity running and sprinting you need far more space, about 165–320 m² per player depending on whether goalkeepers play (Riboli et al. 2020).

The MicroPulse drill engine calculates this automatically: you enter player count and pitch size and the system gives you estimated %HRmax, speed profile, and load category.`,
      },
      {
        heading: "Practical tips",
        body: "The pitch sizes here are MicroPulse's worked examples, not from a study. Want more running and a higher heart rate? Use fewer players and more area per player (3v3 on 40×30 m, about 200 m² per player). Want more work in tight space and less running? Shrink the area per player (5v5 on 30×20 m, about 60 m² per player). Want to get close to match running? 6v6 on 50×35 m gives about 145 m² per player. In a game without goalkeepers that is enough space to reach match total distance, but not match high-intensity running or sprinting (Riboli et al. 2020). Use the MicroPulse SSG calculator on the drill tab to preview the effects of these variables before designing your session.",
      },
      {
        heading: "References",
        body: `Casamichana, D., & Castellano, J. (2010). Time-motion, heart rate, perceptual and motor behaviour demands in small-sides soccer games: Effects of pitch size. Journal of Sports Sciences, 28(14), 1615–1623. https://doi.org/10.1080/02640414.2010.521168

Hill-Haas, S. V., Dawson, B., Impellizzeri, F. M., & Coutts, A. J. (2011). Physiology of small-sided games training in football: A systematic review. Sports Medicine, 41(3), 199–220. https://doi.org/10.2165/11539740-000000000-00000

Rampinini, E., Impellizzeri, F. M., Castagna, C., Abt, G., Chamari, K., Sassi, A., & Marcora, S. M. (2007). Factors influencing physiological responses to small-sided soccer games. Journal of Sports Sciences, 25(6), 659–666. https://doi.org/10.1080/02640410600811858

Riboli, A., Coratella, G., Rampichini, S., Cé, E., & Esposito, F. (2020). Area per player in small-sided games to replicate the external load and estimated physiological match demands in elite soccer players. PLOS ONE, 15(9), e0229194. https://doi.org/10.1371/journal.pone.0229194

Sarmento, H., Clemente, F. M., Harper, L. D., Costa, I. T. da, Owen, A., & Figueiredo, A. J. (2018). Small-sided games in soccer – a systematic review. International Journal of Performance Analysis in Sport, 18(5), 693–749. https://doi.org/10.1080/24748668.2018.1517288

Note: References are formatted in APA 7th edition style; details verified against publisher records and PubMed.`,
      },
    ],
  },

  // ── 4. Indoor sports (basketball) ───────────────────────────────────────
  {
    slug: "innanhuss-ithrottir-micropulse",
    date: "2026-04-07",
    readMin: 5,
    category: "alagsstjornun",
    author: "MicroPulse",
    audience: "both",
    titleIS: "MicroPulse fyrir körfubolta: Hvað geta körfuboltalið nýtt í kerfinu?",
    titleEN: "MicroPulse for Basketball: What Can Basketball Teams Use?",
    summaryIS:
      "MicroPulse er ekki bara fyrir fótbolta. Körfuboltalið geta nýtt nánast alla eiginleika kerfisins með sértækum mælikvörðum sem henta innanhússíþróttum.",
    summaryEN:
      "MicroPulse is not just for football. Basketball teams can use nearly all system features with sport-specific metrics designed for indoor environments.",
    sectionsIS: [
      {
        heading: "Innanhúss vs utanhúss: Hvað breytist?",
        body: `Stærsti munurinn er GPS-mælikvarðarnir. Utanhúss (fótbolti) notar hraðasvið, sprettvegalengd og efnaskiptaafl (metabolic power). Innanhúss er GPS-merkið of veikt fyrir þessa mælikvarða, svo við notum í staðinn Player Load, IMA (Inertial Movement Analysis) og stefnubreytingar (COD, Changes of Direction).

Player Load er hröðunarbyggður mælikvarði sem virkar vel innanhúss. IMA-mælikvarðar greina hröðun, hraðaminnkun og stefnubreytingar sem eru lykilþættir í körfubolta. Þetta gefur þjálfurum gagnlega mynd af hreyfiálagi hvers leikmanns, jafnvel þótt GPS-merki sé ekki til staðar.`,
      },
      {
        heading: "Körfubolti í MicroPulse",
        body: `Körfuboltalið sjá: Player Load, PL/mín, IMA COD, IMA Accels/Decels og stökkfjölda. Hraði og vegalengd krefjast GPS eða staðsetningarkerfis innanhúss, svo ekki búast við þeim úr hreyfiskynjaranum einum. ACWR er reiknað út frá Player Load í stað heildarvegalengdar.

Algeng meiðslasvæði í körfubolta eru hné (verkur framan á hné), kálfi/hásin, mjóbak og mjöðm. Fix modules-kerfið sendir viðeigandi MET-æfingar þegar leikmaður merkir við þessi svæði.

SSG-reiknivélin á ekki við í körfubolta, en allir aðrir eiginleikar virka: check-in, RPE, FULL/REDUCED/RECOVERY, VALD kraftplata, VBT/GymAware og Adaptive Training Engine.`,
      },
      {
        heading: "Hvað er eins og hvað er ólíkt?",
        body: `Eins: Daglegt check-in, RPE, ACWR (út frá Player Load), FULL/REDUCED/RECOVERY, fix modules, VALD CMJ, VBT, Adaptive Training Engine og leikvikulotur (MD-/+).

Ólíkt: Fótbolti notar hraðasvið, sprettvegalengd og efnaskiptaálag (metabolic load score) sem eiga ekki við innanhúss. Körfubolti notar PL/mín, IMA-mælikvarða og stökkfjölda. SSG-reiknivélin er aðeins fyrir fótbolta.

Catapult innanhússtenging virkar fyrir körfubolta. Kinexon-tenging er í þróun.`,
      },
      {
        heading: "Heimildir",
        body: `Grunnheimildir fyrir hröðunarmælikvarðana sem greinin lýsir (Player Load og IMA):

Boyd, L. J., Ball, K., & Aughey, R. J. (2011). The reliability of MinimaxX accelerometers for measuring physical activity in Australian football. International Journal of Sports Physiology and Performance, 6(3), 311–321. https://doi.org/10.1123/ijspp.6.3.311

Barrett, S., Midgley, A. W., & Lovell, R. J. (2014). PlayerLoad™: Reliability, convergent validity, and influence of unit position during treadmill running. International Journal of Sports Physiology and Performance, 9(6), 945–952. https://doi.org/10.1123/ijspp.2013-0418

Athugasemd: Heimildir eru settar fram í APA 7. útgáfu stíl; atriði voru sannreynd í gögnum útgefenda og PubMed.`,
      },
    ],
    sectionsEN: [
      {
        heading: "Indoor vs outdoor: What changes?",
        body: `The biggest difference is GPS metrics. Outdoor (football) uses velocity bands, sprint distance and metabolic power. Indoor GPS signal is too weak for these metrics, so we use Player Load, IMA (Inertial Movement Analysis) and COD (Changes of Direction) instead.

Player Load is an acceleration-based metric that works well indoors. IMA metrics detect acceleration, deceleration and direction changes that are key in basketball. This gives coaches a useful picture of each player's movement load, even without GPS signal.`,
      },
      {
        heading: "Basketball in MicroPulse",
        body: `Basketball teams see: Player Load, PL/min, IMA COD, IMA Accels/Decels and Jump Count. Speed and distance need GPS or an indoor positioning system, so do not expect them from the movement sensor alone. ACWR is calculated from Player Load instead of total distance.

Common basketball injury areas are knee (anterior knee pain), calf/Achilles, lower back and hip. The fix modules system sends appropriate MET exercises when a player indicates soreness in these areas.

The SSG calculator does not apply to basketball, but all other features work: check-in, RPE, FULL/REDUCED/RECOVERY, VALD force plate, VBT/GymAware and Adaptive Training Engine.`,
      },
      {
        heading: "What is the same and what is different?",
        body: `Same: Daily check-in, RPE, ACWR (from Player Load), FULL/REDUCED/RECOVERY, fix modules, VALD CMJ, VBT, Adaptive Training Engine, match-week periodization (MD-/+).

Different: Football uses velocity bands, sprint distance and metabolic load score which do not apply indoors. Basketball uses PL/min, IMA metrics and jump count. The SSG drill calculator is football-only.

Catapult indoor integration works for basketball. Kinexon integration is in development.`,
      },
      {
        heading: "References",
        body: `Foundational references for the acceleration-based metrics this article describes (Player Load and IMA):

Boyd, L. J., Ball, K., & Aughey, R. J. (2011). The reliability of MinimaxX accelerometers for measuring physical activity in Australian football. International Journal of Sports Physiology and Performance, 6(3), 311–321. https://doi.org/10.1123/ijspp.6.3.311

Barrett, S., Midgley, A. W., & Lovell, R. J. (2014). PlayerLoad™: Reliability, convergent validity, and influence of unit position during treadmill running. International Journal of Sports Physiology and Performance, 9(6), 945–952. https://doi.org/10.1123/ijspp.2013-0418

Note: References are formatted in APA 7th edition style; details verified against publisher and PubMed records.`,
      },
    ],
  },
  {
    slug: "team-match-insight-hlaup-xg-urslit",
    date: "2026-08-05",
    readMin: 11,
    category: "thjalfunarfraedi",
    author: "MicroPulse",
    audience: "coaches",
    titleIS: "Team Match Insight: að tengja hlaupatölur, xG og úrslit",
    titleEN: "Team Match Insight: connecting running data, xG and results",
    summaryIS:
      "Ný greiningarsíða í MicroPulse les GPS- og IMA-hreyfingu á móti úrslitum leikja og Wyscout-tölfræði (xG). Hér er hvað hún gerir, hvað gögn liðs í efstu deild sýna — og hvers vegna hún segir aldrei að hlaup valdi sigri.",
    summaryEN:
      "A new analysis screen in MicroPulse reads GPS and IMA movement against match results and Wyscout stats (xG). Here is what it does, what a top-division team's own data shows — and why it never claims running causes winning.",
    sectionsIS: [
      {
        heading: "Af hverju Team Match Insight?",
        body: `Þjálfarateymi liðs í efstu deild spurði einfaldrar en djúprar spurningar: er munur á hlaupatölum í sigrum og töpum? Og ef svo er — tengist hann einhverju sem skiptir máli í leiknum sjálfum, eins og færum og marklíkindum (xG)?

Vandinn er að svarið liggur ekki í einum leik. Einn leikur er hávaði: liðið getur hlaupið mikið og tapað, hlaupið lítið og unnið. Team Match Insight safnar saman öllum leikjum tímabilsins, les GPS- og IMA-hreyfingu hvers leiks á móti úrslitum og Wyscout-tölfræði, og dregur fram mynstrin sem sjást fyrst þegar nógu margir leikir eru komnir saman. Þetta er lýsandi lag (descriptive) — það hjálpar þér að skilja hvernig liðið spilar, án þess að snerta daglegu ákvörðunina um hver er grænn, gulur eða rauður.`,
      },
      {
        heading: "Hvað síðan gerir",
        body: `Team Match Insight sameinar tvo gagnaheima sem venjulega búa hvor í sínu kerfi: líkamlegt álag (GPS/IMA úr Catapult) og leikframmistöðu (úrslit + Wyscout-tölfræði). Hún birtir fjögur lög:

Fyrri hálfleikur vs venjan. Hlaupatölur síðasta leiks bornar saman við eðlilegt viðmið liðsins — sást óvenjulegt fall eða toppur í fyrri hálfleik?

Sigrar vs töp. Hreyfimælikvarðar flokkaðir eftir úrslitum (W/D/L) með áhrifastærð (Cohen's d) fyrir hvern mælikvarða, svo þú sérð hvaða þættir eru raunverulega ólíkir en ekki bara örlítið frábrugðnir.

Fylgni við úrslit. Hver hreyfimælikvarði á móti úrslitastigi (sigur = 1, jafntefli = 0,5, tap = 0), raðað eftir styrk.

xG × hreyfing. Marklíkindi liðsins (xG með og xG á móti) á móti hreyfingu leiksins — þetta lag opnaðist þegar við bættum við niðurhalaðri Wyscout-tölfræði per leik, án nokkurs API.`,
      },
      {
        heading: "Hvað gögn liðsins sýna",
        body: `Yfir 20 leiki þessa tímabils (11 sigrar, 5 jafntefli, 4 töp) er munurinn á sigrum og töpum skýr — og hann liggur í vörninni.

Í sigrum gaf liðið frá sér að meðaltali 1,69 í xG; í töpum 2,84. Á sama tíma lækkaði sóknar-xG liðsins ekki í töpunum — það var í raun ögn hærra (2,15 í töpum á móti 1,79 í sigrum). Með öðrum orðum: liðið skapaði nóg í leikjunum sem það tapaði; það sem breyttist var hvað það gaf frá sér. Þetta er varnarleg saga, og það er nákvæmlega sú tegund innsæis sem hvorki markatafla né hlaupatölur einar og sér gefa þér.

En úrtakið er lítið — aðeins fjögur töp á tímabilinu — svo þetta er vísbending, ekki niðurstaða. Síðan merkir alltaf við þegar tölur byggja á fáum leikjum.

Síðan minnir líka á að úrslit og frammistaða eru ekki það sama. Liðið tapaði einum leik þrátt fyrir að búa til meira í xG (3,01 á móti 2,77), og vann annan þótt það væri undir í xG (2,83 á móti 3,59). Einn leikur getur logið; mynstur margra leikja gerir það síður.`,
      },
      {
        heading: "Fylgnigreining: hvað mælist með úrslitum?",
        body: `Við keyrðum Pearson-fylgni hvers mælikvarða á móti úrslitastigi (sigur = 1, jafntefli = 0,5, tap = 0) yfir leiki tímabilsins. Hér eru sterkustu tengslin.

Leiktölfræði (20 leikir):
• Mörk á móti — r = −0,60 (p < 0,01)
• xG á móti — r = −0,47 (p < 0,05)
• Skot á móti — r = −0,39
• xG-munur (fyrir − á móti) — r = +0,28
• xG (fyrir), skot, boltahald, sendingar — r ≈ 0

GPS / IMA (19 leikir með gögnum):
• IMA hraðaminnkun á mínútu — r = −0,55 (p < 0,05)
• IMA hröðun á mínútu — r = −0,42
• Player Load á mínútu — r = −0,23
• Heildarvegalengd á mínútu — r = −0,18
• Háhraðahlaup, sprettir og hámarkshraði — r ≈ 0

Tvennt sker sig úr. Í fyrsta lagi vörnin: mörk á móti og xG á móti eru sterkustu tengslin við úrslit — liðið tapar þegar það gefur frá sér, ekki þegar það skapar lítið. Í öðru lagi hemlun: meiri IMA hraðaminnkun (og hröðun) á mínútu tengist verri úrslitum — líklega vegna þess að lið sem er undir bremsar og eltir meira, sem er afleiðing þess að tapa fremur en orsök.

Það sem er athyglisvert er hvað mælist EKKI: háhraðahlaup, sprettir, sóknar-xG og boltahald hafa nánast enga fylgni við úrslit. Að hlaupa hraðar eða eiga boltann meira segir ekkert um hvort leikurinn vannst.

Fyrirvari: úrtakið er lítið — aðeins þrjú til fjögur töp með gögnum — svo þetta eru vísbendingar en ekki niðurstöður, og fylgni er ekki orsök. Enginn þessara mælikvarða veldur úrslitum; þeir mælast bara saman.`,
      },
      {
        heading: "Hreyfing á móti úrslitum",
        body: `Þegar hreyfimælikvarðar eru lesnir á móti úrslitum koma fram tengsl sem eru rökrétt en verða að skoðast varlega vegna lítils úrtaks. Í gögnum liðsins höfðu háhraðahlaup og sprettir nánast engin tengsl við úrslit, en fleiri hraðanir og hraðaminnkanir á mínútu fylgdu verri úrslitum. Kerfið reiknar Pearson-fylgni beint úr gögnunum og raðar mælikvörðunum eftir styrk, en það merkir alltaf við þegar úrtakið er of lítið til að treysta tölunni.

Mikilvægt: fylgni við season-xG (uppsafnað per leikmann) er veik — í kringum 0,3 — sem er einmitt það sem búast má við. Að hlaupa meira gerir þig ekki að betri markaskapara; þessir tveir hlutir mælast bara stundum saman. Team Match Insight sýnir þessa veiku fylgni heiðarlega frekar en að fela hana.`,
      },
      {
        heading: "Fylgni er ekki orsök",
        body: `Þetta er kjarninn í því hvernig síðan er hönnuð. Team Match Insight segir aldrei „hlauptu meira og þið vinnið". Hún sýnir samband (association), aldrei orsök og aldrei spá. Ástæðurnar eru þrjár.

Í fyrsta lagi getur þriðji þáttur skýrt bæði: lið sem er undir í leik hleypur oft meira á eftir boltanum, svo mikið hlaup getur verið afleiðing þess að tapa fremur en orsök þess að vinna. Í öðru lagi er úrtakið lítið — um tuttugu leikir — svo einstakir leikir toga fast í tölurnar. Í þriðja lagi er xG sjálft líkan með óvissu, ekki sannleikur.

Þess vegna birtir síðan áhrifastærðir og fylgnitölur með skýrri viðvörun um lítið úrtak, og heldur öllu í lýsandi laginu. Hún hjálpar þjálfara að spyrja betri spurninga — „af hverju gáfum við frá okkur svona mikið í þessum töpum?" — ekki að fá sjálfvirkt svar.`,
      },
      {
        heading: "Hvernig þetta passar við explainability-first",
        body: `Team Match Insight fylgir sömu reglu og allt annað í MicroPulse: eitt kerfi, einn dómur, sýnilegur alls staðar. Þessi síða er samhengislag — hún snertir aldrei readiness-litinn, daglegu ákvörðunina né þjálfunartillöguna. Grænn, gulur og rauður koma áfram úr persónulega viðmiðinu (hvernig dagurinn í dag ber saman við venjuna hjá hverjum leikmanni), ekki úr því hvort liðið vann síðasta leik.

Gögnin bera líka sitt eigið uppruna-merki: hreyfing kemur úr Catapult GPS/IMA, úrslit úr leikjaskránni og xG úr Wyscout-tölfræði sem er hlaðin niður per leik. Þú sérð hvaðan hver tala kemur og hversu fersk hún er. Það er allur tilgangurinn — að þjálfari geti lesið dóminn á sekúndum, séð ástæðuna á eftir, og grafið niður í tölurnar og heimildirnar þegar hann vill.`,
      },
      {
        heading: "Heimildir",
        body: `Impellizzeri, F. M., Marcora, S. M., & Coutts, A. J. (2019). Internal and external training load: 15 years on. International Journal of Sports Physiology and Performance, 14(2), 270–273. https://doi.org/10.1123/ijspp.2018-0935

Bradley, P. S., & Ade, J. D. (2018). Are current physical match performance metrics in elite soccer fit for purpose or is the adoption of an integrated approach needed? International Journal of Sports Physiology and Performance, 13(5), 656–664. https://doi.org/10.1123/ijspp.2017-0433

Gabbett, T. J. (2016). The training—injury prevention paradox: should athletes be training smarter and harder? British Journal of Sports Medicine, 50(5), 273–280. https://doi.org/10.1136/bjsports-2015-095788

Rathke, A. (2017). An examination of expected goals and shot efficiency in soccer. Journal of Human Sport and Exercise, 12(2proc), S514–S529. https://doi.org/10.14198/jhse.2017.12.Proc2.05

Athugasemd: Tölur um liðið eru reiknaðar úr Wyscout-liðstölfræði per leik (20 leikir á þessu tímabili, 2026) og innri GPS/IMA-gögnum kerfisins. Heimildir eru í APA 7. útgáfu stíl og voru sannreyndar í gögnum útgefenda.`,
      },
    ],
    sectionsEN: [
      {
        heading: "Why Team Match Insight?",
        body: `The coaching staff of a top-division team asked a simple but deep question: is there a difference in running data between wins and losses? And if so, does it connect to anything that matters in the game itself, like chances created and expected goals (xG)?

The catch is that the answer is not in any single match. One match is noise: a team can run a lot and lose, or run little and win. Team Match Insight gathers every match of the season, reads each match's GPS and IMA movement against the result and Wyscout stats, and surfaces the patterns that only appear once enough matches stack up. This is a descriptive layer — it helps you understand how the team plays, without ever touching the daily decision of who is green, amber or red.`,
      },
      {
        heading: "What the screen does",
        body: `Team Match Insight joins two data worlds that normally live in separate systems: physical load (GPS/IMA from Catapult) and match performance (results + Wyscout stats). It shows four layers:

First half vs the norm. Last match's running data compared to the team's normal baseline — was there an unusual drop or spike in the first half?

Wins vs losses. Movement metrics grouped by result (W/D/L) with an effect size (Cohen's d) per metric, so you see which factors are genuinely different rather than only slightly apart.

Correlation with results. Each movement metric against a result score (win = 1, draw = 0.5, loss = 0), ranked by strength.

xG × movement. The team's expected goals (xG for and xG against) against the match's movement — this layer opened up once we added downloaded per-match Wyscout stats, with no API.`,
      },
      {
        heading: "What the team's data shows",
        body: `Over this season's 20 matches (11 wins, 5 draws, 4 losses) the difference between wins and losses is clear — and it sits in defence.

In wins the team conceded 1.69 xG on average; in losses, 2.84. At the same time the team's own attacking xG did not drop in the losses — it was in fact slightly higher (2.15 in losses vs 1.79 in wins). In other words: the team created enough in the games it lost; what changed was what it gave up. This is a defensive story, and it is exactly the kind of insight neither the scoreline nor running data alone will give you.

But the sample is small — only four losses this season — so this is a signal, not a verdict. The screen always flags when a number rests on few matches.

The screen also reminds you that results and performance are not the same thing. The team lost one match despite creating more in xG (3.01 vs 2.77), and won another while being out-created on xG (2.83 vs 3.59). One match can lie; a pattern across many matches is far less likely to.`,
      },
      {
        heading: "Correlation analysis: what tracks with results?",
        body: `We ran a Pearson correlation of each metric against a result score (win = 1, draw = 0.5, loss = 0) across this season's matches. Here are the strongest relationships.

Match stats (20 matches):
• Goals conceded — r = −0.60 (p < 0.01)
• xG against — r = −0.47 (p < 0.05)
• Shots against — r = −0.39
• xG difference (for − against) — r = +0.28
• xG (for), shots, possession, passes — r ≈ 0

GPS / IMA (19 matches with data):
• IMA deceleration per minute — r = −0.55 (p < 0.05)
• IMA acceleration per minute — r = −0.42
• Player Load per minute — r = −0.23
• Total distance per minute — r = −0.18
• High-speed running, sprints and top speed — r ≈ 0

Two things stand out. First, defence: goals against and xG against are the strongest relationships with results — the team loses when it gives up chances, not when it creates few. Second, braking: more IMA deceleration (and acceleration) per minute tracks with worse results — most likely because a team that is behind brakes and chases more, which is a consequence of losing rather than a cause.

What is striking is what does NOT track: high-speed running, sprints, attacking xG and possession have almost no correlation with results. Running faster or holding the ball more says nothing about whether the match was won.

Caveat: the sample is small — only three to four losses with data — so these are signals, not verdicts, and correlation is not causation. None of these metrics causes results; they merely coincide.`,
      },
      {
        heading: "Movement against results",
        body: `When movement metrics are read against results, relationships appear that make sense but must be read carefully because of the small sample. In the team's data, high-speed running and sprints had almost no link with results, while more accelerations and decelerations per minute went with worse results. The system computes Pearson correlations directly from the data and ranks the metrics by strength, but it always flags when the sample is too small to trust the number.

Importantly: the correlation with season xG (accumulated per player) is weak — around 0.3 — which is exactly what you would expect. Running more does not make you a better chance-creator; the two things simply coincide sometimes. Team Match Insight shows that weak correlation honestly rather than hiding it.`,
      },
      {
        heading: "Correlation is not causation",
        body: `This is the heart of how the screen is designed. Team Match Insight never says "run more and you will win." It shows association, never causation and never prediction. There are three reasons.

First, a third factor can explain both: a team that is behind in a game often runs more chasing the ball, so high running can be a consequence of losing rather than a cause of winning. Second, the sample is small — around twenty matches — so individual games pull hard on the numbers. Third, xG itself is a model with uncertainty, not truth.

That is why the screen shows effect sizes and correlations with a clear small-sample caveat, and keeps everything in the descriptive layer. It helps a coach ask better questions — "why did we give up so much in those losses?" — not receive an automatic answer.`,
      },
      {
        heading: "How this fits explainability-first",
        body: `Team Match Insight follows the same rule as everything else in MicroPulse: one system, one verdict, visible everywhere. This screen is a context layer — it never touches the readiness colour, the daily decision, or the training recommendation. Green, amber and red still come from the personal norm (how today compares to each player's usual), not from whether the team won its last match.

The data also carries its own provenance: movement from Catapult GPS/IMA, results from the fixture list, and xG from Wyscout stats downloaded per match. You can see where every number comes from and how fresh it is. That is the whole point — a coach reads the verdict in seconds, sees the reason underneath, and drills into the numbers and the research whenever they want.`,
      },
      {
        heading: "References",
        body: `Impellizzeri, F. M., Marcora, S. M., & Coutts, A. J. (2019). Internal and external training load: 15 years on. International Journal of Sports Physiology and Performance, 14(2), 270–273. https://doi.org/10.1123/ijspp.2018-0935

Bradley, P. S., & Ade, J. D. (2018). Are current physical match performance metrics in elite soccer fit for purpose or is the adoption of an integrated approach needed? International Journal of Sports Physiology and Performance, 13(5), 656–664. https://doi.org/10.1123/ijspp.2017-0433

Gabbett, T. J. (2016). The training—injury prevention paradox: should athletes be training smarter and harder? British Journal of Sports Medicine, 50(5), 273–280. https://doi.org/10.1136/bjsports-2015-095788

Rathke, A. (2017). An examination of expected goals and shot efficiency in soccer. Journal of Human Sport and Exercise, 12(2proc), S514–S529. https://doi.org/10.14198/jhse.2017.12.Proc2.05

Note: The team's figures are computed from per-match Wyscout team stats (this season's 20 matches, 2026) and the system's internal GPS/IMA data. References are formatted in APA 7th edition style and were verified against publisher records.`,
      },
    ],
  },
  {
    slug: "team-match-insight-heildarleidbeining",
    date: "2026-08-06",
    readMin: 12,
    category: "thjalfunarfraedi",
    author: "MicroPulse",
    audience: "coaches",
    titleIS: "Team Match Insight útskýrt: leikgreining fyrir liðið, frá A til Ö",
    titleEN: "Team Match Insight explained: whole-team match analysis, end to end",
    summaryIS: `Ítarleg leiðbeining fyrir þjálfara um hvað Team Match Insight sýnir, hvaðan gögnin koma (Wyscout General, Defending og Indexes auk GPS/IMA), hvernig á að lesa spjöldin, hvernig gögnin komast inn án þess að yfirskrifa — og hvað er næst.`,
    summaryEN: `A detailed guide for coaches on what Team Match Insight shows, where the data comes from (Wyscout General, Defending and Indexes plus GPS/IMA), how to read each panel, how data gets in without overwriting — and what comes next.`,
    sectionsIS: [
      {
        heading: `Hvað er Team Match Insight?`,
        body: `Flest félög eiga gögnin nú þegar en nýta þau illa: leiktölfræðin býr í Wyscout, líkamlegu gögnin í Catapult, og úrslitin í hausnum á þjálfaranum. Team Match Insight sameinar þessa þrjá heima á einni síðu og svarar spurningunni sem þjálfarar spyrja í raun: hvernig tengist það, hvernig liðið spilar, því hvort það vinnur?

Lykilatriðið er að svarið liggur aldrei í einum leik. Einn leikur er suð — lið getur hlaupið mikið og tapað, eða spilað illa og unnið. Team Match Insight safnar öllum leikjum tímabilsins, les hvern leik saman við úrslitin, og dregur fram mynstrin sem birtast fyrst þegar nógu margir leikir hlaðast upp. Þetta er lýsandi samhengislag — það hjálpar þér að skilja hvernig liðið spilar, án þess að snerta daglegu ákvörðunina um hver er grænn, gulur eða rauður.`,
      },
      {
        heading: `Gögnin: General, Defending og Indexes — plús GPS/IMA`,
        body: `Team Match Insight byggir á þremur Wyscout-útflutningum (Team → Stats, með „Show opponents" á, einn per DISPLAY-forstillingu) og hreyfigögnum úr Catapult:

General — kjarninn, og eina nauðsynlega skráin. Hún gefur mörk, xG, skot (og á rammann), sendingar (og nákvæmni), boltahald, návígi unnin, og tapaða/endurheimta bolta eftir vallarsvæði. Út frá henni fæst líka xG á móti, skot á móti og mörk á móti (því andstæðingurinn er með).

Defending — bætir við varnarnávígjum unnum (%), sem sýnir hvort liðið vinnur einvígin sín mann-á-mann.

Indexes — bætir við PPDA (passes allowed per defensive action; lægra = ákafari pressa) auk stíl-vísitalna eins og leikhraða, sendinga á sókn og langsendingahlutfalls.

Ofan á þetta leggst hreyfingin: GPS og IMA úr Catapult (hlaup, sprettir, háhraðahlaup, hröðun/hraðaminnkun), sem streymir sjálfkrafa inn. Úrslitin sjálf koma úr leikjadagatalinu. Þannig fær hver leikur bæði taktíska og líkamlega hlið, með sinni eigin upprunavottun.`,
      },
      {
        heading: `Spjöldin fjögur`,
        body: `Síðan lest ofan frá og niður, hvert spjald með einnar línu samantekt og „Hvernig á að lesa þetta" hnappi.

Lesturinn — sjálfvirk, mannamáls-samantekt á tímabilinu til þessa (fyrirsögn auk nokkurra staðreynda), merkt sem sjálfvirkt myndað. Byggð á þínum gögnum með reglum, ekki ágiskun.

Fyrri vs seinni hálfleikur (síðasti leikur) — fyrir nýjasta leikinn, hvernig hver hreyfimælikvarði breyttist milli hálfleikja, á mínútu, með sundurliðun per leikmann. Grænt = hélt sér, gult = dvínaði. Sýnir þreytu og hvernig liðið stendur seinni hálfleikinn.

Sigrar vs töp — í tveimur hlutum. Annars vegar hreyfingin (GPS/IMA) í sigrum á móti töpum, hins vegar leiktölfræðin (xG, xG á móti, skot, boltahald, PPDA, návígi) — hvor með áhrifastærðar-merki sem sýnir hvaða mælikvarðar skilja liðin raunverulega að, og töflu leik fyrir leik. Þetta er kjarninn: hvað einkennir leikina sem þið vinnið á móti þeim sem þið tapið.

Hvað fylgir úrslitunum? — fylgni milli hreyfingar, leiktölfræði og úrslita, með heiðarlegum viðvörunum þegar úrtakið er of lítið til að marka.`,
      },
      {
        heading: `Mannamál og útskýranleiki`,
        body: `Síðan er hönnuð fyrir þjálfara, ekki greinendur. Hvert spjald fylgir sömu lagskiptu lesningu: einnar línu niðurstaða efst, svo 2–3 einfaldar staðreyndir („af hverju"), og loks hráu töflurnar á bak við „Sýna nánar". Sport-vísindahugtök (PPDA, xG, IMA, áhrifastærð) búa á bak við skýringar, ekki í forgrunni.

Allt er tvítyngt (enska/íslenska). Þar sem kerfið notar sjálfvirka samantekt er hún merkt sem slík og vísar í undirliggjandi tölur. Og þegar úrtakið er lítið — færri en um tíu leikir, eða færri en þrír sigrar og þrjú töp — segir síðan það hreint út og biður þig að lesa sterk-útlítandi tengsl sem bráðabirgða. Heiðarleiki um óvissu er hluti af vörunni.`,
      },
      {
        heading: `Hvernig gögnin komast inn (án þess að yfirskrifa)`,
        body: `Leiktölfræðin er hlaðin upp beint á síðunni: opnaðu „Import Wyscout stats", slepptu General-skránni inn (og Indexes/Defending ef þú vilt), forskoðaðu — sem sýnir nákvæmlega hvað breytist án þess að vista — og flyttu inn. Leikir eru paraðir eftir dagsetningu, svo endurinnflutningur uppfærir leiki sem eru til og bætir nýjum við, aldrei tvítekning. Þú mátt flytja inn allt tímabilið eða bara nýju leikina.

Hreyfigögnin (Catapult) streyma inn sjálfkrafa gegnum OpenField-tenginguna — ekkert að hlaða upp þar. Og til að kerfið geti skilið sigra frá töpum skaltu skrá úrslit hvers leiks í leikjadagatalinu (annars eru þau ráðin út frá Wyscout-mörkunum).`,
      },
      {
        heading: `Hvað þetta er EKKI`,
        body: `Team Match Insight fylgir sömu reglu og allt annað í MicroPulse: eitt kerfi, einn dómur, sýnilegur alls staðar. Þessi síða er samhengislag — hún snertir aldrei readiness-litinn, daglegu ákvörðunina né þjálfunartillöguna. Grænn, gulur og rauður koma áfram úr persónulega viðmiðinu (hvernig dagurinn í dag ber saman við venjuna hjá hverjum leikmanni), ekki úr því hvort liðið vann síðasta leik.

Hún sýnir líka samband, aldrei orsök og aldrei spá. „Meira hlaup" gerir þig ekki að betra liði; mælikvarðar mælast bara stundum saman. Síðan sýnir þessi tengsl heiðarlega frekar en að selja þau sem uppskrift.`,
      },
      {
        heading: `Hvað er næst: passing og attacking`,
        body: `Í dag les kerfið þrjár Wyscout-forstillingar — General, Defending og Indexes. Uppbyggingin er hins vegar óháð forstillingu: hún þekkir sjálfkrafa hvaða skrá gefur hvað, svo það er beint framhald að bæta við tveimur til viðbótar.

Passing myndi dýpka sóknarmyndina mest: framsendingar, sendingar í teig og á lokaþriðjung, framsæknar sendingar, fyrirgjafir og línubrjótandi „smart passes" — það er, hvernig liðið byggir upp og brýtur sér leið, ekki bara hversu mikið xG það skapar. Attacking bætir við nærveru í teig, tegundum sókna (uppbygging, skyndisóknir, fastar sendingar) og sóknarnávígjum.

Bæði eru per-leik og með andstæðinginn, svo þau myndu falla beint inn í „sigrar vs töp" og fylgni-spjöldin án nýrrar hönnunar. Niðurstaðan: enn ríkari lesning á því hvernig liðið sækir — hvort sigrarnir snúast um að skapa meira, brjóta línur oftar, eða komast oftar í teiginn.`,
      },
    ],
    sectionsEN: [
      {
        heading: `What is Team Match Insight?`,
        body: `Most clubs already own the data but use it poorly: the match stats live in Wyscout, the physical data in Catapult, and the results in the coach's head. Team Match Insight brings these three worlds onto one page and answers the question coaches actually ask: how does the way we play connect to whether we win?

The key is that the answer is never in a single match. One match is noise — a team can run a lot and lose, or play poorly and win. Team Match Insight gathers every match of the season, reads each one against the result, and surfaces the patterns that only appear once enough matches stack up. It is a descriptive context layer — it helps you understand how the team plays, without ever touching the daily decision of who is green, amber or red.`,
      },
      {
        heading: `The data: General, Defending and Indexes — plus GPS/IMA`,
        body: `Team Match Insight is built on three Wyscout exports (Team → Stats, with "Show opponents" ON, one per DISPLAY preset) and movement from Catapult:

General — the core, and the only required file. It gives goals, xG, shots (and on target), passes (and accuracy), possession, duels won, and losses/recoveries by pitch zone. Because the opponent is included, it also yields xG against, shots against and goals against.

Defending — adds defensive duels won (%), showing whether the team wins its one-on-one battles.

Indexes — adds PPDA (passes allowed per defensive action; lower = more intense pressing) plus style indices like match tempo, passes per possession and long-pass share.

On top of this sits movement: GPS and IMA from Catapult (running, sprints, high-speed running, accelerations/decelerations), which syncs automatically. The results themselves come from the fixture list. So every match carries both a tactical and a physical side, each with its own provenance.`,
      },
      {
        heading: `The four panels`,
        body: `The page reads top to bottom, each panel with a one-line summary and a "How to read this" button.

The read — an auto-generated, plain-language summary of the season so far (a headline plus a few facts), labelled as auto-generated. Built from your data by rules, not guesswork.

First half vs second half (last match) — for your most recent game, how each movement metric changed between halves, per minute, with a per-player breakdown. Green = held up, amber = faded. Shows fatigue and how the team holds up after the break.

Wins vs losses — in two parts. First the movement (GPS/IMA) in wins versus losses, then the match stats (xG, xG against, shots, possession, PPDA, duels) — each with an effect-size chip showing which metrics actually separate the two, plus a match-by-match table. This is the heart of it: what characterises the games you win versus the ones you lose.

What tracks the result? — correlations between movement, match stats and results, with honest warnings whenever the sample is too small to read into.`,
      },
      {
        heading: `Plain language and explainability`,
        body: `The page is designed for coaches, not analysts. Every panel follows the same layered read: a one-line verdict at the top, then 2–3 plain facts (the "why"), and finally the raw tables behind a "Show details" toggle. Sport-science terms (PPDA, xG, IMA, effect size) live behind explainers, never in the foreground.

Everything is bilingual (English/Icelandic). Where the system uses an auto-generated summary it is labelled as such and cites the underlying numbers. And when the sample is small — fewer than about ten matches, or fewer than three wins and three losses — the page says so and asks you to treat strong-looking links as tentative. Honesty about uncertainty is part of the product.`,
      },
      {
        heading: `How the data gets in (without overwriting)`,
        body: `Match stats are uploaded right on the page: open "Import Wyscout stats", drop in the General file (and Indexes/Defending if you want), Preview — which shows exactly what will change without saving — then Import. Matches are matched by date, so re-importing updates the matches already saved and adds new ones, never duplicating. You can import the whole season or just the new matches.

Movement (Catapult) syncs automatically through the OpenField connection — nothing to upload there. And so the system can tell wins from losses, enter each match result on the fixtures page (otherwise results are inferred from the Wyscout goals).`,
      },
      {
        heading: `What it is not`,
        body: `Team Match Insight follows the same rule as everything else in MicroPulse: one system, one verdict, visible everywhere. This page is a context layer — it never touches the readiness colour, the daily decision, or the training recommendation. Green, amber and red still come from the personal norm (how today compares to each player's usual), not from whether the team won its last match.

It also shows association, never causation and never prediction. "Run more" does not make you a better team; metrics simply coincide sometimes. The page shows those links honestly rather than selling them as a recipe.`,
      },
      {
        heading: `What's next: passing and attacking`,
        body: `Today the system reads three Wyscout presets — General, Defending and Indexes. But the architecture is preset-agnostic: it detects automatically which file supplies what, so adding two more is a direct extension.

Passing would deepen the attacking picture most: forward passes, passes to the final third and into the box, progressive passes, crosses and line-breaking "smart passes" — that is, how the team builds up and breaks through, not just how much xG it creates. Attacking adds box presence, attack types (build-up, counters, set pieces) and offensive duels.

Both are per match and include the opponent, so they would slot straight into the wins-vs-losses and correlation panels with no new design. The result: an even richer read of how the team attacks — whether the wins are about creating more, breaking lines more often, or getting into the box more.`,
      },
    ],
  },
  {
    slug: "endurheimt-taugakerfid",
    date: "2026-09-04",
    readMin: 10,
    category: "thjalfunarfraedi",
    author: "MicroPulse",
    audience: "coaches",
    titleIS: `Gleymda hlið endurheimtar: taugakerfið, ekki bara vöðvarnir`,
    titleEN: `The forgotten side of recovery: your athletes' nervous system, not just their muscles`,
    summaryIS: `Endurheimt eftir leik er yfirleitt römmuð í kringum vöðvaskemmd, glýkógen, næringu og svefn. Þessir hlutir skipta gríðarlegu máli. En þeir eru ekki öll sagan. Fótboltaleikur breytir líka tauga-drifi og sjálfvirkri stjórnun — og sumar þær breytingar geta varað fram á næsta dag. Að skilja það krefst þess ekki að meðhöndla taugakerfið sem eitthvað dularfullt. Það þýðir einfaldlega að viðurkenna að endurheimt er heildar-kerfis ferli.`,
    summaryEN: `Recovery after a match is usually framed around muscle damage, glycogen, nutrition and sleep. Those things matter enormously. But they are not the whole story. A football match also alters neural drive and autonomic regulation — and some of those changes can persist into the following day. Understanding that does not require treating the nervous system as something mysterious. It simply means recognising that recovery is a whole-system process.`,
    sectionsIS: [
      {
        heading: `Endurheimt er meira en að gera við vöðva`,
        body: `Spurðu þjálfara hvernig leikmaður eigi að jafna sig eftir leik og svarið er yfirleitt kunnuglegt: fylla á kolvetni, fá nóg prótein, vökva, sofa, stýra harðsperrum og stjórna næsta æfingaálagi. Það er góð iðkun. En það getur skapað of vöðvamiðaða sýn á þreytu.

Leikmaður endar ekki 90 mínútur einungis með tæmt glýkógen og skaddaðar vöðvatrefjar. Taugakerfið hefur líka eytt leiknum í að samhæfa kraft, hreyfingu, jafnvægi, skynjun og ákvarðanatöku samfellt á meðan það stýrir hjarta- og öndunarsvörun við áreynslu. Og það sem meira er, rannsóknir í fótbolta sýna að sumir þættir taugavöðva-virkni fara ekki strax í fyrra horf þegar leik lýkur.

Rannsóknir með raf- og segulörvun hafa sýnt fram á skerðingu bæði á samdráttargetu vöðva og á sjálfráðri virkjun (voluntary activation) eftir leik. Með öðrum orðum getur þreyta eftir leik haft bæði jaðar- og miðlæga þætti. Hjá keppnisfótboltamönnum hefur skerðing á sjálfráðri virkjun mælst strax eftir leik og getur verið enn greinanleg daginn eftir. Eftir rannsókn og mælingu getur full taugavöðva-endurheimt tekið 48 klukkustundir eða lengur.

Það þýðir ekki að heilinn sé "brenndur" eða að taugakerfið hafi klárað orkuna. Það þýðir eitthvað nákvæmara: geta leikmannsins til að virkja vöðva sjálfráða getur tímabundið verið skert samhliða þreytu í vöðvanum sjálfum. Sá greinarmunur skiptir máli fyrir endurheimt.`,
      },
      {
        heading: `Þreyta verður bæði neðar og ofar í keðjunni`,
        body: `Kraftframleiðsla byggir á heilli keðju. Heilinn myndar hreyfiboð. Boðið ferðast um niðurstígandi taugabrautir til hreyfitaugafrumna í mænu. Hreyfieiningar eru virkjaðar. Vöðvatrefjar eru virkjaðar. Loks framleiðir vöðvinn kraft. Þreyta getur komið fram á nokkrum stöðum í þeirri keðju.

Í vöðvanum breyta endurteknar háákafar aðgerðir örvunar-samdráttar ferlum og draga úr getu vöðvans til að framleiða kraft. Þetta er yfirleitt kallað jaðarþreyta. En kraftur getur líka fallið vegna þess að taugakerfið virkjar ekki að fullu þann vöðva sem er til staðar. Það er einn þáttur miðlægrar þreytu. Fótbolti virðist framleiða hvort tveggja.

Þetta er mikilvægt því harðsperrur einar og sér segja okkur ekki hversu endurheimtur leikmaður er. Leikmaður getur haft tiltölulega litlar harðsperrur en sýnt samt skerta sjálfráða virkjun eða skert stökk og spretti. Sömuleiðis á ekki að einfalda miðlæga þreytu niður í þá hugmynd að hreyfibörkurinn verði einfaldlega "síður örvanlegur." Lífeðlisfræðin er flóknari. Til dæmis hafa rannsóknir eftir keppnisfótbolta fundið skerta sjálfráða virkjun án samsvarandi breytinga á mældri barkar-mænu örvanleika eða skammbils-innanbarkar hömlun.

Svo verjanlegasta niðurstaðan er ekki að ein tiltekin taugabraut "slokkni." Hún er sú að geta taugakerfisins til að drífa vöðvann að fullu geti tímabundið verið skert eftir krefjandi áreynslu, og undirliggjandi ferlar dreifast yfir mörg lög taugavöðva-kerfisins.`,
      },
      {
        heading: `Vöðvinn talar til baka við taugakerfið`,
        body: `Einn mikilvægur hluti þessa kerfis er skynendurgjöf frá vinnandi vöðva. Group III og IV vöðva-afferentar bregðast við vélrænum og lífefnafræðilegum aðstæðum innan virks beinagrindarvöðva. Í krefjandi áreynslu leggur endurgjöf þeirra sitt af mörkum til hjarta- og öndunarstjórnunar og hefur líka áhrif á miðlægt hreyfidrif.

Þessi endurgjöf er ekki einfaldlega "þreytu-viðvörun." Hún gegnir mikilvægu stýrihlutverki. Með því að hjálpa til við að stilla öndun, blóðrás og hreyfiúttak stuðla þessar afferentar að því að viðhalda súrefnisflutningi en takmarka óhóflega jaðar-truflun. Á sama tíma sýna tilraunir að group III/IV afferent endurgjöf getur haldið aftur af miðlægu hreyfidrifi í erfiðri áreynslu.

Útkoman er mikilvægt hugtak fyrir þjálfara: þreyta er ekki einfaldlega vöðvi sem nær ekki að framleiða kraft. Hún er samspil vöðvans, skynendurgjafar og miðtaugakerfisins.

Það sem við ættum að forðast er að teygja þennan vélbúnað of langt. Laktat og aðrar áreynslu-aukaafurðir sitja ekki einfaldlega í vöðvanum í einn eða tvo daga og halda taugakerfinu bældu. Ferlarnir sem bera ábyrgð á langvinnri þreytu eftir leik eru flóknari og geta falið í sér vöðvaskemmd, breytta samdráttargetu, bólgusvörun, skynræna þreytu og breytingar á sjálfráðri tauga-virkjun. Það er ekkert eitt "þreytu-efni" sem skýrir endurheimtar-tímalínuna.`,
      },
      {
        heading: `Og svo er það sjálfvirka taugakerfið`,
        body: `Seinni tauga-þátturinn í endurheimt er ólíkur sjálfráðu hreyfidrifi. Sjálfvirka taugakerfið (ANS) stýrir ferlum á borð við hjartslátt, æðaspennu og þætti hjarta- og æðastjórnunar án meðvitaðrar áreynslu.

Í áreynslu breytist sjálfvirk stjórnun verulega. Parasympatísk áhrif á hjartað eru dregin til baka og sympatísk virkni eykst eftir því sem ákefð eykst. Hjartsláttur og hjartaútfall aukast, blóðflæði er endurdreift og hjarta- og æðakerfið styður efnaskiptakröfur vinnandi vöðva. Þegar áreynslu lýkur byrja þessi ferli að færast aftur í átt að hvíldarstjórnun. En þau endurstillast ekki samstundis.

Parasympatísk endurvirkjun hjartans og sympatísk afturköllun gerast smám saman í endurheimt, og tímarásin er breytileg eftir ákefð, þjálfunarástandi, umhverfisaðstæðum og einstaklingnum. Yfirlit Stanley og félaga (2013) gefur gróf tímamörk fyrir hjartað: allt að 24 klst eftir létta þolæfingu, 24–48 klst eftir þröskuldsæfingu og að minnsta kosti 48 klst eftir æfingu á hárri ákefð. Þar kemur líka fram að þessi klukka fylgir ekki endurheimt vöðvanna. Það gefur okkur aðra gagnlega leið til að hugsa um endurheimt eftir leik. Leikmaðurinn er kannski hættur að hlaupa, en lífeðlisfræðilega umskiptin frá keppni yfir í hvíld eiga sér enn stað. Og eftir kvöldleik skipta þessi umskipti máli því næsta stóra endurheimtar-tækifærið er svefn.`,
      },
      {
        heading: `Endurheimt er ekki bara "sympatískt af, parasympatískt á"`,
        body: `Það er freistandi að lýsa sjálfvirka taugakerfinu sem tveggja-stöðu rofa: sympatískt = streita, parasympatískt = endurheimt. Það er gagnleg einföldun, en ekki bókstaflega hvernig kerfið starfar. Sympatíska og parasympatíska greinin geta breyst óháð hvor annarri, og sjálfvirk stjórnun er ólík milli líffæra og aðstæðna.

Svo markmiðið eftir keppni er ekki að "slökkva á sympatíska taugakerfinu." Nákvæmara markmið er að skapa aðstæður sem leyfa leikmanninum að fara úr keppni yfir í hvíld: lækka óþarfa örvun, endurheimta eðlilega hjarta- og æðastjórnun, fylla á eldsneyti og vökva, og búa sig undir góðan svefn. Það er þar sem viljandi nedur-stilling getur haft hagnýtt gildi.`,
      },
      {
        heading: `Eitt inngrip hefur sérstaklega góðar sannanir: hæg öndun`,
        body: `Öndun er óvenjuleg því hún situr á mótum sjálfráðrar hegðunar og sjálfvirkrar stjórnunar. Við öndum ósjálfrátt, en getum líka breytt öndunartíðni og -mynstri meðvitað. Það gerir öndun að einföldu tæki til að hafa áhrif á hjarta- og æða sjálfvirka stjórnun.

Kerfisbundnar yfirlits- og safngreiningar sýna að hæg sjálfráð öndun eykur vagal-miðlaðan hjartsláttarbreytileika, bæði á meðan andað er og, að einhverju leyti, eftir öndunar-lotur. Fyrir íþróttafólk sem er enn mjög örvað eftir keppni er nokkurra mínútna þægileg hæg öndun því skynsamleg, ódýr og áhættulítil endurheimtar-aðferð.

Markmiðið er ekki að hámarka eitthvert handahófskennt innöndunar-útöndunar hlutfall. Neföndun sjálf er heldur ekki lykilvélbúnaðurinn. Mikilvægu eiginleikarnir eru að öndun verði hæg, þægileg og áreynslulaus, sem leyfir öndunartíðni og örvun að lækka. Aðeins lengri þægileg útöndun getur gagnast sumum, en það er lítil ástæða til að gera þetta að enn einu frammistöðuprófi. Ef leikmaður er að streða við að anda "rétt" hefur inngripið líklega misst marks.`,
      },
      {
        heading: `Staða getur hjálpað — en haltu skýringunni einfaldri`,
        body: `Leikmaðurinn getur andað hægt liggjandi eða í annarri þægilegri studdri stöðu. Baklega með studda fætur getur verið sérstaklega þægileg eftir leik því hún fjarlægir kröfuna um að viðhalda standandi stöðu-virkni og gefur leikmanninum tækifæri til að setjast líkamlega.

En við ættum að fara varlega í að fullyrða að tiltekin staða "slökkvi" taugafræðilega á ákveðnum réttivöðvum eða endurstilli tiltekna taugabraut. Slík nákvæmni er ekki studd sterkum sönnunum sem stendur. Hagnýta meginreglan er einfaldari: draga úr óþarfa líkamlegri og sálrænni kröfu á meðan andað er nógu hægt til að greiða fyrir umskiptum í hvíld. Það er gagnlegt án þess að krefjast flókinnar taugafræðilegrar skýringar.`,
      },
      {
        heading: `En hvað með jafnvægiskerfið?`,
        body: `Fótbolti gerir umtalsverðar kröfur til jafnvægis- og skynhreyfikerfa. Leikmenn hraða og hemla ítrekað, snúa hausnum, elta hluti á hreyfingu, stökkva, lenda, rekast á og skipta snöggt um stefnu á meðan þeir samþætta sjón-, jafnvægis- og stöðuskyn. Við vitum líka úr grunn-lífeðlisfræði að jafnvægisbrautir hafa áhrif á stöðustjórnun og víxlverka við sjálfvirka hjarta- og æðastjórnun. Það gerir jafnvægiskerfið að áhugaverðu sviði fyrir endurheimtar-rannsóknir.

En mikilvægur greinarmunur er nauðsynlegur. Það eru ófullnægjandi beinar sannanir sem stendur til að segja að fótbolti framleiði reglulega viðvarandi ástand "vestibulospinal yfirkeyrslu" eftir leiki, eða að slíkt ástand skýri stífleika í aftanverðri keðju, sympatíska örvun eða svefnvanda eftir leik. Þetta eru trúverðugar tilgátur, ekki staðfestar staðreyndir.

Af sömu ástæðu ætti ekki að kynna mildar augnhreyfingar, hausahreyfingar eða samleitni-æfingar sem sannaðar aðferðir til að endurheimta sjálfvirkt jafnvægi eftir leik. Þær geta gagnast einstökum leikmönnum, og stýrð skynhreyfi-vinna er notuð í tilteknu endurhæfingar-samhengi, en það er annað en að sýna fram á að þessar æfingar hraði endurheimt hjá heilbrigðum fótboltamönnum eftir keppni.

Þessi greinarmunur skiptir máli. Góð hagnýt iðkun má innihalda áhættulitlar hugmyndir sem hafa ekki enn verið prófaðar ítarlega. En þjálfarar ættu að vita hvar sönnunin endar og tilgátan byrjar.`,
      },
      {
        heading: `HRV gefur okkur glugga — ekki heildarmyndina`,
        body: `Hjartsláttarbreytileiki (HRV) er eitt mögulega gagnlegt tæki til að fylgjast með sjálfvirku hlið endurheimtar. HRV lýsir breytileika í tímabilum milli hjartslátta í röð. Ákveðnar hvíldar-HRV mælingar — sérstaklega vagal-miðlaðar vísitölur eins og RMSSD — gefa upplýsingar um sjálfvirka mótun hjartans. Það gerir HRV gagnlegt þegar því er safnað samkvæmt og túlkað rétt.

En HRV mælir ekki "taugakerfis-endurheimt" í heild. Það getur ekki sagt okkur beint hvort hreyfibörkurinn hafi jafnað sig, hvort sjálfráð virkjun sé komin í eðlilegt horf eða hvort tiltekin niðurstígandi hreyfibraut sé þreytt. Það skilst betur sem einn hluti endurheimtar-þrautarinnar.

Og einstaklings-samhengi skiptir gríðarlegu máli. HRV er breytilegt eftir álagi, svefni, veikindum, sálrænni streitu, áfengi, vökvun, mæliaðstæðum og mörgum öðrum þáttum. Þess vegna ætti ein HRV-mæling sjaldan að ráða þjálfunarákvörðun. Gagnlega merkið er yfirleitt þróun leikmannsins miðað við hans eigin eðlilega svið, safnað við sæmilega staðlaðar aðstæður og túlkað samhliða öðrum upplýsingum. Hvíldarpúls, upplifð þreyta, svefngæði, harðsperrur og einfaldar frammistöðumælingar geta allt bætt við samhengi. Markmiðið er ekki að finna eina fullkomna endurheimtar-tölu. Það er að sameina nokkur ófullkomin merki skynsamlega.`,
      },
      {
        heading: `Svo hvað eiga íþróttamenn í raun að gera eftir leik?`,
        body: `Sterkasta endurheimtar-prógrammið er furðu óglæsilegt: endurheimta kolvetnaframboð, fá nóg prótein, fylla á vökva og söltuppbót eftir þörf, forgangsraða svefni, og stýra næsta æfingaálagi. Þessi inngrip ættu að vera grunnurinn.

En samhliða þeim eru skynsamleg rök fyrir því að skapa viljandi umskiptatímabil milli keppni og hvíldar. Eftir að bráðustu skyldum eftir leik er lokið gæti það þýtt fimm til tíu mínútur í þægilegri stöðu með hægri, afslappaðri öndun, minni áreiti og engri pressu um að framkvæma næsta verkefni. Markmiðið er ekki að "hakka vagus-taugina." Það er að gefa leikmanninum umhverfi sem stuðlar að því að fara úr keppni yfir í endurheimt.

Fyrir suma leikmenn gæti þetta skipt litlu sýnilegu máli. Fyrir aðra — sérstaklega íþróttafólk sem lýsir sér sem "rafmagnað en þreytt" eftir kvöldleiki — gæti það orðið gagnlegur hluti rútínunnar. Og því inngripið er ódýrt, stutt og áhættulítið hjá heilbrigðu íþróttafólki er hagnýti þröskuldurinn til að prófa það tiltölulega lágur.`,
      },
      {
        heading: `Ruglaðu ekki saman trúverðugu inngripi og sannaðri endurheimtar-forskrift`,
        body: `Það er hér sem endurheimtar-umræður fara oft úrskeiðis. Lífeðlisfræðilegur vélbúnaður getur verið raunverulegur án þess að hvert inngrip byggt á þeim vélbúnaði sé árangursríkt.

Við höfum sterkar sannanir fyrir því að:

– fótbolti framleiðir bæði miðlæga og jaðar-þætti taugavöðva-þreytu;

– sjálfráð virkjun getur verið áfram skert eftir keppni;

– endurheimt ólíkra taugavöðva-breyta fylgir ólíkum tímalínum;

– group III/IV vöðva-afferentar hafa áhrif á hreyfidrif og hjarta-öndunarstjórnun í krefjandi áreynslu;

– sjálfvirk hjarta- og æða-endurheimt heldur áfram eftir að áreynslu lýkur;

– hæg sjálfráð öndun getur breytt vagal-miðluðu HRV bráðlega.

Við höfum mun veikari sannanir fyrir því að:

– tilteknar öndunar-forskriftir eftir leik bæti fótbolta-frammistöðu daginn eftir;

– augnaeltingar eða samleitni-æfingar hraði sjálfvirkri endurheimt;

– mild jafnvægis-örvun bæti svefn eða taugavöðva-endurheimt eftir leik;

– viðvarandi ástand "vestibulospinal yfirkeyrslu" sé þýðingarmikil orsök þreytu eftir leik hjá heilbrigðum fótboltamönnum.

Það gerir seinni hópinn af hugmyndum ekki gagnslausan. Það gerir þær að spurningum sem er þess virði að prófa fremur en niðurstöðum sem við ættum að þykjast hafa þegar staðfest.`,
      },
      {
        heading: `Hagnýta líkanið: endurheimtu allan íþróttamanninn`,
        body: `Gagnlega lexían úr taugavísindunum er því ekki að þjálfarar þurfi vandað safn taugafræðilegra æfinga. Hún er sú að endurheimt ætti ekki að vera hugsuð eingöngu sem vöðvaviðgerð. Eftir fótboltaleik skipta að minnsta kosti þrjú skarast endurheimtar-ferli máli.

Efnaskipta- og vöðva-endurheimt — endurheimta eldsneytisframboð og samdráttargetu vöðva. Taugavöðva-endurheimt — endurheimta kraftframleiðslu og sjálfráða virkjun eftir miðlæga og jaðar-þreytu. Sjálfvirk og hegðunarleg endurheimt — umskipti frá lífeðlisfræðilegum og sálrænum kröfum keppni yfir í hvíld og svefn.

Þessi kerfi víxlverka en eru ekki víxlanleg. Próteinhristingur getur ekki sagt okkur hvort sjálfráð virkjun hafi jafnað sig. HRV getur ekki sagt okkur hvort samdráttargeta vöðva hafi jafnað sig. Harðsperrur geta ekki sagt okkur hvort sjálfvirka kerfið sé komið aftur í eðlilegt horf leikmannsins. Og engin öndunar-æfing bætir upp ónógan svefn eða lélega næringu. Það er einmitt af hverju endurheimt ætti að meðhöndla sem kerfi fremur en eina mælingu eða inngrip.`,
      },
      {
        heading: `Kjarni málsins`,
        body: `Gleymda hlið endurheimtar er ekki dularfull "CNS-endurstilling." Hún er eitthvað bæði venjulegra og vísindalega áhugaverðara. Fótboltaleikur reynir á vöðva, efnaskipti, sjálfráða tauga-virkjun og sjálfvirka hjarta- og æðastjórnun á sama tíma. Rannsóknir sýna að sumar taugavöðva-skerðingar geta varað í 24–48 klukkustundir eða lengur, og ólíkir þættir jafna sig á ólíkum hraða.

Svo endurheimtu vöðvann. Fylltu á eldsneytið. Fylltu á vökvann. Verndaðu svefninn. Stýrðu næstu æfingu. En viðurkenndu líka að leikmaðurinn þarf að fara í gegnum lífeðlisfræðileg umskipti frá keppni yfir í hvíld. Hæg, þægileg öndun og stutt tímabil af viljandi nedur-stillingu geta hjálpað þeim umskiptum og hafa skynsamlegan lífeðlisfræðilegan grunn, þótt við þurfum enn betri rannsóknir sem sýna hvort þau bæti fótbolta-frammistöðu marktækt. Og þegar nýrri hugmyndir um jafnvægis- eða augnhreyfi-inngrip eru notaðar, meðhöndlaðu þær eins og þær eru núna: efnilegar tilgátur til að prófa, ekki staðfest endurheimtar-vísindi.

Samkeppnisforskotið er ekki að þykjast vita meiri taugavísindi en við gerum. Það er að nota það sem við vitum vel, mæla það sem við getum, og vera nákvæm um það sem er enn óvíst.`,
      },
      {
        heading: `Valinn vísindalegur grunnur`,
        body: `Brownstein o.fl. (2017), Frontiers in Physiology — Etiology and Recovery of Neuromuscular Fatigue following Competitive Soccer Match-Play. Leikur dró úr hámarks sjálfráðum krafti, sjálfráðri virkjun og samdráttargetu vöðva; sjálfráð virkjun og samdráttargeta voru enn skertar eftir 24 klst, styrkurinn tók allt að 48 klst að jafna sig og þreytutilfinning var enn til staðar eftir 72 klst.

Silva o.fl. (2018), Sports Medicine — Acute and Residual Soccer Match-Related Fatigue: A Systematic Review and Meta-analysis. Endurheimt taugavöðva-, líkamlegra, lífefnafræðilegra og skynrænna mælinga er fjölvíð og fylgir ólíkum tímalínum eftir leik.

Drayton o.fl. (2025), Journal of Strength and Conditioning Research — The Time Course of Postmatch Physical Impairments in Professional Soccer: A Systematic Review. Eftir 72 klst höfðu sprettur og stefnubreytingar jafnað sig, en stökkgeta og styrkur aftanlærisvöðva voru enn skert — ólíkir eiginleikar jafna sig á ólíkum hraða.

Taylor, Amann, Duchateau, Meeusen & Rice (2016), Medicine & Science in Sports & Exercise — Neural Contributions to Muscle Fatigue: From the Brain to the Muscle and Back Again. Þreyta felur í sér breytingar á öllum lögum — heila, mænu, hreyfiúttaki, skyninntaki og sjálfvirkri virkni — og blandan fer eftir áreynslugerð.

Amann o.fl. (2020), Exercise and Sport Sciences Reviews — On the Influence of Group III/IV Muscle Afferent Feedback on Endurance Exercise Performance. Group III/IV afferentar tryggja O2-flutning til vöðva (draga úr jaðar-þreytu) en hemja um leið hreyfitaugafrumu-úttak (miðlæg þreyta).

Stanley, Peake & Buchheit (2013), Sports Medicine — Cardiac Parasympathetic Reactivation Following Exercise. Parasympatísk endurvirkjun eftir áreynslu er stigvaxandi og ákefðar-háð, með mælanlegri tímarás.

Carter & Ray (2008), American Journal of Physiology — Sympathetic responses to vestibular activation in humans. Sönnun þess að jafnvægis-örvun getur breytt sympatískri taugavirkni (vestibulo-sympatíski reflexinn) — raunverulegur vélbúnaður, aðgreindur frá fullyrðingu um viðvarandi yfirkeyrslu eftir fótbolta.

Buchheit (2014), Frontiers in Physiology — Monitoring training status with HR measures: do all roads lead to Rome? Um gagnsemi og túlkunar-áskoranir hjartsláttar- og HRV-mælinga.

Stanley o.fl. (2013), Sports Medicine — Cardiac Parasympathetic Reactivation Following Exercise: Implications for Training Prescription. Yfirlit yfir hversu lengi parasympatísk stjórn hjartans er að jafna sig eftir þolæfingar á mismunandi ákefð.

Laborde o.fl. (2022), Neuroscience & Biobehavioral Reviews — Effects of voluntary slow breathing on heart rate and heart rate variability: kerfisbundin yfirferð og safngreining. Safngreining sýnir að hæg sjálfráð öndun eykur vagal-miðlað HRV.

Þessi grein er fræðandi fremur en læknisráð. Íþróttafólk með svima, yfirlið, viðvarandi hjartsláttarónot, taugaeinkenni, grun um heilahristing eða önnur áhyggjuefni þarf viðeigandi læknismat. Eftir höfuðáverka ganga staðfest heilahristings-mat og stigskipt endurkomu-ferli fyrir almennum endurheimtar-aðferðum.`,
      },
    ],
    sectionsEN: [
      {
        heading: `Recovery is more than repairing muscle`,
        body: `Ask a coach how a player should recover from a match and the answer is usually familiar: replace carbohydrate, consume enough protein, rehydrate, sleep, manage soreness and control the next training load. That is good practice. But it can create an overly muscular view of fatigue.

A player does not finish 90 minutes with depleted glycogen and damaged muscle fibres alone. The nervous system has also spent the match continuously coordinating force production, movement, balance, perception and decision-making while regulating cardiovascular and respiratory responses to exercise. And importantly, research in football shows that some aspects of neuromuscular function do not immediately return to baseline when the match ends.

Studies using electrical and magnetic stimulation have demonstrated reductions in both muscle contractile function and voluntary activation after match play. In other words, post-match fatigue can have both peripheral and central components. In competitive footballers, reductions in voluntary activation have been observed immediately after matches and can remain detectable the following day. Depending on the study and the measurement used, full neuromuscular recovery may require 48 hours or longer.

That does not mean the brain is "fried" or that the nervous system has somehow run out of energy. It means something more precise: the athlete's ability to voluntarily activate muscle can temporarily be reduced alongside fatigue within the muscle itself. That distinction matters for recovery.`,
      },
      {
        heading: `Fatigue happens both downstream and upstream`,
        body: `Force production depends on an entire chain. The brain generates a motor command. That command travels through descending neural pathways to spinal motoneurons. Motor units are recruited. Muscle fibres are activated. Finally, the muscle produces force. Fatigue can emerge at several points along that chain.

At the muscle, repeated high-intensity actions alter excitation–contraction processes and reduce the muscle's ability to produce force. This is generally described as peripheral fatigue. But force can also fall because the nervous system does not fully activate the available muscle. This is one component of central fatigue. Football appears to produce both.

That is important because muscle soreness alone cannot tell us how recovered an athlete is. A player can have relatively little soreness while still showing reduced voluntary activation or impaired jump and sprint performance. Equally, central fatigue should not be reduced to the idea that the motor cortex simply becomes "less excitable." The physiology is more complicated. For example, research following competitive football has found reduced voluntary activation without corresponding changes in measured corticospinal excitability or short-interval intracortical inhibition.

So the most defensible conclusion is not that one specific neural pathway "switches off." It is that the capacity of the nervous system to fully drive the muscle can be temporarily impaired after demanding exercise, and the mechanisms responsible are distributed across several levels of the neuromuscular system.`,
      },
      {
        heading: `The muscle talks back to the nervous system`,
        body: `One important part of this system is sensory feedback from working muscle. Group III and IV muscle afferents respond to mechanical and biochemical conditions within active skeletal muscle. During demanding exercise, their feedback contributes to cardiovascular and ventilatory regulation and also influences central motor drive.

This feedback is not simply a "fatigue alarm." It serves an important regulatory role. By helping adjust ventilation, circulation and motor output, these afferents contribute to maintaining oxygen delivery while limiting excessive peripheral disturbance. At the same time, experimental research shows that group III/IV afferent feedback can constrain central motor drive during strenuous exercise.

The result is an important concept for coaches: fatigue is not simply a muscle failing to produce force. It is an interaction between the muscle, sensory feedback and the central nervous system.

What we should avoid is extending this mechanism too far. Lactate and other exercise metabolites do not simply remain in the muscle for one or two days and keep the nervous system suppressed. The mechanisms responsible for prolonged post-match fatigue are more complex and can include muscle damage, altered contractile function, inflammatory responses, perceptual fatigue and changes in voluntary neural activation. There is no single "fatigue chemical" that explains the recovery timeline.`,
      },
      {
        heading: `Then there is the autonomic nervous system`,
        body: `The second neural component of recovery is different from voluntary motor drive. The autonomic nervous system (ANS) regulates processes including heart rate, vascular tone and aspects of cardiovascular control without requiring conscious effort.

During exercise, autonomic regulation shifts dramatically. Parasympathetic influence on the heart is withdrawn and sympathetic activity increases as exercise intensity rises. Heart rate and cardiac output increase, blood flow is redistributed and the cardiovascular system supports the metabolic demands of working muscle. When exercise stops, those processes begin moving back toward resting regulation. But they do not reset instantaneously.

Cardiac parasympathetic reactivation and sympathetic withdrawal occur progressively during recovery, and the time course varies according to exercise intensity, training status, environmental conditions and the individual athlete. A review by Stanley and colleagues (2013) gives rough time frames for the heart: up to 24 hours after an easy aerobic session, 24–48 hours after a threshold session and at least 48 hours after a high-intensity one. It also notes that this clock does not match the recovery of the muscles. That gives us another useful way of thinking about post-match recovery. The athlete may have stopped running, but the physiological transition from competition to rest is still taking place. And after an evening match, that transition matters because the next major recovery opportunity is sleep.`,
      },
      {
        heading: `Recovery is not simply "sympathetic off, parasympathetic on"`,
        body: `It is tempting to describe the autonomic nervous system as a two-position switch: sympathetic = stress, parasympathetic = recovery. That is useful shorthand, but it is not literally how the system operates. The sympathetic and parasympathetic branches can change independently, and autonomic regulation differs between organs and situations.

So the goal after competition is not to somehow "turn off the sympathetic nervous system." A more accurate goal is to create conditions that allow the athlete to transition from competition toward rest: lowering unnecessary arousal, restoring normal cardiovascular regulation, replacing fuel and fluid, and preparing for high-quality sleep. That is where deliberate down-regulation may have practical value.`,
      },
      {
        heading: `One intervention has particularly good evidence: slow breathing`,
        body: `Breathing is unusual because it sits at the intersection of voluntary behaviour and autonomic regulation. We breathe automatically, but we can also consciously alter respiratory rate and pattern. That makes breathing a simple tool for influencing cardiovascular autonomic regulation.

Systematic review and meta-analytic evidence shows that slow voluntary breathing increases vagally mediated heart-rate variability, both during breathing and, to some extent, following breathing sessions. For athletes who remain highly aroused after competition, several minutes of comfortable slow breathing therefore represents a reasonable, inexpensive and low-risk recovery strategy.

The objective is not to maximise an arbitrary inhale-to-exhale ratio. Nor is nasal breathing itself the essential mechanism. The important features are that breathing becomes slow, comfortable and non-forced, allowing respiratory rate and arousal to decrease. A slightly longer comfortable exhalation can be useful for some athletes, but there is little reason to turn this into another performance test. If an athlete is straining to breathe "correctly," the intervention has probably missed the point.`,
      },
      {
        heading: `Position may help — but keep the explanation simple`,
        body: `The athlete can perform slow breathing lying down or in another comfortable supported position. A supine position with the legs supported may be particularly comfortable after a match because it removes the requirement to maintain standing postural activity and gives the athlete an opportunity to settle physically.

But we should be careful about claiming that a specific position neurologically "switches off" particular extensor muscles or resets a particular neural tract. That level of specificity is not currently supported by strong evidence. The practical principle is simpler: reduce unnecessary physical and psychological demand while breathing slowly enough to facilitate the transition toward rest. That is useful without requiring a complicated neurological explanation.`,
      },
      {
        heading: `What about the vestibular system?`,
        body: `Football places considerable demands on the vestibular and sensorimotor systems. Players repeatedly accelerate and decelerate, turn their heads, track moving objects, jump, land, collide and rapidly change direction while integrating visual, vestibular and proprioceptive information. We also know from basic physiology that vestibular pathways influence postural control and interact with autonomic cardiovascular regulation. That makes the vestibular system an interesting area for recovery research.

But an important distinction is necessary. There is currently insufficient direct evidence to say that football routinely produces a persistent state of "vestibulospinal overdrive" after matches, or that such a state explains post-match posterior-chain stiffness, sympathetic arousal or difficulty sleeping. Those are plausible hypotheses, not established facts.

For the same reason, gentle eye movements, head movements or convergence drills should not currently be presented as proven methods of restoring post-match autonomic balance. They may be useful for individual athletes, and controlled sensorimotor work is used in specific rehabilitation contexts, but that is different from demonstrating that these drills accelerate recovery in healthy footballers after competition.

This distinction matters. Good applied practice can include low-risk ideas that have not yet been tested extensively. But coaches should know where the evidence ends and the hypothesis begins.`,
      },
      {
        heading: `HRV gives us a window — not the whole picture`,
        body: `Heart-rate variability is one potentially useful tool for monitoring the autonomic side of recovery. HRV describes variation in the time intervals between successive heartbeats. Certain resting HRV measures — particularly vagally mediated indices such as RMSSD — provide information about cardiac autonomic modulation. That makes HRV useful when collected consistently and interpreted correctly.

But HRV does not measure "nervous-system recovery" as a whole. It cannot tell us directly whether the motor cortex has recovered, whether voluntary activation has returned to normal or whether a particular descending motor pathway is fatigued. It is better understood as one piece of the recovery puzzle.

And individual context matters enormously. HRV varies with training load, sleep, illness, psychological stress, alcohol, hydration, measurement conditions and many other factors. For that reason, a single HRV reading should rarely drive a training decision. The useful signal is usually the athlete's trend relative to their own normal range, collected under reasonably standardised conditions and interpreted alongside other information. Resting heart rate, perceived fatigue, sleep quality, soreness and simple performance measures can all add context. The goal is not to find one perfect recovery number. It is to combine several imperfect signals intelligently.`,
      },
      {
        heading: `So what should athletes actually do after a match?`,
        body: `The strongest recovery programme remains remarkably unglamorous: restore carbohydrate availability, consume sufficient protein, replace fluid and electrolytes according to need, prioritise sleep, and manage subsequent training load. Those interventions should remain the foundation.

But alongside them, there is a reasonable case for deliberately creating a transition period between competition and rest. After the immediate post-match responsibilities are complete, that might mean five to ten minutes in a comfortable position with slow, relaxed breathing, reduced stimulation and no pressure to perform another task. The objective is not to "hack the vagus nerve." It is to give the athlete an environment conducive to moving from competition toward recovery.

For some players, this may make little noticeable difference. For others — particularly athletes who describe themselves as "wired but tired" after night matches — it may become a useful part of their routine. And because the intervention is inexpensive, brief and low risk in healthy athletes, the practical threshold for experimenting with it is relatively low.`,
      },
      {
        heading: `Don't confuse a plausible intervention with a proven recovery protocol`,
        body: `This is where recovery discussions often go wrong. A physiological mechanism can be real without every intervention built around that mechanism being effective.

We have strong evidence that:

– football produces both central and peripheral components of neuromuscular fatigue;

– voluntary activation can remain reduced after competition;

– recovery of different neuromuscular variables follows different timelines;

– group III/IV muscle afferents influence motor drive and cardiorespiratory regulation during demanding exercise;

– autonomic cardiovascular recovery continues after exercise stops;

– slow voluntary breathing can acutely alter vagally mediated HRV.

We have much weaker evidence that:

– specific post-match breathing protocols improve next-day football performance;

– eye-tracking or convergence drills accelerate autonomic recovery;

– gentle vestibular stimulation improves post-match sleep or neuromuscular recovery;

– a persistent state of "vestibulospinal overdrive" is a meaningful cause of post-match fatigue in healthy footballers.

That does not make the second group of ideas useless. It makes them questions worth testing rather than conclusions we should pretend have already been established.`,
      },
      {
        heading: `The practical model: recover the whole athlete`,
        body: `The useful lesson from the neuroscience is therefore not that coaches need an elaborate collection of neurological drills. It is that recovery should not be conceptualised purely as muscle repair. After a football match, at least three overlapping recovery processes matter:

Metabolic and muscular recovery — restoring substrate availability and recovering muscle contractile function. Neuromuscular recovery — restoring force production and voluntary activation after central and peripheral fatigue. Autonomic and behavioural recovery — transitioning from the physiological and psychological demands of competition toward rest and sleep.

These systems interact, but they are not interchangeable. A protein shake cannot tell us whether voluntary activation has recovered. HRV cannot tell us whether muscle contractile function has recovered. Soreness cannot tell us whether the autonomic system has returned toward the athlete's normal state. And no breathing drill compensates for inadequate sleep or poor nutrition. That is exactly why recovery should be treated as a system rather than a single metric or intervention.`,
      },
      {
        heading: `The bottom line`,
        body: `The forgotten side of recovery is not a mysterious "CNS reset." It is something both more ordinary and more scientifically interesting. A football match challenges muscle, metabolism, voluntary neural activation and autonomic cardiovascular regulation at the same time. Research shows that some neuromuscular impairments can persist for 24–48 hours or longer, and different components recover at different rates.

So recover the muscle. Replace the fuel. Replace the fluid. Protect sleep. Manage the next training exposure. But also recognise that the athlete needs to make a physiological transition from competition to rest. Slow, comfortable breathing and a brief period of deliberate down-regulation may help that transition and have a reasonable physiological basis, even though we still need better trials showing whether they meaningfully improve subsequent football performance. And when newer ideas involving vestibular or oculomotor interventions are used, treat them for what they currently are: promising hypotheses to test, not established recovery science.

The competitive advantage is not pretending we know more neuroscience than we do. It is using what we know well, measuring what we can, and being precise about what remains uncertain.`,
      },
      {
        heading: `Selected scientific basis`,
        body: `Brownstein et al. (2017), Frontiers in Physiology — Etiology and Recovery of Neuromuscular Fatigue following Competitive Soccer Match-Play. Match play reduced maximal voluntary force, voluntary activation and muscle contractile function; voluntary activation and contractile function were still down at 24 hours, strength took up to 48 hours to recover, and perceived fatigue was still present at 72 hours.

Silva et al. (2018), Sports Medicine — Acute and Residual Soccer Match-Related Fatigue: A Systematic Review and Meta-analysis. Recovery of neuromuscular, physical, biochemical and perceptual measures is multidimensional and follows different timelines after a match.

Drayton et al. (2025), Journal of Strength and Conditioning Research — The Time Course of Postmatch Physical Impairments in Professional Soccer: A Systematic Review. By 72 hours sprint and change of direction had recovered, but jump ability and hamstring strength were still impaired — different qualities recover at different rates.

Taylor, Amann, Duchateau, Meeusen & Rice (2016), Medicine & Science in Sports & Exercise — Neural Contributions to Muscle Fatigue: From the Brain to the Muscle and Back Again. Fatigue involves changes at every level — brain, spinal cord, motor output, sensory input and autonomic function — with the mix varying by exercise type.

Amann et al. (2020), Exercise and Sport Sciences Reviews — On the Influence of Group III/IV Muscle Afferent Feedback on Endurance Exercise Performance. Group III/IV afferents secure muscle O2 delivery (attenuating peripheral fatigue) while also inhibiting motoneuronal output (a central-fatigue effect).

Stanley, Peake & Buchheit (2013), Sports Medicine — Cardiac Parasympathetic Reactivation Following Exercise. Parasympathetic reactivation after exercise is progressive and intensity-dependent, with a measurable post-exercise time course.

Carter & Ray (2008), American Journal of Physiology — Sympathetic responses to vestibular activation in humans. Evidence that vestibular stimulation can alter sympathetic nerve activity (the vestibulo-sympathetic reflex) — a real mechanism, distinct from any claim that football produces persistent overdrive.

Buchheit (2014), Frontiers in Physiology — Monitoring training status with HR measures: do all roads lead to Rome? On the usefulness and interpretation challenges of heart-rate and HRV-derived measures.

Stanley et al. (2013), Sports Medicine — Cardiac Parasympathetic Reactivation Following Exercise: Implications for Training Prescription. Review of how long the heart's parasympathetic control takes to recover after aerobic sessions of different intensity.

Laborde et al. (2022), Neuroscience & Biobehavioral Reviews — Effects of voluntary slow breathing on heart rate and heart rate variability: a systematic review and meta-analysis. Meta-analytic evidence that slow voluntary breathing increases vagally mediated HRV.

This article is educational rather than medical advice. Athletes with dizziness, syncope, persistent palpitations, neurological symptoms, suspected concussion or other concerning symptoms require appropriate medical assessment. Following head injury, established concussion assessment and graded return-to-sport procedures take priority over general recovery strategies.`,
      },
    ],
  },
  {
    slug: "isometrisk-styrktarthjalfun-lidsithrottir",
    date: "2026-09-13",
    readMin: 12,
    category: "thjalfunarfraedi",
    author: "MicroPulse",
    audience: "coaches",
    titleIS: "Ísómetrísk styrktarþjálfun fyrir liðsíþróttir: hvað segja rannsóknirnar — og hvernig á að forrita hana",
    titleEN: "Isometric strength training for team sports: what the evidence actually says — and how to program it",
    summaryIS: `Ísómetría getur byggt hámarksstyrk, skerpt krafthraða, örvað taugakerfið fyrir sprengivinnu — og gert það allt með óvenju lítilli þreytu. Yfirferð á því sem rannsóknirnar styðja (mest frá Danny Lum og Keith Baar), hvar þær eru enn þunnar, og hvernig þjálfari án íþróttavísindadeildar getur notað þetta.`,
    summaryEN: `Isometrics can build maximal strength, sharpen rate of force development, prime the nervous system before explosive work — and do it all with unusually low fatigue. What the evidence supports (mostly from Danny Lum and Keith Baar), where it is still thin, and how a coach without a sports-science department can actually use it.`,
    sectionsIS: [
      {
        heading: `Ísómetría á við ímyndarvanda að stríða`,
        body: `Mörgum þjálfurum finnst ísómetría annaðhvort forngripur úr líkamsrækt sjötta áratugarins eða eitthvað sem sjúkraþjálfarinn ávísar þegar sin er aum. Báðar myndir vanmeta aðferðina. Síðasta áratuginn hefur markviss rannsóknarvinna — mikið af henni frá hópi Danny Lum við Singapore Sport Institute, ásamt sinavinnu úr rannsóknastofu Keith Baar — sýnt að ísómetrísk styrktarþjálfun getur byggt hámarksstyrk, skerpt krafthraða (RFD), örvað taugakerfið fyrir sprengivinnu, og gert það allt með óvenju lítilli þreytu. Þessi grein fer yfir hvað gögnin styðja, hvar þau eru enn þunn, og hvernig þjálfari án íþróttavísindadeildar getur raunverulega nýtt þetta.`,
      },
      {
        heading: `Hvað „ísómetría" þýðir í raun`,
        body: `Ísómetrísk samdráttur framleiðir kraft án breytinga á liðhorni — þú ýtir eða heldur gegn einhverju sem hreyfist ekki. Þessi einfalda takmörkun gefur þrjá eiginleika sem skipta máli:

Mikill kraftur við lágan vélrænan kostnað. Þar sem ekkert eccentric lengingarálag er, framleiðir ísómetría mikinn kraft en veldur yfirleitt minni vöðvaskemmd en þung dýnamísk lyfting. Það er rótin að lág-þreytu orðsporinu.

Liðhorns-sértækni. Styrkaukning þéttist í kringum hornið sem þú æfir, dreifist um það bil 15–20° hvorum megin. Þetta er bæði takmörkun og verkfæri: æfðu hornið þar sem leikmaður er veikur, eða þar sem íþróttin krefst krafts.

Nákvæm, mælanleg útkoma. Haldinn samdráttur er auðmælanlegur — hámarkskraftur, krafthraði (RFD) og vinstri/hægri ósamhverfa koma öll úr einu prófi á kraftplötu.

Til eru tvær ólíkar gerðir, og munurinn skiptir máli. Overcoming (líka kallað „ýta" eða PIMA) þýðir að ýta gegn óhreyfanlegum hlut — fastri stöng, vegg, pinnum í rekka. Yielding (eða „halda", HIMA) þýðir að halda stöðu gegn álagi sem reynir að hreyfa þig, t.d. hlé í miðri klofbeygju með þungt handlóð. Þær eru ólíkar að upplifun, þreyta ólíkt — og, eins og við sjáum, aðlaga líkamann ólíkt.`,
      },
      {
        heading: `Haltu lengi, ekki bara fast`,
        body: `Algengt eðlishvöt er að meðhöndla ísómetríu eins og högg: slá eins fast og hratt og hægt er í augnablik. Lum og félagar (2021) prófuðu einmitt þetta í landsliðs-floorball leikmönnum yfir sex vikur. Einn hópur gerði hraðar, ó-haldar ísómetrískar hnébeygjur — hver endurtekning knúin eins hratt og fast og hægt er upp í 80–90% af hámarki í um eina sekúndu. Hinn byggði kraft smám saman upp í 75% af hámarki og hélt í þrjár sekúndur. Haldna-hópurinn kom skýrt betur út, með stórri framför umfram viðmið í 30 m sprett og í hámarkskrafti ísómetrískrar hnébeygju við bæði liðhorn. Skilaboðin: í þessari rannsókn skilaði þriggja sekúndna hald við um 75% af hámarki meiru fyrir styrk og sprett en hraður púls nálægt hámarki. Hraðar endurtekningar eiga enn heima fyrir hreinan krafthraða, en eru ekki sjálfgefnar.`,
      },
      {
        heading: `Æfðu fleiri en eitt horn`,
        body: `Þar sem ísómetrískur styrkur er hornssértækur skilur það eftir göt að æfa aðeins eina stöðu. Hópur Lum (2022) bar saman ísómetríska bekkpressu við eitt liðhorn á móti mörgum hjá softball- og hafnaboltaleikmönnum og fann að báðar leiðir byggðu hámarksstyrk jafn vel, en mörg liðhorn höfðu miðlungs (ekki tölfræðilega marktækt) forskot í hámarksafli í ballistískri armbeygju. Í reynd þýðir þetta að velja tvær til þrjár stöður yfir hreyfinguna — fyrir hnébeygju-mynstur t.d. 90° og 120° hnébeygju — í stað þess að hamra á einni.`,
      },
      {
        heading: `Haltu því inni í prógramminu`,
        body: `Ísómetríu er stundum skellt á sem stuttri „blokk" og svo sleppt. Lum o.fl. (2023) fylgdu floorball-íþróttafólki yfir 24 vikur og báru saman samfellda innleiðingu ísómetrískra hnébeygja við tímabundna á/af nálgun. Báðir ísómetríu-hóparnir bættu spretttíma meira en viðmiðunarhópur sem gerði enga ísómetríu, en samfellda hópurinn stóð sig ekki betur en á/af hópurinn í neinni mælingu. Gögnin styðja því að hafa ísómetríu í prógramminu, en sýna ekki enn að samfelld notkun allt árið slái lotubundna notkun.`,
      },
      {
        heading: `Lág-þreytu kosturinn`,
        body: `Hér verður ísómetría taktískt gagnleg fyrir leikjaþétt lið. Lum & Howatson (2025) létu styrktar-þjálfað íþróttafólk klára samsvarandi lotur af sömu þremur æfingum — bakhnébeygja, réttstöðulyfta (RDL), klofbeygja — gerðar annaðhvort ísómetrískt eða sem þung dýnamísk styrktarþjálfun, og mældu svo sprett, stökk og IMTP eftir 5 mínútur og 24 klst. Þunga dýnamíska lotan olli meiri lækkun í kraftútkomu, bæði strax og heilum degi síðar. Sprettir versnuðu líka meira strax á eftir, en degi síðar munaði aðeins um hundraðasta úr sekúndu. Eftir ísómetrísku lotuna mat íþróttafólkið endurheimt sína hærri eftir 24 klst, þrátt fyrir meiri heildar kraft-tíma impuls í vinnunni sjálfri. Aðeins tíu tóku þátt, svo líttu á þetta sem lofandi vísbendingu: líklega má hlaða íþróttamann vel með minni kostnaði daginn eftir. Í þungri viku er ísómetrískt styrktaráreiti leið til að halda áfram að þjálfa gæðin en vernda ferskleika.`,
      },
      {
        heading: `Örvun fyrir sprengivinnu`,
        body: `Ísómetríu má líka nota bráðavirkt, mínútum fyrir frammistöðu, til að örva hana. Lum og félagar (2024) fundu að lítill skammtur af hámarks ísómetrískum samdráttum gaf lítinn til miðlungs ávinning í stangarhraða í power clean um mínútu síðar (meiri en minnsti munur sem skiptir máli, þótt munurinn milli aðstæðna væri ekki tölfræðilega marktækur), án þess að auka upplifaða áreynslu. Þetta er „post-activation performance enhancement" áhrifin, og það gerir stutt hámarks ísómetrískt tog — t.d. ísómetrískt mid-thigh pull — að ódýrri örvun á undan sprett-, stökk- eða aflþjálfun.`,
      },
      {
        heading: `Þú þarft varla búnað`,
        body: `Ein sláandi nýleg niðurstaða er hversu lítinn búnað þarf. Í rannsókn Lum, Comfort & Oranchuk (2026) gerðu kyrrsetu-fullorðnir hámarks ísómetrískan samsamdrátt hnébeygju- og réttivöðva — í raun að spenna vöðvana fast hvern gegn öðrum, ekkert ytra álag — þrisvar í viku í fjórar vikur. Þeir bættu sig verulega á ísómetrísku mid-thigh pull, timed up-and-go og chair-stand prófi. Áhrifsstærðirnar voru mjög stórar, en þetta var óþjálfaður hópur, svo tölurnar eru þak frekar en yfirfærslu-mat fyrir íþróttafólk. Punkturinn stendur: búnaðarlaus hámarks ísómetría getur byggt nothæfan styrk og getu — einmitt það sem lítið félag, útileikur eða snemma endurhæfing þarf.`,
      },
      {
        heading: `Ýta á móti halda: passaðu aðferðina við markmiðið`,
        body: `Loks eru gerðirnar tvær ekki víxlanlegar. Rannsókn Lum o.fl. (2026) (within-subject) bar saman að ýta (overcoming) á móti að halda (yielding) yfir sex vikur. Að ýta virtist betra fyrir styrk; að halda virtist betra fyrir formfræðilega aðlögun — vöðvaþykkt, sérstaklega í rectus femoris. Báðar juku vöðva. Þetta var lítil rannsókn (10 fullorðnir, ekki íþróttafólk), svo líttu á þetta sem upphafsreglu: gríptu til overcoming ísómetríu þegar markmiðið er hámarkskraftur, og yielding ísómetríu þegar markmiðið er vefur — vöðvavöxtur, sin, eða stýrða álagsþolið sem þú vilt í endurhæfingu.`,
      },
      {
        heading: `Sina-lagið`,
        body: `Allt að ofan snýr að vöðva og taugakerfi. Ísómetría hefur líka sérstakt hlutverk fyrir sin, úr vinnu hóps Keith Baar. Að hlaða sin ísómetrískt eykur „byggja"-boðin fyrir collagen-nýmyndun, og sina-aðlögun svarar betur við stuttum, tíðum lotum — um það bil tíu mínútum af álagi, endurteknu með nokkurra klukkustunda millibili, frekar en einni langri lotu. Þess vegna er ísómetría inngangs-álag í flestum tendinopathy-prótokollum. Heiðarleiki um vinsæla fullyrðingu: hugmyndin um að lota af ísómetríu gefi áreiðanlega tafarlausa verkjastillingu í tendinopathy — víða endurtekin eftir patellar-rannsókn 2015 — hefur ekki staðist áreiðanlega í síðari endurtekningum. Notaðu ísómetríu fyrir sin vegna aðlögunar, getu og lágrar ertingar, ekki á loforði um tafarlausa verkjastillingu.`,
      },
      {
        heading: `Hvernig á að forrita hana`,
        body: `Sjálfgefin, verjanleg uppsetning lítur svona út:

Skammtur. Haldnar lotur um það bil þrjár til fimm sekúndur við um 75% af hámarki eða meira, fyrir nokkrar gæða-endurtekningar frekar en mikið magn. Æfðu tvö eða þrjú liðhorn yfir hreyfinguna, með áherslu á lengri vöðvalengd. Haltu litlum skammti inni í prógramminu, annaðhvort samfellt eða í endurteknum blokkum: eina langa rannsóknin fann engan mun þar á milli.

Aðferð eftir markmiði. Overcoming (ýta gegn föstu) þegar þú vilt styrk og krafthraða. Yielding (halda þungri stöðu) þegar þú vilt vöðva- eða vefjaaðlögun og stýrt álagsþol.

Staðsetning í vikunni. Notaðu ísómetríu sem lág-þreytu styrktarvalkost daga nálægt leik eða í leikjaþéttum vikum, þegar þung dýnamísk lota myndi kosta þig ferskleika. Notaðu stutt hámarks ísómetrískt tog — ísómetrískt mid-thigh pull er tilvalið — sem örvun mínútu eða tvær fyrir afl-, sprett- eða plyo-vinnu.

Æfingar sem ferðast vel. Ísómetrísk hnébeygja og klofbeygja gegn pinnum eða ól; vegg- eða „Spanish" squat hald fyrir framanlæri; ísómetrískt mid-thigh pull fyrir heildar togkraft; einfætt kálfa-hald fyrir plantar-flexora og Achilles; og, þegar enginn búnaður er til staðar, hámarks samsamdráttar-hald. Fyrir sina-vinnu, veldu stutt, tíð, haldin álög.

Framvinda. Þar sem útkoman er mælanleg, framþróaðu eftir ásettu átaki og með því að fylgjast með hámarkskrafti yfir tíma frekar en að elta haldlengd upp í mínútur — löng, lág-átaks hald eru ekki markmiðið.

Í MicroPulse: ísómetríska prótokoll-safnið (\`/coach/isometric-protocols\`) og styrktarvélin (\`/coach/strength\`) merkja nú hverja ísómetríska aðferð sem ýta (PIMA) eða halda (HIMA), svo þú getur valið eftir markmiði.`,
      },
      {
        heading: `Að mæla hana`,
        body: `Ísómetría verðlaunar mælingu, og valið verkfæri er ísómetrískt mid-thigh pull á kraftplötu. Eitt próf gefur hámarkskraft (hámarksstyrkur), krafthraða (hversu hratt kraftur er framleiddur — oft næmara fyrir þreytu og sprengiþjálfun en hámarkskraftur), og vinstri/hægri ósamhverfu. Parað við countermovement-stökk segir hlutfall þeirra tveggja — dynamic strength index — þér hvort íþróttamaður þarf meiri hámarksstyrk eða meiri ballistíska, hraða vinnu. Endur-próf á nokkurra vikna fresti breytir ísómetríunni úr þjálfunaraðferð í svörunarlykkju: þú sérð hvort styrkurinn sem þú ert að byggja er raunverulega að skila sér.`,
      },
      {
        heading: `Heiðarleg samantekt`,
        body: `Gögnin fyrir ísómetríska styrktarþjálfun eru raunverulega uppörvandi, en lesa á þau með takmörkunum í huga: margar þessara rannsókna nota lítil úrtök, nokkrar koma frá einni rannsóknarstofu, og ein búnaðarlausa niðurstaðan er í kyrrsetu-hópi. Það kallar á sjálfstraust um stefnu áhrifanna og hógværð um nákvæma stærð þeirra. Vel stutt er kjarna-myndin: haltu fast í nokkrar sekúndur, æfðu nokkur horn, haltu því inni í prógramminu, treystu á það þegar þú þarft styrk án þreytu, örvaðu með því fyrir sprengivinnu, og veldu ýta eða halda eftir markmiði. Fyrir lið án stórrar íþróttavísinda-áhafnar gæti ísómetría verið verðmætasta, ódýrasta styrktarverkfærið sem völ er á: ódýrt, mælanlegt, liðhorns-sértækt og milt við endurheimt.`,
      },
      {
        heading: `Heimildir`,
        body: `Lum D, Barbosa TM, Joseph R, Balasekaran G. Effects of Two Isometric Strength Training Methods on Jump and Sprint Performances: A Randomized Controlled Trial. J Sci Sport Exerc 2021;3:115–124. doi:10.1007/s42978-020-00095-w

Lum D, Soh SK, Teo CJH, Wong OQH, Lee MJC. Effects of Performing Isometric Bench Press Training at Single Versus Multiple Joint Positions on Strength and Power Performance. Int J Sports Physiol Perform 2022;17(7):1061–1069. doi:10.1123/ijspp.2021-0461

Lum D, Joseph R, Ong KY, Tang JM, Suchomel TJ. Comparing the Effects of Long-Term vs. Periodic Inclusion of Isometric Strength Training on Strength and Dynamic Performances. J Strength Cond Res 2023;37(2):305–314. doi:10.1519/JSC.0000000000004276

Lum D, Howatson G. Comparing the Acute Effects of a Session of Isometric Strength Training with Heavy Resistance Training on Neuromuscular Function. J Sci Sport Exerc 2025;7:40–49. doi:10.1007/s42978-023-00241-0

Lum D, Ong KY, Haischer MH. Postactivation Performance Enhancement With Maximal Isometric Contraction on Power-Clean Performance Across Multiple Sets. Int J Sports Physiol Perform 2024;19:265–270. doi:10.1123/ijspp.2023-0383

Lum D, Comfort P, Oranchuk DJ. Getting Stronger Without Moving an Inch: A Randomized Controlled Trial Utilizing Maximal Isometric Co-Contraction. J Funct Morphol Kinesiol 2026;11:221. doi:10.3390/jfmk11020221

Lum D, Oranchuk DJ, Chen SE, Kong PW. Comparing the Effects of Push and Hold Isometric Training on Strength and Musculotendinous Adaptations. J Strength Cond Res 2026;40(9):1050–1058.

Baar K. Minimizing Injury and Maximizing Return to Play: Lessons from Engineered Ligaments. Sports Med 2017;47(Suppl 1):5–11.

Rio E, o.fl. Isometric exercise induces analgesia and reduces inhibition in patellar tendinopathy. Br J Sports Med 2015 — með þeim fyrirvara að tafarlausa verkjastillingin hefur ekki staðist áreiðanlega í síðari rannsóknum.

Þessi grein er fræðsluefni, ekki læknisráð. Verkir, bólga eða rauð flögg → sjúkraþjálfari/læknir.`,
      },
    ],
    sectionsEN: [
      {
        heading: `Isometrics have a reputation problem`,
        body: `To many coaches isometrics are either a relic of 1950s physical culture or something the physio prescribes when a tendon is sore. Both pictures sell the method short. Over the last decade a focused body of research — much of it from Danny Lum's group at the Singapore Sport Institute, alongside tendon work from Keith Baar's lab — has shown that isometric strength training can build maximal strength, sharpen rate of force development, prime the nervous system before explosive work, and do all of it with unusually low fatigue. This article walks through what the evidence supports, where it is still thin, and how a coach without a sports-science department can actually use it.`,
      },
      {
        heading: `What "isometric" really means`,
        body: `An isometric contraction produces force without a change in joint angle — you push or hold against something that does not move. That simple constraint gives isometrics three properties that matter for training:

High force at low mechanical cost. Because there is no eccentric lengthening under load, isometrics generate large forces while usually producing less muscle damage than heavy dynamic lifting. That is the root of their low-fatigue reputation.

Joint-angle specificity. Strength gains concentrate around the angle you train, spreading roughly 15–20° either side. This is a limitation and a tool: train the angle where an athlete is weak, or where the sport demands force.

Precise, measurable output. A held contraction is easy to quantify — peak force, rate of force development (RFD), and left/right asymmetry all fall out of a single test on a force plate.

There are two distinct kinds, and the distinction turns out to matter. Overcoming (also called "pushing" or PIMA) means driving against an immovable object — a fixed bar, a wall, the pins in a rack. Yielding (or "holding," HIMA) means holding a position against a load that is trying to move you, such as pausing mid-range in a split squat with a heavy dumbbell. They feel different, they fatigue differently, and — as we will see — they adapt the body differently.`,
      },
      {
        heading: `Hold long, not just hard`,
        body: `A common instinct is to treat an isometric like a punch: hit it as fast and hard as possible for a moment. Lum and colleagues (2021) tested exactly this in national floorball players over six weeks. One group performed rapid, non-sustained isometric squats — each rep driven as fast and hard as possible to 80–90% of maximum for about one second. The other built force gradually to 75% of maximum and held for three seconds. The sustained-hold group came out clearly ahead, with large improvements over control in 30-metre sprint time and in isometric-squat peak force at both knee angles tested. The practical message: in this study, a three-second hold at about 75% of maximum did more for strength and sprinting than a quick, near-maximal pulse. Rapid contractions still have their place for pure rate of force development, but they are not the default.`,
      },
      {
        heading: `Train more than one angle`,
        body: `Because isometric strength is angle-specific, training a single position leaves gaps. Lum's group (2022) compared isometric bench press at a single joint position versus multiple positions in softball and baseball athletes and found both built maximal strength equally well, with a moderate (not statistically significant) edge for multiple positions on ballistic push-up peak power. In practice this means picking two or three positions across a movement — for a squat pattern, something like 90° and 120° of knee flexion — rather than hammering one.`,
      },
      {
        heading: `Keep it in the programme`,
        body: `Isometrics are sometimes bolted on as a short "block" and then dropped. Lum et al. (2023) followed floorball athletes across 24 weeks and compared continuous inclusion of isometric squats against a periodic on-off approach. Both isometric groups improved sprint times more than a control group that did no isometric work, but the continuous group did not beat the on-off group on any measure. So the evidence supports keeping isometrics in the programme; it does not yet show that year-round inclusion beats cycling them in blocks.`,
      },
      {
        heading: `The low-fatigue advantage`,
        body: `This is where isometrics become tactically useful for a fixture-congested team. Lum & Howatson (2025) had resistance-trained athletes complete matched sessions of the same three exercises — back squat, Romanian deadlift, split squat — performed either as isometrics or as heavy dynamic resistance training, then measured sprint, jump and isometric mid-thigh pull at 5 minutes and 24 hours afterward. The heavy dynamic session caused a larger drop in force output, both immediately and a full day later. Sprinting also dropped more right after it, but a day later the sprint difference was only about a hundredth of a second. The isometric session left athletes with higher perceived recovery at 24 hours, despite producing greater total force-time impulse during the work itself. Only ten athletes took part, so read this as a promising sign: you can probably load an athlete well at a lower cost to the next day. On a heavy week, an isometric strength stimulus is a way to keep training the quality while protecting freshness.`,
      },
      {
        heading: `Priming before explosive work`,
        body: `Isometrics can also be used acutely, minutes before a performance, to potentiate it. Lum and colleagues (2024) found that a small dose of maximal isometric contractions gave a small-to-moderate boost in power-clean bar speed about a minute later (larger than the smallest worthwhile change, though not statistically significant between conditions), without adding to perceived exertion. This is the "post-activation performance enhancement" effect, and it makes a brief maximal isometric pull — for example an isometric mid-thigh pull — a low-cost primer ahead of sprint, jump or power training.`,
      },
      {
        heading: `You barely need equipment`,
        body: `One of the more striking recent findings is how little kit is required. In a trial by Lum, Comfort & Oranchuk (2026), sedentary adults performed maximal isometric co-contraction of the knee flexors and extensors — essentially tensing the muscles hard against each other, no external load at all — three times a week for four weeks. They improved markedly on the isometric mid-thigh pull, a timed up-and-go, and a chair-stand test. The effect sizes were very large, but this was an untrained population, so the numbers are a ceiling rather than a transfer estimate for athletes. The point stands: an equipment-free maximal isometric can build usable strength and capacity, which is exactly what a small club, an away trip, or an early rehab stage needs.`,
      },
      {
        heading: `Push versus hold: match the method to the goal`,
        body: `Finally, the two flavours of isometric are not interchangeable. A within-subject trial by Lum et al. (2026) compared pushing (overcoming) against holding (yielding) training over six weeks. Pushing tended to be better for strength; holding tended to be better for morphological adaptation — muscle thickness, particularly of the rectus femoris. Both grew muscle. It was a small study (10 adults, not athletes), so treat this as a starting rule: reach for overcoming isometrics when the target is maximal force, and yielding isometrics when the target is tissue — hypertrophy, tendon, or the controlled-load tolerance you want in rehab.`,
      },
      {
        heading: `The tendon layer`,
        body: `Everything above concerns the muscle and nervous system. Isometrics also have a specific role for tendon, drawn from the work of Keith Baar's group. Loading a tendon isometrically up-regulates the "build" signals for collagen synthesis, and tendon adaptation responds better to short, frequent bouts — roughly ten minutes of loading, repeated with several hours between, rather than one long session. This is why isometrics feature as the entry loading in most tendinopathy protocols. A word of honesty on a popular claim: the idea that a bout of isometrics reliably produces immediate pain relief in tendinopathy — widely repeated after a 2015 patellar-tendon study — has not held up consistently in later replications. Use isometrics for tendon because of their adaptation and capacity benefits and their low irritability, not on a promise of instant analgesia.`,
      },
      {
        heading: `How to program it`,
        body: `Pulling the threads together, a defensible default looks like this:

Dose. Sustained holds of about three to five seconds at roughly 75% of maximum or harder, for a handful of quality repetitions rather than high volume. Train two or three joint angles across the movement, biased toward longer muscle lengths. Keep a small dose in the programme, either all the time or in repeated blocks: the one long study found no difference between the two.

Method by goal. Overcoming (pushing against something fixed) when you want strength and rate of force development. Yielding (holding a heavy position) when you want muscle or tissue adaptation and controlled load tolerance.

Placement in the week. Use isometrics as the low-fatigue strength option on days close to a match or during congested weeks, when a heavy dynamic session would cost you freshness. Use a brief maximal isometric — an isometric mid-thigh pull is ideal — as a primer a minute or two before power, sprint or plyometric work.

Exercises that travel well. Isometric squat and split squat against pins or a strap; wall or "Spanish" squat holds for the quads; isometric mid-thigh pull for whole-body pulling force; single-leg calf-raise holds for the plantar flexors and Achilles; and, when no equipment is available, maximal co-contraction holds. For tendon-focused work, favour short, frequent, held loading.

Progression. Because the output is measurable, progress by intended effort and by tracking peak force over time rather than by chasing hold duration into the minutes — long, low-effort holds are not the goal.

In MicroPulse: the isometric protocol library (\`/coach/isometric-protocols\`) and the strength engine (\`/coach/strength\`) now tag each isometric method as push (PIMA) or hold (HIMA), so you can pick by goal.`,
      },
      {
        heading: `Measuring it`,
        body: `Isometrics reward measurement, and the tool of choice is the isometric mid-thigh pull on a force plate. A single test yields peak force (maximal strength), rate of force development (how quickly force is produced — often more sensitive to fatigue and to explosive training than peak force), and left/right asymmetry. Paired with a countermovement jump, the ratio of the two — the dynamic strength index — tells you whether an athlete needs more maximal strength or more ballistic, fast work. Re-testing every few weeks turns the isometric from a training method into a feedback loop: you can see whether the strength you are building is actually showing up.`,
      },
      {
        heading: `The honest summary`,
        body: `The evidence for isometric strength training is genuinely encouraging, but it should be read with its limits in view: many of these studies use small samples, several come from a single research group, and one of the equipment-free findings is in a sedentary population. That argues for confidence in the direction of the effects and modesty about their exact size. What is well supported is the core practical picture — hold hard for a few seconds, train several angles, keep it in the programme, lean on it when you need strength without fatigue, prime with it before explosive work, and pick pushing or holding to match your goal. For a team without a large sport-science staff, isometrics may be the highest-value, lowest-cost strength tool available: cheap, measurable, joint-specific, and kind to recovery.`,
      },
      {
        heading: `References`,
        body: `Lum D, Barbosa TM, Joseph R, Balasekaran G. Effects of Two Isometric Strength Training Methods on Jump and Sprint Performances: A Randomized Controlled Trial. J Sci Sport Exerc 2021;3:115–124. doi:10.1007/s42978-020-00095-w

Lum D, Soh SK, Teo CJH, Wong OQH, Lee MJC. Effects of Performing Isometric Bench Press Training at Single Versus Multiple Joint Positions on Strength and Power Performance. Int J Sports Physiol Perform 2022;17(7):1061–1069. doi:10.1123/ijspp.2021-0461

Lum D, Joseph R, Ong KY, Tang JM, Suchomel TJ. Comparing the Effects of Long-Term vs. Periodic Inclusion of Isometric Strength Training on Strength and Dynamic Performances. J Strength Cond Res 2023;37(2):305–314. doi:10.1519/JSC.0000000000004276

Lum D, Howatson G. Comparing the Acute Effects of a Session of Isometric Strength Training with Heavy Resistance Training on Neuromuscular Function. J Sci Sport Exerc 2025;7:40–49. doi:10.1007/s42978-023-00241-0

Lum D, Ong KY, Haischer MH. Postactivation Performance Enhancement With Maximal Isometric Contraction on Power-Clean Performance Across Multiple Sets. Int J Sports Physiol Perform 2024;19:265–270. doi:10.1123/ijspp.2023-0383

Lum D, Comfort P, Oranchuk DJ. Getting Stronger Without Moving an Inch: A Randomized Controlled Trial Utilizing Maximal Isometric Co-Contraction. J Funct Morphol Kinesiol 2026;11:221. doi:10.3390/jfmk11020221

Lum D, Oranchuk DJ, Chen SE, Kong PW. Comparing the Effects of Push and Hold Isometric Training on Strength and Musculotendinous Adaptations. J Strength Cond Res 2026;40(9):1050–1058.

Baar K. Minimizing Injury and Maximizing Return to Play: Lessons from Engineered Ligaments. Sports Med 2017;47(Suppl 1):5–11.

Rio E, et al. Isometric exercise induces analgesia and reduces inhibition in patellar tendinopathy. Br J Sports Med 2015 — with the caveat that the immediate-analgesia effect has not consistently replicated in later studies.

This article is educational, not medical advice. Pain, swelling or red flags → clinician.`,
      },
    ],
  },
];

export function getArticleBySlug(slug: string): BlogArticle | undefined {
  return ARTICLES.find((a) => a.slug === slug);
}
