"use client";

import * as React from "react";
import Link from "next/link";
import { PT_SELF_SERVE_PUBLIC } from "@/lib/legal/operator";
import { MICROPULSE_PRODUCT_IDENTITY } from "@/lib/micropulse/product";

type Lang = "IS" | "EN";
type PlanKey = "free" | "lite" | "pro" | "elite";

const COPY = {
  EN: {
    nav: {
      back: "Back to home",
      pricing: "Pricing",
      demo: "Book demo",
      signIn: "Sign in",
      getStarted: "Start free",
    },
    hero: {
      title: "Know who is ready to train today, and why.",
      sub: "Simple plans for clubs of every size. Pay monthly, or pay yearly and get two months free.",
      chips: ["Head coaches", "S&C and performance staff", "Medical staff"],
    },
    positioning: {
      line1: "MicroPulse is more than monitoring.",
      line2: "It turns your daily data into a clear training decision for every player, with the reasons shown.",
    },
    sportToggle: {
      label: "Sport environment",
      outdoor: "Outdoor (Football, Rugby…)",
      indoor: "Indoor (Basketball, Handball, Volleyball…)",
    },
    plans: {
      title: "Choose the MicroPulse plan that fits your team",
      sub: "Start free. Upgrade when you need more. Every plan shows the reasons behind each verdict.",
      recommended: "Most popular",
      detailsLabel: "Show details",
      hideDetailsLabel: "Hide details",
      founding: {
        title: "Founding clubs",
        body: "The first 10 clubs get full Elite access at the Pro price (€199 / 29.900 kr per month), locked for 24 months, in return for monthly feedback and a short case study. Ask us in the demo form.",
      },
      free: {
        name: "Free",
        pricePrimary: "€0 / month",
        priceSecondary: "For small teams and academies",
        note: "Start with a daily check-in and a readiness colour for every player.",
        bullets: [
          "Daily player check-in",
          "A readiness colour for every player",
          "Team overview",
          "Up to 15 players",
        ],
        cta: "Start Free",
      },
      lite: {
        name: "Lite (Club)",
        pricePrimary: "€79 / month",
        priceLocal: "11.900 kr / mánuð",
        priceAnnual: "or €790 / year (2 months free)",
        priceSecondary: "For lower-division clubs and indoor teams",
        note: "Works with session RPE alone, or with standard Catapult reports. Moves up to Pro automatically when richer GPS data arrives.",
        bullets: [
          "Everything in Free, plus:",
          "Unlimited players",
          "Coach dashboard: who is ready today, and why",
          "Training load per player, with or without GPS",
          "Session suggestions that adapt to readiness",
          "Jump (CMJ) tracking and alerts",
          "Rehab programmes and messages to players",
        ],
        detailsNote: "Built on Gabbett 2016, Malone 2017 and Foster 1998.",
        details: [
          "Adaptive Training Engine",
          "Quadrant view: volume-axis ACWR per player",
          "HSR Intelligence: hamstring and soft-tissue load and exposure per player",
          "Foster monotony and strain from sRPE × duration",
          "MD HSR comparison: % of match-day HSR reached",
          "Squad load 7d / 28d / ACWR table",
          "Catapult CSV upload (any standard Activity Report)",
          "VALD / CMJ monitoring tab",
          "Two-way alerts: over- and under-training",
          "Match-week operations (week setup, TV view, messages)",
          "Player volatility tracking",
          "Explainable readiness decisions with counterfactuals",
          "Multi-day rehab assignments with evidence-based templates",
        ],
        cta: "Start Lite",
      },
      pro: {
        name: "Pro (Team)",
        pricePrimary: "€199 / month",
        priceLocal: "29.900 kr / mánuð",
        priceAnnual: "or €1.990 / year (2 months free)",
        priceSecondary: "For clubs with Premium Catapult GPS, any sport",
        note: "Adds braking and change-of-direction load, so you see the hidden cost of each session, not just the distance.",
        bullets: [
          "Everything in Lite, plus:",
          "Live Catapult sync: yesterday's load appears by itself",
          "Braking and change-of-direction load per player",
          "Early fatigue warnings from GPS data",
          "Indoor load for sports with IMU units",
          "VALD groin and hamstring tests",
        ],
        detailsNote: "Braking-load tools built on McBurnie 2022; quadrant view after Vanrenterghem 2017.",
        details: [
          "Decel Intelligence: 5-dimension braking-load read vs each player's own norm",
          "Sharp Cut load: cutting volume vs personal norm",
          "MPE Recovery: early fatigue from recovery-time drift",
          "Neural fatigue model",
          "GPS load monitoring: 7D / 28D / ACWR per player and team",
          "Mechanical Load Index (MLI): decel, accel, change of direction, PlayerLoad density",
          "Metabolic Load Score: power-corrected, HMLD, fatigue type",
          "Quadrant view with B2-3 axis",
          "Indoor Load page (FMP-driven, IMU only)",
          "Catapult API + CSV upload (no-API option)",
          "VALD ForceFrame (groin) + NordBord (hamstring)",
          "Yesterday Load auto-filled from Catapult",
        ],
        cta: "Start Pro",
      },
      elite: {
        name: "Elite (Academy)",
        pricePrimary: "From €590 / month",
        priceLocal: "88.500 kr / mánuð",
        priceAnnual: "or from €5.900 / year (2 months free)",
        priceSecondary: "For professional clubs and multi-team organisations",
        note: "Three teams on one account, plus match analysis and AI summaries that explain each player in plain words.",
        bullets: [
          "Everything in Pro, plus:",
          "3 teams included (men, women and one youth team)",
          "Match and opponent analysis (StatsBomb / Wyscout)",
          "Return-to-play testing with VALD",
          "AI summaries in plain words, always labelled as AI",
          "Organisation dashboards and priority support",
          "Extra team: €99 / month (14.900 kr)",
        ],
        detailsNote: "Rules decide every verdict. AI only explains it and cites the signals it used.",
        details: [
          "Single-match, season, best-match and opponent scouting reports",
          "Player season and transfer analytics: stat explorer, season profiles, transfer reports, form vs state",
          "VALD suite: return-to-play, ForceFrame benchmark bands, load-velocity profiling",
          "AI player summary: daily plain-language readiness note per player",
          "AI Q&A: 8 curated questions per player (last match cost, biggest risk, minute capacity, safest drill today…)",
          "Decel narrative AI",
          "Tomorrow's verdict forecast from streak and trajectory",
          "Cross-team analytics and executive reporting",
          "Automation and smart alerts",
          "Multiple data-source integrations (GPS, VALD, internal load and more)",
          "Medical and performance oversight across teams",
          "Dedicated onboarding",
        ],
        cta: "Talk to us",
      },
      trustLine: "One platform for monitoring, training decisions and performance insight.",
    },
    compare: {
      title: "Quick compare",
      // 5 columns: feature, Free, Lite, Pro, Elite (4-tier structure, May 2026)
      rows: [
        ["Daily player check-in", "✅", "✅", "✅", "✅"],
        ["Coach dashboard", "—", "✅", "✅", "✅"],
        ["Adaptive Training Engine", "—", "✅", "✅", "✅"],
        ["Squad Load 7d/28d/ACWR table", "—", "✅", "✅", "✅"],
        ["Quadrant View — volume axis", "—", "✅", "✅", "✅"],
        ["HSR Intelligence — hamstring/soft-tissue radar", "—", "✅", "✅", "✅"],
        ["Foster Monotony + Strain — monotony & strain from session RPE", "—", "✅", "✅", "✅"],
        ["MD HSR Comparison — periodization helper", "—", "✅", "✅", "✅"],
        ["Catapult CSV upload (any plan)", "—", "✅", "✅", "✅"],
        ["GPS Load Monitoring — ACWR", "—", "✅", "✅", "✅"],
        ["VALD / CMJ monitoring", "—", "✅", "✅", "✅"],
        ["CMJ Required alerts", "—", "✅", "✅", "✅"],
        ["Smart push notifications", "—", "✅", "✅", "✅"],
        ["Bidirectional notifications (over+under-training)", "—", "✅", "✅", "✅"],
        ["Explainable readiness decisions", "—", "✅", "✅", "✅"],
        ["Counterfactual explanations", "—", "✅", "✅", "✅"],
        ["Multi-day rehab assignments", "—", "✅", "✅", "✅"],
        ["Decel Intelligence — 5-dim braking radar", "—", "—", "✅", "✅"],
        ["Quadrant View — B2-3 axis", "—", "—", "✅", "✅"],
        ["Indoor Load page (FMP / IMU bands)", "—", "—", "✅", "✅"],
        ["Sharp Cut load", "—", "—", "✅", "✅"],
        ["MPE Recovery", "—", "—", "✅", "✅"],
        ["Mechanical Load Index (MLI)", "—", "—", "✅", "✅"],
        ["Metabolic Load Score", "—", "—", "✅", "✅"],
        ["Neural fatigue model", "—", "—", "✅", "✅"],
        ["Catapult API live sync", "—", "—", "✅", "✅"],
        ["Match & opponent analytics (StatsBomb / Wyscout)", "—", "—", "—", "✅"],
        ["Player season & transfer analytics (StatsBomb / Wyscout)", "—", "—", "—", "✅"],
        ["VALD assessment suite (RTP, ForceFrame bands, Load-Velocity)", "—", "—", "—", "✅"],
        ["🧠 AI Player Summary", "—", "—", "—", "✅"],
        ["💬 AI Q&A (8 curated questions)", "—", "—", "—", "✅"],
        ["🧠 Decel Narrative AI", "—", "—", "—", "✅"],
        ["Tomorrow's verdict forecast", "—", "—", "—", "✅"],
        ["Cross-team analytics", "—", "—", "—", "✅"],
        ["Multiple GPS integrations", "—", "—", "—", "✅"],
        ["Automation & alerts", "—", "—", "—", "✅"],
      ],
    },
    demo: {
      title: "Book a demo",
      sub: "Tell us about your team — we’ll set up a walkthrough and recommend the right plan.",
      leftTitle: "What happens next?",
      leftBullets: ["20–30 min walkthrough", "Review your workflow (match week, travel, RTP)", "Rollout recommendation"],
      formTitle: "Request a demo",
      planLabel: "Plan",
      name: "Name",
      email: "Email",
      org: "Club / Organization",
      sport: "Sport",
      message: "Message (optional)",
      submit: "Submit request",
      sending: "Sending…",
      success: "✅ Request sent. We’ll get back to you shortly.",
      requiredName: "Name is required.",
      requiredEmail: "Valid email is required.",
      requiredOrg: "Club / Organization is required.",
    },
    footer: "Performance intelligence and decision support for modern team operations.",
    sports: ["Football", "Basketball", "Handball", "Volleyball", "Other"],
    preview: {
      title: "MicroPulse",
      decision: "Decision output",
      coach: "Coach control",
      team: "Team ready",
    },
  },

  IS: {
    nav: {
      back: "Til baka",
      pricing: "Verðskrá",
      demo: "Bóka demo",
      signIn: "Innskrá",
      getStarted: "Byrja frítt",
    },
    hero: {
      title: "Sjáðu hver er tilbúinn að æfa í dag, og af hverju.",
      sub: "Einfaldar leiðir fyrir félög af öllum stærðum. Greiddu mánaðarlega, eða árlega og fáðu tvo mánuði frítt.",
      chips: ["Aðalþjálfarar", "Styrktar- og frammistöðuteymi", "Heilbrigðisteymi"],
    },
    positioning: {
      line1: "MicroPulse er meira en mælingar.",
      line2: "Kerfið breytir daglegum gögnum í skýra æfingaákvörðun fyrir hvern leikmann, með ástæðunum.",
    },
    sportToggle: {
      label: "Umhverfi íþróttar",
      outdoor: "Utandyra (Fótbolti, Rugby…)",
      indoor: "Innanhúss (Körfubolti, Handbolti, Blak…)",
    },
    plans: {
      title: "Leiðir",
      sub: "Byrjaðu frítt og bættu við þegar þú þarft meira. Allar leiðir sýna ástæðurnar á bak við hverja niðurstöðu.",
      recommended: "Mælt með",
      detailsLabel: "Sýna nánar",
      hideDetailsLabel: "Fela nánar",
      founding: {
        title: "Stofnfélög",
        body: "Fyrstu 10 félögin fá fullan Elite-aðgang á Pro-verði (29.900 kr. á mánuði), fastlæst í 24 mánuði, gegn mánaðarlegri endurgjöf og stuttri reynslusögu. Nefndu það í demo-beiðninni.",
      },
      free: {
        name: "Free",
        pricePrimary: "€0 / mánuð",
        priceSecondary: "Fyrir smærri lið og akademíur",
        note: "Byrjaðu með daglegri skráningu og readiness-lit fyrir hvern leikmann.",
        bullets: [
          "Dagleg skráning leikmanna",
          "Readiness-litur fyrir hvern leikmann",
          "Yfirsýn yfir liðið",
          "Allt að 15 leikmenn",
        ],
        cta: "Byrja með Free",
      },
      lite: {
        name: "Lite (Club)",
        pricePrimary: "€79 / mánuð",
        priceLocal: "11.900 kr / mánuð",
        priceAnnual: "eða 119.000 kr / ár (2 mánuðir frítt)",
        priceSecondary: "Fyrir lið í neðri deildum og innanhússlið",
        note: "Virkar með RPE eingöngu eða með venjulegum Catapult-skýrslum. Færist sjálfkrafa upp í Pro þegar ítarlegri GPS-gögn berast.",
        bullets: [
          "Allt í Free, og að auki:",
          "Ótakmarkaður fjöldi leikmanna",
          "Þjálfarayfirlit: hver er tilbúinn í dag og af hverju",
          "Álag hvers leikmanns, með eða án GPS",
          "Tillögur að æfingu sem taka mið af readiness",
          "Stökkmælingar (CMJ) og viðvaranir",
          "Endurhæfingaráætlanir og skilaboð til leikmanna",
        ],
        detailsNote: "Byggt á Gabbett 2016, Malone 2017 og Foster 1998.",
        details: [
          "Adaptive Training Engine",
          "Quadrant-yfirlit: ACWR á magnás fyrir hvern leikmann",
          "HSR Intelligence: álag á aftanlæri og mjúkvefi fyrir hvern leikmann",
          "Einhæfni og álag (Foster) úr sRPE × tíma",
          "MD HSR samanburður: % af HSR leikdags",
          "Álagstafla hópsins 7d / 28d / ACWR",
          "Catapult CSV upphleðsla (hvaða Activity Report sem er)",
          "VALD / CMJ flipi",
          "Tvíátta viðvaranir: of mikið og of lítið álag",
          "Leikjavika (uppsetning viku, sjónvarpsskjár, skilaboð)",
          "Sveiflur leikmanna",
          "Útskýranlegar niðurstöður með „hvað ef“",
          "Endurhæfing yfir marga daga með gagnreyndum sniðmátum",
        ],
        cta: "Byrja Lite",
      },
      pro: {
        name: "Pro (Team)",
        pricePrimary: "€199 / mánuð",
        priceLocal: "29.900 kr / mánuð",
        priceAnnual: "eða 299.000 kr / ár (2 mánuðir frítt)",
        priceSecondary: "Fyrir lið með Premium Catapult GPS, hvaða íþrótt sem er",
        note: "Bætir við hemlunar- og stefnubreytingaálagi, svo þú sérð falinn kostnað hverrar æfingar, ekki bara vegalengdina.",
        bullets: [
          "Allt í Lite, og að auki:",
          "Bein tenging við Catapult: álag gærdagsins birtist sjálfkrafa",
          "Hemlunar- og stefnubreytingaálag hvers leikmanns",
          "Snemmbúnar þreytuviðvaranir úr GPS-gögnum",
          "Innanhússálag fyrir íþróttir með IMU-búnað",
          "VALD-próf fyrir nára og aftanlæri",
        ],
        detailsNote: "Hemlunarverkfærin byggja á McBurnie 2022; quadrant-yfirlit eftir Vanrenterghem 2017.",
        details: [
          "Decel Intelligence: 5-vídda hemlunarálag miðað við eigið norm",
          "Sharp Cut: magn snöggra stefnubreytinga miðað við eigið norm",
          "MPE Recovery: snemmbúin þreyta úr endurheimtartíma",
          "Taugaþreytulíkan",
          "GPS-álag: 7D / 28D / ACWR fyrir leikmann og lið",
          "Mechanical Load Index (MLI): hemlun, hröðun, stefnubreytingar, PlayerLoad",
          "Metabolic Load Score: HMLD og tegund þreytu",
          "Quadrant-yfirlit með B2-3 ás",
          "Innanhússálag (FMP, aðeins IMU)",
          "Catapult API + CSV upphleðsla",
          "VALD ForceFrame (nári) + NordBord (aftanlæri)",
          "Álag gærdagsins sótt sjálfkrafa frá Catapult",
        ],
        cta: "Bóka demo",
      },
      elite: {
        name: "Elite (Academy)",
        pricePrimary: "Frá €590 / mánuð",
        priceLocal: "88.500 kr / mánuð",
        priceAnnual: "eða frá 885.000 kr / ár (2 mánuðir frítt)",
        priceSecondary: "Fyrir atvinnufélög og félög með mörg lið",
        note: "Þrjú lið á einum aðgangi, auk leikgreiningar og gervigreindarsamantekta sem útskýra hvern leikmann á mannamáli.",
        bullets: [
          "Allt í Pro, og að auki:",
          "3 lið innifalin (karlar, konur og einn yngri flokkur)",
          "Leik- og andstæðingagreining (StatsBomb / Wyscout)",
          "Endurkomupróf með VALD",
          "Samantektir á mannamáli, alltaf merktar sem gervigreind",
          "Yfirlit fyrir félagið og forgangsþjónusta",
          "Aukalið: 14.900 kr / mánuð",
        ],
        detailsNote: "Reglur ákveða hverja niðurstöðu. Gervigreind útskýrir hana aðeins og vísar í gögnin.",
        details: [
          "Skýrslur um stakan leik, tímabil, bestu leiki og andstæðinga",
          "Greining á leikmönnum yfir tímabil og vegna félagaskipta",
          "VALD-pakki: endurkoma, ForceFrame viðmið, kraft-/hraðaprófíll",
          "Dagleg samantekt fyrir hvern leikmann (gervigreind)",
          "8 spurningar um hvern leikmann (síðasti leikur, mesta áhætta, mínútugeta, öruggasta æfing í dag…)",
          "Túlkun á hemlunartölum (gervigreind)",
          "Spá um niðurstöðu morgundagsins",
          "Greining þvert á lið og skýrslur fyrir stjórnendur",
          "Sjálfvirkni og snjallar viðvaranir",
          "Margar gagnalindir (GPS, VALD, innra álag o.fl.)",
          "Yfirsýn heilbrigðis- og frammistöðuteymis yfir öll lið",
          "Sérsniðin innleiðing",
        ],
        cta: "Tala við okkur um Elite",
      },
      trustLine: "Einn vettvangur fyrir mælingar, æfingaákvarðanir og frammistöðu.",
    },
    compare: {
      title: "Stutt samanburður",
      // 5 dálkar: feature, Free, Lite, Pro, Elite (4-tier struktúr, May 2026)
      rows: [
        ["Daglegt player check-in", "✅", "✅", "✅", "✅"],
        ["Coach dashboard", "—", "✅", "✅", "✅"],
        ["Adaptive Training Engine", "—", "✅", "✅", "✅"],
        ["Squad Load 7d/28d/ACWR tafla", "—", "✅", "✅", "✅"],
        ["Quadrant View — volume axis", "—", "✅", "✅", "✅"],
        ["HSR Intelligence — hamstring/soft-tissue radar", "—", "✅", "✅", "✅"],
        ["Foster Monotony + Strain — einhæfni og álag (strain) úr RPE", "—", "✅", "✅", "✅"],
        ["MD HSR Comparison — periodization helper", "—", "✅", "✅", "✅"],
        ["Catapult CSV upload (hvaða plan sem er)", "—", "✅", "✅", "✅"],
        ["GPS Load Monitoring — ACWR", "—", "✅", "✅", "✅"],
        ["VALD / CMJ monitoring", "—", "✅", "✅", "✅"],
        ["CMJ Required tilkynningar", "—", "✅", "✅", "✅"],
        ["Snjall push notifications", "—", "✅", "✅", "✅"],
        ["Tvíátta tilkynningar (yfir+undir-álag)", "—", "✅", "✅", "✅"],
        ["Útskýranleg readiness decisions", "—", "✅", "✅", "✅"],
        ["Counterfactual útskýringar", "—", "✅", "✅", "✅"],
        ["Multi-day rehab assignments", "—", "✅", "✅", "✅"],
        ["Decel Intelligence — 5-dim braking radar", "—", "—", "✅", "✅"],
        ["Quadrant View — B2-3 axis", "—", "—", "✅", "✅"],
        ["Indoor Load síða (FMP / IMU bands)", "—", "—", "✅", "✅"],
        ["Sharp Cut load", "—", "—", "✅", "✅"],
        ["MPE Recovery", "—", "—", "✅", "✅"],
        ["Mechanical Load Index (MLI)", "—", "—", "✅", "✅"],
        ["Metabolic Load Score", "—", "—", "✅", "✅"],
        ["Neural fatigue model", "—", "—", "✅", "✅"],
        ["Catapult API live sync", "—", "—", "✅", "✅"],
        ["Leik- & andstæðingagreining (StatsBomb / Wyscout)", "—", "—", "—", "✅"],
        ["Leikmanna-tímabils- & félagaskiptagreining (StatsBomb / Wyscout)", "—", "—", "—", "✅"],
        ["VALD mælingapakki (RTP, ForceFrame bönd, kraft-/hraði)", "—", "—", "—", "✅"],
        ["🧠 AI Player Summary", "—", "—", "—", "✅"],
        ["💬 AI Q&A (8 spurningar)", "—", "—", "—", "✅"],
        ["🧠 Decel Narrative AI", "—", "—", "—", "✅"],
        ["Spá fyrir morgundag", "—", "—", "—", "✅"],
        ["Cross-team analytics", "—", "—", "—", "✅"],
        ["Margar GPS tengingar", "—", "—", "—", "✅"],
        ["Automation & alerts", "—", "—", "—", "✅"],
      ],
    },
    demo: {
      title: "Bóka demo",
      sub: "Segðu okkur frá liðinu — við stillum upp kynningu og leggjum til rétta leið.",
      leftTitle: "Hvað gerist næst?",
      leftBullets: ["20–30 mín kynning", "Förum yfir vinnuflæði (leikjavika, ferðalög, RTP)", "Tillaga að innleiðingu"],
      formTitle: "Beiðni um demo",
      planLabel: "Leið",
      name: "Nafn",
      email: "Netfang",
      org: "Klúbbur / Skipulag",
      sport: "Íþrótt",
      message: "Skilaboð (valfrjálst)",
      submit: "Senda beiðni",
      sending: "Sendi…",
      success: "✅ Beiðni send. Við höfum samband fljótlega.",
      requiredName: "Nafn vantar.",
      requiredEmail: "Gilt netfang vantar.",
      requiredOrg: "Klúbbur / skipulag vantar.",
    },
    footer: "Performance intelligence og ákvörðunarstuðningur fyrir daglegan teymisrekstur.",
    sports: ["Fótbolti", "Körfubolti", "Handbolti", "Blak", "Annað"],
    preview: {
      title: "MicroPulse",
      decision: "Ákvörðun",
      coach: "Coach stjórn",
      team: "Ready fyrir lið",
    },
  },
} as const;

function useSmoothScroll() {
  React.useEffect(() => {
    function onClick(e: MouseEvent) {
      const a = (e.target as HTMLElement)?.closest?.('a[href^="#"]') as HTMLAnchorElement | null;
      if (!a) return;
      const href = a.getAttribute("href") || "";
      const id = href.replace("#", "");
      const el = document.getElementById(id);
      if (!el) return;

      e.preventDefault();
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      history.replaceState(null, "", href);
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
}

function classNames(...xs: Array<string | false | null | undefined>) {
  return xs.filter(Boolean).join(" ");
}

export default function PricingPage() {
  const [lang, setLang] = React.useState<Lang>("EN");
  const t = COPY[lang];

  useSmoothScroll();

  React.useEffect(() => {
    const saved = typeof window !== "undefined" ? window.localStorage.getItem("mp_lang") : null;
    if (saved === "IS" || saved === "EN") setLang(saved);
  }, []);
  React.useEffect(() => {
    if (typeof window !== "undefined") window.localStorage.setItem("mp_lang", lang);
  }, [lang]);

  const [loading, setLoading] = React.useState(false);
  const [sent, setSent] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [plan, setPlan] = React.useState<PlanKey>("pro");
  const [sportEnv, setSportEnv] = React.useState<"outdoor" | "indoor">("outdoor");

  const [form, setForm] = React.useState<{
    name: string;
    email: string;
    org: string;
    sport: string;
    message: string;
  }>({
    name: "",
    email: "",
    org: "",
    sport: COPY[lang].sports[0],
    message: "",
  });

  React.useEffect(() => {
    setForm((p) => ({ ...p, sport: COPY[lang].sports[0] }));
  }, [lang]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSent(false);

    if (!form.name.trim()) return setError(t.demo.requiredName);
    if (!form.email.trim() || !form.email.includes("@")) return setError(t.demo.requiredEmail);
    if (!form.org.trim()) return setError(t.demo.requiredOrg);

    try {
      setLoading(true);

      const res = await fetch("/api/public/demo-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim(),
          org: form.org.trim(),
          sport: form.sport?.trim() || null,
          message: form.message?.trim() || null,
          plan,
          sport_env: sportEnv,
          lang,
          source: "pricing_page",
        }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Something went wrong.");
      }

      setSent(true);
      setForm({ name: "", email: "", org: "", sport: COPY[lang].sports[0], message: "" });
      setPlan("pro");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  const Plans = React.useMemo(() => {
    // 4-tier structure (May 2026 restructure): Free / Lite / Pro / Elite.
    // Pricing is anchored to data tier (Lite Catapult plan vs Premium
    // Catapult plan), not sport — Pro Indoor was retired because it had
    // no Iceland addressable market and required Premium Catapult IMU
    // plans that no Iceland indoor club had. The sportEnv toggle is now
    // informational only — adds an indoor note to GPS-dependent items
    // in the comparison table, doesn't switch tier pricing.
    return [
      {
        key: "free" as const,
        dark: false,
        recommended: false,
        name: t.plans.free.name,
        pricePrimary: t.plans.free.pricePrimary,
        priceSecondary: t.plans.free.priceSecondary,
        note: t.plans.free.note,
        bullets: t.plans.free.bullets,
        cta: { label: t.plans.free.cta, href: "/signup" },
      },
      {
        key: "lite" as const,
        dark: false,
        recommended: false,
        name: t.plans.lite.name,
        pricePrimary: t.plans.lite.pricePrimary,
        priceLocal: t.plans.lite.priceLocal,
        priceAnnual: t.plans.lite.priceAnnual,
        priceSecondary: t.plans.lite.priceSecondary,
        note: t.plans.lite.note,
        bullets: t.plans.lite.bullets,
        details: t.plans.lite.details,
        detailsNote: t.plans.lite.detailsNote,
        cta: { label: t.plans.lite.cta, href: "/signup" },
      },
      {
        key: "pro" as const,
        dark: true,
        recommended: true,
        name: t.plans.pro.name,
        pricePrimary: t.plans.pro.pricePrimary,
        priceLocal: t.plans.pro.priceLocal,
        priceAnnual: t.plans.pro.priceAnnual,
        priceSecondary: t.plans.pro.priceSecondary,
        note: t.plans.pro.note,
        bullets: t.plans.pro.bullets,
        details: t.plans.pro.details,
        detailsNote: t.plans.pro.detailsNote,
        cta: { label: t.plans.pro.cta, href: "#demo" },
      },
      {
        key: "elite" as const,
        dark: false,
        recommended: false,
        name: t.plans.elite.name,
        pricePrimary: t.plans.elite.pricePrimary,
        priceLocal: t.plans.elite.priceLocal,
        priceAnnual: t.plans.elite.priceAnnual,
        priceSecondary: t.plans.elite.priceSecondary,
        note: t.plans.elite.note,
        indoorNote: sportEnv === "indoor" ? (lang === "IS" ? "GPS tengingar eiga ekki við innanhúss — allir aðrir Elite eiginleikar að fullu tiltækir." : "GPS provider integrations not applicable for indoor sports — all other Elite features fully available.") : undefined,
        bullets: t.plans.elite.bullets,
        details: t.plans.elite.details,
        detailsNote: t.plans.elite.detailsNote,
        cta: { label: t.plans.elite.cta, href: "#demo" },
      },
    ];
  }, [t, sportEnv, lang]);

  return (
    <main className="min-h-screen bg-white text-neutral-900">
      {/* Top bar */}
      <header className="sticky top-0 z-50 border-b bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/home" className="flex items-center gap-2">
            <div className="relative h-7 w-7 overflow-hidden rounded-lg bg-emerald-500/90">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.45),transparent_55%)]" />
            </div>
                <span className="font-semibold tracking-tight">{MICROPULSE_PRODUCT_IDENTITY.name}</span>
          </Link>

          <div className="flex items-center gap-3">
            {/* Lang toggle */}
            <div className="flex items-center rounded-xl border bg-white p-1">
              <button
                onClick={() => setLang("IS")}
                className={classNames(
                  "rounded-lg px-2.5 py-1 text-xs transition",
                  lang === "IS" ? "bg-neutral-900 text-white" : "text-neutral-600 hover:text-black"
                )}
              >
                IS
              </button>
              <button
                onClick={() => setLang("EN")}
                className={classNames(
                  "rounded-lg px-2.5 py-1 text-xs transition",
                  lang === "EN" ? "bg-neutral-900 text-white" : "text-neutral-600 hover:text-black"
                )}
              >
                EN
              </button>
            </div>

            <Link href="/login" className="rounded-xl border bg-white px-4 py-2 text-sm hover:bg-neutral-50">
              {t.nav.signIn}
            </Link>
            <a
              href="#demo"
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 shadow-[0_18px_40px_rgba(37,99,235,0.25)]"
            >
              {t.nav.demo}
            </a>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b">
        <div className="absolute inset-0">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_15%,rgba(59,130,246,0.10),transparent_55%),radial-gradient(circle_at_75%_20%,rgba(16,185,129,0.10),transparent_55%)]" />
          <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-neutral-50 to-transparent" />
        </div>

        <div className="relative mx-auto max-w-6xl px-6 py-14">
          <div className="grid gap-8 md:grid-cols-2 md:items-end">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border bg-white px-3 py-1 text-xs text-neutral-600">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {t.nav.pricing}
              </div>

              <h1 className="mt-4 text-3xl font-semibold tracking-tight md:text-5xl">{t.hero.title}</h1>
              <p className="mt-4 max-w-xl text-neutral-600">{t.hero.sub}</p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/signup"
                  className="rounded-2xl bg-neutral-900 px-6 py-3 text-sm text-white hover:bg-neutral-800"
                >
                  {t.nav.getStarted}
                </Link>
                <a href="#demo" className="rounded-2xl border px-6 py-3 text-sm hover:bg-neutral-50">
                  {t.nav.demo}
                </a>
              </div>

              {/* Personal trainers have their own (free, early-access) offer. */}
              {PT_SELF_SERVE_PUBLIC && (
                <Link
                  href="/personal-trainers"
                  className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm text-neutral-800 hover:bg-primary/10"
                >
                  <span>
                    <span className="font-semibold">{lang === "IS" ? "Einkaþjálfari eða styrktarþjálfari?" : "Personal trainer or S&C coach?"}</span>{" "}
                    {lang === "IS" ? "Frítt á meðan á prufutíma stendur." : "Free while in early access."}
                  </span>
                  <span className="shrink-0 font-semibold text-primary">→</span>
                </Link>
              )}

              <div className="mt-6 flex flex-wrap gap-2 text-xs text-neutral-600">
                {t.hero.chips.map((c) => (
                  <span key={c} className="rounded-full border bg-white px-3 py-1">
                    {c}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border bg-white p-6 shadow-sm">
              <div className="text-sm font-semibold">{t.preview.title}</div>
              <div className="mt-3 grid gap-3 text-sm text-neutral-700">
                <div className="flex items-center justify-between rounded-2xl border bg-neutral-50 px-4 py-3">
                  <span>{t.preview.decision}</span>
                  <span className="rounded-xl bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                    Full / Reduced / Recovery
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-2xl border bg-neutral-50 px-4 py-3">
                  <span>{t.preview.coach}</span>
                  <span className="rounded-xl bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-800">
                    Override + Lock
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-2xl border bg-neutral-50 px-4 py-3">
                  <span>{t.preview.team}</span>
                  <span className="rounded-xl bg-neutral-900 px-3 py-1 text-xs font-semibold text-white">
                    Multi-sport
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Positioning line */}
      <section className="border-b bg-white">
        <div className="mx-auto max-w-6xl px-6 py-10">
          <div className="rounded-3xl border bg-neutral-50 px-6 py-8 text-center">
            <p className="text-base font-semibold tracking-tight md:text-lg">
              {t.positioning.line1}
              <br />
              {t.positioning.line2}
            </p>
          </div>
        </div>
      </section>

      {/* Plans */}
      <section id="plans" className="bg-white">
        <div className="mx-auto max-w-6xl px-6 py-14">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <h2 className="text-2xl font-semibold md:text-3xl">{t.plans.title}</h2>
              <p className="mt-2 text-sm text-neutral-600">{t.plans.sub}</p>
            </div>

            {/* Sport environment toggle */}
            <div className="flex flex-col items-end gap-1.5">
              <span className="text-xs text-neutral-500">{t.sportToggle.label}</span>
              <div className="flex items-center rounded-xl border bg-neutral-50 p-1 text-sm">
                <button
                  onClick={() => setSportEnv("outdoor")}
                  className={classNames(
                    "rounded-lg px-3 py-1.5 text-xs font-medium transition",
                    sportEnv === "outdoor" ? "bg-white shadow-sm text-neutral-900 border" : "text-neutral-500 hover:text-neutral-700"
                  )}
                >
                  {t.sportToggle.outdoor}
                </button>
                <button
                  onClick={() => setSportEnv("indoor")}
                  className={classNames(
                    "rounded-lg px-3 py-1.5 text-xs font-medium transition",
                    sportEnv === "indoor" ? "bg-white shadow-sm text-neutral-900 border" : "text-neutral-500 hover:text-neutral-700"
                  )}
                >
                  {t.sportToggle.indoor}
                </button>
              </div>
            </div>
          </div>

          {/* 4-tier grid (May 2026 restructure) — Free / Lite / Pro / Elite
              side-by-side on desktop. Stacks 1-col on mobile, 2-col on small
              tablets, 4-col from md breakpoint up. Smaller gap so all four
              cards fit comfortably even with narrow content widths. */}
          <div className="mt-8 grid gap-4 sm:grid-cols-2 md:grid-cols-4">
            {Plans.map((p) => (
              <div
                key={p.key}
                className={classNames(
                  "relative rounded-3xl border p-6 shadow-sm",
                  p.dark ? "bg-neutral-900 text-white border-neutral-900" : "bg-white"
                )}
              >
                {p.recommended ? (
                  <div className="absolute -top-3 left-6 rounded-full bg-blue-600 px-3 py-1 text-xs font-semibold text-white">
                    {t.plans.recommended}
                  </div>
                ) : null}

                <div className={classNames("text-sm font-semibold", p.dark ? "text-white" : "text-neutral-900")}>
                  {p.name}
                </div>

                <div className="mt-2 text-3xl font-semibold">{p.pricePrimary}</div>
                {p.priceLocal ? (
                  <div className={classNames("mt-0.5 text-xs", p.dark ? "text-white/55" : "text-neutral-400")}>
                    {p.priceLocal}
                  </div>
                ) : null}
                {"priceAnnual" in p && p.priceAnnual ? (
                  <div className={classNames("mt-0.5 text-xs font-medium", p.dark ? "text-white/80" : "text-emerald-700")}>
                    {p.priceAnnual}
                  </div>
                ) : null}
                <div className={classNames("mt-1 text-sm", p.dark ? "text-white/70" : "text-neutral-500")}>
                  {p.priceSecondary}
                </div>

                <div className={classNames("mt-3 text-sm", p.dark ? "text-white/70" : "text-neutral-600")}>
                  {p.note}
                </div>

                {"indoorNote" in p && p.indoorNote ? (
                  <div className="mt-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800">
                    {p.indoorNote}
                  </div>
                ) : null}

                <ul className={classNames("mt-6 space-y-2 text-sm", p.dark ? "text-white/90" : "text-neutral-700")}>
                  {p.bullets.map((b) => (
                    <li key={b} className="flex gap-2">
                      <span
                        className={classNames(
                          "mt-0.5 h-5 w-5 rounded-md flex items-center justify-center text-xs",
                          p.dark
                            ? "bg-white/10"
                            : "bg-emerald-50 text-emerald-700 border border-emerald-100"
                        )}
                      >
                        ✓
                      </span>
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>

                {"details" in p && p.details ? (
                  <details className="group mt-4">
                    <summary
                      className={classNames(
                        "cursor-pointer select-none text-xs font-medium underline-offset-2 hover:underline",
                        p.dark ? "text-white/70" : "text-neutral-500"
                      )}
                    >
                      <span className="group-open:hidden">{t.plans.detailsLabel}</span>
                      <span className="hidden group-open:inline">{t.plans.hideDetailsLabel}</span>
                    </summary>
                    {p.detailsNote ? (
                      <p className={classNames("mt-2 text-xs italic", p.dark ? "text-white/60" : "text-neutral-500")}>{p.detailsNote}</p>
                    ) : null}
                    <ul className={classNames("mt-2 list-disc space-y-1 pl-4 text-xs", p.dark ? "text-white/70" : "text-neutral-600")}>
                      {p.details.map((d) => (
                        <li key={d}>{d}</li>
                      ))}
                    </ul>
                  </details>
                ) : null}

                <div className="mt-7">
                  {p.cta.href.startsWith("#") ? (
                    <a
                      href={p.cta.href}
                      className={classNames(
                        "block rounded-2xl px-4 py-3 text-center text-sm transition",
                        p.dark ? "bg-blue-600 text-white hover:bg-blue-700" : "border bg-white hover:bg-neutral-50"
                      )}
                    >
                      {p.cta.label}
                    </a>
                  ) : (
                    <Link
                      href={p.cta.href}
                      className={classNames(
                        "block rounded-2xl px-4 py-3 text-center text-sm transition",
                        p.dark ? "bg-blue-600 text-white hover:bg-blue-700" : "border bg-white hover:bg-neutral-50"
                      )}
                    >
                      {p.cta.label}
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 rounded-3xl border border-emerald-200 bg-emerald-50 px-6 py-5 text-sm text-emerald-900">
            <span className="font-semibold">{t.plans.founding.title}:</span> {t.plans.founding.body}
          </div>

          <div className="mt-10 text-center text-sm text-neutral-500">{t.plans.trustLine}</div>

          <div className="mt-8 rounded-3xl border bg-neutral-50 p-6 text-center">
            <h3 className="text-lg font-semibold text-neutral-900">
              {lang === "IS" ? "Ertu ekki viss hvaða leið hentar teyminu?" : "Not sure which plan fits your team?"}
            </h3>
            <p className="mt-2 text-sm text-neutral-600">
              {lang === "IS"
                ? "Byrjaðu með Free eða bókaðu demo til að sjá hvernig MicroPulse styður staff og leikmenn í daglegum rekstri."
                : "Start with Free or talk to us about how MicroPulse can support your performance staff and athletes."}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              <Link href="/signup" className="rounded-2xl border bg-white px-5 py-2.5 text-sm text-neutral-900 hover:bg-neutral-100">
                {lang === "IS" ? "Byrja með Free" : "Start Free"}
              </Link>
              <a href="#demo" className="rounded-2xl bg-blue-600 px-5 py-2.5 text-sm text-white hover:bg-blue-700">
                {lang === "IS" ? "Bóka Demo" : "Book a Demo"}
              </a>
            </div>
          </div>

          {/* Compare — 5-column 4-tier grid (May 2026) */}
          <details className="mt-10 rounded-3xl border bg-neutral-50 p-6 md:p-8">
            <summary className="cursor-pointer select-none text-lg font-semibold">{t.compare.title}</summary>
            <div className="mt-5 overflow-hidden rounded-2xl border bg-white">
              <div className="grid grid-cols-5 gap-0 border-b bg-neutral-50 px-4 py-3 text-xs font-semibold text-neutral-600">
                <div>Feature</div>
                <div className="text-center">Free</div>
                <div className="text-center">Lite (Club)</div>
                <div className="text-center">Pro (Team)</div>
                <div className="text-center">Elite (Academy)</div>
              </div>
              {t.compare.rows.map((r) => (
                <div key={r[0]} className="grid grid-cols-5 gap-0 border-b px-4 py-3 text-sm">
                  <div className="text-neutral-700">{r[0]}</div>
                  <div className="text-center">{r[1]}</div>
                  <div className="text-center">{r[2]}</div>
                  <div className="text-center">{r[3]}</div>
                  <div className="text-center">{r[4]}</div>
                </div>
              ))}
            </div>
          </details>
        </div>
      </section>

      {/* Demo */}
      <section id="demo" className="border-t bg-white">
        <div className="mx-auto max-w-6xl px-6 py-14">
          <div className="grid gap-10 md:grid-cols-2">
            <div>
              <h2 className="text-2xl font-semibold md:text-3xl">{t.demo.title}</h2>
              <p className="mt-3 text-neutral-600">{t.demo.sub}</p>

              <div className="mt-6 rounded-3xl border bg-neutral-50 p-6">
                <div className="text-sm font-semibold">{t.demo.leftTitle}</div>
                <ul className="mt-3 space-y-2 text-sm text-neutral-700">
                  {t.demo.leftBullets.map((b) => (
                    <li key={b}>✅ {b}</li>
                  ))}
                </ul>
              </div>
            </div>

            <form onSubmit={onSubmit} className="rounded-3xl border bg-white p-6 shadow-sm">
              <div className="text-sm font-semibold">{t.demo.formTitle}</div>

              <div className="mt-5 grid gap-4">
                <div className="grid gap-2">
                  <label className="text-xs text-neutral-600">{t.demo.planLabel}</label>
                  <select
                    className="rounded-xl border px-3 py-2 text-sm"
                    value={plan}
                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setPlan(e.target.value as PlanKey)}
                  >
                    <option value="free">Free</option>
                    <option value="lite">Lite (Club)</option>
                    <option value="pro">Pro</option>
                    <option value="elite">Elite</option>
                  </select>
                </div>

                <div className="grid gap-2">
                  <label className="text-xs text-neutral-600">{t.demo.name}</label>
                  <input
                    className="rounded-xl border px-3 py-2 text-sm"
                    value={form.name}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder={lang === "IS" ? "Fullt nafn" : "Full name"}
                  />
                </div>

                <div className="grid gap-2">
                  <label className="text-xs text-neutral-600">{t.demo.email}</label>
                  <input
                    className="rounded-xl border px-3 py-2 text-sm"
                    value={form.email}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setForm((p) => ({ ...p, email: e.target.value }))
                    }
                    placeholder={lang === "IS" ? "nafn@klubbur.is" : "name@club.com"}
                  />
                </div>

                <div className="grid gap-2">
                  <label className="text-xs text-neutral-600">{t.demo.org}</label>
                  <input
                    className="rounded-xl border px-3 py-2 text-sm"
                    value={form.org}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm((p) => ({ ...p, org: e.target.value }))}
                    placeholder={lang === "IS" ? "Klúbbur / Akademía" : "Club / Academy"}
                  />
                </div>

                <div className="grid gap-2">
                  <label className="text-xs text-neutral-600">{t.demo.sport}</label>
                  <select
                    className="rounded-xl border px-3 py-2 text-sm"
                    value={form.sport}
                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                      setForm((p) => ({ ...p, sport: e.target.value }))
                    }
                  >
                    {COPY[lang].sports.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-2">
                  <label className="text-xs text-neutral-600">{t.demo.message}</label>
                  <textarea
                    className="min-h-[110px] rounded-xl border px-3 py-2 text-sm"
                    value={form.message}
                    onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                      setForm((p) => ({ ...p, message: e.target.value }))
                    }
                    placeholder={
                      lang === "IS"
                        ? "Hvað viltu leysa? Leikjaviku? RTP? Ferðalög?"
                        : "What are you trying to solve? Match-week? RTP? Travel?"
                    }
                  />
                </div>

                {error ? (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
                ) : null}

                {sent ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                    {t.demo.success}
                  </div>
                ) : null}

                <button
                  disabled={loading}
                  className="rounded-2xl bg-blue-600 px-4 py-3 text-sm text-white hover:bg-blue-700 disabled:opacity-60"
                  type="submit"
                >
                  {loading ? t.demo.sending : t.demo.submit}
                </button>

                <div className="text-xs text-neutral-500">
                  {lang === "IS"
                    ? "Með því að senda samþykkir þú að við höfum samband varðandi MicroPulse."
                    : "By submitting, you agree that we may contact you about MicroPulse."}
                </div>
              </div>
            </form>
          </div>
        </div>
      </section>

      <footer className="border-t py-10 text-center text-xs text-neutral-500">
        © {new Date().getFullYear()} MicroPulse • {t.footer}
        <div className="mt-2">
          <Link href="/methodology" className="text-neutral-500 underline hover:text-neutral-900">
            {lang === "IS" ? "Aðferðafræði og vísindagrunnur" : "Methodology & science basis"}
          </Link>
        </div>
      </footer>
    </main>
  );
}
