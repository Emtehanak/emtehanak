// محاكاة دورة الماء في الطبيعة — the water cycle in nature.
//
// An animated, interactive scene of the whole cycle: the sun heats
// the sea and water evaporates upward, the vapour condenses into a
// cloud that grows heavier, the cloud drifts over the mountain and
// lets go as rain (or snow when the air is cold), and the water
// collects — running down the river, soaking into groundwater and
// flowing back to the sea, ready to rise again. The student drives
// the two forces that run the real cycle: the sun's heat (how fast
// water evaporates, and whether the high mountain gets rain or snow)
// and the wind (how far the cloud travels before it rains — over the
// land or back over the sea). The four stages light up in turn as the
// simulation passes through them, each with a plain-words explanation
// and a science fact, and a counter keeps score of the full cycles
// the water has completed. A short quiz at the end checks the ideas.
// All content is built-in curriculum science; nothing is fetched.

import { useEffect, useMemo, useRef, useState } from "react";
import {
Check, ChevronLeft, ChevronRight, CloudRain, CloudSnow, Droplets,
Moon, Mountain, Pause, Play, RotateCcw, Sun, Thermometer, Trophy,
Waves, Wind, X,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

type StageId = "evaporate" | "condense" | "precipitate" | "collect";

interface StageDef {
  id: StageId;
  nameAr: string; nameEn: string;
  descAr: string; descEn: string;
  factAr: string; factEn: string;
}

const STAGES: StageDef[] = [
  {
    id: "evaporate",
    nameAr: "التبخّر", nameEn: "Evaporation",
    descAr: "حرارة الشمس تسخّن ماء البحر والبحيرات، فيتحوّل الماء السائل إلى بخار ماء خفيف يتصاعد في الهواء. كل ما الشمس كانت أقوى، كان التبخّر أسرع.",
    descEn: "The sun's heat warms the water of seas and lakes, turning liquid water into light water vapour that rises into the air. The stronger the sun, the faster the evaporation.",
    factAr: "نحو ٩٠٪ من بخار الماء في الجو بييجي من تبخّر البحار والمحيطات والأنهار والبحيرات.",
    factEn: "About 90% of the water vapour in the air comes from evaporation from seas, oceans, rivers and lakes.",
  },
  {
    id: "condense",
    nameAr: "التكاثف", nameEn: "Condensation",
    descAr: "كل ما البخار طلع لفوق، الهواء بيبرد، فيرجع البخار يتكاثف لقطرات ماء صغيرة جدًا حوالين ذرات الغبار — ودي القطرات هي اللي بتكوّن السحابة.",
    descEn: "The higher the vapour climbs, the colder the air, so the vapour condenses back into tiny water droplets around dust specks — and those droplets are what a cloud is made of.",
    factAr: "نفس الظاهرة بتحصل لما مراية الحمّام تتغطى بالضباب بعد دش ساخن: بخار الماء بيتكاثف على السطح البارد.",
    factEn: "The same thing fogs up a bathroom mirror after a hot shower: water vapour condensing on the cold surface.",
  },
  {
    id: "precipitate",
    nameAr: "الهطول", nameEn: "Precipitation",
    descAr: "لما القطرات تكبر وتتقل، الجاذبية بتسحبها لتحت: مطر لو الجو دافي، وثلج لو الهواء فوق الجبال بارد جدًا. الرياح هي اللي بتقرر السحابة هتمطر فين.",
    descEn: "When the droplets grow big and heavy, gravity pulls them down: rain if the air is warm, snow if the air above the mountains is very cold. The wind decides where the cloud lets go.",
    factAr: "قطرة المطر الواحدة ممكن تكون مكوّنة من حوالي مليون قطرة سحابة صغيرة التحمت مع بعضها.",
    factEn: "A single raindrop can be made of about a million tiny cloud droplets joined together.",
  },
  {
    id: "collect",
    nameAr: "التجمّع", nameEn: "Collection",
    descAr: "الماء بيتجمّع من جديد: جزء بيجري على السطح في الأنهار راجع للبحر، وجزء بيتسرّب في التربة وبيبقى مياه جوفية — لحد ما الشمس ترفعه تاني وتبدأ الدورة من الأول.",
    descEn: "The water collects again: some runs over the surface in rivers back to the sea, and some soaks into the soil and becomes groundwater — until the sun lifts it once more and the cycle starts over.",
    factAr: "دورة الماء ما بتخلصش أبدًا: الماء اللي بتشربه النهاردة ممكن يكون مطر نزل من آلاف السنين واتخزّن تحت الأرض.",
    factEn: "The water cycle never ends: the water you drink today might be rain that fell thousands of years ago and was stored underground.",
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
    qAr: "إيه اللي بيخلي ماء البحر يتبخّر ويطلع لفوق؟",
    qEn: "What makes sea water evaporate and rise?",
    optsAr: ["الرياح القوية", "حرارة الشمس", "جاذبية القمر", "برد الجبال"],
    optsEn: ["Strong wind", "The sun's heat", "The moon's gravity", "Cold mountains"],
    answer: 1,
    whyAr: "حرارة الشمس هي محرك الدورة كلها: بتسخّن الماء فيتحوّل لبخار خفيف بيتصاعد.",
    whyEn: "The sun's heat is the engine of the whole cycle: it warms the water, which turns into light rising vapour.",
  },
  {
    qAr: "السحابة بتتكوّن لما البخار…",
    qEn: "A cloud forms when the vapour…",
    optsAr: ["يتجمّد في الأرض", "يختفي في الفضاء", "يتكاثف لقطرات صغيرة في الهواء البارد", "يسخن أكتر"],
    optsEn: ["Freezes in the ground", "Disappears into space", "Condenses into tiny droplets in the cold air", "Heats up more"],
    answer: 2,
    whyAr: "فوق الجو بيبرد، فالبخار بيتكاثف حوالين ذرات الغبار لقطرات صغيرة — وهي دي السحابة.",
    whyEn: "High up the air is cold, so the vapour condenses around dust specks into tiny droplets — that is the cloud.",
  },
  {
    qAr: "إمتى المطر بينزل ثلج بدل المية؟",
    qEn: "When does precipitation fall as snow instead of rain?",
    optsAr: ["لما الرياح تبقى سريعة", "لما الهواء يكون بارد جدًا", "لما الشمس تكون قوية", "لما البحر يكون قريب"],
    optsEn: ["When the wind is fast", "When the air is very cold", "When the sun is strong", "When the sea is near"],
    answer: 1,
    whyAr: "لو الهواء اللي بيعدي فيه الهطول تحت الصفر، القطرات بتتجمّد وبتوصل الأرض ثلج.",
    whyEn: "If the air the precipitation falls through is below freezing, the droplets freeze and reach the ground as snow.",
  },
  {
    qAr: "الماء اللي بيتسرّب في التربة وبيتخزّن تحت الأرض اسمه إيه؟",
    qEn: "What is water that soaks into the soil and is stored underground called?",
    optsAr: ["مياه جوفية", "بخار ماء", "مياه سطحية", "ندى"],
    optsEn: ["Groundwater", "Water vapour", "Surface water", "Dew"],
    answer: 0,
    whyAr: "جزء من ماء المطر بيتسرّب بين حبيبات التربة والصخور وبيتخزّن تحت الأرض — ودي المياه الجوفية.",
    whyEn: "Part of the rainwater seeps between soil grains and rocks and is stored underground — that is groundwater.",
  },
];

const BEST_KEY = "emtehanak-water-cycle-cycles-v1";

function loadBest(): number {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    const n = raw ? Number(raw) : 0;
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

// Deterministic pseudo-random from an integer seed, so particle
// fields are stable between renders and only move with the clock.
function rnd(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function WaterCycleScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  const [playing, setPlaying] = useState(true);
  const [heat, setHeat] = useState(3); // 1..5 — the sun's strength
  const [wind, setWind] = useState(2); // 0..4 — pushes the cloud inland
  const [tick, setTick] = useState(0);
  const [stage, setStage] = useState<StageId>("evaporate");
  const [charge, setCharge] = useState(0); // vapour stored in the cloud, 0..100
  const [cycles, setCycles] = useState(0);
  const [best, setBest] = useState<number>(loadBest);
  const [pickedStage, setPickedStage] = useState<StageId | null>(null);
  const stageRef = useRef<StageId>("evaporate");
  const chargeRef = useRef(0);

  // Simulation clock: one tick every 120ms while playing. The stage
  // machine lives inside the tick so heat and wind steer it live:
  // evaporation fills the cloud (faster when hotter), condensation
  // is the short pause while the cloud is full and drifts, then the
  // cloud unloads as precipitation, and collection is the short run
  // of the river back to the sea before the next rise.
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setTick((v) => v + 1);
      const s = stageRef.current;
      if (s === "evaporate") {
        chargeRef.current = Math.min(100, chargeRef.current + heat * 1.6);
        if (chargeRef.current >= 100) {
          stageRef.current = "condense";
          setStage("condense");
        }
      } else if (s === "condense") {
        chargeRef.current -= 4;
        if (chargeRef.current <= 82) {
          stageRef.current = "precipitate";
          setStage("precipitate");
        }
      } else if (s === "precipitate") {
        chargeRef.current = Math.max(0, chargeRef.current - 5.5);
        if (chargeRef.current <= 0) {
          stageRef.current = "collect";
          setStage("collect");
        }
      } else {
        chargeRef.current += 3;
        if (chargeRef.current >= 14) {
          chargeRef.current = 14;
          stageRef.current = "evaporate";
          setStage("evaporate");
          setCycles((c) => {
            const next = c + 1;
            setBest((b) => {
              const nb = Math.max(b, next);
              try { localStorage.setItem(BEST_KEY, String(nb)); } catch { /* private mode */ }
              return nb;
            });
            return next;
          });
        }
      }
      setCharge(Math.round(chargeRef.current));
    }, 120);
    return () => window.clearInterval(id);
  }, [playing, heat]);

  const reset = () => {
    stageRef.current = "evaporate";
    chargeRef.current = 0;
    setStage("evaporate");
    setCharge(0);
    setCycles(0);
    setPlaying(true);
  };

  const cold = heat <= 2; // cold air → snow over the mountain
  const snowing = stage === "precipitate" && cold;
  const raining = stage === "precipitate" && !cold;
  // Cloud position: born over the sea, the wind carries it inland
  // while it condenses and unloads; with no wind it rains back into
  // the sea and the land stays dry.
  const cloudX = useMemo(() => {
    const drift = stage === "evaporate" ? 0 : wind * 34;
    return 108 + drift;
  }, [stage, wind]);
  const cloudScale = 0.55 + (charge / 100) * 0.6;
  const cloudGrey = stage === "precipitate" ? 0.55 : stage === "condense" ? 0.35 : 0.12;

  const shownStage = STAGES.find((s) => s.id === (pickedStage ?? stage)) ?? STAGES[0]!;

  // --- particle fields (positions derived from the tick) ----------
  const vapours = useMemo(() => Array.from({ length: 10 }, (_, i) => {
    const speed = 0.5 + rnd(i * 3 + 1) * 0.7;
    const p = ((tick * speed * (0.6 + heat * 0.22) + i * 13) % 40) / 40; // 0..1 rise
    return {
      key: i,
      x: 26 + rnd(i * 7 + 2) * 118,
      y: 196 - p * 92,
      o: Math.sin(p * Math.PI) * 0.85,
      r: 2.2 + rnd(i * 5 + 3) * 2.4,
    };
  }), [tick, heat]);

  const drops = useMemo(() => Array.from({ length: 16 }, (_, i) => {
    const speed = 2.2 + rnd(i * 11 + 4) * 1.6;
    const p = ((tick * speed + i * 7) % 34) / 34;
    return {
      key: i,
      x: cloudX - 34 + rnd(i * 13 + 5) * 72,
      y: 74 + p * 96,
      o: 0.35 + (1 - p) * 0.6,
    };
  }), [tick, cloudX]);

  const flakes = useMemo(() => Array.from({ length: 12 }, (_, i) => {
    const speed = 0.8 + rnd(i * 17 + 6) * 0.6;
    const p = ((tick * speed + i * 9) % 34) / 34;
    return {
      key: i,
      x: cloudX - 30 + rnd(i * 19 + 7) * 64 + Math.sin((tick + i * 5) * 0.3) * 3,
      y: 74 + p * 88,
      o: 0.4 + (1 - p) * 0.55,
      r: 1.8 + rnd(i * 23 + 8) * 1.6,
    };
  }), [tick, cloudX]);

  // Quiz state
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
  const restartQuiz = () => {
    setQuizIdx(0); setQuizPicked(null); setQuizScore(0); setQuizDone(false);
  };

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Droplets className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "محاكاة دورة الماء في الطبيعة", "The Water Cycle Simulation")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <p className="mb-4 text-sm leading-relaxed text-dim">
        {L(lang,
          "الماء على الأرض ما بيخلصش ولا بيزيد — بيلف في دورة مستمرة من البحر للسما للأرض وراجع للبحر. اتحكم في حرارة الشمس وسرعة الرياح وشاهد الدورة وهي بتلف قدامك.",
          "Water on Earth is never used up and never grows — it loops in an endless cycle from sea to sky to land and back to the sea. Control the sun's heat and the wind's speed and watch the cycle turn in front of you.")}
      </p>

      {/* ---------- the animated scene ---------- */}
      <section aria-label={L(lang, "مشهد دورة الماء المتحرك", "Animated water cycle scene")}
        className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
        <svg viewBox="0 0 360 250" className="block w-full" role="img"
          aria-label={L(lang, "بحر وشمس وسحابة وجبل ونهر في دورة ماء متحركة", "Sea, sun, cloud, mountain and river in an animated water cycle")}>
          {/* sky */}
          <rect x="0" y="0" width="360" height="250" fill="var(--accent-soft)" opacity="0.5" />
          {/* sun with rays that swell with the heat setting */}
          <g className="anim-wc-sun" style={{ transformOrigin: "316px 40px" }}>
            {Array.from({ length: 8 }).map((_, i) => {
              const a = (i / 8) * Math.PI * 2;
              const r1 = 17 + heat * 1.2;
              const r2 = r1 + 6 + heat * 1.6;
              return <line key={i} x1={316 + Math.cos(a) * r1} y1={40 + Math.sin(a) * r1}
                x2={316 + Math.cos(a) * r2} y2={40 + Math.sin(a) * r2}
                stroke="#e8a20c" strokeWidth="2.6" strokeLinecap="round" opacity="0.85" />;
            })}
            <circle cx="316" cy="40" r={14 + heat * 1.1} fill="#f5b81d" />
            <circle cx="316" cy="40" r={9 + heat * 0.7} fill="#ffd34d" />
          </g>

          {/* mountain + hill land on the right */}
          <path d="M 196 208 L 262 108 L 300 158 L 330 128 L 360 168 L 360 250 L 196 250 Z"
            fill="#7d9b76" opacity="0.9" />
          <path d="M 262 108 L 276 130 L 262 138 L 250 128 Z" fill="#ffffff" opacity={cold ? 0.95 : 0.45} />
          {/* trees */}
          {[322, 342].map((x, i) => (
            <g key={i}>
              <rect x={x - 1.5} y={196 - i * 14} width="3" height="9" fill="#7c4f24" />
              <circle cx={x} cy={190 - i * 14} r="8" fill="#3e7d4e" />
            </g>
          ))}

          {/* river running from the mountain back to the sea */}
          <path d="M 268 168 C 240 186, 226 190, 204 202 C 186 211, 172 210, 158 214"
            fill="none" stroke="#3f8fd2" strokeWidth="5" strokeLinecap="round"
            strokeDasharray="7 6" className={stage === "collect" ? "anim-wc-flow" : undefined} opacity="0.9" />
          {/* groundwater band under the land */}
          <path d="M 200 232 L 360 232 L 360 250 L 200 250 Z" fill="#3f8fd2" opacity="0.28" />
          <path d="M 200 232 L 360 232" stroke="#3f8fd2" strokeWidth="1.6" strokeDasharray="4 4" opacity="0.6" />

          {/* the sea on the left */}
          <path d="M 0 208 L 160 208 L 160 250 L 0 250 Z" fill="#2f7fc4" />
          <path d="M 0 208 Q 20 203 40 208 T 80 208 T 120 208 T 160 208 L 160 214 L 0 214 Z"
            fill="#4b9bd8" className="anim-wc-wave" style={{ transformOrigin: "80px 208px" }} />
          <text x="14" y="240" fontSize="10" fontWeight="700" fill="#eaf5ff">
            {L(lang, "البحر", "Sea")}
          </text>
          <text x="252" y="244" fontSize="9" fontWeight="700" fill="var(--text)" opacity="0.75">
            {L(lang, "مياه جوفية", "Groundwater")}
          </text>

          {/* evaporation vapour rising off the sea */}
          {stage === "evaporate" && vapours.map((v) => (
            <circle key={v.key} cx={v.x} cy={v.y} r={v.r} fill="#ffffff" opacity={v.o} />
          ))}
          {stage === "evaporate" && (
            <g stroke="#7fc4ea" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8">
              <path d="M 52 176 q 4 -8 0 -16" className="anim-wc-rise" />
              <path d="M 92 180 q 4 -8 0 -16" className="anim-wc-rise" style={{ animationDelay: "0.5s" }} />
              <path d="M 128 174 q 4 -8 0 -16" className="anim-wc-rise" style={{ animationDelay: "1s" }} />
            </g>
          )}

          {/* the cloud: grows with the stored vapour, greys as it fills */}
          <g transform={`translate(${cloudX} 62) scale(${cloudScale})`}
            className="anim-wc-drift" style={{ transition: "transform 600ms ease" }}>
            <ellipse cx="0" cy="0" rx="42" ry="17" fill="#ffffff" opacity={0.96 - cloudGrey * 0.35} />
            <ellipse cx="-24" cy="5" rx="26" ry="12" fill="#ffffff" opacity={0.96 - cloudGrey * 0.35} />
            <ellipse cx="24" cy="5" rx="28" ry="13" fill="#ffffff" opacity={0.96 - cloudGrey * 0.35} />
            <ellipse cx="0" cy="4" rx="44" ry="14" fill="#9db3c4" opacity={cloudGrey} />
          </g>

          {/* precipitation: rain streaks or snowflakes under the cloud */}
          {raining && drops.map((d) => (
            <line key={d.key} x1={d.x} y1={d.y} x2={d.x - 2} y2={d.y + 9}
              stroke="#3f8fd2" strokeWidth="2" strokeLinecap="round" opacity={d.o} />
          ))}
          {snowing && flakes.map((f) => (
            <circle key={f.key} cx={f.x} cy={f.y} r={f.r} fill="#ffffff" opacity={f.o}
              stroke="#bcd6ea" strokeWidth="0.6" />
          ))}

          {/* stage arrows along the cycle path */}
          <g fill="var(--accent)" fontSize="10" fontWeight="800">
            <text x="30" y="96" opacity={stage === "evaporate" ? 1 : 0.35}>↑ {L(lang, "تبخّر", "Evap.")}</text>
            <text x={cloudX - 16} y="30" opacity={stage === "condense" ? 1 : 0.35}>{L(lang, "تكاثف", "Cond.")}</text>
            <text x={Math.min(330, cloudX + 44)} y="120" opacity={stage === "precipitate" ? 1 : 0.35}>↓ {cold ? L(lang, "ثلج", "Snow") : L(lang, "مطر", "Rain")}</text>
            <text x="176" y="196" opacity={stage === "collect" ? 1 : 0.35}>{L(lang, "تجمّع ←", "Collect ←")}</text>
          </g>
        </svg>

        {/* live stage banner + cloud charge */}
        <div className="flex items-center gap-3 border-t border-line px-4 py-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
            {stage === "evaporate" ? <Sun className="h-5 w-5" />
              : stage === "condense" ? <Droplets className="h-5 w-5" />
              : snowing ? <CloudSnow className="h-5 w-5" />
              : stage === "precipitate" ? <CloudRain className="h-5 w-5" />
              : <Waves className="h-5 w-5" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-sm font-bold text-ink">
              {L(lang, "المرحلة دلوقتي: ", "Happening now: ")}
              {lang === "ar" ? (STAGES.find((s) => s.id === stage)?.nameAr ?? "") : (STAGES.find((s) => s.id === stage)?.nameEn ?? "")}
            </p>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface2" role="img"
              aria-label={L(lang, `بخار الماء المخزّن في السحابة: ${charge}٪`, `Water vapour stored in the cloud: ${charge}%`)}>
              <div className="h-full rounded-full bg-accent transition-all duration-150" style={{ width: `${charge}%` }} />
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-goldsoft px-2.5 py-1 text-xs font-bold text-gold">
            {cycles} {L(lang, cycles === 1 ? "دورة كاملة" : "دورات كاملة", cycles === 1 ? "full cycle" : "full cycles")}
          </span>
        </div>
      </section>

      {/* ---------- controls ---------- */}
      <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setPlaying((p) => !p)}
            className="flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-bold text-white">
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {playing ? L(lang, "إيقاف مؤقت", "Pause") : L(lang, "تشغيل", "Play")}
          </button>
          <button type="button" onClick={reset}
            className="flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm font-bold text-ink">
            <RotateCcw className="h-4 w-4" />
            {L(lang, "من الأول", "Restart")}
          </button>
          {best > 0 && (
            <span className="flex items-center gap-1.5 text-xs font-bold text-gold">
              <Trophy className="h-4 w-4" />
              {L(lang, `أحسن جلسة: ${best} دورات`, `Best session: ${best} cycles`)}
            </span>
          )}
        </div>

        <label className="mt-4 block">
          <span className="mb-1.5 flex items-center justify-between text-sm font-bold text-ink">
            <span className="flex items-center gap-1.5">
              <Thermometer className="h-4 w-4 text-accent" />
              {L(lang, "حرارة الشمس", "Sun's heat")}
            </span>
            <span className="text-xs font-bold text-dim">
              {heat <= 2 ? L(lang, "باردة — ثلج فوق الجبل", "Cold — snow on the mountain")
                : heat >= 5 ? L(lang, "حارقة — تبخّر سريع جدًا", "Scorching — very fast evaporation")
                : L(lang, "معتدلة", "Moderate")}
            </span>
          </span>
          <input type="range" min={1} max={5} step={1} value={heat}
            onChange={(e) => setHeat(Number(e.target.value))}
            aria-label={L(lang, "حرارة الشمس", "Sun's heat")}
            className="w-full accent-[var(--accent)]" />
        </label>

        <label className="mt-3 block">
          <span className="mb-1.5 flex items-center justify-between text-sm font-bold text-ink">
            <span className="flex items-center gap-1.5">
              <Wind className="h-4 w-4 text-accent" />
              {L(lang, "سرعة الرياح", "Wind speed")}
            </span>
            <span className="text-xs font-bold text-dim">
              {wind === 0 ? L(lang, "ساكنة — المطر بيرجع للبحر", "Calm — rain falls back into the sea")
                : wind >= 4 ? L(lang, "عاصفة — السحابة بتطير بعيد", "Stormy — the cloud flies far inland")
                : L(lang, "نسيم بيودي السحابة لليابسة", "A breeze carries the cloud inland")}
            </span>
          </span>
          <input type="range" min={0} max={4} step={1} value={wind}
            onChange={(e) => setWind(Number(e.target.value))}
            aria-label={L(lang, "سرعة الرياح", "Wind speed")}
            className="w-full accent-[var(--accent)]" />
        </label>
        {stage === "precipitate" && wind === 0 && (
          <p className="mt-3 rounded-2xl bg-goldsoft px-3 py-2 text-xs leading-relaxed text-gold">
            {L(lang,
              "لاحظ: من غير رياح، السحابة فضلت فوق البحر والمطر نزل فيه تاني — واليابسة فضلت عطشانة. زوّد الرياح عشان المطر يوصل للأرض.",
              "Notice: with no wind, the cloud stayed over the sea and the rain fell straight back into it — the land stayed thirsty. Raise the wind so the rain reaches the land.")}
          </p>
        )}
      </section>

      {/* ---------- the four stages ---------- */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
        <Mountain className="h-5 w-5 text-accent" />
        {L(lang, "مراحل الدورة الأربع", "The four stages of the cycle")}
      </h2>
      <div className="grid grid-cols-4 gap-2" role="tablist"
        aria-label={L(lang, "مراحل دورة الماء", "Water cycle stages")}>
        {STAGES.map((s, i) => {
          const active = stage === s.id;
          const shown = shownStage.id === s.id;
          return (
            <button key={s.id} type="button" role="tab" aria-selected={shown}
              onClick={() => setPickedStage(s.id)}
              className={`flex flex-col items-center gap-1 rounded-2xl border px-2 py-3 text-center transition ${
                shown ? "border-accent bg-accentsoft" : "border-line bg-surface"
              }`}>
              <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-black ${
                active ? "bg-accent text-white" : "bg-surface2 text-dim"}`}>
                {i + 1}
              </span>
              <span className="text-xs font-bold leading-tight text-ink">
                {lang === "ar" ? s.nameAr : s.nameEn}
              </span>
              {active && (
                <span className="rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {L(lang, "دلوقتي", "Now")}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div key={shownStage.id} className="pop-in mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h3 className="font-display text-base font-bold text-ink">
          {lang === "ar" ? shownStage.nameAr : shownStage.nameEn}
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-dim">
          {lang === "ar" ? shownStage.descAr : shownStage.descEn}
        </p>
        <p className="mt-3 rounded-2xl bg-accentsoft px-3 py-2 text-xs leading-relaxed text-accent">
          {L(lang, "معلومة: ", "Fact: ")}{lang === "ar" ? shownStage.factAr : shownStage.factEn}
        </p>
        <button type="button" onClick={() => setPickedStage(null)}
          className="mt-3 text-xs font-bold text-accent">
          {L(lang, "تابع المرحلة الحالية تلقائيًا", "Follow the live stage automatically")}
        </button>
      </div>

      {/* ---------- quick quiz ---------- */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
        <Check className="h-5 w-5 text-accent" />
        {L(lang, "اختبار سريع", "Quick quiz")}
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
                ? L(lang, "ممتاز! فهمت دورة الماء من أولها لآخرها.", "Excellent! You understand the water cycle from start to finish.")
                : L(lang, "ارجع شغّل المحاكاة وراقب المراحل، وبعدين جرّب تاني.", "Run the simulation again, watch the stages, then try once more.")}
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
