// محاكاة حركة المقذوفات — the projectile-motion simulation.
//
// A hands-on physics lab built on the real equations of projectile
// motion — nothing is faked: the ball's path is the true parabola
//   x(t) = v·cos θ · t,   y(t) = v·sin θ · t − ½·g·t²
// computed live from the student's own angle (10–80°), speed
// (10–60 m/s) and gravity (Earth 9.8, Moon 1.62, Mars 3.71 m/s² —
// real surface gravities). The readout shows the three numbers the
// curriculum asks for, from their real formulas: the range
// R = v²·sin 2θ / g, the peak height H = (v·sin θ)² / 2g and the
// flight time T = 2·v·sin θ / g, and the predicted path is drawn
// dashed BEFORE the shot so the student can aim by physics, not by
// luck. Six target challenges (four on the ground, two on platforms
// of 12 m and 18 m — every one verified solvable inside the slider
// ranges on Earth gravity) ask the student to actually hit
// something: a hit is the trajectory passing within the target's
// ring, measured on the sampled true path. Six learn cards (what a
// projectile is, the two independent motions, the three formulas,
// the 45° secret, complementary angles, other worlds) and a
// 6-question final quiz that pays real account points server-side
// through recordChallengeResult (kind "projectile", the same
// 2-points-per-correct rule as the other timed challenges).
// Challenges hit, cards read, the best quiz score and the shot /
// hit counters persist on the device; finishing every station
// earns the Sharpshooter badge shown on the screen. (First of the
// seven newly chosen features, 2026-12-05; the remaining six land
// one by one in later edits.)

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck, BookOpen, Check, ChevronLeft, ChevronRight, Crosshair,
  Gauge, Globe, Lightbulb, ListChecks, Moon, Play, RotateCcw, Ruler,
  Sparkles, Sun, Target, Timer, Trophy, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const arDigits = (s: string) => s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => (lang === "ar" ? arDigits(String(n)) : String(n));
const fmt1 = (lang: Lang, n: number) => {
  const s = n.toFixed(1);
  return lang === "ar" ? arDigits(s) : s;
};

// ------------------------------------------------------------------
// Physics — the real projectile equations.
// ------------------------------------------------------------------
interface GravityWorld { id: string; nameAr: string; nameEn: string; g: number }

const WORLDS: GravityWorld[] = [
  { id: "earth", nameAr: "الأرض", nameEn: "Earth", g: 9.8 },
  { id: "moon", nameAr: "القمر", nameEn: "Moon", g: 1.62 },
  { id: "mars", nameAr: "المريخ", nameEn: "Mars", g: 3.71 },
];

function trajectory(v: number, angleDeg: number, g: number) {
  const th = (angleDeg * Math.PI) / 180;
  const vx = v * Math.cos(th);
  const vy = v * Math.sin(th);
  const T = (2 * vy) / g;
  const R = vx * T;
  const H = (vy * vy) / (2 * g);
  return { vx, vy, T, R, H };
}

function pointAt(v: number, angleDeg: number, g: number, time: number) {
  const th = (angleDeg * Math.PI) / 180;
  const x = v * Math.cos(th) * time;
  const y = Math.max(0, v * Math.sin(th) * time - 0.5 * g * time * time);
  return { x, y };
}

/** Closest distance (metres) from the sampled true path to a point. */
function closestApproach(v: number, angleDeg: number, g: number, tx: number, ty: number): number {
  const { T } = trajectory(v, angleDeg, g);
  let best = Number.POSITIVE_INFINITY;
  const steps = 240;
  for (let i = 0; i <= steps; i++) {
    const p = pointAt(v, angleDeg, g, (T * i) / steps);
    const d = Math.hypot(p.x - tx, p.y - ty);
    if (d < best) best = d;
  }
  return best;
}

// ------------------------------------------------------------------
// Target challenges — all on Earth gravity, all verified solvable
// inside the slider ranges (angle 10–80°, speed 10–60 m/s).
// ------------------------------------------------------------------
interface Challenge {
  id: string;
  nameAr: string; nameEn: string;
  dist: number;   // metres from the cannon
  platH: number;  // platform height in metres (0 = ground target)
  hintAr: string; hintEn: string;
}

const TARGET_R = 2.4; // the ring's radius, metres — pass this close and it is a hit

const CHALLENGES: Challenge[] = [
  {
    id: "c1", nameAr: "الهدف القريب", nameEn: "The Close Target", dist: 40, platH: 0,
    hintAr: "جرّب سرعة ٢٠ م/ث وزاوية ٤٥° — المدى بيبقى حوالين ٤١ متر.",
    hintEn: "Try 20 m/s at 45° — the range lands around 41 m.",
  },
  {
    id: "c2", nameAr: "الهدف البعيد", nameEn: "The Far Target", dist: 75, platH: 0,
    hintAr: "محتاج مدى ٧٥ متر: سرعة ٢٨ م/ث عند ٤٥° بتديك حوالي ٨٠ متر — قرّب السرعة شوية.",
    hintEn: "You need a 75 m range: 28 m/s at 45° gives about 80 m — ease the speed down a little.",
  },
  {
    id: "c3", nameAr: "هدف البرج", nameEn: "The Tower Target", dist: 30, platH: 12,
    hintAr: "الهدف فوق برج ارتفاعه ١٢ متر عند ٣٠ متر — جرّب سرعة ٢٥ م/ث وزاوية ٤٠°.",
    hintEn: "The target sits on a 12 m tower at 30 m — try 25 m/s at 40°.",
  },
  {
    id: "c4", nameAr: "الهدف الأبعد", nameEn: "The Farthest Target", dist: 95, platH: 0,
    hintAr: "٩٥ متر محتاجة سرعة ٣١ م/ث على الأقل عند ٤٥° — أو زاوية تانية بنفس السرعة الأعلى.",
    hintEn: "95 m needs at least 31 m/s at 45° — or a different angle at a higher speed.",
  },
  {
    id: "c5", nameAr: "هدف القلعة", nameEn: "The Castle Target", dist: 60, platH: 18,
    hintAr: "برج عالي عند ٦٠ متر: سرعة ٣٠ م/ث وزاوية ٤٥° بتعدّي قريب جدًا من الهدف.",
    hintEn: "A tall tower at 60 m: 30 m/s at 45° passes very close to the target.",
  },
  {
    id: "c6", nameAr: "الهدف الأسطوري", nameEn: "The Legendary Target", dist: 120, platH: 0,
    hintAr: "١٢٠ متر! أقصى مدى عند ٤٥° — سرعة ٣٥ م/ث بتديك حوالي ١٢٥ متر.",
    hintEn: "120 m! Maximum range lives at 45° — 35 m/s gives you about 125 m.",
  },
];

// ------------------------------------------------------------------
// Learn cards
// ------------------------------------------------------------------
interface Card {
  id: string;
  icon: typeof Gauge;
  titleAr: string; titleEn: string;
  bodyAr: string; bodyEn: string;
  ruleAr: string; ruleEn: string;
}

const CARDS: Card[] = [
  {
    id: "what", icon: Crosshair,
    titleAr: "إيه هو المقذوف؟", titleEn: "What Is a Projectile?",
    bodyAr: "المقذوف جسم بنقذفه بسرعة ابتدائية (بزاوية غالبًا)، وبعد لحظة القذف ما بيأثرش عليه غير قوة واحدة: الجاذبية الأرضية اللي بتشدّه لتحت (بنهمِل مقاومة الهواء في المنهج). كرة القدم بعد الشوطة، وقذيفة المدفع، وحجر رميته — كلهم مقذوفات بيتحركوا بنفس القوانين.",
    bodyEn: "A projectile is an object launched with an initial velocity (usually at an angle); from the moment it leaves, only one force acts on it: gravity pulling it down (the curriculum ignores air resistance). A kicked football, a cannon shell and a stone you threw are all projectiles obeying the same laws.",
    ruleAr: "القاعدة الذهبية: بعد القذف، الجاذبية هي اللاعب الوحيد على المسار.",
    ruleEn: "Golden rule: after the launch, gravity is the only player on the path.",
  },
  {
    id: "two-motions", icon: Play,
    titleAr: "حركتان مستقلتان في حركة واحدة", titleEn: "Two Independent Motions in One",
    bodyAr: "سرعة القذف بتتفكك لمركبتين: أفقية ثابتة (مفيش قوة أفقية فالسرعة الأفقية ما بتتغيرش أبدًا)، ورأسية بتقل وهي طالعة وبتزيد وهي نازلة بعجلة الجاذبية ٩٫٨ م/ث². كل مركبة عايشة حياتها لوحدها: الأفقية تقولك وصلت لفين، والرأسية تقولك هتفضل في الهواء قد إيه.",
    bodyEn: "The launch velocity splits into two components: a horizontal one that never changes (no horizontal force acts), and a vertical one that shrinks on the way up and grows on the way down at gravity's 9.8 m/s². Each lives its own life: the horizontal says how far you get, the vertical says how long you stay in the air.",
    ruleAr: "القاعدة الذهبية: فكّك أي مقذوف لأفقي ورأسي — المسألة بتبقى مسألتين سهلين.",
    ruleEn: "Golden rule: split every projectile into horizontal and vertical — one problem becomes two easy ones.",
  },
  {
    id: "formulas", icon: Ruler,
    titleAr: "الأرقام الثلاثة اللي بتوصف أي قذفة", titleEn: "The Three Numbers of Any Shot",
    bodyAr: "المدى الأفقي R = (السرعة² × جا ٢×الزاوية) ÷ الجاذبية. أقصى ارتفاع H = (السرعة × جا الزاوية)² ÷ (٢ × الجاذبية). زمن التحليق T = (٢ × السرعة × جا الزاوية) ÷ الجاذبية. لاحظ: المدى بيتناسب مع مربع السرعة — ضاعف السرعة والمدى بيبقى أربع أضعاف!",
    bodyEn: "The range R = (speed² × sin 2θ) ÷ gravity. The peak height H = (speed × sin θ)² ÷ (2 × gravity). The flight time T = (2 × speed × sin θ) ÷ gravity. Notice: the range grows with the SQUARE of the speed — double the speed and the range becomes four times bigger!",
    ruleAr: "القاعدة الذهبية: السرعة أقوى من الزاوية — مربعها هو اللي بيحرّك المدى.",
    ruleEn: "Golden rule: speed beats angle — its square is what moves the range.",
  },
  {
    id: "angle45", icon: Target,
    titleAr: "سر الزاوية ٤٥ درجة", titleEn: "The Secret of 45 Degrees",
    bodyAr: "المدى فيه «جا ٢×الزاوية» — ودي بتبلغ أقصاها لما ٢×الزاوية = ٩٠°، يعني الزاوية ٤٥°. عندها بتتوازن المركبتان: الأفقية كبيرة بما يكفي للمسافة، والرأسية كبيرة بما يكفي لزمن طيران طويل. أصغر من ٤٥ الكرة بتنزل بسرعة، وأكبر منها بتطلع للسما وبتنزل قريب.",
    bodyEn: "The range contains “sin 2θ” — and that peaks when 2θ = 90°, i.e. θ = 45°. There the two components balance: the horizontal is big enough for distance, the vertical big enough for a long flight. Below 45° the ball lands too soon; above it, it climbs to the sky and drops nearby.",
    ruleAr: "القاعدة الذهبية: أبعد نقطة على أرض مستوية؟ زاوية ٤٥° دايمًا.",
    ruleEn: "Golden rule: farthest point on flat ground? Always 45°.",
  },
  {
    id: "twins", icon: Sparkles,
    titleAr: "زاويتان توأم لنفس المدى", titleEn: "Twin Angles, Same Range",
    bodyAr: "لأن جا(٢×٣٠°) = جا(٦٠°) وجا(٢×٦٠°) = جا(١٢٠°) = نفس القيمة، فالزاويتان اللي مجموعهم ٩٠° (زي ٣٠° و٦٠°) بيدّوا نفس المدى بالظبط — بس بشكلين مختلفين: واحدة منخفضة وسريعة، والتانية عالية وبطيئة التحليق. جربها بنفسك في المحاكاة بنفس السرعة!",
    bodyEn: "Because sin(2×30°) = sin 60° and sin(2×60°) = sin 120° — the same value — two angles that add to 90° (like 30° and 60°) give exactly the same range, in two different shapes: one low and fast, the other high and slow. Try it in the simulation at the same speed!",
    ruleAr: "القاعدة الذهبية: الزاويتان المتكاملتان (مجموعهما ٩٠°) توأم في المدى.",
    ruleEn: "Golden rule: complementary angles (adding to 90°) are twins in range.",
  },
  {
    id: "worlds", icon: Globe,
    titleAr: "نفس القذفة… في عوالم تانية", titleEn: "The Same Shot… on Other Worlds",
    bodyAr: "الجاذبية في المقام في المعادلات الثلاث، فكل ما قلّت طارت الكرة أبعد وأعلى وقعدت في الهواء أطول. على القمر (١٫٦٢ م/ث²) نفس القذفة بتوصل لحوالي ٦ أضعاف مداها على الأرض — عشان كده رواد الفضاء كانوا بيتنططوا. جرّب القمر والمريخ (٣٫٧١ م/ث²) في وضع اللعب الحر.",
    bodyEn: "Gravity sits in the denominator of all three formulas, so the weaker it is, the farther and higher the ball flies and the longer it stays up. On the Moon (1.62 m/s²) the same shot reaches about 6 times its Earth range — that is why astronauts bounced. Try the Moon and Mars (3.71 m/s²) in free play.",
    ruleAr: "القاعدة الذهبية: جاذبية أصغر = مدى وارتفاع وزمن أكبر، بنفس القذفة.",
    ruleEn: "Golden rule: weaker gravity = more range, height and time, for the very same shot.",
  },
];

// ------------------------------------------------------------------
// Final quiz
// ------------------------------------------------------------------
interface QuizQ {
  qAr: string; qEn: string;
  optionsAr: string[]; optionsEn: string[];
  answer: number;
  whyAr: string; whyEn: string;
}

const QUIZ: QuizQ[] = [
  {
    qAr: "ما شكل مسار المقذوف في الهواء؟",
    qEn: "What shape does a projectile's path take in the air?",
    optionsAr: ["خط مستقيم", "قطع مكافئ (منحنى زي القوس)", "دائرة", "خط متعرج"],
    optionsEn: ["A straight line", "A parabola (an arc-like curve)", "A circle", "A zigzag"],
    answer: 1,
    whyAr: "الحركة الأفقية ثابتة السرعة والرأسية متسارعة، وحاصل جمعهما منحنى القطع المكافئ.",
    whyEn: "Constant horizontal motion plus accelerated vertical motion add up to a parabola.",
  },
  {
    qAr: "عند أعلى نقطة في المسار، المركبة الرأسية للسرعة تساوي…",
    qEn: "At the highest point of the path, the vertical component of velocity is…",
    optionsAr: ["أقصى قيمة لها", "صفر", "نفس السرعة الأفقية", "٩٫٨ م/ث"],
    optionsEn: ["At its maximum", "Zero", "Equal to the horizontal speed", "9.8 m/s"],
    answer: 1,
    whyAr: "الكرة بتقف لحظيًا عن الصعود عند القمة قبل ما تبدأ النزول — لكن سرعتها الأفقية مستمرة زي ما هي.",
    whyEn: "The ball momentarily stops rising at the peak before falling — while its horizontal speed carries on unchanged.",
  },
  {
    qAr: "الزاوية التي تعطي أقصى مدى على أرض مستوية هي…",
    qEn: "The angle that gives the maximum range on flat ground is…",
    optionsAr: ["٣٠ درجة", "٦٠ درجة", "٤٥ درجة", "٩٠ درجة"],
    optionsEn: ["30 degrees", "60 degrees", "45 degrees", "90 degrees"],
    answer: 2,
    whyAr: "عند ٤٥° تبلغ «جا ضعف الزاوية» أقصاها (جا ٩٠° = ١) فيبلغ المدى أقصاه.",
    whyEn: "At 45°, sin 2θ reaches its maximum (sin 90° = 1), so the range is at its maximum.",
  },
  {
    qAr: "لو ضاعفنا سرعة القذف مع نفس الزاوية، يصبح المدى…",
    qEn: "If we double the launch speed at the same angle, the range becomes…",
    optionsAr: ["الضعف", "أربعة أضعاف", "النصف", "نفس المدى"],
    optionsEn: ["Double", "Four times as much", "Half", "The same"],
    answer: 1,
    whyAr: "المدى يتناسب مع مربع السرعة: (٢)² = ٤ أضعاف.",
    whyEn: "The range is proportional to the square of the speed: 2² = 4 times.",
  },
  {
    qAr: "قذفنا كرة بنفس السرعة والزاوية على القمر (جاذبيته أصغر). مداها هناك…",
    qEn: "We launch a ball with the same speed and angle on the Moon (weaker gravity). Its range there is…",
    optionsAr: ["أقصر", "نفس المدى", "أطول بكتير", "صفر"],
    optionsEn: ["Shorter", "The same", "Much longer", "Zero"],
    answer: 2,
    whyAr: "الجاذبية في مقام معادلة المدى: جاذبية القمر سدس جاذبية الأرض تقريبًا، فالمدى حوالي ٦ أضعاف.",
    whyEn: "Gravity is in the range formula's denominator: the Moon's gravity is about a sixth of Earth's, so the range is about 6 times longer.",
  },
  {
    qAr: "المركبة الأفقية لسرعة المقذوف أثناء الطيران…",
    qEn: "The horizontal component of a projectile's velocity during flight…",
    optionsAr: ["تقل تدريجيًا", "تزيد تدريجيًا", "تفضل ثابتة", "تصبح صفر عند القمة"],
    optionsEn: ["Gradually decreases", "Gradually increases", "Stays constant", "Becomes zero at the peak"],
    answer: 2,
    whyAr: "مفيش أي قوة أفقية بتأثر على المقذوف (بنهمِل الهواء)، فالسرعة الأفقية ثابتة من القذف للسقوط.",
    whyEn: "No horizontal force acts on the projectile (air is ignored), so the horizontal speed is constant from launch to landing.",
  },
];

// ------------------------------------------------------------------
// Device persistence
// ------------------------------------------------------------------
const STORE_KEY = "projectilelab.v1";

interface ProjectileStore {
  challengesDone: string[];
  cardsRead: string[];
  quizBest: number;
  shots: number;
  hits: number;
  sharpshooter: boolean;
}

function loadStore(): ProjectileStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { challengesDone: [], cardsRead: [], quizBest: 0, shots: 0, hits: 0, sharpshooter: false };
    const p = JSON.parse(raw) as Partial<ProjectileStore>;
    return {
      challengesDone: p.challengesDone ?? [], cardsRead: p.cardsRead ?? [],
      quizBest: p.quizBest ?? 0, shots: p.shots ?? 0, hits: p.hits ?? 0,
      sharpshooter: p.sharpshooter ?? false,
    };
  } catch {
    return { challengesDone: [], cardsRead: [], quizBest: 0, shots: 0, hits: 0, sharpshooter: false };
  }
}

function saveStore(s: ProjectileStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// The firing range — animated SVG scene
// ------------------------------------------------------------------
function FiringRange({ lang, angle, speed, g, challenge, flying, progress, onFire, lastResult }: {
  lang: Lang;
  angle: number;
  speed: number;
  g: number;
  challenge: Challenge | null;
  flying: boolean;
  progress: number; // 0..1 of the current flight
  onFire: () => void;
  lastResult: { hit: boolean; closest: number; key: number } | null;
}) {
  const { T, R, H } = trajectory(speed, angle, g);
  const targetX = challenge ? challenge.dist : null;
  const targetY = challenge ? challenge.platH + 1.6 : null;

  // World bounds: fit the predicted path and the target, with room.
  const W = Math.max(R * 1.12, (targetX ?? 0) + 16, 60);
  const Hworld = Math.max(H * 1.3, (targetY ?? 0) + 10, 26);
  const VW = 100;
  const VH = Math.min(62, Math.max(30, (VW * Hworld) / W));
  const px = (x: number) => (x / W) * VW;
  const py = (y: number) => VH - (y / Hworld) * VH;

  const pathPoints = useMemo(() => {
    const pts: string[] = [];
    const steps = 60;
    for (let i = 0; i <= steps; i++) {
      const p = pointAt(speed, angle, g, (T * i) / steps);
      pts.push(`${px(p.x).toFixed(2)},${py(p.y).toFixed(2)}`);
    }
    return pts.join(" ");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speed, angle, g, T, W, Hworld, VH]);

  const flownPoints = useMemo(() => {
    if (progress <= 0) return "";
    const pts: string[] = [];
    const steps = Math.max(2, Math.floor(60 * progress));
    for (let i = 0; i <= steps; i++) {
      const p = pointAt(speed, angle, g, (T * i) / 60);
      pts.push(`${px(p.x).toFixed(2)},${py(p.y).toFixed(2)}`);
    }
    return pts.join(" ");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress, speed, angle, g, T, W, Hworld, VH]);

  const ball = pointAt(speed, angle, g, T * Math.min(1, progress));
  const landed = !flying && progress >= 1;
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div>
      <div dir="ltr" className="overflow-hidden rounded-2xl border border-line" style={{ background: "linear-gradient(180deg, var(--accent-soft) 0%, var(--bg) 78%)" }}>
        <svg viewBox={`0 0 ${VW} ${VH}`} className="block w-full" role="img"
          aria-label={L(lang, "مشهد محاكاة المقذوفات: مدفع يقذف كرة في مسار منحنى نحو الهدف", "Projectile simulation scene: a cannon launching a ball along a curved path toward the target")}>
          {/* distance ticks */}
          {ticks.map((f) => (
            <g key={f}>
              <line x1={px(W * f)} y1={py(0)} x2={px(W * f)} y2={py(0) + 1.6} stroke="var(--border)" strokeWidth="0.35" />
              <text x={px(W * f)} y={py(0) + 4.4} textAnchor="middle" fontSize="2.6" fill="var(--dim)">
                {Math.round(W * f)}
              </text>
            </g>
          ))}
          {/* predicted path */}
          <polyline points={pathPoints} fill="none" stroke="var(--dim)" strokeWidth="0.45" strokeDasharray="1.6 1.4" opacity="0.65" />
          {/* flown path */}
          {flownPoints && <polyline points={flownPoints} fill="none" stroke="var(--accent)" strokeWidth="0.7" />}
          {/* peak marker */}
          <circle cx={px(R / 2)} cy={py(H)} r="0.55" fill="var(--gold)" />
          {/* target */}
          {challenge && targetX !== null && targetY !== null && (
            <g>
              {challenge.platH > 0 && (
                <rect x={px(targetX) - 2.4} y={py(challenge.platH)} width="4.8" height={py(0) - py(challenge.platH)} fill="var(--surface-2)" stroke="var(--border)" strokeWidth="0.3" />
              )}
              <circle cx={px(targetX)} cy={py(targetY)} r={px(TARGET_R) - px(0)} fill="none" stroke="var(--bad)" strokeWidth="0.55" opacity="0.9" />
              <circle cx={px(targetX)} cy={py(targetY)} r={(px(TARGET_R) - px(0)) * 0.55} fill="none" stroke="var(--bad)" strokeWidth="0.5" opacity="0.9" />
              <circle cx={px(targetX)} cy={py(targetY)} r={(px(TARGET_R) - px(0)) * 0.2} fill="var(--bad)" />
            </g>
          )}
          {/* ground */}
          <line x1="0" y1={py(0)} x2={VW} y2={py(0)} stroke="var(--dim)" strokeWidth="0.6" />
          {/* cannon */}
          <g transform={`translate(${px(2)}, ${py(0)})`}>
            <rect x="-0.4" y="-1.5" width="6.4" height="2.6" rx="1.1" fill="var(--text)"
              transform={`rotate(${-angle} 0 0)`} />
            <circle cx="0.6" cy="0" r="1.9" fill="var(--dim)" />
            <circle cx="0.6" cy="0" r="0.8" fill="var(--surface)" />
          </g>
          {/* the ball */}
          {(flying || landed) && (
            <circle cx={px(ball.x)} cy={py(ball.y)} r="1.05" fill="var(--gold)" stroke="var(--text)" strokeWidth="0.25" />
          )}
          {landed && lastResult && (
            <circle cx={px(ball.x)} cy={py(0)} r="1.7" fill="none" stroke={lastResult.hit ? "var(--good)" : "var(--bad)"} strokeWidth="0.5" className="pop-in" />
          )}
        </svg>
      </div>

      {/* live readouts from the real formulas */}
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl border border-line bg-bg px-2 py-2.5">
          <p className="flex items-center justify-center gap-1 text-xs font-bold text-dim"><Ruler className="h-3.5 w-3.5" />{L(lang, "المدى", "Range")}</p>
          <p className="mt-0.5 font-display text-base font-bold text-ink">{fmt1(lang, R)} {L(lang, "م", "m")}</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2.5">
          <p className="flex items-center justify-center gap-1 text-xs font-bold text-dim"><Gauge className="h-3.5 w-3.5" />{L(lang, "أقصى ارتفاع", "Peak height")}</p>
          <p className="mt-0.5 font-display text-base font-bold text-ink">{fmt1(lang, H)} {L(lang, "م", "m")}</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2.5">
          <p className="flex items-center justify-center gap-1 text-xs font-bold text-dim"><Timer className="h-3.5 w-3.5" />{L(lang, "زمن التحليق", "Flight time")}</p>
          <p className="mt-0.5 font-display text-base font-bold text-ink">{fmt1(lang, T)} {L(lang, "ث", "s")}</p>
        </div>
      </div>

      <button type="button" onClick={onFire} disabled={flying}
        className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white disabled:opacity-60">
        <Play className="h-5 w-5" />
        {flying ? L(lang, "الكرة في الهواء…", "The ball is in the air…") : L(lang, "اقذف!", "Launch!")}
      </button>

      {lastResult && !flying && (
        <p className="pop-in mt-2 text-center text-sm font-bold leading-relaxed" role="status"
          style={{ color: lastResult.hit ? "var(--good)" : "var(--bad)" }}>
          {challenge
            ? lastResult.hit
              ? L(lang, "إصابة مباشرة! أصبت الهدف", "Direct hit! You struck the target")
              : L(lang, `قريب! أقرب اقتراب كان ${fmt1(lang, lastResult.closest)} متر من مركز الهدف — عدّل الزاوية أو السرعة وحاول تاني.`, `Close! Your closest approach was ${fmt1(lang, lastResult.closest)} m from the target's centre — adjust the angle or speed and try again.`)
            : L(lang, `سقطت الكرة عند ${fmt1(lang, R)} متر — زي ما المعادلة قالت بالظبط.`, `The ball landed at ${fmt1(lang, R)} m — exactly as the equation predicted.`)}
        </p>
      )}
    </div>
  );
}

// ------------------------------------------------------------------
// Final quiz — pays real points (kind "projectile").
// ------------------------------------------------------------------
function FinalQuiz({ lang, token, onFinished }: { lang: Lang; token: string | null; onFinished: (correct: number) => void }) {
  const queryClient = useQueryClient();
  const [started, setStarted] = useState(false);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const [done, setDone] = useState(false);
  const [awarded, setAwarded] = useState<number | null>(null);
  const elapsedRef = useRef(0);
  const current = QUIZ[idx];

  useEffect(() => {
    if (!started || done) return;
    const id = setInterval(() => { elapsedRef.current += 1; }, 1000);
    return () => clearInterval(id);
  }, [started, done]);

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; durationSec: number }) =>
      await api.recordChallengeResult({ token: token ?? undefined, kind: "projectile", correct: args.correct, total: QUIZ.length, durationSec: args.durationSec, localDate: localToday() }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    },
    onError: () => setAwarded(0),
  });

  const pick = (i: number) => {
    if (picked !== null || !current) return;
    setPicked(i);
    if (i === current.answer) setCorrect((c) => c + 1);
  };

  const next = () => {
    if (idx + 1 >= QUIZ.length) {
      setDone(true);
      onFinished(correct);
      const dur = Math.max(1, elapsedRef.current);
      if (token && correct > 0) recordM.mutate({ correct, durationSec: dur });
      return;
    }
    setIdx((i) => i + 1);
    setPicked(null);
  };

  if (!started) {
    return (
      <section className="rounded-3xl border border-line bg-surface p-4 text-center shadow-sm">
        <ListChecks className="mx-auto h-8 w-8 text-accent" />
        <h2 className="mt-2 font-display text-base font-bold text-ink">{L(lang, "الاختبار الختامي", "The Final Quiz")}</h2>
        <p className="mt-1 text-sm leading-relaxed text-dim">
          {L(lang, "٦ أسئلة من كل اللي اتعلمته هنا — وكل إجابة صحيحة بنقطتين حقيقيتين على حسابك.", "6 questions from everything you learned here — and every correct answer earns 2 real points on your account.")}
        </p>
        <button type="button" onClick={() => { elapsedRef.current = 0; setStarted(true); }}
          className="mt-3 min-h-12 w-full rounded-2xl bg-accent px-4 font-display font-bold text-white">
          {L(lang, "ابدأ الاختبار", "Start the quiz")}
        </button>
      </section>
    );
  }

  if (done) {
    return (
      <section className="rounded-3xl border border-line bg-surface p-4 text-center shadow-sm">
        <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
        <p className="mt-2 font-display text-lg font-bold text-ink">
          {L(lang, `جبت ${fmtNum(lang, correct)} من ${fmtNum(lang, QUIZ.length)}`, `You scored ${correct} of ${QUIZ.length}`)}
        </p>
        <p className="mt-1 text-sm text-dim" role="status">
          {token
            ? awarded !== null
              ? awarded > 0
                ? L(lang, `كسبت ${fmtNum(lang, awarded)} نقطة انضافت لنقاطك.`, `You earned ${awarded} points, added to your total.`)
                : L(lang, "الاختبار كان سريع أو مفيش إجابات صح — مفيش نقاط المرة دي.", "The quiz was too quick or had no correct answers — no points this time.")
              : L(lang, "بنحفظ نتيجتك…", "Saving your result…")
            : L(lang, "سجّل دخولك عشان الإجابات الصحيحة تتحول لنقاط.", "Sign in so correct answers turn into points.")}
        </p>
        <button type="button" onClick={() => {
          setStarted(false); setIdx(0); setPicked(null); setCorrect(0); setDone(false); setAwarded(null);
        }}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-line px-4 font-display font-bold text-ink">
          <RotateCcw className="h-5 w-5" /> {L(lang, "العب الاختبار تاني", "Play the quiz again")}
        </button>
      </section>
    );
  }
  if (!current) return null;

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <ListChecks className="h-5 w-5 text-accent" />
        {L(lang, "الاختبار الختامي", "The Final Quiz")}
        <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, idx + 1)}/{fmtNum(lang, QUIZ.length)}</span>
      </h2>
      <div key={idx} className="pop-in mt-3">
        <p className="font-display text-base font-bold leading-relaxed text-ink">{L(lang, current.qAr, current.qEn)}</p>
        <div className="mt-3 flex flex-col gap-2">
          {(lang === "ar" ? current.optionsAr : current.optionsEn).map((opt, i) => {
            const isPicked = picked === i;
            const isAnswer = current.answer === i;
            const revealed = picked !== null;
            return (
              <button key={i} type="button" disabled={revealed} onClick={() => pick(i)} aria-label={opt} dir={/^[A-Za-z0-9]/.test(opt) ? "ltr" : undefined}
                className="min-h-12 rounded-xl border-2 px-3 py-2 text-start font-display text-sm font-bold transition"
                style={{
                  borderColor: revealed && isAnswer ? "var(--good)" : isPicked ? "var(--bad)" : "var(--border)",
                  background: revealed && isAnswer ? "var(--good-soft)" : isPicked ? "var(--bad-soft)" : "var(--bg)",
                  color: "var(--text)",
                }}>
                <span className="flex items-center gap-2">
                  {revealed && isAnswer && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
                  {isPicked && !isAnswer && <X className="h-4 w-4 shrink-0" style={{ color: "var(--bad)" }} />}
                  {opt}
                </span>
              </button>
            );
          })}
        </div>
        {picked !== null && (
          <div className="pop-in mt-3">
            <p className="text-sm leading-relaxed text-dim" role="status">{L(lang, current.whyAr, current.whyEn)}</p>
            <button type="button" onClick={next} className="mt-3 min-h-12 w-full rounded-2xl bg-accent px-4 font-display font-bold text-white">
              {idx + 1 >= QUIZ.length ? L(lang, "النتيجة", "See the result") : L(lang, "السؤال اللي بعده", "Next question")}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// The screen
// ------------------------------------------------------------------
export function ProjectileLabScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<ProjectileStore>(() => loadStore());
  const [angle, setAngle] = useState(45);
  const [speed, setSpeed] = useState(28);
  const [worldId, setWorldId] = useState("earth");
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [flying, setFlying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [lastResult, setLastResult] = useState<{ hit: boolean; closest: number; key: number } | null>(null);
  const [openCard, setOpenCard] = useState<string | null>(null);
  const rafRef = useRef<number | null>(null);

  const world = WORLDS.find((w) => w.id === worldId) ?? WORLDS[0]!;
  const g = challengeId ? 9.8 : world.g;
  const challenge = CHALLENGES.find((c) => c.id === challengeId) ?? null;

  const update = (patch: Partial<ProjectileStore>) => {
    setStore((prev) => {
      const next = { ...prev, ...patch };
      next.sharpshooter =
        next.challengesDone.length >= CHALLENGES.length &&
        next.cardsRead.length >= CARDS.length &&
        next.quizBest >= 5;
      saveStore(next);
      return next;
    });
  };

  useEffect(() => () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
  }, []);

  const fire = () => {
    if (flying) return;
    const { T } = trajectory(speed, angle, g);
    const durationMs = Math.min(3400, Math.max(1100, T * 420));
    const startedAt = performance.now();
    setFlying(true);
    setProgress(0);
    setLastResult(null);
    update({ shots: store.shots + 1 });
    const step = (now: number) => {
      const p = Math.min(1, (now - startedAt) / durationMs);
      setProgress(p);
      if (p < 1) {
        rafRef.current = requestAnimationFrame(step);
        return;
      }
      setFlying(false);
      if (challenge) {
        const closest = closestApproach(speed, angle, g, challenge.dist, challenge.platH + 1.6);
        const hit = closest <= TARGET_R;
        setLastResult({ hit, closest, key: Date.now() });
        if (hit) {
          update({
            hits: store.hits + 1,
            challengesDone: store.challengesDone.includes(challenge.id)
              ? store.challengesDone
              : [...store.challengesDone, challenge.id],
          });
        }
      } else {
        setLastResult({ hit: true, closest: 0, key: Date.now() });
      }
    };
    rafRef.current = requestAnimationFrame(step);
  };

  const milestones = [
    store.challengesDone.length >= CHALLENGES.length,
    store.cardsRead.length >= CARDS.length,
    store.quizBest >= 5,
  ];
  const progressPct = Math.round((milestones.filter(Boolean).length / milestones.length) * 100);

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Crosshair className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "محاكاة حركة المقذوفات", "Projectile Motion Simulation")}</span>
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
            {L(lang, "مدفعك جاهز والمعادلات حقيقية: ظبط زاوية القذف وسرعته وشاهد الكرة ترسم القطع المكافئ الحقيقي — بالمدى وأقصى ارتفاع وزمن تحليق محسوبين من قوانين المقذوفات نفسها. في اللعب الحر جرّب جاذبية القمر والمريخ، وفي التحديات ستة أهداف (اتنين فوق أبراج) مستنية إصابتك. خلّص المحطات التلات واكسب شارة «قنّاص المقذوفات».",
              "Your cannon is ready and the equations are real: set the launch angle and speed and watch the ball draw the true parabola — with the range, peak height and flight time computed from the laws of projectile motion themselves. In free play, try the Moon's and Mars' gravity; in the challenges, six targets (two on towers) are waiting for your shot. Finish all three stations to earn the “Sharpshooter” badge.")}
          </p>
          <div className="mt-3">
            <div className="flex items-center justify-between gap-2 text-sm font-bold">
              <span className="flex items-center gap-1.5 text-ink">
                {store.sharpshooter
                  ? <><BadgeCheck className="h-5 w-5" style={{ color: "var(--gold)" }} /> {L(lang, "شارة قنّاص المقذوفات — كسبتها!", "Sharpshooter badge — earned!")}</>
                  : <><Crosshair className="h-5 w-5 text-accent" /> {L(lang, "طريقك لشارة قنّاص المقذوفات", "Your road to the Sharpshooter badge")}</>}
              </span>
              <span className="text-dim">{fmtNum(lang, progressPct)}٪</span>
            </div>
            <div className="mt-1.5 h-3 rounded-full" style={{ background: "var(--surface-2)" }} role="progressbar"
              aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}
              aria-label={L(lang, "تقدم شارة قنّاص المقذوفات", "Sharpshooter badge progress")}>
              <div className="h-3 rounded-full transition-all duration-500" style={{ width: `${progressPct}%`, background: store.sharpshooter ? "var(--gold)" : "var(--accent)" }} />
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-dim">
              {L(lang, `الأهداف المصابة: ${fmtNum(lang, store.challengesDone.length)}/${fmtNum(lang, CHALLENGES.length)} · بطاقات التعلّم: ${fmtNum(lang, store.cardsRead.length)}/${fmtNum(lang, CARDS.length)} · أحسن اختبار: ${fmtNum(lang, store.quizBest)}/${fmtNum(lang, QUIZ.length)} (الشارة عند ٥ أو أكثر) · قذفاتك: ${fmtNum(lang, store.shots)} وإصاباتك: ${fmtNum(lang, store.hits)}`,
                `Targets hit: ${store.challengesDone.length}/${CHALLENGES.length} · learn cards: ${store.cardsRead.length}/${CARDS.length} · best quiz: ${store.quizBest}/${QUIZ.length} (the badge needs 5 or more) · your shots: ${store.shots}, hits: ${store.hits}`)}
            </p>
          </div>
        </section>

        {/* The firing range */}
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Target className="h-5 w-5 text-accent" />
            {challenge
              ? L(lang, `التحدي: ${challenge.nameAr}`, `Challenge: ${challenge.nameEn}`)
              : L(lang, "ميدان الرمي — لعب حر", "The Firing Range — Free Play")}
            {challenge && (
              <button type="button" onClick={() => { setChallengeId(null); setLastResult(null); setProgress(0); }}
                className="ms-auto flex items-center gap-1 rounded-full border border-line px-3 py-1 text-xs font-bold text-ink">
                <X className="h-3.5 w-3.5" /> {L(lang, "إنهاء التحدي", "End challenge")}
              </button>
            )}
          </h2>
          {challenge && (
            <p className="mt-1.5 text-sm leading-relaxed text-dim">
              {challenge.platH > 0
                ? L(lang, `الهدف على برج ارتفاعه ${fmtNum(lang, challenge.platH)} متر عند مسافة ${fmtNum(lang, challenge.dist)} متر (جاذبية الأرض). مرّر الكرة من داخل الحلقة الحمراء.`, `The target is on a ${challenge.platH} m tower at ${challenge.dist} m (Earth gravity). Pass the ball through the red ring.`)
                : L(lang, `الهدف على الأرض عند مسافة ${fmtNum(lang, challenge.dist)} متر (جاذبية الأرض). مرّر الكرة من داخل الحلقة الحمراء.`, `The target is on the ground at ${challenge.dist} m (Earth gravity). Pass the ball through the red ring.`)}
            </p>
          )}

          <div className="mt-3">
            <FiringRange lang={lang} angle={angle} speed={speed} g={g} challenge={challenge}
              flying={flying} progress={progress} onFire={fire} lastResult={lastResult} />
          </div>

          {/* controls */}
          <div className="mt-4 flex flex-col gap-3">
            <div>
              <label htmlFor="proj-angle" className="flex items-center justify-between text-sm font-bold text-ink">
                <span>{L(lang, "زاوية القذف", "Launch angle")}</span>
                <span className="text-accent">{fmtNum(lang, angle)}°</span>
              </label>
              <input id="proj-angle" type="range" min={10} max={80} step={1} value={angle} disabled={flying}
                onChange={(e) => { setAngle(Number(e.target.value)); setProgress(0); setLastResult(null); }}
                className="mt-1 w-full accent-[var(--accent)]" aria-label={L(lang, "زاوية القذف بالدرجات", "Launch angle in degrees")} />
            </div>
            <div>
              <label htmlFor="proj-speed" className="flex items-center justify-between text-sm font-bold text-ink">
                <span>{L(lang, "سرعة القذف", "Launch speed")}</span>
                <span className="text-accent">{fmtNum(lang, speed)} {L(lang, "م/ث", "m/s")}</span>
              </label>
              <input id="proj-speed" type="range" min={10} max={60} step={1} value={speed} disabled={flying}
                onChange={(e) => { setSpeed(Number(e.target.value)); setProgress(0); setLastResult(null); }}
                className="mt-1 w-full accent-[var(--accent)]" aria-label={L(lang, "سرعة القذف بالمتر في الثانية", "Launch speed in metres per second")} />
            </div>
            {!challenge && (
              <div>
                <p className="text-sm font-bold text-ink">{L(lang, "الجاذبية", "Gravity")}</p>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {WORLDS.map((w) => (
                    <button key={w.id} type="button" disabled={flying} aria-pressed={worldId === w.id}
                      onClick={() => { setWorldId(w.id); setProgress(0); setLastResult(null); }}
                      className="min-h-11 rounded-xl border-2 px-2 py-1.5 font-display text-sm font-bold transition disabled:opacity-60"
                      style={{
                        borderColor: worldId === w.id ? "var(--accent)" : "var(--border)",
                        background: worldId === w.id ? "var(--accent-soft)" : "var(--bg)",
                        color: "var(--text)",
                      }}>
                      {L(lang, w.nameAr, w.nameEn)}
                      <span className="block text-xs font-bold text-dim">{fmt1(lang, w.g)} {L(lang, "م/ث²", "m/s²")}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {challenge && (
              <p className="flex items-start gap-1.5 rounded-xl px-3 py-2 text-sm leading-relaxed text-dim" style={{ background: "var(--gold-soft)" }}>
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} />
                {L(lang, `تلميح: ${challenge.hintAr}`, `Hint: ${challenge.hintEn}`)}
              </p>
            )}
          </div>
        </section>

        {/* Challenges */}
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Crosshair className="h-5 w-5 text-accent" />
            {L(lang, "تحديات الأهداف الستة", "The Six Target Challenges")}
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {CHALLENGES.map((c) => {
              const done = store.challengesDone.includes(c.id);
              const active = challengeId === c.id;
              return (
                <button key={c.id} type="button" aria-pressed={active}
                  onClick={() => { setChallengeId(active ? null : c.id); setProgress(0); setLastResult(null); }}
                  className="flex min-h-12 items-center gap-2.5 rounded-2xl border-2 px-3.5 py-2.5 text-start transition"
                  style={{
                    borderColor: active ? "var(--accent)" : "var(--border)",
                    background: active ? "var(--accent-soft)" : "var(--bg)",
                  }}>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accentsoft text-accent">
                    <Target className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-sm font-bold text-ink">{L(lang, c.nameAr, c.nameEn)}</span>
                    <span className="block text-xs text-dim">
                      {c.platH > 0
                        ? L(lang, `${fmtNum(lang, c.dist)} متر — برج ${fmtNum(lang, c.platH)} متر`, `${c.dist} m — ${c.platH} m tower`)
                        : L(lang, `${fmtNum(lang, c.dist)} متر — على الأرض`, `${c.dist} m — on the ground`)}
                    </span>
                  </span>
                  {done && <Check className="h-5 w-5 shrink-0" style={{ color: "var(--good)" }} aria-label={L(lang, "اتصاب", "Hit")} />}
                </button>
              );
            })}
          </div>
        </section>

        {/* Learn cards */}
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <BookOpen className="h-5 w-5 text-accent" />
            {L(lang, "بطاقات تعلّم المقذوفات", "Projectile Learn Cards")}
          </h2>
          <div className="mt-3 flex flex-col gap-2.5">
            {CARDS.map((card) => {
              const open = openCard === card.id;
              const read = store.cardsRead.includes(card.id);
              const Icon = card.icon;
              return (
                <article key={card.id} className="rounded-2xl border border-line bg-bg">
                  <button type="button" onClick={() => {
                    setOpenCard(open ? null : card.id);
                    if (!read) update({ cardsRead: [...store.cardsRead, card.id] });
                  }}
                    aria-expanded={open}
                    className="flex min-h-12 w-full items-center gap-2.5 px-3.5 py-2.5 text-start">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accentsoft text-accent">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1 font-display text-sm font-bold text-ink">{L(lang, card.titleAr, card.titleEn)}</span>
                    {read && <Check className="h-5 w-5 shrink-0" style={{ color: "var(--good)" }} aria-label={L(lang, "اتقرأت", "Read")} />}
                    {open ? <ChevronLeft className="h-5 w-5 shrink-0 rotate-90 text-dim" /> : <ChevronLeft className="h-5 w-5 shrink-0 -rotate-90 text-dim" />}
                  </button>
                  {open && (
                    <div className="pop-in px-3.5 pb-3.5">
                      <p className="text-sm leading-relaxed text-ink">{L(lang, card.bodyAr, card.bodyEn)}</p>
                      <p className="mt-2 flex items-start gap-1.5 rounded-xl px-3 py-2 text-sm font-bold leading-relaxed"
                        style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                        <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
                        {L(lang, card.ruleAr, card.ruleEn)}
                      </p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        <FinalQuiz lang={lang} token={token} onFinished={(correct) => update({ quizBest: Math.max(store.quizBest, correct) })} />
      </div>
    </main>
  );
}
