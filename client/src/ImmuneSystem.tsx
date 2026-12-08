// محاكاة جهاز المناعة — the immune system simulation.
// (Batch queue #1 of 7, 2026-12-07; built and tested individually,
// held for the batch publish with the rest of the queue.)
//
// Three stations on the real immune response. (1) Infection waves:
// choose a virus, bacterium or fungus, set the starting dose, and run
// a 14-day wave as a first encounter, after vaccination, as a second
// encounter with memory, or against a changed variant. A drawn blood
// vessel shows red cells, white blood cells, pathogens and Y-shaped
// antibodies while a chart tracks pathogen load against antibody
// level; the pure model in immuneModel.ts preserves the real ordering
// (memory responds sooner and peaks lower, a variant partly escapes
// that memory). (2) Meet six defenders — neutrophil, macrophage,
// dendritic cell, B cell, helper T cell and cytotoxic T cell — plus
// an antibody lock-and-key matching game on antigen shapes.
// (3) Six learn cards, six challenges and an 8-question final quiz
// paying real account points through recordChallengeResult (kind
// "immune", 2 points per correct answer). Progress persists on the
// device; finishing all six challenges earns the «حارس المناعة»
// (Immune Guardian) badge. The model is educational and simplified —
// it is not a diagnosis or treatment tool.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
Award, BookOpen, Bug, Check, ChevronLeft, ChevronRight, FastForward,
Flag, GraduationCap, HeartPulse, Lightbulb, Moon, Pause, Play,
RotateCcw, ShieldPlus, Sprout, Sun, Syringe, Trophy, Virus, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";
import {
simulateImmuneWave,
type ImmuneScenario,
type ImmuneSummary,
type PathogenKind,
type Preparation,
} from "./immuneModel";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

const arDigits = (s: string) =>
  s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = Math.round(n).toLocaleString("en-US");
  return lang === "ar" ? arDigits(s).replace(/,/g, "٬") : s;
};
const fmtDay = (lang: Lang, day: number) => {
  const s = Number.isInteger(day) ? String(day) : day.toFixed(1);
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
// Persistent progress + challenges.
// ------------------------------------------------------------------
interface ImmuneStore {
  firstCleared: boolean;
  vaccineProtected: boolean;
  secondCleared: boolean;
  variantCleared: boolean;
  defendersSeen: string[];
  matchedAntigens: string[];
  cardsRead: number[];
  quizBest: number;
}

const STORE_KEY = "emtehanak-immune-v1";
const EMPTY_STORE: ImmuneStore = {
  firstCleared: false,
  vaccineProtected: false,
  secondCleared: false,
  variantCleared: false,
  defendersSeen: [],
  matchedAntigens: [],
  cardsRead: [],
  quizBest: 0,
};

function loadStore(): ImmuneStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<ImmuneStore>;
    const strArr = (v: unknown) =>
      Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
    return {
      firstCleared: p.firstCleared === true,
      vaccineProtected: p.vaccineProtected === true,
      secondCleared: p.secondCleared === true,
      variantCleared: p.variantCleared === true,
      defendersSeen: strArr(p.defendersSeen),
      matchedAntigens: strArr(p.matchedAntigens),
      cardsRead: Array.isArray(p.cardsRead)
        ? p.cardsRead.filter((x): x is number => typeof x === "number")
        : [],
      quizBest: typeof p.quizBest === "number" ? p.quizBest : 0,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: ImmuneStore) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    /* private mode */
  }
}

interface ChallengeDef {
  id: string;
  ar: string;
  en: string;
  done: (s: ImmuneStore) => boolean;
  progress: (s: ImmuneStore) => string;
}

const CHALLENGES: ChallengeDef[] = [
  {
    id: "first",
    ar: "اخلص من موجة عدوى في أول مواجهة من غير ذاكرة مناعية",
    en: "Clear an infection wave in a first encounter with no immune memory",
    done: (s) => s.firstCleared,
    progress: (s) => `${s.firstCleared ? 1 : 0}/1`,
  },
  {
    id: "vaccine",
    ar: "خد اللقاح واخلص من الموجة بذروة أقل من أول مواجهة",
    en: "Vaccinate first and clear the wave with a lower peak than a first encounter",
    done: (s) => s.vaccineProtected,
    progress: (s) => `${s.vaccineProtected ? 1 : 0}/1`,
  },
  {
    id: "waves",
    ar: "واجه الموجة الثانية بنفس الميكروب وبعدين متحورًا متغيرًا",
    en: "Face a second wave of the same microbe, then a changed variant",
    done: (s) => s.secondCleared && s.variantCleared,
    progress: (s) => `${(s.secondCleared ? 1 : 0) + (s.variantCleared ? 1 : 0)}/2`,
  },
  {
    id: "antibodies",
    ar: "طابِق ٤ أجسام مضادة مع مستضداتها الصحيحة",
    en: "Match 4 antibodies to their correct antigens",
    done: (s) => s.matchedAntigens.length >= 4,
    progress: (s) => `${Math.min(s.matchedAntigens.length, 4)}/4`,
  },
  {
    id: "learn",
    ar: "اقرأ بطاقات التعلّم الست كلها",
    en: "Read all six learn cards",
    done: (s) => s.cardsRead.length >= 6,
    progress: (s) => `${Math.min(s.cardsRead.length, 6)}/6`,
  },
  {
    id: "quiz",
    ar: "هات ٦ من ٨ أو أكثر في الاختبار الختامي",
    en: "Score 6 of 8 or more in the final quiz",
    done: (s) => s.quizBest >= 6,
    progress: (s) => `${Math.min(s.quizBest, 8)}/8`,
  },
];

// ------------------------------------------------------------------
// Scenario vocabulary.
// ------------------------------------------------------------------
const PATHOGENS: {
  id: PathogenKind;
  ar: string;
  en: string;
  descAr: string;
  descEn: string;
  color: string;
}[] = [
  {
    id: "virus",
    ar: "فيروس",
    en: "Virus",
    descAr: "يتكاثر داخل خلايا الجسم، فالخلايا التائية القاتلة مهمة جدًا ضده.",
    descEn: "It replicates inside body cells, so cytotoxic T cells matter greatly against it.",
    color: "#7c3aed",
  },
  {
    id: "bacteria",
    ar: "بكتيريا",
    en: "Bacterium",
    descAr: "كثير منها يعيش خارج الخلايا، فتلتهمها الخلايا البلعمية وتعلّمها الأجسام المضادة.",
    descEn: "Many live outside cells, where phagocytes engulf them and antibodies tag them.",
    color: "#0e7490",
  },
  {
    id: "fungus",
    ar: "فطر",
    en: "Fungus",
    descAr: "ينمو أبطأ في هذا النموذج، وتتصدى له الخلايا المتعادلة والبلعمية بقوة.",
    descEn: "It grows more slowly in this model, and neutrophils and macrophages confront it strongly.",
    color: "#b45309",
  },
];

const PREPARATIONS: { id: Preparation; ar: string; en: string }[] = [
  { id: "none", ar: "أول مواجهة", en: "First encounter" },
  { id: "vaccine", ar: "بعد اللقاح", en: "After vaccination" },
  { id: "prior", ar: "إصابة سابقة", en: "Previous infection" },
];

// ------------------------------------------------------------------
// Drawn blood-vessel scene.
// ------------------------------------------------------------------
function AntigenShape({
  shape,
  x,
  y,
  size,
  color,
}: {
  shape: string;
  x: number;
  y: number;
  size: number;
  color: string;
}) {
  const r = size / 2;
  if (shape === "triangle") {
    return <polygon points={`${x},${y - r} ${x - r},${y + r} ${x + r},${y + r}`} fill={color} />;
  }
  if (shape === "square") {
    return <rect x={x - r} y={y - r} width={size} height={size} rx={2} fill={color} />;
  }
  if (shape === "diamond") {
    return <polygon points={`${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}`} fill={color} />;
  }
  if (shape === "hexagon") {
    const pts = Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      return `${x + r * Math.cos(a)},${y + r * Math.sin(a)}`;
    }).join(" ");
    return <polygon points={pts} fill={color} />;
  }
  if (shape === "star") {
    const pts = Array.from({ length: 10 }, (_, i) => {
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.45;
      return `${x + rad * Math.cos(a)},${y + rad * Math.sin(a)}`;
    }).join(" ");
    return <polygon points={pts} fill={color} />;
  }
  return <circle cx={x} cy={y} r={r} fill={color} />;
}

function PathogenDrawing({
  kind,
  variant,
  x,
  y,
  scale = 1,
}: {
  kind: PathogenKind;
  variant: boolean;
  x: number;
  y: number;
  scale?: number;
}) {
  const def = PATHOGENS.find((p) => p.id === kind) as (typeof PATHOGENS)[number];
  const antigen = variant ? "star" : "circle";
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {kind === "virus" && (
        <>
          {Array.from({ length: 8 }, (_, i) => {
            const a = (Math.PI / 4) * i;
            return (
              <g key={i}>
                <line
                  x1={Math.cos(a) * 8}
                  y1={Math.sin(a) * 8}
                  x2={Math.cos(a) * 15}
                  y2={Math.sin(a) * 15}
                  stroke={def.color}
                  strokeWidth={2.4}
                  strokeLinecap="round"
                />
                <circle cx={Math.cos(a) * 16} cy={Math.sin(a) * 16} r={2.6} fill="#f59e0b" />
              </g>
            );
          })}
          <circle r={10} fill={def.color} stroke="#ffffff" strokeWidth={1.4} />
          <AntigenShape shape={antigen} x={0} y={0} size={8} color="#fde68a" />
        </>
      )}
      {kind === "bacteria" && (
        <>
          <path d="M -18 7 q -8 5 -13 1 M -16 -7 q -8 -5 -13 -1" fill="none" stroke={def.color} strokeWidth={2} strokeLinecap="round" />
          <rect x={-19} y={-8} width={38} height={16} rx={8} fill={def.color} stroke="#ffffff" strokeWidth={1.4} />
          <circle cx={-9} cy={0} r={2.4} fill="#cffafe" />
          <circle cx={9} cy={-2} r={2} fill="#cffafe" />
          <AntigenShape shape={antigen} x={2} y={2} size={8} color="#fde68a" />
        </>
      )}
      {kind === "fungus" && (
        <>
          <path d="M -4 10 q -8 10 -16 13 M 3 11 q 2 11 -4 17 M 9 8 q 9 7 16 7" fill="none" stroke={def.color} strokeWidth={2.4} strokeLinecap="round" />
          <ellipse rx={13} ry={16} fill={def.color} stroke="#ffffff" strokeWidth={1.4} />
          <circle cx={11} cy={-10} r={6} fill="#d97706" stroke="#ffffff" strokeWidth={1.2} />
          <AntigenShape shape={antigen} x={-2} y={1} size={9} color="#fde68a" />
        </>
      )}
    </g>
  );
}

function WhiteCellDrawing({ x, y, scale = 1, seed = 0 }: { x: number; y: number; scale?: number; seed?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path
        d="M -17 -5 Q -15 -17 -3 -18 Q 10 -20 16 -9 Q 21 2 14 12 Q 6 20 -6 17 Q -18 14 -17 -5 Z"
        fill="#f8fafc"
        stroke="#cbd5e1"
        strokeWidth={1.6}
      />
      {seed % 3 === 0 ? (
        <>
          <circle cx={-6} cy={-3} r={5.5} fill="#7c3aed" opacity={0.88} />
          <circle cx={4} cy={2} r={6} fill="#6d28d9" opacity={0.88} />
          <circle cx={-1} cy={9} r={4.5} fill="#8b5cf6" opacity={0.88} />
        </>
      ) : seed % 3 === 1 ? (
        <path d="M -8 -8 Q 7 -12 9 0 Q 7 11 -6 9 Q -13 2 -8 -8 Z" fill="#0e7490" opacity={0.88} />
      ) : (
        <circle r={8} fill="#be185d" opacity={0.88} />
      )}
      <circle cx={-11} cy={8} r={1.7} fill="#f59e0b" />
      <circle cx={12} cy={-8} r={1.7} fill="#f59e0b" />
    </g>
  );
}

function AntibodyDrawing({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} stroke="#facc15" strokeWidth={3.2} strokeLinecap="round">
      <path d="M 0 13 V -1 M 0 -1 L -10 -13 M 0 -1 L 10 -13" fill="none" />
      <circle cx={-11} cy={-14} r={2.4} fill="#facc15" stroke="none" />
      <circle cx={11} cy={-14} r={2.4} fill="#facc15" stroke="none" />
    </g>
  );
}

function BloodScene({
  lang,
  scenario,
  load,
  antibodies,
  whiteCellActivity,
  step,
}: {
  lang: Lang;
  scenario: ImmuneScenario;
  load: number;
  antibodies: number;
  whiteCellActivity: number;
  step: number;
}) {
  const pathogenCount =
    load < 1 ? 0 : Math.min(20, Math.max(4, Math.round(4 + Math.log10(load) * 6)));
  const whiteCount = Math.min(7, Math.max(3, Math.round(whiteCellActivity / 14)));
  const antibodyCount = Math.min(9, Math.round(antibodies / 11));
  const drift = (seed: number, amount: number) => Math.sin(step / 2 + seed * 1.7) * amount;

  return (
    <div dir="ltr" className="overflow-hidden rounded-2xl border border-line">
      <svg
        viewBox="0 0 360 220"
        className="block w-full"
        role="img"
        aria-label={L(
          lang,
          "وعاء دموي مرسوم فيه خلايا دم حمراء وخلايا بيضاء وميكروبات وأجسام مضادة على شكل حرف Y",
          "A drawn blood vessel with red blood cells, white blood cells, microbes and Y-shaped antibodies",
        )}
      >
        <rect width={360} height={220} fill="#7f1d2d" />
        <rect x={0} y={28} width={360} height={164} fill="#a83246" />
        <path d="M 0 28 Q 90 12 180 28 T 360 28 L 360 0 L 0 0 Z" fill="#5f1220" />
        <path d="M 0 192 Q 90 208 180 192 T 360 192 L 360 220 L 0 220 Z" fill="#5f1220" />
        {Array.from({ length: 18 }, (_, i) => {
          const x = 22 + ((i * 53 + step * 7) % 322);
          const y = 42 + ((i * 37) % 138);
          return (
            <g key={`rbc-${i}`} transform={`translate(${x} ${y}) rotate(${(i * 29) % 70 - 35})`}>
              <ellipse rx={17} ry={10} fill="#d95d67" stroke="#f2a0a6" strokeWidth={1.2} />
              <ellipse rx={8} ry={4.5} fill="#b83a47" opacity={0.75} />
            </g>
          );
        })}
        {Array.from({ length: pathogenCount }, (_, i) => {
          const x = 38 + (i % 5) * 70 + ((i * 17) % 19) + drift(i, 5);
          const y = 48 + Math.floor(i / 5) * 42 + ((i * 11) % 14) + drift(i + 4, 4);
          return (
            <PathogenDrawing
              key={`pathogen-${i}`}
              kind={scenario.pathogen}
              variant={scenario.variant}
              x={x}
              y={y}
              scale={0.82}
            />
          );
        })}
        {Array.from({ length: antibodyCount }, (_, i) => {
          const x = 34 + ((i * 43 + step * 5) % 300);
          const y = 52 + ((i * 61) % 118) + drift(i + 9, 5);
          return <AntibodyDrawing key={`antibody-${i}`} x={x} y={y} scale={0.82} />;
        })}
        {Array.from({ length: whiteCount }, (_, i) => {
          const x = 52 + i * 46 + drift(i + 2, 9);
          const y = 76 + ((i * 47) % 82) + drift(i + 6, 7);
          return <WhiteCellDrawing key={`wbc-${i}`} x={x} y={y} scale={0.95} seed={i} />;
        })}
      </svg>
    </div>
  );
}

// ------------------------------------------------------------------
// Station 1 — infection waves.
// ------------------------------------------------------------------
function WaveChart({
  lang,
  points,
  step,
  peakLoad,
}: {
  lang: Lang;
  points: ReturnType<typeof simulateImmuneWave>["points"];
  step: number;
  peakLoad: number;
}) {
  const W = 360;
  const H = 172;
  const padL = 34;
  const padR = 12;
  const padT = 14;
  const padB = 28;
  const maxLoad = Math.max(100, peakLoad * 1.12);
  const x = (day: number) => padL + (day / 14) * (W - padL - padR);
  const yLoad = (v: number) => padT + (1 - v / maxLoad) * (H - padT - padB);
  const yAntibody = (v: number) => padT + (1 - v / 120) * (H - padT - padB);
  const shown = points.slice(0, step + 1);
  const loadLine = shown.map((p) => `${x(p.day)},${yLoad(p.pathogenLoad)}`).join(" ");
  const antibodyLine = shown.map((p) => `${x(p.day)},${yAntibody(p.antibodies)}`).join(" ");
  const current = shown[shown.length - 1] as (typeof points)[number];

  return (
    <div>
      <div dir="ltr" className="overflow-hidden rounded-2xl border border-line" style={{ background: "var(--bg)" }}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="block w-full"
          role="img"
          aria-label={L(
            lang,
            "رسم بياني لحمل الميكروب ومستوى الأجسام المضادة عبر ١٤ يومًا",
            "A chart of pathogen load and antibody level over 14 days",
          )}
        >
          {[0, 0.25, 0.5, 0.75, 1].map((f) => {
            const yy = padT + f * (H - padT - padB);
            return <line key={f} x1={padL} x2={W - padR} y1={yy} y2={yy} stroke="var(--border)" strokeWidth={1} />;
          })}
          <line x1={padL} x2={padL} y1={padT} y2={H - padB} stroke="var(--dim)" strokeWidth={1.2} />
          <line x1={padL} x2={W - padR} y1={H - padB} y2={H - padB} stroke="var(--dim)" strokeWidth={1.2} />
          {[0, 3.5, 7, 10.5, 14].map((day) => (
            <g key={day}>
              <line x1={x(day)} x2={x(day)} y1={H - padB} y2={H - padB + 5} stroke="var(--dim)" />
              <text x={x(day)} y={H - 8} textAnchor="middle" fontSize={11} fill="var(--dim)">
                {day}
              </text>
            </g>
          ))}
          <text x={8} y={padT + 4} fontSize={11} fill="var(--dim)">
            {Math.round(maxLoad)}
          </text>
          <text x={16} y={H - padB + 4} fontSize={11} fill="var(--dim)">
            0
          </text>
          {shown.length > 1 && (
            <>
              <polyline points={loadLine} fill="none" stroke="#c93a3a" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
              <polyline points={antibodyLine} fill="none" stroke="#b97e10" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
            </>
          )}
          <circle cx={x(current.day)} cy={yLoad(current.pathogenLoad)} r={4.5} fill="#c93a3a" stroke="#fff" strokeWidth={1.5} />
          <circle cx={x(current.day)} cy={yAntibody(current.antibodies)} r={4.5} fill="#b97e10" stroke="#fff" strokeWidth={1.5} />
        </svg>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
        <span className="flex items-center gap-1.5">
          <span className="h-1 w-6 rounded-full" style={{ background: "#c93a3a" }} />
          {L(lang, "حمل الميكروب", "Pathogen load")}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1 w-6 rounded-full" style={{ background: "#b97e10" }} />
          {L(lang, "الأجسام المضادة", "Antibodies")}
        </span>
        <span>{L(lang, "المحور الأفقي: الأيام", "Horizontal axis: days")}</span>
      </div>
    </div>
  );
}

function WaveSimulator({
  lang,
  onComplete,
}: {
  lang: Lang;
  onComplete: (scenario: ImmuneScenario, summary: ImmuneSummary, baselinePeak: number) => void;
}) {
  const [scenario, setScenario] = useState<ImmuneScenario>({
    pathogen: "virus",
    dose: 50,
    preparation: "none",
    variant: false,
  });
  const [step, setStep] = useState(0);
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const recordedRef = useRef<string | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const wave = useMemo(() => simulateImmuneWave(scenario), [scenario]);
  const baseline = useMemo(
    () =>
      simulateImmuneWave({
        pathogen: scenario.pathogen,
        dose: scenario.dose,
        preparation: "none",
        variant: false,
      }),
    [scenario.pathogen, scenario.dose],
  );
  const lastStep = wave.points.length - 1;
  const point = wave.points[step] as (typeof wave.points)[number];
  const scenarioKey = JSON.stringify(scenario);
  const finished = step >= lastStep;
  const pathogenDef = PATHOGENS.find((p) => p.id === scenario.pathogen) as (typeof PATHOGENS)[number];

  useEffect(() => {
    if (!running) return;
    if (step >= lastStep) {
      setRunning(false);
      return;
    }
    const id = window.setTimeout(
      () => setStep((s) => Math.min(lastStep, s + 1)),
      speed === 2 ? 180 : 360,
    );
    return () => window.clearTimeout(id);
  }, [running, step, lastStep, speed]);

  useEffect(() => {
    if (finished && recordedRef.current !== scenarioKey) {
      recordedRef.current = scenarioKey;
      onCompleteRef.current(scenario, wave.summary, baseline.summary.peakLoad);
    }
  }, [finished, scenarioKey, scenario, wave.summary, baseline.summary.peakLoad]);

  const updateScenario = (patch: Partial<ImmuneScenario>) => {
    setScenario((prev) => {
      const next = { ...prev, ...patch };
      if (next.preparation === "none") next.variant = false;
      return next;
    });
    setStep(0);
    setRunning(false);
    recordedRef.current = null;
  };

  const start = () => {
    if (finished) {
      setStep(0);
      recordedRef.current = null;
    }
    setRunning(true);
  };

  const phase = (() => {
    if (step === 0) {
      return L(
        lang,
        "الميكروب وصل. شغّل الموجة وشاهد من يتحرك أولًا ومن يتأخر حتى يتعرف على المستضد.",
        "The microbe has arrived. Run the wave and watch who moves first and who waits until the antigen is recognised.",
      );
    }
    if (wave.summary.clearanceDay !== null && point.day >= wave.summary.clearanceDay) {
      return L(
        lang,
        "انخفض حمل الميكروب إلى أقل من وحدة واحدة: انتهت الموجة، وتبقى خلايا ذاكرة مستعدة لمواجهة أسرع.",
        "Pathogen load has fallen below one unit: the wave is over, and memory cells remain ready for a faster response.",
      );
    }
    if (point.day < 1) {
      return L(
        lang,
        "الحواجز والمناعة الفطرية تبدأ فورًا: الالتهاب يستدعي الخلايا المتعادلة والبلعمية إلى مكان العدوى.",
        "Barriers and innate immunity start at once: inflammation calls neutrophils and macrophages to the infection site.",
      );
    }
    if (point.adaptiveResponse < 0.35) {
      return L(
        lang,
        "الخلايا العارضة للمستضد تعرض قطعة من الميكروب على الخلايا التائية، بينما تواصل الخلايا البلعمية القتال.",
        "Antigen-presenting cells show a piece of the microbe to T cells while phagocytes keep fighting.",
      );
    }
    if (point.adaptiveResponse < 0.8) {
      return L(
        lang,
        "المناعة التكيفية تستيقظ: الخلايا البائية تصنع أجسامًا مضادة، والخلايا التائية تساعد وتقتل الخلايا المصابة.",
        "Adaptive immunity is waking: B cells make antibodies while T cells help and kill infected cells.",
      );
    }
    return L(
      lang,
      "الاستجابة في قوتها: الأجسام المضادة تعادل الميكروب وتعلّمه للابتلاع، وحمله ينخفض بسرعة.",
      "The response is at full strength: antibodies neutralise and tag the microbe for engulfing, and its load falls fast.",
    );
  })();

  const peakReduction = Math.max(
    0,
    Math.round((1 - wave.summary.peakLoad / baseline.summary.peakLoad) * 100),
  );

  const optionClass = (active: boolean) =>
    `min-h-11 rounded-2xl border-2 px-2.5 font-display text-sm font-bold text-ink ${
      active ? "border-accent" : "border-line"
    }`;
  const optionStyle = (active: boolean) => ({
    background: active ? "var(--accent-soft)" : "var(--bg)",
  });

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Virus className="h-5 w-5 text-accent" />
        {L(lang, "محطة موجات العدوى", "Infection waves station")}
        <span className="ms-auto text-sm font-bold text-dim">
          {L(lang, `اليوم ${fmtDay(lang, point.day)}`, `Day ${fmtDay(lang, point.day)}`)}
        </span>
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "اختر الميكروب وجرعة البداية وحالة الذاكرة المناعية، ثم شغّل موجة من ١٤ يومًا. الأرقام وحدات تعليمية مبسطة للمقارنة، وليست تنبؤًا طبيًا.",
          "Choose the microbe, starting dose and immune-memory state, then run a 14-day wave. The numbers are simplified teaching units for comparison, not a medical prediction.",
        )}
      </p>

      <div className="mt-3">
        <BloodScene
          lang={lang}
          scenario={scenario}
          load={point.pathogenLoad}
          antibodies={point.antibodies}
          whiteCellActivity={point.whiteCellActivity}
          step={step}
        />
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full" style={{ background: pathogenDef.color }} />
            {L(lang, pathogenDef.ar, pathogenDef.en)}
            {scenario.variant ? L(lang, " المتحور", " variant") : ""}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full border border-line bg-white" />
            {L(lang, "خلايا دم بيضاء", "White blood cells")}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="font-display text-sm font-black" style={{ color: "var(--gold)" }}>Y</span>
            {L(lang, "أجسام مضادة", "Antibodies")}
          </span>
        </div>
      </div>

      <div className="mt-4 grid gap-3">
        <div>
          <p className="mb-1.5 font-display text-sm font-black text-ink">
            {L(lang, "الميكروب", "Microbe")}
          </p>
          <div className="grid grid-cols-3 gap-2">
            {PATHOGENS.map((p) => {
              const active = scenario.pathogen === p.id;
              const Icon = p.id === "virus" ? Virus : p.id === "bacteria" ? Bug : Sprout;
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateScenario({ pathogen: p.id })}
                  className={`${optionClass(active)} flex items-center justify-center gap-1.5`}
                  style={optionStyle(active)}
                >
                  <Icon className="h-4 w-4 shrink-0" style={{ color: p.color }} />
                  {L(lang, p.ar, p.en)}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-dim">
            {L(lang, pathogenDef.descAr, pathogenDef.descEn)}
          </p>
        </div>

        <div>
          <label htmlFor="immune-dose" className="flex items-center justify-between font-display text-sm font-black text-ink">
            <span>{L(lang, "جرعة البداية", "Starting dose")}</span>
            <span className="text-dim">{fmtNum(lang, scenario.dose)} {L(lang, "وحدة", "units")}</span>
          </label>
          <input
            id="immune-dose"
            type="range"
            min={10}
            max={100}
            step={10}
            value={scenario.dose}
            onChange={(e) => updateScenario({ dose: Number(e.target.value) })}
            className="mt-2 w-full accent-[var(--accent)]"
          />
          <div className="flex justify-between text-xs font-bold text-dim">
            <span>{L(lang, "خفيفة", "Light")}</span>
            <span>{L(lang, "ثقيلة", "Heavy")}</span>
          </div>
        </div>

        <div>
          <p className="mb-1.5 font-display text-sm font-black text-ink">
            {L(lang, "الذاكرة المناعية قبل الموجة", "Immune memory before the wave")}
          </p>
          <div className="grid grid-cols-3 gap-2">
            {PREPARATIONS.map((p) => {
              const active = scenario.preparation === p.id;
              const Icon = p.id === "none" ? ShieldPlus : p.id === "vaccine" ? Syringe : HeartPulse;
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateScenario({ preparation: p.id })}
                  className={`${optionClass(active)} flex items-center justify-center gap-1.5`}
                  style={optionStyle(active)}
                >
                  <Icon className="h-4 w-4 shrink-0 text-accent" />
                  {L(lang, p.ar, p.en)}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="mb-1.5 font-display text-sm font-black text-ink">
            {L(lang, "شكل المستضد", "Antigen shape")}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={!scenario.variant}
              onClick={() => updateScenario({ variant: false })}
              className={optionClass(!scenario.variant)}
              style={optionStyle(!scenario.variant)}
            >
              {L(lang, "نفس الميكروب", "Same microbe")}
            </button>
            <button
              type="button"
              aria-pressed={scenario.variant}
              disabled={scenario.preparation === "none"}
              onClick={() => updateScenario({ variant: true })}
              className={`${optionClass(scenario.variant)} disabled:opacity-45`}
              style={optionStyle(scenario.variant)}
            >
              {L(lang, "متحور متغير", "Changed variant")}
            </button>
          </div>
          {scenario.preparation === "none" && (
            <p className="mt-1.5 text-xs leading-relaxed text-dim">
              {L(
                lang,
                "المتحور يظهر أثره عندما توجد ذاكرة سابقة تحاول التعرف عليه.",
                "A variant's effect appears when earlier memory tries to recognise it.",
              )}
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {[
          {
            label: L(lang, "حمل الميكروب", "Pathogen load"),
            value: point.pathogenLoad < 1 ? "<1" : fmtNum(lang, point.pathogenLoad),
          },
          {
            label: L(lang, "الأجسام المضادة", "Antibodies"),
            value: fmtNum(lang, point.antibodies),
          },
          {
            label: L(lang, "نشاط الخلايا البيضاء", "White-cell activity"),
            value: `${fmtNum(lang, point.whiteCellActivity)}${lang === "ar" ? "٪" : "%"}`,
          },
          {
            label: L(lang, "شدة الأعراض", "Symptom level"),
            value: `${fmtNum(lang, point.symptoms)}${lang === "ar" ? "٪" : "%"}`,
          },
          {
            label: L(lang, "تطابق الذاكرة", "Memory match"),
            value: `${fmtNum(lang, wave.summary.memoryMatch * 100)}${lang === "ar" ? "٪" : "%"}`,
          },
        ].map((metric) => (
          <div key={metric.label} className="rounded-2xl border border-line px-3 py-2.5" style={{ background: "var(--bg)" }}>
            <p className="text-xs font-bold leading-tight text-dim">{metric.label}</p>
            <p className="mt-1 font-display text-lg font-black leading-none text-ink">{metric.value}</p>
          </div>
        ))}
      </div>

      <p className="pop-in mt-3 rounded-2xl p-3 text-sm font-bold leading-relaxed text-ink" style={{ background: "var(--accent-soft)" }} role="status">
        {phase}
      </p>

      <div className="mt-3">
        <WaveChart lang={lang} points={wave.points} step={step} peakLoad={wave.summary.peakLoad} />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {running ? (
          <button
            type="button"
            onClick={() => setRunning(false)}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-accent px-3 font-display text-sm font-bold text-white"
          >
            <Pause className="h-4 w-4" /> {L(lang, "إيقاف مؤقت", "Pause")}
          </button>
        ) : (
          <button
            type="button"
            onClick={start}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-accent px-3 font-display text-sm font-bold text-white"
          >
            <Play className="h-4 w-4" />
            {finished
              ? L(lang, "شغّل من جديد", "Run again")
              : step === 0
                ? L(lang, "ابدأ الموجة", "Start the wave")
                : L(lang, "أكمل الموجة", "Resume wave")}
          </button>
        )}
        <button
          type="button"
          disabled={finished}
          onClick={() => {
            setRunning(false);
            setStep((s) => Math.min(lastStep, s + 1));
          }}
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 border-line px-3 font-display text-sm font-bold text-ink disabled:opacity-45"
          style={{ background: "var(--bg)" }}
        >
          {L(lang, "نصف يوم", "Half a day")}
        </button>
        <button
          type="button"
          disabled={finished}
          onClick={() => {
            setRunning(false);
            setStep(lastStep);
          }}
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 border-line px-3 font-display text-sm font-bold text-ink disabled:opacity-45"
          style={{ background: "var(--bg)" }}
        >
          <FastForward className="h-4 w-4" /> {L(lang, "النتيجة", "Result")}
        </button>
        <button
          type="button"
          aria-pressed={speed === 2}
          onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
          className="min-h-12 rounded-2xl border-2 border-line px-3 font-display text-sm font-bold text-ink"
          style={{ background: speed === 2 ? "var(--accent-soft)" : "var(--bg)" }}
        >
          {L(lang, `السرعة ${fmtNum(lang, speed)}×`, `Speed ${speed}×`)}
        </button>
        <button
          type="button"
          onClick={() => {
            setStep(0);
            setRunning(false);
            recordedRef.current = null;
          }}
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 border-line px-3 font-display text-sm font-bold text-ink"
          style={{ background: "var(--bg)" }}
        >
          <RotateCcw className="h-4 w-4" /> {L(lang, "تصفير", "Reset")}
        </button>
      </div>

      {finished && (
        <div className="pop-in mt-4 rounded-2xl border border-line p-3.5" style={{ background: "var(--bg)" }} role="status">
          <p className="flex items-center gap-2 font-display text-sm font-black text-ink">
            <Check className="h-5 w-5" style={{ color: "var(--good)" }} />
            {L(lang, "نتيجة الموجة", "Wave result")}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            <p className="rounded-xl bg-surface px-3 py-2">
              <span className="block text-xs font-bold text-dim">{L(lang, "أعلى حمل", "Peak load")}</span>
              <strong className="font-display text-base text-ink">
                {fmtNum(lang, wave.summary.peakLoad)}
                <span className="text-xs text-dim"> · {L(lang, `يوم ${fmtDay(lang, wave.summary.peakDay)}`, `day ${fmtDay(lang, wave.summary.peakDay)}`)}</span>
              </strong>
            </p>
            <p className="rounded-xl bg-surface px-3 py-2">
              <span className="block text-xs font-bold text-dim">{L(lang, "يوم الحسم", "Cleared on")}</span>
              <strong className="font-display text-base text-ink">
                {wave.summary.clearanceDay === null
                  ? L(lang, "بعد ١٤ يومًا", "after day 14")
                  : L(lang, `اليوم ${fmtDay(lang, wave.summary.clearanceDay)}`, `day ${fmtDay(lang, wave.summary.clearanceDay)}`)}
              </strong>
            </p>
            <p className="rounded-xl bg-surface px-3 py-2">
              <span className="block text-xs font-bold text-dim">{L(lang, "أشد الأعراض", "Worst symptoms")}</span>
              <strong className="font-display text-base text-ink">
                {fmtNum(lang, wave.summary.maxSymptoms)}{lang === "ar" ? "٪" : "%"}
              </strong>
            </p>
            <p className="rounded-xl bg-surface px-3 py-2">
              <span className="block text-xs font-bold text-dim">{L(lang, "بداية الاستجابة التكيفية", "Adaptive response begins")}</span>
              <strong className="font-display text-base text-ink">
                {L(lang, `اليوم ${fmtDay(lang, wave.summary.responseDelayDays)}`, `day ${fmtDay(lang, wave.summary.responseDelayDays)}`)}
              </strong>
            </p>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-dim">
            {scenario.preparation === "none"
              ? L(
                  lang,
                  "جرّب نفس الميكروب والجرعة بعد اللقاح: الذاكرة تجعل الاستجابة تبدأ أبكر والذروة أقل.",
                  "Try the same microbe and dose after vaccination: memory makes the response start earlier and peak lower.",
                )
              : scenario.variant
                ? L(
                    lang,
                    `المتحور لم يهرب تمامًا من الذاكرة، لكن تطابقها انخفض إلى ${fmtNum(lang, wave.summary.memoryMatch * 100)}٪ فكانت الموجة أكبر وأبطأ من نفس الميكروب.`,
                    `The variant did not escape memory completely, but the match fell to ${Math.round(wave.summary.memoryMatch * 100)}%, so the wave was larger and slower than the same microbe.`,
                  )
                : L(
                    lang,
                    `بفضل الذاكرة المناعية كانت الذروة أقل بنسبة ${fmtNum(lang, peakReduction)}٪ من أول مواجهة بنفس الجرعة.`,
                    `Thanks to immune memory, the peak was ${peakReduction}% lower than a first encounter at the same dose.`,
                  )}
          </p>
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------------
// Station 2 — meet the defenders.
// ------------------------------------------------------------------
interface Defender {
  id: string;
  ar: string;
  en: string;
  roleAr: string;
  roleEn: string;
  targetAr: string;
  targetEn: string;
  factAr: string;
  factEn: string;
  color: string;
  nucleus: "lobed" | "kidney" | "branches" | "round" | "small" | "granules";
}

const DEFENDERS: Defender[] = [
  {
    id: "neutrophil",
    ar: "الخلية المتعادلة",
    en: "Neutrophil",
    roleAr: "أول المستجيبين: تصل سريعًا وتلتهم البكتيريا والفطريات.",
    roleEn: "The first responder: it arrives quickly and engulfs bacteria and fungi.",
    targetAr: "بكتيريا وفطريات خارج الخلايا",
    targetEn: "Bacteria and fungi outside cells",
    factAr: "نواتها مقسمة إلى فصوص، وهي أكثر خلايا الدم البيضاء عددًا عادة.",
    factEn: "Its nucleus is divided into lobes, and it is usually the most numerous white blood cell.",
    color: "#7c3aed",
    nucleus: "lobed",
  },
  {
    id: "macrophage",
    ar: "الخلية البلعمية الكبيرة",
    en: "Macrophage",
    roleAr: "تلتهم الميكروبات وبقايا الخلايا، وتعرض المستضدات لتنبيه المناعة التكيفية.",
    roleEn: "It engulfs microbes and cell debris, then presents antigens to alert adaptive immunity.",
    targetAr: "ميكروبات وبقايا خلوية",
    targetEn: "Microbes and cellular debris",
    factAr: "اسمها يعني «الأكولة الكبيرة»، وتسكن كثيرًا من الأنسجة كحارس مقيم.",
    factEn: "Its name means “big eater”, and it lives in many tissues as a resident guard.",
    color: "#0e7490",
    nucleus: "kidney",
  },
  {
    id: "dendritic",
    ar: "الخلية المتغصنة",
    en: "Dendritic cell",
    roleAr: "رسول الاستطلاع: تلتقط المستضد وتعرضه على الخلايا التائية لبدء الاستجابة المتخصصة.",
    roleEn: "The scout messenger: it captures antigen and presents it to T cells to start the specialised response.",
    targetAr: "مستضدات تحتاج تعريفًا",
    targetEn: "Antigens that need identifying",
    factAr: "زوائدها المتفرعة تزيد سطح الالتقاط، كأغصان شجرة صغيرة.",
    factEn: "Its branching arms increase its capture surface, like a tiny tree.",
    color: "#15803d",
    nucleus: "branches",
  },
  {
    id: "bcell",
    ar: "الخلية البائية",
    en: "B cell",
    roleAr: "تتعرف على مستضد محدد، وتتحول إلى خلية بلازمية تصنع أجسامًا مضادة، أو خلية ذاكرة.",
    roleEn: "It recognises a specific antigen and becomes an antibody-making plasma cell or a memory cell.",
    targetAr: "مستضدات خارج الخلايا",
    targetEn: "Antigens outside cells",
    factAr: "كل خلية بائية متخصصة غالبًا في شكل مستضد واحد، كقفل لا يناسبه إلا مفتاحه.",
    factEn: "Each B cell is usually specialised for one antigen shape, like a lock with its own key.",
    color: "#b45309",
    nucleus: "round",
  },
  {
    id: "helper",
    ar: "الخلية التائية المساعدة",
    en: "Helper T cell",
    roleAr: "قائد التنسيق: ترسل إشارات تنشط الخلايا البائية والبلعمية والقاتلة.",
    roleEn: "The coordinator: it sends signals that activate B cells, macrophages and killer cells.",
    targetAr: "تنسيق الاستجابة كلها",
    targetEn: "Coordinating the whole response",
    factAr: "لا تصنع الأجسام المضادة بنفسها، لكنها تجعل صانعيها يعملون بقوة أكبر.",
    factEn: "It does not make antibodies itself, but it makes their makers work harder.",
    color: "#be185d",
    nucleus: "small",
  },
  {
    id: "cytotoxic",
    ar: "الخلية التائية القاتلة",
    en: "Cytotoxic T cell",
    roleAr: "تقتل خلايا الجسم المصابة بفيروس أو المتحولة، فتوقف مصنع تكاثر الفيروس.",
    roleEn: "It kills virus-infected or abnormal body cells, shutting down the virus factory.",
    targetAr: "خلايا مصابة بفيروس",
    targetEn: "Virus-infected cells",
    factAr: "هي لا تطارد الفيروس الحر أساسًا؛ هدفها الخلية التي اختبأ داخلها.",
    factEn: "It mainly targets the cell the virus is hiding inside, not free virus particles.",
    color: "#c2410c",
    nucleus: "granules",
  },
];

function DefenderDrawing({ defender, size = 76 }: { defender: Defender; size?: number }) {
  return (
    <svg viewBox="0 0 80 80" width={size} height={size} role="img" aria-label={defender.en}>
      {defender.nucleus === "branches" &&
        [18, 58, 112, 164, 216, 268, 320].map((deg) => {
          const a = (deg * Math.PI) / 180;
          return (
            <line
              key={deg}
              x1={40 + Math.cos(a) * 18}
              y1={40 + Math.sin(a) * 18}
              x2={40 + Math.cos(a) * 34}
              y2={40 + Math.sin(a) * 34}
              stroke={defender.color}
              strokeWidth={4}
              strokeLinecap="round"
            />
          );
        })}
      <path
        d="M 17 34 Q 19 16 39 15 Q 61 14 65 33 Q 69 52 54 63 Q 38 72 25 61 Q 13 50 17 34 Z"
        fill="#f8fafc"
        stroke="#cbd5e1"
        strokeWidth={2}
      />
      {defender.nucleus === "lobed" && (
        <>
          <circle cx={31} cy={34} r={9} fill={defender.color} />
          <circle cx={47} cy={40} r={10} fill={defender.color} opacity={0.9} />
          <circle cx={36} cy={52} r={8} fill={defender.color} opacity={0.8} />
        </>
      )}
      {defender.nucleus === "kidney" && (
        <path d="M 27 27 Q 54 20 55 40 Q 54 59 30 55 Q 20 43 27 27 Z" fill={defender.color} />
      )}
      {defender.nucleus === "branches" && <circle cx={40} cy={40} r={13} fill={defender.color} />}
      {defender.nucleus === "round" && <circle cx={40} cy={40} r={16} fill={defender.color} />}
      {defender.nucleus === "small" && <circle cx={40} cy={40} r={11} fill={defender.color} />}
      {defender.nucleus === "granules" && (
        <>
          <circle cx={40} cy={40} r={14} fill={defender.color} />
          {[
            [25, 27],
            [56, 28],
            [27, 55],
            [55, 54],
            [40, 20],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={3.2} fill="#f59e0b" />
          ))}
        </>
      )}
      <circle cx={26} cy={25} r={2.2} fill="#f59e0b" />
      <circle cx={57} cy={51} r={2.2} fill="#f59e0b" />
    </svg>
  );
}

function Defenders({
  lang,
  seen,
  onSeen,
}: {
  lang: Lang;
  seen: string[];
  onSeen: (id: string) => void;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = DEFENDERS.find((d) => d.id === openId) ?? null;

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <ShieldPlus className="h-5 w-5 text-accent" />
        {L(lang, "تعرّف على المدافعين", "Meet the defenders")}
        <span className="ms-auto text-sm font-bold text-dim">
          {fmtNum(lang, seen.length)}/{fmtNum(lang, DEFENDERS.length)}
        </span>
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "ست خلايا بيضاء بأدوار مختلفة: بعضها يلتهم، وبعضها يعرض المستضد، وبعضها يصنع الأجسام المضادة أو يقتل الخلايا المصابة.",
          "Six white blood cells with different jobs: some engulf, some present antigen, and some make antibodies or kill infected cells.",
        )}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {DEFENDERS.map((defender) => {
          const active = openId === defender.id;
          return (
            <button
              key={defender.id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setOpenId(active ? null : defender.id);
                if (!active) onSeen(defender.id);
              }}
              className="flex min-h-32 flex-col items-center justify-center gap-1 rounded-2xl border-2 p-2"
              style={{
                borderColor: active ? defender.color : "var(--border)",
                background: active ? "var(--accent-soft)" : "var(--bg)",
              }}
            >
              <DefenderDrawing defender={defender} size={62} />
              <span className="font-display text-xs font-bold leading-tight text-ink">
                {L(lang, defender.ar, defender.en)}
              </span>
              {seen.includes(defender.id) && (
                <Check className="h-3.5 w-3.5" style={{ color: "var(--good)" }} />
              )}
            </button>
          );
        })}
      </div>
      {open && (
        <div className="pop-in mt-3 rounded-2xl border border-line p-3.5" style={{ background: "var(--bg)" }} role="status">
          <p className="flex flex-wrap items-center gap-2 font-display text-sm font-black text-ink">
            {L(lang, open.ar, open.en)}
            <span className="rounded-full px-2 py-0.5 text-xs font-bold text-white" style={{ background: open.color }}>
              {L(lang, open.targetAr, open.targetEn)}
            </span>
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-dim">{L(lang, open.roleAr, open.roleEn)}</p>
          <p className="mt-1 text-sm leading-relaxed text-dim">{L(lang, open.factAr, open.factEn)}</p>
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------------
// Antibody lock-and-key game.
// ------------------------------------------------------------------
const ANTIGENS = [
  { id: "circle", ar: "دائرة", en: "Circle", color: "#7c3aed" },
  { id: "triangle", ar: "مثلث", en: "Triangle", color: "#0e7490" },
  { id: "square", ar: "مربع", en: "Square", color: "#15803d" },
  { id: "star", ar: "نجمة", en: "Star", color: "#b45309" },
  { id: "diamond", ar: "معين", en: "Diamond", color: "#be185d" },
  { id: "hexagon", ar: "سداسي", en: "Hexagon", color: "#c2410c" },
];

function makeAntibodyRound(excludeId?: string) {
  const pool = ANTIGENS.filter((a) => a.id !== excludeId);
  const target = pool[Math.floor(Math.random() * pool.length)] as (typeof ANTIGENS)[number];
  const wrong = shuffle(ANTIGENS.filter((a) => a.id !== target.id)).slice(0, 3);
  return { target, options: shuffle([target, ...wrong]) };
}

function AntibodyGame({
  lang,
  matched,
  onMatched,
}: {
  lang: Lang;
  matched: string[];
  onMatched: (id: string) => void;
}) {
  const [round, setRound] = useState(() => makeAntibodyRound());
  const [picked, setPicked] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [correct, setCorrect] = useState(0);

  const pick = (id: string) => {
    if (picked !== null) return;
    setPicked(id);
    setAttempts((n) => n + 1);
    if (id === round.target.id) {
      setCorrect((n) => n + 1);
      onMatched(id);
    }
  };

  const next = () => {
    setRound(makeAntibodyRound(round.target.id));
    setPicked(null);
  };

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <span className="font-display text-xl font-black" style={{ color: "var(--gold)" }}>Y</span>
        {L(lang, "لعبة القفل والمفتاح", "Lock-and-key game")}
        <span className="ms-auto text-sm font-bold text-dim">
          {fmtNum(lang, Math.min(matched.length, 4))}/{fmtNum(lang, 4)}
        </span>
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "كل جسم مضاد يناسب مستضدًا بشكل محدد. انظر إلى شكل المستضد على الميكروب، واختر الجسم المضاد الذي يطابقه.",
          "Each antibody fits a specific antigen shape. Look at the antigen on the microbe and choose the antibody that matches it.",
        )}
      </p>

      <div className="mt-3 flex items-center gap-3 rounded-2xl border border-line p-3.5" style={{ background: "var(--bg)" }}>
        <svg viewBox="0 0 100 100" className="h-24 w-24 shrink-0" role="img" aria-label={L(lang, "ميكروب عليه مستضد بشكل محدد", "A microbe carrying a specific antigen shape")}>
          {Array.from({ length: 10 }, (_, i) => {
            const a = (Math.PI / 5) * i;
            return (
              <line
                key={i}
                x1={50 + Math.cos(a) * 28}
                y1={50 + Math.sin(a) * 28}
                x2={50 + Math.cos(a) * 40}
                y2={50 + Math.sin(a) * 40}
                stroke="#7c3aed"
                strokeWidth={4}
                strokeLinecap="round"
              />
            );
          })}
          <circle cx={50} cy={50} r={31} fill="#7c3aed" stroke="#ffffff" strokeWidth={2} />
          <AntigenShape shape={round.target.id} x={50} y={50} size={30} color="#fde68a" />
        </svg>
        <div>
          <p className="font-display text-sm font-black text-ink">
            {L(lang, "ما الجسم المضاد المناسب؟", "Which antibody fits?")}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-dim">
            {L(
              lang,
              `أصبت ${fmtNum(lang, correct)} من ${fmtNum(lang, attempts)} محاولات، وطابقت ${fmtNum(lang, matched.length)} أشكال مختلفة.`,
              `You have ${correct} correct from ${attempts} attempts and have matched ${matched.length} different shapes.`,
            )}
          </p>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {round.options.map((option) => {
          const isAnswer = option.id === round.target.id;
          const isPicked = picked === option.id;
          return (
            <button
              key={option.id}
              type="button"
              disabled={picked !== null}
              onClick={() => pick(option.id)}
              className="flex min-h-28 flex-col items-center justify-center gap-1 rounded-2xl border-2 p-2"
              style={{
                borderColor:
                  picked !== null && isAnswer
                    ? "var(--good)"
                    : isPicked
                      ? "var(--bad)"
                      : "var(--border)",
                background:
                  picked !== null && isAnswer
                    ? "var(--good-soft)"
                    : isPicked
                      ? "var(--bad-soft)"
                      : "var(--bg)",
              }}
            >
              <svg viewBox="0 0 80 80" className="h-16 w-16" aria-hidden="true">
                <path
                  d="M 40 70 V 42 M 40 42 L 22 24 M 40 42 L 58 24"
                  fill="none"
                  stroke="#b97e10"
                  strokeWidth={6}
                  strokeLinecap="round"
                />
                <AntigenShape shape={option.id} x={20} y={18} size={17} color={option.color} />
                <AntigenShape shape={option.id} x={60} y={18} size={17} color={option.color} />
              </svg>
              <span className="font-display text-xs font-bold text-ink">{L(lang, option.ar, option.en)}</span>
            </button>
          );
        })}
      </div>

      {picked !== null && (
        <div className="pop-in mt-3" role="status">
          <p className="flex items-center gap-1.5 text-sm font-bold text-ink">
            {picked === round.target.id ? (
              <>
                <Check className="h-4 w-4" style={{ color: "var(--good)" }} />
                {L(
                  lang,
                  "صح! الجسم المضاد ارتبط بالمستضد المناسب، فيعادله ويعلّمه للخلايا البلعمية.",
                  "Right! The antibody bound its matching antigen, neutralising it and tagging it for phagocytes.",
                )}
              </>
            ) : (
              <>
                <X className="h-4 w-4" style={{ color: "var(--bad)" }} />
                {L(
                  lang,
                  `لا، المستضد كان ${round.target.ar}. الأجسام المضادة متخصصة ولا تناسب كل الأشكال.`,
                  `No — the antigen was a ${round.target.en.toLowerCase()}. Antibodies are specific and do not fit every shape.`,
                )}
              </>
            )}
          </p>
          <button
            type="button"
            onClick={next}
            className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-sm font-bold text-white"
          >
            <RotateCcw className="h-4 w-4" /> {L(lang, "مستضد جديد", "New antigen")}
          </button>
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------------
// Learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS: { ar: string; en: string; bodyAr: string; bodyEn: string }[] = [
  {
    ar: "الحواجز والمناعة الفطرية",
    en: "Barriers & innate immunity",
    bodyAr: "أول دفاع ليس خلية بيضاء: الجلد والمخاط والأهداب وحمض المعدة تمنع كثيرًا من الميكروبات من الدخول أصلًا. وإذا دخل ميكروب، تستجيب المناعة الفطرية فورًا بالالتهاب والخلايا المتعادلة والبلعمية، من غير أن تحتاج إلى تعرف سابق عليه.",
    bodyEn: "The first defence is not a white blood cell: skin, mucus, cilia and stomach acid stop many microbes from entering at all. If one gets in, innate immunity responds at once with inflammation, neutrophils and macrophages, without needing prior recognition.",
  },
  {
    ar: "الابتلاع وعرض المستضد",
    en: "Engulfing & antigen presentation",
    bodyAr: "الخلايا البلعمية والمتعادلة تلتهم الميكروبات وتهضمها. وبعض الخلايا، خصوصًا المتغصنة والبلعمية، تعرض قطعة من الميكروب تسمى المستضد على سطحها، فتتعرف عليها الخلايا التائية وتبدأ الاستجابة المتخصصة.",
    bodyEn: "Macrophages and neutrophils engulf and digest microbes. Some cells, especially dendritic cells and macrophages, display a piece of the microbe — an antigen — on their surface so T cells can recognise it and start the specialised response.",
  },
  {
    ar: "الخلايا البائية والأجسام المضادة",
    en: "B cells & antibodies",
    bodyAr: "عندما تتعرف خلية بائية على مستضدها وتنشط، تتكاثر وتتحول بعض نسلها إلى خلايا بلازمية تصنع أجسامًا مضادة على شكل Y. ترتبط الأجسام المضادة بالمستضد فتعادله، وتعلّمه للابتلاع، وتساعد على تنشيط بروتينات المتممة.",
    bodyEn: "When a B cell recognises its antigen and is activated, it multiplies and some descendants become plasma cells making Y-shaped antibodies. Antibodies bind the antigen to neutralise it, tag it for engulfing and help activate complement proteins.",
  },
  {
    ar: "الخلايا التائية: مساعدة وقتل",
    en: "T cells: helping & killing",
    bodyAr: "الخلايا التائية المساعدة تنسق الاستجابة بإشارات تنشط الخلايا البائية والبلعمية. أما القاتلة فتتعرف على خلايا الجسم المصابة بفيروس وتقتلها قبل أن تصنع نسخًا أكثر منه. لذلك تحتاج الفيروسات غالبًا إلى دفاع خلوي، لا أجسام مضادة فقط.",
    bodyEn: "Helper T cells coordinate the response with signals that activate B cells and macrophages. Cytotoxic T cells recognise virus-infected body cells and kill them before they make more virus. That is why viruses usually need cellular defence, not antibodies alone.",
  },
  {
    ar: "الذاكرة المناعية واللقاحات",
    en: "Immune memory & vaccines",
    bodyAr: "بعد العدوى أو اللقاح تبقى خلايا ذاكرة بائية وتائية. اللقاح يعرّف الجهاز المناعي على مستضد بصورة آمنة — قد تكون ميكروبًا مضعفًا أو معطلًا أو جزءًا منه أو تعليمات لصنع جزء منه، بحسب نوع اللقاح — فإذا جاء الميكروب الحقيقي كانت الاستجابة أسرع وأقوى وغالبًا أخف أعراضًا.",
    bodyEn: "After infection or vaccination, memory B and T cells remain. A vaccine introduces an antigen safely — as a weakened or inactivated microbe, part of one, or instructions to make part of one, depending on the vaccine — so if the real microbe arrives, the response is faster, stronger and often milder.",
  },
  {
    ar: "المتحورات ومناعة المجتمع",
    en: "Variants & community immunity",
    bodyAr: "إذا تغير شكل مستضد الميكروب، قد تتعرف عليه الذاكرة جزئيًا فقط، فتكون الموجة أكبر مما لو بقي كما هو. وعندما يكون كثير من الناس محميين باللقاح أو إصابة سابقة، يجد الميكروب مضيفين أقل فينتشر أبطأ، وهذا يحمي أيضًا من لا يستطيعون أخذ بعض اللقاحات.",
    bodyEn: "If a microbe's antigen changes shape, memory may recognise it only partly, making the wave larger than if it had stayed the same. When many people are protected by vaccination or prior infection, the microbe finds fewer hosts and spreads more slowly, also protecting people who cannot receive some vaccines.",
  },
];

function LearnCards({
  lang,
  read,
  onRead,
}: {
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
        <span className="ms-auto text-sm font-bold text-dim">
          {fmtNum(lang, read.length)}/{fmtNum(lang, LEARN_CARDS.length)}
        </span>
      </h2>
      <div className="mt-3 flex flex-col gap-2">
        {LEARN_CARDS.map((card, i) => {
          const isOpen = open === i;
          const isRead = read.includes(i);
          return (
            <div key={card.en} className="rounded-2xl border border-line">
              <button
                type="button"
                onClick={() => {
                  setOpen(isOpen ? null : i);
                  if (!isOpen) onRead(i);
                }}
                className="flex min-h-12 w-full items-center gap-2 px-3.5 font-display text-sm font-bold text-ink"
                aria-expanded={isOpen}
              >
                <span className="flex-1 text-start">{L(lang, card.ar, card.en)}</span>
                {isRead && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
                {isOpen ? (
                  <ChevronLeft className="h-4 w-4 shrink-0 rotate-90 text-dim" />
                ) : (
                  <ChevronLeft className="h-4 w-4 shrink-0 -rotate-90 text-dim" />
                )}
              </button>
              {isOpen && (
                <p className="pop-in px-3.5 pb-3 text-sm leading-relaxed text-dim">
                  {L(lang, card.bodyAr, card.bodyEn)}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Final quiz (8 questions).
// ------------------------------------------------------------------
interface QuizOption {
  ar: string;
  en: string;
}
interface QuizQ {
  textAr: string;
  textEn: string;
  options: QuizOption[];
  answer: number;
}

function makeQuiz(): QuizQ[] {
  const withAnswer = (
    right: QuizOption,
    wrongs: QuizOption[],
  ): { options: QuizOption[]; answer: number } => {
    const options = shuffle([right, ...wrongs.slice(0, 3)]);
    return { options, answer: options.indexOf(right) };
  };
  const qs: QuizQ[] = [];

  {
    const { options, answer } = withAnswer(
      { ar: "الخلايا المتعادلة والبلعمية", en: "Neutrophils and macrophages" },
      [
        { ar: "خلايا الذاكرة فقط", en: "Memory cells only" },
        { ar: "الخلايا الحمراء", en: "Red blood cells" },
        { ar: "الصفائح الدموية", en: "Platelets" },
      ],
    );
    qs.push({
      textAr: "من يصل عادة أولًا لالتهام البكتيريا عند بدء العدوى؟",
      textEn: "Who usually arrives first to engulf bacteria when an infection begins?",
      options,
      answer,
    });
  }
  {
    const { options, answer } = withAnswer(
      { ar: "الخلايا البائية عبر الخلايا البلازمية", en: "B cells through plasma cells" },
      [
        { ar: "الخلايا الحمراء", en: "Red blood cells" },
        { ar: "الخلايا المتعادلة", en: "Neutrophils" },
        { ar: "خلايا الجلد", en: "Skin cells" },
      ],
    );
    qs.push({
      textAr: "من يصنع الأجسام المضادة؟",
      textEn: "Who makes antibodies?",
      options,
      answer,
    });
  }
  {
    const { options, answer } = withAnswer(
      { ar: "الخلية التائية القاتلة", en: "The cytotoxic T cell" },
      [
        { ar: "الخلية البائية", en: "The B cell" },
        { ar: "الخلية المتعادلة", en: "The neutrophil" },
        { ar: "الخلية الحمراء", en: "The red blood cell" },
      ],
    );
    qs.push({
      textAr: "أي خلية تقتل خلايا الجسم المصابة بفيروس لتوقف تكاثره؟",
      textEn: "Which cell kills virus-infected body cells to stop viral replication?",
      options,
      answer,
    });
  }
  {
    const { options, answer } = withAnswer(
      { ar: "يكوّن ذاكرة مناعية قبل العدوى الحقيقية", en: "It builds immune memory before the real infection" },
      [
        { ar: "يقتل كل الفيروسات في الهواء", en: "It kills every virus in the air" },
        { ar: "يستبدل خلايا الدم البيضاء", en: "It replaces white blood cells" },
        { ar: "يمنع دخول أي ميكروب من الجلد", en: "It stops every microbe entering through skin" },
      ],
    );
    qs.push({
      textAr: "ما الفكرة الأساسية من اللقاح؟",
      textEn: "What is the basic idea of a vaccine?",
      options,
      answer,
    });
  }
  {
    const { options, answer } = withAnswer(
      { ar: "المستضد الذي يناسب شكلها", en: "The antigen that fits its shape" },
      [
        { ar: "أي ميكروب مهما كان شكله", en: "Any microbe whatever its shape" },
        { ar: "خلايا الدم الحمراء", en: "Red blood cells" },
        { ar: "الماء في الدم", en: "The water in blood" },
      ],
    );
    qs.push({
      textAr: "بماذا يرتبط الجسم المضاد عادة؟",
      textEn: "What does an antibody usually bind?",
      options,
      answer,
    });
  }
  {
    const { options, answer } = withAnswer(
      { ar: "خلايا الذاكرة تستجيب أسرع وأقوى", en: "Memory cells respond faster and more strongly" },
      [
        { ar: "الميكروب يصبح غير مرئي دائمًا", en: "The microbe always becomes invisible" },
        { ar: "الجلد يصبح أسمك فورًا", en: "The skin instantly becomes thicker" },
        { ar: "الخلايا الحمراء تصنع أجسامًا مضادة", en: "Red blood cells make antibodies" },
      ],
    );
    qs.push({
      textAr: "لماذا تكون المواجهة الثانية لنفس الميكروب أسرع غالبًا؟",
      textEn: "Why is a second encounter with the same microbe usually faster?",
      options,
      answer,
    });
  }
  {
    const { options, answer } = withAnswer(
      { ar: "قد تتعرف عليه الذاكرة جزئيًا فقط", en: "Memory may recognise it only partly" },
      [
        { ar: "تصبح الذاكرة أقوى دائمًا", en: "Memory always becomes stronger" },
        { ar: "تختفي كل الخلايا البيضاء", en: "All white blood cells disappear" },
        { ar: "لا يتغير شيء إطلاقًا", en: "Nothing changes at all" },
      ],
    );
    qs.push({
      textAr: "إذا تغير شكل مستضد الميكروب في متحور جديد، فماذا قد يحدث؟",
      textEn: "If a new variant changes the microbe's antigen shape, what may happen?",
      options,
      answer,
    });
  }
  {
    const { options, answer } = withAnswer(
      { ar: "لا، المضادات الحيوية تستهدف البكتيريا لا الفيروسات", en: "No — antibiotics target bacteria, not viruses" },
      [
        { ar: "نعم، تقتل كل الفيروسات", en: "Yes — they kill all viruses" },
        { ar: "نعم، لأنها أجسام مضادة", en: "Yes — because they are antibodies" },
        { ar: "لا، لأنها تستهدف الخلايا الحمراء", en: "No — because they target red blood cells" },
      ],
    );
    qs.push({
      textAr: "هل تعالج المضادات الحيوية العدوى الفيروسية؟",
      textEn: "Do antibiotics treat viral infections?",
      options,
      answer,
    });
  }

  return shuffle(qs);
}

function FinalQuiz({
  lang,
  token,
  onScore,
}: {
  lang: Lang;
  token: string | null;
  onScore: (score: number) => void;
}) {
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
      await api.recordChallengeResult({
        token: token ?? undefined,
        kind: "immune",
        correct: args.correct,
        total: args.total,
        durationSec: args.durationSec,
        localDate: localToday(),
      }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    },
    onError: () => setAwarded(0),
  });

  const start = () => {
    setQuestions(makeQuiz());
    setIdx(0);
    setPicked(null);
    setScore(0);
    setAwarded(null);
    startedRef.current = Date.now();
    setStarted(true);
  };

  const pick = (i: number) => {
    if (picked !== null || !q) return;
    setPicked(i);
    const ok = i === q.answer;
    const nextScore = score + (ok ? 1 : 0);
    if (ok) setScore(nextScore);
    window.setTimeout(() => {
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
        {started && !done && (
          <span className="ms-auto text-sm font-bold text-dim">
            {fmtNum(lang, idx + 1)}/{fmtNum(lang, questions.length)}
          </span>
        )}
      </h2>

      {!started && (
        <div className="pop-in mt-3 text-center">
          <p className="text-sm leading-relaxed text-dim">
            {L(
              lang,
              "٨ أسئلة عن الخلايا البيضاء والأجسام المضادة واللقاحات والذاكرة المناعية — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on white blood cells, antibodies, vaccines and immune memory — every correct answer earns 2 real account points.",
            )}
          </p>
          <button
            type="button"
            onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white"
          >
            <ShieldPlus className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
          </button>
        </div>
      )}

      {started && !done && q && (
        <div className="pop-in mt-3" key={idx}>
          <p className="font-display text-lg font-bold leading-relaxed text-ink">
            {L(lang, q.textAr, q.textEn)}
          </p>
          <div className="mt-3 grid gap-2">
            {q.options.map((opt, i) => {
              const isAnswer = i === q.answer;
              const isPicked = picked === i;
              return (
                <button
                  key={`${opt.en}-${i}`}
                  type="button"
                  onClick={() => pick(i)}
                  disabled={picked !== null}
                  className="min-h-12 rounded-2xl border-2 px-4 text-start font-display text-base font-bold text-ink"
                  style={{
                    borderColor:
                      picked !== null && isAnswer
                        ? "var(--good)"
                        : isPicked
                          ? "var(--bad)"
                          : "var(--border)",
                    background:
                      picked !== null && isAnswer
                        ? "var(--good-soft)"
                        : isPicked
                          ? "var(--bad-soft)"
                          : "var(--bg)",
                  }}
                >
                  <span dir="auto" className="inline-block">{L(lang, opt.ar, opt.en)}</span>
                  {picked !== null && isAnswer && (
                    <Check className="ms-2 inline h-5 w-5" style={{ color: "var(--good)" }} />
                  )}
                  {isPicked && !isAnswer && (
                    <X className="ms-2 inline h-5 w-5" style={{ color: "var(--bad)" }} />
                  )}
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
            {L(
              lang,
              `جبت ${fmtNum(lang, score)} من ${fmtNum(lang, questions.length)}`,
              `You scored ${score} of ${questions.length}`,
            )}
          </p>
          <p className="mt-1 text-sm text-dim" role="status">
            {token
              ? awarded !== null
                ? awarded > 0
                  ? L(
                      lang,
                      `كسبت ${fmtNum(lang, awarded)} نقطة انضافت لنقاطك.`,
                      `You earned ${awarded} points, added to your total.`,
                    )
                  : L(lang, "مفيش نقاط المرة دي — جرّب تاني.", "No points this time — try again.")
                : L(lang, "بنحفظ نتيجتك…", "Saving your result…")
              : L(
                  lang,
                  "سجّل دخولك عشان الإجابات الصحيحة تتحول لنقاط.",
                  "Sign in so correct answers turn into points.",
                )}
          </p>
          <button
            type="button"
            onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white"
          >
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
export function ImmuneSystemScreen({
  lang,
  theme,
  onToggleTheme,
  token,
  onClose,
}: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<ImmuneStore>(() => loadStore());

  // Opening from deep inside the features folders must land at the top
  // of this screen, not at the folder's retained scroll offset.
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, []);

  const update = (fn: (s: ImmuneStore) => ImmuneStore) => {
    setStore((prev) => {
      const next = fn(prev);
      saveStore(next);
      return next;
    });
  };

  const onWaveComplete = (
    scenario: ImmuneScenario,
    summary: ImmuneSummary,
    baselinePeak: number,
  ) => {
    if (summary.clearanceDay === null) return;
    update((s) => ({
      ...s,
      firstCleared: s.firstCleared || scenario.preparation === "none",
      vaccineProtected:
        s.vaccineProtected ||
        (scenario.preparation === "vaccine" &&
          !scenario.variant &&
          summary.peakLoad < baselinePeak),
      secondCleared:
        s.secondCleared || (scenario.preparation === "prior" && !scenario.variant),
      variantCleared:
        s.variantCleared || (scenario.preparation !== "none" && scenario.variant),
    }));
  };

  const doneCount = useMemo(
    () => CHALLENGES.filter((c) => c.done(store)).length,
    [store],
  );
  const allDone = doneCount === CHALLENGES.length;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button
          type="button"
          onClick={onClose}
          aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink"
        >
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <ShieldPlus className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "محاكاة جهاز المناعة", "Immune System Simulation")}</span>
        </h1>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink"
        >
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="flex flex-col gap-4">
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <p className="text-sm leading-relaxed text-dim">
            {L(
              lang,
              "جسمك عنده جيش منظم: خلايا بيضاء تلتهم الميكروبات، وخلايا بائية تصنع أجسامًا مضادة، وخلايا تائية تنسق وتقتل الخلايا المصابة، وذاكرة تجعل المواجهة الثانية أسرع. شغّل موجات العدوى بنفسك واكسب شارة «حارس المناعة».",
              "Your body has an organised army: white blood cells engulf microbes, B cells make antibodies, T cells coordinate and kill infected cells, and memory makes the second encounter faster. Run the infection waves yourself and earn the “Immune Guardian” badge.",
            )}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Flag className="h-4 w-4 shrink-0 text-accent" />
            <div className="h-2.5 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
              <div
                className="h-2.5 rounded-full transition-all duration-500"
                style={{ width: `${(doneCount / CHALLENGES.length) * 100}%`, background: "var(--accent)" }}
              />
            </div>
            <span className="text-sm font-bold text-dim">
              {fmtNum(lang, doneCount)}/{fmtNum(lang, CHALLENGES.length)}
            </span>
          </div>
          {allDone && (
            <p
              className="pop-in mt-3 flex items-center gap-2 rounded-2xl p-3 font-display text-sm font-black text-ink"
              style={{ background: "var(--gold-soft)" }}
              role="status"
            >
              <Award className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
              {L(
                lang,
                "شارة «حارس المناعة» — خلّصت التحديات الستة كلها!",
                "The “Immune Guardian” badge — you finished all six challenges!",
              )}
            </p>
          )}
        </section>

        <WaveSimulator lang={lang} onComplete={onWaveComplete} />
        <Defenders
          lang={lang}
          seen={store.defendersSeen}
          onSeen={(id) =>
            update((s) =>
              s.defendersSeen.includes(id)
                ? s
                : { ...s, defendersSeen: [...s.defendersSeen, id] },
            )
          }
        />
        <AntibodyGame
          lang={lang}
          matched={store.matchedAntigens}
          onMatched={(id) =>
            update((s) =>
              s.matchedAntigens.includes(id)
                ? s
                : { ...s, matchedAntigens: [...s.matchedAntigens, id] },
            )
          }
        />
        <LearnCards
          lang={lang}
          read={store.cardsRead}
          onRead={(i) =>
            update((s) =>
              s.cardsRead.includes(i) ? s : { ...s, cardsRead: [...s.cardsRead, i] },
            )
          }
        />
        <FinalQuiz
          lang={lang}
          token={token}
          onScore={(sc) => update((s) => ({ ...s, quizBest: Math.max(s.quizBest, sc) }))}
        />

        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Trophy className="h-5 w-5 text-accent" />
            {L(lang, "التحديات", "Challenges")}
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            {CHALLENGES.map((c) => {
              const done = c.done(store);
              return (
                <li
                  key={c.id}
                  className="flex items-center gap-2.5 rounded-2xl border border-line px-3.5 py-2.5"
                >
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                    style={{
                      background: done ? "var(--good-soft)" : "var(--surface-2)",
                      color: done ? "var(--good)" : "var(--dim)",
                    }}
                  >
                    {done ? <Check className="h-4 w-4" /> : <Flag className="h-4 w-4" />}
                  </span>
                  <span className="flex-1 text-sm font-bold text-ink">{L(lang, c.ar, c.en)}</span>
                  <span className="shrink-0 font-display text-sm font-black text-dim" dir="ltr">
                    {fmtStr(lang, c.progress(store))}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 flex items-center gap-1.5 text-xs leading-relaxed text-dim">
            <Lightbulb className="h-4 w-4 shrink-0 text-accent" />
            {L(
              lang,
              "الحمى والالتهاب ليسا دائمًا «عدوًا»؛ جزء من الأعراض يأتي من استجابة الجسم نفسها وهي تقاتل الميكروب.",
              "Fever and inflammation are not always “the enemy”; part of the symptoms comes from the body's own response while it fights the microbe.",
            )}
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-xs leading-relaxed text-dim">
            <Syringe className="h-4 w-4 shrink-0 text-accent" />
            {L(
              lang,
              "المضادات الحيوية تستهدف البكتيريا، ولا تعالج الفيروسات؛ استخدامها بلا حاجة يساعد البكتيريا على مقاومة الدواء.",
              "Antibiotics target bacteria and do not treat viruses; using them when not needed helps bacteria become drug-resistant.",
            )}
          </p>
        </section>
      </div>
    </main>
  );
}
