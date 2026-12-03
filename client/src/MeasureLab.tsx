// مختبر القياس والأدوات — the measurement & tools lab.
//
// Five hands-on measuring benches in one screen, one per tool a
// student meets in the maths/science curriculum:
//
//  1) The ruler (المسطرة) — real objects drawn to scale on a
//     centimetre ruler; the student slides a measuring marker to
//     the object's end and reads its length, then sees the same
//     length in millimetres and metres.
//  2) The protractor (المنقلة) — an angle drawn on a real
//     semicircular protractor; the student steers the moving ray,
//     reads the degrees off the scale and classifies the angle
//     (acute / right / obtuse / straight), with a golden-angle
//     challenge whose readout stays hidden until they commit.
//  3) The balance (الميزان) — a beam balance: a real object sits
//     on the left pan and the student stacks gram weights on the
//     right pan until the beam levels; the tilt is computed from
//     the true mass difference, and grams/kilograms convert live.
//  4) The thermometer (الترمومتر) — a mercury column the student
//     drives from −10° to 110°, with the curriculum landmarks
//     (water freezes 0°, body 37°, water boils 100°) as tappable
//     stops, a Celsius↔Fahrenheit readout and set-the-scene
//     challenges.
//  5) The clock (الساعة) — an analogue clock whose hands the
//     student sets with hour/minute steppers; the digital readout
//     and the spoken-style Arabic time phrase («الرابعة والربع»)
//     follow live, with a set-the-time challenge.
//
// A units board (length / mass / capacity / time conversion
// ladders) and a 6-question quiz close the screen. Everything is
// computed locally from the real measurement facts; the score and
// best are kept on the device, like the other labs.

import { useMemo, useState } from "react";
import {
  Check, ChevronLeft, ChevronRight, Clock3, Compass, Lightbulb, Moon,
  RotateCcw, Ruler, Scale, Sun, Target, Thermometer, Trophy, X,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

type StationId = "ruler" | "angle" | "balance" | "thermo" | "clock";

const STATIONS: Array<{ id: StationId; icon: typeof Ruler; ar: string; en: string }> = [
  { id: "ruler", icon: Ruler, ar: "المسطرة — الطول", en: "Ruler — Length" },
  { id: "angle", icon: Compass, ar: "المنقلة — الزوايا", en: "Protractor — Angles" },
  { id: "balance", icon: Scale, ar: "الميزان — الكتلة", en: "Balance — Mass" },
  { id: "thermo", icon: Thermometer, ar: "الترمومتر — الحرارة", en: "Thermometer — Heat" },
  { id: "clock", icon: Clock3, ar: "الساعة — الوقت", en: "Clock — Time" },
];

const BEST_KEY = "emtehanak-measurelab-best-v1";
function loadBest(): number {
  try {
    const n = Number(localStorage.getItem(BEST_KEY) ?? 0);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch { return 0; }
}
function saveBest(n: number) {
  try { localStorage.setItem(BEST_KEY, String(n)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// 1) Ruler objects — true lengths in centimetres, drawn to scale.
// ------------------------------------------------------------------
interface RulerObject { nameAr: string; nameEn: string; cm: number; color: string }
const RULER_OBJECTS: RulerObject[] = [
  { nameAr: "مشبك ورق", nameEn: "A paper clip", cm: 3, color: "#8a94a6" },
  { nameAr: "مفتاح", nameEn: "A key", cm: 6, color: "#c9a227" },
  { nameAr: "قلم تلوين", nameEn: "A crayon", cm: 9, color: "#d1603d" },
  { nameAr: "قلم رصاص", nameEn: "A pencil", cm: 14, color: "#e0a83a" },
  { nameAr: "ملعقة", nameEn: "A spoon", cm: 16, color: "#7d8fa3" },
  { nameAr: "فرشاة أسنان", nameEn: "A toothbrush", cm: 19, color: "#3f7fbf" },
  { nameAr: "كتاب", nameEn: "A book", cm: 24, color: "#0e6b5c" },
];

// ------------------------------------------------------------------
// 3) Balance items & weights — true masses in grams.
// ------------------------------------------------------------------
interface BalanceItem { nameAr: string; nameEn: string; grams: number }
const BALANCE_ITEMS: BalanceItem[] = [
  { nameAr: "مقص", nameEn: "Scissors", grams: 50 },
  { nameAr: "تفاحة", nameEn: "An apple", grams: 200 },
  { nameAr: "علبة ألوان", nameEn: "A paint box", grams: 300 },
  { nameAr: "زجاجة ماء صغيرة", nameEn: "A small water bottle", grams: 350 },
  { nameAr: "كتاب مدرسي", nameEn: "A school book", grams: 500 },
  { nameAr: "حقيبة أقلام ممتلئة", nameEn: "A full pencil case", grams: 650 },
];
const WEIGHTS = [500, 200, 100, 100, 50, 20, 10, 5];

// ------------------------------------------------------------------
// 4) Thermometer landmarks.
// ------------------------------------------------------------------
interface ThermoStop { temp: number; nameAr: string; nameEn: string }
const THERMO_STOPS: ThermoStop[] = [
  { temp: 0, nameAr: "تجمّد الماء", nameEn: "Water freezes" },
  { temp: 10, nameAr: "يوم شتوي بارد", nameEn: "A cold winter day" },
  { temp: 24, nameAr: "حرارة غرفة مريحة", nameEn: "A comfy room" },
  { temp: 37, nameAr: "حرارة جسم الإنسان", nameEn: "Human body" },
  { temp: 42, nameAr: "ماء استحمام دافئ", nameEn: "Warm bath water" },
  { temp: 100, nameAr: "غليان الماء", nameEn: "Water boils" },
];
const THERMO_CHALLENGES: ThermoStop[] = [
  { temp: 37, nameAr: "حرارة جسم الإنسان السليم", nameEn: "a healthy human body's temperature" },
  { temp: 0, nameAr: "نقطة تجمّد الماء", nameEn: "the freezing point of water" },
  { temp: 100, nameAr: "نقطة غليان الماء", nameEn: "the boiling point of water" },
  { temp: 24, nameAr: "حرارة غرفة مريحة", nameEn: "a comfortable room temperature" },
];

// ------------------------------------------------------------------
// 5) Clock — spoken-style time phrases.
// ------------------------------------------------------------------
const HOUR_WORDS_AR = ["الثانية عشرة", "الواحدة", "الثانية", "الثالثة", "الرابعة", "الخامسة", "السادسة", "السابعة", "الثامنة", "التاسعة", "العاشرة", "الحادية عشرة"];
function timePhraseAr(hour24: number, minute: number): string {
  const h = hour24 % 12;
  const word = HOUR_WORDS_AR[h] ?? "";
  const next = HOUR_WORDS_AR[(h + 1) % 12] ?? "";
  if (minute === 0) return `الساعة ${word} تمامًا`;
  if (minute === 15) return `الساعة ${word} والربع`;
  if (minute === 30) return `الساعة ${word} والنصف`;
  if (minute === 45) return `الساعة ${next} إلا الربع`;
  if (minute < 30) return `الساعة ${word} و${minute} دقيقة`;
  return `الساعة ${next} إلا ${60 - minute} دقيقة`;
}
const CLOCK_CHALLENGES: Array<{ h: number; m: number }> = [
  { h: 3, m: 30 }, { h: 7, m: 15 }, { h: 10, m: 45 }, { h: 5, m: 0 }, { h: 8, m: 20 }, { h: 12, m: 40 },
];

// ------------------------------------------------------------------
// Quiz
// ------------------------------------------------------------------
interface QuizQ { qAr: string; qEn: string; optsAr: string[]; optsEn: string[]; answer: number; whyAr: string; whyEn: string }
const QUIZ: QuizQ[] = [
  {
    qAr: "المتر الواحد فيه كام سنتيمتر؟", qEn: "How many centimetres are in one metre?",
    optsAr: ["١٠ سم", "٥٠ سم", "١٠٠ سم", "١٠٠٠ سم"], optsEn: ["10 cm", "50 cm", "100 cm", "1,000 cm"],
    answer: 2,
    whyAr: "المتر = ١٠٠ سنتيمتر بالضبط، والسنتيمتر = ١٠ ملليمترات — عشان كده المتر = ١٠٠٠ ملليمتر.",
    whyEn: "One metre is exactly 100 centimetres, and a centimetre is 10 millimetres — so a metre is 1,000 millimetres.",
  },
  {
    qAr: "الكيلوجرام الواحد فيه كام جرام؟", qEn: "How many grams are in one kilogram?",
    optsAr: ["١٠٠ جرام", "٥٠٠ جرام", "١٠٠٠ جرام", "١٠ جرامات"], optsEn: ["100 g", "500 g", "1,000 g", "10 g"],
    answer: 2,
    whyAr: "«كيلو» معناها ألف: الكيلوجرام = ١٠٠٠ جرام، والكيلومتر = ١٠٠٠ متر، واللتر = ١٠٠٠ ملليلتر.",
    whyEn: "“Kilo” means a thousand: a kilogram is 1,000 grams, a kilometre is 1,000 metres, and a litre is 1,000 millilitres.",
  },
  {
    qAr: "الزاوية القائمة قياسها…", qEn: "A right angle measures…",
    optsAr: ["٤٥ درجة", "٩٠ درجة", "١٨٠ درجة", "٣٦٠ درجة"], optsEn: ["45 degrees", "90 degrees", "180 degrees", "360 degrees"],
    answer: 1,
    whyAr: "الزاوية القائمة ٩٠ درجة — زي ركن الكتاب وركن الغرفة. أصغر منها حادة، وأكبر منها (لحد ١٨٠) منفرجة، و١٨٠ نفسها مستقيمة.",
    whyEn: "A right angle is 90 degrees — like the corner of a book or a room. Smaller is acute, bigger (up to 180) is obtuse, and 180 itself is a straight angle.",
  },
  {
    qAr: "الماء النقي بيغلي عند حرارة…", qEn: "Pure water boils at…",
    optsAr: ["٣٧ درجة مئوية", "٥٠ درجة مئوية", "٩٠ درجة مئوية", "١٠٠ درجة مئوية"], optsEn: ["37 °C", "50 °C", "90 °C", "100 °C"],
    answer: 3,
    whyAr: "على مقياس سيليزيوس: الماء يتجمد عند ٠° ويغلي عند ١٠٠° — وبينهما ١٠٠ درجة بالضبط، ومن هنا جاء اسم «المئوي».",
    whyEn: "On the Celsius scale water freezes at 0° and boils at 100° — exactly 100 degrees between them, which is where “centigrade” gets its name.",
  },
  {
    qAr: "الساعة الواحدة فيها كام دقيقة؟ وكام ثانية؟", qEn: "How many minutes — and seconds — are in one hour?",
    optsAr: ["١٠٠ دقيقة و١٠٠ ثانية", "٦٠ دقيقة و٣٦٠٠ ثانية", "٢٤ دقيقة و٦٠ ثانية", "٦٠ دقيقة و٦٠ ثانية"], optsEn: ["100 min and 100 s", "60 min and 3,600 s", "24 min and 60 s", "60 min and 60 s"],
    answer: 1,
    whyAr: "الساعة = ٦٠ دقيقة، والدقيقة = ٦٠ ثانية، فالساعة = ٦٠ × ٦٠ = ٣٦٠٠ ثانية. أما اليوم ففيه ٢٤ ساعة.",
    whyEn: "An hour is 60 minutes and a minute is 60 seconds, so an hour is 60 × 60 = 3,600 seconds. A day has 24 hours.",
  },
  {
    qAr: "عايز تقيس طول فصلِك الدراسي بدقة وبسرعة — أنسب أداة ووحدة هي…", qEn: "To measure your classroom's length accurately and quickly, the best tool and unit are…",
    optsAr: ["مسطرة ٣٠ سم والسنتيمتر", "شريط قياس والمتر", "ميزان والكيلوجرام", "منقلة والدرجة"], optsEn: ["A 30 cm ruler and centimetres", "A tape measure and metres", "A balance and kilograms", "A protractor and degrees"],
    answer: 1,
    whyAr: "القياس الصح يبدأ من اختيار الأداة المناسبة لحجم الشيء: الأشياء الصغيرة بالمسطرة والسنتيمتر، والمسافات الأكبر بشريط القياس والمتر، والزوايا بالمنقلة والدرجة، والكتلة بالميزان والجرام والكيلوجرام.",
    whyEn: "Good measuring starts with the right tool for the size of the thing: small objects with a ruler in centimetres, bigger distances with a tape in metres, angles with a protractor in degrees, and mass with a balance in grams and kilograms.",
  },
];

function angleKind(deg: number, lang: Lang): string {
  if (deg === 0) return L(lang, "لا زاوية — الخطان منطبقان", "No angle — the rays coincide");
  if (deg < 90) return L(lang, "زاوية حادة — أصغر من القائمة", "Acute — smaller than a right angle");
  if (deg === 90) return L(lang, "زاوية قائمة — زي ركن الكتاب", "Right angle — like a book's corner");
  if (deg < 180) return L(lang, "زاوية منفرجة — أكبر من القائمة", "Obtuse — bigger than a right angle");
  return L(lang, "زاوية مستقيمة — خط مستقيم", "Straight angle — a straight line");
}

export function MeasureLabScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [station, setStation] = useState<StationId>("ruler");
  const [score, setScore] = useState(0);
  const [best, setBest] = useState<number>(loadBest);
  const award = (pts: number) => {
    setScore((s) => {
      const next = s + pts;
      setBest((b) => {
        const nb = Math.max(b, next);
        if (nb !== b) saveBest(nb);
        return nb;
      });
      return next;
    });
  };

  // ---- ruler state ----
  const [rulerIdx, setRulerIdx] = useState(3);
  const [rulerGuess, setRulerGuess] = useState(10);
  const [rulerVerdict, setRulerVerdict] = useState<"none" | "win" | "miss">("none");
  const rulerObj = RULER_OBJECTS[rulerIdx] ?? RULER_OBJECTS[0]!;
  const rulerCheck = () => {
    if (Math.abs(rulerGuess - rulerObj.cm) <= 0.5) { setRulerVerdict("win"); award(20); }
    else setRulerVerdict("miss");
  };
  const rulerNext = () => {
    setRulerIdx((i) => (i + 1) % RULER_OBJECTS.length);
    setRulerGuess(10);
    setRulerVerdict("none");
  };

  // ---- protractor state ----
  const [angle, setAngle] = useState(50);
  const [angleTarget, setAngleTarget] = useState<number | null>(null);
  const [angleVerdict, setAngleVerdict] = useState<"none" | "win" | "miss">("none");
  const angleTargets = [35, 65, 90, 120, 150, 45, 105];
  const [angleTargetIdx, setAngleTargetIdx] = useState(0);
  const newAngleTarget = () => {
    const next = (angleTargetIdx + 1) % angleTargets.length;
    setAngleTargetIdx(next);
    setAngleTarget(angleTargets[next] ?? 65);
    setAngleVerdict("none");
  };
  const angleCheck = () => {
    if (angleTarget === null) return;
    if (Math.abs(angle - angleTarget) <= 3) { setAngleVerdict("win"); award(25); }
    else setAngleVerdict("miss");
  };

  // ---- balance state ----
  const [balIdx, setBalIdx] = useState(1);
  const [placed, setPlaced] = useState<number[]>([]); // indices into WEIGHTS
  const balItem = BALANCE_ITEMS[balIdx] ?? BALANCE_ITEMS[0]!;
  const placedSum = placed.reduce((n, wi) => n + (WEIGHTS[wi] ?? 0), 0);
  const balDiff = balItem.grams - placedSum;
  const balTilt = Math.max(-14, Math.min(14, balDiff / 25));
  const [balDone, setBalDone] = useState(false);
  const toggleWeight = (wi: number) => {
    if (balDone) return;
    setPlaced((p) => {
      const next = p.includes(wi) ? p.filter((x) => x !== wi) : [...p, wi];
      const sum = next.reduce((n, x) => n + (WEIGHTS[x] ?? 0), 0);
      if (sum === balItem.grams) { setBalDone(true); award(30); }
      return next;
    });
  };
  const balNext = () => {
    setBalIdx((i) => (i + 1) % BALANCE_ITEMS.length);
    setPlaced([]);
    setBalDone(false);
  };

  // ---- thermometer state ----
  const [temp, setTemp] = useState(24);
  const [thermoTarget, setThermoTarget] = useState<ThermoStop | null>(null);
  const [thermoVerdict, setThermoVerdict] = useState<"none" | "win" | "miss">("none");
  const [thermoIdx, setThermoIdx] = useState(0);
  const newThermoTarget = () => {
    const next = (thermoIdx + 1) % THERMO_CHALLENGES.length;
    setThermoIdx(next);
    setThermoTarget(THERMO_CHALLENGES[next] ?? null);
    setThermoVerdict("none");
  };
  const thermoCheck = () => {
    if (!thermoTarget) return;
    if (Math.abs(temp - thermoTarget.temp) <= 1) { setThermoVerdict("win"); award(20); }
    else setThermoVerdict("miss");
  };

  // ---- clock state ----
  const [clockH, setClockH] = useState(10);
  const [clockM, setClockM] = useState(10);
  const [clockTarget, setClockTarget] = useState<{ h: number; m: number } | null>(null);
  const [clockVerdict, setClockVerdict] = useState<"none" | "win" | "miss">("none");
  const [clockIdx, setClockIdx] = useState(0);
  const newClockTarget = () => {
    const next = (clockIdx + 1) % CLOCK_CHALLENGES.length;
    setClockIdx(next);
    setClockTarget(CLOCK_CHALLENGES[next] ?? null);
    setClockVerdict("none");
  };
  const clockCheck = () => {
    if (!clockTarget) return;
    if (clockH % 12 === clockTarget.h % 12 && clockM === clockTarget.m) { setClockVerdict("win"); award(25); }
    else setClockVerdict("miss");
  };
  const hourAngle = ((clockH % 12) + clockM / 60) * 30;
  const minAngle = clockM * 6;

  // ---- quiz state ----
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPicked, setQuizPicked] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);
  const quizQ = QUIZ[quizIdx] ?? QUIZ[0]!;
  const pickAnswer = (i: number) => {
    if (quizPicked !== null) return;
    setQuizPicked(i);
    if (i === quizQ.answer) setQuizScore((s) => s + 1);
  };
  const nextQuiz = () => {
    if (quizIdx + 1 >= QUIZ.length) setQuizDone(true);
    else { setQuizIdx(quizIdx + 1); setQuizPicked(null); }
  };
  const restartQuiz = () => { setQuizIdx(0); setQuizPicked(null); setQuizScore(0); setQuizDone(false); };

  // Ruler SVG geometry: 30 cm across 600 units, 20 units per cm.
  const rulerTicks = useMemo(() => Array.from({ length: 301 }, (_, i) => i / 10), []);

  // Protractor ticks every 10°.
  const protractorTicks = useMemo(() => {
    const cx = 180, cy = 190, r1 = 130, r2 = 150;
    return Array.from({ length: 19 }, (_, i) => {
      const deg = i * 10;
      const rad = (deg * Math.PI) / 180;
      return {
        deg,
        x1: cx - r1 * Math.cos(rad), y1: cy - r1 * Math.sin(rad),
        x2: cx - r2 * Math.cos(rad), y2: cy - r2 * Math.sin(rad),
        tx: cx - (r1 - 18) * Math.cos(rad), ty: cy - (r1 - 18) * Math.sin(rad) + 3,
      };
    });
  }, []);
  const angleRad = (angle * Math.PI) / 180;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Ruler className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "مختبر القياس والأدوات", "Measurement & Tools Lab")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <p className="mb-3 text-sm leading-relaxed text-dim">
        {L(lang,
          "القياس هو لغة العلم: كل تجربة تبدأ بسؤال «كام؟». هنا خمس أدوات حقيقية بين إيديك — مسطرة ومنقلة وميزان وترمومتر وساعة — قيس بيهم أشياء حقيقية بنفسك، واتعلم وحدات كل قياس وتحويلاتها وانت بتلعب.",
          "Measurement is the language of science: every experiment starts with the question “how much?”. Here are five real tools in your hands — a ruler, a protractor, a balance, a thermometer and a clock — measure real things yourself, and learn each unit and its conversions as you play.")}
      </p>

      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs font-bold">
        <span className="rounded-full bg-accentsoft px-3 py-1.5 text-accent">
          {L(lang, `نقاط المختبر: ${score}`, `Lab points: ${score}`)}
        </span>
        {best > 0 && (
          <span className="flex items-center gap-1 rounded-full bg-goldsoft px-3 py-1.5 text-gold">
            <Trophy className="h-3.5 w-3.5" />
            {L(lang, `أفضل نتيجة: ${best}`, `Best: ${best}`)}
          </span>
        )}
      </div>

      {/* ---------- station tabs ---------- */}
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3" role="tablist"
        aria-label={L(lang, "محطات القياس", "Measuring stations")}>
        {STATIONS.map((s) => {
          const on = station === s.id;
          return (
            <button key={s.id} type="button" role="tab" aria-selected={on}
              onClick={() => setStation(s.id)}
              className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-start text-sm font-bold transition ${
                on ? "border-accent bg-accentsoft text-accent" : "border-line bg-surface text-ink"}`}>
              <s.icon className="h-4.5 w-4.5 shrink-0" />
              <span className="leading-tight">{lang === "ar" ? s.ar : s.en}</span>
            </button>
          );
        })}
      </div>

      {/* ================= RULER ================= */}
      {station === "ruler" && (
        <section aria-label={L(lang, "محطة المسطرة", "The ruler station")}
          className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Ruler className="h-5 w-5 text-accent" />
            {L(lang, "قيس طول الشيء بالمسطرة", "Measure the object's length")}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-dim">
            {L(lang,
              "الشيء مرسوم بمقاسه الحقيقي على المسطرة ويبدأ من الصفر دائمًا — دي أول قاعدة في القياس الصح. حرّك علامة القياس لحد آخر الشيء بالضبط، واقرأ الرقم، وبعدين اتحقق.",
              "The object is drawn at its true size on the ruler and always starts at zero — the first rule of honest measuring. Slide the measuring marker to the object's very end, read the number, then check.")}
          </p>

          <div dir="ltr" className="mt-4 overflow-hidden rounded-2xl border border-line bg-surface2 px-2 py-3">
            <svg viewBox="0 0 640 120" className="block w-full" role="img"
              aria-label={L(lang, `${rulerObj.nameAr} على مسطرة من صفر إلى ٣٠ سنتيمترًا`, `${rulerObj.nameEn} on a 0 to 30 centimetre ruler`)}>
              {/* the object, drawn to scale from zero */}
              <rect x={20} y={18} width={rulerObj.cm * 20} height={26} rx={8} fill={rulerObj.color} />
              <text x={20 + (rulerObj.cm * 20) / 2} y={36} textAnchor="middle" fontSize={12} fontWeight={800} fill="#ffffff">
                {lang === "ar" ? rulerObj.nameAr : rulerObj.nameEn}
              </text>
              {/* the student's marker */}
              <line x1={20 + rulerGuess * 20} y1={8} x2={20 + rulerGuess * 20} y2={104}
                stroke="var(--bad)" strokeWidth={2.4} strokeDasharray="5 4" />
              <circle cx={20 + rulerGuess * 20} cy={8} r={4.5} fill="var(--bad)" />
              {/* ruler body */}
              <rect x={10} y={58} width={620} height={46} rx={6} fill="var(--gold-soft)" stroke="var(--border)" />
              {rulerTicks.map((cm) => {
                const isCm = Number.isInteger(cm);
                const isHalf = !isCm && Number.isInteger(cm * 2);
                return (
                  <line key={cm} x1={20 + cm * 20} y1={58} x2={20 + cm * 20}
                    y2={58 + (isCm ? 18 : isHalf ? 12 : 7)}
                    stroke="var(--dim)" strokeWidth={isCm ? 1.4 : 0.8} />
                );
              })}
              {Array.from({ length: 31 }, (_, i) => (
                <text key={i} x={20 + i * 20} y={96} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="var(--dim)">{i}</text>
              ))}
            </svg>
          </div>

          <label className="mt-4 block">
            <span className="mb-1.5 flex items-center justify-between text-sm font-bold text-ink">
              <span>{L(lang, "علامة القياس عند…", "The measuring marker is at…")}</span>
              <span dir="ltr" className="text-accent">{rulerGuess.toFixed(1)} cm</span>
            </span>
            <input type="range" min={0} max={30} step={0.5} value={rulerGuess}
              onChange={(e) => { setRulerGuess(Number(e.target.value)); setRulerVerdict("none"); }}
              aria-label={L(lang, "حرّك علامة القياس على المسطرة", "Move the measuring marker along the ruler")}
              className="w-full accent-[var(--accent)]" />
          </label>

          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={rulerCheck}
              className="rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-white">
              {L(lang, "اتحقق من القياس", "Check my measurement")}
            </button>
            <button type="button" onClick={rulerNext}
              className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink">
              <RotateCcw className="h-4 w-4" />
              {L(lang, "شيء تاني", "Another object")}
            </button>
          </div>

          {rulerVerdict === "win" && (
            <div className="pop-in mt-3 rounded-2xl bg-goodsoft px-3.5 py-3 text-sm leading-relaxed text-good">
              <p className="font-bold">{L(lang, `قياس مضبوط! طول ${rulerObj.nameAr} = ${rulerObj.cm} سم بالضبط. +٢٠ نقطة`, `Spot on! ${rulerObj.nameEn} is exactly ${rulerObj.cm} cm long. +20 points`)}</p>
              <p className="mt-1" dir="ltr">
                {rulerObj.cm} cm = {rulerObj.cm * 10} mm = {(rulerObj.cm / 100).toFixed(2)} m
              </p>
            </div>
          )}
          {rulerVerdict === "miss" && (
            <p className="pop-in mt-3 rounded-2xl bg-badsoft px-3.5 py-2.5 text-sm font-bold text-bad">
              {rulerGuess < rulerObj.cm
                ? L(lang, "لسه بدري — الشيء أطول من علامتك، زوّد شوية.", "Not yet — the object is longer than your marker; go a bit further.")
                : L(lang, "عدّيت آخر الشيء — ارجع بعلامتك شوية.", "You passed the object's end — bring your marker back a little.")}
            </p>
          )}

          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            {RULER_OBJECTS.map((o, i) => (
              <button key={o.nameEn} type="button" onClick={() => { setRulerIdx(i); setRulerGuess(10); setRulerVerdict("none"); }}
                aria-pressed={i === rulerIdx}
                className={`rounded-2xl border px-2 py-2 text-xs font-bold transition ${
                  i === rulerIdx ? "border-accent bg-accentsoft text-accent" : "border-line bg-surface text-ink"}`}>
                {lang === "ar" ? o.nameAr : o.nameEn}
              </button>
            ))}
          </div>
          <p className="mt-3 flex items-start gap-1.5 rounded-2xl bg-accentsoft px-3 py-2 text-xs leading-relaxed text-accent">
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" />
            {L(lang, "قاعدة ذهبية: القياس يبدأ من صفر المسطرة مش من أولها — أول المسطرة قبل الصفر حتة فاضية لو قست منها هتغلط في كل مرة.",
              "Golden rule: measuring starts at the ruler's zero, not at its edge — the bit before zero is empty space, and measuring from it goes wrong every time.")}
          </p>
        </section>
      )}

      {/* ================= PROTRACTOR ================= */}
      {station === "angle" && (
        <section aria-label={L(lang, "محطة المنقلة", "The protractor station")}
          className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Compass className="h-5 w-5 text-accent" />
            {L(lang, "اصنع زاوية واقرأ قياسها بالمنقلة", "Build an angle and read it on the protractor")}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-dim">
            {L(lang,
              "المنقلة نصف دائرة متقسمة لـ١٨٠ درجة. رأس الزاوية على مركز المنقلة وضلعها الثابت على خط الصفر — والضلع المتحرك هو اللي بيقول القياس. حرّكه بالمنزلق وشاهد الرقم ونوع الزاوية.",
              "A protractor is a half-circle split into 180 degrees. The angle's vertex sits on the protractor's centre and its fixed ray on the zero line — the moving ray tells the measure. Steer it with the slider and watch the number and the angle's kind.")}
          </p>

          <div dir="ltr" className="mt-4 overflow-hidden rounded-2xl border border-line bg-surface2 px-2 py-2">
            <svg viewBox="0 0 360 205" className="block w-full" role="img"
              aria-label={L(lang, `زاوية قياسها ${angle} درجة على منقلة`, `An angle of ${angle} degrees on a protractor`)}>
              <path d="M 30 190 A 150 150 0 0 1 330 190 Z" fill="var(--surface)" stroke="var(--border)" strokeWidth={1.5} />
              {protractorTicks.map((tk) => (
                <g key={tk.deg}>
                  <line x1={tk.x1} y1={tk.y1} x2={tk.x2} y2={tk.y2} stroke="var(--dim)" strokeWidth={1.1} />
                  <text x={tk.tx} y={tk.ty} textAnchor="middle" fontSize={9.5} fontWeight={700} fill="var(--dim)">{tk.deg}</text>
                </g>
              ))}
              {/* fixed ray along zero */}
              <line x1={180} y1={190} x2={322} y2={190} stroke="var(--dim)" strokeWidth={3} strokeLinecap="round" />
              {/* moving ray */}
              <line x1={180} y1={190} x2={180 - 138 * Math.cos(angleRad)} y2={190 - 138 * Math.sin(angleRad)}
                stroke="var(--accent)" strokeWidth={4} strokeLinecap="round" />
              {/* arc */}
              <path d={`M ${180 - 52} 190 A 52 52 0 0 0 ${180 - 52 * Math.cos(angleRad)} ${190 - 52 * Math.sin(angleRad)}`}
                fill="none" stroke="var(--gold)" strokeWidth={2.4} />
              <circle cx={180} cy={190} r={5.5} fill="var(--gold)" stroke="var(--surface)" strokeWidth={1.5} />
              {angleTarget !== null && angleVerdict !== "win" && (
                <line x1={180} y1={190}
                  x2={180 - 138 * Math.cos((angleTarget * Math.PI) / 180)}
                  y2={190 - 138 * Math.sin((angleTarget * Math.PI) / 180)}
                  stroke="var(--gold)" strokeWidth={2.2} strokeDasharray="6 5" strokeLinecap="round" opacity={0.85} />
              )}
            </svg>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-surface2 px-3 py-2.5 text-center">
              <p className="text-[11px] font-bold text-dim">{L(lang, "قياس الزاوية", "The angle measures")}</p>
              <p className="mt-0.5 font-display text-xl font-black text-ink" dir="ltr">
                {angleTarget !== null && angleVerdict !== "win" ? "?°" : `${angle}°`}
              </p>
            </div>
            <div className="rounded-2xl bg-surface2 px-3 py-2.5 text-center">
              <p className="text-[11px] font-bold text-dim">{L(lang, "نوعها", "Its kind")}</p>
              <p className="mt-0.5 text-sm font-black leading-snug text-accent">
                {angleTarget !== null && angleVerdict !== "win" ? L(lang, "خمّن بنفسك!", "Guess it yourself!") : angleKind(angle, lang)}
              </p>
            </div>
          </div>

          <label className="mt-3 block">
            <span className="mb-1.5 block text-sm font-bold text-ink">
              {L(lang, "حرّك الضلع المتحرك", "Move the moving ray")}
            </span>
            <input type="range" min={0} max={180} step={1} value={angle}
              onChange={(e) => { setAngle(Number(e.target.value)); if (angleTarget !== null) setAngleVerdict("none"); }}
              aria-label={L(lang, "قياس الزاوية بالدرجات", "The angle in degrees")}
              className="w-full accent-[var(--accent)]" />
            <span className="mt-0.5 flex justify-between text-[11px] font-bold text-dim" dir="ltr">
              <span>0°</span><span>90°</span><span>180°</span>
            </span>
          </label>

          <div className="mt-2 flex flex-wrap gap-2">
            {[30, 45, 60, 90, 120, 150].map((d) => (
              <button key={d} type="button" onClick={() => setAngle(d)}
                className="rounded-full border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink" dir="ltr">
                {d}°
              </button>
            ))}
          </div>

          {/* golden-angle challenge */}
          <div className="mt-4 rounded-2xl border border-gold bg-goldsoft px-3.5 py-3">
            <p className="flex items-center gap-1.5 text-sm font-bold text-gold">
              <Target className="h-4.5 w-4.5" />
              {L(lang, "تحدي الزاوية الذهبية", "The golden-angle challenge")}
            </p>
            {angleTarget === null ? (
              <>
                <p className="mt-1 text-xs leading-relaxed text-ink">
                  {L(lang, "هنخفي قراءة المنقلة وهنرسم الزاوية الهدف بخط دهبي متقطع — مهمتك توصل ضلعك لها بالعين بس، من غير أرقام.", "We will hide the protractor reading and draw the target angle as a dashed golden ray — your job is to land your ray on it by eye alone, no numbers.")}
                </p>
                <button type="button" onClick={newAngleTarget}
                  className="mt-2 rounded-full bg-accent px-4 py-2 text-sm font-bold text-white">
                  {L(lang, "ابدأ التحدي", "Start the challenge")}
                </button>
              </>
            ) : angleVerdict === "win" ? (
              <div className="pop-in mt-1.5">
                <p className="text-sm font-bold text-good">
                  {L(lang, `عينك ميزان! الزاوية كانت ${angleTarget}° وانت جبت ${angle}° — فرق ${Math.abs(angle - angleTarget)}° بس. +٢٥ نقطة`, `What an eye! The angle was ${angleTarget}° and you landed on ${angle}° — only ${Math.abs(angle - angleTarget)}° off. +25 points`)}
                </p>
                <button type="button" onClick={newAngleTarget}
                  className="mt-2 rounded-full bg-accent px-4 py-2 text-sm font-bold text-white">
                  {L(lang, "زاوية جديدة", "A new angle")}
                </button>
              </div>
            ) : (
              <>
                <p className="mt-1 text-xs leading-relaxed text-ink">
                  {L(lang, `طابِق الضلع الأخضر مع الخط الدهبي المتقطع (${angleTarget}°)، وبعدين اتحقق.`, `Match the green ray to the dashed golden ray (${angleTarget}°), then check.`)}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" onClick={angleCheck}
                    className="rounded-full bg-accent px-4 py-2 text-sm font-bold text-white">
                    {L(lang, "اتحقق", "Check")}
                  </button>
                  <button type="button" onClick={newAngleTarget}
                    className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-bold text-ink">
                    {L(lang, "هدف آخر", "Another target")}
                  </button>
                </div>
                {angleVerdict === "miss" && (
                  <p className="pop-in mt-2 text-xs font-bold text-bad">
                    {angle < angleTarget
                      ? L(lang, "لسه الزاوية صغيرة — افتح الضلع أكتر.", "Still too small — open the ray wider.")
                      : L(lang, "الزاوية كبرت زيادة — ضيّق الضلع شوية.", "Too wide now — close the ray in a little.")}
                  </p>
                )}
              </>
            )}
          </div>
        </section>
      )}

      {/* ================= BALANCE ================= */}
      {station === "balance" && (
        <section aria-label={L(lang, "محطة الميزان", "The balance station")}
          className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Scale className="h-5 w-5 text-accent" />
            {L(lang, "وازِن الشيء بأثقال الجرام", "Balance the object with gram weights")}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-dim">
            {L(lang,
              "على الكفة الشمال قاعد «الشيء» وكتلته مجهولة. حط أثقالًا على الكفة اليمين لحد ما العارضة تستوي أفقيًا تمامًا — ساعتها مجموع أثقالك = كتلة الشيء بالضبط. الميزان بيتحرك قدامك مع كل ثقل.",
              "The object sits on the left pan with an unknown mass. Stack weights on the right pan until the beam sits perfectly level — then the sum of your weights equals the object's mass exactly. The beam moves in front of you with every weight.")}
          </p>

          <div dir="ltr" className="mt-4 overflow-hidden rounded-2xl border border-line bg-surface2 px-2 py-2">
            <svg viewBox="0 0 360 190" className="block w-full" role="img"
              aria-label={L(lang, `ميزان كفتين: ${balItem.nameAr} على كفة والأثقال على الكفة التانية`, `A beam balance: ${balItem.nameEn} on one pan and weights on the other`)}>
              {/* beam group rotates around the central pivot */}
              <g transform={`rotate(${balTilt} 180 62)`}>
                <line x1={52} y1={62} x2={308} y2={62} stroke="var(--dim)" strokeWidth={5} strokeLinecap="round" />
                {/* left pan */}
                <line x1={84} y1={62} x2={64} y2={98} stroke="var(--dim)" strokeWidth={2} />
                <line x1={84} y1={62} x2={104} y2={98} stroke="var(--dim)" strokeWidth={2} />
                <path d="M 48 98 A 36 14 0 0 0 120 98 Z" fill="var(--gold)" opacity={0.85} />
                <rect x={64} y={66} width={40} height={26} rx={6} fill="var(--accent)" />
                {/* right pan */}
                <line x1={276} y1={62} x2={256} y2={98} stroke="var(--dim)" strokeWidth={2} />
                <line x1={276} y1={62} x2={296} y2={98} stroke="var(--dim)" strokeWidth={2} />
                <path d="M 240 98 A 36 14 0 0 0 312 98 Z" fill="var(--gold)" opacity={0.85} />
                {placed.slice(0, 4).map((wi, i) => (
                  <rect key={wi} x={252 + (i % 2) * 26} y={70 + Math.floor(i / 2) * 13} width={24} height={12} rx={3}
                    fill="var(--dim)" stroke="var(--surface)" strokeWidth={1} />
                ))}
              </g>
              {/* pillar + base */}
              <line x1={180} y1={62} x2={180} y2={150} stroke="var(--dim)" strokeWidth={6} strokeLinecap="round" />
              <circle cx={180} cy={62} r={7} fill="var(--gold)" stroke="var(--surface)" strokeWidth={1.5} />
              <rect x={128} y={150} width={104} height={12} rx={6} fill="var(--dim)" />
              <text x={84} y={132} textAnchor="middle" fontSize={12} fontWeight={800} fill="var(--ink)">
                {lang === "ar" ? balItem.nameAr : balItem.nameEn}
              </text>
              <text x={276} y={132} textAnchor="middle" fontSize={12} fontWeight={800} fill="var(--ink)">
                {placedSum} g
              </text>
            </svg>
          </div>

          <p className={`mt-3 rounded-2xl px-3.5 py-2.5 text-center text-sm font-bold ${
            balDone ? "bg-goodsoft text-good" : "bg-surface2 text-ink"}`} role="status">
            {balDone
              ? L(lang, `توازن تام! كتلة ${balItem.nameAr} = ${balItem.grams} جرام = ${(balItem.grams / 1000).toFixed(2)} كيلوجرام. +٣٠ نقطة`, `Perfect balance! ${balItem.nameEn} has a mass of ${balItem.grams} g = ${(balItem.grams / 1000).toFixed(2)} kg. +30 points`)
              : balDiff > 0
                ? L(lang, `الكفة الشمال أتقل بـ${balDiff} جرام — زوّد أثقالًا على اليمين.`, `The left pan is heavier by ${balDiff} g — add more weights on the right.`)
                : balDiff < 0
                  ? L(lang, `أثقالك أتقل بـ${-balDiff} جرام — شيّل ثقلًا من اليمين.`, `Your weights are heavier by ${-balDiff} g — take a weight off the right.`)
                  : ""}
          </p>

          <p className="mb-2 mt-4 text-sm font-bold text-ink">{L(lang, "الأثقال — اضغط لتحط أو تشيل", "The weights — tap to add or remove")}</p>
          <div className="flex flex-wrap gap-2" dir="ltr">
            {WEIGHTS.map((w, wi) => {
              const on = placed.includes(wi);
              return (
                <button key={wi} type="button" onClick={() => toggleWeight(wi)} aria-pressed={on}
                  className={`rounded-2xl border px-4 py-2.5 text-sm font-black transition ${
                    on ? "border-accent bg-accent text-white" : "border-line bg-surface text-ink"}`}>
                  {w} g
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => { setPlaced([]); setBalDone(false); }}
              className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink">
              <RotateCcw className="h-4 w-4" />
              {L(lang, "فضّي الكفة", "Empty the pan")}
            </button>
            <button type="button" onClick={balNext}
              className="rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-white">
              {L(lang, "شيء تاني أوزنه", "Another object to weigh")}
            </button>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            {BALANCE_ITEMS.map((o, i) => (
              <button key={o.nameEn} type="button" onClick={() => { setBalIdx(i); setPlaced([]); setBalDone(false); }}
                aria-pressed={i === balIdx}
                className={`rounded-2xl border px-2 py-2 text-xs font-bold transition ${
                  i === balIdx ? "border-accent bg-accentsoft text-accent" : "border-line bg-surface text-ink"}`}>
                {lang === "ar" ? o.nameAr : o.nameEn}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* ================= THERMOMETER ================= */}
      {station === "thermo" && (
        <section aria-label={L(lang, "محطة الترمومتر", "The thermometer station")}
          className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Thermometer className="h-5 w-5 text-accent" />
            {L(lang, "حرّك الحرارة وشاهد الزئبق", "Steer the heat and watch the mercury")}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-dim">
            {L(lang,
              "الترمومتر بيقيس الحرارة بتمدّد سائل جواه: كل ما الجو يسخن الزئبق يطلع، وكل ما يبرد ينزل. مقياس سيليزيوس (المئوي) مبني على الماء: بيتجمد عند ٠° وبيغلي عند ١٠٠°.",
              "A thermometer measures heat by a liquid expanding inside it: the hotter it gets, the higher the mercury climbs; the colder, the lower it sinks. The Celsius scale is built on water: it freezes at 0° and boils at 100°.")}
          </p>

          <div className="mt-4 flex items-start gap-4">
            <div dir="ltr" className="shrink-0">
              <svg viewBox="0 0 90 260" className="h-64 w-24" role="img"
                aria-label={L(lang, `ترمومتر يشير إلى ${temp} درجة مئوية`, `A thermometer reading ${temp} degrees Celsius`)}>
                {/* tube */}
                <rect x={36} y={12} width={18} height={196} rx={9} fill="var(--surface)" stroke="var(--border)" strokeWidth={2} />
                {/* mercury: −10° at y=208, 110° at y=20 → 1.5667/unit */}
                <rect x={40.5} y={208 - (temp + 10) * 1.5667} width={9} height={(temp + 10) * 1.5667 + 14} rx={4.5} fill="var(--bad)" />
                <circle cx={45} cy={228} r={17} fill="var(--bad)" />
                <circle cx={45} cy={228} r={22} fill="none" stroke="var(--border)" strokeWidth={2} />
                {/* scale ticks */}
                {[0, 25, 50, 75, 100].map((v) => (
                  <g key={v}>
                    <line x1={56} y1={208 - (v + 10) * 1.5667} x2={66} y2={208 - (v + 10) * 1.5667} stroke="var(--dim)" strokeWidth={1.6} />
                    <text x={70} y={208 - (v + 10) * 1.5667 + 3.5} fontSize={10} fontWeight={700} fill="var(--dim)">{v}°</text>
                  </g>
                ))}
                <text x={14} y={208 - (0 + 10) * 1.5667 + 3.5} fontSize={9.5} fontWeight={700} fill="var(--dim)">0°</text>
              </svg>
            </div>
            <div className="min-w-0 flex-1">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-2xl bg-surface2 px-3 py-2.5 text-center">
                  <p className="text-[11px] font-bold text-dim">{L(lang, "بالمئوي (سيليزيوس)", "Celsius")}</p>
                  <p className="mt-0.5 font-display text-xl font-black text-ink" dir="ltr">{thermoTarget && thermoVerdict !== "win" ? "?°C" : `${temp}°C`}</p>
                </div>
                <div className="rounded-2xl bg-surface2 px-3 py-2.5 text-center">
                  <p className="text-[11px] font-bold text-dim">{L(lang, "بالفهرنهايت", "Fahrenheit")}</p>
                  <p className="mt-0.5 font-display text-xl font-black text-ink" dir="ltr">{thermoTarget && thermoVerdict !== "win" ? "?°F" : `${Math.round(temp * 9 / 5 + 32)}°F`}</p>
                </div>
              </div>
              <p className="mt-2 rounded-2xl bg-accentsoft px-3 py-2 text-xs leading-relaxed text-accent">
                {temp <= 0
                  ? L(lang, "عند الصفر الماء بيتحول لتلج — السوائل بتتجمد والطرق ممكن تزلّق.", "At zero, water turns to ice — liquids freeze and roads can turn slippery.")
                  : temp < 18
                    ? L(lang, "جو بارد — هتحتاج جاكيت تقيل بره البيت.", "Cold weather — you would need a heavy jacket outside.")
                    : temp < 30
                      ? L(lang, "جو معتدل ومريح — أجمل حرارة للمذاكرة واللعب.", "Mild, comfortable weather — the nicest heat for studying and playing.")
                      : temp < 45
                        ? L(lang, "جو حار — اشرب ماء كتير وخليك في الضل.", "Hot weather — drink plenty of water and stay in the shade.")
                        : temp < 100
                          ? L(lang, "سخونة خطيرة على الجلد — الماء هنا بيحرق، خلي بالك.", "Dangerously hot for skin — water this hot scalds; be careful.")
                          : L(lang, "الماء بيغلي وبيتحول لبخار — دي حرارة المكرونة والشاي!", "The water is boiling and turning to steam — pasta and tea heat!")}
              </p>
              <p className="mb-2 mt-3 text-sm font-bold text-ink">{L(lang, "محطات مشهورة — اضغط لتروح لها", "Famous stops — tap to jump")}</p>
              <div className="flex flex-wrap gap-2">
                {THERMO_STOPS.map((s) => (
                  <button key={s.temp} type="button" onClick={() => { setTemp(s.temp); setThermoVerdict("none"); }}
                    className={`rounded-full border px-3 py-2 text-xs font-bold transition ${
                      temp === s.temp ? "border-accent bg-accentsoft text-accent" : "border-line bg-surface text-ink"}`}>
                    {lang === "ar" ? s.nameAr : s.nameEn} · <span dir="ltr">{s.temp}°C</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <label className="mt-4 block">
            <span className="mb-1.5 block text-sm font-bold text-ink">{L(lang, "منزلق الحرارة", "The temperature slider")}</span>
            <input type="range" min={-10} max={110} step={1} value={temp}
              onChange={(e) => { setTemp(Number(e.target.value)); if (thermoTarget) setThermoVerdict("none"); }}
              aria-label={L(lang, "الحرارة بالدرجات المئوية", "Temperature in degrees Celsius")}
              className="w-full accent-[var(--bad)]" />
            <span className="mt-0.5 flex justify-between text-[11px] font-bold text-dim" dir="ltr">
              <span>−10°C</span><span>0°C ❄</span><span>50°C</span><span>100°C boil</span>
            </span>
          </label>

          {/* thermometer challenge */}
          <div className="mt-4 rounded-2xl border border-gold bg-goldsoft px-3.5 py-3">
            <p className="flex items-center gap-1.5 text-sm font-bold text-gold">
              <Target className="h-4.5 w-4.5" />
              {L(lang, "تحدي: اضبط الحرارة", "Challenge: set the temperature")}
            </p>
            {thermoTarget === null ? (
              <>
                <p className="mt-1 text-xs leading-relaxed text-ink">
                  {L(lang, "هنقولك على موقف وهنخفي القراءة الرقمية — اضبط الزئبق بعينك على الحرارة الصح.", "We will name a situation and hide the digital reading — set the mercury by eye to the right temperature.")}
                </p>
                <button type="button" onClick={newThermoTarget}
                  className="mt-2 rounded-full bg-accent px-4 py-2 text-sm font-bold text-white">
                  {L(lang, "ابدأ التحدي", "Start the challenge")}
                </button>
              </>
            ) : thermoVerdict === "win" ? (
              <div className="pop-in mt-1.5">
                <p className="text-sm font-bold text-good">
                  {L(lang, `مضبوط! ${thermoTarget.nameAr} = ${thermoTarget.temp}° مئوية. +٢٠ نقطة`, `Exactly right! ${thermoTarget.nameEn} is ${thermoTarget.temp}°C. +20 points`)}
                </p>
                <button type="button" onClick={newThermoTarget}
                  className="mt-2 rounded-full bg-accent px-4 py-2 text-sm font-bold text-white">
                  {L(lang, "موقف جديد", "A new situation")}
                </button>
              </div>
            ) : (
              <>
                <p className="mt-1 text-sm font-bold text-ink">
                  {L(lang, `اضبط الترمومتر على: ${thermoTarget.nameAr}`, `Set the thermometer to: ${thermoTarget.nameEn}`)}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" onClick={thermoCheck}
                    className="rounded-full bg-accent px-4 py-2 text-sm font-bold text-white">
                    {L(lang, "اتحقق", "Check")}
                  </button>
                  <button type="button" onClick={newThermoTarget}
                    className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-bold text-ink">
                    {L(lang, "موقف آخر", "Another situation")}
                  </button>
                </div>
                {thermoVerdict === "miss" && (
                  <p className="pop-in mt-2 text-xs font-bold text-bad">
                    {temp < thermoTarget.temp
                      ? L(lang, "لسه أبرد من المطلوب — سخّن شوية.", "Still colder than needed — warm it up a bit.")
                      : L(lang, "أسخن من المطلوب — برّد شوية.", "Hotter than needed — cool it down a bit.")}
                  </p>
                )}
              </>
            )}
          </div>
        </section>
      )}

      {/* ================= CLOCK ================= */}
      {station === "clock" && (
        <section aria-label={L(lang, "محطة الساعة", "The clock station")}
          className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Clock3 className="h-5 w-5 text-accent" />
            {L(lang, "اضبط العقارب واقرأ الوقت", "Set the hands and read the time")}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-dim">
            {L(lang,
              "العقرب القصير للساعات والطويل للدقائق: كل رقم على الساعة = ٥ دقائق للعقرب الطويل. حرّك العقارب بالأزرار وشاهد الوقت الرقمي وازاي بنقوله بالكلام («والربع» و«والنصف» و«إلا الربع»).",
              "The short hand is for hours and the long one for minutes: every number on the clock means 5 minutes for the long hand. Steer the hands with the steppers and watch the digital time and how we say it in words (“quarter past”, “half past”, “quarter to”).")}
          </p>

          <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
            <div dir="ltr" className="shrink-0">
              <svg viewBox="0 0 200 200" className="h-52 w-52" role="img"
                aria-label={L(lang, `ساعة تشير إلى ${clockH}:${String(clockM).padStart(2, "0")}`, `A clock showing ${clockH}:${String(clockM).padStart(2, "0")}`)}>
                <circle cx={100} cy={100} r={96} fill="var(--surface)" stroke="var(--border)" strokeWidth={3} />
                {Array.from({ length: 60 }, (_, i) => {
                  const isHour = i % 5 === 0;
                  const rad = (i * 6 * Math.PI) / 180;
                  const r1 = isHour ? 80 : 86;
                  return (
                    <line key={i} x1={100 + r1 * Math.sin(rad)} y1={100 - r1 * Math.cos(rad)}
                      x2={100 + 90 * Math.sin(rad)} y2={100 - 90 * Math.cos(rad)}
                      stroke="var(--dim)" strokeWidth={isHour ? 2.6 : 1} />
                  );
                })}
                {Array.from({ length: 12 }, (_, i) => {
                  const rad = (i * 30 * Math.PI) / 180;
                  return (
                    <text key={i} x={100 + 68 * Math.sin(rad)} y={100 - 68 * Math.cos(rad) + 5}
                      textAnchor="middle" fontSize={15} fontWeight={800} fill="var(--ink)">
                      {i === 0 ? 12 : i}
                    </text>
                  );
                })}
                {/* minute hand */}
                <line x1={100} y1={100} x2={100 + 78 * Math.sin((minAngle * Math.PI) / 180)} y2={100 - 78 * Math.cos((minAngle * Math.PI) / 180)}
                  stroke="var(--accent)" strokeWidth={4.5} strokeLinecap="round" />
                {/* hour hand */}
                <line x1={100} y1={100} x2={100 + 52 * Math.sin((hourAngle * Math.PI) / 180)} y2={100 - 52 * Math.cos((hourAngle * Math.PI) / 180)}
                  stroke="var(--ink)" strokeWidth={7} strokeLinecap="round" />
                <circle cx={100} cy={100} r={6.5} fill="var(--gold)" stroke="var(--surface)" strokeWidth={1.5} />
              </svg>
            </div>
            <div className="min-w-0 flex-1">
              <div className="rounded-2xl bg-surface2 px-3 py-2.5 text-center">
                <p className="text-[11px] font-bold text-dim">{L(lang, "الوقت الرقمي", "Digital time")}</p>
                <p className="mt-0.5 font-display text-2xl font-black text-ink" dir="ltr">
                  {clockTarget && clockVerdict !== "win" ? "?:??" : `${clockH}:${String(clockM).padStart(2, "0")}`}
                </p>
                <p className="mt-0.5 text-sm font-bold text-accent">
                  {clockTarget && clockVerdict !== "win" ? L(lang, "خمّن الوقت بنفسك!", "Work the time out yourself!") : timePhraseAr(clockH, clockM)}
                </p>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div>
                  <p className="mb-1.5 text-xs font-bold text-dim">{L(lang, "الساعات (العقرب القصير)", "Hours (short hand)")}</p>
                  <div className="flex items-center gap-1.5">
                    <button type="button" aria-label={L(lang, "ساعة أقل", "One hour less")}
                      onClick={() => { setClockH((h) => (h <= 1 ? 12 : h - 1)); if (clockTarget) setClockVerdict("none"); }}
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-lg font-black text-ink">−</button>
                    <span className="min-w-8 text-center font-display text-lg font-black text-ink" dir="ltr">{clockH}</span>
                    <button type="button" aria-label={L(lang, "ساعة أكتر", "One hour more")}
                      onClick={() => { setClockH((h) => (h % 12) + 1); if (clockTarget) setClockVerdict("none"); }}
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-lg font-black text-ink">+</button>
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-xs font-bold text-dim">{L(lang, "الدقائق (العقرب الطويل)", "Minutes (long hand)")}</p>
                  <div className="flex items-center gap-1.5">
                    <button type="button" aria-label={L(lang, "٥ دقائق أقل", "Five minutes less")}
                      onClick={() => { setClockM((m) => (m + 55) % 60); if (clockTarget) setClockVerdict("none"); }}
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-lg font-black text-ink">−</button>
                    <span className="min-w-8 text-center font-display text-lg font-black text-ink" dir="ltr">{clockM}</span>
                    <button type="button" aria-label={L(lang, "٥ دقائق أكتر", "Five minutes more")}
                      onClick={() => { setClockM((m) => (m + 5) % 60); if (clockTarget) setClockVerdict("none"); }}
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-lg font-black text-ink">+</button>
                  </div>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {[0, 15, 30, 45].map((m) => (
                  <button key={m} type="button" onClick={() => { setClockM(m); if (clockTarget) setClockVerdict("none"); }}
                    className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                      clockM === m ? "border-accent bg-accentsoft text-accent" : "border-line bg-surface text-ink"}`}>
                    {m === 0 ? L(lang, "تمامًا", "O'clock") : m === 15 ? L(lang, "والربع", "Quarter past") : m === 30 ? L(lang, "والنصف", "Half past") : L(lang, "إلا الربع", "Quarter to")}
                  </button>
                ))}
              </div>
              <p className="mt-3 rounded-2xl bg-accentsoft px-3 py-2 text-xs leading-relaxed text-accent">
                {L(lang, "لاحظ العقرب القصير: هو مش واقف على الرقم بالضبط — بيتحرك ببطء بين رقمين كل ما الدقائق تعدي، وعند النصف بيكون في نص المسافة للساعة اللي بعدها.",
                  "Watch the short hand: it never sits exactly on a number — it creeps slowly between two numbers as the minutes pass, and at half past it is halfway to the next hour.")}
              </p>
            </div>
          </div>

          {/* clock challenge */}
          <div className="mt-4 rounded-2xl border border-gold bg-goldsoft px-3.5 py-3">
            <p className="flex items-center gap-1.5 text-sm font-bold text-gold">
              <Target className="h-4.5 w-4.5" />
              {L(lang, "تحدي: اضبط الساعة", "Challenge: set the clock")}
            </p>
            {clockTarget === null ? (
              <>
                <p className="mt-1 text-xs leading-relaxed text-ink">
                  {L(lang, "هنقولك على وقت وهنخفي القراءة الرقمية — اضبط العقارب عليه بنفسك.", "We will name a time and hide the digital readout — set the hands to it yourself.")}
                </p>
                <button type="button" onClick={newClockTarget}
                  className="mt-2 rounded-full bg-accent px-4 py-2 text-sm font-bold text-white">
                  {L(lang, "ابدأ التحدي", "Start the challenge")}
                </button>
              </>
            ) : clockVerdict === "win" ? (
              <div className="pop-in mt-1.5">
                <p className="text-sm font-bold text-good">
                  {L(lang, `مضبوطة! الساعة ${clockTarget.h}:${String(clockTarget.m).padStart(2, "0")} — ${timePhraseAr(clockTarget.h, clockTarget.m)}. +٢٥ نقطة`, `Perfect! The time is ${clockTarget.h}:${String(clockTarget.m).padStart(2, "0")} — ${timePhraseAr(clockTarget.h, clockTarget.m)}. +25 points`)}
                </p>
                <button type="button" onClick={newClockTarget}
                  className="mt-2 rounded-full bg-accent px-4 py-2 text-sm font-bold text-white">
                  {L(lang, "وقت جديد", "A new time")}
                </button>
              </div>
            ) : (
              <>
                <p className="mt-1 text-sm font-bold text-ink">
                  {L(lang, `اضبط الساعة على: ${timePhraseAr(clockTarget.h, clockTarget.m)}`, `Set the clock to: ${timePhraseAr(clockTarget.h, clockTarget.m)}`)}
                  {" "}<span dir="ltr">({clockTarget.h}:{String(clockTarget.m).padStart(2, "0")})</span>
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" onClick={clockCheck}
                    className="rounded-full bg-accent px-4 py-2 text-sm font-bold text-white">
                    {L(lang, "اتحقق", "Check")}
                  </button>
                  <button type="button" onClick={newClockTarget}
                    className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-bold text-ink">
                    {L(lang, "وقت آخر", "Another time")}
                  </button>
                </div>
                {clockVerdict === "miss" && (
                  <p className="pop-in mt-2 text-xs font-bold text-bad">
                    {L(lang, "لسه مش مضبوطة — بص على العقرب القصير للساعة والطويل للدقائق وحاول تاني.", "Not yet — check the short hand for the hour and the long one for the minutes, and try again.")}
                  </p>
                )}
              </>
            )}
          </div>
        </section>
      )}

      {/* ---------- units board ---------- */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
        <Scale className="h-5 w-5 text-accent" />
        {L(lang, "لوحة الوحدات — سلّم التحويلات", "The units board — conversion ladders")}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {[
          {
            titleAr: "الطول", titleEn: "Length", icon: Ruler,
            rowsAr: ["١ كيلومتر = ١٠٠٠ متر", "١ متر = ١٠٠ سنتيمتر", "١ سنتيمتر = ١٠ ملليمترات", "١ متر = ١٠٠٠ ملليمتر"],
            rowsEn: ["1 kilometre = 1,000 metres", "1 metre = 100 centimetres", "1 centimetre = 10 millimetres", "1 metre = 1,000 millimetres"],
            tipAr: "قيس الأشياء الصغيرة بالسنتيمتر، والغرف بالمتر، والمسافات بين المدن بالكيلومتر.",
            tipEn: "Measure small things in centimetres, rooms in metres, and distances between cities in kilometres.",
          },
          {
            titleAr: "الكتلة", titleEn: "Mass", icon: Scale,
            rowsAr: ["١ كيلوجرام = ١٠٠٠ جرام", "١ طن = ١٠٠٠ كيلوجرام", "نصف كيلوجرام = ٥٠٠ جرام", "ربع كيلوجرام = ٢٥٠ جرام"],
            rowsEn: ["1 kilogram = 1,000 grams", "1 tonne = 1,000 kilograms", "Half a kilogram = 500 grams", "A quarter kilogram = 250 grams"],
            tipAr: "الأشياء الخفيفة بالجرام (قلم، تفاحة)، والناس والحقائب بالكيلوجرام، والشاحنات بالطن.",
            tipEn: "Light things in grams (a pen, an apple), people and bags in kilograms, and trucks in tonnes.",
          },
          {
            titleAr: "السعة (السوائل)", titleEn: "Capacity (liquids)", icon: Thermometer,
            rowsAr: ["١ لتر = ١٠٠٠ ملليلتر", "نصف لتر = ٥٠٠ ملليلتر", "كوب ماء ≈ ٢٥٠ ملليلتر", "زجاجة كبيرة = ١٫٥ لتر"],
            rowsEn: ["1 litre = 1,000 millilitres", "Half a litre = 500 millilitres", "A glass of water ≈ 250 millilitres", "A big bottle = 1.5 litres"],
            tipAr: "السعة بتتقاس بأدوات مدرّجة زي المخبار والمقياس المدرّج — اقرأ الرقم عند سطح السائل من مستوى عينك.",
            tipEn: "Capacity is measured with graduated tools like a measuring cylinder — read the number at the liquid's surface, at eye level.",
          },
          {
            titleAr: "الزمن", titleEn: "Time", icon: Clock3,
            rowsAr: ["١ دقيقة = ٦٠ ثانية", "١ ساعة = ٦٠ دقيقة", "١ يوم = ٢٤ ساعة", "١ أسبوع = ٧ أيام"],
            rowsEn: ["1 minute = 60 seconds", "1 hour = 60 minutes", "1 day = 24 hours", "1 week = 7 days"],
            tipAr: "الزمن مش عشري زي باقي الوحدات: ٦٠ مش ١٠٠ — عشان كده تحويلاته محتاجة انتباه زيادة.",
            tipEn: "Time is not decimal like the other units: it runs in 60s, not 100s — so its conversions need extra care.",
          },
        ].map((card) => (
          <article key={card.titleEn} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
                <card.icon className="h-5 w-5" />
              </span>
              {lang === "ar" ? card.titleAr : card.titleEn}
            </h3>
            <ul className="mt-2.5 grid gap-1.5">
              {(lang === "ar" ? card.rowsAr : card.rowsEn).map((row) => (
                <li key={row} className="rounded-xl bg-surface2 px-3 py-1.5 text-sm font-bold text-ink">{row}</li>
              ))}
            </ul>
            <p className="mt-2.5 text-xs leading-relaxed text-dim">{lang === "ar" ? card.tipAr : card.tipEn}</p>
          </article>
        ))}
      </div>

      {/* ---------- quiz ---------- */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
        <Check className="h-5 w-5 text-accent" />
        {L(lang, "اختبار سريع — هل بقيت خبير قياس؟", "Quick quiz — are you a measuring expert now?")}
      </h2>
      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        {quizDone ? (
          <div className="text-center">
            <Trophy className="mx-auto h-10 w-10 text-gold" />
            <p className="mt-2 font-display text-lg font-bold text-ink">
              {L(lang, `نتيجتك: ${quizScore} من ${QUIZ.length}`, `Your score: ${quizScore} of ${QUIZ.length}`)}
            </p>
            <p className="mt-1 text-sm text-dim">
              {quizScore === QUIZ.length
                ? L(lang, "ممتاز! بقيت تقيس الطول والكتلة والحرارة والوقت وتحوّل وحداتهم بثقة.", "Excellent! You can now measure length, mass, heat and time — and convert their units with confidence.")
                : L(lang, "ارجع للمحطات وجرّب الأدوات بإيدك تاني، وبعدين حاول مرة كمان.", "Go back to the stations, try the tools with your own hands again, then have another go.")}
            </p>
            <button type="button" onClick={restartQuiz}
              className="mt-3 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white">
              {L(lang, "العب تاني", "Play again")}
            </button>
          </div>
        ) : (
          <>
            <p className="text-xs font-bold text-dim">
              {L(lang, `سؤال ${quizIdx + 1} من ${QUIZ.length}`, `Question ${quizIdx + 1} of ${QUIZ.length}`)}
              {" · "}{L(lang, `النقاط: ${quizScore}`, `Score: ${quizScore}`)}
            </p>
            <p className="mt-2 font-display text-base font-bold leading-relaxed text-ink">
              {lang === "ar" ? quizQ.qAr : quizQ.qEn}
            </p>
            <div className="mt-3 grid gap-2">
              {(lang === "ar" ? quizQ.optsAr : quizQ.optsEn).map((opt, i) => {
                const picked = quizPicked === i;
                const correct = quizPicked !== null && i === quizQ.answer;
                const wrong = picked && i !== quizQ.answer;
                return (
                  <button key={i} type="button" onClick={() => pickAnswer(i)}
                    disabled={quizPicked !== null}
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
            {quizPicked !== null && (
              <div className="pop-in mt-3">
                <p className="rounded-2xl bg-accentsoft px-3 py-2 text-xs leading-relaxed text-accent">
                  {lang === "ar" ? quizQ.whyAr : quizQ.whyEn}
                </p>
                <button type="button" onClick={nextQuiz}
                  className="mt-3 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white">
                  {quizIdx + 1 >= QUIZ.length ? L(lang, "النتيجة", "See result") : L(lang, "السؤال اللي بعده", "Next question")}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
