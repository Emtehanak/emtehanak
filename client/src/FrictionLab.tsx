// مختبر الاحتكاك والمنحدرات — the friction & inclines lab.
// (Feature #8 of the newly chosen features, 2026-12-07.)
//
// A hands-on friction bench built on the real physics:
//
//   • The incline bench: six real surface pairs with their static
//     and kinetic friction coefficients (ice μs 0.10/μk 0.03 up to
//     rubber on asphalt 0.90/0.70), incline angle 0–45° and block
//     mass 0.5–10 kg. The block sticks while tanθ ≤ μs and slides
//     past the critical angle atan(μs); while sliding it accelerates
//     down the drawn slope with a = g(sinθ − μk·cosθ), integrated
//     live, with weight, normal force N = mg·cosθ, the downslope
//     pull mg·sinθ and both friction forces computed, not typed.
//     Changing the mass scales every force and visibly changes the
//     acceleration not at all — that is the lesson.
//   • The stopping-distance station: pick a speed (18–108 km/h) and
//     the same surface's kinetic coefficient brakes you over
//     d = v²/(2·μk·g) metres in t = v/(μk·g) seconds, with all six
//     surfaces compared as bars at that speed — doubling the speed
//     quadruples the distance, and ice needs over a kilometre from
//     highway speed.
//   • Six learn cards (what friction is, static vs kinetic, the
//     coefficient μ, the incline's force split and critical angle,
//     why mass does not change the acceleration, stopping distance
//     and road safety) and a final quiz of 8 questions whose numbers
//     are computed from the same laws.
//
// The quiz pays real account points server-side through
// recordChallengeResult (kind "friction", 2 points per correct
// answer, the platform's usual rule). Progress — surfaces tried,
// sliding and sticking, fastest acceleration, longest stopping
// distance, read cards, quiz best — persists on the device;
// finishing all six challenges earns the «خبير الاحتكاك»
// (Friction Expert) badge.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Award, BookOpen, Car, Check, ChevronLeft, ChevronRight, Flag,
  Gauge, GraduationCap, Hand, Lightbulb, Moon, Pause, Play,
  RotateCcw, Sun, Triangle, Trophy, Weight, X,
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
// The physics — one set of laws, used everywhere on this screen.
// ------------------------------------------------------------------
const G = 9.81; // m/s²

interface Surface {
  id: string;
  nameAr: string; nameEn: string;
  muS: number; // static coefficient (typical textbook value)
  muK: number; // kinetic coefficient
  color: string;
}

const SURFACES: Surface[] = [
  { id: "ice", nameAr: "جليد", nameEn: "Ice", muS: 0.10, muK: 0.03, color: "#7fb3d5" },
  { id: "teflon", nameAr: "تيفلون", nameEn: "Teflon", muS: 0.04, muK: 0.04, color: "#a3b18a" },
  { id: "polished", nameAr: "خشب مصقول", nameEn: "Polished wood", muS: 0.30, muK: 0.20, color: "#c9a227" },
  { id: "wood", nameAr: "خشب على خشب", nameEn: "Wood on wood", muS: 0.50, muK: 0.30, color: "#b07d4f" },
  { id: "sandpaper", nameAr: "ورق صنفرة", nameEn: "Sandpaper", muS: 0.70, muK: 0.50, color: "#c1663e" },
  { id: "rubber", nameAr: "مطاط على أسفلت", nameEn: "Rubber on asphalt", muS: 0.90, muK: 0.70, color: "#4a4e57" },
];

const surfaceById = (id: string): Surface => SURFACES.find((s) => s.id === id) ?? (SURFACES[3] as Surface);

/** Critical angle: past atan(μs) the block must slide. */
const criticalDeg = (muS: number) => (Math.atan(muS) * 180) / Math.PI;
/** Acceleration down the incline while sliding (0 while stuck). */
const inclineAccel = (angleDeg: number, surf: Surface) => {
  const rad = (angleDeg * Math.PI) / 180;
  if (Math.tan(rad) <= surf.muS) return 0;
  return Math.max(0, G * (Math.sin(rad) - surf.muK * Math.cos(rad)));
};
/** Braking distance on the flat from speed v (m/s). */
const stoppingDistance = (vMs: number, muK: number) => (vMs * vMs) / (2 * muK * G);

// ------------------------------------------------------------------
// Persistent device store.
// ------------------------------------------------------------------
interface FrictionStore {
  surfacesTried: string[];
  slid: boolean;
  stuckSteep: boolean;
  maxAccel: number;
  maxStop: number;
  cardsRead: number[];
  quizBest: number;
}

const STORE_KEY = "emtehanak-friction-v1";
const EMPTY_STORE: FrictionStore = {
  surfacesTried: [], slid: false, stuckSteep: false, maxAccel: 0, maxStop: 0, cardsRead: [], quizBest: 0,
};

function loadStore(): FrictionStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const parsed = JSON.parse(raw) as Partial<FrictionStore>;
    return {
      surfacesTried: Array.isArray(parsed.surfacesTried)
        ? parsed.surfacesTried.filter((x): x is string => typeof x === "string") : [],
      slid: parsed.slid === true,
      stuckSteep: parsed.stuckSteep === true,
      maxAccel: typeof parsed.maxAccel === "number" ? parsed.maxAccel : 0,
      maxStop: typeof parsed.maxStop === "number" ? parsed.maxStop : 0,
      cardsRead: Array.isArray(parsed.cardsRead)
        ? parsed.cardsRead.filter((x): x is number => typeof x === "number") : [],
      quizBest: typeof parsed.quizBest === "number" ? parsed.quizBest : 0,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: FrictionStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Challenges — derived from the store, never checked off by hand.
// ------------------------------------------------------------------
interface ChallengeDef { id: string; ar: string; en: string; done: (s: FrictionStore) => boolean; progress: (s: FrictionStore) => string }

const CHALLENGES: ChallengeDef[] = [
  {
    id: "surfaces4", ar: "جرّب ٤ أسطح مختلفة على المنحدر", en: "Try 4 different surfaces on the incline",
    done: (s) => s.surfacesTried.length >= 4, progress: (s) => `${Math.min(s.surfacesTried.length, 4)}/4`,
  },
  {
    id: "slideStuck", ar: "زلّق الصندوق على سطح، وخليه ثابت على منحدر ٢٠° أو أكثر على سطح تاني",
    en: "Slide the block on one surface, and keep it stuck at 20° or steeper on another",
    done: (s) => s.slid && s.stuckSteep,
    progress: (s) => `${(s.slid ? 1 : 0) + (s.stuckSteep ? 1 : 0)}/2`,
  },
  {
    id: "accel4", ar: "وصّل تسارع الانزلاق لأكتر من ٤ م/ث²", en: "Reach a sliding acceleration above 4 m/s²",
    done: (s) => s.maxAccel > 4, progress: (s) => `${Math.min(s.maxAccel, 4).toFixed(2)}/4`,
  },
  {
    id: "stop100", ar: "اعمل مسافة توقف أطول من ١٠٠ متر في محطة الفرامل", en: "Make a stopping distance longer than 100 m in the braking station",
    done: (s) => s.maxStop > 100, progress: (s) => `${Math.min(Math.round(s.maxStop), 100)}/100`,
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
// Station 1 — the incline bench: surface, angle, mass; the block
// sticks or slides on the real laws, with computed force readouts.
// ------------------------------------------------------------------
const SLOPE_LENGTH_M = 8;

function InclineBench({ lang, surfaceId, onSurface, onState }: {
  lang: Lang;
  surfaceId: string;
  onSurface: (id: string) => void;
  onState: (sliding: boolean, angleDeg: number, accel: number) => void;
}) {
  const [angleDeg, setAngleDeg] = useState(20);
  const [massKg, setMassKg] = useState(2);
  const [running, setRunning] = useState(true);
  const [distM, setDistM] = useState(0); // metres travelled down the slope
  const [speed, setSpeed] = useState(0);

  const surf = surfaceById(surfaceId);
  const rad = (angleDeg * Math.PI) / 180;
  const weight = massKg * G;
  const normal = weight * Math.cos(rad);
  const pull = weight * Math.sin(rad);
  const maxStatic = surf.muS * normal;
  const kinetic = surf.muK * normal;
  const sliding = Math.tan(rad) > surf.muS;
  const accel = inclineAccel(angleDeg, surf);
  const crit = criticalDeg(surf.muS);

  // Only report states the student actually set up — the default
  // bench must not complete challenges by merely opening.
  const interactedRef = useRef(false);
  useEffect(() => {
    if (interactedRef.current) onState(sliding, angleDeg, accel);
  }, [sliding, angleDeg, accel, onState]);

  // Reset the slide whenever the setup changes.
  useEffect(() => { setDistM(0); setSpeed(0); }, [angleDeg, surfaceId]);

  const paramsRef = useRef({ accel, running });
  paramsRef.current = { accel, running };
  const stateRef = useRef({ dist: 0, vel: 0 });
  const lastTsRef = useRef<number | null>(null);

  useEffect(() => { stateRef.current = { dist: 0, vel: 0 }; }, [angleDeg, surfaceId]);

  useEffect(() => {
    let raf = 0;
    const step = (ts: number) => {
      if (lastTsRef.current !== null && paramsRef.current.running) {
        const dt = Math.min(0.05, (ts - lastTsRef.current) / 1000);
        const st = stateRef.current;
        if (paramsRef.current.accel > 0 && st.dist < SLOPE_LENGTH_M) {
          st.vel += paramsRef.current.accel * dt;
          st.dist = Math.min(SLOPE_LENGTH_M, st.dist + st.vel * dt);
          setDistM(st.dist);
          setSpeed(st.vel);
        }
      }
      lastTsRef.current = ts;
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  const release = () => {
    stateRef.current = { dist: 0, vel: 0 };
    setDistM(0);
    setSpeed(0);
    setRunning(true);
  };

  // --- drawing geometry ---
  const baseX = 36;
  const baseY = 208;
  const slopePx = 252;
  const topX = baseX + slopePx * Math.cos(rad);
  const topY = baseY - slopePx * Math.sin(rad);
  // Block centre: starts near the top, travels down-slope.
  const alongPx = 34 + (distM / SLOPE_LENGTH_M) * (slopePx - 68);
  const blockSize = 30 + Math.sqrt(massKg) * 7;
  const cx = topX - Math.cos(rad) * alongPx + Math.sin(rad) * (blockSize / 2);
  const cy = topY + Math.sin(rad) * alongPx - Math.cos(rad) * (blockSize / 2);
  const arrow = (fx: number, fy: number, len: number) => ({
    x2: cx + fx * len, y2: cy + fy * len,
  });
  const gravArrow = arrow(0, 1, Math.min(64, 18 + weight * 0.55));
  const normArrow = arrow(Math.sin(rad), -Math.cos(rad), Math.min(56, 16 + normal * 0.5));
  const fricForce = sliding ? kinetic : pull;
  const fricArrow = arrow(Math.cos(rad), -Math.sin(rad), Math.min(56, 14 + fricForce * 0.9));

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Triangle className="h-5 w-5 text-accent" />
        {L(lang, "منضدة المنحدر", "The incline bench")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, "صندوق على منحدر: الجاذبية بتشده لتحت على طول المنحدر بقوة mg·sinθ، والاحتكاك بيقاومها. طول ما tanθ أصغر من معامل الاحتكاك الساكن μs الصندوق ثابت، وأول ما تعدّي الزاوية الحرجة بينزلق بتسارع:",
          "A block on a slope: gravity pulls it down the slope with mg·sinθ and friction resists. While tanθ stays below the static coefficient μs the block sticks; past the critical angle it slides with acceleration:")}
      </p>
      <p className="mt-2 text-center font-display text-lg font-black text-ink" dir="ltr">
        {sliding
          ? `a = g(sinθ − μk·cosθ) = ${fmtDec(lang, accel)} m/s²`
          : `tan(${fmtNum(lang, angleDeg)}°) = ${fmtDec(lang, Math.tan(rad))} ≤ μs = ${fmtDec(lang, surf.muS)}`}
      </p>

      <div className="mt-2 rounded-2xl border border-line bg-bg px-2">
        <svg viewBox="0 0 320 232" className="w-full" role="img" aria-hidden="true">
          {/* ground */}
          <line x1="14" y1={baseY} x2="306" y2={baseY} stroke="var(--dim)" strokeWidth="4" strokeLinecap="round" />
          {/* slope body */}
          <polygon points={`${baseX},${baseY} ${topX},${topY} ${topX},${baseY}`}
            fill="var(--surface-2)" stroke="var(--border)" strokeWidth="1.5" />
          <line x1={baseX} y1={baseY} x2={topX} y2={topY} stroke={surf.color} strokeWidth="6" strokeLinecap="round" />
          {/* angle arc */}
          <path d={`M ${baseX + 44} ${baseY} A 44 44 0 0 0 ${baseX + 44 * Math.cos(rad)} ${baseY - 44 * Math.sin(rad)}`}
            fill="none" stroke="var(--gold)" strokeWidth="2" />
          <text x={baseX + 52} y={baseY - 8} fontSize="13" fontWeight="800" fill="var(--gold)">
            {fmtNum(lang, angleDeg)}°
          </text>
          {/* block */}
          <g transform={`translate(${cx} ${cy}) rotate(${-angleDeg})`}>
            <rect x={-blockSize / 2} y={-blockSize / 2} width={blockSize} height={blockSize} rx="5"
              fill="var(--accent)" stroke="rgba(0,0,0,0.25)" strokeWidth="1.5" />
            <text x="0" y="4" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff">
              {fmtDec(lang, massKg, 1)}
            </text>
          </g>
          {/* force arrows */}
          <line x1={cx} y1={cy} x2={gravArrow.x2} y2={gravArrow.y2} stroke="var(--bad)" strokeWidth="2.5" />
          <text x={gravArrow.x2 + 4} y={gravArrow.y2} fontSize="11" fontWeight="800" fill="var(--bad)">mg</text>
          <line x1={cx} y1={cy} x2={normArrow.x2} y2={normArrow.y2} stroke="#2e8fb8" strokeWidth="2.5" />
          <text x={normArrow.x2 + 4} y={normArrow.y2} fontSize="11" fontWeight="800" fill="#2e8fb8">N</text>
          <line x1={cx} y1={cy} x2={fricArrow.x2} y2={fricArrow.y2} stroke="var(--gold)" strokeWidth="2.5" />
          <text x={fricArrow.x2 + 4} y={fricArrow.y2} fontSize="11" fontWeight="800" fill="var(--gold)">f</text>
        </svg>
      </div>

      <p className="pop-in mt-3 rounded-2xl p-3 text-center font-display text-sm font-black text-ink"
        style={{ background: sliding ? "var(--gold-soft)" : "var(--good-soft)" }} role="status">
        {sliding
          ? L(lang, `بينزلق! الزاوية عدّت الحرجة (${fmtDec(lang, crit, 1)}°) — التسارع ${fmtDec(lang, accel)} م/ث² والسرعة دلوقتي ${fmtDec(lang, speed, 1)} م/ث`,
              `Sliding! The angle passed the critical ${crit.toFixed(1)}° — acceleration ${accel.toFixed(2)} m/s², speed now ${speed.toFixed(1)} m/s`)
          : L(lang, `ثابت مكانه — الاحتكاك الساكن ماسكه، والزاوية الحرجة للسطح ده ${fmtDec(lang, crit, 1)}°`,
              `Stuck fast — static friction holds it; this surface's critical angle is ${crit.toFixed(1)}°`)}
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2 text-center">
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "قوة الشد لتحت mg·sinθ", "Downslope pull mg·sinθ")}</p>
          <p className="font-display text-lg font-black text-ink">{fmtDec(lang, pull, 1)} {L(lang, "نيوتن", "N")}</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "القوة العمودية N = mg·cosθ", "Normal force N = mg·cosθ")}</p>
          <p className="font-display text-lg font-black text-ink">{fmtDec(lang, normal, 1)} {L(lang, "نيوتن", "N")}</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "أقصى احتكاك ساكن μs·N", "Max static friction μs·N")}</p>
          <p className="font-display text-lg font-black text-ink">{fmtDec(lang, maxStatic, 1)} {L(lang, "نيوتن", "N")}</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">
            {sliding ? L(lang, "احتكاك حركي μk·N", "Kinetic friction μk·N") : L(lang, "الاحتكاك الساكن الفعلي", "Actual static friction")}
          </p>
          <p className="font-display text-lg font-black" style={{ color: "var(--accent)" }}>
            {fmtDec(lang, fricForce, 1)} {L(lang, "نيوتن", "N")}
          </p>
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
          {L(lang, "ارجع لفوق", "Back to the top")}
        </button>
      </div>

      <label className="mt-4 block">
        <span className="flex justify-between text-sm font-bold text-ink">
          <span>{L(lang, "زاوية المنحدر θ", "Incline angle θ")}</span>
          <span>{fmtNum(lang, angleDeg)}°</span>
        </span>
        <input type="range" min={0} max={45} step={1} value={angleDeg}
          aria-label={L(lang, "زاوية المنحدر بالدرجات", "Incline angle in degrees")}
          onChange={(e) => { interactedRef.current = true; setAngleDeg(Number(e.target.value)); }}
          className="mt-1 w-full" />
      </label>
      <label className="mt-2 block">
        <span className="flex justify-between text-sm font-bold text-ink">
          <span className="flex items-center gap-1"><Weight className="h-4 w-4 text-accent" />{L(lang, "كتلة الصندوق", "Block mass")}</span>
          <span>{fmtDec(lang, massKg, 1)} {L(lang, "كجم", "kg")}</span>
        </span>
        <input type="range" min={0.5} max={10} step={0.5} value={massKg}
          aria-label={L(lang, "كتلة الصندوق بالكيلوجرام", "Block mass in kilograms")}
          onChange={(e) => setMassKg(Number(e.target.value))}
          className="mt-1 w-full" />
      </label>
      <p className="text-xs leading-relaxed text-dim">
        {L(lang, "لاحظ: الكتلة بتكبّر كل القوى بنفس النسبة، لكن التسارع والزاوية الحرجة ثابتين — الكتلة بتختصر من المعادلة.",
          "Notice: mass scales every force in the same ratio, but the acceleration and critical angle never move — mass cancels out of the equation.")}
      </p>

      <p className="mt-3 flex items-center gap-1.5 text-sm font-bold text-ink">
        <Hand className="h-4 w-4 text-accent" />
        {L(lang, "السطح (معاملا الاحتكاك μs ساكن / μk حركي):", "Surface (friction coefficients μs static / μk kinetic):")}
      </p>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {SURFACES.map((s) => {
          const selected = s.id === surfaceId;
          return (
            <button key={s.id} type="button" aria-pressed={selected}
              onClick={() => { interactedRef.current = true; onSurface(s.id); }}
              className="min-h-12 rounded-2xl px-2 py-1.5 text-white"
              style={{ background: s.color, boxShadow: selected ? "inset 0 0 0 3px var(--gold)" : undefined, opacity: selected ? 1 : 0.75 }}>
              <span className="block font-display text-sm font-black">{L(lang, s.nameAr, s.nameEn)}</span>
              <span className="block text-[11px] font-bold opacity-90" dir="ltr">
                μs {fmtDec(lang, s.muS)} · μk {fmtDec(lang, s.muK)}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-dim">
        {L(lang, "المعاملات دي قيم نموذجية من كتب الفيزياء — في الحقيقة بتتغير مع النظافة والرطوبة ودرجة الحرارة، لكن ترتيب الأسطح ثابت: الجليد والتيفلون زلقين جدًا، والمطاط على الأسفلت ماسك بقوة.",
          "These coefficients are typical textbook values — in reality they shift with cleanliness, damp and temperature, but the ranking holds: ice and Teflon are very slippery, rubber on asphalt grips hard.")}
      </p>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 2 — stopping distance: braking on the flat, all surfaces
// compared at the chosen speed.
// ------------------------------------------------------------------
function StoppingStation({ lang, surfaceId, onSurface, onDistance }: {
  lang: Lang;
  surfaceId: string;
  onSurface: (id: string) => void;
  onDistance: (d: number) => void;
}) {
  const [speedKmh, setSpeedKmh] = useState(54);
  const surf = surfaceById(surfaceId);
  const vMs = speedKmh / 3.6;
  const dist = stoppingDistance(vMs, surf.muK);
  const stopTime = vMs / (surf.muK * G);
  const decel = surf.muK * G;

  useEffect(() => { onDistance(dist); }, [dist, onDistance]);

  const rows = SURFACES.map((s) => ({ surf: s, d: stoppingDistance(vMs, s.muK) }));
  const maxD = Math.max(...rows.map((r) => r.d));

  const fmtDist = (d: number) =>
    d >= 1000
      ? L(lang, `${fmtDec(lang, d / 1000)} كم`, `${(d / 1000).toFixed(2)} km`)
      : L(lang, `${fmtDec(lang, d, 1)} متر`, `${d.toFixed(1)} m`);

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Car className="h-5 w-5 text-accent" />
        {L(lang, "مسافة التوقف — الفرامل على الأرض المستوية", "Stopping distance — braking on the flat")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, "لما تفرمل على الآخر، الاحتكاك الحركي بين الكاوتش والطريق هو اللي بيوقفك. مسافة التوقف بتتحسب من القانون:",
          "When you brake hard, kinetic friction between tyre and road is what stops you. The stopping distance follows the law:")}
      </p>
      <p className="mt-2 text-center font-display text-lg font-black text-ink" dir="ltr">
        d = v²/(2·μk·g) = {fmtDist(dist)}
      </p>

      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "مسافة التوقف", "Stopping distance")}</p>
          <p className="font-display text-lg font-black" style={{ color: "var(--accent)" }}>{fmtDist(dist)}</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "زمن التوقف", "Stopping time")}</p>
          <p className="font-display text-lg font-black text-ink">{fmtDec(lang, stopTime, 1)} {L(lang, "ثانية", "s")}</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "التباطؤ μk·g", "Deceleration μk·g")}</p>
          <p className="font-display text-lg font-black text-ink">{fmtDec(lang, decel)} {L(lang, "م/ث²", "m/s²")}</p>
        </div>
      </div>

      <label className="mt-4 block">
        <span className="flex justify-between text-sm font-bold text-ink">
          <span className="flex items-center gap-1"><Gauge className="h-4 w-4 text-accent" />{L(lang, "سرعة العربية", "Car speed")}</span>
          <span>{fmtNum(lang, speedKmh)} {L(lang, "كم/ساعة", "km/h")} ({fmtDec(lang, vMs, 1)} {L(lang, "م/ث", "m/s")})</span>
        </span>
        <input type="range" min={18} max={108} step={6} value={speedKmh}
          aria-label={L(lang, "سرعة العربية بالكيلومتر في الساعة", "Car speed in kilometres per hour")}
          onChange={(e) => setSpeedKmh(Number(e.target.value))}
          className="mt-1 w-full" />
      </label>
      <p className="text-xs leading-relaxed text-dim">
        {L(lang, "السرعة في القانون مربعة: ضاعف السرعة ومسافة التوقف تبقى أربع مرات — عشان كده الفرق بين ٥٤ و١٠٨ كم/ساعة مش الضعف، ده أربعة أضعاف.",
          "Speed is squared in the law: double the speed and the stopping distance quadruples — the gap between 54 and 108 km/h is not double, it is four times.")}
      </p>

      <p className="mt-3 text-sm font-bold text-ink">
        {L(lang, `مسافة التوقف على كل سطح عند ${fmtNum(lang, speedKmh)} كم/ساعة — اضغط أي سطح لاختياره:`,
          `Stopping distance on every surface at ${speedKmh} km/h — tap a surface to choose it:`)}
      </p>
      <div className="mt-2 flex flex-col gap-2">
        {rows.map(({ surf: s, d }) => (
          <button key={s.id} type="button" onClick={() => onSurface(s.id)} aria-pressed={s.id === surfaceId}
            aria-label={L(lang, `اختر سطح ${s.nameAr}`, `Choose the ${s.nameEn} surface`)}
            className="flex min-h-11 items-center gap-2 rounded-2xl border px-3 py-1.5 text-start"
            style={{ borderColor: s.id === surfaceId ? "var(--gold)" : "var(--border)" }}>
            <span className="w-24 shrink-0 font-display text-sm font-black text-ink">{L(lang, s.nameAr, s.nameEn)}</span>
            <span className="h-3.5 flex-1 overflow-hidden rounded-full" style={{ background: "var(--surface-2)" }}>
              <span className="block h-full rounded-full"
                style={{ width: `${Math.max(2, Math.sqrt(d / maxD) * 100)}%`, background: s.color }} />
            </span>
            <span className="w-24 shrink-0 text-end font-display text-sm font-black text-dim">{fmtDist(d)}</span>
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-dim">
        {L(lang, "الأعمدة مرسومة بمقياس الجذر التربيعي عشان الفروق ضخمة: على الجليد من سرعة الطريق السريع مسافة التوقف بتعدي كيلومتر كامل، بينما المطاط على الأسفلت بيوقفك في عشرات الأمتار. وده غير مسافة رد الفعل قبل ما رجلك توصل الفرامل أصلًا.",
          "The bars use a square-root scale because the gaps are huge: on ice from highway speed the stopping distance passes a whole kilometre, while rubber on asphalt stops you in tens of metres. And that is before the reaction distance while your foot reaches the brake.")}
      </p>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 3 — learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS: Array<{ ar: string; en: string; bodyAr: string; bodyEn: string }> = [
  {
    ar: "إيه هو الاحتكاك أصلًا؟", en: "What is friction, really?",
    bodyAr: "حتى أنعم سطح تحت الميكروسكوب مليان نتوءات ووديان صغيرة. لما سطحين يلمسوا بعض، النتوءات بتتشابك وتلحم لحامات مجهرية، والاحتكاك هو القوة اللي بتقاوم كسر التشابك ده وانزلاق السطحين على بعض. عشان كده الاحتكاك دايمًا عكس اتجاه الحركة أو محاولة الحركة، وبيحوّل طاقة الحركة لحرارة — افرك إيديك في بعض بسرعة وهتحس بيها.",
    bodyEn: "Even the smoothest surface is full of microscopic bumps and valleys. When two surfaces touch, the bumps interlock and form tiny welds, and friction is the force resisting the breaking of that interlock as the surfaces slide. That is why friction always opposes motion or attempted motion, and turns movement energy into heat — rub your hands together fast and you will feel it.",
  },
  {
    ar: "ساكن وحركي — ليه الدفع الأول أصعب؟", en: "Static vs kinetic — why is the first push hardest?",
    bodyAr: "الاحتكاك الساكن بيقاوم بداية الحركة وبيساوي قوة دفعك بالظبط لحد حد أقصى μs·N. أول ما الجسم يتحرك، الاحتكاك الحركي μk·N بيبقى أصغر عادة (μk أصغر من μs) لأن النتوءات مش بتلحق تتشابك وهي بتتحرك. عشان كده زقّ الدولاب التقيل أول مرة أصعب حاجة، وبعد ما يتحرك بيبقى أسهل — وعشان كده العربية اللي عجلاتها مقفولة وبتتزحلق بتقف أبطأ من اللي فراملها مانعة القفل (ABS).",
    bodyEn: "Static friction resists the start of motion and exactly matches your push up to a maximum of μs·N. Once the body moves, kinetic friction μk·N is usually smaller (μk < μs) because the bumps have no time to interlock while sliding. That is why the first shove on a heavy wardrobe is the hardest, and why a car with locked, skidding wheels stops slower than one whose brakes prevent locking (ABS).",
  },
  {
    ar: "معامل الاحتكاك μ", en: "The friction coefficient μ",
    bodyAr: "المعامل μ رقم بلا وحدات بيقيس خشونة زوج الأسطح: قوة الاحتكاك القصوى = μ × القوة العمودية N. التيفلون μ حوالي ٠٫٠٤ (من أزلق المواد المعروفة، عشان كده بيغطوا بيه الطاسات)، والخشب على الخشب حوالي ٠٫٥، والمطاط على الأسفلت الجاف بيقرب من ٠٫٩. لاحظ إن μ بيخص الزوج مع بعضه مش مادة واحدة — والمية والزيت بين السطحين بيقللوه جدًا، وده سر خطورة الطريق المبلول.",
    bodyEn: "The coefficient μ is a unitless number measuring how grippy a pair of surfaces is: maximum friction = μ × the normal force N. Teflon is about 0.04 (one of the slipperiest materials known, hence non-stick pans), wood on wood about 0.5, and rubber on dry asphalt approaches 0.9. Note μ belongs to the pair together, not one material — and water or oil between the surfaces cuts it sharply, which is the danger of a wet road.",
  },
  {
    ar: "المنحدر: تقسيم الوزن والزاوية الحرجة", en: "The incline: splitting the weight, and the critical angle",
    bodyAr: "على منحدر بزاوية θ، الوزن mg بيتقسم لمركبتين: واحدة عمودية على السطح mg·cosθ (دي اللي بتضغط الصندوق وتصنع القوة العمودية N) وواحدة على طول المنحدر mg·sinθ بتشده لتحت. الصندوق ثابت طول ما mg·sinθ أصغر من μs·mg·cosθ، وبيختصر mg من الطرفين فنوصل لشرط بسيط: tanθ ≤ μs. الزاوية اللي عندها بيبدأ الانزلاق هي الزاوية الحرجة atan(μs) — ودي طريقة حقيقية لقياس μs في المعمل: ارفع المنحدر لحد ما الجسم ينزلق وقِس الزاوية.",
    bodyEn: "On a slope of angle θ, the weight mg splits into two components: one perpendicular to the surface, mg·cosθ (pressing the block down and making the normal force N), and one along the slope, mg·sinθ, pulling it down. The block sticks while mg·sinθ is below μs·mg·cosθ, and mg cancels from both sides leaving a simple condition: tanθ ≤ μs. The angle where sliding starts is the critical angle atan(μs) — a real lab method for measuring μs: raise the slope until the body slips and measure the angle.",
  },
  {
    ar: "ليه الكتلة مش بتفرق في التسارع؟", en: "Why doesn't mass change the acceleration?",
    bodyAr: "الصندوق التقيل الجاذبية بتشده لتحت المنحدر بقوة أكبر، لكن الاحتكاك اللي بيقاومه بيكبر بنفس النسبة لأن القوة العمودية كبرت، وقصوره الذاتي (مقاومته للتسارع) بيكبر هو كمان بنفس النسبة. النتيجة: a = g(sinθ − μk·cosθ) من غير كتلة خالص. جرّب على المنضدة: غيّر الكتلة من نص كيلو لعشرة وشوف القوى بتتضاعف والتسارع ثابت. نفس الفكرة بتخلي مسافة توقف العربية مش بتتوقف على وزنها تقريبًا.",
    bodyEn: "Gravity pulls a heavier block down the slope harder, but the friction resisting it grows in the same ratio because the normal force grew, and its inertia (resistance to accelerating) grows in that ratio too. The result: a = g(sinθ − μk·cosθ) with no mass in it at all. Try it on the bench: change the mass from half a kilo to ten and watch the forces multiply while the acceleration stays put. The same idea makes a car's stopping distance almost independent of its weight.",
  },
  {
    ar: "مسافة التوقف وسلامة الطريق", en: "Stopping distance and road safety",
    bodyAr: "مسافة التوقف d = v²/(2·μk·g): بتتناسب مع مربع السرعة وعكسيًا مع μk. عند ٥٤ كم/ساعة على أسفلت جاف (μk حوالي ٠٫٧) بتقف في حوالي ١٦ مترًا، وعند ١٠٨ كم/ساعة في ٦٥ مترًا — أربعة أضعاف. على طريق مبلول μk بيقل للنص تقريبًا فالمسافة تتضاعف، وعلى الجليد بتبقى مئات الأمتار. وضيف على ده مسافة رد الفعل (ثانية واحدة عند ١٠٨ كم/ساعة = ٣٠ مترًا قبل ما تلمس الفرامل). عشان كده ترك مسافة أمان وتهدئة السرعة في المطر مش رفاهية.",
    bodyEn: "Stopping distance d = v²/(2·μk·g): proportional to the square of speed and inversely to μk. At 54 km/h on dry asphalt (μk about 0.7) you stop in roughly 16 m; at 108 km/h in 65 m — four times as far. On a wet road μk roughly halves so the distance doubles, and on ice it becomes hundreds of metres. Add the reaction distance (one second at 108 km/h is 30 m before you even touch the brake). That is why leaving a safety gap and slowing down in rain is not a luxury.",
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
// Station 4 — the final quiz (8 questions, numbers computed).
// ------------------------------------------------------------------
interface QuizOption { ar: string; en: string }
interface QuizQ { textAr: string; textEn: string; options: QuizOption[]; answer: number }

function makeQuiz(lang: Lang): QuizQ[] {
  const qs: QuizQ[] = [];
  const withAnswer = (right: QuizOption, wrongs: QuizOption[]): { options: QuizOption[]; answer: number } => {
    const options = shuffle([right, ...wrongs.slice(0, 3)]);
    return { options, answer: options.indexOf(right) };
  };
  const newtons = (n: number): QuizOption => ({
    ar: `${fmtDec("ar", n, 1)} نيوتن`,
    en: `${n.toFixed(1)} N`,
  });
  void lang;

  // 1) Kinetic friction force on the flat: f = μk·m·g.
  {
    const cases = [
      { m: 5, mu: 0.3 }, { m: 2, mu: 0.5 }, { m: 10, mu: 0.2 }, { m: 4, mu: 0.7 },
    ];
    const c = cases[Math.floor(Math.random() * cases.length)] as { m: number; mu: number };
    const f = c.mu * c.m * G;
    const { options, answer } = withAnswer(newtons(f), [newtons(f * 2), newtons(f / 2), newtons(c.m * G)]);
    qs.push({
      textAr: `صندوق كتلته ${fmtNum("ar", c.m)} كجم بينزلق على أرض مستوية معامل احتكاكها الحركي μk = ${fmtDec("ar", c.mu)} (g = ٩٫٨١). قوة الاحتكاك الحركي حوالي كام؟`,
      textEn: `A ${c.m} kg block slides on flat ground with kinetic coefficient μk = ${c.mu} (g = 9.81). About how large is the kinetic friction force?`,
      options, answer,
    });
  }
  // 2) Critical angle for a given μs.
  {
    const cases = [0.5, 0.3, 0.7, 0.1];
    const mu = cases[Math.floor(Math.random() * cases.length)] as number;
    const crit = criticalDeg(mu);
    const deg = (n: number): QuizOption => ({ ar: `حوالي ${fmtNum("ar", Math.round(n))}°`, en: `About ${Math.round(n)}°` });
    const { options, answer } = withAnswer(deg(crit), [deg(crit * 2), deg(crit / 2), deg(90 - crit)]);
    qs.push({
      textAr: `سطح معامل احتكاكه الساكن μs = ${fmtDec("ar", mu)}. بنرفع المنحدر بالتدريج — الصندوق هيبدأ ينزلق عند زاوية حوالي كام؟`,
      textEn: `A surface has static coefficient μs = ${mu}. We raise the slope gradually — at about what angle does the block start to slide?`,
      options, answer,
    });
  }
  // 3) Acceleration down an incline: a = g(sinθ − μk·cosθ).
  {
    const cases = [
      { deg: 30, mu: 0.2 }, { deg: 45, mu: 0.3 }, { deg: 30, mu: 0.1 }, { deg: 37, mu: 0.25 },
    ];
    const c = cases[Math.floor(Math.random() * cases.length)] as { deg: number; mu: number };
    const rad = (c.deg * Math.PI) / 180;
    const a = G * (Math.sin(rad) - c.mu * Math.cos(rad));
    const acc = (n: number): QuizOption => ({ ar: `${fmtDec("ar", n)} م/ث²`, en: `${n.toFixed(2)} m/s²` });
    const { options, answer } = withAnswer(acc(a), [acc(G * Math.sin(rad)), acc(a / 2), acc(G)]);
    qs.push({
      textAr: `صندوق بينزلق على منحدر زاويته ${fmtNum("ar", c.deg)}° ومعامل الاحتكاك الحركي μk = ${fmtDec("ar", c.mu)}. تسارعه a = g(sinθ − μk·cosθ) حوالي كام؟`,
      textEn: `A block slides down a ${c.deg}° slope with kinetic coefficient μk = ${c.mu}. Its acceleration a = g(sinθ − μk·cosθ) is about…?`,
      options, answer,
    });
  }
  // 4) Stopping distance: d = v²/(2·μk·g).
  {
    const cases = [
      { v: 20, mu: 0.5 }, { v: 15, mu: 0.7 }, { v: 25, mu: 0.4 }, { v: 10, mu: 0.3 },
    ];
    const c = cases[Math.floor(Math.random() * cases.length)] as { v: number; mu: number };
    const d = stoppingDistance(c.v, c.mu);
    const metres = (n: number): QuizOption => ({ ar: `حوالي ${fmtNum("ar", Math.round(n))} مترًا`, en: `About ${Math.round(n)} m` });
    const { options, answer } = withAnswer(metres(d), [metres(d * 2), metres(d / 2), metres(d * 4)]);
    qs.push({
      textAr: `عربية سرعتها ${fmtNum("ar", c.v)} م/ث وفرملت على طريق μk = ${fmtDec("ar", c.mu)}. مسافة توقفها d = v²/(2·μk·g) حوالي كام؟`,
      textEn: `A car at ${c.v} m/s brakes on a road with μk = ${c.mu}. Its stopping distance d = v²/(2·μk·g) is about…?`,
      options, answer,
    });
  }
  // 5) Doubling the speed.
  {
    const { options, answer } = withAnswer(
      { ar: "بتبقى أربع مرات", en: "It becomes four times as long" },
      [
        { ar: "بتتضاعف (مرتين)", en: "It doubles" },
        { ar: "بتفضل زي ما هي", en: "It stays the same" },
        { ar: "بتزيد النص", en: "It grows by half" },
      ],
    );
    qs.push({
      textAr: "لو ضاعفنا سرعة العربية قبل الفرامل على نفس الطريق، مسافة التوقف بيحصل لها إيه؟",
      textEn: "If we double a car's speed before braking on the same road, what happens to the stopping distance?",
      options, answer,
    });
  }
  // 6) Mass and incline acceleration.
  {
    const { options, answer } = withAnswer(
      { ar: "بيفضل زي ما هو", en: "It stays the same" },
      [
        { ar: "بيتضاعف", en: "It doubles" },
        { ar: "بيقل للنص", en: "It halves" },
        { ar: "بيزيد الربع", en: "It grows by a quarter" },
      ],
    );
    qs.push({
      textAr: "صندوقين على نفس المنحدر ونفس السطح، واحد كتلته ضعف التاني، والاتنين بينزلقوا. تسارع الأتقل مقارنة بالأخف؟",
      textEn: "Two blocks on the same slope and surface, one twice as massive as the other, both sliding. The heavier one's acceleration compared with the lighter?",
      options, answer,
    });
  }
  // 7) Static friction matches the push below its maximum.
  {
    const cases = [
      { push: 10, max: 25 }, { push: 30, max: 60 }, { push: 8, max: 20 },
    ];
    const c = cases[Math.floor(Math.random() * cases.length)] as { push: number; max: number };
    const { options, answer } = withAnswer(
      newtons(c.push),
      [newtons(c.max), newtons(0), newtons(c.max - c.push)],
    );
    qs.push({
      textAr: `بتدفع صندوقًا على الأرض بقوة ${fmtNum("ar", c.push)} نيوتن وهو لسه ثابت، وأقصى احتكاك ساكن ممكن ${fmtNum("ar", c.max)} نيوتن. قوة الاحتكاك الساكن الفعلية دلوقتي كام؟`,
      textEn: `You push a block on the ground with ${c.push} N and it stays still; the maximum possible static friction is ${c.max} N. How large is the actual static friction right now?`,
      options, answer,
    });
  }
  // 8) Smallest μk = longest stopping distance.
  {
    const { options, answer } = withAnswer(
      { ar: "الجليد", en: "Ice" },
      [
        { ar: "المطاط على الأسفلت", en: "Rubber on asphalt" },
        { ar: "ورق الصنفرة", en: "Sandpaper" },
        { ar: "الخشب على الخشب", en: "Wood on wood" },
      ],
    );
    qs.push({
      textAr: "عربية بنفس السرعة فرملت على أسطح مختلفة. مسافة التوقف هتكون الأطول على أي سطح؟",
      textEn: "A car at the same speed brakes on different surfaces. On which surface is the stopping distance longest?",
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
      await api.recordChallengeResult({ token: token ?? undefined, kind: "friction", correct: args.correct, total: args.total, durationSec: args.durationSec, localDate: localToday() }),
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
            {L(lang, "٨ أسئلة عن معاملات الاحتكاك والزاوية الحرجة وتسارع المنحدر ومسافة التوقف — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on friction coefficients, the critical angle, incline acceleration and stopping distance — every correct answer earns 2 real account points.")}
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
export function FrictionLabScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<FrictionStore>(() => loadStore());
  // The surface lives here so the incline bench and the braking
  // station always share the same pair of materials.
  const [surfaceId, setSurfaceId] = useState("wood");

  const update = (fn: (s: FrictionStore) => FrictionStore) => {
    setStore((prev) => {
      const next = fn(prev);
      saveStore(next);
      return next;
    });
  };

  const doneCount = useMemo(() => CHALLENGES.filter((c) => c.done(store)).length, [store]);
  const allDone = doneCount === CHALLENGES.length;

  const pickSurface = (id: string) => {
    setSurfaceId(id);
    update((s) => (s.surfacesTried.includes(id) ? s : { ...s, surfacesTried: [...s.surfacesTried, id] }));
  };

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Triangle className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "مختبر الاحتكاك والمنحدرات", "Friction & Inclines Lab")}</span>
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
            {L(lang, "ليه الصندوق بيقف على منحدر خفيف وينزلق على الحاد؟ وليه العربية على الجليد مش بتقف؟ ارفع المنحدر على ستة أسطح من الجليد للمطاط على الأسفلت، واكتشف الزاوية الحرجة اللي عندها بيبدأ الانزلاق، وبعدين افرمل من سرعات مختلفة وشوف مسافة التوقف وهي بتتضاعف أربع مرات لما السرعة تتضاعف. ٦ تحديات ووراهم شارة «خبير الاحتكاك».",
              "Why does a block sit on a gentle slope and slide on a steep one? And why can't a car stop on ice? Raise the incline on six surfaces from ice to rubber on asphalt, find the critical angle where sliding starts, then brake from different speeds and watch the stopping distance quadruple when the speed doubles. Six challenges guard the “Friction Expert” badge.")}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Flag className="h-4 w-4 shrink-0 text-accent" />
            <div className="h-2.5 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
              <div className="h-2.5 rounded-full transition-all duration-500" style={{ width: `${(doneCount / CHALLENGES.length) * 100}%`, background: "var(--accent)" }} />
            </div>
            <span className="text-sm font-bold text-dim">{fmtNum(lang, doneCount)}/{fmtNum(lang, CHALLENGES.length)}</span>
          </div>
          {store.maxAccel > 0 && (
            <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-dim">
              <Gauge className="h-3.5 w-3.5 text-accent" />
              {L(lang, `أسرع تسارع انزلاق وصلت له: ${fmtDec(lang, store.maxAccel)} م/ث²`, `Your fastest sliding acceleration: ${store.maxAccel.toFixed(2)} m/s²`)}
            </p>
          )}
          {allDone && (
            <p className="pop-in mt-3 flex items-center gap-2 rounded-2xl p-3 font-display text-sm font-black text-ink" style={{ background: "var(--gold-soft)" }} role="status">
              <Award className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
              {L(lang, "شارة «خبير الاحتكاك» — خلّصت التحديات الستة كلها!", "The “Friction Expert” badge — you finished all six challenges!")}
            </p>
          )}
        </section>

        <InclineBench lang={lang} surfaceId={surfaceId} onSurface={pickSurface}
          onState={(sliding, angleDeg, accel) => update((s) => {
            const next = { ...s };
            if (sliding) next.slid = true;
            if (!sliding && angleDeg >= 20) next.stuckSteep = true;
            if (accel > next.maxAccel) next.maxAccel = accel;
            return next;
          })} />
        <StoppingStation lang={lang} surfaceId={surfaceId} onSurface={pickSurface}
          onDistance={(d) => update((s) => (d > s.maxStop ? { ...s, maxStop: d } : s))} />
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
            {L(lang, "من غير احتكاك مكنتش هتعرف تمشي ولا تمسك قلم ولا العربية تتحرك أصلًا — الاحتكاك مش عدو الحركة، ده شرطها.",
              "Without friction you could not walk, hold a pen, or get a car moving at all — friction is not motion's enemy, it is its condition.")}
          </p>
        </section>
      </div>
    </main>
  );
}
