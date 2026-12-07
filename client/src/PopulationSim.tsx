// محاكاة نمو السكان — the population growth simulation.
// (Feature #7 of the newly chosen features, 2026-12-07.)
//
// A hands-on demography bench built on a simplified cohort model:
//
//   • The city bench: a city of 100,000 people in five age groups
//     (0–14, 15–29, 30–44, 45–59, 60+), males and females tracked
//     separately. The student sets the birth rate and death rate
//     (per 1,000 people a year), net migration (people a year,
//     arriving mostly as young adults) and the city's carrying
//     capacity K — the population its water, food, housing and
//     services can support. Each simulated year adds births
//     (51.2% boys), subtracts age-specific deaths (the age profile
//     is scaled so the starting overall rate matches the slider),
//     ages everyone (a fifteenth of each 15-year group moves up),
//     and applies migration. When the population passes K,
//     crowding bites: births fall and deaths rise with the
//     overshoot, so the curve bends toward the capacity instead
//     of growing forever. Fifty years run with a play button and
//     a year scrubber, beside a live population pyramid, a
//     population-vs-capacity chart, the growth rate, the rule-of-
//     70 doubling time and the dependency ratio. It is labelled
//     in the UI as an educational simplified model.
//   • Read the pyramid: the three classic shapes — expansive
//     (young, like Niger), stationary, and constrictive (ageing,
//     like Japan) — drawn from real-shaped age shares, with each
//     one's dependency ratio computed from its own bars.
//   • Egypt & the world: Egypt's population at 1900/1950/2000/
//     today (rounded estimates) and the world's billion
//     milestones (1 billion in 1804 … 8 billion in 2022), with
//     the UN's expected peak of about 10.3 billion in the 2080s.
//   • Six learn cards, six challenges and an 8-question final
//     quiz whose numbers are computed from the same model.
//
// The quiz pays real account points server-side through
// recordChallengeResult (kind "population", 2 points per correct
// answer). Progress persists on the device; finishing all six
// challenges earns the «خبير السكان» (Population Expert) badge.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRightLeft, Award, Baby, BookOpen, Building2, Check, ChevronLeft,
  ChevronRight, Flag, Gauge, Globe, GraduationCap, HeartPulse, Home,
  Lightbulb, Moon, Pause, Play, Pyramid, RotateCcw, Scale, Sun, Trophy,
  TrendingDown, TrendingUp, Users, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

const arDigits = (s: string) => s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = Math.round(n).toLocaleString("en-US");
  return lang === "ar" ? arDigits(s).replace(/,/g, "٬") : s;
};
const fmtDec = (lang: Lang, n: number, digits = 1) => {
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
// The cohort model — one set of rules everywhere.
// ------------------------------------------------------------------
const GROUP_LABELS: Array<[string, string]> = [
  ["٠–١٤", "0–14"], ["١٥–٢٩", "15–29"], ["٣٠–٤٤", "30–44"],
  ["٤٥–٥٩", "45–59"], ["٦٠+", "60+"],
];
const INIT_M = [14300, 13800, 11100, 6900, 4000];
const INIT_F = [13700, 13200, 10900, 7100, 5000];
const START_POP = 100000;
// Age-specific yearly death chances for females; males run 15%
// higher. The whole profile is scaled so the city's starting
// overall death rate equals the student's slider.
const MORT_F = [0.0009, 0.0008, 0.0016, 0.005, 0.022];
// Migrants arrive mostly as young adults (with some children).
const MIG_DIST = [0.2, 0.55, 0.2, 0.05, 0];

export interface CitySettings { birth: number; death: number; mig: number; capacity: number }

interface YearPoint {
  year: number;
  pop: number;
  births: number;
  deaths: number;
  pressure: number; // pop / capacity
  male: number[];
  female: number[];
}

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

function simulate(s: CitySettings, years = 50): YearPoint[] {
  let male = [...INIT_M];
  let female = [...INIT_F];
  let baseDeaths = 0;
  for (let i = 0; i < 5; i++) {
    baseDeaths += (female[i] as number) * (MORT_F[i] as number)
      + (male[i] as number) * (MORT_F[i] as number) * 1.15;
  }
  const scale = ((s.death / 1000) * START_POP) / baseDeaths;
  const out: YearPoint[] = [{
    year: 0, pop: START_POP, births: 0, deaths: 0,
    pressure: START_POP / s.capacity, male: [...male], female: [...female],
  }];
  for (let year = 1; year <= years; year++) {
    const pop = sum(male) + sum(female);
    const over = Math.max(0, pop / s.capacity - 1);
    // Crowding past the carrying capacity: fewer births, more
    // deaths — the further past K, the harder it bites.
    const birthFactor = Math.max(0.25, 1 - 0.55 * over);
    const deathFactor = 1 + 1.4 * over;
    const births = (pop * s.birth) / 1000 * birthFactor;
    let deaths = 0;
    const nm = [...male];
    const nf = [...female];
    for (let i = 0; i < 5; i++) {
      const dm = (male[i] as number) * (MORT_F[i] as number) * 1.15 * scale * deathFactor;
      const df = (female[i] as number) * (MORT_F[i] as number) * scale * deathFactor;
      deaths += dm + df;
      nm[i] = (nm[i] as number) - dm;
      nf[i] = (nf[i] as number) - df;
    }
    // Ageing: a fifteenth of each 15-year group moves up a group.
    for (let i = 3; i >= 0; i--) {
      const am = (nm[i] as number) / 15;
      const af = (nf[i] as number) / 15;
      nm[i] = (nm[i] as number) - am;
      nm[i + 1] = (nm[i + 1] as number) + am;
      nf[i] = (nf[i] as number) - af;
      nf[i + 1] = (nf[i + 1] as number) + af;
    }
    nm[0] = (nm[0] as number) + births * 0.512;
    nf[0] = (nf[0] as number) + births * 0.488;
    if (s.mig >= 0) {
      for (let i = 0; i < 5; i++) {
        const add = (s.mig * (MIG_DIST[i] as number)) / 2;
        nm[i] = (nm[i] as number) + add;
        nf[i] = (nf[i] as number) + add;
      }
    } else {
      // People leaving are drawn from every age group in
      // proportion to its size, never more than 3% of a group.
      const total = sum(nm) + sum(nf);
      for (let i = 0; i < 5; i++) {
        const group = (nm[i] as number) + (nf[i] as number);
        const leave = Math.min(-s.mig * (group / total), group * 0.03);
        const shareM = group > 0 ? (nm[i] as number) / group : 0.5;
        nm[i] = Math.max(0, (nm[i] as number) - leave * shareM);
        nf[i] = Math.max(0, (nf[i] as number) - leave * (1 - shareM));
      }
    }
    male = nm;
    female = nf;
    const newPop = sum(male) + sum(female);
    out.push({
      year, pop: newPop, births, deaths,
      pressure: newPop / s.capacity, male: [...male], female: [...female],
    });
  }
  return out;
}

// Dependency ratio: children + elderly per working-age person.
function dependency(male: number[], female: number[]): number {
  const young = (male[0] as number) + (female[0] as number);
  const old = (male[4] as number) + (female[4] as number);
  const working = sum(male) + sum(female) - young - old;
  return working > 0 ? (young + old) / working : 0;
}

// ------------------------------------------------------------------
// Persistent device store.
// ------------------------------------------------------------------
interface PopulationStore {
  maxYear: number;
  maxPop: number;
  maxPressure: number;
  balancedFinish: boolean;
  shapesSeen: string[];
  cardsRead: number[];
  quizBest: number;
}

const STORE_KEY = "emtehanak-population-v1";
const EMPTY_STORE: PopulationStore = {
  maxYear: 0, maxPop: 0, maxPressure: 0, balancedFinish: false,
  shapesSeen: [], cardsRead: [], quizBest: 0,
};

function loadStore(): PopulationStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const parsed = JSON.parse(raw) as Partial<PopulationStore>;
    return {
      maxYear: typeof parsed.maxYear === "number" ? parsed.maxYear : 0,
      maxPop: typeof parsed.maxPop === "number" ? parsed.maxPop : 0,
      maxPressure: typeof parsed.maxPressure === "number" ? parsed.maxPressure : 0,
      balancedFinish: parsed.balancedFinish === true,
      shapesSeen: Array.isArray(parsed.shapesSeen)
        ? parsed.shapesSeen.filter((x): x is string => typeof x === "string") : [],
      cardsRead: Array.isArray(parsed.cardsRead)
        ? parsed.cardsRead.filter((x): x is number => typeof x === "number") : [],
      quizBest: typeof parsed.quizBest === "number" ? parsed.quizBest : 0,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: PopulationStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Challenges — derived from the store, never checked off by hand.
// ------------------------------------------------------------------
interface ChallengeDef { id: string; ar: string; en: string; done: (s: PopulationStore) => boolean; progress: (s: PopulationStore) => string }

const CHALLENGES: ChallengeDef[] = [
  {
    id: "run50", ar: "شغّل المحاكاة لحد السنة ٥٠", en: "Run the simulation to year 50",
    done: (s) => s.maxYear >= 50, progress: (s) => `${Math.min(s.maxYear, 50)}/50`,
  },
  {
    id: "double", ar: "ضاعف المدينة: وصّل سكانها ل٢٠٠ ألف أو أكثر", en: "Double the city: reach 200,000 people or more",
    done: (s) => s.maxPop >= 200000, progress: (s) => `${Math.min(Math.round(s.maxPop / 1000), 200)}/200k`,
  },
  {
    id: "overcrowd", ar: "ازحم المدينة فوق سعتها: ضغط ١٢٠٪ أو أكثر", en: "Overcrowd the city past its capacity: 120% pressure or more",
    done: (s) => s.maxPressure >= 1.2, progress: (s) => `${Math.min(Math.round(s.maxPressure * 100), 120)}/120%`,
  },
  {
    id: "balance", ar: "وازِن المدينة: اختم السنة ٥٠ بين ٩٥ و١٠٥ آلاف نسمة", en: "Balance the city: finish year 50 between 95,000 and 105,000 people",
    done: (s) => s.balancedFinish, progress: (s) => (s.balancedFinish ? "1/1" : "0/1"),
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
// The population pyramid: males one side, females the other.
// ------------------------------------------------------------------
function PyramidChart({ lang, male, female }: { lang: Lang; male: number[]; female: number[] }) {
  const maxSide = Math.max(...male, ...female, 1);
  return (
    <div dir="ltr">
      <div className="mb-1 flex items-center justify-between text-[11px] font-black">
        <span style={{ color: "#2e7fb8" }}>{L(lang, "ذكور", "Males")}</span>
        <span className="text-dim">{L(lang, "العمر", "Age")}</span>
        <span style={{ color: "#c2517a" }}>{L(lang, "إناث", "Females")}</span>
      </div>
      <div className="flex flex-col gap-1">
        {[4, 3, 2, 1, 0].map((i) => {
          const m = male[i] as number;
          const f = female[i] as number;
          const label = GROUP_LABELS[i] as [string, string];
          return (
            <div key={i} className="flex items-center gap-1.5">
              <span className="w-12 shrink-0 text-end text-[11px] font-bold text-dim">
                {fmtNum(lang, m)}
              </span>
              <div className="flex h-6 flex-1 justify-end">
                <div className="h-6 rounded-s-md transition-all duration-300"
                  style={{ width: `${(m / maxSide) * 100}%`, background: "#2e7fb8" }} />
              </div>
              <span className="w-11 shrink-0 text-center font-display text-[11px] font-black text-ink">
                {lang === "ar" ? label[0] : label[1]}
              </span>
              <div className="h-6 flex-1">
                <div className="h-6 rounded-e-md transition-all duration-300"
                  style={{ width: `${(f / maxSide) * 100}%`, background: "#c2517a" }} />
              </div>
              <span className="w-12 shrink-0 text-[11px] font-bold text-dim">
                {fmtNum(lang, f)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// Station 1 — the city bench: 50 years of births, deaths,
// migration and carrying capacity.
// ------------------------------------------------------------------
const PRESETS: Array<{ id: string; ar: string; en: string; s: CitySettings }> = [
  { id: "balanced", ar: "مدينة متوازنة", en: "Balanced city", s: { birth: 18, death: 8, mig: 500, capacity: 250000 } },
  { id: "babyboom", ar: "طفرة مواليد", en: "Baby boom", s: { birth: 35, death: 7, mig: 0, capacity: 180000 } },
  { id: "aging", ar: "مدينة بتشيخ", en: "Ageing city", s: { birth: 9, death: 11, mig: -500, capacity: 200000 } },
  { id: "magnet", ar: "مغناطيس هجرة", en: "Migration magnet", s: { birth: 16, death: 8, mig: 4000, capacity: 220000 } },
  { id: "overcrowd", ar: "مدينة مزدحمة", en: "Overcrowded city", s: { birth: 28, death: 9, mig: 2000, capacity: 120000 } },
];

interface RunStats { year: number; maxPop: number; maxPressure: number; balanced: boolean }

function CityBench({ lang, onStats }: { lang: Lang; onStats: (st: RunStats) => void }) {
  const [settings, setSettings] = useState<CitySettings>(PRESETS[0]?.s ?? { birth: 18, death: 8, mig: 500, capacity: 250000 });
  const [year, setYear] = useState(0);
  const [playing, setPlaying] = useState(false);
  const rafRef = useRef(0);
  const lastRef = useRef<number | null>(null);

  const series = useMemo(() => simulate(settings), [settings]);
  const end = series[50] as YearPoint;

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  useEffect(() => {
    if (!playing) { lastRef.current = null; return; }
    const step = (ts: number) => {
      if (lastRef.current !== null) {
        const dt = (ts - lastRef.current) / 1000;
        setYear((yr) => {
          const next = yr + dt * 6; // ~6 years per second
          if (next >= 50) { setPlaying(false); return 50; }
          return next;
        });
      }
      lastRef.current = ts;
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafRef.current);
  }, [playing]);

  const yearInt = Math.round(year);
  const shown = series[yearInt] as YearPoint;

  useEffect(() => {
    const viewed = series.slice(0, yearInt + 1);
    onStats({
      year: yearInt,
      maxPop: Math.max(...viewed.map((p) => p.pop)),
      maxPressure: Math.max(...viewed.map((p) => p.pressure)),
      balanced: yearInt >= 50 && end.pop >= 95000 && end.pop <= 105000,
    });
  }, [series, yearInt, end.pop, onStats]);

  const set = (patch: Partial<CitySettings>) => {
    setPlaying(false);
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const netChange = shown.births - shown.deaths + settings.mig;
  const growthRate = shown.pop > 0 ? (netChange / shown.pop) * 100 : 0;
  const dep = dependency(shown.male, shown.female);
  const pressurePct = shown.pressure * 100;

  const verdict = shown.pressure > 1.2
    ? L(lang, "المدينة فوق سعتها بكتير: مية وسكن وخدمات مش مكفية، فالمواليد بتقل والوفيات بتزيد — ده ضغط السعة التحملية شغال قدامك.",
        "The city is far past its capacity: water, housing and services cannot keep up, so births fall and deaths rise — carrying-capacity pressure at work.")
    : shown.pressure > 1
      ? L(lang, "المدينة عدّت سعتها التحملية: الزحام بدأ يضغط على المواليد والوفيات.",
          "The city has passed its carrying capacity: crowding is starting to press on births and deaths.")
      : growthRate < -0.2
        ? L(lang, "المدينة بتنكمش: الوفيات والهجرة للخارج أكبر من المواليد. شوف الهرم وهو بيضيق من تحت وبيتقل من فوق.",
            "The city is shrinking: deaths and outward migration beat births. Watch the pyramid narrow at the base and grow heavy at the top.")
        : growthRate < 0.3
          ? L(lang, "المدينة شبه ثابتة: المواليد والوفيات والهجرة متوازنة تقريبًا.",
              "The city is nearly stable: births, deaths and migration roughly balance.")
          : L(lang, "المدينة بتنمو والسعة لسه مكفية. جرّب تزود النمو أو تقلل السعة وشوف إمتى الزحام يبدأ يفرملها.",
              "The city is growing and capacity still copes. Push growth up or capacity down and see when crowding starts braking it.");

  // Chart geometry.
  const W = 320, H = 170, padL = 34, padR = 8, padT = 12, padB = 20;
  const yMax = Math.max(settings.capacity, ...series.map((p) => p.pop)) * 1.08;
  const cx = (yr: number) => padL + (yr / 50) * (W - padL - padR);
  const cy = (pop: number) => H - padB - (pop / yMax) * (H - padT - padB);
  const line = series.map((p) => `${cx(p.year).toFixed(1)},${cy(p.pop).toFixed(1)}`).join(" ");

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Building2 className="h-5 w-5 text-accent" />
        {L(lang, "مدينة المية ألف — ٥٠ سنة قدام", "The 100,000 city — 50 years ahead")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, "مدينة فيها ١٠٠ ألف نسمة. انت اللي بيحدد مصيرها: معدل المواليد ومعدل الوفيات (لكل ألف نسمة في السنة)، والهجرة الصافية (ناس بتيجي أو بتمشي كل سنة)، والسعة التحملية — أقصى عدد تقدر مية المدينة وأكلها وسكنها وخدماتها يستحملوه. شغّل الزمن ٥٠ سنة وشوف السكان والهرم السكاني بيتغيروا قدامك:",
          "A city of 100,000 people whose fate you set: the birth rate and death rate (per 1,000 people a year), net migration (people arriving or leaving each year), and the carrying capacity — the most people its water, food, housing and services can support. Run time 50 years forward and watch the population and its pyramid change:")}
      </p>
      <p className="mt-2 text-center font-display text-sm font-black text-ink">
        {L(lang, "التغير في السنة = المواليد − الوفيات + الهجرة الصافية",
          "Yearly change = births − deaths + net migration")}
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2 text-center">
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, `السكان في السنة ${fmtNum(lang, yearInt)}`, `Population in year ${yearInt}`)}</p>
          <p className="font-display text-xl font-black text-ink">{fmtNum(lang, shown.pop)}</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "ضغط السعة التحملية", "Carrying-capacity pressure")}</p>
          <p className="font-display text-xl font-black"
            style={{ color: pressurePct > 120 ? "var(--bad)" : pressurePct > 100 ? "var(--gold)" : "var(--good)" }}>
            {fmtNum(lang, pressurePct)}٪
          </p>
        </div>
      </div>
      <div className="mt-2 h-3 overflow-hidden rounded-full" style={{ background: "var(--surface-2)" }}
        role="img" aria-label={L(lang, `ضغط السعة ${fmtNum(lang, pressurePct)} في المية`, `Capacity pressure ${Math.round(pressurePct)} percent`)}>
        <div className="h-3 rounded-full transition-all duration-300"
          style={{
            width: `${Math.min(100, pressurePct)}%`,
            background: pressurePct > 120 ? "var(--bad)" : pressurePct > 100 ? "var(--gold)" : "var(--accent)",
          }} />
      </div>
      <p className="mt-2 rounded-2xl p-3 text-sm font-bold leading-relaxed text-ink" role="status"
        style={{ background: shown.pressure > 1 ? "var(--bad-soft)" : growthRate < -0.2 ? "var(--gold-soft)" : "var(--good-soft)" }}>
        {verdict}
      </p>

      <div className="mt-3 rounded-2xl border border-line bg-bg px-2 pt-2" dir="ltr">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img"
          aria-label={L(lang, "رسم بياني لسكان المدينة عبر ٥٠ سنة مقارنة بسعتها التحملية", "Chart of the city's population over 50 years against its carrying capacity")}>
          <line x1={padL} y1={cy(settings.capacity)} x2={W - padR} y2={cy(settings.capacity)}
            stroke="var(--bad)" strokeWidth="1.6" strokeDasharray="5 3" />
          <text x={W - padR} y={cy(settings.capacity) - 4} textAnchor="end" fontSize="9" fill="var(--bad)" fontWeight="800">
            {L(lang, `السعة ${fmtNum(lang, settings.capacity)}`, `Capacity ${settings.capacity.toLocaleString("en-US")}`)}
          </text>
          {[0, 25, 50].map((yr) => (
            <text key={yr} x={cx(yr)} y={H - 5} textAnchor="middle" fontSize="9" fill="var(--dim)" fontWeight="700">
              {fmtNum(lang, yr)}
            </text>
          ))}
          <text x={padL - 4} y={cy(yMax / 1.08) + 3} textAnchor="end" fontSize="9" fill="var(--dim)" fontWeight="700">
            {fmtNum(lang, yMax / 1.08 / 1000)}k
          </text>
          <polyline points={line} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinejoin="round" />
          <line x1={cx(yearInt)} y1={padT} x2={cx(yearInt)} y2={H - padB} stroke="var(--text)" strokeWidth="1.2" strokeDasharray="3 3" opacity="0.6" />
          <circle cx={cx(yearInt)} cy={cy(shown.pop)} r="4.5" fill="var(--accent)" stroke="#fff" strokeWidth="1.5" />
        </svg>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button type="button"
          onClick={() => { if (yearInt >= 50) setYear(0); setPlaying((v) => !v); }}
          aria-pressed={playing}
          className="flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
          {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
          {playing ? L(lang, "أوقف", "Pause") : L(lang, "شغّل ٥٠ سنة", "Run 50 years")}
        </button>
        <button type="button" onClick={() => { setPlaying(false); setYear(0); }}
          aria-label={L(lang, "ارجع للسنة صفر", "Back to year zero")}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-line bg-bg text-ink">
          <RotateCcw className="h-5 w-5" />
        </button>
        <span className="font-display text-base font-black text-ink">
          {L(lang, `السنة ${fmtNum(lang, yearInt)}`, `Year ${yearInt}`)}
        </span>
      </div>
      <input type="range" min={0} max={50} step={1} value={yearInt}
        aria-label={L(lang, "السنة", "Year")}
        onChange={(e) => { setPlaying(false); setYear(Number(e.target.value)); }}
        className="mt-1 w-full" />

      <div className="mt-2 rounded-2xl border border-line bg-bg p-3">
        <PyramidChart lang={lang} male={shown.male} female={shown.female} />
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="flex items-center justify-center gap-1 text-[11px] font-black text-dim">
            <Baby className="h-3.5 w-3.5" />{L(lang, "مواليد/سنة", "Births/yr")}
          </p>
          <p className="font-display text-base font-black" style={{ color: "var(--good)" }}>
            {yearInt === 0 ? "—" : fmtNum(lang, shown.births)}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="flex items-center justify-center gap-1 text-[11px] font-black text-dim">
            <HeartPulse className="h-3.5 w-3.5" />{L(lang, "وفيات/سنة", "Deaths/yr")}
          </p>
          <p className="font-display text-base font-black" style={{ color: "var(--bad)" }}>
            {yearInt === 0 ? "—" : fmtNum(lang, shown.deaths)}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="flex items-center justify-center gap-1 text-[11px] font-black text-dim">
            <ArrowRightLeft className="h-3.5 w-3.5" />{L(lang, "هجرة/سنة", "Migration/yr")}
          </p>
          <p className="font-display text-base font-black text-ink">
            {settings.mig > 0 ? "+" : ""}{fmtNum(lang, settings.mig)}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="flex items-center justify-center gap-1 text-[11px] font-black text-dim">
            {growthRate >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
            {L(lang, "معدل النمو", "Growth rate")}
          </p>
          <p className="font-display text-base font-black text-ink">
            {yearInt === 0 ? "—" : `${growthRate > 0 ? "+" : ""}${fmtDec(lang, growthRate, 2)}٪`}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "زمن التضاعف (قاعدة ٧٠)", "Doubling time (rule of 70)")}</p>
          <p className="font-display text-base font-black text-ink">
            {yearInt === 0 || growthRate <= 0.05
              ? "—"
              : L(lang, `${fmtNum(lang, 70 / growthRate)} سنة`, `${Math.round(70 / growthRate)} yrs`)}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="flex items-center justify-center gap-1 text-[11px] font-black text-dim">
            <Scale className="h-3.5 w-3.5" />{L(lang, "نسبة الإعالة", "Dependency ratio")}
          </p>
          <p className="font-display text-base font-black text-ink">
            {fmtNum(lang, dep * 100)}٪
          </p>
        </div>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-dim">
        {L(lang, "نسبة الإعالة = (الأطفال + كبار السن) ÷ اللي في سن الشغل: كل ما تعلى، كل عامل بيعول ناس أكتر. لاحظ إن الوفيات بتزيد مع الوقت حتى لو المعدل ثابت، لأن السكان نفسهم بيكبروا في السن — ده اسمه الزخم السكاني.",
          "Dependency ratio = (children + elderly) ÷ working-age people: the higher it is, the more people each worker supports. Notice deaths rise over time even with a fixed rate, because the population itself ages — that is population momentum.")}
      </p>

      <label className="mt-4 block">
        <span className="flex justify-between text-sm font-bold text-ink">
          <span className="flex items-center gap-1"><Baby className="h-4 w-4 text-accent" />{L(lang, "معدل المواليد", "Birth rate")}</span>
          <span>{fmtNum(lang, settings.birth)} {L(lang, "لكل ألف/سنة", "per 1,000/yr")}</span>
        </span>
        <input type="range" min={5} max={40} step={1} value={settings.birth}
          aria-label={L(lang, "معدل المواليد لكل ألف نسمة في السنة", "Birth rate per 1,000 people a year")}
          onChange={(e) => set({ birth: Number(e.target.value) })}
          className="mt-1 w-full" />
      </label>
      <label className="mt-2 block">
        <span className="flex justify-between text-sm font-bold text-ink">
          <span className="flex items-center gap-1"><HeartPulse className="h-4 w-4 text-accent" />{L(lang, "معدل الوفيات", "Death rate")}</span>
          <span>{fmtNum(lang, settings.death)} {L(lang, "لكل ألف/سنة", "per 1,000/yr")}</span>
        </span>
        <input type="range" min={3} max={25} step={1} value={settings.death}
          aria-label={L(lang, "معدل الوفيات لكل ألف نسمة في السنة", "Death rate per 1,000 people a year")}
          onChange={(e) => set({ death: Number(e.target.value) })}
          className="mt-1 w-full" />
      </label>
      <label className="mt-2 block">
        <span className="flex justify-between text-sm font-bold text-ink">
          <span className="flex items-center gap-1"><ArrowRightLeft className="h-4 w-4 text-accent" />{L(lang, "الهجرة الصافية", "Net migration")}</span>
          <span>{settings.mig > 0 ? "+" : ""}{fmtNum(lang, settings.mig)} {L(lang, "شخص/سنة", "people/yr")}</span>
        </span>
        <input type="range" min={-3000} max={6000} step={250} value={settings.mig}
          aria-label={L(lang, "الهجرة الصافية بالشخص في السنة", "Net migration in people a year")}
          onChange={(e) => set({ mig: Number(e.target.value) })}
          className="mt-1 w-full" />
      </label>
      <label className="mt-2 block">
        <span className="flex justify-between text-sm font-bold text-ink">
          <span className="flex items-center gap-1"><Home className="h-4 w-4 text-accent" />{L(lang, "السعة التحملية", "Carrying capacity")}</span>
          <span>{fmtNum(lang, settings.capacity)} {L(lang, "نسمة", "people")}</span>
        </span>
        <input type="range" min={60000} max={400000} step={10000} value={settings.capacity}
          aria-label={L(lang, "السعة التحملية بالنسمة", "Carrying capacity in people")}
          onChange={(e) => set({ capacity: Number(e.target.value) })}
          className="mt-1 w-full" />
      </label>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {PRESETS.map((p) => {
          const selected = settings.birth === p.s.birth && settings.death === p.s.death
            && settings.mig === p.s.mig && settings.capacity === p.s.capacity;
          return (
            <button key={p.id} type="button" aria-pressed={selected}
              onClick={() => { setPlaying(false); setSettings(p.s); }}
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
      <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-dim">
        <Gauge className="h-3.5 w-3.5 shrink-0 text-accent" />
        {L(lang, `بالإعدادات دي المدينة هتوصل ${fmtNum(lang, end.pop)} نسمة في السنة ٥٠ (ضغط سعة ${fmtNum(lang, end.pressure * 100)}٪).`,
          `With these settings the city reaches ${Math.round(end.pop).toLocaleString("en-US")} people by year 50 (${Math.round(end.pressure * 100)}% capacity pressure).`)}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-dim">
        {L(lang, "نموذج تعليمي مبسط: المعدلات ثابتة طول الخمسين سنة إلا ضغط الزحام فوق السعة، والمهاجرين بييجوا غالبًا شباب. في الحقيقة المعدلات نفسها بتتغير مع التعليم والصحة والاقتصاد — وده اللي هتشوفه في بطاقات التعلّم.",
          "A simplified educational model: rates stay fixed for fifty years except crowding pressure past capacity, and migrants arrive mostly young. In reality the rates themselves change with education, health and the economy — as the learn cards show.")}
      </p>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 2 — read the pyramid: the three classic shapes.
// Shares are percent of the whole population per age group,
// shaped like the real examples named.
// ------------------------------------------------------------------
interface PyramidShape {
  id: string;
  nameAr: string; nameEn: string;
  exampleAr: string; exampleEn: string;
  shares: number[]; // % per age group, youngest first
  bodyAr: string; bodyEn: string;
}

const SHAPES: PyramidShape[] = [
  {
    id: "expansive",
    nameAr: "هرم متسع — مجتمع شاب", nameEn: "Expansive — a young society",
    exampleAr: "زي النيجر: قاعدة عريضة جدًا من الأطفال",
    exampleEn: "Like Niger: a very wide base of children",
    shares: [47, 29, 15, 6, 3],
    bodyAr: "مواليد كتير ووفيات أطفال بتنزل، فكل جيل أكبر من اللي قبله والقاعدة عريضة. السكان بيكبروا بسرعة حتى لو كل أسرة قللت أولادها، لأن الأطفال دول هيكبروا ويخلفوا — الزخم السكاني. التحدي: مدارس ووظائف وخدمات لازم تكبر بنفس السرعة.",
    bodyEn: "Many births and falling child deaths, so every generation is bigger than the last and the base is wide. The population grows fast even if each family has fewer children, because these children will grow up and have their own — population momentum. The challenge: schools, jobs and services must grow just as fast.",
  },
  {
    id: "stationary",
    nameAr: "هرم ثابت — مجتمع متوازن", nameEn: "Stationary — a balanced society",
    exampleAr: "قاعدة قريبة في العرض من اللي فوقها",
    exampleEn: "A base about as wide as the groups above it",
    shares: [24, 26, 24, 16, 10],
    bodyAr: "المواليد قريبة من الوفيات، فكل جيل تقريبًا قد اللي قبله والهرم جوانبه شبه مستقيمة. السكان ثابتين تقريبًا، ونسبة الإعالة معتدلة: أطفال وكبار سن في حدود قدرة اللي في سن الشغل.",
    bodyEn: "Births roughly match deaths, so each generation is about the size of the one before and the pyramid's sides are nearly straight. The population is roughly stable and the dependency ratio moderate: children and elderly within what working-age people can support.",
  },
  {
    id: "constrictive",
    nameAr: "هرم منكمش — مجتمع بيشيخ", nameEn: "Constrictive — an ageing society",
    exampleAr: "زي اليابان: قاعدة ضيقة وقمة تقيلة من كبار السن",
    exampleEn: "Like Japan: a narrow base and a heavy top of elderly",
    shares: [12, 16, 23, 21, 28],
    bodyAr: "مواليد قليلة من سنين طويلة وعمر طويل، فالأطفال أقل من اللي في منتصف العمر وكبار السن نسبة كبيرة. السكان بيقلوا، وكل عامل بيعول متقاعدين أكتر — ضغط على المعاشات والرعاية الصحية، وبلاد كده بتشجع الهجرة أو الإنجاب.",
    bodyEn: "Few births for many years and long lives, so children are fewer than the middle-aged and the elderly are a large share. The population shrinks and each worker supports more pensioners — pressure on pensions and healthcare, and such countries encourage immigration or larger families.",
  },
];

function PyramidShapes({ lang, seen, onSeen }: { lang: Lang; seen: string[]; onSeen: (id: string) => void }) {
  const [selected, setSelected] = useState("expansive");
  const shape = SHAPES.find((s) => s.id === selected) ?? (SHAPES[0] as PyramidShape);
  // Split each group's share into males/females for the drawing
  // (slightly more boys at the bottom, more women at the top).
  const maleShare = [0.512, 0.51, 0.505, 0.49, 0.44];
  const male = shape.shares.map((v, i) => v * 1000 * (maleShare[i] as number));
  const female = shape.shares.map((v, i) => v * 1000 * (1 - (maleShare[i] as number)));
  const dep = dependency(male, female);
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Pyramid className="h-5 w-5 text-accent" />
        {L(lang, "اقرأ الهرم السكاني", "Read the population pyramid")}
        <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, seen.length)}/{fmtNum(lang, 3)}</span>
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, "شكل الهرم بيحكي قصة المجتمع من غير أرقام: قاعدة عريضة يعني أطفال كتير ونمو سريع، وقمة تقيلة يعني مجتمع بيشيخ. جرّب الأشكال الثلاثة المشهورة:",
          "A pyramid's shape tells a society's story without numbers: a wide base means many children and fast growth, a heavy top means an ageing society. Try the three classic shapes:")}
      </p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {SHAPES.map((s) => {
          const isSel = s.id === selected;
          return (
            <button key={s.id} type="button" aria-pressed={isSel}
              onClick={() => { setSelected(s.id); onSeen(s.id); }}
              className="min-h-12 rounded-2xl px-2 py-1.5 font-display text-[13px] font-black leading-tight"
              style={{
                background: isSel ? "var(--accent)" : "var(--surface-2)",
                color: isSel ? "#fff" : "var(--dim)",
              }}>
              {L(lang, s.nameAr.split(" — ")[0] as string, s.nameEn.split(" — ")[0] as string)}
              {seen.includes(s.id) && <Check className="ms-1 inline h-4 w-4" />}
            </button>
          );
        })}
      </div>
      <p className="mt-3 font-display text-base font-black text-ink">{L(lang, shape.nameAr, shape.nameEn)}</p>
      <p className="text-sm font-bold text-dim">{L(lang, shape.exampleAr, shape.exampleEn)}</p>
      <div className="mt-2 rounded-2xl border border-line bg-bg p-3">
        <PyramidChart lang={lang} male={male} female={female} />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "أطفال ٠–١٤", "Children 0–14")}</p>
          <p className="font-display text-base font-black text-ink">{fmtNum(lang, shape.shares[0] as number)}٪</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "كبار سن ٦٠+", "Elderly 60+")}</p>
          <p className="font-display text-base font-black text-ink">{fmtNum(lang, shape.shares[4] as number)}٪</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "نسبة الإعالة", "Dependency ratio")}</p>
          <p className="font-display text-base font-black text-ink">{fmtNum(lang, dep * 100)}٪</p>
        </div>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-dim">{L(lang, shape.bodyAr, shape.bodyEn)}</p>
      <p className="mt-2 text-xs leading-relaxed text-dim">
        {L(lang, "الأرقام في الهرم لكل ١٠٠ ألف نسمة، والنسب تقريبية على شكل الأمثلة الحقيقية المذكورة. هرم مدينتك في المحطة اللي فاتت بيتحرك بين الأشكال دي حسب إعداداتك.",
          "Pyramid numbers are per 100,000 people, with shares approximated on the real examples named. Your city's pyramid in the station above moves between these shapes with your settings.")}
      </p>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 3 — Egypt & the world in numbers.
// ------------------------------------------------------------------
const EGYPT_POINTS: Array<{ year: number; millions: number }> = [
  { year: 1900, millions: 10 },
  { year: 1950, millions: 21 },
  { year: 2000, millions: 68 },
  { year: 2025, millions: 116 },
];

const WORLD_MILESTONES: Array<{ billions: number; year: number }> = [
  { billions: 1, year: 1804 },
  { billions: 2, year: 1927 },
  { billions: 3, year: 1960 },
  { billions: 4, year: 1974 },
  { billions: 5, year: 1987 },
  { billions: 6, year: 1999 },
  { billions: 7, year: 2011 },
  { billions: 8, year: 2022 },
];

function EgyptWorld({ lang }: { lang: Lang }) {
  const maxM = Math.max(...EGYPT_POINTS.map((p) => p.millions));
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Globe className="h-5 w-5 text-accent" />
        {L(lang, "سكان مصر والعالم", "Egypt & the world in numbers")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, "مصر سنة ١٩٠٠ كانت حوالي ١٠ ملايين، والنهارده أكتر من ١١٠ ملايين — تضاعفت أكتر من عشر مرات في قرن وربع، أغلبها على شريط ضيق حوالين النيل والدلتا. وده بيخلي السعة التحملية (المية والأرض والسكن) سؤالًا حقيقيًا عندنا مش مجرد محاكاة:",
          "Egypt in 1900 was about 10 million people; today it is over 110 million — more than tenfold in a century and a quarter, mostly on a narrow strip around the Nile and the Delta. That makes carrying capacity (water, land, housing) a real question for us, not just a simulation:")}
      </p>
      <div className="mt-3 flex flex-col gap-2">
        {EGYPT_POINTS.map((p) => (
          <div key={p.year} className="flex items-center gap-2">
            <span className="w-14 shrink-0 font-display text-sm font-black text-ink">{fmtNum(lang, p.year)}</span>
            <div className="h-7 flex-1 overflow-hidden rounded-lg" style={{ background: "var(--surface-2)" }}>
              <div className="flex h-7 items-center rounded-lg px-2 transition-all duration-500"
                style={{ width: `${Math.max(14, (p.millions / maxM) * 100)}%`, background: "var(--accent)" }}>
                <span className="text-xs font-black text-white">
                  {L(lang, `${fmtNum(lang, p.millions)} مليون`, `${p.millions} million`)}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-dim">
        {L(lang, "أرقام تقريبية مدوّرة من تقديرات الأمم المتحدة والإحصاءات الرسمية. معدل نمو مصر بيتباطأ من سنين (المواليد لكل أسرة بتقل مع التعليم)، لكن العدد لسه بيزيد بسبب الزخم السكاني: أجيال كبيرة في سن الإنجاب.",
          "Rounded approximate figures from UN estimates and official statistics. Egypt's growth rate has been slowing for years (births per family fall with education), but the total still rises because of population momentum: large generations now in their childbearing years.")}
      </p>

      <h3 className="mt-4 flex items-center gap-2 font-display text-sm font-black text-ink">
        <Users className="h-4 w-4 text-accent" />
        {L(lang, "العالم بيعدّ بالمليارات", "The world counts in billions")}
      </h3>
      <div className="mt-2 grid grid-cols-4 gap-2 text-center">
        {WORLD_MILESTONES.map((m) => (
          <div key={m.billions} className="rounded-2xl border border-line bg-bg px-1 py-2">
            <p className="font-display text-lg font-black text-ink">
              {fmtNum(lang, m.billions)} {L(lang, "مليار", "bn")}
            </p>
            <p className="text-[11px] font-bold text-dim">{fmtNum(lang, m.year)}</p>
          </div>
        ))}
      </div>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(lang, "أول مليار أخد البشرية كلها لحد ١٨٠٤، وبعدين كل مليار بقى ييجي أسرع: من ٧ ل٨ مليار في ١١ سنة بس. لكن النمو العالمي بيتباطأ هو كمان، والأمم المتحدة بتتوقع إن سكان العالم يبلغوا ذروتهم حوالي ١٠٫٣ مليار في التمانينات من القرن ده وبعدين يبدأوا يقلوا.",
          "The first billion took all of human history until 1804; then each billion came faster: 7 to 8 billion in just 11 years. But world growth is slowing too, and the UN expects world population to peak at about 10.3 billion in the 2080s, then begin to fall.")}
      </p>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 4 — learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS: Array<{ ar: string; en: string; bodyAr: string; bodyEn: string }> = [
  {
    ar: "معادلة النمو السكاني", en: "The population growth equation",
    bodyAr: "أي مجتمع بيتغير بثلاثة أبواب بس: المواليد بيزودوه، والوفيات بينقصوه، والهجرة الصافية (اللي جايين ناقص اللي ماشيين) بتزود أو تنقص. الفرق بين المواليد والوفيات اسمه الزيادة الطبيعية. المعدلات بتتقاس لكل ألف نسمة في السنة عشان نقارن مدينة صغيرة ببلد كبير: معدل مواليد ٢٠ يعني ٢٠ مولود لكل ألف شخص كل سنة.",
    bodyEn: "Any population changes through three doors only: births add, deaths subtract, and net migration (arrivals minus departures) adds or subtracts. Births minus deaths is the natural increase. Rates are measured per 1,000 people a year so a small city can be compared with a big country: a birth rate of 20 means 20 babies per 1,000 people each year.",
  },
  {
    ar: "الهرم السكاني بيحكي المستقبل", en: "The pyramid tells the future",
    bodyAr: "الهرم السكاني رسم بيقسم الناس لفئات عمرية، ذكور على ناحية وإناث على ناحية. قاعدته العريضة تعني أطفال كتير جايين في الطريق لسن الشغل والإنجاب، وقمته التقيلة تعني كبار سن محتاجين رعاية ومعاشات. عشان كده الحكومات بتقرأ الهرم قبل ما تخطط مدارس ومستشفيات ووظائف بعد عشرين سنة.",
    bodyEn: "A population pyramid divides people into age groups, males on one side and females on the other. A wide base means many children on their way to working and childbearing age; a heavy top means elderly people needing care and pensions. That is why governments read the pyramid before planning schools, hospitals and jobs twenty years ahead.",
  },
  {
    ar: "الزخم السكاني: ليه النمو بيكمل؟", en: "Population momentum: why growth continues",
    bodyAr: "لو كل أسرة فجأة خلّفت طفلين بس (معدل الإحلال تقريبًا)، السكان هيفضلوا يزيدوا عقود، لأن الأجيال الكبيرة اللي اتولدت زمان وصلت سن الإنجاب وعدد الأمهات نفسه كبير. والعكس: مجتمع شايخ بيكمل ينكمش حتى لو المواليد زادت شوية. الزخم ده هو سبب إن مصر والعالم لسه بيزيدوا رغم إن المواليد لكل أسرة بتقل من زمان.",
    bodyEn: "If every family suddenly had just two children (about replacement level), the population would keep growing for decades, because the large generations born earlier have reached childbearing age and the number of mothers itself is large. The reverse holds too: an ageing society keeps shrinking even if births rise a little. This momentum is why Egypt and the world still grow although births per family have been falling for a long time.",
  },
  {
    ar: "السعة التحملية وحدود النمو", en: "Carrying capacity and the limits to growth",
    bodyAr: "السعة التحملية هي أقصى عدد يقدر مكان يستحمله بموارده: مية وأكل وسكن وخدمات وبيئة نظيفة. تحتها النمو سريع، وحواليها بيتباطأ، وفوقها الزحام بيضغط على الصحة والمواليد. للبشر السعة مش رقم ثابت: التكنولوجيا والزراعة الحديثة والاستيراد بيرفعوها، والجفاف والتلوث بينزلوها — عشان كده هي سؤال تخطيط مش قدر محتوم.",
    bodyEn: "Carrying capacity is the largest number a place can support with its resources: water, food, housing, services and a clean environment. Below it growth is fast, near it growth slows, and above it crowding presses on health and births. For humans the capacity is not a fixed number: technology, modern farming and imports raise it, drought and pollution lower it — which makes it a planning question, not a fixed fate.",
  },
  {
    ar: "الهجرة: الباب التالت", en: "Migration: the third door",
    bodyAr: "الهجرة بتنقل الناس من مكان لمكان، وغالبًا اللي بيتحركوا شباب في سن الشغل — فالمدينة اللي بتستقبل مهاجرين هرمها بيوسع في النص وشبابها بيكتر، واللي بيهاجر منها أهلها هرمها بيشيخ. الهجرة ممكن تغير سكان مدينة في سنين قليلة أسرع بكتير من المواليد والوفيات، زي ما شفت في إعداد «مغناطيس هجرة».",
    bodyEn: "Migration moves people from place to place, and those who move are usually young and of working age — so a city receiving migrants bulges in the middle of its pyramid, while a place people leave ages. Migration can change a city's population in a few years far faster than births and deaths, as the Migration Magnet preset showed.",
  },
  {
    ar: "التحول الديموغرافي ومصر", en: "The demographic transition and Egypt",
    bodyAr: "المجتمعات بتمر بتحول مشهور: الأول مواليد ووفيات عالية فالنمو بطيء، بعدين الوفيات تنزل بالطب والنظافة فالنمو ينفجر، وبعدين المواليد تنزل بالتعليم وشغل الستات وغلاء تربية الأولاد فيتباطأ النمو ويشيخ المجتمع. مصر في المرحلة التالتة: الوفيات نزلت من زمان والمواليد لكل أسرة بتقل، لكن الزخم لسه بيزود العدد — والتحدي تحويل الأجيال الكبيرة دي لفرصة بتعليم ووظائف.",
    bodyEn: "Societies pass through a famous transition: first high births and high deaths with slow growth, then deaths fall with medicine and hygiene and growth explodes, then births fall with education, women's work and the cost of raising children, so growth slows and society ages. Egypt is in the third stage: deaths fell long ago and births per family are falling, but momentum still adds numbers — and the challenge is turning these large generations into an opportunity through education and jobs.",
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
// Station 5 — the final quiz (8 questions, numbers computed).
// ------------------------------------------------------------------
interface QuizOption { ar: string; en: string }
interface QuizQ { textAr: string; textEn: string; options: QuizOption[]; answer: number }

function makeQuiz(): QuizQ[] {
  const qs: QuizQ[] = [];
  const withAnswer = (right: QuizOption, wrongs: QuizOption[]): { options: QuizOption[]; answer: number } => {
    const options = shuffle([right, ...wrongs.slice(0, 3)]);
    return { options, answer: options.indexOf(right) };
  };
  const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)] as T;

  // 1) Yearly change from births/deaths/migration (computed).
  {
    const births = pick([1800, 2400, 3000]);
    const deaths = pick([700, 900, 1100]);
    const mig = pick([500, -400, 1000]);
    const net = births - deaths + mig;
    const opt = (n: number): QuizOption => ({
      ar: `${n > 0 ? "يزيد" : "يقل"} ${fmtNum("ar", Math.abs(n))} نسمة`,
      en: `${n > 0 ? "Grows" : "Falls"} by ${Math.abs(n).toLocaleString("en-US")} people`,
    });
    const { options, answer } = withAnswer(opt(net), [opt(births - deaths), opt(births + deaths + mig), opt(net + 1000)]);
    qs.push({
      textAr: `مدينة فيها ${fmtNum("ar", births)} مولود و${fmtNum("ar", deaths)} وفاة في السنة، وهجرتها الصافية ${mig > 0 ? "+" : ""}${fmtNum("ar", mig)}. سكانها بيتغيروا إزاي في السنة؟`,
      textEn: `A city has ${births.toLocaleString("en-US")} births and ${deaths.toLocaleString("en-US")} deaths a year, with net migration of ${mig > 0 ? "+" : ""}${mig.toLocaleString("en-US")}. How does its population change in a year?`,
      options, answer,
    });
  }
  // 2) Births from a rate (computed).
  {
    const pop = pick([100000, 200000, 50000]);
    const rate = pick([15, 20, 25]);
    const births = (pop * rate) / 1000;
    const opt = (n: number): QuizOption => ({
      ar: `${fmtNum("ar", n)} مولود`,
      en: `${n.toLocaleString("en-US")} babies`,
    });
    const { options, answer } = withAnswer(opt(births), [opt(births * 2), opt(births / 2), opt(rate * 10)]);
    qs.push({
      textAr: `مدينة سكانها ${fmtNum("ar", pop)} ومعدل مواليدها ${fmtNum("ar", rate)} لكل ألف في السنة. كام مولود بييجي في السنة؟`,
      textEn: `A city of ${pop.toLocaleString("en-US")} people has a birth rate of ${rate} per 1,000 a year. How many babies arrive in a year?`,
      options, answer,
    });
  }
  // 3) Doubling time, rule of 70 (computed).
  {
    const rate = pick([1, 2, 3.5]);
    const years = Math.round(70 / rate);
    const opt = (n: number): QuizOption => ({
      ar: `حوالي ${fmtNum("ar", n)} سنة`,
      en: `About ${n} years`,
    });
    const { options, answer } = withAnswer(opt(years), [opt(years * 2), opt(Math.max(5, Math.round(years / 2))), opt(100)]);
    qs.push({
      textAr: `سكان بيزيدوا بمعدل ${fmtDec("ar", rate)}٪ في السنة. بقاعدة ٧٠، هيتضاعفوا في حوالي كام سنة؟`,
      textEn: `A population grows at ${rate}% a year. By the rule of 70, in about how many years does it double?`,
      options, answer,
    });
  }
  // 4) Carrying capacity meaning.
  {
    const { options, answer } = withAnswer(
      { ar: "أقصى عدد تقدر موارد المكان (مية وأكل وسكن وخدمات) تستحمله", en: "The largest number the place's resources (water, food, housing, services) can support" },
      [
        { ar: "عدد السكان سنة التأسيس", en: "The population in the founding year" },
        { ar: "أقصى عدد من السياح في السنة", en: "The most tourists in a year" },
        { ar: "عدد المباني في المدينة", en: "The number of buildings in the city" },
      ],
    );
    qs.push({
      textAr: "إيه هي «السعة التحملية» لمكان ما؟",
      textEn: "What is a place's “carrying capacity”?",
      options, answer,
    });
  }
  // 5) Pyramid shape reading.
  {
    const { options, answer } = withAnswer(
      { ar: "مجتمع شاب مواليده كتير وسكانه بيزيدوا بسرعة", en: "A young society with many births and fast-growing population" },
      [
        { ar: "مجتمع بيشيخ وسكانه بيقلوا", en: "An ageing society whose population is falling" },
        { ar: "مجتمع ما فيهوش أطفال خالص", en: "A society with no children at all" },
        { ar: "الهرم ما بيقولش حاجة عن المستقبل", en: "The pyramid says nothing about the future" },
      ],
    );
    qs.push({
      textAr: "هرم سكاني قاعدته عريضة جدًا وقمته ضيقة. ده معناه إيه؟",
      textEn: "A population pyramid with a very wide base and a narrow top means…?",
      options, answer,
    });
  }
  // 6) Dependency ratio (computed from the expansive shape).
  {
    const shape = SHAPES[0] as PyramidShape;
    const young = shape.shares[0] as number;
    const old = shape.shares[4] as number;
    const working = 100 - young - old;
    const dep = Math.round(((young + old) / working) * 100);
    const opt = (n: number): QuizOption => ({ ar: `حوالي ${fmtNum("ar", n)}٪`, en: `About ${n}%` });
    const { options, answer } = withAnswer(opt(dep), [opt(25), opt(50), opt(200)]);
    qs.push({
      textAr: `مجتمع شاب الأطفال فيه ${fmtNum("ar", young)}٪ وكبار السن ${fmtNum("ar", old)}٪. نسبة الإعالة فيه حوالي كام؟`,
      textEn: `In a young society children are ${young}% and the elderly ${old}%. About what is its dependency ratio?`,
      options, answer,
    });
  }
  // 7) Momentum.
  {
    const { options, answer } = withAnswer(
      { ar: "الزخم السكاني: أجيال كبيرة وصلت سن الإنجاب فعدد الأمهات كبير", en: "Population momentum: large generations reached childbearing age, so there are many mothers" },
      [
        { ar: "لأن الوفيات وقفت خالص", en: "Because deaths stopped completely" },
        { ar: "لأن الهجرة ممنوعة", en: "Because migration is banned" },
        { ar: "لأن الإحصاءات دايمًا غلط", en: "Because statistics are always wrong" },
      ],
    );
    qs.push({
      textAr: "ليه سكان مصر والعالم لسه بيزيدوا رغم إن المواليد لكل أسرة بتقل من زمان؟",
      textEn: "Why do Egypt's and the world's populations still grow although births per family have long been falling?",
      options, answer,
    });
  }
  // 8) World milestone.
  {
    const { options, answer } = withAnswer(
      { ar: "سنة ٢٠٢٢، والذروة المتوقعة حوالي ١٠٫٣ مليار في التمانينات", en: "In 2022, with an expected peak of about 10.3 billion in the 2080s" },
      [
        { ar: "سنة ١٩٠٠، ولسه بيزيد بنفس السرعة للأبد", en: "In 1900, still growing at the same speed forever" },
        { ar: "لسه ما وصلش ٨ مليار", en: "It has not reached 8 billion yet" },
        { ar: "سنة ٢٠٥٠، وبعدين هيقل فورًا للنص", en: "In 2050, then it halves at once" },
      ],
    );
    qs.push({
      textAr: "سكان العالم وصلوا ٨ مليار إمتى، وإيه المتوقع بعد كده؟",
      textEn: "When did world population reach 8 billion, and what is expected next?",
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
      await api.recordChallengeResult({ token: token ?? undefined, kind: "population", correct: args.correct, total: args.total, durationSec: args.durationSec, localDate: localToday() }),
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
            {L(lang, "٨ أسئلة عن المواليد والوفيات والهجرة والهرم السكاني والسعة التحملية — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on births, deaths, migration, the pyramid and carrying capacity — every correct answer earns 2 real account points.")}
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
export function PopulationSimScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<PopulationStore>(() => loadStore());

  const update = (fn: (s: PopulationStore) => PopulationStore) => {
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
          <Users className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "محاكاة نمو السكان", "Population Growth Simulation")}</span>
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
            {L(lang, "مدينة فيها ١٠٠ ألف نسمة ومصيرها في إيدك: ظبط المواليد والوفيات والهجرة والسعة التحملية، وشغّل الزمن ٥٠ سنة وشوف الهرم السكاني وهو بيتحول قدامك — مدينة شابة بتكبر، أو مدينة بتشيخ، أو مدينة مزدحمة فوق طاقتها. وبعدين اقرأ أشكال الهرم الثلاثة، وشوف سكان مصر والعالم بالأرقام. ٦ تحديات ووراهم شارة «خبير السكان».",
              "A city of 100,000 people and its fate in your hands: set births, deaths, migration and carrying capacity, run time 50 years forward and watch the population pyramid transform — a young growing city, an ageing one, or one crowded past its limits. Then read the three pyramid shapes and see Egypt and the world in numbers. Six challenges guard the “Population Expert” badge.")}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Flag className="h-4 w-4 shrink-0 text-accent" />
            <div className="h-2.5 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
              <div className="h-2.5 rounded-full transition-all duration-500" style={{ width: `${(doneCount / CHALLENGES.length) * 100}%`, background: "var(--accent)" }} />
            </div>
            <span className="text-sm font-bold text-dim">{fmtNum(lang, doneCount)}/{fmtNum(lang, CHALLENGES.length)}</span>
          </div>
          {store.maxPop > 0 && (
            <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-dim">
              <Users className="h-3.5 w-3.5 text-accent" />
              {L(lang, `أكبر مدينة وصلتلها: ${fmtNum(lang, store.maxPop)} نسمة.`,
                `Your biggest city so far: ${Math.round(store.maxPop).toLocaleString("en-US")} people.`)}
            </p>
          )}
          {allDone && (
            <p className="pop-in mt-3 flex items-center gap-2 rounded-2xl p-3 font-display text-sm font-black text-ink" style={{ background: "var(--gold-soft)" }} role="status">
              <Award className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
              {L(lang, "شارة «خبير السكان» — خلّصت التحديات الستة كلها!", "The “Population Expert” badge — you finished all six challenges!")}
            </p>
          )}
        </section>

        <CityBench lang={lang}
          onStats={(st) => update((s) => {
            const next = {
              ...s,
              maxYear: Math.max(s.maxYear, st.year),
              maxPop: Math.max(s.maxPop, st.maxPop),
              maxPressure: Math.max(s.maxPressure, st.maxPressure),
              balancedFinish: s.balancedFinish || st.balanced,
            };
            return next.maxYear === s.maxYear && next.maxPop === s.maxPop
              && next.maxPressure === s.maxPressure && next.balancedFinish === s.balancedFinish
              ? s : next;
          })} />
        <PyramidShapes lang={lang} seen={store.shapesSeen}
          onSeen={(id) => update((s) => (s.shapesSeen.includes(id) ? s : { ...s, shapesSeen: [...s.shapesSeen, id] }))} />
        <EgyptWorld lang={lang} />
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
            {L(lang, "تلميح التوازن: جرّب مواليد ١٤ ووفيات ١٠ وهجرة صفر — المدينة هتختم قريبة من ١٠٠ ألف لأن السكان بيكبروا في السن فالوفيات بتزيد لوحدها.",
              "Balance hint: try births 14, deaths 10, migration zero — the city finishes near 100,000 because the population ages and deaths rise on their own.")}
          </p>
        </section>
      </div>
    </main>
  );
}
