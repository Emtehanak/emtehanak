// مدينة الطاقة — the Energy City (queue #10 of 14, 2026-12-06).
//
// A power-grid simulation in four stations: build the city's
// power plants, run a full day against the real demand curve,
// learn the energy concepts, and sit a points-paying final quiz:
//  1) البناء والمدينة — the build station: with a starting grant
//     of 8,000 coins the student builds solar farms (40 MW, they
//     follow the sun factor hour by hour and sleep at night),
//     wind farms (35 MW, they follow the wind factor — stronger
//     toward the evening), a hydro dam (60 MW, dispatchable at
//     any hour), gas plants (80 MW, dispatchable but burning fuel
//     at ≈0.49 t of CO₂ per MWh) and battery stores (120 MWh
//     each, 40 MW charge/discharge, 90% storage efficiency).
//     A preview-hour slider drives a drawn city scene (sun/moon,
//     lit windows) so the day/night behaviour of every source is
//     visible before a single coin is spent.
//  2) تشغيل اليوم — run the day: a 24-hour playback against the
//     city's demand curve (night low 28 MW, midday 80 MW,
//     evening peak 95 MW at 19:00 — 1,492 MWh a day). Every hour
//     the grid dispatches in the real order: renewables first,
//     surplus charges the batteries, then the batteries
//     discharge, then the dam, then gas — whatever demand is
//     still unmet is a BLACKOUT hour (the houses go dark on the
//     chart and in the readouts). The day closes with a summary:
//     energy served, blackout hours, CO₂, clean share and the
//     three missions judged.
//  3) المهام والتحديات والبطاقات — three graduated missions
//     (a first fully-lit day → a clean day → the green energy
//     city), six hands-on challenges measured against the sim's
//     own runs, and six learn cards.
//  4) الاختبار الختامي — eight curriculum questions paying real
//     points through recordChallengeResult (kind "energycity").
// Progress persists on the device (localStorage key
// energycity.v1); finishing everything (3/3 missions, 6/6
// challenges, 6/6 cards, quiz best ≥ 6/8) earns the Energy City
// Engineer badge. Every threshold below was checked reachable
// against the sim's own model (see the note over MISSIONS).

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
BadgeCheck, BatteryCharging, BookOpen, Check, ChevronLeft, ChevronRight, CloudFog,
Coins, Droplets, Factory, Flame, Gauge, Leaf, Lightbulb, ListChecks, Moon, Pause,
Play, PlugZap, RotateCcw, Sparkles, Sun, Target, Trophy, Wind, X, Zap,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const num = (n: number, lang: Lang) =>
  new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 1 }).format(n);
const whole = (n: number, lang: Lang) =>
  new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 0 }).format(Math.round(n));

// ------------------------------------------------------------------
// The grid model — demand, sun and wind over one day (24 hours)
// ------------------------------------------------------------------
const START_BUDGET = 8000;

/** City demand in MW, hours 0..23: a quiet night (28 MW at
 *  03:00), the morning rise, the air-conditioning midday hump
 *  and the evening peak (95 MW at 19:00) when everyone is home. */
const DEMAND: number[] = [
  38, 34, 30, 28, 28, 32, 42, 55, 62, 66, 70, 74,
  78, 80, 78, 74, 72, 76, 88, 95, 92, 84, 66, 50,
];
/** Solar availability factor by hour: zero all night, full at
 *  noon — a solar farm only ever makes its capacity × this. */
const SUN_F: number[] = [
  0, 0, 0, 0, 0, 0.05, 0.2, 0.4, 0.6, 0.78, 0.9, 0.97,
  1, 1, 0.95, 0.86, 0.72, 0.5, 0.28, 0.08, 0, 0, 0, 0,
];
/** Wind availability factor by hour: the sea breeze builds
 *  through the afternoon and stays useful into the night. */
const WIND_F: number[] = [
  0.55, 0.6, 0.62, 0.6, 0.55, 0.5, 0.45, 0.4, 0.35, 0.3, 0.32, 0.38,
  0.45, 0.52, 0.58, 0.62, 0.66, 0.7, 0.68, 0.6, 0.55, 0.52, 0.5, 0.52,
];
const DAY_ENERGY = DEMAND.reduce((s, d) => s + d, 0); // 1,492 MWh
const PEAK_DEMAND = Math.max(...DEMAND); // 95 MW at 19:00
const GAS_CO2_PER_MWH = 0.49; // tonnes of CO₂ per MWh from gas
const BATTERY_EFFICIENCY = 0.9; // 10% of charged energy is lost

type PlantId = "solar" | "wind" | "hydro" | "gas" | "battery";
type Counts = Record<PlantId, number>;

interface PlantDef {
  id: PlantId;
  icon: typeof Sun;
  nameAr: string; nameEn: string;
  descAr: string; descEn: string;
  cost: number;
  capacityMw: number; // generation capacity (0 for the battery)
  color: string;
}

const PLANTS: PlantDef[] = [
  {
    id: "solar", icon: Sun,
    nameAr: "محطة طاقة شمسية", nameEn: "Solar farm",
    descAr: "تولّد بقدرتها الكاملة ظهرًا بس، وبتتبع الشمس ساعة بساعة — وبالليل بتنام خالص. نضيفة تمامًا ومن غير وقود.",
    descEn: "Makes its full capacity only at noon and follows the sun hour by hour — at night it sleeps completely. Perfectly clean, no fuel.",
    cost: 900, capacityMw: 40, color: "#f0ad1c",
  },
  {
    id: "wind", icon: Wind,
    nameAr: "مزرعة رياح", nameEn: "Wind farm",
    descAr: "توربينات بتولّد على قدّ قوة الرياح: أهدى الصبح، وأقوى العصر والليل. نضيفة، لكن إنتاجها بييجي ويروح مع الهوا.",
    descEn: "Turbines generating with the wind's strength: calmer in the morning, stronger in the afternoon and night. Clean, but its output comes and goes with the air.",
    cost: 1100, capacityMw: 35, color: "#4cc3e6",
  },
  {
    id: "hydro", icon: Droplets,
    nameAr: "سد مائي (طاقة مائية)", nameEn: "Hydro dam",
    descAr: "الماء المخزّن ورا السد بيشتغل وقت ما تطلب منه بالضبط — مصدر نضيف وتحت تحكمك في أي ساعة، زي السد العالي في أسوان.",
    descEn: "The water stored behind the dam works exactly when you ask it to — a clean source under your control at any hour, like the Aswan High Dam.",
    cost: 2600, capacityMw: 60, color: "#2b6cb0",
  },
  {
    id: "gas", icon: Flame,
    nameAr: "محطة غاز", nameEn: "Gas plant",
    descAr: "بتشتغل في أي وقت وبقدرة كبيرة — لكنها بتحرق غاز وبتطلّع حوالي ٠٫٤٩ طن CO₂ مع كل ميجاوات ساعة تولّدها.",
    descEn: "Runs at any time with big capacity — but it burns gas and releases about 0.49 tonnes of CO₂ for every MWh it generates.",
    cost: 1800, capacityMw: 80, color: "#a08b74",
  },
  {
    id: "battery", icon: BatteryCharging,
    nameAr: "بطاريات تخزين", nameEn: "Battery storage",
    descAr: "مش بتولّد كهرباء — بتخزّن فائض النهار (١٢٠ ميجاوات ساعة، بشحن وتفريغ لحد ٤٠ ميجاوات) وبتفرّغه وقت الذروة، وبنخسر ١٠٪ من اللي بيتخزّن.",
    descEn: "It generates nothing — it stores the day's surplus (120 MWh, charging and discharging up to 40 MW) and releases it at peak time, losing 10% of what is stored.",
    cost: 700, capacityMw: 0, color: "#39b54a",
  },
];
const PLANT_OF = (id: PlantId): PlantDef => PLANTS.find((p) => p.id === id) ?? PLANTS[0]!;

// ------------------------------------------------------------------
// One simulated day — pure: the same city always gives the same
// day, so the playback, the missions and the challenges all read
// the same numbers the student saw.
// Dispatch order every hour (how a real grid balances):
//   renewables → battery charge from surplus / battery discharge
//   → hydro → gas → unmet (blackout).
// ------------------------------------------------------------------
interface HourResult {
  hour: number;
  demand: number;
  solar: number; wind: number; hydro: number; gas: number;
  charge: number; discharge: number;
  battery: number; // stored MWh after this hour
  unmet: number;
  co2: number; // this hour's tonnes
}
interface DayTotals {
  served: number; unmet: number; blackoutHours: number;
  co2: number; cleanShare: number; // 0..1 of served energy
  solarTotal: number; windTotal: number; hydroTotal: number;
  gasTotal: number; chargedTotal: number; dischargedTotal: number;
  peakNoGas: boolean; batteryFull: boolean;
}

function simulateDay(counts: Counts): { hours: HourResult[]; totals: DayTotals } {
  const batteryCap = counts.battery * 120;
  const batteryRate = counts.battery * 40;
  let battery = 0;
  const hours: HourResult[] = [];
  const totals: DayTotals = {
    served: 0, unmet: 0, blackoutHours: 0, co2: 0, cleanShare: 0,
    solarTotal: 0, windTotal: 0, hydroTotal: 0, gasTotal: 0,
    chargedTotal: 0, dischargedTotal: 0, peakNoGas: false, batteryFull: false,
  };
  for (let h = 0; h < 24; h++) {
    const demand = DEMAND[h] ?? 0;
    const solar = counts.solar * PLANT_OF("solar").capacityMw * (SUN_F[h] ?? 0);
    const wind = counts.wind * PLANT_OF("wind").capacityMw * (WIND_F[h] ?? 0);
    const renew = solar + wind;
    let charge = 0, discharge = 0, hydro = 0, gas = 0, unmet = 0;
    if (renew >= demand) {
      const surplus = renew - demand;
      charge = Math.min(surplus, batteryRate, Math.max(0, batteryCap - battery) / BATTERY_EFFICIENCY);
      battery += charge * BATTERY_EFFICIENCY;
      totals.chargedTotal += charge;
    } else {
      let need = demand - renew;
      discharge = Math.min(need, batteryRate, battery);
      battery -= discharge;
      need -= discharge;
      hydro = Math.min(need, counts.hydro * PLANT_OF("hydro").capacityMw);
      need -= hydro;
      gas = Math.min(need, counts.gas * PLANT_OF("gas").capacityMw);
      need -= gas;
      unmet = need;
      totals.dischargedTotal += discharge;
    }
    if (batteryCap > 0 && battery >= batteryCap - 0.5) totals.batteryFull = true;
    const co2 = gas * GAS_CO2_PER_MWH;
    const served = demand - unmet;
    totals.served += served;
    totals.unmet += unmet;
    if (unmet > 0.5) totals.blackoutHours += 1;
    totals.co2 += co2;
    totals.solarTotal += solar;
    totals.windTotal += wind;
    totals.hydroTotal += hydro;
    totals.gasTotal += gas;
    if (h === 19 && gas < 0.5 && unmet <= 0.5) totals.peakNoGas = true;
    hours.push({ hour: h, demand, solar, wind, hydro, gas, charge, discharge, battery, unmet, co2 });
  }
  // Clean share of the energy actually SERVED: gas is the only
  // dirty source and it only ever runs to meet demand, so the
  // clean part of what the city received is served − gas. (The
  // raw renewable totals would over-count: surplus that charged
  // the batteries or was curtailed never reached a house, and
  // battery discharge would count the same energy twice.)
  totals.cleanShare = totals.served > 0 ? (totals.served - totals.gasTotal) / totals.served : 0;
  return { hours, totals };
}

// ------------------------------------------------------------------
// Missions — checked reachable against the model above:
//  m1: two gas plants (160 MW ≥ the 95 MW peak) light the whole
//      day; so does one gas + one dam (140 MW).
//  m2: one gas + one dam + one solar + one wind + batteries
//      (7,100 coins) keeps gas for the night gaps only — CO₂
//      lands well under 200 t and the clean share above 60%.
//  m3: two solar + two wind + one dam + batteries (7,300 coins,
//      700 left) never burns gas at all: the dam covers the
//      evening peak (95 − 6 solar − 42 wind = 47 ≤ 60 MW) and
//      the batteries, charged from the midday surplus, discharge
//      every day before the dam is touched.
// ------------------------------------------------------------------
interface Mission {
  id: string;
  titleAr: string; titleEn: string;
  descAr: string; descEn: string;
  check: (totals: DayTotals, budgetLeft: number) => boolean;
}
const MISSIONS: Mission[] = [
  {
    id: "m1",
    titleAr: "المهمة ١: أول إضاءة", titleEn: "Mission 1: First light",
    descAr: "شغّل المدينة يومًا كاملًا (٢٤ ساعة) من غير أي ساعة انقطاع — كل ساعة فيها الطلب بيتغطى بالكامل.",
    descEn: "Run the city for one full day (24 hours) with no blackout hour at all — every hour's demand fully covered.",
    check: (tt) => tt.blackoutHours === 0,
  },
  {
    id: "m2",
    titleAr: "المهمة ٢: مدينة نظيفة", titleEn: "Mission 2: A clean city",
    descAr: "يوم كامل بلا انقطاع، وانبعاثات CO₂ لا تزيد عن ٢٠٠ طن، و٦٠٪ على الأقل من الكهرباء من مصادر نظيفة (شمس ورياح وماء وبطاريات).",
    descEn: "A full day with no blackout, CO₂ emissions of at most 200 tonnes, and at least 60% of the electricity from clean sources (sun, wind, water and batteries).",
    check: (tt) => tt.blackoutHours === 0 && tt.co2 <= 200 && tt.cleanShare >= 0.6,
  },
  {
    id: "m3",
    titleAr: "المهمة ٣: مدينة الطاقة الخضراء", titleEn: "Mission 3: The green energy city",
    descAr: "يوم كامل بلا انقطاع، وانبعاثات لا تزيد عن ٦٠ طن، والبطاريات اشتغلت فعلًا (فرّغت طاقة مخزّنة)، وميزانية البناء لسه فيها ٥٠٠ عملة أو أكتر.",
    descEn: "A full day with no blackout, emissions of at most 60 tonnes, the batteries actually worked (discharged stored energy), and at least 500 coins of the building grant still left.",
    check: (tt, budgetLeft) => tt.blackoutHours === 0 && tt.co2 <= 60 && tt.dischargedTotal > 0 && budgetLeft >= 500,
  },
];

// ------------------------------------------------------------------
// Challenges — all measured against the sim's own runs & layout
// ------------------------------------------------------------------
const CHALLENGES: { id: string; titleAr: string; titleEn: string }[] = [
  { id: "c1", titleAr: "يوم مضيء كامل: أكمل يومًا من غير أي ساعة انقطاع", titleEn: "A fully lit day: complete a day with no blackout hour" },
  { id: "c2", titleAr: "بطارية ممتلئة: اشحن البطاريات لآخرها من فائض الطاقة", titleEn: "Full battery: charge the batteries to the top from surplus energy" },
  { id: "c3", titleAr: "ذروة بلا غاز: عدّي ذروة المساء (٧ مساءً) من غير ما تشغّل محطة الغاز", titleEn: "Peak without gas: pass the evening peak (7 PM) without running the gas plant" },
  { id: "c4", titleAr: "يوم نظيف مضيء: أكمل يومًا بلا انقطاع وبانبعاثات CO₂ أقل من ١٠٠ طن", titleEn: "A clean lit day: complete a blackout-free day with CO₂ emissions under 100 tonnes" },
  { id: "c5", titleAr: "المزيج الكامل: ابنِ مصادر التوليد الأربعة (شمسية ورياح ومائية وغاز) في مدينة واحدة", titleEn: "The full mix: build all four generation sources (solar, wind, hydro and gas) in one city" },
  { id: "c6", titleAr: "مهندس مقتصد: أكمل يومًا بلا انقطاع وميزانية البناء المتبقية ١٠٠٠ عملة أو أكثر", titleEn: "A thrifty engineer: complete a blackout-free day with 1,000 coins or more of the grant left" },
];

function challengesOf(s: EnergyStore): string[] {
  const done: string[] = [];
  if (s.dayClean) done.push("c1");
  if (s.batteryFullSeen) done.push("c2");
  if (s.peakNoGas) done.push("c3");
  if (s.cleanDay100) done.push("c4");
  if (s.counts.solar >= 1 && s.counts.wind >= 1 && s.counts.hydro >= 1 && s.counts.gas >= 1) done.push("c5");
  if (s.richDay) done.push("c6");
  return done;
}

// ------------------------------------------------------------------
// Learn cards
// ------------------------------------------------------------------
interface Card {
  id: string; icon: typeof Gauge;
  titleAr: string; titleEn: string;
  bodyAr: string; bodyEn: string;
  factAr: string; factEn: string;
}
const CARDS: Card[] = [
  {
    id: "sources", icon: Leaf,
    titleAr: "متجددة وغير متجددة", titleEn: "Renewable & non-renewable",
    bodyAr: "مصادر الطاقة نوعين: متجددة بتتجدّد لوحدها ومش بتخلص — الشمس والرياح والماء الجاري — ونظيفة في التشغيل. وغير متجددة هتخلص يومًا ما — الغاز والفحم والبترول — وبتحرق وقود فبتطلّع غازات زي ثاني أكسيد الكربون. مدن المستقبل بتبني مزيجها على المتجددة وبتخلي المحطات الحارقة للضرورة بس.",
    bodyEn: "Energy sources come in two kinds: renewable ones that renew themselves and never run out — the sun, the wind and flowing water — and are clean to run; and non-renewable ones that will run out one day — gas, coal and oil — which burn fuel and release gases like carbon dioxide. The cities of the future build their mix on renewables and keep the burning plants for necessity only.",
    factAr: "مصر من أغنى بلاد العالم بالشمس: الشمس بتسطع عليها حوالي ٣٬٠٠٠ ساعة في السنة — عشان كده مجمّع بنبان للطاقة الشمسية في أسوان من أكبر محطات الشمس في العالم (حوالي ١٬٦٥٠ ميجاوات).",
    factEn: "Egypt is one of the world's sunniest countries: the sun shines on it for about 3,000 hours a year — which is why the Benban solar park in Aswan is one of the largest solar plants on Earth (about 1,650 MW).",
  },
  {
    id: "solar", icon: Sun,
    titleAr: "الشمسية والليل", titleEn: "Solar power & the night",
    bodyAr: "المحطة الشمسية بتولّد على قدّ ضوء الشمس الواصل لها بالضبط: صفر بالليل، وبتزيد من الشروق لحد الذروة ظهرًا، وبعدين بتنزل مع الغروب. عشان كده مفيش مدينة تقدر تعيش على الشمس لوحدها — لازم معاها تخزين أو مصادر تانية تغطي الليل وذروة المساء اللي بتيجي بعد ما الشمس تمشي.",
    bodyEn: "A solar farm generates exactly with the sunlight reaching it: zero at night, rising from sunrise to the noon peak, then falling toward sunset. That is why no city can live on solar alone — it needs storage or other sources beside it to cover the night and the evening peak, which arrives after the sun has left.",
    factAr: "ذروة طلب الكهرباء في مصر بتيجي بالليل في الصيف (التكييفات والإضاءة) — وده بالضبط الوقت اللي الشمسية فيه صفر، ودي المشكلة اللي البطاريات والسدود بيحلوها.",
    factEn: "Egypt's electricity demand peak comes at night in summer (air conditioning and lighting) — exactly when solar output is zero, which is the problem batteries and dams solve.",
  },
  {
    id: "windhydro", icon: Wind,
    titleAr: "الرياح والماء: متغيّر ومتحكَّم فيه", titleEn: "Wind & water: variable vs dispatchable",
    bodyAr: "الرياح مصدر متغيّر: بتولّد على قدّ الهوا، ومحدش يقدر يطلب منها تولّد أكتر. أما السد المائي فمصدر «قابل للتحكم»: الماء مخزّن ورا السد، وفتح البوابات بيحوّله لكهرباء في أي لحظة تطلبها — بالليل أو بالنهار. القاعدة: المتغيّر النضيف رخيص ومحبوب، والمتحكَّم فيه هو اللي بيضمن إن النور ما يقطعش.",
    bodyEn: "Wind is a variable source: it generates with the air, and nobody can order it to generate more. A hydro dam is a “dispatchable” source: the water is stored behind the dam, and opening the gates turns it into electricity at any moment you ask — night or day. The rule: variable clean power is cheap and loved, and dispatchable power is what guarantees the lights stay on.",
    factAr: "السد العالي في أسوان قدرته حوالي ٢٬١٠٠ ميجاوات، ومزارع رياح الزعفرانة على البحر الأحمر من أكبر مزارع الرياح في أفريقيا — مصر عندها النوعين مع بعض.",
    factEn: "The Aswan High Dam's capacity is about 2,100 MW, and the Zafarana wind farms on the Red Sea are among Africa's largest — Egypt has both kinds together.",
  },
  {
    id: "gas", icon: CloudFog,
    titleAr: "الغاز وثاني أكسيد الكربون", titleEn: "Gas & carbon dioxide",
    bodyAr: "محطة الغاز بتحرق غازًا طبيعيًا عشان تولّد، وكل ميجاوات ساعة منها بيطلّع حوالي ٠٫٤٩ طن من ثاني أكسيد الكربون (CO₂) — الغاز الأساسي في الاحتباس الحراري وتغيّر المناخ. الغاز موثوق وقوي وبيشتغل في أي وقت، لكن كل ساعة تشغيل ليها تمن بيئي. المهندس الشاطر بيستخدمه آخر حاجة وبأقل قدر ممكن.",
    bodyEn: "A gas plant burns natural gas to generate, and every MWh from it releases about 0.49 tonnes of carbon dioxide (CO₂) — the main gas behind global warming and climate change. Gas is reliable, strong and runs at any time, but every running hour has an environmental price. The clever engineer uses it last and as little as possible.",
    factAr: "نفس الكهرباء من محطة فحم بتطلّع حوالي ضعف CO₂ الغاز (حوالي ١ طن لكل ميجاوات ساعة) — الغاز أنضف الحلول الحارقة، لكنه مش نضيف.",
    factEn: "The same electricity from a coal plant releases about twice gas's CO₂ (around 1 tonne per MWh) — gas is the cleanest of the burning options, but it is not clean.",
  },
  {
    id: "storage", icon: BatteryCharging,
    titleAr: "تخزين الطاقة والبطاريات", titleEn: "Energy storage & batteries",
    bodyAr: "البطارية مش مصدر طاقة — هي «خزّان وقت»: بتشحن لما التوليد يزيد عن الطلب (فائض ظهر الشمس مثلًا) وبتفرّغ لما الطلب يعلى والتوليد يقلّ (ذروة المساء). التخزين بيخسر شوية طاقة في الطريق (حوالي ١٠٪ حرارة) لكنه بيحوّل كهرباء رخيصة فايضة لكهرباء غالية وقت الحاجة — ومن غيره فائض النهار بيضيع وليل المدينة بيضلم.",
    bodyEn: "A battery is not an energy source — it is a “time tank”: it charges when generation exceeds demand (the midday solar surplus, for example) and discharges when demand rises and generation falls (the evening peak). Storage loses a little energy on the way (about 10% as heat), but it turns cheap surplus electricity into precious electricity at the hour of need — without it, the day's surplus is wasted and the city's night goes dark.",
    factAr: "أكبر «بطارية» في العالم مش بطارية كيميائية: محطات الضخّ المائي بتضخّ الماء لفوق لخزّان عالٍ وقت الفائض، وبتنزّله على توربينات وقت الذروة — نفس فكرة البطارية بالماء والجاذبية.",
    factEn: "The world's biggest “battery” is not chemical at all: pumped-hydro stations pump water up to a high reservoir at surplus times and let it fall through turbines at peak time — the battery idea, with water and gravity.",
  },
  {
    id: "grid", icon: PlugZap,
    titleAr: "الشبكة والطلب والانقطاع", titleEn: "The grid, demand & blackouts",
    bodyAr: "شبكة الكهرباء لازم توازن في كل لحظة: التوليد = الطلب بالضبط. الطلب مش ثابت: بينام بالليل وبيصحى الصبح وبيوصل ذروته المساء لما الناس ترجع بيوتها (إضاءة وطبخ وتكييف). لو التوليد المتاح + المخزّن أقل من الطلب في أي ساعة، النتيجة انقطاع. شغل مهندس الشبكة إنه يبني مزيج مصادر يغطي أعلى ذروة — مش متوسط اليوم بس.",
    bodyEn: "The electricity grid must balance at every moment: generation = demand, exactly. Demand is not constant: it sleeps at night, wakes in the morning and peaks in the evening when people come home (lighting, cooking and air conditioning). If the available generation plus storage is less than demand in any hour, the result is a blackout. The grid engineer's job is to build a source mix that covers the highest peak — not just the day's average.",
    factAr: "مدينتنا في المحاكاة طلبها اليومي ١٬٤٩٢ ميجاوات ساعة وذروتها ٩٥ ميجاوات بس — يعني محطة على قدّ المتوسط (٦٢ ميجاوات) هتقطّع النور كل مساء مهما كان مجموع اليوم مظبوط.",
    factEn: "Our simulation city's daily demand is 1,492 MWh and its peak only 95 MW — so a plant sized to the average (62 MW) would black out every evening, however right the day's total looks.",
  },
];

// ------------------------------------------------------------------
// Quiz
// ------------------------------------------------------------------
interface QuizQ {
  qAr: string; qEn: string;
  optsAr: string[]; optsEn: string[];
  answer: number;
  whyAr: string; whyEn: string;
}
const QUIZ: QuizQ[] = [
  {
    qAr: "ليه المحطة الشمسية توليدها صفر بالليل؟",
    qEn: "Why is a solar farm's output zero at night?",
    optsAr: ["لأن العمال بيناموا", "لأن توليدها بيتبع ضوء الشمس ومفيش شمس بالليل", "لأن البطاريات بتاخد كهربتها", "لأن الطلب بينام"],
    optsEn: ["Because the workers sleep", "Because its generation follows sunlight and there is no sun at night", "Because the batteries take its electricity", "Because demand sleeps"],
    answer: 1,
    whyAr: "الألواح الشمسية بتحوّل ضوء الشمس لكهرباء: مفيش ضوء = مفيش توليد، وأعلى توليد بيكون ظهرًا لما الشمس في أقوى حالاتها.",
    whyEn: "Solar panels turn sunlight into electricity: no light means no generation, and the highest output is at noon when the sun is strongest.",
  },
  {
    qAr: "أنهي مصادر تقدر تشتغل «وقت ما تطلب منها» في أي ساعة؟",
    qEn: "Which sources can run “whenever you ask” at any hour?",
    optsAr: ["الشمسية والرياح", "السد المائي ومحطة الغاز", "الشمسية بس", "الرياح بس"],
    optsEn: ["Solar and wind", "The hydro dam and the gas plant", "Solar only", "Wind only"],
    answer: 1,
    whyAr: "السد بيخزّن الماء وراه والغاز بيخزّن وقوده، فالاتنين بيولّدوا بأمرك في أي وقت — أما الشمس والرياح فبيولّدوا على قدّ الطبيعة مش على قدّ طلبك.",
    whyEn: "The dam stores its water and the gas plant stores its fuel, so both generate on your order at any time — while sun and wind generate with nature, not with your request.",
  },
  {
    qAr: "ذروة طلب الكهرباء في المدينة بتيجي إمتى وليه؟",
    qEn: "When does the city's demand peak come, and why?",
    optsAr: ["الصبح بدري عشان الشغل", "ظهرًا عشان الشمس قوية", "المساء (حوالي ٧) لما الناس ترجع بيوتها: إضاءة وطبخ وتكييف", "نص الليل عشان الهدوء"],
    optsEn: ["Early morning, for work", "At noon, because the sun is strong", "In the evening (about 7 PM) when people come home: lighting, cooking and air conditioning", "At midnight, for the quiet"],
    answer: 2,
    whyAr: "منحنى الطلب في المحاكاة بيوصل ٩٥ ميجاوات الساعة ٧ مساءً — أعلى لحظة في اليوم — ودي أصعب ساعة على الشبكة لأن الشمس بتكون مشيت خلاص.",
    whyEn: "The simulation's demand curve reaches 95 MW at 7 PM — the day's highest moment — and it is the grid's hardest hour because the sun has already left.",
  },
  {
    qAr: "البطاريات في شبكة الكهرباء وظيفتها إيه؟",
    qEn: "What is the batteries' job in an electricity grid?",
    optsAr: ["توليد كهرباء من الشمس", "تخزين الفائض وقت ما التوليد يزيد، وتفريغه وقت الذروة", "تبريد المحطات", "تنقية الهواء من CO₂"],
    optsEn: ["Generating electricity from the sun", "Storing the surplus when generation is high and releasing it at peak time", "Cooling the plants", "Cleaning CO₂ from the air"],
    answer: 1,
    whyAr: "البطارية خزّان وقت: بتشحن من فائض النهار وبتفرّغ في ذروة المساء — هي ما بتخلقش طاقة، هي بتنقلها من ساعة لساعة (وبتخسر حوالي ١٠٪ في الطريق).",
    whyEn: "A battery is a time tank: it charges from the day's surplus and discharges at the evening peak — it creates no energy, it moves it from one hour to another (losing about 10% on the way).",
  },
  {
    qAr: "محطة غاز ولّدت ١٠٠ ميجاوات ساعة — انبعاثات CO₂ التقريبية كام؟",
    qEn: "A gas plant generated 100 MWh — about how much CO₂ did it emit?",
    optsAr: ["صفر", "حوالي ٥ أطنان", "حوالي ٤٩ طنًا", "حوالي ٥٠٠ طن"],
    optsEn: ["Zero", "About 5 tonnes", "About 49 tonnes", "About 500 tonnes"],
    answer: 2,
    whyAr: "كل ميجاوات ساعة غاز ≈ ٠٫٤٩ طن CO₂، فالمية ميجاوات ساعة ≈ ١٠٠ × ٠٫٤٩ = ٤٩ طنًا — وده تمن التشغيل البيئي اللي الشمس والرياح والماء مش بيدفعوه.",
    whyEn: "Every gas MWh ≈ 0.49 tonnes of CO₂, so 100 MWh ≈ 100 × 0.49 = 49 tonnes — the environmental running price that sun, wind and water do not pay.",
  },
  {
    qAr: "الانقطاع (البلاك أوت) بيحصل لما…",
    qEn: "A blackout happens when…",
    optsAr: ["الشمس تغيب", "الطلب يزيد عن التوليد المتاح والمخزّن في نفس الساعة", "البطارية تتملي", "الرياح تقف"],
    optsEn: ["The sun sets", "Demand exceeds the available generation and storage in the same hour", "The battery fills up", "The wind stops"],
    answer: 1,
    whyAr: "الشبكة لازم توازن كل لحظة: لو في ساعة معينة الطلب أكبر من كل اللي تقدر تولّده وتفرّغه من التخزين، الجزء الزيادة بيقطع — حتى لو باقي اليوم كان تمام.",
    whyEn: "The grid must balance every moment: if in some hour the demand is bigger than everything you can generate and discharge from storage, the extra part is cut — even if the rest of the day was fine.",
  },
  {
    qAr: "ليه المهندسين بينوّعوا مصادر الطاقة بدل مصدر واحد كبير؟",
    qEn: "Why do engineers diversify energy sources instead of one big source?",
    optsAr: ["عشان الشكل يبقى حلو", "لأن كل مصدر ليه وقت قوته وضعفه، والمزيج بيغطي اليوم كله بثبات", "عشان المحطات تتنافس", "لأن مصدر واحد ممنوع"],
    optsEn: ["So it looks nice", "Because each source has its strong and weak times, and the mix covers the whole day steadily", "So the plants compete", "Because a single source is forbidden"],
    answer: 1,
    whyAr: "الشمس قوية ظهرًا وصفر بالليل، والرياح بتتغيّر، والماء والغاز جاهزين دايمًا — المزيج بيخلي نقاط قوة كل مصدر تغطي نقاط ضعف غيره.",
    whyEn: "The sun is strong at noon and zero at night, the wind changes, and water and gas are always ready — the mix lets each source's strengths cover the others' weaknesses.",
  },
  {
    qAr: "فائض كهرباء الشمس ظهرًا — أحسن تصرّف فيه إيه؟",
    qEn: "Midday solar surplus — what is the best thing to do with it?",
    optsAr: ["نضيّعه، كده كده الشمس مجانية", "نشحّن بيه البطاريات عشان نستخدمه في ذروة المساء", "نطفي الألواح", "نزوّد أسعار الكهرباء"],
    optsEn: ["Waste it — the sun is free anyway", "Charge the batteries with it to use at the evening peak", "Switch the panels off", "Raise electricity prices"],
    answer: 1,
    whyAr: "الفائض اللي مش بيتخزّن بيضيع، أما المتخزّن في البطارية فبيتحوّل لكهرباء ذروة المساء الغالية — وده بالضبط اللي بيخلي الشمسية مفيدة بالليل وهي نايمة.",
    whyEn: "Surplus that is not stored is wasted, while what is stored in the battery becomes precious evening-peak electricity — exactly what makes solar useful at night while it sleeps.",
  },
];

// ------------------------------------------------------------------
// Persistence — progress on the device
// ------------------------------------------------------------------
const STORE_KEY = "energycity.v1";
interface EnergyStore {
  counts: Counts;
  budget: number;
  daysRun: number;
  missionsDone: string[];
  dayClean: boolean; batteryFullSeen: boolean; peakNoGas: boolean;
  cleanDay100: boolean; richDay: boolean;
  cardsRead: string[]; bestQuiz: number; master: boolean;
}
const EMPTY_STORE: EnergyStore = {
  counts: { solar: 0, wind: 0, hydro: 0, gas: 0, battery: 0 },
  budget: START_BUDGET,
  daysRun: 0,
  missionsDone: [],
  dayClean: false, batteryFullSeen: false, peakNoGas: false,
  cleanDay100: false, richDay: false,
  cardsRead: [], bestQuiz: 0, master: false,
};
function withMaster(s: EnergyStore): EnergyStore {
  return {
    ...s,
    master: s.missionsDone.length >= MISSIONS.length
      && challengesOf(s).length >= CHALLENGES.length
      && s.cardsRead.length >= CARDS.length
      && s.bestQuiz >= 6,
  };
}
function saneCounts(raw: unknown): Counts {
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const one = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(20, Math.floor(v))) : 0);
  return { solar: one(r.solar), wind: one(r.wind), hydro: one(r.hydro), gas: one(r.gas), battery: one(r.battery) };
}
function loadStore(): EnergyStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<EnergyStore>;
      return withMaster({
        counts: saneCounts(p.counts),
        budget: typeof p.budget === "number" && Number.isFinite(p.budget) ? Math.max(0, Math.floor(p.budget)) : START_BUDGET,
        daysRun: typeof p.daysRun === "number" ? p.daysRun : 0,
        missionsDone: Array.isArray(p.missionsDone) ? p.missionsDone.filter((x): x is string => typeof x === "string" && MISSIONS.some((m) => m.id === x)) : [],
        dayClean: p.dayClean === true,
        batteryFullSeen: p.batteryFullSeen === true,
        peakNoGas: p.peakNoGas === true,
        cleanDay100: p.cleanDay100 === true,
        richDay: p.richDay === true,
        cardsRead: Array.isArray(p.cardsRead) ? p.cardsRead.filter((x): x is string => typeof x === "string") : [],
        bestQuiz: typeof p.bestQuiz === "number" ? p.bestQuiz : 0,
        master: p.master === true,
      });
    }
  } catch { /* private mode */ }
  return { ...EMPTY_STORE };
}
function saveStore(v: EnergyStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(v)); } catch { /* private mode */ }
}

type TabId = "build" | "run" | "learn" | "quiz";

const hourLabel = (h: number, lang: Lang): string => {
  const hh = ((h + 11) % 12) + 1;
  const suffix = lang === "ar" ? (h < 12 ? "ص" : "م") : (h < 12 ? "AM" : "PM");
  return `${num(hh, lang)} ${suffix}`;
};

export function EnergyCityScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [tab, setTab] = useState<TabId>("build");
  const [store, setStore] = useState<EnergyStore>(loadStore);
  const bump = (patch: Partial<EnergyStore> | ((prev: EnergyStore) => Partial<EnergyStore>)) => setStore((prev) => {
    const p = typeof patch === "function" ? patch(prev) : patch;
    const next = withMaster({ ...prev, ...p });
    saveStore(next);
    return next;
  });
  const counts = store.counts;
  const budget = store.budget;

  // --- the simulated day for the current city ----------------------
  const sim = useMemo(() => simulateDay(counts), [counts]);
  const totalPlants = counts.solar + counts.wind + counts.hydro + counts.gas + counts.battery;
  const genCapacity = counts.solar * 40 + counts.wind * 35 + counts.hydro * 60 + counts.gas * 80;

  // --- playback ------------------------------------------------------
  // runHour = how many hours of the day have played (0..24). The
  // displayed hour is the last played one; reaching 24 finalises
  // the day into the store exactly once per run.
  const [runHour, setRunHour] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [previewHour, setPreviewHour] = useState(12);
  const finalizedRef = useRef(false);
  useEffect(() => {
    // A new city layout is a new day: rewind the playback.
    setRunHour(0);
    setPlaying(false);
    finalizedRef.current = false;
  }, [counts]);
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setRunHour((h) => {
        if (h >= 24) {
          setPlaying(false);
          return h;
        }
        return h + 1;
      });
    }, 550);
    return () => clearInterval(id);
  }, [playing]);
  useEffect(() => {
    if (runHour < 24 || finalizedRef.current) return;
    finalizedRef.current = true;
    const tt = sim.totals;
    bump((prev) => ({
      daysRun: prev.daysRun + 1,
      missionsDone: [...new Set([...prev.missionsDone, ...MISSIONS.filter((m) => m.check(tt, prev.budget)).map((m) => m.id)])],
      dayClean: prev.dayClean || tt.blackoutHours === 0,
      batteryFullSeen: prev.batteryFullSeen || tt.batteryFull,
      peakNoGas: prev.peakNoGas || tt.peakNoGas,
      cleanDay100: prev.cleanDay100 || (tt.co2 < 100 && tt.blackoutHours === 0),
      richDay: prev.richDay || (tt.blackoutHours === 0 && prev.budget >= 1000),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runHour]);
  const dispHour = Math.min(Math.max(runHour - 1, 0), 23);
  const liveHour = sim.hours[dispHour] ?? sim.hours[0]!;
  const sceneHour = tab === "run" ? dispHour : previewHour;
  const sceneRes = sim.hours[sceneHour] ?? liveHour;
  const dayDone = runHour >= 24;

  // Cumulative totals up to and including the displayed hour.
  const cum = useMemo(() => {
    let served = 0, co2 = 0, blackouts = 0;
    for (let i = 0; i <= dispHour && i < runHour; i++) {
      const hr = sim.hours[i];
      if (!hr) continue;
      served += hr.demand - hr.unmet;
      co2 += hr.co2;
      if (hr.unmet > 0.5) blackouts += 1;
    }
    return { served, co2, blackouts };
  }, [sim, dispHour, runHour]);

  const build = (id: PlantId) => {
    const def = PLANT_OF(id);
    if (budget < def.cost) return;
    bump((prev) => ({
      budget: prev.budget - def.cost,
      counts: { ...prev.counts, [id]: prev.counts[id] + 1 },
    }));
  };
  const demolish = (id: PlantId) => {
    const def = PLANT_OF(id);
    if (counts[id] <= 0) return;
    bump((prev) => ({
      budget: prev.budget + Math.floor(def.cost / 2),
      counts: { ...prev.counts, [id]: prev.counts[id] - 1 },
    }));
  };
  const [confirmReset, setConfirmReset] = useState(false);
  const resetCity = () => {
    bump({ counts: { solar: 0, wind: 0, hydro: 0, gas: 0, battery: 0 }, budget: START_BUDGET });
    setConfirmReset(false);
  };

  const challengesDone = challengesOf(store);
  const badgeChecks = [
    store.missionsDone.length >= MISSIONS.length,
    challengesDone.length >= CHALLENGES.length,
    store.cardsRead.length >= CARDS.length,
    store.bestQuiz >= 6,
  ];
  const progressPct = Math.round((badgeChecks.filter(Boolean).length / badgeChecks.length) * 100);
  const [openCard, setOpenCard] = useState<string | null>(null);

  // --- quiz — the final quiz pays real points (kind "energycity") ----
  const queryClient = useQueryClient();
  const [qIdx, setQIdx] = useState(0);
  const [qPicked, setQPicked] = useState<number | null>(null);
  const [qScore, setQScore] = useState(0);
  const [qDone, setQDone] = useState(false);
  const [awarded, setAwarded] = useState<number | null>(null);
  // Ticking-seconds quiz timer (the sibling labs' pattern): the
  // server's ≥10-second anti-farming floor is checked against the
  // seconds the quiz tab was actually open.
  const quizElapsedRef = useRef(0);
  useEffect(() => {
    if (tab !== "quiz" || qDone) return;
    const id = setInterval(() => { quizElapsedRef.current += 1; }, 1000);
    return () => clearInterval(id);
  }, [tab, qDone]);
  const recordM = useMutation({
    mutationFn: async (args: { correct: number; durationSec: number }) =>
      await api.recordChallengeResult({ token: token ?? undefined, kind: "energycity", correct: args.correct, total: QUIZ.length, durationSec: args.durationSec, localDate: localToday() }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    },
    onError: () => setAwarded(0),
  });
  const quizQ = QUIZ[qIdx]!;
  const answerQuiz = (i: number) => {
    if (qPicked !== null) return;
    setQPicked(i);
    if (i === quizQ.answer) setQScore((s) => s + 1);
  };
  const nextQuiz = () => {
    if (qIdx + 1 >= QUIZ.length) {
      setQDone(true);
      bump((prev) => ({ bestQuiz: Math.max(prev.bestQuiz, qScore) }));
      const dur = Math.max(1, quizElapsedRef.current);
      if (token && qScore > 0) recordM.mutate({ correct: qScore, durationSec: dur });
    } else {
      setQIdx(qIdx + 1);
      setQPicked(null);
    }
  };
  const restartQuiz = () => {
    setQIdx(0); setQPicked(null); setQScore(0); setQDone(false); setAwarded(null);
    quizElapsedRef.current = 0;
  };

  const tabs: { id: TabId; icon: typeof Sun; ar: string; en: string }[] = [
    { id: "build", icon: Factory, ar: "البناء والمدينة", en: "Build & City" },
    { id: "run", icon: Play, ar: "تشغيل اليوم", en: "Run the Day" },
    { id: "learn", icon: ListChecks, ar: "المهام والبطاقات", en: "Missions & Cards" },
    { id: "quiz", icon: BookOpen, ar: "اختبار", en: "Quiz" },
  ];

  // --- the drawn city scene -----------------------------------------
  const sunF = SUN_F[sceneHour] ?? 0;
  const isNight = sunF <= 0.05;
  const sky = isNight ? "#22354f" : sunF < 0.4 ? "#7d94b8" : "#a8d4f0";
  const sunX = 30 + ((sceneHour - 5) / 14) * 300;
  const sunY = 96 - Math.sin(Math.max(0, Math.min(1, (sceneHour - 5) / 14)) * Math.PI) * 62;
  const windowsLit = sceneRes.unmet <= 0.5;
  const cityScene = (
    <svg viewBox="0 0 360 190" className="block w-full" role="img"
      aria-label={L(lang, `مدينة الطاقة الساعة ${hourLabel(sceneHour, lang)}`, `The energy city at ${hourLabel(sceneHour, lang)}`)}>
      <rect x="0" y="0" width="360" height="190" fill={sky} />
      {isNight ? (
        <>
          <circle cx="312" cy="30" r="13" fill="#f4f1de" />
          <circle cx="306" cy="26" r="11" fill={sky} />
          {[40, 90, 150, 210, 262].map((x, i) => (
            <circle key={x} cx={x} cy={18 + (i % 3) * 12} r="1.6" fill="#ffffff" opacity="0.85" />
          ))}
        </>
      ) : (
        <circle cx={sunX} cy={sunY} r="15" fill="#ffd94d" stroke="#f0ad1c" strokeWidth="3" />
      )}
      {/* solar farm */}
      {counts.solar > 0 && (
        <g>
          {[0, 1].map((r) => [0, 1, 2].map((c) => (
            <rect key={`${r}-${c}`} x={14 + c * 17} y={140 + r * 13} width="15" height="10" rx="1.5"
              fill="#2b6cb0" stroke="#dbeafe" strokeWidth="1" transform={`skewX(-12)`} />
          )))}
          <text x="36" y="132" fontSize="10" fontWeight="800" fill="#17352d" textAnchor="middle">
            ×{counts.solar}
          </text>
        </g>
      )}
      {/* wind turbines */}
      {counts.wind > 0 && [0, 1].map((i) => {
        const cx = 108 + i * 34;
        const angle = sceneHour * 30 + i * 40;
        return (
          <g key={i}>
            <line x1={cx} y1="152" x2={cx} y2="106" stroke="#e8e4da" strokeWidth="3.5" />
            <g transform={`rotate(${angle} ${cx} 106)`}>
              {[0, 120, 240].map((a) => (
                <line key={a} x1={cx} y1="106" x2={cx} y2="84" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" transform={`rotate(${a} ${cx} 106)`} />
              ))}
            </g>
            <circle cx={cx} cy="106" r="3.4" fill="#e8e4da" />
            {i === 0 && (
              <text x={cx + 17} y="80" fontSize="10" fontWeight="800" fill="#17352d" textAnchor="middle">×{counts.wind}</text>
            )}
          </g>
        );
      })}
      {/* hydro dam */}
      {counts.hydro > 0 && (
        <g>
          <path d="M196 152 L204 116 L232 116 L240 152 Z" fill="#8a97a5" />
          <path d="M204 128 L232 128 L234 152 L202 152 Z" fill="#4cc3e6" opacity="0.75" />
          <text x="218" y="108" fontSize="10" fontWeight="800" fill="#17352d" textAnchor="middle">×{counts.hydro}</text>
        </g>
      )}
      {/* gas plant */}
      {counts.gas > 0 && (
        <g>
          <rect x="252" y="128" width="34" height="24" fill="#a08b74" />
          <rect x="276" y="106" width="7" height="24" fill="#8a7a66" />
          {sceneRes.gas > 0.5 && (
            <>
              <circle cx="280" cy="98" r="5" fill="#ffffff" opacity="0.75" />
              <circle cx="286" cy="88" r="7" fill="#ffffff" opacity="0.55" />
              <circle cx="294" cy="76" r="9" fill="#ffffff" opacity="0.35" />
            </>
          )}
          <text x="269" y="120" fontSize="10" fontWeight="800" fill="#17352d" textAnchor="middle">×{counts.gas}</text>
        </g>
      )}
      {/* houses */}
      {[296, 322].map((x, hi) => (
        <g key={x}>
          <rect x={x} y="124" width="24" height="28" fill="#e8e0cf" />
          <path d={`M${x - 3} 124 L${x + 12} 112 L${x + 27} 124 Z`} fill="#b0563a" />
          {[0, 1].map((r) => [0, 1].map((c) => (
            <rect key={`${r}-${c}`} x={x + 5 + c * 10} y={130 + r * 11} width="6" height="7"
              fill={windowsLit ? "#ffd94d" : "#5d6a75"} opacity={windowsLit ? 0.95 : 0.8} />
          )))}
          {hi === 0 && counts.battery > 0 && (
            <g>
              <rect x={x + 2} y="96" width="20" height="9" rx="2" fill="none" stroke="#39b54a" strokeWidth="2" />
              <rect x={x + 4} y="98" width={Math.max(0, Math.min(16, (sceneRes.battery / (counts.battery * 120)) * 16))} height="5" fill="#39b54a" />
            </g>
          )}
        </g>
      ))}
      <rect x="0" y="152" width="360" height="38" fill="#79a86b" />
      <rect x="0" y="152" width="360" height="5" fill="#67975a" />
      <text x="180" y="176" fontSize="11" fontWeight="800" fill="#ffffff" textAnchor="middle">
        {L(lang, `الساعة ${hourLabel(sceneHour, lang)}`, hourLabel(sceneHour, lang))}
        {sceneRes.unmet > 0.5
          ? L(lang, " — انقطاع! البيوت مظلمة", " — blackout! The houses are dark")
          : L(lang, " — المدينة منوّرة", " — the city is lit")}
      </text>
    </svg>
  );

  // --- the 24-hour chart ---------------------------------------------
  const chartMax = 170;
  const chart = (
    <svg viewBox="0 0 360 168" className="block w-full" role="img"
      aria-label={L(lang, "رسم بياني لتوليد وطلب الكهرباء على مدار ٢٤ ساعة", "A chart of electricity generation and demand over 24 hours")}>
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <line key={f} x1="8" y1={140 - f * 120} x2="352" y2={140 - f * 120} stroke="var(--border)" strokeWidth="0.7" opacity="0.7" />
      ))}
      {sim.hours.map((hr) => {
        const x = 10 + hr.hour * 14.2;
        const w = 11;
        const yOf = (v: number) => 140 - (v / chartMax) * 120;
        let acc = 0;
        const segH = (v: number, color: string, key: string) => {
          if (v <= 0.05) return null;
          const hgt = (v / chartMax) * 120;
          const y = 140 - ((acc + v) / chartMax) * 120;
          acc += v;
          return <rect key={key} x={x} y={y} width={w} height={hgt} fill={color} opacity="0.92" />;
        };
        const played = hr.hour < runHour;
        return (
          <g key={hr.hour} opacity={played || runHour === 0 ? 1 : 0.45}>
            {segH(hr.solar, "#f0ad1c", "s")}
            {segH(hr.wind, "#4cc3e6", "w")}
            {segH(hr.discharge, "#39b54a", "b")}
            {segH(hr.hydro, "#2b6cb0", "h")}
            {segH(hr.gas, "#a08b74", "g")}
            {hr.unmet > 0.5 && (
              <rect x={x} y={yOf(acc + hr.unmet)} width={w} height={(hr.unmet / chartMax) * 120} fill="#c93a3a" opacity="0.9" />
            )}
            <line x1={x - 1} y1={yOf(hr.demand)} x2={x + w + 1} y2={yOf(hr.demand)} stroke="var(--text)" strokeWidth="2" />
            {hr.hour % 6 === 0 && (
              <text x={x + w / 2} y="156" fontSize="8.5" fontWeight="700" fill="var(--dim)" textAnchor="middle">
                {hr.hour}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Zap className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "مدينة الطاقة", "The Energy City")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <p className="text-sm leading-relaxed text-ink">
          {L(lang,
            "انت مهندس شبكة الكهرباء لمدينة كاملة: معاك منحة بناء ٨٬٠٠٠ عملة تبني بيها محطات شمسية ورياح وسدًّا مائيًّا ومحطات غاز وبطاريات تخزين — وبعدين بتشغّل المدينة يومًا كاملًا (٢٤ ساعة) قدام منحنى طلب حقيقي: هادي بالليل، وبيعلى الظهر، وذروته ٩٥ ميجاوات الساعة ٧ مساءً. الشمس بتنام بالليل والرياح بتتغيّر، فلو التوليد والتخزين ما غطّوش الطلب في أي ساعة… النور بيقطع والبيوت بتضلم. وازِن المزيج، قلّل CO₂، وخلّص ٣ مهام و٦ تحديات واختبارًا ختاميًّا بنقاط حقيقية عشان تكسب شارة «مهندس مدينة الطاقة».",
            "You are the electricity-grid engineer of a whole city: with a building grant of 8,000 coins you build solar farms, wind farms, a hydro dam, gas plants and battery stores — then you run the city for a full day (24 hours) against a real demand curve: quiet at night, rising at noon, peaking at 95 MW at 7 PM. The sun sleeps at night and the wind changes, so if generation and storage fail to cover demand in any hour… the lights go out and the houses go dark. Balance the mix, cut the CO₂, and finish 3 missions, 6 challenges and a final quiz paying real points to earn the “Energy City Engineer” badge.")}
        </p>
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
          <span className="flex items-center gap-1.5 rounded-full bg-goldsoft px-3 py-1" style={{ color: "var(--gold)" }}>
            <Coins className="h-4 w-4" /> {L(lang, `الميزانية: ${whole(budget, lang)}`, `Budget: ${whole(budget, lang)}`)}
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
            <Factory className="h-4 w-4" /> {L(lang, `${num(totalPlants, lang)} منشأة · قدرة ${whole(genCapacity, lang)} MW`, `${totalPlants} facilities · ${whole(genCapacity, lang)} MW capacity`)}
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
            <Target className="h-4 w-4" /> {L(lang, `المهام: ${num(store.missionsDone.length, lang)}/${num(MISSIONS.length, lang)}`, `Missions: ${store.missionsDone.length}/${MISSIONS.length}`)}
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-goldsoft px-3 py-1" style={{ color: "var(--gold)" }}>
            <Trophy className="h-4 w-4" /> {L(lang, `أحسن اختبار: ${num(store.bestQuiz, lang)}/${num(QUIZ.length, lang)}`, `Best quiz: ${store.bestQuiz}/${QUIZ.length}`)}
          </span>
        </p>
      </div>

      {/* ---- station tabs ---- */}
      <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label={L(lang, "محطات مدينة الطاقة", "Energy city stations")}>
        {tabs.map((tb) => {
          const on = tab === tb.id;
          return (
            <button key={tb.id} type="button" role="tab" aria-selected={on} onClick={() => setTab(tb.id)}
              className="flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-bold transition active:scale-[0.98]"
              style={on
                ? { background: "var(--accent)", borderColor: "var(--accent)", color: "#fff" }
                : { background: "var(--surface)", borderColor: "var(--border)", color: "var(--text)" }}>
              <tb.icon className="h-4 w-4" /> {L(lang, tb.ar, tb.en)}
            </button>
          );
        })}
      </div>

      {/* ================= 1) BUILD & CITY ================= */}
      {tab === "build" && (
        <div role="tabpanel">
          <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
            {cityScene}
            <div className="p-4 pt-3">
              <label className="mb-1.5 flex items-center justify-between text-sm font-bold text-ink" htmlFor="ec-preview-hour">
                <span>{L(lang, "ساعة المعاينة — جرّب الشمس والرياح في أوقات مختلفة", "Preview hour — try the sun and wind at different times")}</span>
                <span className="text-dim">{hourLabel(previewHour, lang)}</span>
              </label>
              <input id="ec-preview-hour" type="range" min={0} max={23} step={1} value={previewHour}
                onChange={(e) => setPreviewHour(Number(e.target.value))}
                className="w-full accent-[var(--accent)]" aria-label={L(lang, "ساعة المعاينة", "Preview hour")} />
              <div className="mt-1 flex justify-between text-[11px] font-bold text-dim">
                <span>{L(lang, "منتصف الليل", "Midnight")}</span><span>{L(lang, "الظهر", "Noon")}</span><span>{L(lang, "منتصف الليل", "Midnight")}</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-dim">
                {L(lang,
                  `في الساعة دي: الشمس بتدي ${num(Math.round((SUN_F[previewHour] ?? 0) * 100), lang)}٪ من قدرتها، والرياح ${num(Math.round((WIND_F[previewHour] ?? 0) * 100), lang)}٪، وطلب المدينة ${whole(DEMAND[previewHour] ?? 0, lang)} ميجاوات.`,
                  `At this hour: the sun gives ${Math.round((SUN_F[previewHour] ?? 0) * 100)}% of its capacity, the wind ${Math.round((WIND_F[previewHour] ?? 0) * 100)}%, and the city's demand is ${whole(DEMAND[previewHour] ?? 0, lang)} MW.`)}
              </p>
            </div>
          </section>

          <div className="mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
                <Coins className="h-5 w-5 text-accent" />
                {L(lang, "ميزانية البناء", "Building budget")}
              </h2>
              <span className="font-display text-lg font-black" style={{ color: "var(--gold)" }}>
                {whole(budget, lang)} {L(lang, "عملة", "coins")}
              </span>
            </div>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-surface2" role="progressbar"
              aria-valuenow={Math.round((budget / START_BUDGET) * 100)} aria-valuemin={0} aria-valuemax={100}
              aria-label={L(lang, "الميزانية المتبقية", "Remaining budget")}>
              <div className="h-full rounded-full transition-all" style={{ width: `${(budget / START_BUDGET) * 100}%`, background: "var(--gold)" }} />
            </div>
            <p className="mt-2 text-xs leading-relaxed text-dim">
              {L(lang,
                `طلب المدينة اليومي ${whole(DAY_ENERGY, lang)} ميجاوات ساعة، وذروته ${whole(PEAK_DEMAND, lang)} ميجاوات الساعة ٧ مساءً — مدينتك لازم تغطي الذروة مش المتوسط. هدم أي منشأة بيرجّع نص تكلفتها.`,
                `The city's daily demand is ${whole(DAY_ENERGY, lang)} MWh and its peak is ${whole(PEAK_DEMAND, lang)} MW at 7 PM — your city must cover the peak, not the average. Demolishing any facility refunds half its cost.`)}
            </p>
          </div>

          <div className="mt-3 grid gap-3">
            {PLANTS.map((p) => {
              const owned = counts[p.id];
              const afford = budget >= p.cost;
              const nowOut = p.id === "solar"
                ? owned * p.capacityMw * (SUN_F[previewHour] ?? 0)
                : p.id === "wind"
                  ? owned * p.capacityMw * (WIND_F[previewHour] ?? 0)
                  : p.id === "battery"
                    ? null
                    : owned * p.capacityMw;
              return (
                <article key={p.id} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
                  <div className="flex items-start gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl" style={{ background: `${p.color}26`, color: p.color }}>
                      <p.icon className="h-6 w-6" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-base font-bold text-ink">{L(lang, p.nameAr, p.nameEn)}</h3>
                      <p className="mt-0.5 text-xs font-bold text-dim">
                        {p.id === "battery"
                          ? L(lang, `تخزين ${whole(120, lang)} MWh · شحن/تفريغ ${whole(40, lang)} MW`, "Stores 120 MWh · 40 MW charge/discharge")
                          : L(lang, `القدرة ${whole(p.capacityMw, lang)} MW`, `${whole(p.capacityMw, lang)} MW capacity`)}
                        {" · "}{L(lang, `التكلفة ${whole(p.cost, lang)}`, `Cost ${whole(p.cost, lang)}`)}
                        {owned > 0 && <>{" · "}{L(lang, `عندك ${num(owned, lang)}`, `You own ${owned}`)}</>}
                      </p>
                      <p className="mt-1.5 text-sm leading-relaxed text-dim">{L(lang, p.descAr, p.descEn)}</p>
                      {nowOut !== null && owned > 0 && (
                        <p className="mt-1.5 text-xs font-bold text-accent">
                          {L(lang, `إنتاجها في ساعة المعاينة: ${whole(nowOut, lang)} MW`, `Its output at the preview hour: ${whole(nowOut, lang)} MW`)}
                        </p>
                      )}
                      {p.id === "battery" && owned > 0 && (
                        <p className="mt-1.5 text-xs font-bold text-accent">
                          {L(lang, `تخزينك الكلي: ${whole(owned * 120, lang)} MWh`, `Your total storage: ${whole(owned * 120, lang)} MWh`)}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button type="button" onClick={() => build(p.id)} disabled={!afford}
                      className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-accent px-3 text-sm font-bold text-white transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40">
                      <Zap className="h-4 w-4" />
                      {L(lang, `ابنِ (${whole(p.cost, lang)})`, `Build (${whole(p.cost, lang)})`)}
                    </button>
                    <button type="button" onClick={() => demolish(p.id)} disabled={owned <= 0}
                      className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface px-3 text-sm font-bold text-ink transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40">
                      {L(lang, `اهدم (+${whole(Math.floor(p.cost / 2), lang)})`, `Demolish (+${whole(Math.floor(p.cost / 2), lang)})`)}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => setTab("run")} disabled={totalPlants === 0}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40">
              <Play className="h-5 w-5" /> {L(lang, "شغّل المدينة يومًا كاملًا", "Run the city for a full day")}
            </button>
            {confirmReset ? (
              <button type="button" onClick={resetCity}
                className="flex min-h-12 items-center justify-center gap-1.5 rounded-2xl bg-bad px-4 text-sm font-bold text-white transition active:scale-[0.99]">
                {L(lang, "أكيد؟ مدينة جديدة", "Sure? New city")}
              </button>
            ) : (
              <button type="button" onClick={() => setConfirmReset(true)}
                className="flex min-h-12 items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-dim transition active:scale-[0.99]">
                <RotateCcw className="h-4 w-4" /> {L(lang, "مدينة جديدة", "New city")}
              </button>
            )}
          </div>
          {totalPlants === 0 && (
            <p className="mt-2 text-center text-xs font-bold text-dim">
              {L(lang, "ابنِ منشأة واحدة على الأقل عشان تقدر تشغّل اليوم.", "Build at least one facility to run the day.")}
            </p>
          )}
        </div>
      )}

      {/* ================= 2) RUN THE DAY ================= */}
      {tab === "run" && (
        <div role="tabpanel">
          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button"
                onClick={() => {
                  if (dayDone) { setRunHour(0); finalizedRef.current = false; setPlaying(true); }
                  else setPlaying((v) => !v);
                }}
                className="flex min-h-11 items-center gap-1.5 rounded-full bg-accent px-5 text-sm font-bold text-white transition active:scale-[0.98]">
                {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {dayDone
                  ? L(lang, "شغّل يومًا جديدًا", "Run a new day")
                  : playing
                    ? L(lang, "إيقاف مؤقت", "Pause")
                    : runHour === 0
                      ? L(lang, "ابدأ اليوم", "Start the day")
                      : L(lang, "كمّل", "Resume")}
              </button>
              <button type="button" onClick={() => { setRunHour(0); setPlaying(false); finalizedRef.current = false; }}
                className="flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-sm font-bold text-ink transition active:scale-[0.98]">
                <RotateCcw className="h-4 w-4" /> {L(lang, "من الأول", "Restart")}
              </button>
              <span className="ms-auto font-display text-base font-black text-ink">
                {dayDone
                  ? L(lang, "اكتمل اليوم", "Day complete")
                  : L(lang, `الساعة ${hourLabel(dispHour, lang)}`, hourLabel(dispHour, lang))}
                {" · "}<span className="text-dim">{num(runHour, lang)}/٢٤</span>
              </span>
            </div>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface2" role="progressbar"
              aria-valuenow={Math.round((runHour / 24) * 100)} aria-valuemin={0} aria-valuemax={100}
              aria-label={L(lang, "تقدّم اليوم", "Day progress")}>
              <div className="h-full rounded-full transition-all" style={{ width: `${(runHour / 24) * 100}%`, background: "var(--accent)" }} />
            </div>

            {runHour > 0 && !dayDone && liveHour.unmet > 0.5 && (
              <p className="pop-in mt-3 flex items-center gap-2 rounded-2xl bg-badsoft px-3 py-2.5 text-sm font-bold text-bad" role="alert">
                <PlugZap className="h-5 w-5 shrink-0" />
                {L(lang,
                  `انقطاع! الطلب ${whole(liveHour.demand, lang)} MW والتغطية أقل بـ${whole(liveHour.unmet, lang)} MW — البيوت مظلمة الساعة دي.`,
                  `Blackout! Demand is ${whole(liveHour.demand, lang)} MW and coverage is ${whole(liveHour.unmet, lang)} MW short — the houses are dark this hour.`)}
              </p>
            )}

            <div className="mt-3 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
              {[
                { label: L(lang, "الطلب الآن", "Demand now"), value: `${whole(liveHour.demand, lang)} MW`, icon: Gauge, color: "var(--text)" },
                { label: L(lang, "شمس + رياح", "Sun + wind"), value: `${whole(liveHour.solar + liveHour.wind, lang)} MW`, icon: Sun, color: "#d99a06" },
                { label: L(lang, "سد + غاز", "Dam + gas"), value: `${whole(liveHour.hydro + liveHour.gas, lang)} MW`, icon: Factory, color: "#8a7a66" },
                { label: L(lang, "البطارية", "Battery"), value: `${whole(liveHour.battery, lang)} MWh`, icon: BatteryCharging, color: "#39b54a" },
              ].map((s) => (
                <div key={s.label} className="rounded-2xl bg-surface2 px-2 py-2.5">
                  <s.icon className="mx-auto h-4 w-4" style={{ color: s.color }} />
                  <p className="mt-1 font-display text-sm font-black text-ink">{s.value}</p>
                  <p className="text-[11px] font-bold text-dim">{s.label}</p>
                </div>
              ))}
            </div>
            <p className="mt-2 text-center text-xs font-bold text-dim">
              {L(lang,
                `لحد دلوقتي: اتغطّى ${whole(cum.served, lang)} MWh · انبعاثات ${num(cum.co2, lang)} طن · ساعات انقطاع ${num(cum.blackouts, lang)}`,
                `So far: ${whole(cum.served, lang)} MWh served · ${num(cum.co2, lang)} t emitted · ${cum.blackouts} blackout hours`)}
            </p>

            <div className="mt-3">{chart}</div>
            <div className="mt-1 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px] font-bold text-dim">
              {[
                ["#f0ad1c", L(lang, "شمسية", "Solar")],
                ["#4cc3e6", L(lang, "رياح", "Wind")],
                ["#39b54a", L(lang, "بطارية", "Battery")],
                ["#2b6cb0", L(lang, "مائية", "Hydro")],
                ["#a08b74", L(lang, "غاز", "Gas")],
                ["#c93a3a", L(lang, "انقطاع", "Unmet")],
              ].map(([c, label]) => (
                <span key={label} className="flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: c }} /> {label}
                </span>
              ))}
              <span className="flex items-center gap-1">
                <span className="inline-block h-0.5 w-3.5 bg-ink" /> {L(lang, "الطلب", "Demand")}
              </span>
            </div>
          </section>

          {dayDone && (
            <section className="pop-in mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
                <Trophy className="h-5 w-5" style={{ color: "var(--gold)" }} />
                {L(lang, "تقرير اليوم", "The day's report")}
              </h2>
              <div className="mt-3 grid grid-cols-2 gap-2 text-center">
                {[
                  { label: L(lang, "طاقة اتغطّت", "Energy served"), value: `${whole(sim.totals.served, lang)} / ${whole(DAY_ENERGY, lang)} MWh` },
                  { label: L(lang, "ساعات الانقطاع", "Blackout hours"), value: `${num(sim.totals.blackoutHours, lang)} / ٢٤` },
                  { label: L(lang, "انبعاثات CO₂", "CO₂ emissions"), value: `${num(sim.totals.co2, lang)} ${L(lang, "طن", "t")}` },
                  { label: L(lang, "الطاقة النظيفة", "Clean energy"), value: `${num(Math.round(sim.totals.cleanShare * 100), lang)}٪` },
                  { label: L(lang, "شحن البطاريات", "Battery charged"), value: `${whole(sim.totals.chargedTotal, lang)} MWh` },
                  { label: L(lang, "تفريغ البطاريات", "Battery discharged"), value: `${whole(sim.totals.dischargedTotal, lang)} MWh` },
                ].map((s) => (
                  <div key={s.label} className="rounded-2xl bg-surface2 px-2 py-2.5">
                    <p className="font-display text-sm font-black text-ink">{s.value}</p>
                    <p className="mt-0.5 text-[11px] font-bold text-dim">{s.label}</p>
                  </div>
                ))}
              </div>
              <ul className="mt-3 grid gap-1.5">
                {MISSIONS.map((m) => {
                  const passedNow = m.check(sim.totals, budget);
                  const ownedBefore = store.missionsDone.includes(m.id);
                  return (
                    <li key={m.id} className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold ${passedNow || ownedBefore ? "bg-goodsoft text-good" : "bg-surface2 text-dim"}`}>
                      {passedNow || ownedBefore ? <Check className="h-4 w-4 shrink-0" /> : <Target className="h-4 w-4 shrink-0" />}
                      {L(lang, m.titleAr, m.titleEn)}
                      {passedNow && !ownedBefore && <span className="ms-auto text-xs">{L(lang, "جديدة!", "New!")}</span>}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 text-xs leading-relaxed text-dim">
                {sim.totals.blackoutHours === 0
                  ? L(lang, "يوم كامل من غير انقطاع — مدينتك عدّت كل الساعات. جرّب دلوقتي تقلل الغاز أو تبني أرخص ولسه تحافظ على النور.", "A full day with no blackout — your city passed every hour. Now try burning less gas or building cheaper while keeping the lights on.")
                  : L(lang, "فيه ساعات انقطاع في اليوم ده (الحتت الحمراء في الرسم). ركّز على الساعات الحمراء: غالبًا ذروة المساء — سد أو بطاريات أو غاز بيغطوها.", "There are blackout hours in this day (the red parts of the chart). Focus on the red hours: usually the evening peak — a dam, batteries or gas covers them.")}
              </p>
            </section>
          )}

          <button type="button" onClick={() => setTab("learn")}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99]">
            {L(lang, "المحطة الجاية: المهام والتحديات والبطاقات", "Next station: missions, challenges & cards")} <ChevronLeft className="h-5 w-5 rtl:-scale-x-100" />
          </button>
        </div>
      )}

      {/* ================= 3) MISSIONS, CHALLENGES & CARDS ================= */}
      {tab === "learn" && (
        <div role="tabpanel">
          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              {store.master
                ? <><BadgeCheck className="h-5 w-5" style={{ color: "var(--gold)" }} /> {L(lang, "شارة مهندس مدينة الطاقة — كسبتها!", "Energy City Engineer badge — earned!")}</>
                : <><Sparkles className="h-5 w-5 text-accent" /> {L(lang, "طريقك لشارة مهندس مدينة الطاقة", "Your road to the Energy City Engineer badge")}</>}
            </h2>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-surface2" role="progressbar"
              aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}
              aria-label={L(lang, "تقدم شارة مهندس مدينة الطاقة", "Energy City Engineer badge progress")}>
              <div className="h-full rounded-full" style={{ width: `${progressPct}%`, background: "var(--gold)" }} />
            </div>
            <p className="mt-2 text-sm font-bold text-dim">
              {L(lang, `المهام: ${num(store.missionsDone.length, lang)}/${num(MISSIONS.length, lang)} · التحديات: ${num(challengesDone.length, lang)}/${num(CHALLENGES.length, lang)} · بطاقات التعلّم: ${num(store.cardsRead.length, lang)}/${num(CARDS.length, lang)} · أحسن اختبار: ${num(store.bestQuiz, lang)}/${num(QUIZ.length, lang)} (الشارة عند ٦ أو أكثر)`,
                `Missions: ${store.missionsDone.length}/${MISSIONS.length} · challenges: ${challengesDone.length}/${CHALLENGES.length} · learn cards: ${store.cardsRead.length}/${CARDS.length} · best quiz: ${store.bestQuiz}/${QUIZ.length} (the badge needs 6 or more)`)}
            </p>

            <h3 className="mt-4 flex items-center gap-2 font-display text-sm font-black text-ink">
              <Target className="h-4 w-4 text-accent" /> {L(lang, "المهام الثلاث", "The three missions")}
            </h3>
            <div className="mt-2 grid gap-2">
              {MISSIONS.map((m) => {
                const done = store.missionsDone.includes(m.id);
                return (
                  <div key={m.id} className={`rounded-2xl px-3 py-2.5 ${done ? "bg-goodsoft" : "bg-surface2"}`}>
                    <p className={`flex items-center gap-2 text-sm font-bold ${done ? "text-good" : "text-ink"}`}>
                      {done ? <Check className="h-4 w-4 shrink-0" /> : <Target className="h-4 w-4 shrink-0 text-dim" />}
                      {L(lang, m.titleAr, m.titleEn)}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-dim">{L(lang, m.descAr, m.descEn)}</p>
                  </div>
                );
              })}
            </div>

            <h3 className="mt-4 flex items-center gap-2 font-display text-sm font-black text-ink">
              <ListChecks className="h-4 w-4 text-accent" /> {L(lang, "التحديات العملية", "Hands-on challenges")}
            </h3>
            <ul className="mt-2 grid gap-1.5">
              {CHALLENGES.map((ch) => {
                const done = challengesDone.includes(ch.id);
                return (
                  <li key={ch.id} className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold ${done ? "bg-goodsoft text-good" : "bg-surface2 text-dim"}`}>
                    {done ? <Check className="h-4 w-4 shrink-0" /> : <Zap className="h-4 w-4 shrink-0" />}
                    {L(lang, ch.titleAr, ch.titleEn)}
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-xs leading-relaxed text-dim">
              {L(lang,
                "المهام والتحديات بتتفحص من أيام بتشغّلها بنفسك في محطة «تشغيل اليوم» ومن مدينة بتبنيها في محطة «البناء والمدينة» — وكلها بتتحفظ على جهازك.",
                "The missions and challenges are checked against days you run yourself in the “Run the Day” station and the city you build in the “Build & City” station — and everything is saved on your device.")}
            </p>
          </section>

          <h3 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
            <BookOpen className="h-5 w-5 text-accent" />
            {L(lang, "بطاقات التعلّم", "Learn cards")}
          </h3>
          <div className="grid gap-3">
            {CARDS.map((c) => {
              const open = openCard === c.id;
              const read = store.cardsRead.includes(c.id);
              return (
                <article key={c.id} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
                  <button type="button" aria-expanded={open}
                    onClick={() => {
                      setOpenCard(open ? null : c.id);
                      if (!read) bump((prev) => ({ cardsRead: [...prev.cardsRead, c.id] }));
                    }}
                    className="flex w-full items-center gap-2 text-start">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
                      <c.icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1 font-display text-base font-bold text-ink">
                      {lang === "ar" ? c.titleAr : c.titleEn}
                    </span>
                    {read && <Check className="h-4 w-4 shrink-0 text-good" />}
                    <ChevronRight className={`h-4 w-4 shrink-0 text-dim transition ${open ? "rotate-90" : ""}`} />
                  </button>
                  {open && (
                    <div className="pop-in mt-2">
                      <p className="text-sm leading-relaxed text-dim">{lang === "ar" ? c.bodyAr : c.bodyEn}</p>
                      <p className="mt-3 flex items-start gap-1.5 rounded-2xl bg-accentsoft px-3 py-2 text-xs leading-relaxed text-accent">
                        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{L(lang, "معلومة: ", "Fact: ")}{lang === "ar" ? c.factAr : c.factEn}</span>
                      </p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          <button type="button" onClick={() => setTab("quiz")}
            className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99]">
            {L(lang, "المحطة الأخيرة: الاختبار الختامي", "Final station: the closing quiz")} <ChevronLeft className="h-5 w-5 rtl:-scale-x-100" />
          </button>
        </div>
      )}

      {/* ================= 4) FINAL QUIZ ================= */}
      {tab === "quiz" && (
        <div role="tabpanel">
          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <BookOpen className="h-5 w-5 text-accent" />
              {L(lang, "الاختبار الختامي — بنقاط حقيقية", "The final quiz — for real points")}
            </h2>
            {qDone ? (
              <div className="pop-in mt-3 text-center">
                <Trophy className="mx-auto h-10 w-10 text-gold" />
                <p className="mt-2 font-display text-lg font-bold text-ink">
                  {L(lang, `جبت ${num(qScore, lang)} من ${num(QUIZ.length, lang)}`, `You scored ${qScore} of ${QUIZ.length}`)}
                </p>
                <p className="mt-2 text-sm font-bold" role="status" style={{ color: awarded !== null && awarded > 0 ? "var(--good)" : "var(--dim)" }}>
                  {token
                    ? awarded !== null
                      ? awarded > 0
                        ? L(lang, `كسبت ${num(awarded, lang)} نقطة انضافت لنقاطك.`, `You earned ${awarded} points, added to your total.`)
                        : L(lang, "الاختبار كان سريع أو مفيش إجابات صح — مفيش نقاط المرة دي.", "The quiz was too quick or had no correct answers — no points this time.")
                      : L(lang, "بنسجّل نقاطك…", "Recording your points…")
                    : L(lang, "سجّل دخولك عشان الإجابات الصحيحة تتحول لنقاط.", "Sign in so correct answers turn into points.")}
                </p>
                <p className="mt-1 text-sm text-dim">
                  {qScore >= 6
                    ? L(lang, "شغل مهندس شبكة حقيقي! ارجع للمدينة وجرّب مزيجًا أصعب: غاز أقل أو ميزانية أضيق.", "A real grid engineer's work! Go back to the city and try a harder mix: less gas or a tighter budget.")
                    : L(lang, "بداية كويسة! شغّل يومًا وراقب الشمس والبطارية وذروة المساء، وبعدين حاول الاختبار تاني.", "A good start! Run a day and watch the sun, the battery and the evening peak, then retake the quiz.")}
                </p>
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  <button type="button" onClick={restartQuiz}
                    className="flex items-center gap-1.5 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white">
                    <RotateCcw className="h-4 w-4" /> {L(lang, "العب تاني", "Play again")}
                  </button>
                  <button type="button" onClick={() => setTab("build")}
                    className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-sm font-bold text-ink">
                    <Zap className="h-4 w-4" /> {L(lang, "ارجع لمدينة الطاقة", "Back to the Energy City")}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <p className="mt-2 text-xs font-bold text-dim">
                  {L(lang, `سؤال ${num(qIdx + 1, lang)} من ${num(QUIZ.length, lang)}`, `Question ${qIdx + 1} of ${QUIZ.length}`)}
                  {" · "}{L(lang, `النقاط: ${num(qScore, lang)}`, `Score: ${qScore}`)}
                  {" · "}{L(lang, "كل إجابة صح = نقطتين حقيقيتين", "Every correct answer = 2 real points")}
                </p>
                <p className="mt-2 font-display text-base font-bold leading-relaxed text-ink">
                  {lang === "ar" ? quizQ.qAr : quizQ.qEn}
                </p>
                <div className="mt-3 grid gap-2">
                  {(lang === "ar" ? quizQ.optsAr : quizQ.optsEn).map((opt, i) => {
                    const picked = qPicked === i;
                    const correct = qPicked !== null && i === quizQ.answer;
                    const wrong = picked && i !== quizQ.answer;
                    return (
                      <button key={i} type="button" onClick={() => answerQuiz(i)}
                        disabled={qPicked !== null}
                        className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-start text-sm font-bold transition ${
                          correct ? "border-good bg-goodsoft text-good"
                            : wrong ? "border-bad bg-badsoft text-bad"
                            : "border-line bg-surface text-ink"}`}>
                        <span>{opt}</span>
                        {correct && <Check className="h-4 w-4 shrink-0" />}
                        {wrong && <X className="h-4 w-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                {qPicked !== null && (
                  <div className="pop-in mt-3">
                    <p className="rounded-2xl bg-accentsoft px-3 py-2 text-xs leading-relaxed text-accent">
                      {lang === "ar" ? quizQ.whyAr : quizQ.whyEn}
                    </p>
                    <button type="button" onClick={nextQuiz}
                      className="mt-3 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white">
                      {qIdx + 1 >= QUIZ.length ? L(lang, "النتيجة", "See result") : L(lang, "السؤال اللي بعده", "Next question")}
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
          <p className="mt-3 text-center text-xs leading-relaxed text-dim">
            {L(lang,
              "كل إجابة في الاختبار مشروحة عمليًا في محطات البناء وتشغيل اليوم — التجربة بنفسك أسرع مذاكرة.",
              "Every quiz answer is explained hands-on in the build and run-the-day stations — experimenting yourself is the fastest revision.")}
          </p>
        </div>
      )}
    </main>
  );
}
