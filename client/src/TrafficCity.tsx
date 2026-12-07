// مدينة المرور — the traffic city.
// (Feature #13 of the newly chosen features, 2026-12-07.)
//
// Four stations on real road safety. (1) A living intersection:
// two crossing roads, right-hand traffic, cars that queue at the
// stop line and a real signal cycle (green → amber → all-red →
// the other direction), plus a pedestrian request button — press
// it and the signals give you a dedicated all-red walk phase to
// cross on the zebra, exactly like a real push-button crossing.
// (2) The signs gallery: twelve real road signs drawn as they
// look on the street (stop octagon, give-way triangle, no entry,
// speed limit, no parking, pedestrian & school crossings,
// signals ahead, roadworks, slippery road, mandatory direction,
// no U-turn, roundabout), each with its family and meaning, and
// a guess-the-sign game. (3) Safe driving: the stopping-distance
// station on the real physics — reaction distance v·t plus
// braking distance v²/(2·μ·g) — with speed, driver state
// (alert / tired / on the phone) and a dry or wet road, so the
// cost of speed and distraction is a number you can see.
// (4) Six learn cards (the signals, crossing safely, sign
// families, seatbelts, phone & speed, bikes & night visibility).
//
// Six challenges and an 8-question final quiz (two of them
// computed from the stopping-distance laws). The quiz pays real
// account points server-side through recordChallengeResult (kind
// "traffic", 2 points per correct answer). Progress persists on
// the device; finishing all six challenges earns the
// «بطل السلامة المرورية» (Road Safety Champion) badge.

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Award, BookOpen, Car, Check, ChevronLeft, ChevronRight, Flag,
  Footprints, GraduationCap, Hand, Lightbulb, Moon, Pause, PersonStanding,
  Play, RotateCcw, ShieldCheck, Signpost, Sun, TrafficCone, Trophy, X,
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
const fmtStr = (lang: Lang, s: string) => (lang === "ar" ? arDigits(s) : s);
const fmtDec = (lang: Lang, n: number, digits = 1) => {
  const s = n.toFixed(digits);
  return lang === "ar" ? arDigits(s).replace(".", "٫") : s;
};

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
// Stopping-distance physics (shared by the station and the quiz).
// ------------------------------------------------------------------
const G = 9.81;
const MU_DRY = 0.7;
const MU_WET = 0.35;
/** Reaction distance (m): speed × reaction time. */
function reactionDistance(speedKmh: number, reactionSec: number): number {
  return (speedKmh / 3.6) * reactionSec;
}
/** Braking distance (m): v² / (2·μ·g). */
function brakingDistance(speedKmh: number, mu: number): number {
  const v = speedKmh / 3.6;
  return (v * v) / (2 * mu * G);
}

// ------------------------------------------------------------------
// Persistent device store.
// ------------------------------------------------------------------
interface TrafficStore {
  crossed: boolean;
  signsSeen: string[];
  guessBest: number;
  dangerSeen: boolean;
  cardsRead: number[];
  quizBest: number;
}

const STORE_KEY = "emtehanak-traffic-v1";
const EMPTY_STORE: TrafficStore = {
  crossed: false, signsSeen: [], guessBest: 0,
  dangerSeen: false, cardsRead: [], quizBest: 0,
};

function loadStore(): TrafficStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<TrafficStore>;
    return {
      crossed: p.crossed === true,
      signsSeen: Array.isArray(p.signsSeen)
        ? p.signsSeen.filter((x): x is string => typeof x === "string") : [],
      guessBest: typeof p.guessBest === "number" ? p.guessBest : 0,
      dangerSeen: p.dangerSeen === true,
      cardsRead: Array.isArray(p.cardsRead)
        ? p.cardsRead.filter((x): x is number => typeof x === "number") : [],
      quizBest: typeof p.quizBest === "number" ? p.quizBest : 0,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: TrafficStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Challenges — derived from the store, never checked off by hand.
// ------------------------------------------------------------------
interface ChallengeDef { id: string; ar: string; en: string; done: (s: TrafficStore) => boolean; progress: (s: TrafficStore) => string }

const CHALLENGES: ChallengeDef[] = [
  {
    id: "cross", ar: "اضغط زر عبور المشاة وعدّي الشارع بأمان على الخطوط البيضاء", en: "Press the pedestrian button and cross safely on the zebra",
    done: (s) => s.crossed, progress: (s) => `${s.crossed ? 1 : 0}/1`,
  },
  {
    id: "signs", ar: "افتح ٨ علامات مرور مختلفة واتعلم معناها", en: "Open 8 different road signs and learn their meanings",
    done: (s) => s.signsSeen.length >= 8, progress: (s) => `${Math.min(s.signsSeen.length, 8)}/8`,
  },
  {
    id: "guess", ar: "خمّن ٦ علامات صح على الأقل في لعبة «خمّن العلامة»", en: "Guess at least 6 signs right in Guess the Sign",
    done: (s) => s.guessBest >= 6, progress: (s) => `${Math.min(s.guessBest, 6)}/6`,
  },
  {
    id: "danger", ar: "خلّي مسافة التوقف تعدّي ٩٠ مترًا واكتشف الخطر بنفسك", en: "Push the stopping distance past 90 m and discover the danger",
    done: (s) => s.dangerSeen, progress: (s) => `${s.dangerSeen ? 1 : 0}/1`,
  },
  {
    id: "cards", ar: "اقرأ بطاقات التعلّم الست كلها", en: "Read all six learn cards",
    done: (s) => s.cardsRead.length >= 6, progress: (s) => `${Math.min(s.cardsRead.length, 6)}/6`,
  },
  {
    id: "quiz", ar: "هات ٦ من ٨ على الأقل في الاختبار الختامي", en: "Score at least 6 of 8 in the final quiz",
    done: (s) => s.quizBest >= 6, progress: (s) => `${Math.min(s.quizBest, 6)}/6`,
  },
];

// ------------------------------------------------------------------
// Station 1 — the living intersection.
// Signal cycle (seconds): NS green 7 → NS amber 2 → all-red 1.5 →
// EW green 7 → EW amber 2 → all-red 1.5 → repeat. A pedestrian
// request turns the next all-red into a 6-second walk phase with
// every car held at red. Cars drive on the right, queue behind
// each other and stop at the stop line before the zebra.
// ------------------------------------------------------------------
type Dir = "E" | "W" | "S" | "N";
type Phase = "nsGreen" | "nsAmber" | "allRed1" | "ewGreen" | "ewAmber" | "allRed2" | "walk";

const PHASE_SECONDS: Record<Phase, number> = {
  nsGreen: 7, nsAmber: 2, allRed1: 1.5, ewGreen: 7, ewAmber: 2, allRed2: 1.5, walk: 6,
};
const NEXT_PHASE: Record<Phase, Phase> = {
  nsGreen: "nsAmber", nsAmber: "allRed1", allRed1: "ewGreen",
  ewGreen: "ewAmber", ewAmber: "allRed2", allRed2: "nsGreen", walk: "nsGreen",
};

interface SimCar { id: number; dir: Dir; s: number; color: string }
interface SimState {
  phase: Phase;
  phaseT: number;
  cars: SimCar[];
  nextId: number;
  spawnT: number;
  pedRequested: boolean;
  pedProgress: number; // 0..1 across the zebra, -1 = waiting on the pavement
  crossedCount: number;
}

const CAR_COLORS = ["#c93a3a", "#2563eb", "#e0a83a", "#178a50", "#7c4dbd", "#e8e8e8", "#334155", "#e06ba8"];
// Distance (viewBox units) from entry to the stop line, and to exit.
const STOP_S: Record<Dir, number> = { E: 128, W: 128, S: 108, N: 108 };
const EXIT_S: Record<Dir, number> = { E: 405, W: 405, S: 365, N: 365 };
const CRUISE = 62; // units per second

function lightFor(phase: Phase, dir: Dir): "green" | "amber" | "red" {
  const ns = dir === "S" || dir === "N";
  if (ns) return phase === "nsGreen" ? "green" : phase === "nsAmber" ? "amber" : "red";
  return phase === "ewGreen" ? "green" : phase === "ewAmber" ? "amber" : "red";
}

function stepSim(prev: SimState, dt: number): SimState {
  let { phase, phaseT, pedRequested, pedProgress, crossedCount } = prev;
  phaseT += dt;
  if (phaseT >= PHASE_SECONDS[phase]) {
    phaseT = 0;
    const next = NEXT_PHASE[phase];
    if ((next === "ewGreen" || next === "nsGreen") && pedRequested && phase !== "walk") {
      phase = "walk";
      pedRequested = false;
      pedProgress = 0;
    } else {
      if (phase === "walk") {
        pedProgress = -1;
        crossedCount += 1;
      }
      phase = next;
    }
  }
  if (phase === "walk") {
    pedProgress = Math.min(1, phaseT / (PHASE_SECONDS.walk - 0.6));
  }

  // Spawn a car every ~1.7 s in a random direction with a clear entry.
  let { nextId, spawnT } = prev;
  spawnT -= dt;
  const cars = prev.cars.map((c) => ({ ...c }));
  if (spawnT <= 0) {
    spawnT = 1.4 + Math.random() * 0.9;
    const dirs: Dir[] = ["E", "W", "S", "N"];
    const dir = dirs[Math.floor(Math.random() * 4)] as Dir;
    if (!cars.some((c) => c.dir === dir && c.s < 52)) {
      cars.push({ id: nextId, dir, s: 0, color: CAR_COLORS[nextId % CAR_COLORS.length] as string });
      nextId += 1;
    }
  }

  // Move: cruise, but stop at the line on red (amber: stop unless
  // too close to brake safely) and queue behind the car ahead.
  for (const car of cars) {
    let speed = CRUISE;
    const light = lightFor(phase, car.dir);
    const distToLine = STOP_S[car.dir] - car.s;
    const mustStop = light === "red" || (light === "amber" && distToLine > 46);
    if (mustStop && distToLine > -2) {
      speed = Math.min(speed, Math.max(0, distToLine * 1.15));
    }
    const ahead = cars
      .filter((o) => o.dir === car.dir && o.id !== car.id && o.s > car.s)
      .sort((a, b) => a.s - b.s)[0];
    if (ahead) {
      const gap = ahead.s - car.s - 46;
      if (gap < 26) speed = Math.min(speed, Math.max(0, gap * 1.6));
    }
    car.s += speed * dt;
  }
  return {
    phase, phaseT, pedRequested, pedProgress, crossedCount,
    nextId, spawnT,
    cars: cars.filter((c) => c.s < EXIT_S[c.dir]),
  };
}

function carXY(car: SimCar): { x: number; y: number; rotate: number } {
  switch (car.dir) {
    case "E": return { x: -34 + car.s, y: 173, rotate: 0 };
    case "W": return { x: 374 - car.s, y: 127, rotate: 180 };
    case "S": return { x: 147, y: -34 + car.s, rotate: 90 };
    case "N": return { x: 193, y: 334 - car.s, rotate: -90 };
  }
}

function SignalHead({ x, y, state }: { x: number; y: number; state: "green" | "amber" | "red" }) {
  const lamp = (cy: number, color: string, on: boolean) => (
    <circle cx={x} cy={cy} r={5.2} fill={color} opacity={on ? 1 : 0.18} />
  );
  return (
    <g>
      <rect x={x - 8} y={y - 21} width={16} height={42} rx={5} fill="#1f2937" />
      {lamp(y - 13, "#e5484d", state === "red")}
      {lamp(y, "#f5b301", state === "amber")}
      {lamp(y + 13, "#30a46c", state === "green")}
    </g>
  );
}

function Intersection({ lang, onCrossed }: { lang: Lang; onCrossed: () => void }) {
  const [playing, setPlaying] = useState(true);
  const [sim, setSim] = useState<SimState>({
    phase: "nsGreen", phaseT: 0, cars: [], nextId: 1, spawnT: 0.2,
    pedRequested: false, pedProgress: -1, crossedCount: 0,
  });
  const crossedRef = useRef(0);

  useEffect(() => {
    if (!playing) return;
    const iv = setInterval(() => setSim((prev) => stepSim(prev, 0.05)), 50);
    return () => clearInterval(iv);
  }, [playing]);

  useEffect(() => {
    if (sim.crossedCount > crossedRef.current) {
      crossedRef.current = sim.crossedCount;
      onCrossed();
    }
  }, [sim.crossedCount, onCrossed]);

  const nsLight = lightFor(sim.phase, "S");
  const ewLight = lightFor(sim.phase, "E");
  const walking = sim.phase === "walk";
  const pedY = sim.pedProgress >= 0 ? 216 - sim.pedProgress * 132 : 216;
  const phaseLabel = walking
    ? L(lang, "المشاة بيعدّوا — كل العربيات واقفة", "Pedestrians crossing — every car held")
    : sim.phase === "nsGreen" || sim.phase === "nsAmber"
      ? L(lang, "الطريق الرأسي ماشي والأفقي واقف", "Vertical road flowing, horizontal held")
      : sim.phase === "ewGreen" || sim.phase === "ewAmber"
        ? L(lang, "الطريق الأفقي ماشي والرأسي واقف", "Horizontal road flowing, vertical held")
        : L(lang, "لحظة أمان: الكل أحمر قبل ما الاتجاه التاني يتحرك", "Safety pause: all red before the other direction moves");

  const zebraH = (x0: number) => [0, 1, 2, 3, 4].map((i) => (
    <rect key={i} x={x0} y={110 + i * 17} width={15} height={9} fill="#f8fafc" opacity={0.92} />
  ));
  const zebraV = (y0: number) => [0, 1, 2, 3, 4].map((i) => (
    <rect key={i} x={130 + i * 17} y={y0} width={9} height={15} fill="#f8fafc" opacity={0.92} />
  ));

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <TrafficCone className="h-5 w-5 text-accent" />
        {L(lang, "التقاطع الحي — إشارات المرور", "The living intersection — traffic signals")}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "تقاطع حقيقي شغال قدامك: الأخضر يعني امشِ، والأصفر يعني استعد تقف (مش «زوّد السرعة»!)، والأحمر قف تمامًا قبل الخط الأبيض. لاحظ لحظة «الكل أحمر» بين الاتجاهين — دي لحظة أمان عشان آخر عربية تخلّص التقاطع. واضغط زر عبور المشاة وشوف الإشارة وهي بتديك وقتك الآمن للعبور على الخطوط البيضاء.",
          "A real intersection running in front of you: green means go, amber means prepare to stop (not “speed up”!), red means stop fully before the white line. Notice the all-red pause between directions — a safety moment so the last car clears the junction. Press the pedestrian button and watch the signals give you a safe crossing phase on the zebra.")}
      </p>

      <div className="mt-3 overflow-hidden rounded-2xl border border-line">
        <svg viewBox="0 0 340 300" className="w-full select-none" role="img"
          aria-label={L(lang, "تقاطع طرق بإشارات مرور وسيارات وممر مشاة", "A road intersection with traffic signals, cars and a pedestrian crossing")}>
          <rect x={0} y={0} width={340} height={300} fill="#9db98a" />
          {/* pavements / blocks */}
          <rect x={8} y={8} width={108} height={88} rx={8} fill="#cbd5c0" />
          <rect x={224} y={8} width={108} height={88} rx={8} fill="#cbd5c0" />
          <rect x={8} y={204} width={108} height={88} rx={8} fill="#cbd5c0" />
          <rect x={224} y={204} width={108} height={88} rx={8} fill="#cbd5c0" />
          {/* roads */}
          <rect x={0} y={104} width={340} height={92} fill="#3f4756" />
          <rect x={124} y={0} width={92} height={300} fill="#3f4756" />
          {/* centre dashes */}
          {[6, 34, 62, 90, 238, 266, 294, 322].map((x) => (
            <rect key={`h${x}`} x={x} y={148.5} width={16} height={3} fill="#f5b301" />
          ))}
          {[6, 34, 62, 226, 254, 282].map((y) => (
            <rect key={`v${y}`} x={168.5} y={y} width={3} height={16} fill="#f5b301" />
          ))}
          {/* zebras */}
          {zebraH(103)}
          {zebraH(222)}
          {zebraV(83)}
          {zebraV(202)}
          {/* stop lines */}
          <rect x={94} y={152} width={5} height={40} fill="#f8fafc" />
          <rect x={241} y={108} width={5} height={40} fill="#f8fafc" />
          <rect x={128} y={74} width={40} height={5} fill="#f8fafc" />
          <rect x={172} y={221} width={40} height={5} fill="#f8fafc" />
          {/* cars */}
          {sim.cars.map((car) => {
            const { x, y, rotate } = carXY(car);
            return (
              <g key={car.id} transform={`translate(${x} ${y}) rotate(${rotate})`}>
                <rect x={-17} y={-8.5} width={34} height={17} rx={5} fill={car.color} stroke="rgba(0,0,0,0.35)" />
                <rect x={-6} y={-6.5} width={13} height={13} rx={3} fill="#bae6fd" opacity={0.9} />
                <circle cx={15.5} cy={-5} r={2} fill="#fef9c3" />
                <circle cx={15.5} cy={5} r={2} fill="#fef9c3" />
              </g>
            );
          })}
          {/* pedestrian */}
          <g transform={`translate(110.5 ${pedY})`}>
            <circle cx={0} cy={-11} r={4.6} fill="#f2c49b" stroke="rgba(0,0,0,0.3)" />
            <path d="M0 -6 L0 3 M0 -3 L-5 2 M0 -3 L5 2 M0 3 L-4.5 11 M0 3 L4.5 11"
              stroke="#0e6b5c" strokeWidth={3.4} strokeLinecap="round" fill="none" />
          </g>
          {/* signal heads */}
          <SignalHead x={112} y={88} state={ewLight} />
          <SignalHead x={228} y={212} state={ewLight} />
          <SignalHead x={228} y={88} state={nsLight} />
          <SignalHead x={112} y={212} state={nsLight} />
        </svg>
      </div>

      <p className="mt-2.5 flex items-center gap-2 text-sm font-bold text-ink" role="status">
        {walking
          ? <PersonStanding className="h-5 w-5 shrink-0" style={{ color: "var(--good)" }} />
          : <Car className="h-5 w-5 shrink-0 text-accent" />}
        {phaseLabel}
        <span className="ms-auto shrink-0 text-dim">
          {L(lang, `عبور آمن: ${fmtNum(lang, sim.crossedCount)}`, `Safe crossings: ${sim.crossedCount}`)}
        </span>
      </p>

      <div className="mt-3 flex gap-2">
        <button type="button"
          disabled={sim.pedRequested || walking}
          onClick={() => setSim((prev) => ({ ...prev, pedRequested: true }))}
          className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-3 font-display font-bold text-white disabled:opacity-50">
          <Footprints className="h-5 w-5" />
          {walking
            ? L(lang, "بتعدّي دلوقتي بأمان…", "Crossing safely now…")
            : sim.pedRequested
              ? L(lang, "طلبك اتسجل — استنى الإشارة", "Request noted — wait for your signal")
              : L(lang, "اضغط زر عبور المشاة", "Press the pedestrian button")}
        </button>
        <button type="button" onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? L(lang, "إيقاف مؤقت", "Pause") : L(lang, "تشغيل", "Play")}
          className="flex min-h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-line bg-bg text-ink">
          {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
        </button>
      </div>
      <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
        <Hand className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--bad)" }} />
        {L(lang, "إشارة المشاة الحمراء (اليد) معناها «ما تعدّيش» حتى لو الشارع فاضي — والأخضر المتحرك هو إذنك. الزر مش بيوقف العربيات فورًا؛ بيطلب دورك في الدورة بأمان.",
            "The red pedestrian signal (the hand) means “do not cross” even if the street looks empty — the green walking figure is your permission. The button does not stop cars instantly; it books your turn in the cycle, safely.")}
      </p>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 2 — the signs gallery + guess-the-sign game.
// Twelve real signs, drawn as they look on the street, grouped by
// family: regulatory (red circle / octagon / triangle), warning
// (red-bordered triangle), informative & mandatory (blue).
// ------------------------------------------------------------------
interface SignDef {
  id: string;
  ar: string; en: string;
  familyAr: string; familyEn: string;
  meaningAr: string; meaningEn: string;
}

const SIGNS: SignDef[] = [
  { id: "stop", ar: "قف", en: "Stop", familyAr: "إلزامية", familyEn: "Regulatory",
    meaningAr: "قف وقوفًا تامًا قبل الخط، وبص يمين وشمال، وما تتحركش غير لما الطريق يفضى. شكلها المثمن الأحمر معروف في العالم كله حتى لو التلج غطى الكلمة.",
    meaningEn: "Come to a complete stop before the line, look both ways, and move only when the road is clear. Its red octagon is recognised worldwide, even if snow covers the word." },
  { id: "giveway", ar: "افسح الطريق", en: "Give way", familyAr: "إلزامية", familyEn: "Regulatory",
    meaningAr: "هدّي واستعد تقف، وسيب العربيات اللي على الطريق الرئيسي تعدي الأول. المثلث المقلوب شكله الوحيد كده عشان يتعرف حتى من ضهره.",
    meaningEn: "Slow down, be ready to stop, and let traffic on the main road pass first. The upside-down triangle is unique so you can recognise it even from behind." },
  { id: "noentry", ar: "ممنوع الدخول", en: "No entry", familyAr: "إلزامية", familyEn: "Regulatory",
    meaningAr: "ممنوع تدخل الشارع ده خالص — غالبًا شارع اتجاه واحد والعربيات جاية في وشك. الدائرة الحمراء دايمًا معناها «ممنوع».",
    meaningEn: "Do not enter this street at all — usually a one-way street with traffic coming towards you. A red circle always means “forbidden”." },
  { id: "speed60", ar: "السرعة القصوى ٦٠", en: "Speed limit 60", familyAr: "إلزامية", familyEn: "Regulatory",
    meaningAr: "أقصى سرعة مسموحة ٦٠ كم/ساعة. ده حد أقصى مش هدف — في المطر أو الزحمة السرعة الآمنة أقل من كده بكتير.",
    meaningEn: "Maximum speed 60 km/h. It is a ceiling, not a target — in rain or crowds the safe speed is far lower." },
  { id: "noparking", ar: "ممنوع الانتظار", en: "No parking", familyAr: "إلزامية", familyEn: "Regulatory",
    meaningAr: "ممنوع تركن عربيتك هنا. الركن الغلط بيضيّق الشارع وبيحجب الرؤية عن اللي بيعدّي واللي سايق.",
    meaningEn: "No parking here. Badly parked cars narrow the street and block the view of people crossing and driving." },
  { id: "nouTurn", ar: "ممنوع الدوران للخلف", en: "No U-turn", familyAr: "إلزامية", familyEn: "Regulatory",
    meaningAr: "ممنوع تلف وترجع في الاتجاه المعاكس هنا — الدوران المفاجئ من أخطر المناورات لأنه بيقطع طريق العربيات الجاية.",
    meaningEn: "No turning back in the opposite direction here — a sudden U-turn cuts across oncoming traffic and is one of the most dangerous manoeuvres." },
  { id: "pedcross", ar: "ممر عبور مشاة", en: "Pedestrian crossing", familyAr: "تحذيرية", familyEn: "Warning",
    meaningAr: "قدامك ممر عبور مشاة — هدّي واستعد تقف، لأن حد ممكن يعدّي في أي لحظة، خصوصًا الأطفال وكبار السن.",
    meaningEn: "A pedestrian crossing is ahead — slow down and be ready to stop, because someone may cross at any moment, especially children and older people." },
  { id: "school", ar: "منطقة مدارس", en: "School zone", familyAr: "تحذيرية", familyEn: "Warning",
    meaningAr: "مدرسة قريبة وأطفال حوالين الطريق. الأطفال ممكن يجروا فجأة ورا كورة من غير ما يبصوا — هدّي جدًا وخليك جاهز تفرمل.",
    meaningEn: "A school is near and children are around the road. A child may dash after a ball without looking — slow right down and be ready to brake." },
  { id: "signals", ar: "إشارة مرور قدامك", en: "Traffic signals ahead", familyAr: "تحذيرية", familyEn: "Warning",
    meaningAr: "في إشارة مرور قدامك على الطريق — استعد تقف لو قلبت حمراء، وما تزودش السرعة عشان «تلحق» الأخضر.",
    meaningEn: "Traffic lights are ahead — be ready to stop if they turn red, and never speed up to “catch” the green." },
  { id: "roadworks", ar: "أعمال طريق", en: "Roadworks", familyAr: "تحذيرية", familyEn: "Warning",
    meaningAr: "عمال وحفريات ومعدات على الطريق. هدّي، وسيب مسافة، وخلي بالك من العمال والأقماع والحصى المتطاير.",
    meaningEn: "Workers, digging and machinery on the road. Slow down, keep your distance, and watch for workers, cones and loose gravel." },
  { id: "slippery", ar: "طريق زلق", en: "Slippery road", familyAr: "تحذيرية", familyEn: "Warning",
    meaningAr: "سطح الطريق بيزحلق — مطر أو زيت أو رمل. مسافة الفرملة بتطول جدًا، فهدّي وسيب مسافة أكبر بكتير من المعتاد.",
    meaningEn: "The road surface is slippery — rain, oil or sand. Braking distances grow a lot, so slow down and leave a much bigger gap than usual." },
  { id: "roundabout", ar: "دوار قدامك", en: "Roundabout ahead", familyAr: "تحذيرية", familyEn: "Warning",
    meaningAr: "دوار (ميدان) قدامك: هدّي، وافسح الطريق للعربيات اللي جوه الدوار، وادخل لما تلاقي فجوة آمنة، وامشِ عكس عقارب الساعة.",
    meaningEn: "A roundabout is ahead: slow down, give way to traffic already on it, enter when there is a safe gap, and travel anti-clockwise." },
];

function SignArt({ id, size = 64 }: { id: string; size?: number }) {
  const red = "#d92d20";
  const blue = "#175cd3";
  const common = { width: size, height: size, viewBox: "0 0 64 64", "aria-hidden": true } as const;
  const warnTriangle = (children: ReactNode) => (
    <svg {...common}>
      <path d="M32 5 L60 55 L4 55 Z" fill="#fff" stroke={red} strokeWidth={5} strokeLinejoin="round" />
      {children}
    </svg>
  );
  switch (id) {
    case "stop":
      return (
        <svg {...common}>
          <polygon points="22,4 42,4 60,22 60,42 42,60 22,60 4,42 4,22" fill={red} stroke="#fff" strokeWidth={2.5} />
          <text x={32} y={38} textAnchor="middle" fontSize={13} fontWeight={900} fill="#fff">STOP</text>
        </svg>
      );
    case "giveway":
      return (
        <svg {...common}>
          <path d="M4 8 L60 8 L32 58 Z" fill="#fff" stroke={red} strokeWidth={6} strokeLinejoin="round" />
        </svg>
      );
    case "noentry":
      return (
        <svg {...common}>
          <circle cx={32} cy={32} r={28} fill={red} />
          <rect x={12} y={27} width={40} height={10} rx={2} fill="#fff" />
        </svg>
      );
    case "speed60":
      return (
        <svg {...common}>
          <circle cx={32} cy={32} r={28} fill="#fff" stroke={red} strokeWidth={7} />
          <text x={32} y={41} textAnchor="middle" fontSize={22} fontWeight={900} fill="#111">60</text>
        </svg>
      );
    case "noparking":
      return (
        <svg {...common}>
          <circle cx={32} cy={32} r={28} fill="#fff" stroke={red} strokeWidth={6} />
          <text x={32} y={43} textAnchor="middle" fontSize={30} fontWeight={900} fill="#111">P</text>
          <line x1={14} y1={50} x2={50} y2={14} stroke={red} strokeWidth={6} />
        </svg>
      );
    case "nouTurn":
      return (
        <svg {...common}>
          <circle cx={32} cy={32} r={28} fill="#fff" stroke={red} strokeWidth={6} />
          <path d="M24 46 L24 26 a8 8 0 0 1 16 0 L40 38" fill="none" stroke="#111" strokeWidth={5} strokeLinecap="round" />
          <path d="M33 32 L40 41 L47 32 Z" fill="#111" />
          <line x1={14} y1={50} x2={50} y2={14} stroke={red} strokeWidth={6} />
        </svg>
      );
    case "pedcross":
      return warnTriangle(
        <g stroke="#111" strokeWidth={3.6} strokeLinecap="round" fill="none">
          <circle cx={32} cy={26} r={3.6} fill="#111" stroke="none" />
          <path d="M32 30 L32 39 M32 33 L26 38 M32 33 L38 37 M32 39 L27 48 M32 39 L37 48" />
          <path d="M20 52 L44 52" strokeWidth={3} />
        </g>,
      );
    case "school":
      return warnTriangle(
        <g stroke="#111" strokeWidth={3.2} strokeLinecap="round" fill="none">
          <circle cx={26} cy={28} r={3.2} fill="#111" stroke="none" />
          <path d="M26 32 L26 40 M26 35 L21 39 M26 35 L32 38 M26 40 L22 48 M26 40 L30 48" />
          <circle cx={40} cy={31} r={2.8} fill="#111" stroke="none" />
          <path d="M40 35 L40 42 M40 42 L36 49 M40 42 L44 49" />
        </g>,
      );
    case "signals":
      return warnTriangle(
        <g>
          <rect x={26} y={20} width={12} height={30} rx={3} fill="#1f2937" />
          <circle cx={32} cy={27} r={3.4} fill="#e5484d" />
          <circle cx={32} cy={35} r={3.4} fill="#f5b301" />
          <circle cx={32} cy={43} r={3.4} fill="#30a46c" />
        </g>,
      );
    case "roadworks":
      return warnTriangle(
        <g stroke="#111" strokeWidth={3.4} strokeLinecap="round" fill="none">
          <circle cx={28} cy={26} r={3.4} fill="#111" stroke="none" />
          <path d="M28 30 L30 40 M30 40 L25 49 M30 40 L35 49 M29 34 L40 30" />
          <path d="M40 30 L46 46 L40 46 Z" fill="#111" stroke="none" />
        </g>,
      );
    case "slippery":
      return warnTriangle(
        <g>
          <rect x={20} y={36} width={24} height={8} rx={3} fill="#111" />
          <rect x={26} y={29} width={12} height={8} rx={2.5} fill="#111" />
          <path d="M18 50 q4 -4 8 0 q4 4 8 0 q4 -4 8 0" fill="none" stroke="#111" strokeWidth={2.8} strokeLinecap="round" />
        </g>,
      );
    case "roundabout":
      return warnTriangle(
        <g fill="none" stroke="#111" strokeWidth={3.6} strokeLinecap="round">
          <path d="M32 24 a11 11 0 1 1 -10 14" />
          <path d="M17 32 L22 40 L28 34" fill="#111" stroke="none" />
          <circle cx={32} cy={35} r={2.6} fill={blue} stroke="none" />
        </g>,
      );
    default:
      return (
        <svg {...common}><circle cx={32} cy={32} r={26} fill={blue} /></svg>
      );
  }
}

function SignsGallery({ lang, seen, onSeen }: {
  lang: Lang;
  seen: string[];
  onSeen: (id: string) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = SIGNS.find((s) => s.id === openId);
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Signpost className="h-5 w-5 text-accent" />
        {L(lang, "معرض علامات المرور", "Road signs gallery")}
        <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, seen.length)}/{fmtNum(lang, SIGNS.length)}</span>
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "العلامات بتتكلم بلغة الأشكال والألوان: الدائرة الحمراء «ممنوع»، والمثلث الأحمر «خلي بالك، خطر قدامك»، والأزرق «معلومة أو اتجاه إجباري». اضغط أي علامة عشان تعرف اسمها ومعناها.",
            "Signs speak in shapes and colours: a red circle means “forbidden”, a red triangle means “warning, danger ahead”, and blue means “information or mandatory direction”. Tap any sign to learn its name and meaning.")}
      </p>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {SIGNS.map((sign) => {
          const isOpen = openId === sign.id;
          const isSeen = seen.includes(sign.id);
          return (
            <button key={sign.id} type="button"
              onClick={() => { setOpenId(isOpen ? null : sign.id); onSeen(sign.id); }}
              aria-label={L(lang, sign.ar, sign.en)} aria-expanded={isOpen}
              className="relative flex min-h-16 items-center justify-center rounded-2xl border-2 p-1.5"
              style={{
                borderColor: isOpen ? "var(--accent)" : "var(--border)",
                background: isOpen ? "var(--accent-soft)" : "var(--bg)",
              }}>
              <SignArt id={sign.id} size={52} />
              {isSeen && (
                <span className="absolute end-1 top-1 flex h-4 w-4 items-center justify-center rounded-full"
                  style={{ background: "var(--good-soft)", color: "var(--good)" }}>
                  <Check className="h-3 w-3" />
                </span>
              )}
            </button>
          );
        })}
      </div>
      {open && (
        <div className="pop-in mt-3 flex gap-3 rounded-2xl border border-line bg-bg p-3.5" role="status">
          <div className="shrink-0"><SignArt id={open.id} size={64} /></div>
          <div className="min-w-0">
            <p className="font-display text-base font-black text-ink">
              {L(lang, open.ar, open.en)}
              <span className="ms-2 rounded-full px-2 py-0.5 text-xs font-bold"
                style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                {L(lang, open.familyAr, open.familyEn)}
              </span>
            </p>
            <p className="mt-1 text-sm leading-relaxed text-dim">{L(lang, open.meaningAr, open.meaningEn)}</p>
          </div>
        </div>
      )}
    </section>
  );
}

function GuessSign({ lang, onScore }: { lang: Lang; onScore: (score: number) => void }) {
  const [round, setRound] = useState<{ sign: SignDef; options: SignDef[] }[]>([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const started = round.length > 0;
  const done = started && idx >= round.length;
  const current = round[idx];

  const start = () => {
    const pickedSigns = shuffle(SIGNS).slice(0, 8);
    setRound(pickedSigns.map((sign) => ({
      sign,
      options: shuffle([sign, ...shuffle(SIGNS.filter((s) => s.id !== sign.id)).slice(0, 3)]),
    })));
    setIdx(0); setPicked(null); setScore(0);
  };

  const pick = (id: string) => {
    if (picked !== null || !current) return;
    setPicked(id);
    const nextScore = score + (id === current.sign.id ? 1 : 0);
    if (id === current.sign.id) setScore(nextScore);
    setTimeout(() => {
      setPicked(null);
      setIdx(idx + 1);
      if (idx + 1 >= round.length) onScore(nextScore);
    }, 1000);
  };

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Signpost className="h-5 w-5 text-accent" />
        {L(lang, "لعبة «خمّن العلامة»", "Guess the Sign game")}
        {started && !done && <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, idx + 1)}/{fmtNum(lang, round.length)}</span>}
      </h2>
      {!started && (
        <div className="pop-in mt-3 text-center">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang, "٨ علامات، كل واحدة بأربع اختيارات — هات ٦ صح على الأقل عشان تخلّص التحدي.",
                "8 signs, four choices each — get at least 6 right to finish the challenge.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Play className="h-5 w-5" /> {L(lang, "ابدأ اللعبة", "Start the game")}
          </button>
        </div>
      )}
      {started && !done && current && (
        <div className="pop-in mt-3" key={idx}>
          <div className="flex justify-center rounded-2xl border border-line bg-bg py-4">
            <SignArt id={current.sign.id} size={104} />
          </div>
          <p className="mt-3 text-center font-display text-base font-bold text-ink">
            {L(lang, "العلامة دي معناها إيه؟", "What does this sign mean?")}
          </p>
          <div className="mt-2.5 grid gap-2">
            {current.options.map((opt) => {
              const isAnswer = opt.id === current.sign.id;
              const isPicked = picked === opt.id;
              return (
                <button key={opt.id} type="button" onClick={() => pick(opt.id)} disabled={picked !== null}
                  className="min-h-12 rounded-2xl border-2 px-4 text-start font-display text-base font-bold text-ink"
                  style={{
                    borderColor: picked !== null && isAnswer ? "var(--good)" : isPicked ? "var(--bad)" : "var(--border)",
                    background: picked !== null && isAnswer ? "var(--good-soft)" : isPicked ? "var(--bad-soft)" : "var(--bg)",
                  }}>
                  {L(lang, opt.ar, opt.en)}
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
            {L(lang, `خمّنت ${fmtNum(lang, score)} من ${fmtNum(lang, round.length)} صح`, `You guessed ${score} of ${round.length} right`)}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <RotateCcw className="h-5 w-5" /> {L(lang, "جولة جديدة", "New round")}
          </button>
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------------
// Station 3 — safe driving: stopping distance on real physics.
// Reaction distance = v·t; braking distance = v²/(2·μ·g), with
// μ = 0.70 dry asphalt, 0.35 wet. Driver state sets reaction
// time: alert 1.0 s, tired 1.5 s, looking at a phone 2.5 s.
// ------------------------------------------------------------------
type DriverState = "alert" | "tired" | "phone";
const REACTION: Record<DriverState, number> = { alert: 1.0, tired: 1.5, phone: 2.5 };

function StoppingDistance({ lang, onTotal }: { lang: Lang; onTotal: (total: number) => void }) {
  const [speed, setSpeed] = useState(60);
  const [driver, setDriver] = useState<DriverState>("alert");
  const [wet, setWet] = useState(false);
  const reaction = reactionDistance(speed, REACTION[driver]);
  const braking = brakingDistance(speed, wet ? MU_WET : MU_DRY);
  const total = reaction + braking;
  const scale = 170; // metres across the bar

  const apply = (nextSpeed: number, nextDriver: DriverState, nextWet: boolean) => {
    setSpeed(nextSpeed); setDriver(nextDriver); setWet(nextWet);
    onTotal(reactionDistance(nextSpeed, REACTION[nextDriver])
      + brakingDistance(nextSpeed, nextWet ? MU_WET : MU_DRY));
  };

  const driverBtn = (id: DriverState, ar: string, en: string) => (
    <button key={id} type="button" onClick={() => apply(speed, id, wet)}
      aria-pressed={driver === id}
      className="min-h-11 flex-1 rounded-2xl border-2 px-2 font-display text-sm font-bold text-ink"
      style={{
        borderColor: driver === id ? "var(--accent)" : "var(--border)",
        background: driver === id ? "var(--accent-soft)" : "var(--bg)",
      }}>
      {L(lang, ar, en)}
    </button>
  );

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <ShieldCheck className="h-5 w-5 text-accent" />
        {L(lang, "القيادة الآمنة — مسافة التوقف", "Safe driving — stopping distance")}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "لما تشوف خطر، العربية ما بتقفش فورًا: الأول بتمشي «مسافة رد الفعل» على ما مخك يقرر ورجلك تدوس فرامل، وبعدين «مسافة الفرملة» على ما العجلات تقف فعلًا. جرّب السرعة وحالة السائق والطريق وشوف المجموع بيكبر إزاي — مضاعفة السرعة بتربّع مسافة الفرملة!",
            "When danger appears, a car does not stop instantly: first it travels the reaction distance while your brain decides and your foot moves, then the braking distance while the wheels actually stop. Try the speed, the driver's state and the road, and watch the total grow — doubling the speed quadruples the braking distance!")}
      </p>

      <div className="mt-4">
        <label htmlFor="traffic-speed" className="flex items-center justify-between font-display text-sm font-bold text-ink">
          {L(lang, "سرعة العربية", "Car speed")}
          <span dir="ltr">{fmtNum(lang, speed)} km/h</span>
        </label>
        <input id="traffic-speed" type="range" min={20} max={120} step={10} value={speed}
          onChange={(e) => apply(Number(e.target.value), driver, wet)}
          className="mt-1.5 w-full accent-[var(--accent)]" />
      </div>

      <div className="mt-3 flex gap-2" role="group" aria-label={L(lang, "حالة السائق", "Driver state")}>
        {driverBtn("alert", "منتبه (ثانية)", "Alert (1 s)")}
        {driverBtn("tired", "تعبان (١٫٥ ث)", "Tired (1.5 s)")}
        {driverBtn("phone", "بيبص في الموبايل (٢٫٥ ث)", "On the phone (2.5 s)")}
      </div>
      <div className="mt-2 flex gap-2" role="group" aria-label={L(lang, "حالة الطريق", "Road condition")}>
        <button type="button" onClick={() => apply(speed, driver, false)} aria-pressed={!wet}
          className="min-h-11 flex-1 rounded-2xl border-2 px-2 font-display text-sm font-bold text-ink"
          style={{ borderColor: !wet ? "var(--accent)" : "var(--border)", background: !wet ? "var(--accent-soft)" : "var(--bg)" }}>
          {L(lang, "طريق ناشف", "Dry road")}
        </button>
        <button type="button" onClick={() => apply(speed, driver, true)} aria-pressed={wet}
          className="min-h-11 flex-1 rounded-2xl border-2 px-2 font-display text-sm font-bold text-ink"
          style={{ borderColor: wet ? "var(--accent)" : "var(--border)", background: wet ? "var(--accent-soft)" : "var(--bg)" }}>
          {L(lang, "طريق مبلول (مطر)", "Wet road (rain)")}
        </button>
      </div>

      <div className="mt-4" dir="ltr">
        <div className="flex h-9 w-full overflow-hidden rounded-xl border border-line bg-bg">
          <div className="flex items-center justify-center text-xs font-black text-white transition-all duration-300"
            style={{ width: `${Math.min(100, (reaction / scale) * 100)}%`, background: "#e0a83a", minWidth: reaction > 0 ? 34 : 0 }}>
            {fmtDec(lang, reaction, 0)} m
          </div>
          <div className="flex items-center justify-center text-xs font-black text-white transition-all duration-300"
            style={{ width: `${Math.min(100, (braking / scale) * 100)}%`, background: "#c93a3a", minWidth: braking > 0 ? 34 : 0 }}>
            {fmtDec(lang, braking, 0)} m
          </div>
        </div>
        <div className="mt-1.5 flex justify-between text-xs font-bold text-dim">
          <span>{L(lang, "مسافة رد الفعل", "Reaction distance")}</span>
          <span>{L(lang, "مسافة الفرملة", "Braking distance")}</span>
        </div>
      </div>

      <p className="mt-3 rounded-2xl p-3 text-center font-display text-base font-black text-ink"
        style={{ background: total >= 90 ? "var(--bad-soft)" : total >= 45 ? "var(--gold-soft)" : "var(--good-soft)" }} role="status">
        {L(lang, `مسافة التوقف الكلية: ${fmtDec(lang, total, 0)} مترًا — يعني حوالي ${fmtDec(lang, total / 4.5, 0)} عربيات ورا بعض!`,
            `Total stopping distance: ${total.toFixed(0)} m — about ${(total / 4.5).toFixed(0)} cars in a row!`)}
      </p>
      <p className="mt-2 text-xs leading-relaxed text-dim">
        {L(lang, "عشان كده بنسيب مسافة أمان ورا العربية اللي قدامنا، وبنهدّي في المطر، والموبايل ممنوع تمامًا أثناء القيادة: ثانيتين ونص بص في الموبايل على سرعة ٩٠ يعني ٦٢ مترًا ماشيهم وانت مغمّض!",
            "That is why we leave a safety gap behind the car ahead, slow down in rain, and never touch a phone while driving: 2.5 seconds looking at a phone at 90 km/h means 62 metres travelled with your eyes closed!")}
      </p>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 4 — learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS: { ar: string; en: string; bodyAr: string; bodyEn: string }[] = [
  {
    ar: "ألوان الإشارة التلاتة", en: "The three signal colours",
    bodyAr: "الأحمر: قف تمامًا قبل الخط الأبيض. الأصفر (الكهرماني): الإشارة هتقلب حمراء — قف لو تقدر بأمان، وهو مش دعوة تزود السرعة. الأخضر: امشِ بعد ما تتأكد إن التقاطع فاضي. وبين كل اتجاه والتاني في لحظة «الكل أحمر» عشان آخر عربية تخلّص عبورها بأمان. أول إشارة مرور في العالم اتركبت في لندن سنة ١٨٦٨ وكانت بتشتغل بالغاز!",
    bodyEn: "Red: stop fully before the white line. Amber: the light is about to turn red — stop if you safely can; it is not an invitation to speed up. Green: go, once you have checked the junction is clear. Between directions there is an all-red pause so the last car can finish crossing safely. The world's first traffic light was installed in London in 1868 and ran on gas!",
  },
  {
    ar: "اعبر الشارع بأمان", en: "Cross the street safely",
    bodyAr: "قف على الرصيف، وبص شمال ثم يمين ثم شمال تاني (العربيات الأقرب ليك جاية من شمالك لأننا بنسوق على اليمين)، واسمع كويس، واعبر من ممر المشاة أو الكوبري لو موجود، وامشِ بسرعة ثابتة من غير جري ومن غير ما تبص في الموبايل. ما تعدّيش من بين عربيات واقفة أو ورا أتوبيس — السائق مش شايفك وانت مش شايفه. وامسك إيد طفل صغير دايمًا وخلّيه على الناحية البعيدة عن العربيات.",
    bodyEn: "Stop at the kerb, look left, then right, then left again (the nearest traffic comes from your left because we drive on the right), listen carefully, cross at a zebra or bridge if there is one, and walk steadily without running or looking at your phone. Never cross between parked cars or behind a bus — the driver cannot see you and you cannot see them. Always hold a small child's hand, on the side away from traffic.",
  },
  {
    ar: "عائلات العلامات", en: "Sign families",
    bodyAr: "العلامات مصممة تتعرف من شكلها ولونها حتى من بعيد أو في الضلمة: المثلث الأحمر تحذير من خطر قدامك (مدارس، طريق زلق، أعمال طريق). الدائرة الحمراء منع أو حد أقصى (ممنوع الدخول، ممنوع الانتظار، السرعة القصوى). المثمن الأحمر «قف» والمثلث المقلوب «افسح الطريق» — شكلين ما بيتكرروش. والأزرق معلومة أو اتجاه إجباري. عشان كده العلامات بتتعمل من مادة عاكسة بتلمع في نور كشافات العربيات بالليل.",
    bodyEn: "Signs are designed to be recognised by shape and colour, even from far away or in the dark: a red triangle warns of danger ahead (schools, slippery road, roadworks). A red circle forbids or limits (no entry, no parking, speed limit). The red octagon is “stop” and the upside-down triangle is “give way” — two shapes used for nothing else. Blue gives information or a mandatory direction. That is why signs are made of reflective material that shines in headlights at night.",
  },
  {
    ar: "حزام الأمان بينقذ حياة", en: "Seatbelts save lives",
    bodyAr: "في حادثة على سرعة ٥٠ كم/ساعة، جسمك بيندفع لقدام بقوة تعادل سقوطك من الدور التالت تقريبًا — والحزام هو اللي بيوقفك قبل ما تخبط في التابلوه أو الإزاز. الحزام بيقلل خطر الموت بحوالي النص. البسه دايمًا حتى في المشاوير القصيرة وحتى وانت قاعد ورا، والأطفال الصغيرين مكانهم كرسي أطفال مخصوص، مش حضن حد — في الحادثة محدش يقدر يمسك طفل بقوة اندفاعه.",
    bodyEn: "In a crash at 50 km/h your body is thrown forward with a force like falling from about the third floor — the belt is what stops you before you hit the dashboard or windscreen. Belts cut the risk of death by about half. Wear one always, even on short trips and in the back seat, and small children belong in a proper child seat, not on a lap — in a crash nobody can hold a child against that force.",
  },
  {
    ar: "الموبايل والسرعة", en: "Phones and speed",
    bodyAr: "البص في الموبايل ثانيتين ونص على سرعة ٩٠ كم/ساعة يعني ٦٢ مترًا ماشيهم مغمّض — طول ملعب كورة تقريبًا. والسرعة أخطر مما تبدو: مضاعفة السرعة بتربّع مسافة الفرملة وطاقة الحادثة، فالفرق بين ٦٠ و١٢٠ مش الضعف، ده أربع أضعاف في الفرملة والدمار. عشان كده حدود السرعة أقل حوالين المدارس والأحياء السكنية: على ٣٠ كم/ساعة أغلب المشاة بينجوا لو حصلت خبطة، وعلى ٥٠ فرص النجاة بتنزل للنص تقريبًا.",
    bodyEn: "Looking at a phone for 2.5 seconds at 90 km/h means 62 metres travelled blind — almost a football pitch. And speed is more dangerous than it looks: doubling it quadruples both braking distance and crash energy, so 120 is not twice as bad as 60, it is four times. That is why limits are lower near schools and homes: at 30 km/h most pedestrians survive being hit; at 50 the survival chance falls to about half.",
  },
  {
    ar: "العجل والليل", en: "Bikes and night visibility",
    bodyAr: "راكب العجلة: خوذة دايمًا، وامشِ في اتجاه العربيات مش عكسه، واعمل إشارات بإيدك قبل ما تلف، وخلي بالك من أبواب العربيات الواقفة اللي بتتفتح فجأة. بالليل البس ألوان فاتحة أو عاكسة وشغّل نور قدام وورا — السائق بيشوف اللي لابس عاكس من مسافة أبعد بكتير. ولو ماشي على رجليك بالليل في طريق ضلمة، امشِ عكس اتجاه العربيات عشان تشوفها جاية وتشوفك.",
    bodyEn: "Cyclists: always a helmet, ride with the traffic not against it, signal with your hand before turning, and watch for parked-car doors opening suddenly. At night wear light or reflective clothing and use front and rear lights — drivers see reflective gear from much farther away. Walking at night on a dark road, walk facing the traffic so you see cars coming and they see you.",
  },
];

function LearnCards({ lang, read, onRead }: {
  lang: Lang;
  read: number[];
  onRead: (i: number) => void;
}) {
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
// Station 5 — the final quiz (8 questions, two computed).
// ------------------------------------------------------------------
interface QuizOption { ar: string; en: string }
interface QuizQ { textAr: string; textEn: string; options: QuizOption[]; answer: number }

function makeQuiz(): QuizQ[] {
  const qs: QuizQ[] = [];
  const withAnswer = (right: QuizOption, wrongs: QuizOption[]): { options: QuizOption[]; answer: number } => {
    const options = shuffle([right, ...wrongs.slice(0, 3)]);
    return { options, answer: options.indexOf(right) };
  };
  const metres = (n: number): QuizOption => ({ ar: `حوالي ${fmtDec("ar", n, 0)} مترًا`, en: `about ${n.toFixed(0)} m` });

  // 1) Reaction distance computed (phone).
  {
    const speeds = [60, 90, 120];
    const v = speeds[Math.floor(Math.random() * speeds.length)] as number;
    const d = reactionDistance(v, REACTION.phone);
    const { options, answer } = withAnswer(metres(d), [metres(d / 2.5), metres(d * 1.8), metres(reactionDistance(v, REACTION.alert))]);
    qs.push({
      textAr: `سائق ماشي ${fmtNum("ar", v)} كم/ساعة وبص في الموبايل ثانيتين ونص. العربية مشيت كام متر وهو مش شايف الطريق؟`,
      textEn: `A driver at ${v} km/h looks at a phone for 2.5 seconds. How far does the car travel while they are not looking at the road?`,
      options, answer,
    });
  }
  // 2) Total stopping distance computed (dry vs wet).
  {
    const speeds = [50, 60, 90];
    const v = speeds[Math.floor(Math.random() * speeds.length)] as number;
    const wet = Math.random() < 0.5;
    const total = reactionDistance(v, REACTION.alert) + brakingDistance(v, wet ? MU_WET : MU_DRY);
    const other = reactionDistance(v, REACTION.alert) + brakingDistance(v, wet ? MU_DRY : MU_WET);
    const { options, answer } = withAnswer(metres(total), [metres(other), metres(total * 0.5), metres(total * 1.7)]);
    qs.push({
      textAr: `عربية ماشية ${fmtNum("ar", v)} كم/ساعة على طريق ${wet ? "مبلول" : "ناشف"} وسائق منتبه (رد فعله ثانية). مسافة توقفها الكلية حوالي كام؟`,
      textEn: `A car at ${v} km/h on a ${wet ? "wet" : "dry"} road with an alert driver (1 s reaction). About what is its total stopping distance?`,
      options, answer,
    });
  }
  // 3) Amber meaning.
  {
    const { options, answer } = withAnswer(
      { ar: "استعد تقف — الإشارة هتقلب حمراء", en: "Prepare to stop — the light is turning red" },
      [
        { ar: "زوّد السرعة عشان تلحق تعدي", en: "Speed up to get through in time" },
        { ar: "امشِ عادي، الأصفر زي الأخضر", en: "Carry on, amber is like green" },
        { ar: "قف فورًا في مكانك مهما كان", en: "Stop instantly wherever you are" },
      ],
    );
    qs.push({ textAr: "الإشارة الصفراء معناها إيه؟", textEn: "What does an amber light mean?", options, answer });
  }
  // 4) Crossing order.
  {
    const { options, answer } = withAnswer(
      { ar: "شمال، يمين، شمال تاني — لأن أقرب عربيات جاية من الشمال", en: "Left, right, left again — the nearest traffic comes from the left" },
      [
        { ar: "يمين، شمال، يمين تاني", en: "Right, left, right again" },
        { ar: "مش لازم تبص لو الشارع شكله فاضي", en: "No need to look if the street looks empty" },
        { ar: "اجري بسرعة قبل ما عربية تيجي", en: "Run quickly before a car comes" },
      ],
    );
    qs.push({
      textAr: "قبل ما تعدّي الشارع، تبص بأي ترتيب؟",
      textEn: "Before crossing the street, in what order do you look?",
      options, answer,
    });
  }
  // 5) Sign families.
  {
    const { options, answer } = withAnswer(
      { ar: "تحذير: خطر أو حاجة مهمة قدامك على الطريق", en: "A warning: danger or something important ahead" },
      [
        { ar: "ممنوع تمامًا", en: "Completely forbidden" },
        { ar: "معلومة سياحية", en: "Tourist information" },
        { ar: "اتجاه إجباري", en: "A mandatory direction" },
      ],
    );
    qs.push({
      textAr: "علامة على شكل مثلث أحمر معناها إيه؟",
      textEn: "What does a red triangle sign mean?",
      options, answer,
    });
  }
  // 6) Speed doubling.
  {
    const { options, answer } = withAnswer(
      { ar: "بتتضاعف أربع مرات", en: "It quadruples (×4)" },
      [
        { ar: "بتتضاعف مرتين بس", en: "It only doubles (×2)" },
        { ar: "بتفضل زي ما هي", en: "It stays the same" },
        { ar: "بتزيد النص", en: "It grows by half" },
      ],
    );
    qs.push({
      textAr: "لو سرعة العربية اتضاعفت من ٦٠ لـ١٢٠ كم/ساعة، مسافة فرملتها بيحصلها إيه؟",
      textEn: "If a car's speed doubles from 60 to 120 km/h, what happens to its braking distance?",
      options, answer,
    });
  }
  // 7) Seatbelt.
  {
    const { options, answer } = withAnswer(
      { ar: "دايمًا، حتى في المشاوير القصيرة وحتى وانت قاعد ورا", en: "Always, even on short trips and in the back seat" },
      [
        { ar: "بس على الطرق السريعة", en: "Only on highways" },
        { ar: "بس لو السائق طلب", en: "Only if the driver asks" },
        { ar: "مش لازم جوه المدينة", en: "Not needed inside the city" },
      ],
    );
    qs.push({ textAr: "إمتى تلبس حزام الأمان؟", textEn: "When do you wear a seatbelt?", options, answer });
  }
  // 8) Pedestrian signal / button.
  {
    const { options, answer } = withAnswer(
      { ar: "بيطلب دورك في دورة الإشارة، وبتعدي لما إشارة المشاة تخضرّ", en: "It books your turn in the signal cycle; you cross when the pedestrian light turns green" },
      [
        { ar: "بيوقف كل العربيات فورًا في مكانها", en: "It stops every car instantly where it is" },
        { ar: "بيخليك تعدي على طول من غير ما تبص", en: "It lets you cross at once without looking" },
        { ar: "مالوش لازمة، اعبر في أي وقت", en: "It does nothing; cross any time" },
      ],
    );
    qs.push({
      textAr: "زر عبور المشاة عند الإشارة بيعمل إيه؟",
      textEn: "What does the pedestrian button at a crossing do?",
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
      await api.recordChallengeResult({ token: token ?? undefined, kind: "traffic", correct: args.correct, total: args.total, durationSec: args.durationSec, localDate: localToday() }),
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
            {L(lang, "٨ أسئلة عن الإشارات والعبور والعلامات ومسافة التوقف — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on signals, crossing, signs and stopping distance — every correct answer earns 2 real account points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <TrafficCone className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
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
export function TrafficCityScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<TrafficStore>(() => loadStore());

  const update = (fn: (s: TrafficStore) => TrafficStore) => {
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
          <TrafficCone className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "مدينة المرور", "Traffic City")}</span>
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
            {L(lang, "مدينة صغيرة شغالة قدامك بإشاراتها وعربياتها وممرات مشاتها: شغّل التقاطع الحي واضغط زر العبور وعدّي بأمان، واتعرف على ١٢ علامة مرور حقيقية والعب «خمّن العلامة»، واكتشف بالفيزياء الحقيقية ليه السرعة والموبايل والمطر بيطوّلوا مسافة التوقف لحد ما تعدّي ٩٠ مترًا. ٦ تحديات ووراهم شارة «بطل السلامة المرورية».",
              "A little city running in front of you with its signals, cars and crossings: run the living intersection, press the pedestrian button and cross safely, meet 12 real road signs and play Guess the Sign, and discover with real physics why speed, phones and rain stretch the stopping distance past 90 metres. Six challenges guard the “Road Safety Champion” badge.")}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Flag className="h-4 w-4 shrink-0 text-accent" />
            <div className="h-2.5 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
              <div className="h-2.5 rounded-full transition-all duration-500" style={{ width: `${(doneCount / CHALLENGES.length) * 100}%`, background: "var(--accent)" }} />
            </div>
            <span className="text-sm font-bold text-dim">{fmtNum(lang, doneCount)}/{fmtNum(lang, CHALLENGES.length)}</span>
          </div>
          {allDone && (
            <p className="pop-in mt-3 flex items-center gap-2 rounded-2xl p-3 font-display text-sm font-black text-ink" style={{ background: "var(--gold-soft)" }} role="status">
              <Award className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
              {L(lang, "شارة «بطل السلامة المرورية» — خلّصت التحديات الستة كلها!", "The “Road Safety Champion” badge — you finished all six challenges!")}
            </p>
          )}
        </section>

        <Intersection lang={lang}
          onCrossed={() => update((s) => (s.crossed ? s : { ...s, crossed: true }))} />
        <SignsGallery lang={lang} seen={store.signsSeen}
          onSeen={(id) => update((s) => (s.signsSeen.includes(id) ? s : { ...s, signsSeen: [...s.signsSeen, id] }))} />
        <GuessSign lang={lang}
          onScore={(sc) => update((s) => ({ ...s, guessBest: Math.max(s.guessBest, sc) }))} />
        <StoppingDistance lang={lang}
          onTotal={(total) => { if (total >= 90) update((s) => (s.dangerSeen ? s : { ...s, dangerSeen: true })); }} />
        <LearnCards lang={lang} read={store.cardsRead}
          onRead={(i) => update((s) => (s.cardsRead.includes(i) ? s : { ...s, cardsRead: [...s.cardsRead, i] }))} />
        <FinalQuiz lang={lang} token={token}
          onScore={(sc) => update((s) => ({ ...s, quizBest: Math.max(s.quizBest, sc) }))} />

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
            {L(lang, "أول إشارة مرور كهربائية في العالم اتركبت سنة ١٩١٤ في مدينة كليفلاند الأمريكية، وكانت بلونين بس: أحمر وأخضر — الأصفر اتضاف بعدها بسنين عشان السائقين يلحقوا يستعدوا للوقوف.",
              "The world's first electric traffic light was installed in Cleveland, USA, in 1914, with only two colours: red and green — amber was added years later so drivers had time to prepare to stop.")}
          </p>
        </section>
      </div>
    </main>
  );
}
