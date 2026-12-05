// محاكاة الطيران — Flight Simulation.
//
// The student becomes the pilot of a drawn plane: a throttle
// (engine power), an elevator (nose up / nose down), three flap
// stages and a landing-gear switch drive a small honest physics
// model — the speed eases toward what the throttle asks for,
// climbing bleeds speed and diving gains it, lift grows with the
// SQUARE of the speed times the flap bonus, and the vertical
// speed follows (lift − weight) plus the nose angle. Too slow in
// the air and the wing stalls: the lift collapses and the plane
// drops until speed returns. Take off by reaching the rotate
// speed for your flap setting and lifting the nose; land by
// coming home slow, gentle and with the gear down — a belly
// landing, a hard slam or an overshoot each end the flight with
// the real reason named. Four missions (first takeoff, climb to
// 500 m, fast cruise at 200 km/h above 800 m, a safe landing)
// are checked live against the flight. A learn tab explains WHY
// planes fly — the four forces, the curved wing speeding the air
// above it so pressure drops and lift is born, angle of attack
// and the stall — with a speed→lift try-it slider, and a
// 6-question quiz closes the screen. All numbers are the
// simulation's own consistent school-level model written for the
// platform; nothing is fetched, no server action — the same
// client-only pattern as the sibling lab features. (Fifth of the
// seven newly chosen features, 2026-12-05.)

import { useEffect, useRef, useState } from "react";
import {
  ArrowDown, ArrowUp, Check, ChevronLeft, ChevronRight, Flag, Gauge,
  Lightbulb, Moon, MoveVertical, Plane, RotateCcw, Sparkles, Sun,
  Target, Trophy, Wind, X, Zap,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const nf = (lang: Lang, n: number) => new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(n);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// ------------------------------------------------------------------
// The flight model (school-level, internally consistent).
// speed eases toward throttle × 2.8 km/h; lift = (speed/150)² ×
// (1 + 0.28 × flap stage) measured against a weight of 1; the
// stall speed and the rotate speed both drop as flaps extend,
// exactly why real planes use flaps for takeoff and landing.
// ------------------------------------------------------------------
const stallSpeed = (flaps: number) => 105 - 18 * flaps; // 105 / 87 / 69
const rotateSpeed = (flaps: number) => 128 - 14 * flaps; // 128 / 114 / 100
const liftRatio = (speed: number, flaps: number) => Math.pow(speed / 150, 2) * (1 + 0.28 * flaps);

type Phase = "ground" | "flying" | "landed" | "crashed";

interface Sim {
  speed: number; // km/h
  alt: number; // m
  vspeed: number; // m/s
  dist: number; // m flown
  airborne: boolean;
  stalled: boolean;
  phase: Phase;
  crashAr: string; crashEn: string;
  cloudOff: number;
}
const freshSim = (): Sim => ({
  speed: 0, alt: 0, vspeed: 0, dist: 0,
  airborne: false, stalled: false, phase: "ground",
  crashAr: "", crashEn: "", cloudOff: 0,
});

// ------------------------------------------------------------------
// Missions — checked live against the flight.
// ------------------------------------------------------------------
interface Mission { id: string; nameAr: string; nameEn: string; descAr: string; descEn: string }
const MISSIONS: Mission[] = [
  {
    id: "m1", nameAr: "الإقلاع الأول", nameEn: "First Takeoff",
    descAr: "زوّد قوة المحرك لحد ما توصل لسرعة الإقلاع، وبعدين ارفع مقدمة الطيارة وسيب الأرض.",
    descEn: "Push the throttle until you reach the rotate speed, then lift the nose and leave the ground.",
  },
  {
    id: "m2", nameAr: "الصعود إلى ٥٠٠ متر", nameEn: "Climb to 500 m",
    descAr: "اصعد بمقدمة مرفوعة وقوة محرك عالية لحد ما ارتفاعك يوصل ٥٠٠ متر.",
    descEn: "Climb with the nose up and high power until your altitude reaches 500 metres.",
  },
  {
    id: "m3", nameAr: "طيران سريع عالٍ", nameEn: "Fast High Cruise",
    descAr: "خليك فوق ٨٠٠ متر وسرعتك ٢٠٠ كم/س أو أكتر في نفس اللحظة.",
    descEn: "Be above 800 m with a speed of 200 km/h or more at the same moment.",
  },
  {
    id: "m4", nameAr: "هبوط آمن", nameEn: "A Safe Landing",
    descAr: "ارجع للأرض بسلام: عجلات منزّلة، سرعة هادية، ونزول ناعم مش عنيف.",
    descEn: "Come back to the ground safely: gear down, gentle speed, and a soft descent.",
  },
];

// ------------------------------------------------------------------
// Learn concepts — why planes fly.
// ------------------------------------------------------------------
interface Concept {
  id: string; color: string; icon: typeof ArrowUp;
  titleAr: string; titleEn: string;
  bodyAr: string; bodyEn: string;
  formulaAr: string; formulaEn: string;
  exampleAr: string; exampleEn: string;
}
const CONCEPTS: Concept[] = [
  {
    id: "lift", color: "#0e6b5c", icon: ArrowUp,
    titleAr: "قوة الرفع — اللي بتشيل الطيارة", titleEn: "Lift — What Holds the Plane Up",
    bodyAr: "الرفع قوة بتتولد في الجناح وبتدفع الطيارة لفوق، عكس الجاذبية. الجناح وهو بيتحرك في الهواء بيدفع الهواء لتحت، والهواء بيردّ بنفس القوة ويدفع الجناح لفوق (قانون نيوتن الثالث: لكل فعل رد فعل). كل ما زادت السرعة أو زاوية ميل الجناح، زاد الرفع.",
    bodyEn: "Lift is a force born in the wing that pushes the plane upward, against gravity. As the wing moves through the air it pushes air downward, and the air pushes back with an equal force on the wing (Newton's third law: every action has a reaction). The faster you fly or the more the wing tilts, the more lift you get.",
    formulaAr: "الرفع ∝ (السرعة)² — ضعف السرعة = ٤ أضعاف الرفع", formulaEn: "Lift ∝ (speed)² — double the speed = four times the lift",
    exampleAr: "طيارة سرعتها ١٥٠ كم/س رفعها قدّ وزنها بالظبط فبتطير مستوية. لو السرعة بقت ٣٠٠، الرفع يبقى ٤ أضعاف — عشان كده الطيار بيهدّي ميل المقدمة وهو مسرع.",
    exampleEn: "At 150 km/h a plane's lift exactly equals its weight, so it flies level. At 300 the lift would be four times as much — which is why the pilot eases the nose down when speeding up.",
  },
  {
    id: "wing", color: "#2563eb", icon: Wind,
    titleAr: "شكل الجناح — سرّ الانحناء", titleEn: "The Wing's Shape — The Curved Secret",
    bodyAr: "الجناح من فوق منحني ومن تحت شبه مستوٍ. الهواء اللي بيعدي فوق الانحناء بيجري أسرع من الهواء اللي تحت، والهواء الأسرع ضغطه أقل (مبدأ برنولي). فالضغط تحت الجناح يبقى أعلى من فوقه، والفرق ده بيزقّ الجناح لفوق — ده جزء كبير من الرفع.",
    bodyEn: "A wing is curved on top and nearly flat underneath. The air passing over the curve runs faster than the air below, and faster air has lower pressure (Bernoulli's principle). So the pressure under the wing is higher than above it, and that difference pushes the wing up — a big part of lift.",
    formulaAr: "هواء أسرع فوق الجناح ← ضغط أقل فوق ← رفع لفوق", formulaEn: "Faster air above the wing → lower pressure above → lift upward",
    exampleAr: "جرّب بنفسك: انفخ فوق ورقة ماسكها من طرفها — الورقة هتترفع لفوق! نفخت فعملت هواء سريع فوقها، فالضغط فوقها قلّ والهواء اللي تحتها زقّها لفوق.",
    exampleEn: "Try it yourself: blow over a strip of paper held at one end — the paper rises! Your breath made fast air above it, the pressure there dropped, and the air below pushed it up.",
  },
  {
    id: "thrust", color: "#b97e10", icon: Zap,
    titleAr: "قوة الدفع — المحرك", titleEn: "Thrust — The Engine",
    bodyAr: "الدفع هو القوة اللي بتزقّ الطيارة لقدّام: المروحة أو المحرك النفاث بيرمي الهواء (أو غازات العادم) لورا بقوة، فالطيارة بتتحرك لقدّام بردّ الفعل. من غير دفع مفيش سرعة، ومن غير سرعة مفيش رفع — عشان كده المحرك هو بداية كل حاجة في الطيران.",
    bodyEn: "Thrust is the force that pushes the plane forward: the propeller or jet engine throws air (or exhaust gases) backwards with force, and the plane moves forward by the reaction. No thrust means no speed, and no speed means no lift — the engine is where flight begins.",
    formulaAr: "دفع لقدّام ← سرعة ← هواء على الجناح ← رفع", formulaEn: "Thrust forward → speed → air over the wing → lift",
    exampleAr: "في محاكاتنا: منزلق «قوة المحرك» هو الدفع. ١٠٠٪ قوة بتوصل بالطيارة لحوالي ٢٨٠ كم/س، وصفر قوة بيخليها تهدى وتفقد رفعها واحدة واحدة.",
    exampleEn: "In our simulation the “engine power” slider is the thrust. Full power takes the plane to about 280 km/h, and zero power lets it slow down and gradually lose its lift.",
  },
  {
    id: "dragweight", color: "#7c4dbd", icon: ArrowDown,
    titleAr: "الوزن والمقاومة — القوتان المعاكستان", titleEn: "Weight & Drag — The Two Opposing Forces",
    bodyAr: "الوزن هو الجاذبية اللي بتشدّ الطيارة لتحت، والرفع لازم يغلبه عشان الطيارة تطلع. والمقاومة (السحب) هي احتكاك الهواء اللي بيشدّ الطيارة لورا عكس حركتها، والدفع لازم يغلبها عشان السرعة تفضل. الطيران المستوي الثابت هو لما القوى الأربع تتعادل: الرفع = الوزن، والدفع = المقاومة.",
    bodyEn: "Weight is gravity pulling the plane down, and lift must beat it for the plane to rise. Drag is the air's friction pulling the plane backwards against its motion, and thrust must beat it to keep the speed. Steady level flight happens when all four forces balance: lift = weight, and thrust = drag.",
    formulaAr: "طيران مستوٍ ثابت: الرفع = الوزن والدفع = المقاومة", formulaEn: "Steady level flight: lift = weight and thrust = drag",
    exampleAr: "ليه الطيارة بتنزل لما تهدّي المحرك وانت طاير مستوي؟ لأن السرعة بتقل، والرفع بيقل مع مربعها، فيبقى الرفع أقل من الوزن — فتنزل بهدوء. دي مش عطل، دي فيزياء!",
    exampleEn: "Why does the plane descend when you ease the engine off in level flight? Because the speed falls, lift falls with its square, and lift becomes less than the weight — so it sinks gently. That is not a fault, it is physics!",
  },
  {
    id: "flaps", color: "#c25e2e", icon: MoveVertical,
    titleAr: "القلابات والعجلات — أدوات الإقلاع والهبوط", titleEn: "Flaps & Gear — Takeoff and Landing Tools",
    bodyAr: "القلابات (Flaps) أجزاء في آخر الجناح بتنزل فتكبّر انحناء الجناح ومساحته، فيزيد الرفع عند السرعات الصغيرة — كده الطيارة تقدر تقلع وتهبط بسرعة أبطأ وأأمن، لكنها بتزود المقاومة فمش بتتفتح في الطيران السريع. وعجلات الهبوط بتترفع بعد الإقلاع عشان المقاومة تقل، ولازم تنزل قبل الهبوط وإلا الطيارة هتهبط على بطنها!",
    bodyEn: "Flaps are panels at the back of the wing that swing down to deepen the wing's curve and area, raising lift at low speeds — so the plane can take off and land slower and safer — but they add drag, so they stay shut in fast flight. The landing gear retracts after takeoff to cut drag, and it must come down before landing or the plane lands on its belly!",
    formulaAr: "قلابات منزّلة: رفع أكتر عند سرعة أقل — وسرعة انهيار أقل", formulaEn: "Flaps down: more lift at lower speed — and a lower stall speed",
    exampleAr: "في محاكاتنا: من غير قلابات سرعة الانهيار ١٠٥ كم/س وسرعة الإقلاع ١٢٨، وبالقلابات الكاملة بينزلوا لـ٦٩ و١٠٠ — جرّب تقلع من غير قلابات وشوف قد إيه هتجري أكتر على المدرج.",
    exampleEn: "In our simulation: with no flaps the stall speed is 105 km/h and the rotate speed 128; with full flaps they drop to 69 and 100 — try taking off without flaps and see how much longer you roll down the runway.",
  },
  {
    id: "stall", color: "#c93a3a", icon: Gauge,
    titleAr: "زاوية الهجوم والانهيار", titleEn: "Angle of Attack & the Stall",
    bodyAr: "زاوية الهجوم هي ميل الجناح ضد الهواء. رفع المقدمة شوية بيزوّد الرفع، لكن لو الزاوية كبرت قوي (حوالي ١٥ درجة أو أكتر) أو السرعة قلّت قوي، الهواء مش بيعرف يمشي بنعومة فوق الجناح وبيتفصل عنه في دوامات — الرفع بينهار فجأة والطيارة بتقع: ده «الانهيار» (Stall). علاجه معروف: اخفض المقدمة وزوّد قوة المحرك عشان السرعة ترجع.",
    bodyEn: "The angle of attack is the wing's tilt against the air. Lifting the nose a little adds lift, but if the angle grows too big (about 15 degrees or more) or the speed falls too far, the air can no longer flow smoothly over the wing and breaks away in swirls — lift suddenly collapses and the plane drops: that is a “stall”. The cure is known: lower the nose and add power so the speed comes back.",
    formulaAr: "سرعة أقل من سرعة الانهيار = رفع منهار وطيارة نازلة", formulaEn: "Speed below the stall speed = collapsed lift and a falling plane",
    exampleAr: "في محاكاتنا: وانت طاير اخفض قوة المحرك لصفر وارفع المقدمة — أول ما سرعتك تنزل تحت سرعة الانهيار لقلاباتك، هتشوف تحذير الانهيار والطيارة هتنزل بسرعة. اخفض المقدمة وزوّد القوة عشان تنقذها قبل ما توصل للأرض!",
    exampleEn: "In our simulation: while flying, cut the power to zero and hold the nose up — the moment your speed falls below your flaps' stall speed you will see the stall warning and the plane dropping fast. Lower the nose and add power to save it before it reaches the ground!",
  },
];

// ------------------------------------------------------------------
// Quiz.
// ------------------------------------------------------------------
interface QuizQ {
  qAr: string; qEn: string;
  optionsAr: string[]; optionsEn: string[];
  answer: number;
  whyAr: string; whyEn: string;
}
const QUIZ: QuizQ[] = [
  {
    qAr: "إيه القوة اللي بترفع الطيارة لفوق ضد الجاذبية؟",
    qEn: "Which force lifts the plane up against gravity?",
    optionsAr: ["قوة الدفع", "قوة الرفع", "قوة المقاومة", "قوة الاحتكاك"],
    optionsEn: ["Thrust", "Lift", "Drag", "Friction"],
    answer: 1,
    whyAr: "الرفع هو اللي بيغلب الوزن (الجاذبية) وبيشيل الطيارة. الدفع بيحرّكها لقدّام، والمقاومة بتشدّها لورا.",
    whyEn: "Lift is what beats the weight (gravity) and holds the plane up. Thrust moves it forward, and drag pulls it back.",
  },
  {
    qAr: "ليه سطح الجناح العلوي منحني؟",
    qEn: "Why is the wing's top surface curved?",
    optionsAr: ["عشان الشكل يبقى جميل", "عشان الهواء يجري فوقه أسرع فيقلّ الضغط فوق الجناح ويتولد الرفع", "عشان يخزن الوقود", "عشان يقلل وزن الطيارة"],
    optionsEn: ["To look beautiful", "So the air runs faster over it, the pressure above drops, and lift is born", "To store fuel", "To make the plane lighter"],
    answer: 1,
    whyAr: "الهواء الأسرع فوق الانحناء ضغطه أقل (مبدأ برنولي)، فالضغط الأعلى تحت الجناح بيزقّه لفوق.",
    whyEn: "The faster air over the curve has lower pressure (Bernoulli's principle), so the higher pressure under the wing pushes it up.",
  },
  {
    qAr: "لو سرعتك وانت طاير بقت ٣٠٠ كم/س بدل ١٥٠، الرفع هيبقى تقريبًا…",
    qEn: "If your speed doubles from 150 to 300 km/h while flying, the lift becomes roughly…",
    optionsAr: ["الضعف", "٣ أضعاف", "٤ أضعاف", "زي ما هو"],
    optionsEn: ["Double", "Three times", "Four times", "The same"],
    answer: 2,
    whyAr: "الرفع بيزيد مع مربع السرعة: (٣٠٠ ÷ ١٥٠)² = ٤. عشان كده الطيار بيعدّل ميل المقدمة وهو بيغيّر سرعته.",
    whyEn: "Lift grows with the square of the speed: (300 ÷ 150)² = 4. That is why the pilot adjusts the nose angle when changing speed.",
  },
  {
    qAr: "إيه اللي بيحصل في «الانهيار» (Stall)؟",
    qEn: "What happens in a stall?",
    optionsAr: ["المحرك بيقف", "الرفع بينهار فجأة لما السرعة تقل قوي أو زاوية الهجوم تكبر قوي، فالطيارة تنزل بسرعة", "العجلات بتترفع لوحدها", "الطيارة بتسرع فجأة"],
    optionsEn: ["The engine stops", "Lift suddenly collapses when the speed falls too far or the angle of attack grows too big, and the plane drops fast", "The gear retracts by itself", "The plane suddenly speeds up"],
    answer: 1,
    whyAr: "الانهيار مش عطل في المحرك: الهواء بيتفصل عن الجناح فالرفع يقع. العلاج: اخفض المقدمة وزوّد القوة.",
    whyEn: "A stall is not an engine failure: the air breaks away from the wing and lift collapses. The cure: lower the nose and add power.",
  },
  {
    qAr: "ليه الطيار بينزّل القلابات (Flaps) قبل الهبوط؟",
    qEn: "Why does the pilot lower the flaps before landing?",
    optionsAr: ["عشان الطيارة تبقى أسرع", "عشان الرفع يزيد عند السرعات الصغيرة فيقدر يهبط ببطء وأمان", "عشان يشوف المدرج أحسن", "عشان يوفّر وقود"],
    optionsEn: ["To make the plane faster", "So lift increases at low speeds and it can land slowly and safely", "To see the runway better", "To save fuel"],
    answer: 1,
    whyAr: "القلابات بتكبّر انحناء الجناح، فيزيد الرفع وتنخفض سرعة الانهيار — هبوط أبطأ وأأمن، وده نفس سبب استخدامها في الإقلاع.",
    whyEn: "Flaps deepen the wing's curve, raising lift and lowering the stall speed — a slower, safer landing, the same reason they are used at takeoff.",
  },
  {
    qAr: "الطيارة بتطير مستوية وثابتة لما…",
    qEn: "A plane flies steady and level when…",
    optionsAr: ["الرفع أكبر من الوزن دايمًا", "الدفع يساوي صفر", "الرفع يساوي الوزن والدفع يساوي المقاومة", "المقاومة أكبر من الدفع"],
    optionsEn: ["Lift is always bigger than the weight", "Thrust is zero", "Lift equals the weight and thrust equals the drag", "Drag is bigger than the thrust"],
    answer: 2,
    whyAr: "التوازن هو سرّ الطيران الثابت: لو الرفع زاد عن الوزن هتطلع، ولو قلّ هتنزل. القوى الأربع المتعادلة = طيران مستوٍ ثابت.",
    whyEn: "Balance is the secret of steady flight: lift above the weight climbs, below it sinks. Four balanced forces = steady level flight.",
  },
];

// ------------------------------------------------------------------
// Progress — device-local, like the sibling simulations.
// ------------------------------------------------------------------
interface Progress { missions: string[]; landings: number; bestQuiz: number }
const KEY = "emtehanak-flightsim-v1";
function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { missions: [], landings: 0, bestQuiz: 0 };
    const p = JSON.parse(raw) as Partial<Progress>;
    return {
      missions: Array.isArray(p.missions) ? p.missions.filter((x): x is string => typeof x === "string") : [],
      landings: typeof p.landings === "number" ? p.landings : 0,
      bestQuiz: typeof p.bestQuiz === "number" ? p.bestQuiz : 0,
    };
  } catch { return { missions: [], landings: 0, bestQuiz: 0 }; }
}
function saveProgress(p: Progress) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode */ }
}

export function FlightSimScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [tab, setTab] = useState<"fly" | "learn" | "quiz">("fly");
  const [progress, setProgress] = useState<Progress>(loadProgress);

  // ---- controls ----
  const [throttle, setThrottle] = useState(0); // 0..100 %
  const [pitch, setPitch] = useState(0); // −16..+16 degrees
  const [flaps, setFlaps] = useState(1); // 0 / 1 / 2
  const [gearDown, setGearDown] = useState(true);
  const controlsRef = useRef({ throttle, pitch, flaps, gearDown });
  controlsRef.current = { throttle, pitch, flaps, gearDown };

  // ---- simulation ----
  const simRef = useRef<Sim>(freshSim());
  const [snap, setSnap] = useState<Sim>(simRef.current);
  const progressRef = useRef(progress);
  progressRef.current = progress;

  const completeMission = (id: string) => {
    if (progressRef.current.missions.includes(id)) return;
    const next = { ...progressRef.current, missions: [...progressRef.current.missions, id] };
    progressRef.current = next;
    saveProgress(next);
    setProgress(next);
  };

  useEffect(() => {
    const timer = window.setInterval(() => {
      const s = { ...simRef.current };
      const c = controlsRef.current;
      if (s.phase === "landed" || s.phase === "crashed") {
        s.speed = Math.max(0, s.speed - 6);
        simRef.current = s;
        setSnap(s);
        return;
      }
      // Speed eases toward the throttle's target; climbing bleeds
      // speed, diving gains it.
      const target = c.throttle * 2.8;
      s.speed += (target - s.speed) * 0.05;
      if (s.airborne) s.speed -= c.pitch * 0.05;
      s.speed = clamp(s.speed, 0, 320);
      s.cloudOff = (s.cloudOff + s.speed * 0.02) % 720;

      const stall = stallSpeed(c.flaps);
      if (!s.airborne) {
        s.vspeed = 0;
        s.alt = 0;
        s.stalled = false;
        if (s.speed >= rotateSpeed(c.flaps) && c.pitch >= 5) {
          s.airborne = true;
          s.phase = "flying";
          completeMission("m1");
        }
      } else {
        s.stalled = s.speed < stall;
        let targetV: number;
        if (s.stalled) {
          targetV = -14;
        } else {
          targetV = (liftRatio(s.speed, c.flaps) - 1) * 9 + c.pitch * 0.45;
          targetV = clamp(targetV, -16, 14);
          if (s.alt >= 2400) targetV = Math.min(targetV, 0);
        }
        s.vspeed += (targetV - s.vspeed) * 0.3;
        s.alt += s.vspeed * 0.1;
        s.dist += (s.speed / 3.6) * 0.1;
        if (s.alt >= 500) completeMission("m2");
        if (s.alt >= 800 && s.speed >= 200) completeMission("m3");
        if (s.alt <= 0) {
          s.alt = 0;
          s.airborne = false;
          if (s.stalled) {
            s.phase = "crashed";
            s.crashAr = "انهارت الطيارة من ارتفاع صغير! الرفع وقع لأن السرعة نزلت تحت سرعة الانهيار — اخفض المقدمة وزوّد القوة بدري قبل ما السرعة تقلّ.";
            s.crashEn = "The plane stalled in from low altitude! Lift collapsed because the speed fell below the stall speed — lower the nose and add power early, before the speed decays.";
          } else if (!c.gearDown) {
            s.phase = "crashed";
            s.crashAr = "هبطت على بطن الطيارة! نسيت تنزّل عجلات الهبوط — العجلات لازم تكون منزّلة قبل لمس الأرض.";
            s.crashEn = "You landed on the plane's belly! You forgot to lower the landing gear — the gear must be down before touching the ground.";
          } else if (s.vspeed < -7) {
            s.phase = "crashed";
            s.crashAr = "هبوط عنيف جدًا! نزلت بسرعة رأسية كبيرة فاتكسرت العجلات — قرّب من الأرض بنزول ناعم (أبطأ من ٧ م/ث).";
            s.crashEn = "A very hard landing! You came down with a big vertical speed and broke the gear — approach the ground with a gentle descent (slower than 7 m/s).";
          } else if (s.speed > 195) {
            s.phase = "crashed";
            s.crashAr = "هبطت بسرعة عالية جدًا وعدّيت آخر المدرج! اهبط بسرعة أقل من ١٩٥ كم/س — اخفض القوة والقلابات منزّلة وانت جاي.";
            s.crashEn = "You touched down far too fast and ran off the end of the runway! Land below 195 km/h — ease the power off with the flaps down on approach.";
          } else {
            s.phase = "landed";
            completeMission("m4");
            const next = { ...progressRef.current, landings: progressRef.current.landings + 1 };
            progressRef.current = next;
            saveProgress(next);
            setProgress(next);
          }
          s.vspeed = 0;
        }
      }
      simRef.current = s;
      setSnap(s);
    }, 100);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetFlight = () => {
    simRef.current = freshSim();
    setSnap(simRef.current);
    setThrottle(0);
    setPitch(0);
    setFlaps(1);
    setGearDown(true);
  };

  // ---- quiz state ----
  const [quizPicks, setQuizPicks] = useState<Record<number, number>>({});
  const quizAnswered = Object.keys(quizPicks).length;
  const quizScore = QUIZ.reduce((n, q, i) => n + (quizPicks[i] === q.answer ? 1 : 0), 0);
  const pickQuiz = (qi: number, oi: number) => {
    if (quizPicks[qi] !== undefined) return;
    const next = { ...quizPicks, [qi]: oi };
    setQuizPicks(next);
    if (Object.keys(next).length === QUIZ.length) {
      const score = QUIZ.reduce((n, q, i) => n + (next[i] === q.answer ? 1 : 0), 0);
      setProgress((p) => { const np = { ...p, bestQuiz: Math.max(p.bestQuiz, score) }; saveProgress(np); return np; });
    }
  };

  // ---- learn-tab try-it: speed → lift ----
  const [trySpeed, setTrySpeed] = useState(150);
  const tryLift = Math.round(liftRatio(trySpeed, 0) * 100);

  // ---- derived display values ----
  const liftPct = Math.round(liftRatio(snap.speed, flaps) * 100);
  const stall = stallSpeed(flaps);
  const rotate = rotateSpeed(flaps);
  const over = ((snap.cloudOff % 720) + 720) % 720;
  const planeY = 168 - clamp(snap.alt, 0, 900) / 900 * 96 - (snap.airborne ? 6 : 0);
  const groundH = snap.alt <= 2 ? 40 : snap.alt < 150 ? 26 : 14;

  const status: { text: string; tone: "info" | "good" | "bad" | "warn" } = (() => {
    if (snap.phase === "crashed") return { text: L(lang, `💥 ${snap.crashAr}`, `💥 ${snap.crashEn}`), tone: "bad" };
    if (snap.phase === "landed") return { text: L(lang, "🎉 هبوط آمن! لمست الأرض بالعجلات منزّلة وبنزول ناعم وسرعة هادية — دي مهارة الطيارين الحقيقيين. اضغط «رحلة جديدة» وطير تاني!", "🎉 A safe landing! You touched down with the gear down, a gentle descent and a calm speed — a real pilot's skill. Press “New flight” and fly again!"), tone: "good" };
    if (snap.stalled) return { text: L(lang, "⚠️ انهيار! سرعتك نزلت تحت سرعة الانهيار — الرفع وقع والطيارة بتنزل بسرعة. اخفض المقدمة فورًا وزوّد قوة المحرك!", "⚠️ Stall! Your speed fell below the stall speed — lift has collapsed and the plane is dropping fast. Lower the nose at once and add power!"), tone: "bad" };
    if (snap.airborne && snap.speed < stall + 18) return { text: L(lang, "⚠️ سرعتك قريبة من سرعة الانهيار — زوّد القوة أو اخفض المقدمة شوية.", "⚠️ Your speed is close to the stall speed — add power or ease the nose down a little."), tone: "warn" };
    if (snap.airborne) return { text: L(lang, "✈️ انت في الجو! وازن بين القوة والميل: الرفع لازم يفضل قدّ الوزن أو أكتر عشان ما تنزلش.", "✈️ You are airborne! Balance power and nose angle: lift must stay at or above the weight or you will sink."), tone: "info" };
    if (snap.speed >= rotate) return { text: L(lang, "🛫 وصلت لسرعة الإقلاع! ارفع المقدمة (الميل +٥ درجات أو أكتر) وسيب الأرض!", "🛫 You reached the rotate speed! Lift the nose (pitch +5° or more) and leave the ground!"), tone: "warn" };
    if (snap.speed >= 40) return { text: L(lang, "بتتسارع على المدرج… زوّد القوة لحد ما توصل لسرعة الإقلاع الموضحة تحت.", "Rolling and accelerating down the runway… add power until you reach the rotate speed shown below."), tone: "info" };
    return { text: L(lang, "انت على أول المدرج. زوّد «قوة المحرك» وخلّي القلابات على «إقلاع» — ولما توصل لسرعة الإقلاع ارفع المقدمة!", "You are at the start of the runway. Push the engine power up and keep the flaps at “Takeoff” — when you reach the rotate speed, lift the nose!"), tone: "info" };
  })();

  const toneStyle = {
    info: { background: "var(--accent-soft)", color: "var(--ink)" },
    good: { background: "var(--good-soft)", color: "var(--ink)" },
    bad: { background: "var(--bad-soft)", color: "var(--ink)" },
    warn: { background: "var(--gold-soft)", color: "var(--ink)" },
  } as const;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Plane className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "محاكاة الطيران", "Flight Simulation")}</span>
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
            "هنا انت الطيّار! طيارة مرسومة قدامك ومدرج مستنيك: اتحكم في قوة المحرك وميل المقدمة والقلابات وعجلات الهبوط، وطير بفيزياء حقيقية مبسطة — الرفع بيزيد مع مربع السرعة، والصعود بيهدّي سرعتك، ولو بطّأت قوي في الجو الجناح هي«ينهار» وطيارتك هتقع. أقلع، اصعد لـ٥٠٠ متر، اسرع لـ٢٠٠ كم/س فوق ٨٠٠ متر، وبعدين ارجع واهبط بسلام — ٤ مهام طيران مستنياك، وقسم «ليه الطيارة بتطير؟» بيشرحلك سرّ الرفع وشكل الجناح.",
            "Here you are the pilot! A drawn plane and a runway wait for you: control the engine power, the nose angle, the flaps and the landing gear, and fly with honest simplified physics — lift grows with the square of the speed, climbing bleeds your speed, and if you slow down too much in the air the wing “stalls” and your plane drops. Take off, climb to 500 m, speed to 200 km/h above 800 m, then come back and land safely — four flight missions await you, and the “Why planes fly” section explains the secret of lift and the wing's shape.")}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
          <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
            <Flag className="h-4 w-4" />
            {L(lang, `خلّصت ${nf(lang, progress.missions.length)} من ${nf(lang, MISSIONS.length)} مهام`, `Finished ${progress.missions.length} of ${MISSIONS.length} missions`)}
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-goldsoft px-3 py-1" style={{ color: "var(--gold)" }}>
            <Target className="h-4 w-4" />
            {L(lang, `هبوط آمن: ${nf(lang, progress.landings)}`, `Safe landings: ${progress.landings}`)}
          </span>
          {progress.bestQuiz > 0 && (
            <span className="flex items-center gap-1.5 rounded-full bg-goldsoft px-3 py-1" style={{ color: "var(--gold)" }}>
              <Lightbulb className="h-4 w-4" />
              {L(lang, `أفضل اختبار: ${nf(lang, progress.bestQuiz)}/${nf(lang, QUIZ.length)}`, `Best quiz: ${progress.bestQuiz}/${QUIZ.length}`)}
            </span>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-3 grid grid-cols-3 gap-2" role="tablist" aria-label={L(lang, "أقسام محاكاة الطيران", "Flight simulation sections")}>
        {([
          { id: "fly" as const, ar: "قُد الطيارة", en: "Fly the Plane", icon: Plane },
          { id: "learn" as const, ar: "ليه الطيارة بتطير؟", en: "Why Planes Fly", icon: Lightbulb },
          { id: "quiz" as const, ar: "اختبار سريع", en: "Quick Quiz", icon: Trophy },
        ]).map((tb) => (
          <button key={tb.id} type="button" role="tab" aria-selected={tab === tb.id}
            onClick={() => setTab(tb.id)}
            className="flex min-h-11 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 text-xs font-bold sm:flex-row sm:text-sm"
            style={tab === tb.id ? { background: "var(--accent)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
            <tb.icon className="h-4.5 w-4.5 shrink-0" /> {L(lang, tb.ar, tb.en)}
          </button>
        ))}
      </div>

      {tab === "fly" && (
        <>
          {/* Status banner */}
          <p className="mb-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold leading-relaxed" role="status" style={toneStyle[status.tone]}>
            {status.text}
          </p>

          {/* Scene — dir=ltr: the plane flies left→right in one
              physical coordinate system in both languages. */}
          <section className="overflow-hidden rounded-3xl border border-line shadow-sm" aria-label={L(lang, "منظر الطيارة والمدرج", "The plane and runway view")}>
            <div dir="ltr">
              <svg viewBox="0 0 360 240" className="block w-full" role="img"
                aria-label={L(lang, `طيارة على ارتفاع ${nf(lang, Math.round(snap.alt))} متر`, `A plane at ${Math.round(snap.alt)} metres`)}>
                <rect x="0" y="0" width="360" height="240" fill={snap.alt > 1200 ? "#7db6d9" : "#a8d4ec"} />
                <circle cx="316" cy="34" r="17" fill="#f7c948" />
                <circle cx="316" cy="34" r="24" fill="#f7c948" opacity="0.25" />
                {/* clouds drifting with speed */}
                {[
                  { y: 36, s: 1, f: 1 },
                  { y: 74, s: 0.7, f: 1.6 },
                  { y: 118, s: 0.85, f: 0.7 },
                ].map((c, i) => {
                  const x = 380 - ((over * c.f + i * 260) % 480);
                  return (
                    <g key={i} transform={`translate(${x} ${c.y}) scale(${c.s})`} fill="#ffffff" opacity="0.92">
                      <ellipse cx="0" cy="0" rx="26" ry="10" />
                      <ellipse cx="-14" cy="3" rx="17" ry="8" />
                      <ellipse cx="15" cy="3" rx="19" ry="8" />
                    </g>
                  );
                })}
                {/* speed lines */}
                {snap.speed > 60 && (
                  <g stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity={clamp((snap.speed - 60) / 220, 0.15, 0.8)}>
                    <line x1="30" y1={planeY - 14} x2="86" y2={planeY - 14} />
                    <line x1="16" y1={planeY + 4} x2="80" y2={planeY + 4} />
                    <line x1="38" y1={planeY + 20} x2="90" y2={planeY + 20} />
                  </g>
                )}
                {/* the plane */}
                <g transform={`translate(178 ${planeY})`}>
                  <g className={snap.stalled ? "anim-shake" : undefined}>
                    <g transform={`rotate(${-pitch})`}>
                      {/* tail fin + stabiliser */}
                      <polygon points="-74,-3 -60,-26 -46,-26 -54,-3" fill="#0e6b5c" />
                      <polygon points="-76,3 -56,3 -60,12 -72,12" fill="#0e6b5c" />
                      {/* fuselage */}
                      <path d="M-74,-3 L-32,-10 Q38,-15 74,-5 Q86,0 74,5 Q38,12 -32,10 L-74,4 Z" fill="#eef2f5" stroke="#8fa3b0" strokeWidth="1.5" />
                      {/* cockpit */}
                      <path d="M46,-9 Q62,-9 71,-4 L57,-2 Q48,-3 46,-9 Z" fill="#38bdf8" />
                      {/* windows */}
                      {[26, 12, -2, -16].map((x) => (
                        <circle key={x} cx={x} cy="-4" r="2.6" fill="#7dd3fc" />
                      ))}
                      {/* main wing */}
                      <polygon points="-6,7 30,7 16,30 0,30" fill="#0e6b5c" />
                      <polygon points="-6,7 30,7 24,13 -2,13" fill="#12836e" />
                      {/* gear */}
                      {gearDown && (
                        <g stroke="#5b6b76" strokeWidth="2.5">
                          <line x1="22" y1="10" x2="22" y2="21" />
                          <line x1="-38" y1="10" x2="-38" y2="20" />
                        </g>
                      )}
                      {gearDown && (
                        <g fill="#26343d">
                          <circle cx="22" cy="24" r="4.5" />
                          <circle cx="-38" cy="23" r="4" />
                        </g>
                      )}
                    </g>
                  </g>
                </g>
                {/* ground / runway */}
                <rect x="0" y={240 - groundH} width="360" height={groundH} fill={snap.alt < 150 ? "#8a9a5b" : "#a9bc7a"} />
                {snap.alt < 150 && (
                  <g>
                    <rect x="0" y={240 - groundH + 8} width="360" height="13" fill="#5b6470" />
                    {Array.from({ length: 9 }, (_, i) => (
                      <rect key={i} x={((i * 60 - (over * 2.2) % 60) + 360) % 360} y={240 - groundH + 13.5} width="26" height="3" fill="#f5f0dc" />
                    ))}
                  </g>
                )}
              </svg>
            </div>
          </section>

          {/* Instruments */}
          <section className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label={L(lang, "عدادات الطيارة", "Flight instruments")}>
            {[
              { icon: Gauge, label: L(lang, "السرعة", "Speed"), value: `${nf(lang, Math.round(snap.speed))} ${L(lang, "كم/س", "km/h")}` },
              { icon: MoveVertical, label: L(lang, "الارتفاع", "Altitude"), value: `${nf(lang, Math.round(snap.alt))} ${L(lang, "م", "m")}` },
              { icon: snap.vspeed >= 0 ? ArrowUp : ArrowDown, label: L(lang, "الصعود / النزول", "Climb / Descent"), value: `${snap.vspeed > 0 ? "+" : ""}${nf(lang, Math.round(snap.vspeed * 10) / 10)} ${L(lang, "م/ث", "m/s")}` },
              { icon: Wind, label: L(lang, "قطعت", "Flown"), value: `${nf(lang, Math.round(snap.dist))} ${L(lang, "م", "m")}` },
            ].map((inst, i) => (
              <div key={i} className="rounded-2xl border border-line bg-surface px-3 py-2.5 text-center shadow-sm">
                <p className="flex items-center justify-center gap-1 text-xs font-bold text-dim">
                  <inst.icon className="h-3.5 w-3.5" /> {inst.label}
                </p>
                <p className="mt-0.5 font-display text-base font-black text-ink" dir="ltr">{inst.value}</p>
              </div>
            ))}
          </section>

          {/* Lift vs weight bar */}
          <div className="mt-2 rounded-2xl border border-line bg-surface px-3.5 py-3 shadow-sm">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-dim">{L(lang, "قوة الرفع مقارنة بالوزن", "Lift compared with the weight")}</span>
              <span style={{ color: liftPct >= 100 ? "var(--good)" : liftPct >= 75 ? "var(--gold)" : "var(--bad)" }}>
                {nf(lang, liftPct)}٪ {liftPct >= 100 ? L(lang, "— بتطير لفوق", "— climbing") : L(lang, "— لسه مش كفاية", "— not enough yet")}
              </span>
            </div>
            <div className="mt-1.5 h-3 overflow-hidden rounded-full" style={{ background: "var(--surface-2)" }} dir="ltr">
              <div className="h-full rounded-full transition-all duration-150"
                style={{ width: `${clamp(liftPct, 0, 200) / 2}%`, background: liftPct >= 100 ? "var(--good)" : liftPct >= 75 ? "var(--gold)" : "var(--bad)" }} />
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-dim">
              {L(lang,
                `سرعة الإقلاع بقلاباتك الحالية: ${nf(lang, rotate)} كم/س · سرعة الانهيار: ${nf(lang, stall)} كم/س — الرفع بيزيد مع مربع السرعة، فكل زيادة صغيرة في السرعة بتفرق كتير.`,
                `Rotate speed with your current flaps: ${rotate} km/h · Stall speed: ${stall} km/h — lift grows with the square of the speed, so every small speed gain matters a lot.`)}
            </p>
          </div>

          {/* Controls */}
          <section className="mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "أدوات تحكم الطيّار", "Pilot controls")}>
            <div className="space-y-4">
              <div>
                <label htmlFor="fs-throttle" className="flex items-center justify-between text-sm font-bold text-ink">
                  <span className="flex items-center gap-1.5"><Zap className="h-4 w-4 text-accent" /> {L(lang, "قوة المحرك (الدفع)", "Engine Power (Thrust)")}</span>
                  <span className="font-display" dir="ltr">{nf(lang, throttle)}%</span>
                </label>
                <input id="fs-throttle" type="range" min={0} max={100} step={1} value={throttle}
                  aria-label={L(lang, "قوة المحرك", "Engine power")}
                  disabled={snap.phase === "landed" || snap.phase === "crashed"}
                  onChange={(e) => setThrottle(Number(e.target.value))}
                  className="mt-1.5 w-full accent-[#0e6b5c]" aria-valuetext={`${throttle}%`} />
                <div className="flex justify-between text-[11px] font-bold text-dim">
                  <span>{L(lang, "مقفول", "Off")}</span><span>{L(lang, "قوة كاملة", "Full power")}</span>
                </div>
              </div>
              <div>
                <label htmlFor="fs-pitch" className="flex items-center justify-between text-sm font-bold text-ink">
                  <span className="flex items-center gap-1.5"><MoveVertical className="h-4 w-4 text-accent" /> {L(lang, "ميل المقدمة (زاوية الهجوم)", "Nose Angle (Angle of Attack)")}</span>
                  <span className="font-display" dir="ltr">{pitch > 0 ? "+" : ""}{nf(lang, pitch)}°</span>
                </label>
                <input id="fs-pitch" type="range" min={-16} max={16} step={1} value={pitch}
                  aria-label={L(lang, "ميل المقدمة", "Nose angle")}
                  disabled={snap.phase === "landed" || snap.phase === "crashed"}
                  onChange={(e) => setPitch(Number(e.target.value))}
                  className="mt-1.5 w-full accent-[#0e6b5c]" aria-valuetext={`${pitch}°`} />
                <div className="flex justify-between text-[11px] font-bold text-dim">
                  <span>{L(lang, "مقدمة لتحت −١٦°", "Nose down −16°")}</span>
                  <span>{L(lang, "مستوية ٠°", "Level 0°")}</span>
                  <span>{L(lang, "مقدمة لفوق +١٦°", "Nose up +16°")}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="mb-1.5 text-sm font-bold text-ink">{L(lang, "القلابات (Flaps)", "Flaps")}</p>
                  <div className="grid grid-cols-3 gap-1.5" role="group" aria-label={L(lang, "اختر وضع القلابات", "Choose the flap setting")}>
                    {[
                      { v: 0, ar: "مرفوعة", en: "Up" },
                      { v: 1, ar: "إقلاع", en: "Takeoff" },
                      { v: 2, ar: "هبوط", en: "Landing" },
                    ].map((f) => (
                      <button key={f.v} type="button" aria-pressed={flaps === f.v} onClick={() => setFlaps(f.v)}
                        disabled={snap.phase === "landed" || snap.phase === "crashed"}
                        className="min-h-11 rounded-xl px-1 text-xs font-bold disabled:opacity-50"
                        style={flaps === f.v ? { background: "var(--accent)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                        {L(lang, f.ar, f.en)}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-sm font-bold text-ink">{L(lang, "عجلات الهبوط", "Landing Gear")}</p>
                  <button type="button" aria-pressed={gearDown}
                    disabled={!snap.airborne || snap.phase === "landed" || snap.phase === "crashed"}
                    onClick={() => setGearDown((g) => !g)}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-2 text-xs font-bold disabled:opacity-50"
                    style={gearDown ? { background: "var(--good-soft)", color: "var(--good)", border: "2px solid var(--good)" } : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                    {gearDown ? <Check className="h-4 w-4 shrink-0" /> : <X className="h-4 w-4 shrink-0" />}
                    {gearDown ? L(lang, "منزّلة — جاهزة للهبوط", "Down — ready to land") : L(lang, "مرفوعة — مقاومة أقل", "Up — less drag")}
                  </button>
                  {!snap.airborne && (
                    <p className="mt-1 text-[11px] font-bold text-dim">{L(lang, "العجلات بتترفع وتنزل وانت في الجو بس.", "The gear only moves while you are in the air.")}</p>
                  )}
                </div>
              </div>
              <button type="button" onClick={resetFlight}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl font-bold text-white" style={{ background: "var(--accent)" }}>
                <RotateCcw className="h-5 w-5" /> {L(lang, "رحلة جديدة (من أول المدرج)", "New Flight (Back to the Runway)")}
              </button>
            </div>
          </section>

          {/* Missions */}
          <section className="mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "مهام الطيران", "Flight missions")}>
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <Flag className="h-5 w-5 text-accent" /> {L(lang, "مهام الطيران", "Flight Missions")}
            </h2>
            <div className="mt-2.5 space-y-2">
              {MISSIONS.map((m) => {
                const done = progress.missions.includes(m.id);
                return (
                  <div key={m.id} className="flex items-start gap-2.5 rounded-2xl px-3 py-2.5"
                    style={done ? { background: "var(--good-soft)" } : { background: "var(--surface-2)" }}>
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                      style={done ? { background: "var(--good)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--dim)", background: "var(--surface)" }}>
                      {done ? <Check className="h-4 w-4" /> : <Flag className="h-3.5 w-3.5" />}
                    </span>
                    <span>
                      <span className="block text-sm font-bold text-ink">{L(lang, m.nameAr, m.nameEn)}</span>
                      <span className="block text-xs leading-relaxed text-dim">{L(lang, m.descAr, m.descEn)}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {tab === "learn" && (
        <section className="space-y-3" aria-label={L(lang, "ليه الطيارة بتطير؟", "Why planes fly")}>
          {/* Wing diagram */}
          <article className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: "#2563eb", color: "#fff" }}>
                <Wind className="h-5 w-5" />
              </span>
              {L(lang, "الجناح وهو بيطير — شوف الهواء بنفسك", "The Wing in Flight — Watch the Air Yourself")}
            </h2>
            <div dir="ltr" className="mt-3">
              <svg viewBox="0 0 360 170" className="block w-full" role="img"
                aria-label={L(lang, "مقطع جناح: الهواء أسرع فوق الانحناء فالضغط أقل، والرفع لفوق", "A wing section: air is faster over the curve so pressure is lower, and lift points up")}>
                <rect x="0" y="0" width="360" height="170" fill="#eaf5fb" />
                {/* airflow above: squeezed, faster (longer arrows) */}
                <g stroke="#2563eb" strokeWidth="2.5" fill="none" strokeLinecap="round">
                  <path d="M8 44 Q120 16 220 30 T352 40" />
                  <path d="M8 62 Q130 34 230 46 T352 56" />
                </g>
                <g fill="#2563eb">
                  <polygon points="330,34 344,38 330,44" />
                  <polygon points="330,50 344,54 330,60" />
                </g>
                {/* airflow below: slower (shorter arrows) */}
                <g stroke="#7ba7c9" strokeWidth="2.5" fill="none" strokeLinecap="round">
                  <path d="M8 108 Q160 118 352 106" />
                  <path d="M8 126 Q160 134 352 124" />
                </g>
                <g fill="#7ba7c9">
                  <polygon points="318,102 330,106 318,112" />
                  <polygon points="318,120 330,124 318,130" />
                </g>
                {/* the airfoil */}
                <path d="M52 96 Q60 58 150 52 Q260 48 316 84 Q322 90 312 93 Q200 108 110 104 Q58 102 52 96 Z" fill="#0e6b5c" />
                {/* lift arrow */}
                <g>
                  <line x1="185" y1="48" x2="185" y2="14" stroke="#178a50" strokeWidth="4" strokeLinecap="round" />
                  <polygon points="185,4 176,16 194,16" fill="#178a50" />
                </g>
                <text x="185" y="164" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#17352d">
                  {L(lang, "هواء أسرع فوق = ضغط أقل فوق · هواء أبطأ تحت = ضغط أعلى تحت", "Faster air above = lower pressure above · Slower air below = higher pressure below")}
                </text>
              </svg>
            </div>
            {/* Try it: speed → lift */}
            <div className="mt-3 rounded-2xl px-3.5 py-3" style={{ background: "var(--surface-2)" }}>
              <label htmlFor="fs-try" className="flex items-center justify-between text-sm font-bold text-ink">
                <span>{L(lang, "جرّب بنفسك: السرعة والرفع", "Try it: Speed and Lift")}</span>
                <span dir="ltr">{nf(lang, trySpeed)} {L(lang, "كم/س", "km/h")} ← {L(lang, "رفع", "Lift")} {nf(lang, tryLift)}٪</span>
              </label>
              <input id="fs-try" type="range" min={0} max={300} step={5} value={trySpeed}
                aria-label={L(lang, "سرعة التجربة", "Try-it speed")}
                onChange={(e) => setTrySpeed(Number(e.target.value))}
                className="mt-1.5 w-full accent-[#0e6b5c]" aria-valuetext={`${trySpeed}`} />
              <div className="mt-1.5 h-3 overflow-hidden rounded-full" style={{ background: "var(--surface)" }} dir="ltr">
                <div className="h-full rounded-full transition-all duration-150"
                  style={{ width: `${clamp(tryLift, 0, 400) / 4}%`, background: tryLift >= 100 ? "var(--good)" : "var(--gold)" }} />
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-dim">
                {tryLift >= 100
                  ? L(lang, "الرفع قدّ الوزن أو أكتر — الطيارة تقدر تطير وتطلع! لاحظ إن الرفع بيزيد مع مربع السرعة: من ١٥٠ لـ٣٠٠ الرفع بقى ٤ أضعاف مش الضعف.", "Lift equals the weight or more — the plane can fly and climb! Notice lift grows with the square of the speed: from 150 to 300 it became four times, not double.")
                  : L(lang, "الرفع لسه أقل من الوزن — الطيارة مش هتسيب الأرض. زوّد السرعة وشوف الرفع بيجري إزاي مع مربعها!", "Lift is still below the weight — the plane will not leave the ground. Add speed and watch lift race ahead with its square!")}
              </p>
            </div>
          </article>

          {CONCEPTS.map((c) => (
            <article key={c.id} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: c.color, color: "#fff" }}>
                  <c.icon className="h-5 w-5" />
                </span>
                {L(lang, c.titleAr, c.titleEn)}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink">{L(lang, c.bodyAr, c.bodyEn)}</p>
              <p className="mt-2.5 rounded-xl px-3 py-2 text-center font-display text-sm font-bold" style={{ background: "var(--surface-2)", color: "var(--ink)" }} dir="auto">
                {L(lang, c.formulaAr, c.formulaEn)}
              </p>
              <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-goldsoft px-3 py-2 text-sm leading-relaxed text-ink">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} />
                {L(lang, c.exampleAr, c.exampleEn)}
              </p>
            </article>
          ))}
          <button type="button" onClick={() => setTab("fly")}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl font-bold text-white" style={{ background: "var(--accent)" }}>
            <Plane className="h-5 w-5" /> {L(lang, "ارجع لقمرة القيادة وطير", "Back to the cockpit — fly")}
          </button>
        </section>
      )}

      {tab === "quiz" && (
        <section aria-label={L(lang, "اختبار الطيران السريع", "The quick flight quiz")}>
          <div className="mb-3 flex items-center justify-between rounded-2xl border border-line bg-surface px-4 py-3 shadow-sm">
            <span className="text-sm font-bold text-ink">{L(lang, `أجبت ${nf(lang, quizAnswered)} من ${nf(lang, QUIZ.length)}`, `Answered ${quizAnswered} of ${QUIZ.length}`)}</span>
            <span className="flex items-center gap-1.5 text-sm font-bold" style={{ color: "var(--gold)" }}>
              <Trophy className="h-4.5 w-4.5" />
              {L(lang, `الصح: ${nf(lang, quizScore)}`, `Correct: ${quizScore}`)}
              {progress.bestQuiz > 0 && <span className="text-dim">· {L(lang, `الأفضل: ${nf(lang, progress.bestQuiz)}`, `Best: ${progress.bestQuiz}`)}</span>}
            </span>
          </div>
          <div className="space-y-3">
            {QUIZ.map((q, qi) => {
              const pick = quizPicks[qi];
              return (
                <article key={qi} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
                  <h3 className="font-display text-base font-bold leading-snug text-ink">{qi + 1}. {L(lang, q.qAr, q.qEn)}</h3>
                  <div className="mt-3 grid grid-cols-1 gap-2">
                    {(lang === "ar" ? q.optionsAr : q.optionsEn).map((opt, oi) => {
                      const isAnswer = oi === q.answer;
                      const isPick = pick === oi;
                      const revealed = pick !== undefined;
                      return (
                        <button key={oi} type="button" disabled={revealed} onClick={() => pickQuiz(qi, oi)} aria-pressed={isPick}
                          className="flex min-h-11 items-center gap-2 rounded-xl px-3.5 text-start text-sm font-bold disabled:cursor-default"
                          style={revealed && isAnswer
                            ? { background: "var(--good-soft)", color: "var(--good)", border: "2px solid var(--good)" }
                            : revealed && isPick
                              ? { background: "var(--bad-soft)", color: "var(--bad)", border: "2px solid var(--bad)" }
                              : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                          {revealed && isAnswer ? <Check className="h-4.5 w-4.5 shrink-0" /> : revealed && isPick ? <X className="h-4.5 w-4.5 shrink-0" /> : null}
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {pick !== undefined && (
                    <p className="mt-2.5 flex items-start gap-1.5 rounded-xl bg-accentsoft px-3 py-2 text-sm leading-relaxed text-ink" role="status">
                      <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                      {L(lang, q.whyAr, q.whyEn)}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
          {quizAnswered === QUIZ.length && (
            <div className="pop-in mt-3 rounded-3xl border border-line bg-surface p-4 text-center shadow-sm" role="status">
              <p className="font-display text-lg font-bold text-ink">
                {quizScore === QUIZ.length
                  ? L(lang, "علامة كاملة! انت طيّار فاهم فيزياء الطيران 🏆", "Full marks! You are a pilot who understands flight physics 🏆")
                  : quizScore >= 4
                    ? L(lang, `أحسنت! ${nf(lang, quizScore)} من ${nf(lang, QUIZ.length)} — أجنحتك في أيد أمينة`, `Well done! ${quizScore} of ${QUIZ.length} — your wings are in safe hands`)
                    : L(lang, `${nf(lang, quizScore)} من ${nf(lang, QUIZ.length)} — راجع «ليه الطيارة بتطير؟» وحاول تاني`, `${quizScore} of ${QUIZ.length} — review “Why Planes Fly” and try again`)}
              </p>
              <button type="button" onClick={() => setQuizPicks({})}
                className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl px-5 font-bold text-white" style={{ background: "var(--accent)" }}>
                <RotateCcw className="h-4.5 w-4.5" /> {L(lang, "إعادة الاختبار", "Retake the quiz")}
              </button>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
