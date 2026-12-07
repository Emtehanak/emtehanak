// محاكاة الاحتباس الحراري — the greenhouse effect simulation.
// (Feature #5 of the newly chosen features, 2026-12-07.)
//
// A hands-on climate bench built on a simplified but real model:
//
//   • The gas bench: CO₂ (280–1,000 ppm) and methane
//     (700–3,500 ppb) sliders drive the IPCC-style simplified
//     radiative-forcing formulas ΔF = 5.35·ln(C/280) for CO₂ and
//     ΔF ≈ 0.036·(√M−√700) for methane, an equilibrium warming
//     ΔT ≈ 0.75·ΔF, a rough sea-level estimate and shrinking
//     Arctic ice — with presets for 1850, today, doubled CO₂ and
//     a worst case. It is labelled in the UI as an educational
//     simplified model, not a forecast.
//   • Temperature over the years: three emission scenarios
//     (green path / middle road / fossil-heavy) from 1850 to
//     2100, sharing the real historical CO₂/methane anchors to
//     2025 (≈280→425 ppm), with the ocean's thermal lag
//     integrated year by year (first-order response, τ≈45 y), a
//     year scrubber + play button and a temperature chart.
//   • Sea level & ice: a drawn coast where the water rises and
//     the ice cap shrinks with the warming you dial in, plus the
//     real stakes (Greenland ≈ 7.4 m, Antarctica ≈ 58 m if fully
//     melted).
//   • Save the planet: seven real mitigation actions whose
//     combined effect pulls the middle scenario's 2100 warming
//     down — the student sees that no single action is enough.
//   • Six learn cards, six challenges and an 8-question final
//     quiz whose numbers are computed from the same formulas.
//
// The quiz pays real account points server-side through
// recordChallengeResult (kind "greenhouse", 2 points per correct
// answer). Progress persists on the device; finishing all six
// challenges earns the «حارس المناخ» (Climate Guardian) badge.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Award, BookOpen, Check, ChevronLeft, ChevronRight, CloudSun, Factory,
  Flag, Gauge, GraduationCap, Leaf, Lightbulb, Moon, Pause, Play,
  RotateCcw, Sprout, Sun, ThermometerSun, Trophy, Waves, Wind, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

const arDigits = (s: string) => s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = n.toLocaleString("en-US");
  return lang === "ar" ? arDigits(s).replace(/,/g, "٬") : s;
};
const fmtDec = (lang: Lang, n: number, digits = 2) => {
  const s = n.toFixed(digits);
  return lang === "ar" ? arDigits(s).replace(".", "٫") : s;
};
const fmtStr = (lang: Lang, s: string) => (lang === "ar" ? arDigits(s) : s);

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i] as T;
    a[i] = a[j] as T;
    a[j] = tmp;
  }
  return a;
}

// ------------------------------------------------------------------
// The simplified climate model — one set of formulas everywhere.
// ------------------------------------------------------------------
const CO2_PRE = 280; // ppm, pre-industrial
const CH4_PRE = 700; // ppb, pre-industrial
const LAMBDA = 0.75; // °C per W/m² (equilibrium response)
const TAU = 45; // years, ocean thermal lag

const forcingCO2 = (ppm: number) => 5.35 * Math.log(ppm / CO2_PRE);
const forcingCH4 = (ppb: number) => 0.036 * (Math.sqrt(ppb) - Math.sqrt(CH4_PRE));
const forcing = (co2: number, ch4: number) => forcingCO2(co2) + forcingCH4(ch4);
const eqWarming = (co2: number, ch4: number) => LAMBDA * forcing(co2, ch4);
// Rough educational sea-level estimate by 2100 for a given warming.
const seaLevel2100 = (warmC: number) => 0.22 * Math.pow(Math.max(0, warmC), 1.2);
// Arctic summer-ice remaining, % of the pre-industrial extent.
const iceRemaining = (warmC: number) => Math.max(4, Math.min(100, 100 - 24 * warmC));

interface Scenario {
  id: string;
  nameAr: string; nameEn: string;
  descAr: string; descEn: string;
  color: string;
  anchors: Array<[number, number, number]>; // year, CO₂ ppm, CH₄ ppb
}

const HISTORY: Array<[number, number, number]> = [
  [1850, 280, 700], [1900, 296, 900], [1950, 311, 1100],
  [2000, 369, 1770], [2025, 425, 1930],
];

const SCENARIOS: Scenario[] = [
  {
    id: "green", nameAr: "الطريق الأخضر", nameEn: "The green path", color: "#178a50",
    descAr: "طاقة شمسية ورياح بسرعة، وميثان بيقل، وثاني أكسيد الكربون بيبلغ ذروته قريب وبعدين ينزل.",
    descEn: "Solar and wind scale up fast, methane falls, and CO₂ peaks soon then declines.",
    anchors: [...HISTORY, [2050, 440, 1400], [2100, 350, 1100]],
  },
  {
    id: "middle", nameAr: "الطريق الأوسط", nameEn: "The middle road", color: "#d9a441",
    descAr: "تحوّل بطيء: الانبعاثات بتزيد ببطء وثاني أكسيد الكربون بيكمل صعود لحد نهاية القرن.",
    descEn: "A slow transition: emissions keep creeping up and CO₂ climbs to the century's end.",
    anchors: [...HISTORY, [2050, 500, 2100], [2100, 600, 2400]],
  },
  {
    id: "heavy", nameAr: "وقود أحفوري بلا حدود", nameEn: "Fossil-heavy", color: "#c93a3a",
    descAr: "فحم وبترول وغاز من غير فرامل: ثاني أكسيد الكربون بيقرب من ٩٠٠ جزء في المليون سنة ٢١٠٠.",
    descEn: "Coal, oil and gas with no brakes: CO₂ approaches 900 ppm by 2100.",
    anchors: [...HISTORY, [2050, 560, 2600], [2100, 900, 3400]],
  },
];

interface YearPoint { year: number; co2: number; ch4: number; temp: number }

function scenarioSeries(sc: Scenario): YearPoint[] {
  const gasAt = (year: number): [number, number] => {
    const a = sc.anchors;
    for (let i = 1; i < a.length; i++) {
      const hi = a[i] as [number, number, number];
      if (year <= hi[0]) {
        const lo = a[i - 1] as [number, number, number];
        const f = (year - lo[0]) / (hi[0] - lo[0]);
        return [lo[1] + (hi[1] - lo[1]) * f, lo[2] + (hi[2] - lo[2]) * f];
      }
    }
    const last = a[a.length - 1] as [number, number, number];
    return [last[1], last[2]];
  };
  const out: YearPoint[] = [];
  let temp = 0;
  for (let year = 1850; year <= 2100; year++) {
    const [co2, ch4] = gasAt(year);
    // The ocean soaks up heat, so surface warming chases the
    // equilibrium with a lag of decades.
    temp += (eqWarming(co2, ch4) - temp) / TAU;
    out.push({ year, co2, ch4, temp });
  }
  return out;
}

const SERIES: Record<string, YearPoint[]> = Object.fromEntries(
  SCENARIOS.map((sc) => [sc.id, scenarioSeries(sc)]),
);
const pointAt = (id: string, year: number): YearPoint => {
  const s = SERIES[id] ?? (SERIES.middle as YearPoint[]);
  return s[Math.max(0, Math.min(s.length - 1, year - 1850))] as YearPoint;
};

// ------------------------------------------------------------------
// Persistent device store.
// ------------------------------------------------------------------
interface GreenhouseStore {
  scenariosTried: string[];
  maxWarming: number; // hottest equilibrium warming dialled in
  cooledBelow15: boolean; // brought the bench under +1.5 °C
  bestSavedTemp: number | null; // lowest 2100 warming in save-the-planet
  cardsRead: number[];
  quizBest: number;
}

const STORE_KEY = "emtehanak-greenhouse-v1";
const EMPTY_STORE: GreenhouseStore = {
  scenariosTried: [], maxWarming: 0, cooledBelow15: false,
  bestSavedTemp: null, cardsRead: [], quizBest: 0,
};

function loadStore(): GreenhouseStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const parsed = JSON.parse(raw) as Partial<GreenhouseStore>;
    return {
      scenariosTried: Array.isArray(parsed.scenariosTried)
        ? parsed.scenariosTried.filter((x): x is string => typeof x === "string") : [],
      maxWarming: typeof parsed.maxWarming === "number" ? parsed.maxWarming : 0,
      cooledBelow15: parsed.cooledBelow15 === true,
      bestSavedTemp: typeof parsed.bestSavedTemp === "number" ? parsed.bestSavedTemp : null,
      cardsRead: Array.isArray(parsed.cardsRead)
        ? parsed.cardsRead.filter((x): x is number => typeof x === "number") : [],
      quizBest: typeof parsed.quizBest === "number" ? parsed.quizBest : 0,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: GreenhouseStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Challenges — derived from the store, never checked off by hand.
// ------------------------------------------------------------------
interface ChallengeDef { id: string; ar: string; en: string; done: (s: GreenhouseStore) => boolean; progress: (s: GreenhouseStore) => string }

const CHALLENGES: ChallengeDef[] = [
  {
    id: "scenarios3", ar: "شغّل السيناريوهات الثلاثة لحد سنة ٢١٠٠", en: "Run all three scenarios to 2100",
    done: (s) => s.scenariosTried.length >= 3, progress: (s) => `${Math.min(s.scenariosTried.length, 3)}/3`,
  },
  {
    id: "hotWorld", ar: "وصّل الاحترار على المنضدة لأكتر من ٣ درجات وشوف الخطر", en: "Push the bench past +3 °C and see the danger",
    done: (s) => s.maxWarming > 3, progress: (s) => `${Math.min(s.maxWarming, 3).toFixed(1)}/3`,
  },
  {
    id: "coolWorld", ar: "نزّل الاحترار على المنضدة لتحت ١٫٥ درجة", en: "Bring the bench warming below +1.5 °C",
    done: (s) => s.cooledBelow15, progress: (s) => (s.cooledBelow15 ? "1/1" : "0/1"),
  },
  {
    id: "savePlanet", ar: "في «أنقذ الكوكب» نزّل احترار ٢١٠٠ لدرجتين أو أقل", en: "In Save the Planet, pull 2100 warming to +2 °C or less",
    done: (s) => s.bestSavedTemp !== null && s.bestSavedTemp <= 2,
    progress: (s) => (s.bestSavedTemp === null ? "0/1" : `${s.bestSavedTemp.toFixed(1)}°`),
  },
  {
    id: "learn", ar: "اقرأ بطاقات التعلّم الست كلها", en: "Read all six learn cards",
    done: (s) => s.cardsRead.length >= 6, progress: (s) => `${Math.min(s.cardsRead.length, 6)}/6`,
  },
  {
    id: "quiz", ar: "هات ٦ من ٨ أو أكثر في الاختبار الختامي", en: "Score 6 of 8 or more in the final quiz",
    done: (s) => s.quizBest >= 6, progress: (s) => `${Math.min(s.quizBest, 8)}/8`,
  },
];

// ------------------------------------------------------------------
// The drawn coast: ice cap, sea and a coastal city, all reacting
// to the warming value handed in.
// ------------------------------------------------------------------
function CoastScene({ warmC, lang }: { warmC: number; lang: Lang }) {
  const seaRisePx = Math.min(46, seaLevel2100(warmC) * 34);
  const seaY = 196 - seaRisePx;
  const iceW = 30 + (iceRemaining(warmC) / 100) * 96;
  const heat = Math.max(0, Math.min(1, warmC / 4.5));
  const sky = heat > 0.66 ? "#f6c177" : heat > 0.33 ? "#f2d8a7" : "#bfe3f2";
  return (
    <svg viewBox="0 0 320 240" className="w-full" role="img"
      aria-label={L(lang, "مشهد ساحلي: غطاء جليدي وبحر ومدينة ساحلية", "A coastal scene: ice cap, sea and a coastal city")}>
      <rect x="0" y="0" width="320" height="240" fill={sky} />
      <circle cx="282" cy="34" r={16 + heat * 8} fill="#f4b942" opacity="0.95" />
      {/* gas blanket */}
      <rect x="0" y="52" width="320" height={6 + heat * 16} fill="#8a6d3b" opacity={0.14 + heat * 0.3} />
      {/* land */}
      <path d="M0 240 L0 150 L120 150 L196 186 L320 186 L320 240 Z" fill="#c9b48a" />
      <path d="M0 240 L0 168 L110 168 L180 200 L320 200 L320 240 Z" fill="#a98f5f" opacity="0.55" />
      {/* ice cap */}
      <path d={`M0 150 L0 ${150 - iceW * 0.42} Q ${iceW * 0.55} ${138 - iceW * 0.5} ${iceW} 150 Z`}
        fill="#ffffff" stroke="#cfe6f2" strokeWidth="2" />
      {/* sea */}
      <rect x="150" y={seaY} width="170" height={240 - seaY} fill="#2e8fb8" opacity="0.82" />
      <path d={`M150 ${seaY} q 14 -5 28 0 t 28 0 t 28 0 t 28 0 t 28 0 t 30 0`} fill="none" stroke="#ffffff" strokeWidth="2" opacity="0.8" />
      {/* coastal city */}
      {[212, 238, 264].map((x, i) => {
        const h = [44, 62, 36][i] as number;
        return (
          <g key={x}>
            <rect x={x} y={196 - h} width="20" height={h} fill="#5d7169" />
            {[0, 1, 2].map((r) => (
              <rect key={r} x={x + 4} y={202 - h + r * 13} width="5" height="6" fill="#ffe9a8" />
            ))}
            <rect x={x + 12} y={202 - h} width="5" height="6" fill="#ffe9a8" />
          </g>
        );
      })}
      {/* factory + trees */}
      <rect x="128" y="128" width="26" height="22" fill="#7a7a72" />
      <rect x="146" y="106" width="7" height="24" fill="#5d5d57" />
      <circle cx="150" cy={98 - heat * 6} r={6 + heat * 5} fill="#9a9a92" opacity="0.75" />
      <circle cx="160" cy={88 - heat * 8} r={5 + heat * 4} fill="#9a9a92" opacity="0.55" />
      {[96, 112].map((x) => (
        <g key={x}>
          <rect x={x} y="136" width="4" height="14" fill="#7a5a36" />
          <circle cx={x + 2} cy="130" r="10" fill="#2e7d4f" opacity={1 - heat * 0.45} />
        </g>
      ))}
    </svg>
  );
}

// ------------------------------------------------------------------
// Station 1 — the gas bench.
// ------------------------------------------------------------------
const PRESETS: Array<{ id: string; ar: string; en: string; co2: number; ch4: number }> = [
  { id: "1850", ar: "سنة ١٨٥٠", en: "Year 1850", co2: 280, ch4: 700 },
  { id: "today", ar: "النهارده", en: "Today", co2: 425, ch4: 1930 },
  { id: "double", ar: "ضعف ثاني أكسيد الكربون", en: "Doubled CO₂", co2: 560, ch4: 1930 },
  { id: "worst", ar: "أسوأ حالة", en: "Worst case", co2: 1000, ch4: 3500 },
];

function GasBench({ lang, onWarming }: { lang: Lang; onWarming: (warmC: number) => void }) {
  const [co2, setCo2] = useState(425);
  const [ch4, setCh4] = useState(1930);
  const f = forcing(co2, ch4);
  const warm = eqWarming(co2, ch4);
  const sea = seaLevel2100(warm);
  const ice = iceRemaining(warm);

  useEffect(() => { onWarming(warm); }, [warm, onWarming]);

  const verdict = warm < 1.5
    ? L(lang, "في حدود هدف اتفاق باريس (١٫٥ درجة) — كوكب آمن نسبيًا.", "Within the Paris Agreement goal (1.5 °C) — a relatively safe planet.")
    : warm < 2.5
      ? L(lang, "أخطر من هدف باريس: موجات حر وفيضانات وجفاف أشد، وشعاب مرجانية بتتضرر.", "Beyond the Paris goal: harsher heatwaves, floods and droughts, and coral reefs suffering.")
      : warm < 3.5
        ? L(lang, "خطر كبير: مدن ساحلية بتغرق جزئيًا، ومحاصيل بتتأذى، وجليد القطب بيذوب بسرعة.", "Serious danger: coastal cities partly flooded, crops harmed, polar ice melting fast.")
        : L(lang, "كارثة مناخية: عالم مختلف تمامًا عن اللي نعرفه، بمخاطر على الغذاء والماء والساحل.", "A climate catastrophe: a world utterly unlike the one we know, with food, water and coasts at risk.");

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <ThermometerSun className="h-5 w-5 text-accent" />
        {L(lang, "منضدة الغازات", "The gas bench")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, "حرّك تركيز ثاني أكسيد الكربون والميثان في الهواء، وشوف «بطانية» الغازات وهي بتحبس حرارة أكتر: قوة الاحترار والاحترار المتوقع وارتفاع البحر والجليد الباقي — كلها محسوبة بمعادلات مبسطة من نماذج المناخ الحقيقية:",
          "Slide the CO₂ and methane concentrations in the air and watch the gas “blanket” trap more heat: warming power, expected warming, sea-level rise and remaining ice — all computed with simplified equations from real climate models:")}
      </p>
      <p className="mt-2 text-center font-display text-base font-black text-ink" dir="ltr">
        ΔF = 5.35·ln(CO₂/280) + 0.036·(√CH₄−√700) = {fmtDec(lang, f)} W/m²
      </p>

      <div className="mt-2 overflow-hidden rounded-2xl border border-line">
        <CoastScene warmC={warm} lang={lang} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-center">
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "الاحترار المتوقع", "Expected warming")}</p>
          <p className="font-display text-lg font-black" style={{ color: warm < 1.5 ? "var(--good)" : warm < 2.5 ? "var(--gold)" : "var(--bad)" }}>
            +{fmtDec(lang, warm, 1)}°{L(lang, "م", "C")}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "قوة الاحترار ΔF", "Warming power ΔF")}</p>
          <p className="font-display text-lg font-black text-ink">{fmtDec(lang, f)} {L(lang, "واط/م²", "W/m²")}</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "ارتفاع البحر تقريبًا بحلول ٢١٠٠", "Sea-level rise by ~2100")}</p>
          <p className="font-display text-lg font-black text-ink">{fmtDec(lang, sea)} {L(lang, "متر", "m")}</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "جليد القطب الشمالي الصيفي الباقي", "Arctic summer ice remaining")}</p>
          <p className="font-display text-lg font-black text-ink">{fmtNum(lang, Math.round(ice))}٪</p>
        </div>
      </div>
      <p className="mt-2 rounded-2xl p-3 text-sm font-bold leading-relaxed text-ink" role="status"
        style={{ background: warm < 1.5 ? "var(--good-soft)" : warm < 2.5 ? "var(--gold-soft)" : "var(--bad-soft)" }}>
        {verdict}
      </p>

      <label className="mt-4 block">
        <span className="flex justify-between text-sm font-bold text-ink">
          <span className="flex items-center gap-1"><Factory className="h-4 w-4 text-accent" />{L(lang, "ثاني أكسيد الكربون CO₂", "Carbon dioxide CO₂")}</span>
          <span>{fmtNum(lang, co2)} {L(lang, "جزء/مليون", "ppm")}</span>
        </span>
        <input type="range" min={280} max={1000} step={5} value={co2}
          aria-label={L(lang, "تركيز ثاني أكسيد الكربون بجزء في المليون", "CO₂ concentration in ppm")}
          onChange={(e) => setCo2(Number(e.target.value))}
          className="mt-1 w-full" />
      </label>
      <label className="mt-2 block">
        <span className="flex justify-between text-sm font-bold text-ink">
          <span className="flex items-center gap-1"><Wind className="h-4 w-4 text-accent" />{L(lang, "الميثان CH₄", "Methane CH₄")}</span>
          <span>{fmtNum(lang, ch4)} {L(lang, "جزء/مليار", "ppb")}</span>
        </span>
        <input type="range" min={700} max={3500} step={10} value={ch4}
          aria-label={L(lang, "تركيز الميثان بجزء في المليار", "Methane concentration in ppb")}
          onChange={(e) => setCh4(Number(e.target.value))}
          className="mt-1 w-full" />
      </label>
      <p className="text-xs leading-relaxed text-dim">
        {L(lang, "لاحظ: الميثان أقوى بكتير من ثاني أكسيد الكربون لكل جزيء، لكنه أقل في الهواء وبيتفكك في حوالي ١٢ سنة — عشان كده خفضه بيبرد الكوكب بسرعة. وثاني أكسيد الكربون بيقعد قرون، فخفضه هو الحل الطويل.",
          "Notice: methane is far stronger than CO₂ per molecule, but there is less of it and it breaks down in about 12 years — so cutting it cools the planet fast. CO₂ lingers for centuries, so cutting it is the long-term fix.")}
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {PRESETS.map((p) => {
          const selected = co2 === p.co2 && ch4 === p.ch4;
          return (
            <button key={p.id} type="button" aria-pressed={selected}
              onClick={() => { setCo2(p.co2); setCh4(p.ch4); }}
              className="min-h-11 rounded-2xl px-3 font-display text-sm font-black"
              style={{
                background: selected ? "var(--accent)" : "var(--surface-2)",
                color: selected ? "#fff" : "var(--dim)",
              }}>
              {L(lang, p.ar, p.en)}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-dim">
        {L(lang, "نموذج تعليمي مبسط: الأرقام تقريبية وهدفها فهم العلاقة بين الغازات والحرارة، مش تنبؤ رسمي. الاحترار الفعلي بييجي متأخر عن «المتوقع» لأن المحيطات بتمتص الحرارة ببطء — وده اللي هتشوفه في المحطة الجاية.",
          "A simplified educational model: the numbers are approximate and meant to show how gases drive temperature, not an official forecast. Actual warming lags the “expected” value because the oceans absorb heat slowly — which the next station shows.")}
      </p>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 2 — temperature over the years, three scenarios.
// ------------------------------------------------------------------
function ScenarioChart({ lang, selected, year }: { lang: Lang; selected: string; year: number }) {
  const W = 320, H = 190, padL = 30, padR = 8, padT = 10, padB = 22;
  const maxT = 4.5;
  const x = (yr: number) => padL + ((yr - 1850) / 250) * (W - padL - padR);
  const y = (temp: number) => H - padB - (temp / maxT) * (H - padT - padB);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img"
      aria-label={L(lang, "رسم بياني لاحترار الأرض من ١٨٥٠ ل٢١٠٠ في ثلاثة سيناريوهات", "Chart of Earth's warming from 1850 to 2100 in three scenarios")}>
      {[0, 1.5, 3, 4.5].map((g) => (
        <g key={g}>
          <line x1={padL} y1={y(g)} x2={W - padR} y2={y(g)} stroke="var(--border)" strokeWidth="1"
            strokeDasharray={g === 1.5 ? "4 3" : undefined} />
          <text x={padL - 4} y={y(g) + 3} textAnchor="end" fontSize="9" fill="var(--dim)" fontWeight="700">
            {fmtDec(lang, g, 1)}°
          </text>
        </g>
      ))}
      <text x={W - padR} y={y(1.5) - 4} textAnchor="end" fontSize="9" fill="var(--gold)" fontWeight="800">
        {L(lang, "هدف باريس ١٫٥°", "Paris goal 1.5°")}
      </text>
      {[1850, 1950, 2025, 2100].map((yr) => (
        <text key={yr} x={x(yr)} y={H - 6} textAnchor="middle" fontSize="9" fill="var(--dim)" fontWeight="700">
          {fmtNum(lang, yr)}
        </text>
      ))}
      {SCENARIOS.map((sc) => {
        const pts = (SERIES[sc.id] as YearPoint[])
          .filter((p) => p.year % 5 === 0 || p.year === 2100)
          .map((p) => `${x(p.year).toFixed(1)},${y(p.temp).toFixed(1)}`)
          .join(" ");
        const isSel = sc.id === selected;
        return (
          <polyline key={sc.id} points={pts} fill="none" stroke={sc.color}
            strokeWidth={isSel ? 3.5 : 1.8} opacity={isSel ? 1 : 0.45} strokeLinejoin="round" />
        );
      })}
      <line x1={x(year)} y1={padT} x2={x(year)} y2={H - padB} stroke="var(--text)" strokeWidth="1.2" strokeDasharray="3 3" opacity="0.6" />
      {SCENARIOS.map((sc) => {
        const p = pointAt(sc.id, year);
        return <circle key={sc.id} cx={x(year)} cy={y(p.temp)} r={sc.id === selected ? 4.5 : 3} fill={sc.color} stroke="#fff" strokeWidth="1.5" />;
      })}
    </svg>
  );
}

function Scenarios({ lang, onScenarioDone }: { lang: Lang; onScenarioDone: (id: string) => void }) {
  const [selected, setSelected] = useState("middle");
  const [year, setYear] = useState(2025);
  const [playing, setPlaying] = useState(false);
  const rafRef = useRef(0);
  const lastRef = useRef<number | null>(null);

  const sc = SCENARIOS.find((s) => s.id === selected) ?? (SCENARIOS[1] as Scenario);
  const p = pointAt(selected, year);
  const end2100 = pointAt(selected, 2100);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  useEffect(() => {
    if (!playing) { lastRef.current = null; return; }
    const step = (ts: number) => {
      if (lastRef.current !== null) {
        const dt = (ts - lastRef.current) / 1000;
        setYear((yr) => {
          const next = yr + dt * 14; // ~14 years per second
          if (next >= 2100) {
            setPlaying(false);
            onScenarioDone(selected);
            return 2100;
          }
          return next;
        });
      }
      lastRef.current = ts;
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafRef.current);
  }, [playing, selected, onScenarioDone]);

  const yearInt = Math.round(year);
  const shown = pointAt(selected, yearInt);

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <CloudSun className="h-5 w-5 text-accent" />
        {L(lang, "الحرارة عبر السنين — ٣ سيناريوهات", "Temperature over the years — 3 scenarios")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, "من ١٨٥٠ ل٢٠٢٥ دي أرقام حقيقية: ثاني أكسيد الكربون طلع من ٢٨٠ لحوالي ٤٢٥ جزء في المليون، والأرض سخنت حوالي ١٫٣ درجة. من هنا ورايح، المستقبل اختيار: شغّل الزمن وشوف كل طريق بيودي لفين سنة ٢١٠٠:",
          "1850 to 2025 is real history: CO₂ rose from 280 to about 425 ppm and Earth warmed by roughly 1.3 °C. From here the future is a choice: run time forward and see where each road leads by 2100:")}
      </p>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {SCENARIOS.map((s) => {
          const isSel = s.id === selected;
          const end = pointAt(s.id, 2100);
          return (
            <button key={s.id} type="button" aria-pressed={isSel}
              onClick={() => { setSelected(s.id); setPlaying(false); }}
              className="min-h-14 rounded-2xl px-2 py-1.5 text-white"
              style={{ background: s.color, boxShadow: isSel ? "inset 0 0 0 3px var(--gold)" : undefined, opacity: isSel ? 1 : 0.72 }}>
              <span className="block font-display text-[13px] font-black leading-tight">{L(lang, s.nameAr, s.nameEn)}</span>
              <span className="block text-[11px] font-bold opacity-90">
                {L(lang, `٢١٠٠: +${fmtDec(lang, end.temp, 1)}°`, `2100: +${end.temp.toFixed(1)}°`)}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-sm leading-relaxed text-dim">{L(lang, sc.descAr, sc.descEn)}</p>

      <div className="mt-2 rounded-2xl border border-line bg-bg px-2 pt-2" dir="ltr">
        <ScenarioChart lang={lang} selected={selected} year={yearInt} />
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button type="button"
          onClick={() => { if (yearInt >= 2100) setYear(1850); setPlaying((v) => !v); }}
          aria-pressed={playing}
          className="flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
          {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
          {playing ? L(lang, "أوقف", "Pause") : L(lang, "شغّل الزمن", "Run time")}
        </button>
        <button type="button" onClick={() => { setPlaying(false); setYear(1850); }}
          aria-label={L(lang, "ارجع لسنة ١٨٥٠", "Back to 1850")}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-line bg-bg text-ink">
          <RotateCcw className="h-5 w-5" />
        </button>
        <span className="font-display text-xl font-black text-ink">{fmtNum(lang, yearInt)}</span>
      </div>
      <input type="range" min={1850} max={2100} step={1} value={yearInt}
        aria-label={L(lang, "السنة", "Year")}
        onChange={(e) => {
          const yr = Number(e.target.value);
          setPlaying(false);
          setYear(yr);
          if (yr >= 2100) onScenarioDone(selected);
        }}
        className="mt-1 w-full" />

      <div className="mt-2 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "ثاني أكسيد الكربون", "CO₂")}</p>
          <p className="font-display text-base font-black text-ink">{fmtNum(lang, Math.round(shown.co2))} {L(lang, "جزء/مليون", "ppm")}</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "الميثان", "Methane")}</p>
          <p className="font-display text-base font-black text-ink">{fmtNum(lang, Math.round(shown.ch4))} {L(lang, "جزء/مليار", "ppb")}</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "الاحترار", "Warming")}</p>
          <p className="font-display text-base font-black" style={{ color: sc.color }}>+{fmtDec(lang, shown.temp, 1)}°</p>
        </div>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-dim">
        {L(lang, `في «${sc.nameAr}» الاحترار سنة ٢١٠٠ حوالي +${fmtDec(lang, end2100.temp, 1)} درجة وارتفاع البحر تقريبًا ${fmtDec(lang, seaLevel2100(end2100.temp))} متر. لاحظ إن الحرارة بتتأخر عن الغازات: المحيطات الضخمة بتسخن ببطء، فاللي بنطلقه النهارده بيكمّل تسخين لعقود.`,
          `On “${sc.nameEn}” warming by 2100 is about +${end2100.temp.toFixed(1)} °C with roughly ${seaLevel2100(end2100.temp).toFixed(2)} m of sea-level rise. Notice temperature lags the gases: the vast oceans heat slowly, so what we emit today keeps warming for decades.`)}
      </p>
      <p className="mt-1 flex items-center gap-1.5 text-xs font-bold text-dim">
        <Gauge className="h-3.5 w-3.5 text-accent" />
        {L(lang, `دلوقتي سنة ${fmtNum(lang, yearInt)}: الاحترار +${fmtDec(lang, p.temp, 1)} درجة.`,
          `Now at year ${yearInt}: warming +${p.temp.toFixed(1)} °C.`)}
      </p>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 3 — sea level & ice stakes.
// ------------------------------------------------------------------
function SeaAndIce({ lang }: { lang: Lang }) {
  const [warm, setWarm] = useState(1.3);
  const sea = seaLevel2100(warm);
  const ice = iceRemaining(warm);
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Waves className="h-5 w-5 text-accent" />
        {L(lang, "البحر والجليد", "Sea level & ice")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, "البحر بيرتفع لسببين: المية بتتمدد لما تسخن، والجليد اللي على اليابسة (جرينلاند والقارة القطبية) بيذوب ويصب في المحيط. حرّك الاحترار وشوف الساحل:",
          "The sea rises for two reasons: water expands as it warms, and land ice (Greenland and Antarctica) melts into the ocean. Slide the warming and watch the coast:")}
      </p>
      <div className="mt-2 overflow-hidden rounded-2xl border border-line">
        <CoastScene warmC={warm} lang={lang} />
      </div>
      <label className="mt-3 block">
        <span className="flex justify-between text-sm font-bold text-ink">
          <span>{L(lang, "احترار الأرض", "Earth's warming")}</span>
          <span>+{fmtDec(lang, warm, 1)}°{L(lang, "م", "C")}</span>
        </span>
        <input type="range" min={0} max={4.5} step={0.1} value={warm}
          aria-label={L(lang, "احترار الأرض بالدرجات", "Earth's warming in degrees")}
          onChange={(e) => setWarm(Number(e.target.value))}
          className="mt-1 w-full" />
      </label>
      <div className="mt-2 grid grid-cols-2 gap-2 text-center">
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "ارتفاع البحر بحلول ٢١٠٠ تقريبًا", "Sea-level rise by ~2100")}</p>
          <p className="font-display text-lg font-black text-ink">{fmtDec(lang, sea)} {L(lang, "متر", "m")}</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "جليد القطب الشمالي الصيفي", "Arctic summer ice")}</p>
          <p className="font-display text-lg font-black text-ink">{fmtNum(lang, Math.round(ice))}٪ {L(lang, "باقي", "left")}</p>
        </div>
      </div>
      <ul className="mt-3 flex flex-col gap-2 text-sm leading-relaxed text-dim">
        <li className="rounded-2xl border border-line px-3.5 py-2.5">
          {L(lang, "لو جليد جرينلاند كله ذاب (على مدى قرون طويلة) البحر يرتفع حوالي ٧٫٤ متر، ولو جليد القارة القطبية الجنوبية كله ذاب يرتفع حوالي ٥٨ مترًا — عشان كده العلماء بيراقبوا الجليد بقلق.",
            "If all of Greenland's ice melted (over many centuries) the sea would rise about 7.4 m; all of Antarctica's, about 58 m — which is why scientists watch the ice anxiously.")}
        </li>
        <li className="rounded-2xl border border-line px-3.5 py-2.5">
          {L(lang, "جليد البحر في القطب الشمالي لما بيذوب مش بيرفع البحر (هو عايم أصلًا زي مكعب التلج في الكوباية)، لكنه بيكشف مية غامقة بتمتص حرارة الشمس بدل ما الجليد الأبيض يعكسها — فالاحترار بيتسارع.",
            "Melting Arctic sea ice does not raise the sea (it already floats, like an ice cube in a glass), but it exposes dark water that absorbs sunlight instead of white ice reflecting it — so warming speeds up.")}
        </li>
        <li className="rounded-2xl border border-line px-3.5 py-2.5">
          {L(lang, "مصر من أكتر البلاد المعرضة: دلتا النيل منخفضة، وارتفاع متر واحد في البحر بيهدد أراضي زراعية ومدن ساحلية زي الإسكندرية — عشان كده المناخ موضوع يخصنا مباشرة.",
            "Egypt is among the most exposed countries: the Nile Delta is low-lying, and one metre of sea-level rise threatens farmland and coastal cities like Alexandria — climate is a subject that concerns us directly.")}
        </li>
      </ul>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 4 — save the planet: mitigation actions.
// ------------------------------------------------------------------
interface ActionDef { id: string; ar: string; en: string; cut: number; icon: "sun" | "leaf" | "wind" | "sprout" }

const ACTIONS: ActionDef[] = [
  { id: "renewables", ar: "طاقة شمسية ورياح بدل الفحم والغاز", en: "Solar & wind instead of coal and gas", cut: 0.45, icon: "sun" },
  { id: "methane", ar: "وقف تسرب الميثان من آبار الغاز والمقالب", en: "Stop methane leaks from gas wells and landfills", cut: 0.3, icon: "wind" },
  { id: "forests", ar: "حماية الغابات وزراعة مليارات الشجر", en: "Protect forests and plant billions of trees", cut: 0.25, icon: "leaf" },
  { id: "transport", ar: "عربيات كهربائية ومواصلات عامة وقطارات", en: "Electric cars, public transport and trains", cut: 0.2, icon: "wind" },
  { id: "efficiency", ar: "عزل المباني وأجهزة موفرة للطاقة", en: "Insulated buildings and efficient appliances", cut: 0.2, icon: "sun" },
  { id: "food", ar: "هدر أكل أقل ولحوم أقل", en: "Less food waste and less meat", cut: 0.15, icon: "sprout" },
  { id: "wetlands", ar: "حماية الأراضي الرطبة والمحيطات", en: "Protect wetlands and oceans", cut: 0.1, icon: "leaf" },
];

function SavePlanet({ lang, onResult }: { lang: Lang; onResult: (temp2100: number) => void }) {
  const [on, setOn] = useState<string[]>([]);
  const base = pointAt("middle", 2100).temp;
  const cut = ACTIONS.filter((a) => on.includes(a.id)).reduce((sum, a) => sum + a.cut, 0);
  const result = Math.max(0.8, base - cut);

  useEffect(() => { if (on.length > 0) onResult(result); }, [result, on.length, onResult]);

  const iconFor = (kind: ActionDef["icon"]) =>
    kind === "sun" ? <Sun className="h-5 w-5" /> : kind === "wind" ? <Wind className="h-5 w-5" />
      : kind === "sprout" ? <Sprout className="h-5 w-5" /> : <Leaf className="h-5 w-5" />;

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Leaf className="h-5 w-5 text-accent" />
        {L(lang, "أنقذ الكوكب", "Save the planet")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, `من غير إجراءات، «الطريق الأوسط» بيوصّلنا لاحترار +${fmtDec(lang, base, 1)} درجة سنة ٢١٠٠. فعّل الإجراءات وشوف كل واحد بيخصم قد إيه — هتلاحظ إن مفيش إجراء واحد كفاية لوحده:`,
          `With no action, the middle road reaches +${base.toFixed(1)} °C by 2100. Switch actions on and see what each one shaves off — notice that no single action is enough alone:`)}
      </p>

      <div className="mt-3 rounded-2xl p-3 text-center" role="status"
        style={{ background: result <= 1.5 ? "var(--good-soft)" : result <= 2 ? "var(--accent-soft)" : result <= 2.5 ? "var(--gold-soft)" : "var(--bad-soft)" }}>
        <p className="text-[11px] font-black text-dim">{L(lang, "احترار سنة ٢١٠٠ بعد إجراءاتك", "2100 warming after your actions")}</p>
        <p className="font-display text-3xl font-black text-ink">+{fmtDec(lang, result, 1)}°{L(lang, "م", "C")}</p>
        <p className="text-sm font-bold text-dim">
          {result <= 1.5
            ? L(lang, "هدف باريس اتحقق! كوكب آمن للأجيال الجاية.", "Paris goal met! A safe planet for the next generations.")
            : result <= 2
              ? L(lang, "تحت درجتين — خطر أقل بكتير، بس لسه فيه شغل.", "Under two degrees — far less danger, but still work to do.")
              : L(lang, "لسه فوق درجتين — فعّل إجراءات أكتر.", "Still above two degrees — switch on more actions.")}
        </p>
      </div>

      <div className="mt-3 flex flex-col gap-2">
        {ACTIONS.map((a) => {
          const active = on.includes(a.id);
          return (
            <button key={a.id} type="button" aria-pressed={active}
              onClick={() => setOn((prev) => (active ? prev.filter((x) => x !== a.id) : [...prev, a.id]))}
              className="flex min-h-12 items-center gap-2.5 rounded-2xl border-2 px-3.5 py-2 text-start"
              style={{
                borderColor: active ? "var(--good)" : "var(--border)",
                background: active ? "var(--good-soft)" : "var(--bg)",
                color: "var(--text)",
              }}>
              <span style={{ color: active ? "var(--good)" : "var(--dim)" }}>{iconFor(a.icon)}</span>
              <span className="flex-1 text-sm font-bold">{L(lang, a.ar, a.en)}</span>
              <span className="shrink-0 font-display text-sm font-black" style={{ color: "var(--good)" }} dir="ltr">
                −{fmtDec(lang, a.cut)}°
              </span>
              {active && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-dim">
        {L(lang, "أرقام تقريبية تعليمية لحجم تأثير كل إجراء لو اتنفذ عالميًا وبقوة. الدرس الحقيقي: الحل حزمة إجراءات مع بعض، وكل عُشر درجة بنمنعها بيفرق في الحر والفيضانات والغذاء.",
          "Approximate educational figures for each action's effect if done worldwide and strongly. The real lesson: the solution is a package of actions together, and every tenth of a degree we prevent matters for heat, floods and food.")}
      </p>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 5 — learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS: Array<{ ar: string; en: string; bodyAr: string; bodyEn: string }> = [
  {
    ar: "الصوبة الزجاجية اللي عايشين فيها", en: "The glasshouse we live in",
    bodyAr: "الشمس بتبعت ضوءها للأرض، والأرض بترجع الحرارة للأشعة تحت الحمراء. غازات زي ثاني أكسيد الكربون والميثان وبخار الماء بتمتص الأشعة دي وترجع جزء منها للأرض، زي زجاج الصوبة الزراعية. من غير الظاهرة الطبيعية دي كانت الأرض أبرد بحوالي ٣٣ درجة ومتجمدة. المشكلة مش وجود البطانية — المشكلة إننا بنتخنها بسرعة بحرق الفحم والبترول والغاز.",
    bodyEn: "The Sun sends its light to Earth, and Earth sends heat back as infrared radiation. Gases such as CO₂, methane and water vapour absorb that radiation and return part of it to Earth, like the glass of a greenhouse. Without this natural effect Earth would be about 33 °C colder and frozen. The problem is not the blanket's existence — it is that we are thickening it fast by burning coal, oil and gas.",
  },
  {
    ar: "ليه ثاني أكسيد الكربون هو البطل؟", en: "Why is CO₂ the main character?",
    bodyAr: "لأنه أكتر غاز بنطلقه وبيقعد في الهواء قرون طويلة. تركيزه كان ثابت حوالي ٢٨٠ جزء في المليون لآلاف السنين، ومن الثورة الصناعية طلع لحوالي ٤٢٥ — أعلى مستوى من ملايين السنين. وكل ما التركيز يتضاعف، قوة الاحترار بتزيد بنفس المقدار تقريبًا (علاقة لوغاريتمية): من ٢٨٠ ل٥٦٠ زي من ٥٦٠ ل١١٢٠ في قوة الاحترار.",
    bodyEn: "Because it is the gas we emit most and it stays in the air for centuries. Its concentration held near 280 ppm for thousands of years, then climbed since the industrial revolution to about 425 — the highest in millions of years. Each doubling adds about the same warming power (a logarithmic relation): 280→560 adds as much as 560→1120.",
  },
  {
    ar: "الميثان: القوي قصير العمر", en: "Methane: strong but short-lived",
    bodyAr: "جزيء الميثان بيحبس حرارة أقوى بكتير من جزيء ثاني أكسيد الكربون، لكنه بيتفكك في الهواء في حوالي ١٢ سنة بس. مصادره: تسربات الغاز الطبيعي، وتربية المواشي، ومقالب القمامة، وحقول الأرز. عشان عمره قصير، خفض الميثان هو أسرع فرامل نقدر ندوسها على الاحترار في السنين الجاية، بينما خفض ثاني أكسيد الكربون هو اللي بيحدد مصير القرون.",
    bodyEn: "A methane molecule traps far more heat than a CO₂ molecule, but it breaks down in the air in only about 12 years. Its sources: natural-gas leaks, livestock, landfills and rice fields. Because it is short-lived, cutting methane is the fastest brake we can press on warming in the coming years, while cutting CO₂ decides the centuries.",
  },
  {
    ar: "إزاي عرفنا إن الإنسان هو السبب؟", en: "How do we know humans are the cause?",
    bodyAr: "أدلة كتير متقاطعة: ثاني أكسيد الكربون بيزيد بنفس مقدار اللي بنحرقه، وبصمته الكيميائية (نظائر الكربون) بتقول إنه جاي من وقود أحفوري قديم، والطبقة العليا من الغلاف الجوي (الستراتوسفير) بتبرد بينما السطح بيسخن — وده توقيع البطانية الغازية مش الشمس، لأن الشمس لو زادت كانت سخنت الطبقتين. النماذج اللي بتشيل عامل الإنسان بس ما بتقدرش تفسر الاحترار المرصود.",
    bodyEn: "Many crossing lines of evidence: CO₂ rises by the amount we burn, its chemical fingerprint (carbon isotopes) says it comes from ancient fossil fuels, and the upper atmosphere (stratosphere) cools while the surface warms — the signature of a gas blanket, not the Sun, since a stronger Sun would warm both layers. Models without the human factor cannot explain the observed warming.",
  },
  {
    ar: "نقاط التحول الخطيرة", en: "Dangerous tipping points",
    bodyAr: "بعض أنظمة الأرض ممكن تعدي نقطة ما ترجعش بعدها بسهولة: ذوبان جليد جرينلاند، وموت الشعاب المرجانية الدافئة، وذوبان التربة المتجمدة في سيبيريا اللي بيطلق ميثان أكتر فيسخن أكتر. عشان كده كل عُشر درجة بيفرق، وهدف اتفاق باريس (١٫٥ درجة) مش رقم سحري لكنه حد بيقلل المخاطر دي جدًا.",
    bodyEn: "Some Earth systems can pass a point they do not easily return from: Greenland's ice melting away, warm-water coral reefs dying, Siberian permafrost thawing and releasing more methane that warms things further. That is why every tenth of a degree matters, and the Paris goal (1.5 °C) is not a magic number but a limit that greatly reduces these risks.",
  },
  {
    ar: "مصر والمناخ", en: "Egypt and the climate",
    bodyAr: "مصر بتساهم بنسبة صغيرة من انبعاثات العالم لكنها من أكتر البلاد تأثرًا: دلتا النيل المنخفضة مهددة بارتفاع البحر وتملّح التربة، وموجات الحر بتشتد على المدن، والماء أصلًا نادر. في نفس الوقت مصر عندها شمس ورياح من الأقوى في العالم، ومشروعات طاقة شمسية عملاقة زي بنبان في أسوان — فالحل عندنا فرصة كمان مش بس خطر.",
    bodyEn: "Egypt contributes a small share of world emissions but is among the most affected countries: the low Nile Delta is threatened by sea-level rise and salty soil, heatwaves intensify over cities, and water is already scarce. At the same time Egypt has some of the world's strongest sun and wind, and giant solar projects like Benban in Aswan — so the solution is an opportunity for us too, not only a danger.",
  },
];

function LearnCards({ lang, read, onRead }: { lang: Lang; read: number[]; onRead: (i: number) => void }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <BookOpen className="h-5 w-5 text-accent" />
        {L(lang, "بطاقات التعلّم", "Learn cards")}
        <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, read.length)}/{fmtNum(lang, 6)}</span>
      </h2>
      <div className="mt-3 flex flex-col gap-2">
        {LEARN_CARDS.map((card, i) => {
          const isOpen = open === i;
          const isRead = read.includes(i);
          return (
            <div key={i} className="rounded-2xl border border-line">
              <button type="button"
                onClick={() => { setOpen(isOpen ? null : i); if (!isOpen) onRead(i); }}
                className="flex min-h-12 w-full items-center gap-2 px-3.5 font-display text-sm font-bold text-ink"
                aria-expanded={isOpen}>
                <span className="flex-1 text-start">{L(lang, card.ar, card.en)}</span>
                {isRead && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
                {isOpen ? <ChevronLeft className="h-4 w-4 shrink-0 rotate-90 text-dim" /> : <ChevronLeft className="h-4 w-4 shrink-0 -rotate-90 text-dim" />}
              </button>
              {isOpen && (
                <p className="pop-in px-3.5 pb-3 text-sm leading-relaxed text-dim">{L(lang, card.bodyAr, card.bodyEn)}</p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 6 — the final quiz (8 questions, numbers computed).
// ------------------------------------------------------------------
interface QuizOption { ar: string; en: string }
interface QuizQ { textAr: string; textEn: string; options: QuizOption[]; answer: number }

function makeQuiz(): QuizQ[] {
  const qs: QuizQ[] = [];
  const withAnswer = (right: QuizOption, wrongs: QuizOption[]): { options: QuizOption[]; answer: number } => {
    const options = shuffle([right, ...wrongs.slice(0, 3)]);
    return { options, answer: options.indexOf(right) };
  };
  const deg = (n: number): QuizOption => ({
    ar: `حوالي +${fmtDec("ar", n, 1)} درجة`,
    en: `About +${n.toFixed(1)} °C`,
  });

  // 1) Warming from a random CO₂ level (methane at pre-industrial).
  {
    const levels = [350, 450, 560, 700];
    const co2 = levels[Math.floor(Math.random() * levels.length)] as number;
    const warm = eqWarming(co2, CH4_PRE);
    const { options, answer } = withAnswer(deg(warm), [deg(warm * 2), deg(warm / 2), deg(warm + 1.5)]);
    qs.push({
      textAr: `لو ثاني أكسيد الكربون وصل ${fmtNum("ar", co2)} جزء في المليون (والميثان عند مستوى ١٨٥٠)، الاحترار المتوقع في نموذجنا حوالي كام؟`,
      textEn: `If CO₂ reached ${co2} ppm (methane at its 1850 level), about what warming does our model expect?`,
      options, answer,
    });
  }
  // 2) Doubling CO₂ forcing.
  {
    const { options, answer } = withAnswer(
      { ar: "حوالي ٣٫٧ واط/م²", en: "About 3.7 W/m²" },
      [
        { ar: "حوالي ٠٫٤ واط/م²", en: "About 0.4 W/m²" },
        { ar: "حوالي ١٠ واط/م²", en: "About 10 W/m²" },
        { ar: "صفر — الغاز مش بيفرق", en: "Zero — the gas makes no difference" },
      ],
    );
    qs.push({
      textAr: "مضاعفة ثاني أكسيد الكربون من ٢٨٠ ل٥٦٠ جزء في المليون بتزود قوة الاحترار ΔF بحوالي كام؟",
      textEn: "Doubling CO₂ from 280 to 560 ppm increases the warming power ΔF by about…?",
      options, answer,
    });
  }
  // 3) Methane lifetime.
  {
    const { options, answer } = withAnswer(
      { ar: "حوالي ١٢ سنة", en: "About 12 years" },
      [
        { ar: "حوالي ١٢٠٠ سنة", en: "About 1,200 years" },
        { ar: "يوم واحد", en: "One day" },
        { ar: "للأبد — مش بيتفكك", en: "Forever — it never breaks down" },
      ],
    );
    qs.push({
      textAr: "الميثان بيقعد في الهواء قد إيه قبل ما يتفكك؟",
      textEn: "How long does methane stay in the air before breaking down?",
      options, answer,
    });
  }
  // 4) Historical CO₂.
  {
    const { options, answer } = withAnswer(
      { ar: "من ٢٨٠ لحوالي ٤٢٥ جزء في المليون", en: "From 280 to about 425 ppm" },
      [
        { ar: "من ١٠٠ ل١١٠ جزء في المليون", en: "From 100 to 110 ppm" },
        { ar: "من ٤٢٥ ل٢٨٠ جزء في المليون", en: "From 425 down to 280 ppm" },
        { ar: "ما اتغيرش خالص", en: "It has not changed at all" },
      ],
    );
    qs.push({
      textAr: "ثاني أكسيد الكربون في الهواء اتغير إزاي من ١٨٥٠ للنهارده؟",
      textEn: "How has CO₂ in the air changed from 1850 to today?",
      options, answer,
    });
  }
  // 5) Greenland sea-level stake.
  {
    const { options, answer } = withAnswer(
      { ar: "حوالي ٧٫٤ متر", en: "About 7.4 m" },
      [
        { ar: "حوالي ٧ سنتيمتر", en: "About 7 cm" },
        { ar: "حوالي ٧٤٠ مترًا", en: "About 740 m" },
        { ar: "البحر هينزل مش هيطلع", en: "The sea would fall, not rise" },
      ],
    );
    qs.push({
      textAr: "لو جليد جرينلاند كله ذاب على مدى قرون، البحر يرتفع حوالي كام؟",
      textEn: "If all of Greenland's ice melted over centuries, about how much would the sea rise?",
      options, answer,
    });
  }
  // 6) Sea ice melting.
  {
    const { options, answer } = withAnswer(
      { ar: "مش بيرفع البحر، لكنه بيكشف مية غامقة بتمتص الشمس فالاحترار يتسارع", en: "It does not raise the sea, but exposes dark water that absorbs sunlight, speeding warming" },
      [
        { ar: "بيرفع البحر مترين فورًا", en: "It raises the sea two metres at once" },
        { ar: "بيبرد الكوكب", en: "It cools the planet" },
        { ar: "مالوش أي تأثير", en: "It has no effect at all" },
      ],
    );
    qs.push({
      textAr: "جليد البحر العايم في القطب الشمالي لما بيذوب، بيحصل إيه؟",
      textEn: "When the floating sea ice of the Arctic melts, what happens?",
      options, answer,
    });
  }
  // 7) Scenario ordering in 2100 (computed).
  {
    const green = pointAt("green", 2100).temp;
    const heavy = pointAt("heavy", 2100).temp;
    const { options, answer } = withAnswer(
      { ar: `الطريق الأخضر حوالي +${fmtDec("ar", green, 1)}° والوقود الأحفوري حوالي +${fmtDec("ar", heavy, 1)}°`, en: `Green path about +${green.toFixed(1)}°, fossil-heavy about +${heavy.toFixed(1)}°` },
      [
        { ar: "الاتنين زي بعض بالظبط", en: "Both exactly the same" },
        { ar: "الطريق الأخضر أسخن من الوقود الأحفوري", en: "The green path is hotter than fossil-heavy" },
        { ar: "الاتنين هيبردوا الأرض تحت الصفر", en: "Both cool Earth below zero" },
      ],
    );
    qs.push({
      textAr: "في محاكاتنا، احترار سنة ٢١٠٠ في الطريق الأخضر مقابل الوقود الأحفوري بلا حدود؟",
      textEn: "In our simulation, 2100 warming on the green path versus fossil-heavy?",
      options, answer,
    });
  }
  // 8) Why warming lags.
  {
    const { options, answer } = withAnswer(
      { ar: "المحيطات الضخمة بتمتص الحرارة وبتسخن ببطء", en: "The vast oceans absorb heat and warm slowly" },
      [
        { ar: "الشمس بتتأخر في الشروق", en: "The Sun rises late" },
        { ar: "الغازات بتستنى إذن", en: "The gases wait for permission" },
        { ar: "الحرارة مش بتتأخر أصلًا", en: "Warming does not lag at all" },
      ],
    );
    qs.push({
      textAr: "ليه الاحترار الفعلي بييجي متأخر عن قوة احترار الغازات؟",
      textEn: "Why does actual warming lag behind the gases' warming power?",
      options, answer,
    });
  }
  return qs;
}

function FinalQuiz({ lang, token, onScore }: { lang: Lang; token: string | null; onScore: (score: number) => void }) {
  const queryClient = useQueryClient();
  const [started, setStarted] = useState(false);
  const [questions, setQuestions] = useState<QuizQ[]>([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [awarded, setAwarded] = useState<number | null>(null);
  const startedRef = useRef(Date.now());
  const done = started && idx >= questions.length;
  const q = questions[idx];

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; total: number; durationSec: number }) =>
      await api.recordChallengeResult({ token: token ?? undefined, kind: "greenhouse", correct: args.correct, total: args.total, durationSec: args.durationSec, localDate: localToday() }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    },
    onError: () => setAwarded(0),
  });

  const start = () => {
    setQuestions(makeQuiz());
    setIdx(0); setPicked(null); setScore(0); setAwarded(null);
    startedRef.current = Date.now();
    setStarted(true);
  };

  const pick = (i: number) => {
    if (picked !== null || !q) return;
    setPicked(i);
    const ok = i === q.answer;
    const nextScore = score + (ok ? 1 : 0);
    if (ok) setScore(nextScore);
    setTimeout(() => {
      const nextIdx = idx + 1;
      setPicked(null);
      setIdx(nextIdx);
      if (nextIdx >= questions.length) {
        onScore(nextScore);
        if (token) {
          const dur = Math.max(10, Math.round((Date.now() - startedRef.current) / 1000));
          recordM.mutate({ correct: nextScore, total: questions.length, durationSec: dur });
        }
      }
    }, 900);
  };

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <GraduationCap className="h-5 w-5 text-accent" />
        {L(lang, "الاختبار الختامي", "Final quiz")}
        {started && !done && <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, idx + 1)}/{fmtNum(lang, questions.length)}</span>}
      </h2>

      {!started && (
        <div className="pop-in mt-3 text-center">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang, "٨ أسئلة عن الغازات والحرارة والبحر والجليد والسيناريوهات — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on gases, temperature, sea, ice and scenarios — every correct answer earns 2 real account points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Play className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
          </button>
        </div>
      )}

      {started && !done && q && (
        <div className="pop-in mt-3" key={idx}>
          <p className="font-display text-lg font-bold leading-relaxed text-ink">{L(lang, q.textAr, q.textEn)}</p>
          <div className="mt-3 grid gap-2">
            {q.options.map((opt, i) => {
              const isAnswer = i === q.answer;
              const isPicked = picked === i;
              return (
                <button key={i} type="button" onClick={() => pick(i)} disabled={picked !== null}
                  className="min-h-12 rounded-2xl border-2 px-4 text-start font-display text-base font-bold text-ink"
                  style={{
                    borderColor: picked !== null && isAnswer ? "var(--good)" : isPicked ? "var(--bad)" : "var(--border)",
                    background: picked !== null && isAnswer ? "var(--good-soft)" : isPicked ? "var(--bad-soft)" : "var(--bg)",
                  }}>
                  <span dir="auto" className="inline-block">{L(lang, opt.ar, opt.en)}</span>
                  {picked !== null && isAnswer && <Check className="ms-2 inline h-5 w-5" style={{ color: "var(--good)" }} />}
                  {isPicked && !isAnswer && <X className="ms-2 inline h-5 w-5" style={{ color: "var(--bad)" }} />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {done && (
        <div className="pop-in mt-3 text-center">
          <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
          <p className="mt-2 font-display text-lg font-bold text-ink">
            {L(lang, `جبت ${fmtNum(lang, score)} من ${fmtNum(lang, questions.length)}`, `You scored ${score} of ${questions.length}`)}
          </p>
          <p className="mt-1 text-sm text-dim" role="status">
            {token
              ? awarded !== null
                ? awarded > 0
                  ? L(lang, `كسبت ${fmtNum(lang, awarded)} نقطة انضافت لنقاطك.`, `You earned ${awarded} points, added to your total.`)
                  : L(lang, "مفيش نقاط المرة دي — جرّب تاني.", "No points this time — try again.")
                : L(lang, "بنحفظ نتيجتك…", "Saving your result…")
              : L(lang, "سجّل دخولك عشان الإجابات الصحيحة تتحول لنقاط.", "Sign in so correct answers turn into points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <RotateCcw className="h-5 w-5" /> {L(lang, "اختبار جديد", "New quiz")}
          </button>
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------------
// Screen shell — stations + challenges + badge.
// ------------------------------------------------------------------
export function GreenhouseSimScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<GreenhouseStore>(() => loadStore());

  const update = (fn: (s: GreenhouseStore) => GreenhouseStore) => {
    setStore((prev) => {
      const next = fn(prev);
      saveStore(next);
      return next;
    });
  };

  const doneCount = useMemo(() => CHALLENGES.filter((c) => c.done(store)).length, [store]);
  const allDone = doneCount === CHALLENGES.length;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <ThermometerSun className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "محاكاة الاحتباس الحراري", "Greenhouse Effect Simulation")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="flex flex-col gap-4">
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang, "الأرض لابسة بطانية غازات بتحبس حرارتها — ومن غيرها كنا متجمدين. بس إحنا بنتخن البطانية دي بحرق الفحم والبترول والغاز. حرّك ثاني أكسيد الكربون والميثان بنفسك، وشغّل الزمن من ١٨٥٠ ل٢١٠٠ في ثلاثة سيناريوهات، وشوف البحر والجليد، وبعدين جرّب تنقذ الكوكب بإجراءات حقيقية. ٦ تحديات ووراهم شارة «حارس المناخ».",
              "Earth wears a blanket of gases that traps its heat — without it we would freeze. But we are thickening that blanket by burning coal, oil and gas. Slide CO₂ and methane yourself, run time from 1850 to 2100 in three scenarios, watch the sea and ice, then try to save the planet with real actions. Six challenges guard the “Climate Guardian” badge.")}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Flag className="h-4 w-4 shrink-0 text-accent" />
            <div className="h-2.5 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
              <div className="h-2.5 rounded-full transition-all duration-500" style={{ width: `${(doneCount / CHALLENGES.length) * 100}%`, background: "var(--accent)" }} />
            </div>
            <span className="text-sm font-bold text-dim">{fmtNum(lang, doneCount)}/{fmtNum(lang, CHALLENGES.length)}</span>
          </div>
          {store.bestSavedTemp !== null && (
            <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-dim">
              <Leaf className="h-3.5 w-3.5 text-accent" />
              {L(lang, `أفضل إنقاذ ليك: احترار ٢١٠٠ عند +${fmtDec(lang, store.bestSavedTemp, 1)} درجة.`,
                `Your best rescue: 2100 warming at +${store.bestSavedTemp.toFixed(1)} °C.`)}
            </p>
          )}
          {allDone && (
            <p className="pop-in mt-3 flex items-center gap-2 rounded-2xl p-3 font-display text-sm font-black text-ink" style={{ background: "var(--gold-soft)" }} role="status">
              <Award className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
              {L(lang, "شارة «حارس المناخ» — خلّصت التحديات الستة كلها!", "The “Climate Guardian” badge — you finished all six challenges!")}
            </p>
          )}
        </section>

        <GasBench lang={lang}
          onWarming={(warm) => update((s) => (warm <= s.maxWarming && (s.cooledBelow15 || warm >= 1.5)
            ? s
            : { ...s, maxWarming: Math.max(s.maxWarming, warm), cooledBelow15: s.cooledBelow15 || warm < 1.5 }))} />
        <Scenarios lang={lang}
          onScenarioDone={(id) => update((s) => (s.scenariosTried.includes(id) ? s : { ...s, scenariosTried: [...s.scenariosTried, id] }))} />
        <SeaAndIce lang={lang} />
        <SavePlanet lang={lang}
          onResult={(temp) => update((s) => (s.bestSavedTemp !== null && temp >= s.bestSavedTemp
            ? s
            : { ...s, bestSavedTemp: temp }))} />
        <LearnCards lang={lang} read={store.cardsRead} onRead={(i) => update((s) => (s.cardsRead.includes(i) ? s : { ...s, cardsRead: [...s.cardsRead, i] }))} />
        <FinalQuiz lang={lang} token={token} onScore={(sc) => update((s) => ({ ...s, quizBest: Math.max(s.quizBest, sc) }))} />

        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Trophy className="h-5 w-5 text-accent" />
            {L(lang, "التحديات", "Challenges")}
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            {CHALLENGES.map((c) => {
              const done = c.done(store);
              return (
                <li key={c.id} className="flex items-center gap-2.5 rounded-2xl border border-line px-3.5 py-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                    style={{ background: done ? "var(--good-soft)" : "var(--surface-2)", color: done ? "var(--good)" : "var(--dim)" }}>
                    {done ? <Check className="h-4 w-4" /> : <Flag className="h-4 w-4" />}
                  </span>
                  <span className="flex-1 text-sm font-bold text-ink">{L(lang, c.ar, c.en)}</span>
                  <span className="shrink-0 font-display text-sm font-black text-dim" dir="ltr">{fmtStr(lang, c.progress(store))}</span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 flex items-center gap-1.5 text-xs leading-relaxed text-dim">
            <Lightbulb className="h-4 w-4 shrink-0 text-accent" />
            {L(lang, "آخر مرة كان ثاني أكسيد الكربون عند ٤٢٥ جزء في المليون، كان ده من ملايين السنين — والبحر كان أعلى من النهارده بأمتار.",
              "The last time CO₂ stood at 425 ppm was millions of years ago — and the sea was metres higher than today.")}
          </p>
        </section>
      </div>
    </main>
  );
}
