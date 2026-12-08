// ورشة البوابات المنطقية — the logic gates workshop.
// (Batch queue #3 of 14, 2026-12-07; built and tested individually,
// held for the batch publish with the rest of the queue.)
//
// Four stations on real Boolean logic, all computed by the pure
// model in logicGatesModel.ts: (1) a gate explorer for AND / OR /
// NOT / XOR / NAND / NOR with drawn gate symbols, toggleable
// inputs, a lit output lamp and the live truth table with the
// current row highlighted; (2) a decision-machine builder — pick
// two gates to wire three inputs into one decision, checked
// against four missions over all 8 input combinations; (3) the
// half adder, adding two binary digits with SUM = XOR and
// CARRY = AND exactly as a processor does; (4) a predict-the-
// output game. Six learn cards, six challenges and an 8-question
// final quiz paying real account points through
// recordChallengeResult (kind "logicgates", 2 points per correct
// answer). Progress persists on the device; finishing all six
// challenges earns the «مهندس البوابات المنطقية» (Logic Gates
// Engineer) badge.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
Award, BookOpen, Check, ChevronLeft, ChevronRight, CircuitBoard,
Flag, GraduationCap, Lightbulb, Moon, Plus, RotateCcw, Sun,
Target, Trophy, Wrench, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";
import {
BINARY_GATES,
GATE_TYPES,
evalGate,
evalMachine,
halfAdder,
machineScore,
truthTable,
type BinaryGate,
type Bit,
type GateType,
} from "./logicGatesModel";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

const arDigits = (s: string) =>
  s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = Math.round(n).toLocaleString("en-US");
  return lang === "ar" ? arDigits(s).replace(/,/g, "٬") : s;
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
// Gate names and one-line rules.
// ------------------------------------------------------------------
const GATE_INFO: Record<GateType, { ar: string; ruleAr: string; ruleEn: string }> = {
  AND: {
    ar: "و",
    ruleAr: "المخرج ١ فقط إذا كان المدخلان معًا ١ — زي مفتاحين على التوالي، لازم الاتنين يشتغلوا.",
    ruleEn: "Output 1 only when both inputs are 1 — like two switches in series; both must be on.",
  },
  OR: {
    ar: "أو",
    ruleAr: "المخرج ١ إذا كان أي مدخل ١ — زي مفتاحين على التوازي، واحد يكفي.",
    ruleEn: "Output 1 if either input is 1 — like two switches in parallel; one is enough.",
  },
  NOT: {
    ar: "ليس",
    ruleAr: "تعكس المدخل: ٠ تبقى ١ و١ تبقى ٠. بوابة بمدخل واحد فقط.",
    ruleEn: "It flips the input: 0 becomes 1 and 1 becomes 0. A one-input gate.",
  },
  XOR: {
    ar: "أو الحصرية",
    ruleAr: "المخرج ١ إذا اختلف المدخلان — واحد فقط لا الاثنان معًا.",
    ruleEn: "Output 1 when the inputs differ — exactly one, not both.",
  },
  NAND: {
    ar: "ليس و",
    ruleAr: "عكس AND: المخرج ٠ فقط إذا كان المدخلان معًا ١، وغير كده ١ دايمًا.",
    ruleEn: "The opposite of AND: output 0 only when both inputs are 1, otherwise always 1.",
  },
  NOR: {
    ar: "ليس أو",
    ruleAr: "عكس OR: المخرج ١ فقط إذا كان المدخلان معًا ٠.",
    ruleEn: "The opposite of OR: output 1 only when both inputs are 0.",
  },
};

// ------------------------------------------------------------------
// Persistent progress + challenges.
// ------------------------------------------------------------------
interface LogicGatesStore {
  gatesTried: string[];
  missionsSolved: number[];
  adderCombos: string[];
  predictionsRight: number;
  cardsRead: number[];
  quizBest: number;
}

const STORE_KEY = "emtehanak-logicgates-v1";
const EMPTY_STORE: LogicGatesStore = {
  gatesTried: [],
  missionsSolved: [],
  adderCombos: [],
  predictionsRight: 0,
  cardsRead: [],
  quizBest: 0,
};

function loadStore(): LogicGatesStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<LogicGatesStore>;
    const strs = (v: unknown) =>
      Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
    const nums = (v: unknown) =>
      Array.isArray(v) ? v.filter((x): x is number => typeof x === "number") : [];
    return {
      gatesTried: strs(p.gatesTried),
      missionsSolved: nums(p.missionsSolved),
      adderCombos: strs(p.adderCombos),
      predictionsRight:
        typeof p.predictionsRight === "number" && Number.isFinite(p.predictionsRight)
          ? p.predictionsRight
          : 0,
      cardsRead: nums(p.cardsRead),
      quizBest:
        typeof p.quizBest === "number" && Number.isFinite(p.quizBest) ? p.quizBest : 0,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: LogicGatesStore) {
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
  done: (s: LogicGatesStore) => boolean;
  progress: (s: LogicGatesStore) => string;
}

const CHALLENGES: ChallengeDef[] = [
  {
    id: "gates",
    ar: "جرّب البوابات الست كلها: AND وOR وNOT وXOR وNAND وNOR",
    en: "Try all six gates: AND, OR, NOT, XOR, NAND and NOR",
    done: (s) => s.gatesTried.length >= 6,
    progress: (s) => `${Math.min(s.gatesTried.length, 6)}/6`,
  },
  {
    id: "missions",
    ar: "ابنِ آلة قرارات تحل ٣ مهام من الأربع",
    en: "Build a decision machine that solves 3 of the 4 missions",
    done: (s) => s.missionsSolved.length >= 3,
    progress: (s) => `${Math.min(s.missionsSolved.length, 3)}/3`,
  },
  {
    id: "adder",
    ar: "جرّب الحالات الأربع كلها في الجامع النصفي",
    en: "Try all four cases in the half adder",
    done: (s) => s.adderCombos.length >= 4,
    progress: (s) => `${Math.min(s.adderCombos.length, 4)}/4`,
  },
  {
    id: "predict",
    ar: "توقّع المخرج صح ٨ مرات في لعبة التوقع",
    en: "Predict the output correctly 8 times in the prediction game",
    done: (s) => s.predictionsRight >= 8,
    progress: (s) => `${Math.min(s.predictionsRight, 8)}/8`,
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
// Shared small pieces.
// ------------------------------------------------------------------
function StationShell({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <span className="text-accent">{icon}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function BitToggle({
  label,
  value,
  onChange,
  ariaLabel,
}: {
  label: string;
  value: Bit;
  onChange: (v: Bit) => void;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(value === 1 ? 0 : 1)}
      aria-label={ariaLabel}
      aria-pressed={value === 1}
      className="flex min-h-12 items-center gap-2 rounded-2xl border-2 px-3 font-display text-sm font-bold text-ink"
      style={{
        borderColor: value === 1 ? "var(--good)" : "var(--border)",
        background: value === 1 ? "var(--good-soft)" : "var(--bg)",
      }}
    >
      <span
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-black text-white"
        style={{ background: value === 1 ? "var(--good)" : "var(--dim)" }}
        dir="ltr"
      >
        {value}
      </span>
      <span className="text-start">{label}</span>
    </button>
  );
}

function Lamp({ on, label }: { on: boolean; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <span
        className="flex h-12 w-12 items-center justify-center rounded-full border-2 font-display text-lg font-black"
        style={{
          borderColor: on ? "var(--gold)" : "var(--border)",
          background: on ? "var(--gold-soft)" : "var(--bg)",
          color: on ? "var(--gold)" : "var(--dim)",
          boxShadow: on ? "0 0 18px 2px var(--gold-soft)" : "none",
        }}
        dir="ltr"
        role="status"
        aria-label={label}
      >
        {on ? 1 : 0}
      </span>
      <span className="text-xs font-bold text-dim">{label}</span>
    </div>
  );
}

/**
 * The standard gate symbol, drawn as SVG paths: AND is a D shape,
 * OR a curved shield, XOR adds a second curve, NOT a triangle,
 * and NAND/NOR add the small inversion circle at the output.
 */
function GateSymbol({ gate, out }: { gate: GateType; out: Bit }) {
  const stroke = out === 1 ? "var(--good)" : "var(--dim)";
  const fill = out === 1 ? "var(--good-soft)" : "var(--bg)";
  const common = {
    fill,
    stroke,
    strokeWidth: 3,
    strokeLinejoin: "round" as const,
  };
  return (
    <svg viewBox="0 0 120 90" className="h-20 w-28 shrink-0" role="img" aria-label={gate}>
      {gate === "AND" || gate === "NAND" ? (
        <path d="M25 10 H60 A35 35 0 0 1 60 80 H25 Z" {...common} />
      ) : gate === "NOT" ? (
        <path d="M30 12 L82 45 L30 78 Z" {...common} />
      ) : (
        <>
          {gate === "XOR" && (
            <path d="M14 10 Q34 45 14 80" fill="none" stroke={stroke} strokeWidth={3} />
          )}
          <path d="M25 10 Q45 45 25 80 Q70 80 92 45 Q70 10 25 10 Z" {...common} />
        </>
      )}
      {(gate === "NAND" || gate === "NOR" || gate === "NOT") && (
        <circle
          cx={gate === "NOT" ? 90 : 99}
          cy={45}
          r={7}
          fill="var(--surface)"
          stroke={stroke}
          strokeWidth={3}
        />
      )}
      <text
        x={gate === "NOT" ? 48 : 52}
        y={50}
        textAnchor="middle"
        fontSize={gate.length > 3 ? 13 : 15}
        fontWeight={800}
        fill="var(--text)"
      >
        {gate}
      </text>
    </svg>
  );
}

// ------------------------------------------------------------------
// Station 1 — gate explorer + truth table.
// ------------------------------------------------------------------
function GateExplorer({
  lang,
  onTry,
}: {
  lang: Lang;
  onTry: (gate: GateType) => void;
}) {
  const [gate, setGate] = useState<GateType>("AND");
  const [a, setA] = useState<Bit>(1);
  const [b, setB] = useState<Bit>(0);
  const out = evalGate(gate, a, b);
  const rows = truthTable(gate);

  useEffect(() => {
    onTry(gate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gate]);

  return (
    <StationShell
      icon={<CircuitBoard className="h-5 w-5" />}
      title={L(lang, "مستكشف البوابات وجداول الحقيقة", "Gate Explorer & Truth Tables")}
    >
      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={L(lang, "اختر بوابة", "Choose a gate")}>
        {GATE_TYPES.map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => setGate(g)}
            aria-pressed={gate === g}
            className="min-h-11 flex-1 rounded-xl border-2 px-2 font-display text-sm font-black text-ink"
            style={{
              borderColor: gate === g ? "var(--accent)" : "var(--border)",
              background: gate === g ? "var(--accent-soft)" : "var(--bg)",
            }}
            dir="ltr"
          >
            {g}
          </button>
        ))}
      </div>
      <p className="mt-2 text-sm leading-relaxed text-dim">
        <span className="font-display font-bold text-ink">
          {gate} ({GATE_INFO[gate].ar}) —{" "}
        </span>
        {L(lang, GATE_INFO[gate].ruleAr, GATE_INFO[gate].ruleEn)}
      </p>

      <div className="mt-3 flex items-center justify-between gap-2" dir="ltr">
        <div className="flex flex-col gap-2">
          <BitToggle
            label="A"
            value={a}
            onChange={setA}
            ariaLabel={L(lang, "بدّل المدخل A", "Toggle input A")}
          />
          {gate !== "NOT" && (
            <BitToggle
              label="B"
              value={b}
              onChange={setB}
              ariaLabel={L(lang, "بدّل المدخل B", "Toggle input B")}
            />
          )}
        </div>
        <GateSymbol gate={gate} out={out} />
        <Lamp on={out === 1} label={L(lang, "المخرج", "Output")} />
      </div>
      <p className="mt-1 text-center font-display text-sm font-bold text-dim" dir="ltr">
        {gate === "NOT" ? `NOT ${a} = ${out}` : `${a} ${gate} ${b} = ${out}`}
      </p>

      <div className="mt-3 overflow-hidden rounded-2xl border border-line">
        <table className="w-full text-center font-display text-sm font-bold" dir="ltr">
          <thead>
            <tr style={{ background: "var(--surface-2)" }}>
              <th className="py-1.5">A</th>
              {gate !== "NOT" && <th className="py-1.5">B</th>}
              <th className="py-1.5">{gate}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const current = r.a === a && (gate === "NOT" || r.b === b);
              return (
                <tr
                  key={`${r.a}-${r.b}`}
                  style={{
                    background: current ? "var(--accent-soft)" : "transparent",
                    color: current ? "var(--text)" : "var(--dim)",
                  }}
                >
                  <td className="py-1.5">{r.a}</td>
                  {gate !== "NOT" && <td className="py-1.5">{r.b}</td>}
                  <td
                    className="py-1.5 font-black"
                    style={{ color: r.out === 1 ? "var(--good)" : undefined }}
                  >
                    {r.out}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-dim">
        {L(
          lang,
          "ده جدول الحقيقة: كل الاحتمالات الممكنة للمداخل والمخرج المقابل لها. الصف المظلّل هو حالتك الحالية — بدّل A وB وشوف الصف بيتحرك.",
          "This is the truth table: every possible input combination and its output. The highlighted row is your current state — toggle A and B and watch the row move.",
        )}
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 2 — decision machine missions.
// ------------------------------------------------------------------
interface Mission {
  titleAr: string;
  titleEn: string;
  storyAr: string;
  storyEn: string;
  inputsAr: [string, string, string];
  inputsEn: [string, string, string];
  outputAr: string;
  outputEn: string;
  target: (a: Bit, b: Bit, c: Bit) => Bit;
  hintAr: string;
  hintEn: string;
}

const MISSIONS: Mission[] = [
  {
    titleAr: "مصباح الغرفة",
    titleEn: "The Room Lamp",
    storyAr: "المصباح يشتغل إذا ضغطت أي زر من الزرين A أو B، بشرط أن يكون المفتاح الرئيسي C شغالًا.",
    storyEn: "The lamp lights if either button A or B is pressed, provided the master switch C is on.",
    inputsAr: ["زر A", "زر B", "المفتاح الرئيسي C"],
    inputsEn: ["Button A", "Button B", "Master switch C"],
    outputAr: "المصباح",
    outputEn: "Lamp",
    target: (a, b, c) => evalMachine("OR", "AND", a, b, c),
    hintAr: "«أي زر» يعني OR أولًا، و«بشرط» يعني AND بعدها.",
    hintEn: "“Either button” means OR first; “provided that” means AND after it.",
  },
  {
    titleAr: "خزنة المدرسة",
    titleEn: "The School Safe",
    storyAr: "الخزنة تفتح إذا أدار المدير والوكيل مفتاحيهما معًا A وB، أو إذا استخدم المشرف مفتاح الطوارئ C وحده.",
    storyEn: "The safe opens if the principal and deputy both turn their keys A and B together, or if the supervisor uses the emergency key C alone.",
    inputsAr: ["مفتاح المدير A", "مفتاح الوكيل B", "مفتاح الطوارئ C"],
    inputsEn: ["Principal's key A", "Deputy's key B", "Emergency key C"],
    outputAr: "الخزنة مفتوحة",
    outputEn: "Safe open",
    target: (a, b, c) => evalMachine("AND", "OR", a, b, c),
    hintAr: "«معًا» يعني AND، و«أو الطوارئ» يعني OR بعدها.",
    hintEn: "“Together” means AND; “or emergency” means OR after it.",
  },
  {
    titleAr: "لعبة لاعب واحد",
    titleEn: "One-Player Game",
    storyAr: "اللعبة تبدأ إذا جلس لاعب واحد فقط من A وB (لا الاثنان معًا)، وكان وضع اللعب C مفعّلًا.",
    storyEn: "The game starts if exactly one player of A and B sits down (not both), and play mode C is enabled.",
    inputsAr: ["اللاعب A جالس", "اللاعب B جالس", "وضع اللعب C"],
    inputsEn: ["Player A seated", "Player B seated", "Play mode C"],
    outputAr: "اللعبة تبدأ",
    outputEn: "Game starts",
    target: (a, b, c) => evalMachine("XOR", "AND", a, b, c),
    hintAr: "«واحد فقط لا الاثنان» هي XOR، ثم AND مع وضع اللعب.",
    hintEn: "“Exactly one, not both” is XOR, then AND with play mode.",
  },
  {
    titleAr: "مصباح الهدوء",
    titleEn: "The Quiet Light",
    storyAr: "مصباح الهدوء يشتغل إذا لم يكن أيٌّ من المصدرين A وB يعمل، أو إذا ضغط المعلم زر التشغيل اليدوي C.",
    storyEn: "The quiet light turns on if neither source A nor B is running, or if the teacher presses the manual button C.",
    inputsAr: ["المصدر A يعمل", "المصدر B يعمل", "زر المعلم C"],
    inputsEn: ["Source A running", "Source B running", "Teacher button C"],
    outputAr: "مصباح الهدوء",
    outputEn: "Quiet light",
    target: (a, b, c) => evalMachine("NOR", "OR", a, b, c),
    hintAr: "«لا هذا ولا ذاك» هي NOR، ثم OR مع زر المعلم.",
    hintEn: "“Neither this nor that” is NOR, then OR with the teacher's button.",
  },
];

function DecisionMachine({
  lang,
  solved,
  onSolved,
}: {
  lang: Lang;
  solved: number[];
  onSolved: (i: number) => void;
}) {
  const [missionIdx, setMissionIdx] = useState(0);
  const [gate1, setGate1] = useState<BinaryGate>("AND");
  const [gate2, setGate2] = useState<BinaryGate>("AND");
  const [inputs, setInputs] = useState<[Bit, Bit, Bit]>([1, 0, 1]);
  const [checked, setChecked] = useState<number | null>(null);
  const mission = MISSIONS[missionIdx] as Mission;
  const out = evalMachine(gate1, gate2, inputs[0], inputs[1], inputs[2]);
  const mid = evalGate(gate1, inputs[0], inputs[1]);

  const pickMission = (i: number) => {
    setMissionIdx(i);
    setChecked(null);
  };
  const check = () => {
    const score = machineScore(gate1, gate2, mission.target);
    setChecked(score);
    if (score === 8) onSolved(missionIdx);
  };

  const gatePicker = (
    label: string,
    value: BinaryGate,
    set: (g: BinaryGate) => void,
  ) => (
    <div>
      <p className="text-xs font-bold text-dim">{label}</p>
      <div className="mt-1 flex flex-wrap gap-1.5" role="group" aria-label={label}>
        {BINARY_GATES.map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => {
              set(g);
              setChecked(null);
            }}
            aria-pressed={value === g}
            className="min-h-11 flex-1 rounded-xl border-2 px-1.5 font-display text-xs font-black text-ink"
            style={{
              borderColor: value === g ? "var(--accent)" : "var(--border)",
              background: value === g ? "var(--accent-soft)" : "var(--bg)",
            }}
            dir="ltr"
          >
            {g}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <StationShell
      icon={<Wrench className="h-5 w-5" />}
      title={L(lang, "ابنِ آلة قرارات", "Build a Decision Machine")}
    >
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "كل آلة قرارات حقيقية — من إنذار السيارة لمعالج الكمبيوتر — هي بوابات مربوطة ببعضها. اختر مهمة، وركّب بوابتين: الأولى تجمع A وB، والثانية تجمع الناتج مع C، ثم افحص آلتك على الاحتمالات الثمانية كلها.",
          "Every real decision machine — from a car alarm to a computer processor — is gates wired together. Pick a mission and fit two gates: the first combines A and B, the second combines that result with C, then test your machine on all eight combinations.",
        )}
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={L(lang, "اختر مهمة", "Choose a mission")}>
        {MISSIONS.map((m, i) => (
          <button
            key={m.titleEn}
            type="button"
            onClick={() => pickMission(i)}
            aria-pressed={missionIdx === i}
            className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl border-2 px-2 font-display text-xs font-bold text-ink"
            style={{
              borderColor: missionIdx === i ? "var(--accent)" : "var(--border)",
              background: missionIdx === i ? "var(--accent-soft)" : "var(--bg)",
            }}
          >
            {solved.includes(i) && (
              <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />
            )}
            {L(lang, m.titleAr, m.titleEn)}
          </button>
        ))}
      </div>

      <div className="pop-in mt-3 rounded-2xl border border-line p-3" key={missionIdx}>
        <p className="text-sm leading-relaxed text-ink">
          {L(lang, mission.storyAr, mission.storyEn)}
        </p>
        <div className="mt-3 grid gap-2">
          {([0, 1, 2] as const).map((i) => (
            <BitToggle
              key={i}
              label={L(lang, mission.inputsAr[i] as string, mission.inputsEn[i] as string)}
              value={inputs[i]}
              onChange={(v) =>
                setInputs((prev) => {
                  const next: [Bit, Bit, Bit] = [...prev];
                  next[i] = v;
                  return next;
                })
              }
              ariaLabel={L(lang, `بدّل ${mission.inputsAr[i]}`, `Toggle ${mission.inputsEn[i]}`)}
            />
          ))}
        </div>
        <div className="mt-3 grid gap-3">
          {gatePicker(L(lang, "البوابة الأولى: A مع B", "First gate: A with B"), gate1, setGate1)}
          {gatePicker(L(lang, "البوابة الثانية: الناتج مع C", "Second gate: result with C"), gate2, setGate2)}
        </div>
        <div className="mt-3 flex items-center justify-center gap-3" dir="ltr">
          <span className="font-display text-sm font-bold text-dim">
            ({inputs[0]} {gate1} {inputs[1]}) = {mid}
          </span>
          <span className="font-display text-sm font-bold text-dim">
            {mid} {gate2} {inputs[2]} =
          </span>
          <Lamp on={out === 1} label={L(lang, mission.outputAr, mission.outputEn)} />
        </div>
        <button
          type="button"
          onClick={check}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white"
        >
          <Target className="h-5 w-5" />
          {L(lang, "افحص آلتي على الاحتمالات الثمانية", "Test my machine on all 8 combinations")}
        </button>
        {checked !== null && (
          <p
            className="pop-in mt-2 rounded-2xl p-3 text-sm font-bold leading-relaxed text-ink"
            style={{ background: checked === 8 ? "var(--good-soft)" : "var(--gold-soft)" }}
            role="status"
          >
            {checked === 8
              ? L(
                  lang,
                  `آلة صحيحة تمامًا: ${fmtNum(lang, 8)}/${fmtNum(lang, 8)} احتمالات. كده بالضبط بتتبني القرارات جوه الأجهزة!`,
                  "A perfect machine: 8/8 combinations. That is exactly how decisions are built inside devices!",
                )
              : L(
                  lang,
                  `آلتك صح في ${fmtNum(lang, checked)} من ${fmtNum(lang, 8)} احتمالات. تلميح: ${mission.hintAr}`,
                  `Your machine is right in ${checked} of 8 combinations. Hint: ${mission.hintEn}`,
                )}
          </p>
        )}
      </div>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 3 — the half adder.
// ------------------------------------------------------------------
function HalfAdder({
  lang,
  onCombo,
}: {
  lang: Lang;
  onCombo: (combo: string) => void;
}) {
  const [a, setA] = useState<Bit>(1);
  const [b, setB] = useState<Bit>(1);
  const { sum, carry, value } = halfAdder(a, b);

  useEffect(() => {
    onCombo(`${a}${b}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a, b]);

  return (
    <StationShell
      icon={<Plus className="h-5 w-5" />}
      title={L(lang, "الجامع النصفي: كيف يجمع الكمبيوتر؟", "The Half Adder: How Computers Add")}
    >
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "المعالج يجمع الأرقام الثنائية بوابتين فقط: XOR تعطي رقم الآحاد (المجموع)، وAND تعطي الرقم المُرحَّل. جرّب الحالات الأربع: ١+١ في الثنائي هي ١٠ — يعني ٢ في العشري.",
          "A processor adds binary digits with just two gates: XOR gives the units digit (SUM) and AND gives the carried digit (CARRY). Try all four cases: 1+1 in binary is 10 — which means 2 in decimal.",
        )}
      </p>
      <div className="mt-3 flex items-center justify-center gap-3" dir="ltr">
        <BitToggle label="A" value={a} onChange={setA} ariaLabel={L(lang, "بدّل الرقم A", "Toggle digit A")} />
        <span className="font-display text-xl font-black text-dim">+</span>
        <BitToggle label="B" value={b} onChange={setB} ariaLabel={L(lang, "بدّل الرقم B", "Toggle digit B")} />
        <span className="font-display text-xl font-black text-dim">=</span>
        <div className="flex items-center gap-1">
          <Lamp on={carry === 1} label={L(lang, "المُرحَّل", "Carry")} />
          <Lamp on={sum === 1} label={L(lang, "المجموع", "Sum")} />
        </div>
      </div>
      <p className="mt-2 text-center font-display text-base font-bold text-ink" dir="ltr">
        {a} + {b} = {carry}
        {sum}
        <span className="text-dim">
          {" "}
          ({L(lang, "ثنائي", "binary")}) = {value} ({L(lang, "عشري", "decimal")})
        </span>
      </p>
      <p className="mt-1 text-center text-sm text-dim" dir="ltr">
        SUM = A XOR B = {sum} · CARRY = A AND B = {carry}
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 4 — predict the output.
// ------------------------------------------------------------------
function PredictGame({
  lang,
  onRight,
}: {
  lang: Lang;
  onRight: () => void;
}) {
  const [round, setRound] = useState(() => ({
    gate: GATE_TYPES[Math.floor(Math.random() * GATE_TYPES.length)] as GateType,
    a: (Math.random() < 0.5 ? 0 : 1) as Bit,
    b: (Math.random() < 0.5 ? 0 : 1) as Bit,
  }));
  const [picked, setPicked] = useState<Bit | null>(null);
  const [streak, setStreak] = useState(0);
  const answer = evalGate(round.gate, round.a, round.b);

  const pick = (v: Bit) => {
    if (picked !== null) return;
    setPicked(v);
    if (v === answer) {
      onRight();
      setStreak((s) => s + 1);
    } else {
      setStreak(0);
    }
    window.setTimeout(() => {
      setPicked(null);
      setRound({
        gate: GATE_TYPES[Math.floor(Math.random() * GATE_TYPES.length)] as GateType,
        a: (Math.random() < 0.5 ? 0 : 1) as Bit,
        b: (Math.random() < 0.5 ? 0 : 1) as Bit,
      });
    }, 1100);
  };

  return (
    <StationShell
      icon={<Target className="h-5 w-5" />}
      title={L(lang, "لعبة توقّع المخرج", "Predict the Output")}
    >
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "بوابة ومداخل عشوائية — توقّع المخرج قبل ما يظهر. سلسلتك الحالية:",
          "A random gate and inputs — predict the output before it shows. Your current streak:",
        )}{" "}
        <span className="font-display font-black text-ink">{fmtNum(lang, streak)}</span>
      </p>
      <div className="mt-3 flex items-center justify-center gap-3" dir="ltr">
        <span className="font-display text-lg font-black text-ink">
          {round.gate === "NOT"
            ? `NOT ${round.a}`
            : `${round.a} ${round.gate} ${round.b}`}
        </span>
        <span className="font-display text-lg font-black text-dim">= ?</span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {([0, 1] as Bit[]).map((v) => {
          const isAnswer = v === answer;
          const isPicked = picked === v;
          return (
            <button
              key={v}
              type="button"
              onClick={() => pick(v)}
              disabled={picked !== null}
              aria-label={L(lang, `توقّع ${v}`, `Predict ${v}`)}
              className="min-h-14 rounded-2xl border-2 font-display text-2xl font-black text-ink"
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
              dir="ltr"
            >
              {v}
              {picked !== null && isAnswer && (
                <Check className="ms-2 inline h-6 w-6" style={{ color: "var(--good)" }} />
              )}
              {isPicked && !isAnswer && (
                <X className="ms-2 inline h-6 w-6" style={{ color: "var(--bad)" }} />
              )}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <p className="pop-in mt-2 text-center text-sm font-bold text-dim" role="status">
          {picked === answer
            ? L(lang, "صح! عقلك بيشتغل زي المعالج.", "Correct! Your mind is working like a processor.")
            : L(
                lang,
                `المخرج ${fmtNum(lang, answer)} — راجع قاعدة ${round.gate} في المستكشف فوق.`,
                `The output is ${answer} — check the ${round.gate} rule in the explorer above.`,
              )}
        </p>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS: { ar: string; en: string; bodyAr: string; bodyEn: string }[] = [
  {
    ar: "البت: صفر أو واحد",
    en: "The bit: zero or one",
    bodyAr: "البت أصغر وحدة معلومات: حالتان فقط، ٠ أو ١ — مفتاح مطفي أو شغال، لا يوجد بينهما. كل الصور والأغاني والبرامج في جهازك في النهاية سلاسل طويلة من البتات.",
    bodyEn: "A bit is the smallest unit of information: just two states, 0 or 1 — a switch off or on, nothing between. Every photo, song and program on your device is ultimately a long string of bits.",
  },
  {
    ar: "AND وOR: التوالي والتوازي",
    en: "AND and OR: series and parallel",
    bodyAr: "بوابة AND كمفتاحين على التوالي في دائرة واحدة: التيار يمر فقط إذا أُغلق الاثنان. وبوابة OR كمفتاحين على التوازي: يكفي إغلاق أي واحد ليمر التيار. هكذا بدأت البوابات: دوائر كهربية حقيقية.",
    bodyEn: "An AND gate is like two switches in series in one circuit: current flows only if both close. An OR gate is two switches in parallel: closing either lets current through. That is how gates began — as real electric circuits.",
  },
  {
    ar: "NOT وNAND وNOR: بوابات العكس",
    en: "NOT, NAND and NOR: the inverting gates",
    bodyAr: "الدائرة الصغيرة في رمز البوابة تعني «اعكس المخرج». NAND هي AND معكوسة، وNOR هي OR معكوسة. والمفاجأة: ببوابات NAND وحدها يمكن بناء أي دائرة منطقية في العالم — لذلك تصنعها المصانع بكميات هائلة.",
    bodyEn: "The small circle on a gate symbol means “invert the output”. NAND is inverted AND and NOR is inverted OR. The surprise: with NAND gates alone you can build any logic circuit in the world — which is why factories make them in huge numbers.",
  },
  {
    ar: "XOR: واحد فقط",
    en: "XOR: exactly one",
    bodyAr: "XOR تسأل: هل المدخلان مختلفان؟ لذلك هي قلب الجمع الثنائي (رقم الآحاد) وتُستخدم في كشف أخطاء نقل البيانات وفي التشفير، لأن عكس بت بها مرتين يعيد الأصل.",
    bodyEn: "XOR asks: are the inputs different? That makes it the heart of binary addition (the units digit), and it is used in error detection and encryption, because flipping a bit with it twice restores the original.",
  },
  {
    ar: "جدول الحقيقة: خريطة البوابة الكاملة",
    en: "The truth table: a gate's complete map",
    bodyAr: "جدول الحقيقة يسرد كل احتمالات المداخل والمخرج المقابل، فلا يترك شيئًا للتخمين. بوابة بمدخلين لها ٤ صفوف، ودائرة بثلاثة مداخل لها ٨ — وكل مدخل إضافي يضاعف الصفوف.",
    bodyEn: "A truth table lists every input combination and its output, leaving nothing to guesswork. A two-input gate has 4 rows and a three-input circuit has 8 — each extra input doubles the rows.",
  },
  {
    ar: "من البوابات إلى المعالج",
    en: "From gates to the processor",
    bodyAr: "الجامع النصفي بوابتان، والجامع الكامل يجمع ثلاثة بتات، وسلسلة جامعات تجمع أعدادًا كبيرة. معالج هاتفك فيه مليارات الترانزستورات التي تعمل كبوابات، تنفذ مليارات القرارات المنطقية كل ثانية.",
    bodyEn: "A half adder is two gates, a full adder adds three bits, and a chain of adders adds big numbers. Your phone's processor holds billions of transistors acting as gates, making billions of logical decisions every second.",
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
    <StationShell
      icon={<BookOpen className="h-5 w-5" />}
      title={L(lang, "بطاقات التعلّم", "Learn Cards")}
    >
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
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Final quiz (8 questions, answers computed by the model).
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
  const add = (
    textAr: string,
    textEn: string,
    right: QuizOption,
    wrongs: QuizOption[],
  ) => {
    const { options, answer } = withAnswer(right, wrongs);
    qs.push({ textAr, textEn, options, answer });
  };
  const bitOpt = (v: Bit): QuizOption => ({ ar: `${v}`, en: `${v}` });

  // Three computed gate evaluations with random inputs.
  const evalGates = shuffle([...BINARY_GATES]).slice(0, 3);
  for (const g of evalGates) {
    const a = (Math.random() < 0.5 ? 0 : 1) as Bit;
    const b = (Math.random() < 0.5 ? 0 : 1) as Bit;
    const out = evalGate(g, a, b);
    add(
      `ما مخرج البوابة ${g} إذا كان المدخلان ${a} و${b}؟`,
      `What is the output of gate ${g} with inputs ${a} and ${b}?`,
      bitOpt(out),
      [bitOpt(out === 1 ? 0 : 1), { ar: "لا يمكن معرفته", en: "Cannot be known" }, { ar: "٢", en: "2" }],
    );
  }
  add(
    "ما مخرج NOT إذا كان المدخل ١؟",
    "What is the output of NOT when the input is 1?",
    bitOpt(evalGate("NOT", 1, 0)),
    [bitOpt(1), { ar: "يبقى كما هو دائمًا", en: "It always stays the same" }, { ar: "٢", en: "2" }],
  );
  add(
    "أي بوابة مخرجها ١ فقط إذا اختلف المدخلان؟",
    "Which gate outputs 1 only when its inputs differ?",
    { ar: "XOR", en: "XOR" },
    [
      { ar: "AND", en: "AND" },
      { ar: "OR", en: "OR" },
      { ar: "NOR", en: "NOR" },
    ],
  );
  add(
    "في الجامع النصفي، ١ + ١ في النظام الثنائي تساوي…",
    "In the half adder, 1 + 1 in binary equals…",
    { ar: "١٠ (المُرحَّل ١ والمجموع ٠)", en: "10 (carry 1, sum 0)" },
    [
      { ar: "٢", en: "2" },
      { ar: "٠١ (المُرحَّل ٠ والمجموع ١)", en: "01 (carry 0, sum 1)" },
      { ar: "١١", en: "11" },
    ],
  );
  add(
    "كم صفًا في جدول حقيقة دائرة لها ٣ مداخل؟",
    "How many rows are in the truth table of a circuit with 3 inputs?",
    { ar: "٨ صفوف", en: "8 rows" },
    [
      { ar: "٣ صفوف", en: "3 rows" },
      { ar: "٦ صفوف", en: "6 rows" },
      { ar: "٩ صفوف", en: "9 rows" },
    ],
  );
  add(
    "مصباح يشتغل إذا ضغطت أي زر من زرين والمفتاح الرئيسي شغال. أي تركيب بوابات يناسبه؟",
    "A lamp lights if either of two buttons is pressed and the master switch is on. Which gate combination fits?",
    { ar: "OR ثم AND", en: "OR then AND" },
    [
      { ar: "AND ثم OR", en: "AND then OR" },
      { ar: "XOR ثم NOR", en: "XOR then NOR" },
      { ar: "NOT وحدها", en: "NOT alone" },
    ],
  );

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
        token: token as string,
        kind: "logicgates",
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
    <StationShell
      icon={<GraduationCap className="h-5 w-5" />}
      title={L(lang, "الاختبار الختامي", "Final Quiz")}
    >
      {started && !done && (
        <p className="mt-1 text-sm font-bold text-dim">
          {fmtNum(lang, idx + 1)}/{fmtNum(lang, questions.length)}
        </p>
      )}

      {!started && (
        <div className="pop-in mt-3 text-center">
          <p className="text-sm leading-relaxed text-dim">
            {L(
              lang,
              "٨ أسئلة عن البوابات الست وجداول الحقيقة وآلات القرارات والجامع النصفي — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on the six gates, truth tables, decision machines and the half adder — every correct answer earns 2 real account points.",
            )}
          </p>
          <button
            type="button"
            onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white"
          >
            <CircuitBoard className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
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
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Screen shell — stations + challenges + badge.
// ------------------------------------------------------------------
export function LogicGatesScreen({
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
  const [store, setStore] = useState<LogicGatesStore>(() => loadStore());

  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, []);

  const update = (fn: (s: LogicGatesStore) => LogicGatesStore) => {
    setStore((prev) => {
      const next = fn(prev);
      saveStore(next);
      return next;
    });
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
          <CircuitBoard className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "ورشة البوابات المنطقية", "Logic Gates Workshop")}</span>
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
              "كل قرار بياخده الكمبيوتر — من فتح الخزنة لجمع الأرقام — بيتبني من بوابات منطقية صغيرة بتتعامل مع صفر وواحد بس. جرّب البوابات الست وجداول حقيقتها، وابنِ آلة قرارات بنفسك، واكتشف إزاي بيجمع المعالج، واكسب شارة «مهندس البوابات المنطقية».",
              "Every decision a computer makes — from opening a safe to adding numbers — is built from small logic gates that deal only in 0 and 1. Try the six gates and their truth tables, build a decision machine yourself, discover how a processor adds, and earn the “Logic Gates Engineer” badge.",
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
                "شارة «مهندس البوابات المنطقية» — خلّصت التحديات الستة كلها!",
                "The “Logic Gates Engineer” badge — you finished all six challenges!",
              )}
            </p>
          )}
        </section>

        <GateExplorer
          lang={lang}
          onTry={(gate) =>
            update((s) =>
              s.gatesTried.includes(gate) ? s : { ...s, gatesTried: [...s.gatesTried, gate] },
            )
          }
        />
        <DecisionMachine
          lang={lang}
          solved={store.missionsSolved}
          onSolved={(i) =>
            update((s) =>
              s.missionsSolved.includes(i)
                ? s
                : { ...s, missionsSolved: [...s.missionsSolved, i] },
            )
          }
        />
        <HalfAdder
          lang={lang}
          onCombo={(combo) =>
            update((s) =>
              s.adderCombos.includes(combo)
                ? s
                : { ...s, adderCombos: [...s.adderCombos, combo] },
            )
          }
        />
        <PredictGame
          lang={lang}
          onRight={() => update((s) => ({ ...s, predictionsRight: s.predictionsRight + 1 }))}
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
          <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            {L(
              lang,
              "بوابة NAND وحدها تكفي لبناء أي دائرة منطقية: منها تصنع NOT وAND وOR وكل الباقي. عشان كده شرائح الكمبيوتر مليانة بوابات NAND بمليارات النسخ.",
              "The NAND gate alone can build any logic circuit: from it you make NOT, AND, OR and everything else. That is why computer chips are full of billions of NAND gates.",
            )}
          </p>
        </section>
      </div>
    </main>
  );
}
