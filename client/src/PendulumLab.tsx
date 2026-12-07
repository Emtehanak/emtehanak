// مختبر البندول — the pendulum lab.
// (Feature #4 of the newly chosen features, 2026-12-07.)
//
// A hands-on pendulum bench built on the real physics:
//
//   • The bench: string length (0.2–3 m), bob mass (0.1–5 kg),
//     release angle and the gravity of six real worlds (the Moon,
//     Mars, Mercury, Venus, Earth and Jupiter). The pendulum
//     swings live on requestAnimationFrame with the true period
//     T = 2π√(L/g); frequency, swings per minute and the bob's
//     top speed v = √(2gL(1−cosθ)) are computed, not typed, and
//     the formula is shown with the student's own numbers
//     substituted in. Changing the mass visibly changes nothing —
//     that is the lesson.
//   • A planet comparison: the same 1-metre pendulum's period on
//     each world, as bars, tap to move the bench there.
//   • A timing experiment: release the pendulum and stop the
//     stopwatch after exactly five full swings, counting the
//     returns yourself; the measured period, its error against
//     theory and the gravity you derived from it
//     (g = 4π²L/T²) are read out — why timing many swings beats
//     timing one.
//   • Six learn cards (Galileo's lamp, the period law, why mass
//     does not matter, the small-angle secret, Huygens' clock and
//     Foucault's pendulum, measuring gravity) and a final quiz of
//     8 questions whose numbers are computed from the same law.
//
// The quiz pays real account points server-side through
// recordChallengeResult (kind "pendulum", 2 points per correct
// answer, the platform's usual rule). Progress — planets tried,
// mass ranges tried, longest period reached, best timing error,
// read cards, quiz best — persists on the device; finishing all
// six challenges earns the «ضابط الإيقاع» (Timekeeper) badge.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Award, BookOpen, Check, ChevronLeft, ChevronRight, Flag, Gauge,
  Globe, GraduationCap, Lightbulb, Moon, Pause, Play, RotateCcw,
  Sun, Timer, Trophy, Weight, X,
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
// The physics — one law, used everywhere on this screen.
// ------------------------------------------------------------------
const periodOf = (lengthM: number, g: number) => 2 * Math.PI * Math.sqrt(lengthM / g);

interface Planet {
  id: string;
  nameAr: string; nameEn: string;
  g: number; // surface gravity, m/s²
  color: string;
}

const PLANETS: Planet[] = [
  { id: "moon", nameAr: "القمر", nameEn: "the Moon", g: 1.62, color: "#8d99ae" },
  { id: "mars", nameAr: "المريخ", nameEn: "Mars", g: 3.71, color: "#c1663e" },
  { id: "mercury", nameAr: "عطارد", nameEn: "Mercury", g: 3.7, color: "#a08b7a" },
  { id: "venus", nameAr: "الزهرة", nameEn: "Venus", g: 8.87, color: "#d9a441" },
  { id: "earth", nameAr: "الأرض", nameEn: "Earth", g: 9.81, color: "#2e8fb8" },
  { id: "jupiter", nameAr: "المشتري", nameEn: "Jupiter", g: 24.79, color: "#b07d4f" },
];

const planetById = (id: string): Planet => PLANETS.find((p) => p.id === id) ?? (PLANETS[4] as Planet);

// ------------------------------------------------------------------
// Persistent device store.
// ------------------------------------------------------------------
interface PendulumStore {
  planetsTried: string[];
  massRanges: string[]; // "light" | "mid" | "heavy"
  maxPeriod: number;
  bestTimingError: number | null; // percent
  cardsRead: number[];
  quizBest: number;
}

const STORE_KEY = "emtehanak-pendulum-v1";
const EMPTY_STORE: PendulumStore = {
  planetsTried: [], massRanges: [], maxPeriod: 0, bestTimingError: null, cardsRead: [], quizBest: 0,
};

function loadStore(): PendulumStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const parsed = JSON.parse(raw) as Partial<PendulumStore>;
    const strArr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
    return {
      planetsTried: strArr(parsed.planetsTried),
      massRanges: strArr(parsed.massRanges),
      maxPeriod: typeof parsed.maxPeriod === "number" ? parsed.maxPeriod : 0,
      bestTimingError: typeof parsed.bestTimingError === "number" ? parsed.bestTimingError : null,
      cardsRead: Array.isArray(parsed.cardsRead) ? parsed.cardsRead.filter((x): x is number => typeof x === "number") : [],
      quizBest: typeof parsed.quizBest === "number" ? parsed.quizBest : 0,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: PendulumStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Challenges — derived from the store, never checked off by hand.
// ------------------------------------------------------------------
interface ChallengeDef { id: string; ar: string; en: string; done: (s: PendulumStore) => boolean; progress: (s: PendulumStore) => string }

const CHALLENGES: ChallengeDef[] = [
  {
    id: "planets3", ar: "جرّب البندول على ٣ عوالم مختلفة", en: "Try the pendulum on 3 different worlds",
    done: (s) => s.planetsTried.length >= 3, progress: (s) => `${Math.min(s.planetsTried.length, 3)}/3`,
  },
  {
    id: "longPeriod", ar: "وصّل الزمن الدوري لأكتر من ٣ ثوانٍ", en: "Reach a period longer than 3 seconds",
    done: (s) => s.maxPeriod > 3, progress: (s) => `${Math.min(s.maxPeriod, 3).toFixed(2)}/3`,
  },
  {
    id: "masses", ar: "جرّب كتلة خفيفة ومتوسطة وثقيلة وشوف الزمن", en: "Try a light, a medium and a heavy bob and watch the period",
    done: (s) => s.massRanges.length >= 3, progress: (s) => `${Math.min(s.massRanges.length, 3)}/3`,
  },
  {
    id: "timing", ar: "قِس الزمن الدوري بخطأ أقل من ٥٪ في تجربة التوقيت", en: "Measure the period with under 5% error in the timing experiment",
    done: (s) => s.bestTimingError !== null && s.bestTimingError < 5,
    progress: (s) => (s.bestTimingError === null ? "0/1" : `${s.bestTimingError.toFixed(1)}%`),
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
// The swinging pendulum drawing, shared by the bench and the
// timing experiment. angleDeg is the current swing angle.
// ------------------------------------------------------------------
function PendulumSvg({ angleDeg, lengthM, massKg, color, ghostAngleDeg }: {
  angleDeg: number;
  lengthM: number;
  massKg: number;
  color: string;
  ghostAngleDeg?: number;
}) {
  const pivotX = 160;
  const pivotY = 34;
  const lenPx = 66 + (lengthM / 3) * 184; // 0.2 m → ~78 px, 3 m → 250 px
  const bobR = 11 + Math.sqrt(massKg) * 6.5;
  const rad = (angleDeg * Math.PI) / 180;
  const bobX = pivotX + lenPx * Math.sin(rad);
  const bobY = pivotY + lenPx * Math.cos(rad);
  const ghost = ghostAngleDeg !== undefined
    ? {
        x: pivotX + lenPx * Math.sin((ghostAngleDeg * Math.PI) / 180),
        y: pivotY + lenPx * Math.cos((ghostAngleDeg * Math.PI) / 180),
      }
    : null;
  return (
    <svg viewBox="0 0 320 310" className="w-full" role="img" aria-hidden="true">
      {/* stand */}
      <line x1="40" y1="34" x2="280" y2="34" stroke="var(--dim)" strokeWidth="5" strokeLinecap="round" />
      <line x1="52" y1="34" x2="52" y2="292" stroke="var(--border)" strokeWidth="5" strokeLinecap="round" />
      <line x1="268" y1="34" x2="268" y2="292" stroke="var(--border)" strokeWidth="5" strokeLinecap="round" />
      <line x1="30" y1="292" x2="290" y2="292" stroke="var(--dim)" strokeWidth="4" strokeLinecap="round" />
      {/* rest position */}
      <line x1={pivotX} y1={pivotY} x2={pivotX} y2={pivotY + lenPx} stroke="var(--border)" strokeWidth="1.5" strokeDasharray="4 5" />
      {ghost && (
        <>
          <line x1={pivotX} y1={pivotY} x2={ghost.x} y2={ghost.y} stroke="var(--gold)" strokeWidth="1.5" strokeDasharray="3 4" opacity="0.7" />
          <circle cx={ghost.x} cy={ghost.y} r={bobR} fill="none" stroke="var(--gold)" strokeWidth="2" strokeDasharray="4 4" opacity="0.7" />
        </>
      )}
      {/* string + bob */}
      <line x1={pivotX} y1={pivotY} x2={bobX} y2={bobY} stroke="var(--text)" strokeWidth="2.5" />
      <circle cx={pivotX} cy={pivotY} r="6" fill="var(--accent)" />
      <circle cx={bobX} cy={bobY} r={bobR} fill={color} stroke="rgba(0,0,0,0.25)" strokeWidth="1.5" />
      <circle cx={bobX - bobR * 0.32} cy={bobY - bobR * 0.32} r={bobR * 0.28} fill="rgba(255,255,255,0.55)" />
    </svg>
  );
}

// ------------------------------------------------------------------
// Station 1 — the bench: length, mass, angle, planet; live swing
// with computed readouts and the substituted formula.
// ------------------------------------------------------------------
function Bench({ lang, planetId, onPlanet, onMass, onPeriod }: {
  lang: Lang;
  planetId: string;
  onPlanet: (id: string) => void;
  onMass: (range: string) => void;
  onPeriod: (period: number) => void;
}) {
  const [lengthM, setLengthM] = useState(1);
  const [massKg, setMassKg] = useState(1);
  const [ampDeg, setAmpDeg] = useState(35);
  const [running, setRunning] = useState(true);
  const [angle, setAngle] = useState(35);
  const [swings, setSwings] = useState(0);

  const planet = planetById(planetId);
  const period = periodOf(lengthM, planet.g);
  const freq = 1 / period;
  const topSpeed = Math.sqrt(2 * planet.g * lengthM * (1 - Math.cos((ampDeg * Math.PI) / 180)));

  const paramsRef = useRef({ period, ampDeg });
  paramsRef.current = { period, ampDeg };
  const phaseRef = useRef(0);
  const lastTsRef = useRef<number | null>(null);

  useEffect(() => { onPeriod(period); }, [period, onPeriod]);

  useEffect(() => {
    if (!running) { lastTsRef.current = null; return; }
    let raf = 0;
    const step = (ts: number) => {
      if (lastTsRef.current !== null) {
        const dt = Math.min(0.1, (ts - lastTsRef.current) / 1000);
        const { period: p, ampDeg: amp } = paramsRef.current;
        phaseRef.current += (2 * Math.PI * dt) / p;
        setAngle(amp * Math.cos(phaseRef.current));
        setSwings(Math.floor(phaseRef.current / (2 * Math.PI)));
      }
      lastTsRef.current = ts;
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [running]);

  const release = () => {
    phaseRef.current = 0;
    lastTsRef.current = null;
    setAngle(ampDeg);
    setSwings(0);
    setRunning(true);
  };

  const massRangeOf = (m: number) => (m <= 0.5 ? "light" : m <= 2 ? "mid" : "heavy");

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Timer className="h-5 w-5 text-accent" />
        {L(lang, "منضدة البندول", "The pendulum bench")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, "غيّر طول الخيط وكتلة الثقل وزاوية الإطلاق والكوكب، وشاهد الزمن الدوري — زمن الذبذبة الكاملة رايح جاي — وهو بيتحسب بالقانون الحقيقي:",
          "Change the string length, the bob's mass, the release angle and the planet, and watch the period — the time of one full swing there and back — computed by the real law:")}
      </p>
      <p className="mt-2 text-center font-display text-lg font-black text-ink" dir="ltr">
        T = 2π√(L/g) = 2π√({fmtDec(lang, lengthM)} / {fmtDec(lang, planet.g)}) = {fmtDec(lang, period)} s
      </p>

      <div className="mt-2 rounded-2xl border border-line bg-bg px-2">
        <PendulumSvg angleDeg={angle} lengthM={lengthM} massKg={massKg} color={planet.color} ghostAngleDeg={ampDeg} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-center">
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "الزمن الدوري T", "Period T")}</p>
          <p className="font-display text-lg font-black" style={{ color: "var(--accent)" }}>{fmtDec(lang, period)} {L(lang, "ثانية", "s")}</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "التردد (ذبذبة/ثانية)", "Frequency (swings/s)")}</p>
          <p className="font-display text-lg font-black text-ink">{fmtDec(lang, freq)}</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "ذبذبات في الدقيقة", "Swings per minute")}</p>
          <p className="font-display text-lg font-black text-ink">{fmtDec(lang, 60 / period, 1)}</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "أقصى سرعة للثقل", "Bob's top speed")}</p>
          <p className="font-display text-lg font-black text-ink">{fmtDec(lang, topSpeed)} {L(lang, "م/ث", "m/s")}</p>
        </div>
      </div>

      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => setRunning((r) => !r)} aria-pressed={running}
          className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
          {running ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
          {running ? L(lang, "أوقف", "Pause") : L(lang, "شغّل", "Play")}
        </button>
        <button type="button" onClick={release}
          className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl border border-line bg-bg px-4 font-display font-bold text-ink">
          <RotateCcw className="h-5 w-5" />
          {L(lang, "أطلق من جديد", "Release again")}
        </button>
        <div className="flex min-h-11 items-center rounded-2xl border border-line bg-bg px-3 font-display text-sm font-black text-dim">
          {L(lang, `ذبذبات: ${fmtNum(lang, swings)}`, `Swings: ${swings}`)}
        </div>
      </div>

      <label className="mt-4 block">
        <span className="flex justify-between text-sm font-bold text-ink">
          <span>{L(lang, "طول الخيط", "String length")}</span>
          <span>{fmtDec(lang, lengthM)} {L(lang, "متر", "m")}</span>
        </span>
        <input type="range" min={0.2} max={3} step={0.05} value={lengthM}
          aria-label={L(lang, "طول الخيط بالمتر", "String length in metres")}
          onChange={(e) => setLengthM(Number(e.target.value))}
          className="mt-1 w-full" />
      </label>
      <label className="mt-2 block">
        <span className="flex justify-between text-sm font-bold text-ink">
          <span className="flex items-center gap-1"><Weight className="h-4 w-4 text-accent" />{L(lang, "كتلة الثقل", "Bob mass")}</span>
          <span>{fmtDec(lang, massKg, 1)} {L(lang, "كجم", "kg")}</span>
        </span>
        <input type="range" min={0.1} max={5} step={0.1} value={massKg}
          aria-label={L(lang, "كتلة الثقل بالكيلوجرام", "Bob mass in kilograms")}
          onChange={(e) => { const m = Number(e.target.value); setMassKg(m); onMass(massRangeOf(m)); }}
          className="mt-1 w-full" />
      </label>
      <p className="text-xs leading-relaxed text-dim">
        {L(lang, "لاحظ: الكتلة مش في القانون أصلًا — كبّر الثقل أو صغّره والزمن الدوري ثابت. اللي بيحكم الزمن هو الطول والجاذبية بس.",
          "Notice: mass is not in the law at all — make the bob heavier or lighter and the period stays put. Only length and gravity govern it.")}
      </p>
      <label className="mt-2 block">
        <span className="flex justify-between text-sm font-bold text-ink">
          <span>{L(lang, "زاوية الإطلاق", "Release angle")}</span>
          <span>{fmtNum(lang, ampDeg)}°</span>
        </span>
        <input type="range" min={10} max={60} step={5} value={ampDeg}
          aria-label={L(lang, "زاوية الإطلاق بالدرجات", "Release angle in degrees")}
          onChange={(e) => setAmpDeg(Number(e.target.value))}
          className="mt-1 w-full" />
      </label>

      <p className="mt-3 flex items-center gap-1.5 text-sm font-bold text-ink">
        <Globe className="h-4 w-4 text-accent" />
        {L(lang, "الجاذبية على:", "Gravity on:")}
      </p>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {PLANETS.map((p) => {
          const selected = p.id === planetId;
          return (
            <button key={p.id} type="button" aria-pressed={selected}
              onClick={() => onPlanet(p.id)}
              className="min-h-12 rounded-2xl px-2 py-1.5 text-white"
              style={{ background: p.color, boxShadow: selected ? "inset 0 0 0 3px var(--gold)" : undefined, opacity: selected ? 1 : 0.75 }}>
              <span className="block font-display text-sm font-black">{L(lang, p.nameAr, p.nameEn)}</span>
              <span className="block text-[11px] font-bold opacity-90">g = {fmtDec(lang, p.g)} {L(lang, "م/ث²", "m/s²")}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-dim">
        {L(lang, `نفس البندول على ${planet.nameAr}: جاذبية ${fmtDec(lang, planet.g)} م/ث² فالزمن الدوري ${fmtDec(lang, period)} ثانية. على القمر الجاذبية سدس الأرض تقريبًا، فالبندول بيتمرجح ببطء شديد.`,
          `The same pendulum on ${planet.nameEn}: gravity ${planet.g} m/s², so the period is ${period.toFixed(2)} s. On the Moon gravity is about a sixth of Earth's, and the pendulum swings in slow motion.`)}
      </p>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 2 — one 1-metre pendulum on every world, as bars.
// ------------------------------------------------------------------
function PlanetCompare({ lang, onPick }: { lang: Lang; onPick: (id: string) => void }) {
  const rows = PLANETS.map((p) => ({ planet: p, period: periodOf(1, p.g) }));
  const maxP = Math.max(...rows.map((r) => r.period));
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Globe className="h-5 w-5 text-accent" />
        {L(lang, "بندول متر واحد على كل عالم", "A one-metre pendulum on every world")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, "نفس الخيط (متر واحد) ونفس الثقل — الفرق الوحيد هو الجاذبية. اضغط أي عالم عشان تنقل المنضدة ليه:",
          "The same string (one metre) and the same bob — the only difference is gravity. Tap a world to move the bench there:")}
      </p>
      <div className="mt-3 flex flex-col gap-2">
        {rows.map(({ planet: p, period }) => (
          <button key={p.id} type="button" onClick={() => onPick(p.id)}
            aria-label={L(lang, `انقل المنضدة إلى ${p.nameAr}`, `Move the bench to ${p.nameEn}`)}
            className="flex min-h-11 items-center gap-2 rounded-2xl border border-line px-3 py-1.5 text-start">
            <span className="w-16 shrink-0 font-display text-sm font-black text-ink">{L(lang, p.nameAr, p.nameEn)}</span>
            <span className="h-3.5 flex-1 overflow-hidden rounded-full" style={{ background: "var(--surface-2)" }}>
              <span className="block h-full rounded-full" style={{ width: `${(period / maxP) * 100}%`, background: p.color }} />
            </span>
            <span className="w-20 shrink-0 text-end font-display text-sm font-black text-dim">
              {fmtDec(lang, period)} {L(lang, "ث", "s")}
            </span>
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-dim">
        {L(lang, "بندول المتر على الأرض زمنه حوالي ثانيتين — عشان كده بندولات الساعات القديمة طولها قريب من المتر: كل ذبذبة رايح جاي ثانيتين بالظبط تقريبًا.",
          "A one-metre pendulum on Earth has a period of about two seconds — which is why old clock pendulums are about a metre long: one full swing takes almost exactly two seconds.")}
      </p>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 3 — the timing experiment: stopwatch five full swings.
// ------------------------------------------------------------------
const TIMING_LENGTHS = [0.5, 1, 1.5, 2];
const TIMING_SWINGS = 5;

function TimingExperiment({ lang, onResult }: { lang: Lang; onResult: (errorPct: number) => void }) {
  const [lengthM, setLengthM] = useState(1);
  const [phase, setPhase] = useState<"idle" | "running" | "done">("idle");
  const [angle, setAngle] = useState(35);
  const [elapsed, setElapsed] = useState(0);
  const [measured, setMeasured] = useState<number | null>(null);
  const startRef = useRef(0);
  const rafRef = useRef(0);

  const theory = periodOf(lengthM, 9.81);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  const start = () => {
    cancelAnimationFrame(rafRef.current);
    setPhase("running");
    setMeasured(null);
    setElapsed(0);
    setAngle(35);
    startRef.current = performance.now();
    const step = () => {
      const tSec = (performance.now() - startRef.current) / 1000;
      setElapsed(tSec);
      setAngle(35 * Math.cos((2 * Math.PI * tSec) / theory));
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  };

  const stop = () => {
    cancelAnimationFrame(rafRef.current);
    const tSec = (performance.now() - startRef.current) / 1000;
    setElapsed(tSec);
    setMeasured(tSec / TIMING_SWINGS);
    setPhase("done");
    const err = (Math.abs(tSec / TIMING_SWINGS - theory) / theory) * 100;
    if (err < 50) onResult(err);
  };

  const errorPct = measured !== null ? (Math.abs(measured - theory) / theory) * 100 : null;
  const derivedG = measured !== null && measured > 0 ? (4 * Math.PI * Math.PI * lengthM) / (measured * measured) : null;

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Timer className="h-5 w-5 text-accent" />
        {L(lang, "تجربة التوقيت — ساعة الإيقاف", "The timing experiment — the stopwatch")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, "دي تجربة المعمل الحقيقية: أطلق البندول وعدّ بنفسك رجوعه لنقطة الإطلاق (أقصى اليمين) خمس مرات كاملة، واضغط «أوقف» عند الرجعة الخامسة بالظبط. هنقسم وقتك على خمسة ونقارن الزمن الدوري اللي قسته بالقانون:",
          "This is the real lab experiment: release the pendulum and count its returns to the release point (far right) yourself — five full swings — and press Stop exactly at the fifth return. We divide your time by five and compare your measured period with the law:")}
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        {TIMING_LENGTHS.map((len) => (
          <button key={len} type="button" aria-pressed={lengthM === len} disabled={phase === "running"}
            onClick={() => { setLengthM(len); setPhase("idle"); setMeasured(null); setElapsed(0); setAngle(35); }}
            className="min-h-11 rounded-full px-4 font-display text-sm font-black"
            style={{
              background: lengthM === len ? "var(--accent)" : "var(--surface-2)",
              color: lengthM === len ? "#fff" : "var(--dim)",
            }}>
            {fmtDec(lang, len, 1)} {L(lang, "متر", "m")}
          </button>
        ))}
        <span className="flex min-h-11 items-center text-sm font-bold text-dim">
          {L(lang, `الزمن النظري: ${fmtDec(lang, theory)} ثانية`, `Theory: ${theory.toFixed(2)} s`)}
        </span>
      </div>

      <div className="mt-3 rounded-2xl border border-line bg-bg px-2">
        <PendulumSvg angleDeg={angle} lengthM={lengthM} massKg={1} color="#2e8fb8" ghostAngleDeg={35} />
      </div>

      <p className="mt-3 text-center font-display text-3xl font-black text-ink" dir="ltr" role="timer"
        aria-label={L(lang, "ساعة الإيقاف", "Stopwatch")}>
        {fmtDec(lang, elapsed)} s
      </p>

      {phase !== "running" ? (
        <button type="button" onClick={start}
          className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
          <Play className="h-5 w-5" />
          {phase === "done" ? L(lang, "جرّب تاني", "Try again") : L(lang, "أطلق وابدأ التوقيت", "Release and start timing")}
        </button>
      ) : (
        <button type="button" onClick={stop}
          className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-4 font-display font-bold text-white"
          style={{ background: "var(--bad)" }}>
          <Pause className="h-5 w-5" />
          {L(lang, "أوقف عند الرجعة الخامسة", "Stop at the fifth return")}
        </button>
      )}

      {phase === "done" && measured !== null && errorPct !== null && derivedG !== null && (
        <div className="pop-in mt-3 rounded-2xl p-3" style={{ background: errorPct < 5 ? "var(--good-soft)" : "var(--gold-soft)" }} role="status">
          <p className="font-display text-sm font-black text-ink">
            {L(lang, `زمنك الدوري المقاس: ${fmtDec(lang, measured)} ثانية · النظري: ${fmtDec(lang, theory)} ثانية · الخطأ: ${fmtDec(lang, errorPct, 1)}٪`,
              `Your measured period: ${measured.toFixed(2)} s · theory: ${theory.toFixed(2)} s · error: ${errorPct.toFixed(1)}%`)}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-dim">
            {errorPct < 5
              ? L(lang, `قياس ممتاز! ومن قياسك حسبنا جاذبية الأرض: g = ٤π²L/T² = ${fmtDec(lang, derivedG)} م/ث² (الحقيقية ٩٫٨١) — كده العلماء بيقيسوا الجاذبية ببندول وساعة بس.`,
                  `Excellent measuring! From your result we derived Earth's gravity: g = 4π²L/T² = ${derivedG.toFixed(2)} m/s² (the real value is 9.81) — that is how scientists measure gravity with just a pendulum and a clock.`)
              : L(lang, `قريب! الجاذبية المستنتجة من قياسك ${fmtDec(lang, derivedG)} م/ث² بدل ٩٫٨١. سرّ الدقة: عدّ الرجعات لأقصى اليمين بهدوء، واضغط عند الخامسة بالظبط — وتوقيت خمس ذبذبات بيقلل خطأ رد فعلك لخُمسه.`,
                  `Close! Gravity derived from your measurement is ${derivedG.toFixed(2)} m/s² instead of 9.81. The secret: count the far-right returns calmly and press exactly at the fifth — timing five swings cuts your reaction error to a fifth.`)}
          </p>
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------------
// Station 4 — learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS: Array<{ ar: string; en: string; bodyAr: string; bodyEn: string }> = [
  {
    ar: "مصباح جاليليو في الكاتدرائية", en: "Galileo's cathedral lamp",
    bodyAr: "تحكي القصة إن جاليليو وهو طالب صغير لاحظ مصباحًا بيتمرجح في كاتدرائية بيزا، وقاس زمن مرجحته بنبض قلبه، فاكتشف إن الزمن ثابت مهما كبرت المرجحة أو صغرت. سواء القصة دقيقة حرفيًا أو لا، الفكرة هي ميلاد علم البندول: الحركة المتكررة المنتظمة تقدر تقيس الزمن. بعدها بسنين صمم جاليليو ساعة بندول، لكنه مات قبل ما تتبني.",
    bodyEn: "The story says that young Galileo watched a lamp swinging in Pisa cathedral, timed it against his own pulse, and found the swing time stayed constant however wide or narrow the arc. Whether literally true or not, that idea is the birth of pendulum science: regular repeated motion can measure time. Years later Galileo designed a pendulum clock, but died before it was built.",
  },
  {
    ar: "قانون الزمن الدوري", en: "The period law",
    bodyAr: "الزمن الدوري T = 2π√(L/g): بيزيد مع طول الخيط وبيقل مع الجاذبية، وعلاقته بالطول جذر تربيعي — عشان تضاعف الزمن لازم تطوّل الخيط أربع مرات، مش مرتين. بندول متر على الأرض زمنه حوالي ثانيتين، وبندول ربع متر زمنه ثانية واحدة بالظبط تقريبًا. جرّبها على المنضدة فوق وتأكد بنفسك.",
    bodyEn: "The period T = 2π√(L/g): it grows with string length and shrinks with gravity, and the length enters as a square root — to double the period you must make the string four times longer, not twice. A one-metre pendulum on Earth takes about two seconds; a quarter-metre one takes almost exactly one. Try it on the bench above and check.",
  },
  {
    ar: "ليه الكتلة مش بتفرق؟", en: "Why doesn't mass matter?",
    bodyAr: "الثقل التقيل الجاذبية بتشده بقوة أكبر، لكنه في نفس الوقت أصعب في التسريع (قصوره الذاتي أكبر) بنفس النسبة بالظبط، فالتأثيرين بيلغوا بعض. عشان كده جاليليو قال إن الأجسام بتقع بنفس التسارع مهما كانت كتلتها — والبندول بيورينا ده كل ذبذبة. اللي بيفرق فعلًا في الحقيقة هو مقاومة الهوا، ودي بتأثر على الثقل الخفيف الواسع أكتر.",
    bodyEn: "Gravity pulls a heavier bob harder, but it is also harder to accelerate (more inertia) in exactly the same ratio, so the two effects cancel. That is why Galileo said bodies fall with the same acceleration whatever their mass — and the pendulum shows it every swing. What does matter in real life is air resistance, which affects a light, wide bob more.",
  },
  {
    ar: "سرّ الزاوية الصغيرة", en: "The small-angle secret",
    bodyAr: "قانون T = 2π√(L/g) تقريبي وبيصح تمامًا للزوايا الصغيرة بس. كل ما زاوية الإطلاق كبرت، الزمن الحقيقي بيطول شوية عن القانون: عند ٦٠ درجة الزيادة حوالي ٧٪. عشان كده ساعات البندول بتتمرجح بزوايا صغيرة جدًا. على المنضدة الزمن المعروض هو قيمة القانون — وده اللي بتقيسه تجربة التوقيت عند زاوية ٣٥ درجة بخطأ صغير مقبول.",
    bodyEn: "The law T = 2π√(L/g) is an approximation, exact only for small angles. The wider the release angle, the slightly longer the true period: at 60° it is about 7% longer. That is why pendulum clocks swing through tiny angles. The bench shows the law's value — what the timing experiment measures at 35°, with a small acceptable error.",
  },
  {
    ar: "ساعة هيغنز وبندول فوكو", en: "Huygens' clock and Foucault's pendulum",
    bodyAr: "سنة ١٦٥٦ بنى كريستيان هيغنز أول ساعة بندول، فقفزت دقة قياس الزمن من دقائق في اليوم لثوانٍ — وفضل البندول أدق ساعة في العالم حوالي ٣٠٠ سنة. وسنة ١٨٥١ علّق ليون فوكو بندولًا ضخمًا في باريس فلاحظ الناس إن مستوى مرجحته بيدور ببطء: مش البندول اللي بيدور، دي الأرض اللي بتلف تحته — أول دليل بصري مباشر على دوران الأرض.",
    bodyEn: "In 1656 Christiaan Huygens built the first pendulum clock, and timekeeping accuracy leapt from minutes a day to seconds — the pendulum stayed the world's most accurate clock for about 300 years. In 1851 Léon Foucault hung a huge pendulum in Paris and crowds watched its swing plane slowly rotate: not the pendulum turning, but Earth rotating beneath it — the first direct visual proof of Earth's rotation.",
  },
  {
    ar: "قياس الجاذبية ببندول وساعة", en: "Measuring gravity with a pendulum and a clock",
    bodyAr: "اقلب القانون: g = 4π²L/T². قِس طول الخيط وزمن الذبذبة، تطلع لك جاذبية المكان اللي إنت فيه. العلماء استخدموا البندولات لرسم خريطة جاذبية الأرض: الجاذبية بتتغير شوية من مكان لمكان (أقوى عند القطبين وأضعف عند خط الاستواء) وبتكشف ما تحت الأرض من صخور وخامات. تجربة التوقيت فوق بتعمل نفس الحساب من قياسك إنت.",
    bodyEn: "Turn the law around: g = 4π²L/T². Measure the string and the period, and out comes the gravity where you stand. Scientists used pendulums to map Earth's gravity: it varies slightly from place to place (stronger at the poles, weaker at the equator) and reveals rocks and ores underground. The timing experiment above does the same calculation from your own measurement.",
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

function makeQuiz(lang: Lang): QuizQ[] {
  const qs: QuizQ[] = [];
  const withAnswer = (right: QuizOption, wrongs: QuizOption[]): { options: QuizOption[]; answer: number } => {
    const options = shuffle([right, ...wrongs.slice(0, 3)]);
    return { options, answer: options.indexOf(right) };
  };
  const sec = (n: number): QuizOption => ({
    ar: `${fmtDec("ar", n)} ثانية`,
    en: `${n.toFixed(2)} seconds`,
  });
  void lang;

  // 1) Computed period for a random length on Earth.
  {
    const lengths = [0.25, 0.4, 0.9, 1.6, 2.5];
    const len = lengths[Math.floor(Math.random() * lengths.length)] as number;
    const T = periodOf(len, 9.81);
    const { options, answer } = withAnswer(sec(T), [sec(T * 2), sec(T / 2), sec(T * 1.5)]);
    qs.push({
      textAr: `بندول طول خيطه ${fmtDec("ar", len)} متر على الأرض (g = ٩٫٨١). زمنه الدوري حوالي كام؟`,
      textEn: `A pendulum with a ${len} m string on Earth (g = 9.81). About what is its period?`,
      options, answer,
    });
  }
  // 2) Quadrupling the length.
  {
    const { options, answer } = withAnswer(
      { ar: "بيتضاعف (مرتين)", en: "It doubles" },
      [
        { ar: "بيبقى أربع مرات", en: "It becomes four times as long" },
        { ar: "بيفضل زي ما هو", en: "It stays the same" },
        { ar: "بيقل للنص", en: "It halves" },
      ],
    );
    qs.push({
      textAr: "لو طوّلنا خيط البندول أربع مرات، الزمن الدوري بيحصل له إيه؟",
      textEn: "If we make the pendulum string four times longer, what happens to the period?",
      options, answer,
    });
  }
  // 3) Doubling the mass.
  {
    const { options, answer } = withAnswer(
      { ar: "بيفضل زي ما هو تقريبًا", en: "It stays almost exactly the same" },
      [
        { ar: "بيتضاعف", en: "It doubles" },
        { ar: "بيقل للنص", en: "It halves" },
        { ar: "بيزيد الربع", en: "It grows by a quarter" },
      ],
    );
    qs.push({
      textAr: "لو ضاعفنا كتلة ثقل البندول من غير ما نغيّر طول الخيط، الزمن الدوري؟",
      textEn: "If we double the bob's mass without changing the string, the period…?",
      options, answer,
    });
  }
  // 4) The same pendulum on the Moon.
  {
    const { options, answer } = withAnswer(
      { ar: "أطول — الجاذبية أضعف فالمرجحة أبطأ", en: "Longer — weaker gravity means a slower swing" },
      [
        { ar: "أقصر — الجاذبية أضعف فالمرجحة أسرع", en: "Shorter — weaker gravity means a faster swing" },
        { ar: "نفس الزمن بالظبط", en: "Exactly the same" },
        { ar: "البندول مش بيتحرك على القمر", en: "A pendulum does not move on the Moon" },
      ],
    );
    qs.push({
      textAr: "نفس البندول اتنقل من الأرض للقمر (جاذبية القمر حوالي سُدس الأرض). زمنه الدوري بيبقى؟",
      textEn: "The same pendulum is taken from Earth to the Moon (lunar gravity is about a sixth of Earth's). Its period becomes…?",
      options, answer,
    });
  }
  // 5) Shortest period world.
  {
    const { options, answer } = withAnswer(
      { ar: "المشتري", en: "Jupiter" },
      [
        { ar: "القمر", en: "The Moon" },
        { ar: "المريخ", en: "Mars" },
        { ar: "الأرض", en: "Earth" },
      ],
    );
    qs.push({
      textAr: "بندول متر واحد زمنه الدوري هيكون الأقصر على أي عالم؟",
      textEn: "On which world would a one-metre pendulum have the shortest period?",
      options, answer,
    });
  }
  // 6) Frequency from period.
  {
    const periods = [0.5, 2, 4];
    const T = periods[Math.floor(Math.random() * periods.length)] as number;
    const f = 1 / T;
    const hz = (n: number): QuizOption => ({ ar: `${fmtDec("ar", n)} ذبذبة/ثانية`, en: `${n.toFixed(2)} swings/s` });
    const { options, answer } = withAnswer(hz(f), [hz(T), hz(f * 2), hz(f / 2)]);
    qs.push({
      textAr: `بندول زمنه الدوري ${fmtDec("ar", T)} ثانية. تردده كام؟`,
      textEn: `A pendulum's period is ${T} s. What is its frequency?`,
      options, answer,
    });
  }
  // 7) Length for a two-second period on Earth.
  {
    const { options, answer } = withAnswer(
      { ar: "حوالي متر واحد", en: "About one metre" },
      [
        { ar: "حوالي ربع متر", en: "About a quarter of a metre" },
        { ar: "حوالي مترين", en: "About two metres" },
        { ar: "حوالي أربعة أمتار", en: "About four metres" },
      ],
    );
    qs.push({
      textAr: "عايز بندول على الأرض زمنه الدوري ثانيتين بالظبط تقريبًا (زي بندولات الساعات). طول خيطه حوالي كام؟",
      textEn: "You want a pendulum on Earth with a period of almost exactly two seconds (like clock pendulums). About how long is its string?",
      options, answer,
    });
  }
  // 8) Measuring gravity from a pendulum.
  {
    const { options, answer } = withAnswer(
      { ar: "حوالي ٩٫٩ م/ث²", en: "About 9.9 m/s²" },
      [
        { ar: "حوالي ٤٫٩ م/ث²", en: "About 4.9 m/s²" },
        { ar: "حوالي ١٩٫٨ م/ث²", en: "About 19.8 m/s²" },
        { ar: "حوالي ١٫٦ م/ث²", en: "About 1.6 m/s²" },
      ],
    );
    qs.push({
      textAr: "قست بندولًا طوله متر واحد فطلع زمنه الدوري ثانيتين. جاذبية المكان g = ٤π²L/T² حوالي كام؟",
      textEn: "You measure a one-metre pendulum and its period is two seconds. The local gravity g = 4π²L/T² is about…?",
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
      await api.recordChallengeResult({ token: token ?? undefined, kind: "pendulum", correct: args.correct, total: args.total, durationSec: args.durationSec, localDate: localToday() }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    },
    onError: () => setAwarded(0),
  });

  const start = () => {
    setQuestions(makeQuiz(lang));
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
            {L(lang, "٨ أسئلة عن قانون الزمن الدوري والطول والكتلة وجاذبية الكواكب وقياس الجاذبية — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on the period law, length, mass, planetary gravity and measuring gravity — every correct answer earns 2 real account points.")}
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
export function PendulumLabScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<PendulumStore>(() => loadStore());
  // The bench's planet lives here so the comparison bars below can
  // move the bench to the world they tap.
  const [benchPlanet, setBenchPlanet] = useState("earth");
  const [pickedFromBars, setPickedFromBars] = useState<string | null>(null);

  const update = (fn: (s: PendulumStore) => PendulumStore) => {
    setStore((prev) => {
      const next = fn(prev);
      saveStore(next);
      return next;
    });
  };

  const doneCount = useMemo(() => CHALLENGES.filter((c) => c.done(store)).length, [store]);
  const allDone = doneCount === CHALLENGES.length;

  const addPlanet = (id: string) =>
    update((s) => (s.planetsTried.includes(id) ? s : { ...s, planetsTried: [...s.planetsTried, id] }));

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Timer className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "مختبر البندول", "Pendulum Lab")}</span>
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
            {L(lang, "خيط وثقل وجاذبية — وده كل اللي محتاجه عشان تقيس الزمن بدقة ساعات العالم ٣٠٠ سنة. غيّر طول الخيط وكتلة الثقل وانقل البندول بين القمر والمريخ والمشتري، واكتشف بنفسك إن الزمن الدوري بيحكمه الطول والجاذبية بس، وبعدين قِسه بساعة إيقاف زي علماء المعمل. ٦ تحديات ووراهم شارة «ضابط الإيقاع».",
              "A string, a bob and gravity — all you need to measure time as accurately as the world's best clocks did for 300 years. Change the string and the mass, carry the pendulum between the Moon, Mars and Jupiter, discover for yourself that only length and gravity rule the period, then measure it with a stopwatch like a lab scientist. Six challenges guard the “Timekeeper” badge.")}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Flag className="h-4 w-4 shrink-0 text-accent" />
            <div className="h-2.5 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
              <div className="h-2.5 rounded-full transition-all duration-500" style={{ width: `${(doneCount / CHALLENGES.length) * 100}%`, background: "var(--accent)" }} />
            </div>
            <span className="text-sm font-bold text-dim">{fmtNum(lang, doneCount)}/{fmtNum(lang, CHALLENGES.length)}</span>
          </div>
          {store.bestTimingError !== null && (
            <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-dim">
              <Gauge className="h-3.5 w-3.5 text-accent" />
              {L(lang, `أدق قياس توقيت ليك: خطأ ${fmtDec(lang, store.bestTimingError, 1)}٪`, `Your most accurate timing: ${store.bestTimingError.toFixed(1)}% error`)}
            </p>
          )}
          {allDone && (
            <p className="pop-in mt-3 flex items-center gap-2 rounded-2xl p-3 font-display text-sm font-black text-ink" style={{ background: "var(--gold-soft)" }} role="status">
              <Award className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
              {L(lang, "شارة «ضابط الإيقاع» — خلّصت التحديات الستة كلها!", "The “Timekeeper” badge — you finished all six challenges!")}
            </p>
          )}
        </section>

        <Bench lang={lang} planetId={benchPlanet}
          onPlanet={(id) => { setBenchPlanet(id); addPlanet(id); }}
          onMass={(range) => update((s) => (s.massRanges.includes(range) ? s : { ...s, massRanges: [...s.massRanges, range] }))}
          onPeriod={(p) => update((s) => (p > s.maxPeriod ? { ...s, maxPeriod: p } : s))} />
        <PlanetCompare lang={lang} onPick={(id) => { addPlanet(id); setBenchPlanet(id); setPickedFromBars(id); }} />
        {pickedFromBars !== null && (
          <p className="pop-in -mt-2 flex items-center gap-1.5 px-1 text-xs font-bold text-dim" role="status">
            <Globe className="h-3.5 w-3.5 text-accent" />
            {L(lang, `المنضدة دلوقتي على ${planetById(pickedFromBars).nameAr} — اطلع فوق وشوف المرجحة.`,
              `The bench is now on ${planetById(pickedFromBars).nameEn} — scroll up and watch it swing.`)}
          </p>
        )}
        <TimingExperiment lang={lang}
          onResult={(err) => update((s) => ({
            ...s,
            bestTimingError: s.bestTimingError === null ? err : Math.min(s.bestTimingError, err),
          }))} />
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
            {L(lang, "أدق بندولات العالم كانت بتغلط ثانية واحدة بس في السنة — قبل ما الكوارتز والذرة ياخدوا مكانها.", "The world's finest pendulum clocks erred by barely a second a year — before quartz and atoms took their place.")}
          </p>
        </section>
      </div>
    </main>
  );
}
