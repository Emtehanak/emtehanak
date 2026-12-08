// مختبر الانتشار والتناضح — the diffusion & osmosis lab.
// (Batch queue #9 of 14, 2026-12-07; built and tested individually,
// held for the batch publish with the rest of the queue.)
//
// How substances cross the cell membrane, hands-on, from the pure
// model in osmosisModel.ts: (1) a particle tank split by a porous
// membrane — small particles diffuse down the concentration
// gradient to dynamic equilibrium, large ones bounce off, and heat
// speeds everything; (2) animal (red blood) and plant cells in
// hypotonic / isotonic / hypertonic solutions — swelling, bursting,
// crenation, turgor and plasmolysis as the salt slider moves;
// (3) the potato-strip practical and the salt effect in daily life
// (salted cucumber, seawater, IV saline); (4) the membrane
// gatekeeper — classify molecules by route: simple diffusion,
// facilitated diffusion, active transport, or blocked. Six learn
// cards, six challenges and an 8-question final quiz paying real
// account points through recordChallengeResult (kind "osmosis",
// 2 points per correct answer). Progress persists on the device;
// finishing all six challenges earns the «حارس الغشاء الخلوي» badge.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Award, BookOpen, Check, ChevronLeft, ChevronRight, Droplets, Flag,
  FlaskConical, GraduationCap, Leaf, Lightbulb, Moon, Pause, Play,
  RotateCcw, Sun, Trophy, Waves, X, Zap,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";
import {
  ISOTONIC_PCT, MEMBRANE_PORES, MEMBRANE_X, MOLECULES,
  POTATO_CONCENTRATIONS, SEAWATER_PCT, TANK_H, TANK_W,
  cellState, countSides, diffusionRate, equilibriumConcentration,
  makeParticles, netDirection, potatoIsotonicMol, potatoMassChangePct,
  stepParticles,
  type CellKind, type MembraneRoute, type Particle, type SolutionType,
} from "./osmosisModel";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

const arDigits = (s: string) =>
  s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = String(n);
  return lang === "ar" ? arDigits(s) : s;
};
const fmtStr = (lang: Lang, s: string) => (lang === "ar" ? arDigits(s) : s);
const fmtDec = (lang: Lang, n: number, digits = 1) => {
  const s = n.toFixed(digits);
  return lang === "ar" ? arDigits(s).replace(".", "٫").replace("-", "−") : s;
};
const fmtPctVal = (lang: Lang, pct: number) =>
  lang === "ar" ? `${fmtDec(lang, pct)}٪` : `${pct.toFixed(1)}%`;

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
interface OsmStore {
  equilibrium: boolean;
  blockedTried: boolean;
  cellTypes: string[];
  plasmolysed: boolean;
  potatoTested: number[];
  gateBest: number;
  cardsRead: number[];
  quizBest: number;
}

const STORE_KEY = "emtehanak-osmosis-v1";
const EMPTY_STORE: OsmStore = {
  equilibrium: false,
  blockedTried: false,
  cellTypes: [],
  plasmolysed: false,
  potatoTested: [],
  gateBest: 0,
  cardsRead: [],
  quizBest: 0,
};

function loadStore(): OsmStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<OsmStore>;
    const num = (v: unknown) =>
      typeof v === "number" && Number.isFinite(v) ? v : 0;
    return {
      equilibrium: p.equilibrium === true,
      blockedTried: p.blockedTried === true,
      cellTypes: Array.isArray(p.cellTypes)
        ? p.cellTypes.filter((x): x is string => typeof x === "string")
        : [],
      plasmolysed: p.plasmolysed === true,
      potatoTested: Array.isArray(p.potatoTested)
        ? p.potatoTested.filter((x): x is number => typeof x === "number")
        : [],
      gateBest: num(p.gateBest),
      cardsRead: Array.isArray(p.cardsRead)
        ? p.cardsRead.filter((x): x is number => typeof x === "number")
        : [],
      quizBest: num(p.quizBest),
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: OsmStore) {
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
  done: (s: OsmStore) => boolean;
  progress: (s: OsmStore) => string;
}

const cellGoal = (s: OsmStore) =>
  ["hypotonic", "isotonic", "hypertonic"].filter((x) => s.cellTypes.includes(x)).length +
  (s.plasmolysed ? 1 : 0);

const CHALLENGES: ChallengeDef[] = [
  {
    id: "diffusion",
    ar: "وصّل الانتشار لقرب الاتزان، وجرّب الجزيئات الكبيرة المحجوبة",
    en: "Bring diffusion near equilibrium, and try the blocked large molecules",
    done: (s) => s.equilibrium && s.blockedTried,
    progress: (s) => `${(s.equilibrium ? 1 : 0) + (s.blockedTried ? 1 : 0)}/2`,
  },
  {
    id: "cells",
    ar: "شاهد المحاليل الثلاثة على الخلية، وبلزم خلية نباتية بالملح",
    en: "See all three solution types on a cell, and plasmolyse a plant cell with salt",
    done: (s) => cellGoal(s) >= 4,
    progress: (s) => `${cellGoal(s)}/4`,
  },
  {
    id: "potato",
    ar: "اختبر شرائح البطاطس في ٤ تركيزات مختلفة",
    en: "Test potato strips in 4 different concentrations",
    done: (s) => s.potatoTested.length >= 4,
    progress: (s) => `${Math.min(s.potatoTested.length, 4)}/4`,
  },
  {
    id: "gatekeeper",
    ar: "صنّف ٦ جزيئات صح على الأقل عند بوّاب الغشاء",
    en: "Classify at least 6 molecules correctly at the membrane gatekeeper",
    done: (s) => s.gateBest >= 6,
    progress: (s) => `${Math.min(s.gateBest, 6)}/6`,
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

function ChoiceRow<T extends string>({
  lang,
  label,
  options,
  value,
  onPick,
}: {
  lang: Lang;
  label: string;
  options: { id: T; ar: string; en: string; subAr?: string; subEn?: string }[];
  value: T;
  onPick: (id: T) => void;
}) {
  return (
    <div
      className="mt-3 grid gap-2"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      role="group"
      aria-label={label}
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onPick(o.id)}
          className="min-h-12 rounded-2xl border-2 px-2 py-1.5 font-display text-sm font-bold text-ink"
          style={{
            borderColor: value === o.id ? "var(--accent)" : "var(--border)",
            background: value === o.id ? "var(--accent-soft)" : "var(--bg)",
          }}
        >
          {L(lang, o.ar, o.en)}
          {(o.subAr || o.subEn) && (
            <span className="block text-xs font-bold text-dim">
              {L(lang, o.subAr ?? "", o.subEn ?? "")}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

function Readout({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line bg-bg px-3 py-2 text-center">
      <p className="text-xs font-bold text-dim">{label}</p>
      <p className="font-display text-base font-black text-ink">{value}</p>
    </div>
  );
}

// ------------------------------------------------------------------
// Station 1 — the diffusion tank.
// ------------------------------------------------------------------
type TankPreset = "left-high" | "right-high" | "equal";
type ParticleSize = "small" | "large";
type TempKind = "cold" | "room" | "hot";

const TANK_PRESETS: Record<TankPreset, { left: number; right: number }> = {
  "left-high": { left: 36, right: 4 },
  "right-high": { left: 4, right: 36 },
  equal: { left: 20, right: 20 },
};
const TEMP_C: Record<TempKind, number> = { cold: 5, room: 25, hot: 60 };
const TEMP_SPEED: Record<TempKind, number> = { cold: 0.55, room: 1, hot: 1.8 };

function DiffusionTank({
  lang,
  onEquilibrium,
  onBlocked,
}: {
  lang: Lang;
  onEquilibrium: () => void;
  onBlocked: () => void;
}) {
  const [preset, setPreset] = useState<TankPreset>("left-high");
  const [size, setSize] = useState<ParticleSize>("small");
  const [temp, setTemp] = useState<TempKind>("room");
  const [running, setRunning] = useState(false);
  const [particles, setParticles] = useState<Particle[]>(() =>
    makeParticles(TANK_PRESETS["left-high"].left, TANK_PRESETS["left-high"].right),
  );
  const [reachedEq, setReachedEq] = useState(false);
  const eqFiredRef = useRef(false);

  const counts = countSides(particles);
  const diff = Math.abs(counts.left - counts.right);
  const direction = netDirection(counts.left, counts.right, 2);
  const rate = diffusionRate(diff, TEMP_C[temp]);

  const reset = (p: TankPreset) => {
    setRunning(false);
    setReachedEq(false);
    eqFiredRef.current = false;
    const counts0 = TANK_PRESETS[p];
    setParticles(makeParticles(counts0.left, counts0.right));
  };

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setParticles((prev) =>
        stepParticles(prev, { small: size === "small", speed: TEMP_SPEED[temp] }),
      );
    }, 40);
    return () => window.clearInterval(id);
  }, [running, size, temp]);

  useEffect(() => {
    if (!running || size !== "small" || preset === "equal") return;
    if (diff <= 4 && !eqFiredRef.current) {
      eqFiredRef.current = true;
      setReachedEq(true);
      onEquilibrium();
    }
  }, [running, size, preset, diff, onEquilibrium]);

  const toggleRun = () => {
    if (!running && size === "large") onBlocked();
    setRunning((r) => !r);
  };

  // Membrane segments between the pores.
  const segments: [number, number][] = [];
  let cursor = 0;
  for (const [a, b] of MEMBRANE_PORES) {
    segments.push([cursor, a]);
    cursor = b;
  }
  segments.push([cursor, TANK_H]);

  return (
    <StationShell
      icon={<Waves className="h-5 w-5" />}
      title={L(lang, "١ — خزان الانتشار والغشاء", "1 — The Diffusion Tank & Membrane")}
    >
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "الجزيئات تتحرك عشوائيًا دائمًا، لكن حركتها الصافية تكون من التركيز الأعلى إلى الأقل — مع منحدر التركيز — حتى يتساوى الجانبان. الغشاء في المنتصف له مسام: الجزيئات الصغيرة تعبر منها، والكبيرة (كحجم النشا) ترتد. جرّب الحرارة أيضًا: السخونة تسرّع الجزيئات.",
          "Particles always move randomly, but their NET movement is from higher to lower concentration — down the concentration gradient — until the two sides balance. The membrane in the middle has pores: small particles cross through them, large ones (starch-sized) bounce off. Try the temperature too: heat speeds the particles up.",
        )}
      </p>

      <ChoiceRow
        lang={lang}
        label={L(lang, "التركيز الابتدائي", "Starting concentration")}
        value={preset}
        onPick={(p) => {
          setPreset(p);
          reset(p);
        }}
        options={[
          { id: "left-high", ar: "يسار مركّز", en: "Left concentrated", subAr: "٣٦ مقابل ٤", subEn: "36 vs 4" },
          { id: "right-high", ar: "يمين مركّز", en: "Right concentrated", subAr: "٤ مقابل ٣٦", subEn: "4 vs 36" },
          { id: "equal", ar: "متساويان", en: "Equal", subAr: "٢٠ مقابل ٢٠", subEn: "20 vs 20" },
        ]}
      />
      <ChoiceRow
        lang={lang}
        label={L(lang, "حجم الجزيئات", "Particle size")}
        value={size}
        onPick={(s) => {
          setSize(s);
          reset(preset);
        }}
        options={[
          { id: "small", ar: "جزيئات صغيرة", en: "Small particles", subAr: "كالأكسجين والجلوكوز", subEn: "like oxygen & glucose" },
          { id: "large", ar: "جزيئات كبيرة", en: "Large particles", subAr: "كحجم النشا", subEn: "starch-sized" },
        ]}
      />
      <ChoiceRow
        lang={lang}
        label={L(lang, "الحرارة", "Temperature")}
        value={temp}
        onPick={setTemp}
        options={[
          { id: "cold", ar: "بارد", en: "Cold", subAr: "٥°", subEn: "5°C" },
          { id: "room", ar: "حرارة الغرفة", en: "Room", subAr: "٢٥°", subEn: "25°C" },
          { id: "hot", ar: "ساخن", en: "Hot", subAr: "٦٠°", subEn: "60°C" },
        ]}
      />

      <div className="mt-3 overflow-hidden rounded-2xl border border-line" dir="ltr">
        <svg viewBox={`0 0 ${TANK_W} ${TANK_H}`} className="block w-full" role="img"
          aria-label={L(lang, "خزان جسيمات يفصله غشاء ذو مسام", "Particle tank split by a porous membrane")}>
          <rect x="0" y="0" width={TANK_W} height={TANK_H} fill="#dceef7" />
          <rect x={MEMBRANE_X} y="0" width={TANK_W - MEMBRANE_X} height={TANK_H} fill="#e8f3e4" />
          {segments.map(([a, b], i) => (
            <rect key={i} x={MEMBRANE_X - 0.9} y={a} width="1.8" height={Math.max(0, b - a)}
              fill="#b97e10" rx="0.8" />
          ))}
          {particles.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={size === "small" ? 1.1 : 2.3}
              fill={size === "small" ? "#0e6b5c" : "#8a5a2b"} opacity="0.88" />
          ))}
        </svg>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <Readout label={L(lang, "الجانب الأيسر", "Left side")} value={fmtNum(lang, counts.left)} />
        <Readout
          label={L(lang, "الانتقال الصافي", "Net movement")}
          value={
            size === "large"
              ? L(lang, "محجوب", "Blocked")
              : direction === "equilibrium"
                ? L(lang, "اتزان", "Equilibrium")
                : direction === "left-to-right"
                  ? L(lang, "لليمين ←", "To the right →")
                  : L(lang, "لليسار →", "To the left ←")
          }
        />
        <Readout label={L(lang, "الجانب الأيمن", "Right side")} value={fmtNum(lang, counts.right)} />
      </div>
      <p className="mt-2 text-center text-xs font-bold text-dim">
        {L(
          lang,
          `معدل الانتقال الصافي النسبي: ${fmtDec(lang, rate)} (يكبر مع فرق التركيز والحرارة)`,
          `Relative net rate: ${rate.toFixed(1)} (grows with the concentration difference and temperature)`,
        )}
      </p>

      {reachedEq && (
        <p className="pop-in mt-3 flex items-center gap-2 rounded-2xl p-3 font-display text-sm font-black text-ink"
          style={{ background: "var(--good-soft)" }} role="status">
          <Check className="h-5 w-5 shrink-0" style={{ color: "var(--good)" }} />
          {L(
            lang,
            "وصلت لقرب الاتزان الديناميكي: الجزيئات ما زالت تتحرك وتعبر في الاتجاهين، لكن العددين لم يعودا يتغيران على الصافي.",
            "Near dynamic equilibrium: particles still move and cross both ways, but the counts no longer change on net.",
          )}
        </p>
      )}
      {size === "large" && running && (
        <p className="pop-in mt-3 rounded-2xl p-3 text-sm font-bold text-ink"
          style={{ background: "var(--gold-soft)" }} role="status">
          {L(
            lang,
            "لاحظ: الجزيئات الكبيرة ترتد عن الغشاء مهما كان فرق التركيز — الغشاء اختياري النفاذية، يختار من يعبر.",
            "Notice: large particles bounce off the membrane however big the gradient — the membrane is selectively permeable, it chooses who crosses.",
          )}
        </p>
      )}

      <div className="mt-3 flex items-center gap-2">
        <button type="button" onClick={toggleRun}
          className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
          {running ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
          {running ? L(lang, "إيقاف مؤقت", "Pause") : L(lang, "شغّل الانتشار", "Run diffusion")}
        </button>
        <button type="button" onClick={() => reset(preset)}
          aria-label={L(lang, "ابدأ من جديد", "Start over")}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-line bg-bg text-ink">
          <RotateCcw className="h-5 w-5" />
        </button>
      </div>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 2 — osmosis: animal & plant cells in salt solutions.
// ------------------------------------------------------------------
const SALT_SPOTS = Array.from({ length: 26 }, (_, i) => ({
  x: 4 + ((i * 37 + ((i * i) % 11)) % 92),
  y: 4 + ((i * 23 + ((i * 7) % 9)) % 54),
}));

function solutionName(lang: Lang, type: SolutionType): string {
  if (type === "hypotonic") return L(lang, "منخفض التركيز", "Hypotonic");
  if (type === "hypertonic") return L(lang, "عالي التركيز", "Hypertonic");
  return L(lang, "متعادل التركيز", "Isotonic");
}

function CellStation({
  lang,
  onObserve,
}: {
  lang: Lang;
  onObserve: (type: SolutionType, plasmolysed: boolean) => void;
}) {
  const [kind, setKind] = useState<CellKind>("animal");
  const [outside, setOutside] = useState(ISOTONIC_PCT);
  const state = cellState(kind, outside);
  const scale = Math.sqrt(state.volumeRatio);
  const saltDots = Math.round((outside / SEAWATER_PCT) * SALT_SPOTS.length);

  const apply = (nextKind: CellKind, nextOutside: number) => {
    setKind(nextKind);
    setOutside(nextOutside);
    const s = cellState(nextKind, nextOutside);
    onObserve(s.type, s.plasmolysed);
  };

  const stateName = state.burst
    ? L(lang, "انفجرت الخلية (تحللت)", "The cell burst (lysis)")
    : state.plasmolysed
      ? L(lang, "بلزمة: الغشاء ابتعد عن الجدار", "Plasmolysis: membrane pulled from the wall")
      : state.turgid
        ? L(lang, "ممتلئة ومشدودة (ضغط الامتلاء)", "Turgid and firm (turgor pressure)")
        : state.crenated
          ? L(lang, "منكمشة ومسننة الحواف", "Shrivelled with spiky edges (crenated)")
          : state.type === "isotonic"
            ? kind === "plant"
              ? L(lang, "مرتخية: لا ضغط على الجدار", "Flaccid: no pressure on the wall")
              : L(lang, "طبيعية تمامًا", "Perfectly normal")
            : state.flow === "in"
              ? L(lang, "تنتفخ بدخول الماء", "Swelling as water enters")
              : L(lang, "تنكمش بخروج الماء", "Shrinking as water leaves");

  const explanation =
    state.type === "isotonic"
      ? L(
          lang,
          "تركيز الملح خارج الخلية يساوي داخلها (٠٫٩٪ كالمحلول الملحي الوريدي)، فالماء يعبر في الاتجاهين بالتساوي ولا يتغير حجم الخلية.",
          "Salt outside equals inside (0.9%, like IV saline), so water crosses equally both ways and the cell volume does not change.",
        )
      : state.type === "hypotonic"
        ? kind === "animal"
          ? L(
              lang,
              "الماء خارج الخلية أكثر (ملح أقل)، فيدخل بالتناضح وتنتفخ الخلية — وبلا جدار يحميها قد تنفجر كما في الماء المقطر.",
              "More water outside (less salt), so water enters by osmosis and the cell swells — with no wall to protect it, it can burst, as in distilled water.",
            )
          : L(
              lang,
              "الماء يدخل بالتناضح فيضغط السيتوبلازم على الجدار الخلوي ويشدّه — هذا ضغط الامتلاء الذي يبقي النبات منتصبًا، والجدار يمنع الانفجار.",
              "Water enters by osmosis and the cytoplasm presses on the cell wall — this turgor pressure keeps plants upright, and the wall prevents bursting.",
            )
        : kind === "animal"
          ? L(
              lang,
              "الملح خارج الخلية أعلى (كماء البحر ٣٫٥٪)، فيخرج الماء بالتناضح وتنكمش الخلية وتتسنن حوافها.",
              "Salt outside is higher (like seawater at 3.5%), so water leaves by osmosis and the cell shrivels with spiky edges.",
            )
          : L(
              lang,
              "الملح خارج الخلية أعلى، فيخرج الماء وينكمش البروتوبلازم مبتعدًا عن الجدار — البلزمة، وهي ما يذبل النبات المسقي بماء مالح.",
              "Salt outside is higher, so water leaves and the protoplast shrinks away from the wall — plasmolysis, what wilts a plant watered with salty water.",
            );

  // Crenated outline: spiky star polygon around the centre.
  const spikes = Array.from({ length: 28 }, (_, i) => {
    const angle = (i / 28) * Math.PI * 2;
    const rad = (i % 2 === 0 ? 1 : 0.82) * 17 * scale;
    return `${50 + Math.cos(angle) * rad},${31 + Math.sin(angle) * rad * 0.72}`;
  }).join(" ");

  return (
    <StationShell
      icon={<Droplets className="h-5 w-5" />}
      title={L(lang, "٢ — التناضح: الخلية والملح", "2 — Osmosis: The Cell & Salt")}
    >
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "التناضح هو انتشار الماء عبر غشاء اختياري النفاذية نحو الجانب الأكثر ملحًا. حرّك منزلق الملح خارج الخلية (داخلها ثابت ٠٫٩٪) وشاهد خلية دم حمراء وخلية نباتية: من تنتفخ؟ من تنفجر؟ ومن يحميها جدارها؟",
          "Osmosis is water diffusing through a selectively permeable membrane toward the saltier side. Move the salt slider outside the cell (inside stays 0.9%) and watch a red blood cell and a plant cell: who swells, who bursts, and who is protected by a wall?",
        )}
      </p>

      <ChoiceRow
        lang={lang}
        label={L(lang, "نوع الخلية", "Cell type")}
        value={kind}
        onPick={(k) => apply(k, outside)}
        options={[
          { id: "animal", ar: "خلية دم حمراء", en: "Red blood cell", subAr: "بلا جدار", subEn: "no wall" },
          { id: "plant", ar: "خلية نباتية", en: "Plant cell", subAr: "لها جدار خلوي", subEn: "has a cell wall" },
        ]}
      />

      <div className="mt-3 overflow-hidden rounded-2xl border border-line" dir="ltr">
        <svg viewBox="0 0 100 62" className="block w-full" role="img"
          aria-label={L(lang, "خلية في محلول ملحي", "A cell in a salt solution")}>
          <rect x="0" y="0" width="100" height="62" fill="#dceef7" />
          {SALT_SPOTS.slice(0, saltDots).map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r="0.8" fill="#ffffff" stroke="#9db8c6" strokeWidth="0.25" />
          ))}
          {/* water-flow arrows */}
          {state.flow !== "balanced" && [18, 31, 44].map((y) => {
            const into = state.flow === "in";
            return (
              <g key={y} fill="#1d7fb8">
                <polygon points={into ? `6,${y - 1.6} 13,${y} 6,${y + 1.6}` : `13,${y - 1.6} 6,${y} 13,${y + 1.6}`} />
                <polygon points={into ? `94,${y - 1.6} 87,${y} 94,${y + 1.6}` : `87,${y - 1.6} 94,${y} 87,${y + 1.6}`} />
              </g>
            );
          })}
          {kind === "animal" ? (
            state.burst ? (
              <g>
                <ellipse cx="50" cy="31" rx="19" ry="13.5" fill="none" stroke="#c93a3a"
                  strokeWidth="1.1" strokeDasharray="3 2.4" opacity="0.7" />
                {[[38, 22], [47, 18], [58, 21], [63, 30], [56, 42], [44, 43], [36, 33], [50, 31]].map(([x = 50, y = 31], i) => (
                  <circle key={i} cx={x} cy={y} r={i % 2 === 0 ? 2.1 : 1.4} fill="#d64545" opacity="0.85" />
                ))}
              </g>
            ) : state.crenated ? (
              <polygon points={spikes} fill="#d64545" stroke="#a52f2f" strokeWidth="0.7" />
            ) : (
              <g>
                <ellipse cx="50" cy="31" rx={17 * scale} ry={12 * scale} fill="#d64545" stroke="#a52f2f" strokeWidth="0.7" />
                <ellipse cx="50" cy="31" rx={7.5 * scale} ry={5 * scale} fill="#ef9a9a" opacity="0.9" />
              </g>
            )
          ) : (
            <g>
              <rect x="24" y="7" width="52" height="48" rx="7" fill="#eef7e6" stroke="#4d7c0f" strokeWidth="2.2" />
              <rect x={50 - 24 * scale} y={31 - 22 * scale} width={48 * scale} height={44 * scale} rx="6"
                fill="#bfe3a8" stroke="#65a30d" strokeWidth="1" />
              <ellipse cx="50" cy="31" rx={13 * scale} ry={15 * scale} fill="#d9f0ff" stroke="#7fb3d5" strokeWidth="0.7" />
              {[[34, 16], [66, 16], [34, 46], [66, 46], [50, 12]].map(([x = 50, y = 31], i) => (
                <ellipse key={i}
                  cx={50 + (x - 50) * scale} cy={31 + (y - 31) * scale}
                  rx="3.4" ry="1.9" fill="#3f9e4d" opacity="0.9"
                  transform={`rotate(${i * 35} ${50 + (x - 50) * scale} ${31 + (y - 31) * scale})`} />
              ))}
              <circle cx={50 + 15 * scale} cy={31 + 13 * scale} r="3" fill="#7c5cbf" opacity="0.9" />
            </g>
          )}
        </svg>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <Readout label={L(lang, "المحلول خارج الخلية", "Solution outside")} value={solutionName(lang, state.type)} />
        <Readout
          label={L(lang, "حركة الماء الصافية", "Net water movement")}
          value={state.flow === "in" ? L(lang, "إلى الداخل", "Into the cell") : state.flow === "out" ? L(lang, "إلى الخارج", "Out of the cell") : L(lang, "متوازنة", "Balanced")}
        />
        <Readout label={L(lang, "حجم الخلية", "Cell volume")} value={fmtPctVal(lang, state.volumeRatio * 100)} />
      </div>
      <p className="mt-3 text-center font-display text-base font-black text-ink" role="status">{stateName}</p>
      <p className="mt-1 text-sm leading-relaxed text-dim">{explanation}</p>

      <label className="mt-4 block text-sm font-bold text-ink" htmlFor="osmosis-salt">
        {L(
          lang,
          `تركيز الملح خارج الخلية: ${fmtPctVal(lang, outside)}`,
          `Salt concentration outside the cell: ${outside.toFixed(1)}%`,
        )}
      </label>
      <input
        id="osmosis-salt"
        type="range"
        min={0}
        max={SEAWATER_PCT}
        step={0.1}
        value={outside}
        aria-label={L(lang, "تركيز الملح خارج الخلية", "Salt concentration outside the cell")}
        onChange={(e) => apply(kind, Number(e.target.value))}
        className="mt-2 w-full accent-[var(--accent)]"
      />
      <div className="mt-2 grid grid-cols-3 gap-2">
        {[
          { v: 0, ar: "ماء مقطر ٠٪", en: "Distilled water 0%" },
          { v: ISOTONIC_PCT, ar: "محلول وريدي ٠٫٩٪", en: "IV saline 0.9%" },
          { v: SEAWATER_PCT, ar: "ماء بحر ٣٫٥٪", en: "Seawater 3.5%" },
        ].map((p) => (
          <button key={p.en} type="button" onClick={() => apply(kind, p.v)}
            aria-pressed={outside === p.v}
            className="min-h-12 rounded-2xl border-2 px-2 font-display text-sm font-bold text-ink"
            style={{
              borderColor: outside === p.v ? "var(--accent)" : "var(--border)",
              background: outside === p.v ? "var(--accent-soft)" : "var(--bg)",
            }}>
            {L(lang, p.ar, p.en)}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-dim">
        {L(
          lang,
          "أرقام مبسطة للتعليم: الحجم يتبع علاقة الأسمومتر المثالي، وحد الانفجار والبلزمة تقريبيان.",
          "Simplified teaching numbers: volume follows the ideal-osmometer relation, and the burst/plasmolysis limits are approximate.",
        )}
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 3 — the potato-strip practical + salt in daily life.
// ------------------------------------------------------------------
const SALT_SCENARIOS: { id: string; ar: string; en: string; bodyAr: string; bodyEn: string }[] = [
  {
    id: "cucumber",
    ar: "خيار مملّح",
    en: "Salted cucumber",
    bodyAr: "رش الملح على الخيار يجعل الخارج عالي التركيز، فيخرج الماء من خلاياه بالتناضح ويذبل ويخرج ماؤه في الطبق — نفس ما حدث لشريحة البطاطس في المحلول المركز.",
    bodyEn: "Salt on cucumber makes the outside hypertonic, so water leaves its cells by osmosis; it wilts and its juice pools in the dish — the same as the potato strip in strong solution.",
  },
  {
    id: "seawater",
    ar: "شرب ماء البحر",
    en: "Drinking seawater",
    bodyAr: "ماء البحر (٣٫٥٪ ملح) أعلى تركيزًا من خلايا جسمك (٠٫٩٪)، فشربه يسحب الماء من خلاياك ويزيد عطشك بدل أن يرويه.",
    bodyEn: "Seawater (3.5% salt) is more concentrated than your cells (0.9%), so drinking it pulls water out of your cells and makes thirst worse, not better.",
  },
  {
    id: "preserve",
    ar: "حفظ الطعام بالملح والسكر",
    en: "Preserving with salt & sugar",
    bodyAr: "المربى والمخلل والسمك المملح: التركيز العالي يسحب الماء من خلايا البكتيريا والفطريات بالتناضح فلا تستطيع النمو — حفظ بلا ثلاجة منذ آلاف السنين.",
    bodyEn: "Jam, pickles and salted fish: the high concentration draws water out of bacteria and fungi by osmosis so they cannot grow — preservation without a fridge for thousands of years.",
  },
  {
    id: "iv",
    ar: "المحلول الوريدي",
    en: "IV saline drip",
    bodyAr: "محلول الوريد ٠٫٩٪ ملح متعادل مع الدم تمامًا، فلا تنتفخ خلايا الدم الحمراء ولا تنكمش أثناء العلاج — اختيار الرقم هنا مسألة أمان.",
    bodyEn: "IV fluid is 0.9% salt, exactly isotonic with blood, so red blood cells neither swell nor shrink during treatment — that number is a safety choice.",
  },
];

function PotatoStation({
  lang,
  tested,
  onTest,
}: {
  lang: Lang;
  tested: number[];
  onTest: (conc: number) => void;
}) {
  const [conc, setConc] = useState(0);
  const [result, setResult] = useState<number | null>(null);
  const [scenario, setScenario] = useState<string | null>(null);
  const change = potatoMassChangePct(conc);
  const sortedTested = [...tested].sort((a, b) => a - b);

  // Graph geometry: x = concentration 0..1, y = mass change +15..-25.
  const gx = (c: number) => 12 + c * 82;
  const gy = (pct: number) => 8 + ((15 - pct) / 40) * 40;

  return (
    <StationShell
      icon={<FlaskConical className="h-5 w-5" />}
      title={L(lang, "٣ — تأثير الملح: تجربة شرائح البطاطس", "3 — The Salt Effect: Potato-Strip Practical")}
    >
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "التجربة المدرسية الشهيرة: شرائح بطاطس متساوية تُنقع في محاليل سكر بتركيزات مختلفة ثم توزن. اختر تركيزًا وانقع الشريحة، واجمع النقاط على الرسم: أين تعبر الكتلة الصفر؟ هناك تركيز خلايا البطاطس نفسه.",
          "The famous school practical: equal potato strips soak in sugar solutions of different concentrations, then are weighed. Pick a concentration and soak the strip, collecting points on the graph: where does the mass change cross zero? That is the potato cells' own concentration.",
        )}
      </p>

      <div className="mt-3 grid grid-cols-3 gap-2" role="group"
        aria-label={L(lang, "تركيز محلول السكر", "Sugar solution concentration")}>
        {POTATO_CONCENTRATIONS.map((c) => (
          <button key={c} type="button" aria-pressed={conc === c}
            onClick={() => { setConc(c); setResult(null); }}
            className="min-h-12 rounded-2xl border-2 px-2 font-display text-sm font-bold text-ink"
            style={{
              borderColor: conc === c ? "var(--accent)" : "var(--border)",
              background: conc === c ? "var(--accent-soft)" : "var(--bg)",
            }}>
            {L(lang, `${fmtDec(lang, c)} مول/لتر`, `${c.toFixed(1)} mol/L`)}
            {tested.includes(c) && <Check className="ms-1 inline h-4 w-4" style={{ color: "var(--good)" }} />}
          </button>
        ))}
      </div>

      <div className="mt-3 flex items-stretch gap-3">
        <div className="flex w-24 shrink-0 items-end justify-center rounded-2xl border border-line bg-bg py-3" dir="ltr">
          <div className="rounded-md transition-all duration-700"
            style={{
              width: 26,
              height: `${64 * (1 + (result ?? 0) / 160)}px`,
              background: "#e8cf9a",
              border: "2px solid #c8a75a",
            }}
            role="img"
            aria-label={L(lang, "شريحة بطاطس", "A potato strip")} />
        </div>
        <div className="flex flex-1 flex-col justify-center">
          {result === null ? (
            <p className="text-sm leading-relaxed text-dim">
              {L(
                lang,
                conc === 0
                  ? "ماء مقطر: توقّع قبل النقع — سيدخل الماء الشريحة أم يخرج منها؟"
                  : "توقّع قبل النقع: سيدخل الماء الشريحة أم يخرج منها؟ ثم انقع وتحقق.",
                conc === 0
                  ? "Distilled water: predict before soaking — will water enter the strip or leave it?"
                  : "Predict before soaking: will water enter the strip or leave it? Then soak and check.",
              )}
            </p>
          ) : (
            <p className="pop-in text-sm leading-relaxed text-ink" role="status">
              <span className="font-display text-lg font-black"
                style={{ color: result >= 0 ? "var(--good)" : "var(--bad)" }}>
                {result >= 0 ? "+" : "−"}{fmtPctVal(lang, Math.abs(result))}
              </span>{" "}
              {result > 0.5
                ? L(lang, "زادت كتلة الشريحة: دخلها الماء بالتناضح لأن المحلول أخف تركيزًا من خلاياها.",
                    "The strip gained mass: water entered by osmosis because the solution is more dilute than its cells.")
                : result < -0.5
                  ? L(lang, "نقصت كتلة الشريحة: خرج منها الماء بالتناضح لأن المحلول أعلى تركيزًا من خلاياها.",
                      "The strip lost mass: water left by osmosis because the solution is more concentrated than its cells.")
                  : L(lang, "الكتلة لم تتغير تقريبًا: هذا التركيز قريب من تركيز خلايا البطاطس نفسه.",
                      "The mass barely changed: this concentration is close to the potato cells' own.")}
            </p>
          )}
          <button type="button"
            onClick={() => { setResult(change); onTest(conc); }}
            className="mt-3 flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Droplets className="h-5 w-5" />
            {L(lang, "انقع الشريحة واوزنها", "Soak & weigh the strip")}
          </button>
        </div>
      </div>

      <div className="mt-3 overflow-hidden rounded-2xl border border-line bg-bg" dir="ltr">
        <svg viewBox="0 0 100 56" className="block w-full" role="img"
          aria-label={L(lang, "رسم تغير كتلة البطاطس ضد التركيز", "Graph of potato mass change against concentration")}>
          <line x1="12" y1={gy(0)} x2="96" y2={gy(0)} stroke="#9db3a8" strokeWidth="0.6" strokeDasharray="2 1.6" />
          <line x1="12" y1="6" x2="12" y2="50" stroke="#9db3a8" strokeWidth="0.6" />
          <line x1="12" y1="50" x2="96" y2="50" stroke="#9db3a8" strokeWidth="0.6" />
          <text x="3" y={gy(0) + 1.4} fontSize="4.4" fill="currentColor" opacity="0.65">0%</text>
          <text x="86" y="54.5" fontSize="4.4" fill="currentColor" opacity="0.65">mol/L</text>
          {sortedTested.length >= 2 && (
            <polyline
              points={sortedTested.map((c) => `${gx(c)},${gy(potatoMassChangePct(c))}`).join(" ")}
              fill="none" stroke="#0e6b5c" strokeWidth="1.1" />
          )}
          {sortedTested.map((c) => (
            <circle key={c} cx={gx(c)} cy={gy(potatoMassChangePct(c))} r="1.9" fill="#0e6b5c" />
          ))}
        </svg>
      </div>
      <p className="mt-2 text-center text-xs font-bold text-dim">
        {tested.length >= 3
          ? L(
              lang,
              `نقطة التعادل من الرسم ≈ ${fmtDec(lang, potatoIsotonicMol(), 2)} مول/لتر — تركيز خلايا البطاطس التقريبي. (قيم نموذجية مبسطة)`,
              `Zero crossing from the graph ≈ ${potatoIsotonicMol().toFixed(2)} mol/L — the potato cells' approximate concentration. (Simplified typical values)`,
            )
          : L(
              lang,
              `اختبرت ${fmtNum(lang, tested.length)} من ٦ تركيزات — اجمع ٣ نقاط على الأقل لتظهر نقطة التعادل.`,
              `Tested ${tested.length} of 6 concentrations — collect at least 3 points to reveal the zero crossing.`,
            )}
      </p>

      <h3 className="mt-4 font-display text-sm font-bold text-ink">
        {L(lang, "الملح في حياتك اليومية", "Salt in your daily life")}
      </h3>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {SALT_SCENARIOS.map((s) => (
          <button key={s.id} type="button" aria-expanded={scenario === s.id}
            onClick={() => setScenario(scenario === s.id ? null : s.id)}
            className="min-h-12 rounded-2xl border-2 px-3 font-display text-sm font-bold text-ink"
            style={{
              borderColor: scenario === s.id ? "var(--accent)" : "var(--border)",
              background: scenario === s.id ? "var(--accent-soft)" : "var(--bg)",
            }}>
            {L(lang, s.ar, s.en)}
          </button>
        ))}
      </div>
      {scenario && (
        <p className="pop-in mt-2 rounded-2xl border border-line bg-bg p-3 text-sm leading-relaxed text-dim">
          {(() => {
            const s = SALT_SCENARIOS.find((x) => x.id === scenario);
            return s ? L(lang, s.bodyAr, s.bodyEn) : "";
          })()}
        </p>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 4 — the membrane gatekeeper.
// ------------------------------------------------------------------
const ROUTES: { id: MembraneRoute; ar: string; en: string; subAr: string; subEn: string }[] = [
  { id: "simple", ar: "انتشار بسيط", en: "Simple diffusion", subAr: "مباشرة عبر طبقة الدهون", subEn: "straight through the lipids" },
  { id: "facilitated", ar: "انتشار ميسّر", en: "Facilitated diffusion", subAr: "قناة أو ناقل، مع المنحدر", subEn: "channel/carrier, down the gradient" },
  { id: "active", ar: "نقل نشط", en: "Active transport", subAr: "ضد المنحدر، بطاقة ATP", subEn: "against the gradient, uses ATP" },
  { id: "blocked", ar: "لا يعبر", en: "Cannot cross", subAr: "أكبر من أن يمر", subEn: "too big to pass" },
];

function GatekeeperStation({
  lang,
  onScore,
}: {
  lang: Lang;
  onScore: (score: number) => void;
}) {
  const [queue, setQueue] = useState<typeof MOLECULES>([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<MembraneRoute | null>(null);
  const [score, setScore] = useState(0);
  const started = queue.length > 0;
  const done = started && idx >= queue.length;
  const mol = queue[idx];

  const start = () => {
    setQueue(shuffle(MOLECULES).slice(0, 8));
    setIdx(0);
    setPicked(null);
    setScore(0);
  };

  const pick = (route: MembraneRoute) => {
    if (picked !== null || !mol) return;
    setPicked(route);
    if (route === mol.route) setScore((s) => s + 1);
  };

  const next = () => {
    const nextIdx = idx + 1;
    setPicked(null);
    setIdx(nextIdx);
    if (nextIdx >= queue.length) onScore(score);
  };

  return (
    <StationShell
      icon={<Zap className="h-5 w-5" />}
      title={L(lang, "٤ — بوّاب الغشاء الخلوي", "4 — The Membrane Gatekeeper")}
    >
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "أنت بوّاب الغشاء: ٨ جزيئات تريد العبور. لكل جزيء اختر طريقه الصحيح — انتشار بسيط، انتشار ميسّر عبر قناة أو ناقل، نقل نشط يستهلك ATP، أم لا يعبر أصلًا.",
          "You are the membrane gatekeeper: 8 molecules want to cross. For each, choose its correct route — simple diffusion, facilitated diffusion through a channel or carrier, active transport burning ATP, or cannot cross at all.",
        )}
      </p>

      {!started && (
        <button type="button" onClick={start}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
          <Play className="h-5 w-5" /> {L(lang, "ابدأ البوابة", "Open the gate")}
        </button>
      )}

      {started && !done && mol && (
        <div className="pop-in mt-3" key={mol.id}>
          <p className="text-sm font-bold text-dim">
            {fmtNum(lang, idx + 1)}/{fmtNum(lang, queue.length)} · {L(lang, "النقاط", "Score")}: {fmtNum(lang, score)}
          </p>
          <p className="mt-1 text-center font-display text-xl font-black text-ink">
            {L(lang, mol.ar, mol.en)}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {ROUTES.map((r) => {
              const isAnswer = r.id === mol.route;
              const isPicked = picked === r.id;
              return (
                <button key={r.id} type="button" onClick={() => pick(r.id)}
                  disabled={picked !== null}
                  className="min-h-12 rounded-2xl border-2 px-2 py-1.5 font-display text-sm font-bold text-ink"
                  style={{
                    borderColor:
                      picked !== null && isAnswer ? "var(--good)"
                        : isPicked ? "var(--bad)" : "var(--border)",
                    background:
                      picked !== null && isAnswer ? "var(--good-soft)"
                        : isPicked ? "var(--bad-soft)" : "var(--bg)",
                  }}>
                  {L(lang, r.ar, r.en)}
                  <span className="block text-xs font-bold text-dim">{L(lang, r.subAr, r.subEn)}</span>
                </button>
              );
            })}
          </div>
          {picked !== null && (
            <div className="pop-in mt-3">
              <p className="flex items-start gap-1.5 text-sm leading-relaxed text-dim" role="status">
                {picked === mol.route
                  ? <Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />
                  : <X className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--bad)" }} />}
                <span>{L(lang, mol.whyAr, mol.whyEn)}</span>
              </p>
              <button type="button" onClick={next}
                className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
                {idx + 1 >= queue.length
                  ? L(lang, "شاهد النتيجة", "See the result")
                  : L(lang, "الجزيء التالي", "Next molecule")}
              </button>
            </div>
          )}
        </div>
      )}

      {done && (
        <div className="pop-in mt-3 text-center">
          <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
          <p className="mt-2 font-display text-lg font-bold text-ink">
            {L(lang, `صنّفت ${fmtNum(lang, score)} من ${fmtNum(lang, queue.length)} صح`,
              `You classified ${score} of ${queue.length} correctly`)}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <RotateCcw className="h-5 w-5" /> {L(lang, "جولة جديدة", "New round")}
          </button>
        </div>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS: { ar: string; en: string; bodyAr: string; bodyEn: string }[] = [
  {
    ar: "الانتشار ومنحدر التركيز",
    en: "Diffusion & the concentration gradient",
    bodyAr: "الانتشار هو الحركة الصافية للجزيئات من منطقة تركيزها الأعلى إلى الأقل، نتيجة حركتها العشوائية الدائمة — لا أحد يدفعها. يكبر المعدل كلما كبر فرق التركيز ومساحة السطح والحرارة، ويصغر كلما طالت المسافة. هكذا يصل الأكسجين من الحويصلات الهوائية إلى الدم، وثاني أكسيد الكربون في الاتجاه العكسي.",
    bodyEn: "Diffusion is the net movement of particles from where they are more concentrated to where they are less, driven by their constant random motion — nobody pushes them. The rate grows with the concentration difference, surface area and temperature, and shrinks with distance. That is how oxygen reaches the blood from the air sacs, and carbon dioxide travels the other way.",
  },
  {
    ar: "الاتزان الديناميكي",
    en: "Dynamic equilibrium",
    bodyAr: "عندما يتساوى التركيزان لا تتوقف الجزيئات عن الحركة أو العبور؛ تعبر في الاتجاهين بمعدلين متساويين فلا يتغير العدد على الصافي. «ديناميكي» تعني أن الحركة مستمرة رغم ثبات الأعداد — كما رأيت في الخزان عندما تقارب العدّادان وظلت الجسيمات تتحرك.",
    bodyEn: "When concentrations equalise, particles do not stop moving or crossing; they cross both ways at equal rates so the counts stop changing on net. “Dynamic” means the motion continues despite steady numbers — as you saw in the tank when the counters converged and the particles kept moving.",
  },
  {
    ar: "الغشاء اختياري النفاذية",
    en: "The selectively permeable membrane",
    bodyAr: "غشاء الخلية طبقة دهنية مزدوجة فيها بروتينات قنوات وناقلات. الجزيئات الصغيرة غير القطبية (الأكسجين وثاني أكسيد الكربون) تعبر الدهون مباشرة، والماء يمر عبر قنوات الأكوابورين، والجلوكوز والأيونات تحتاج قنوات أو ناقلات، أما النشا والبروتينات الكبيرة فلا تعبر أبدًا. الغشاء يختار — ولهذا تستطيع الخلية أن تحتفظ بموادها وتتحكم فيما يدخل ويخرج.",
    bodyEn: "The cell membrane is a double lipid layer studded with channel and carrier proteins. Small non-polar molecules (oxygen, carbon dioxide) cross the lipids directly, water passes through aquaporin channels, glucose and ions need channels or carriers, and starch and large proteins never cross. The membrane chooses — which is how the cell keeps its contents and controls what enters and leaves.",
  },
  {
    ar: "التناضح وجهد الماء",
    en: "Osmosis & water potential",
    bodyAr: "التناضح حالة خاصة من الانتشار: الماء وحده يعبر غشاءً اختياري النفاذية من الجانب الأكثر ماءً (الأقل ملحًا) إلى الأقل ماءً (الأكثر ملحًا). نقول إن الماء يتحرك من جهد ماء أعلى إلى جهد ماء أقل، والملح المذاب يخفض جهد الماء. تذكّر: الماء يطارد الملح دائمًا.",
    bodyEn: "Osmosis is a special case of diffusion: only water crosses a selectively permeable membrane, from the side with more water (less salt) to the side with less water (more salt). We say water moves from higher to lower water potential, and dissolved salt lowers water potential. Remember: water always chases salt.",
  },
  {
    ar: "المحاليل الثلاثة والخلية الحيوانية",
    en: "The three solutions & the animal cell",
    bodyAr: "منخفض التركيز: ماء يدخل فتنتفخ الخلية وقد تنفجر (تحلل) كخلية الدم في الماء المقطر. متعادل (٠٫٩٪ ملح): لا تغير صافٍ — لهذا المحلول الوريدي بهذا التركيز بالضبط. عالي التركيز: ماء يخرج فتنكمش الخلية وتتسنن حوافها كماء البحر. بلا جدار، الخلية الحيوانية تحت رحمة تركيز ما حولها.",
    bodyEn: "Hypotonic: water enters, the cell swells and may burst (lysis), like a blood cell in distilled water. Isotonic (0.9% salt): no net change — exactly why IV fluid is that concentration. Hypertonic: water leaves, the cell shrivels with spiky edges, like in seawater. Without a wall, an animal cell is at the mercy of the concentration around it.",
  },
  {
    ar: "الخلية النباتية: الامتلاء والبلزمة والنقل النشط",
    en: "Plant cells: turgor, plasmolysis & active transport",
    bodyAr: "الجدار الخلوي يمنع الانفجار: في المحلول الخفيف تمتلئ الخلية وتشتد (ضغط الامتلاء) وهو ما ينصب النبات، وفي الملح العالي ينكمش البروتوبلازم مبتعدًا عن الجدار (البلزمة) فيذبل النبات. أما النقل ضد منحدر التركيز فلا يحدث وحده أبدًا: يحتاج طاقة ATP في نقل نشط، كمضخة الصوديوم والبوتاسيوم وامتصاص الجذور للأملاح المعدنية.",
    bodyEn: "The cell wall prevents bursting: in dilute solution the cell fills and firms up (turgor pressure), which holds the plant upright; in strong salt the protoplast shrinks away from the wall (plasmolysis) and the plant wilts. Moving against the concentration gradient never happens alone: it needs ATP energy in active transport, like the sodium–potassium pump and roots absorbing mineral salts.",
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
            <div key={card.en} className="rounded-2xl border border-line bg-bg">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => {
                  setOpen(isOpen ? null : i);
                  if (!isOpen) onRead(i);
                }}
                className="flex min-h-12 w-full items-center gap-2 px-3.5 text-start font-display text-sm font-bold text-ink"
              >
                <span className="flex-1">{L(lang, card.ar, card.en)}</span>
                {isRead && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
              </button>
              {isOpen && (
                <p className="pop-in px-3.5 pb-3.5 text-sm leading-relaxed text-dim">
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
// Final quiz — 8 questions, real points.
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
  const qs: QuizQ[] = [];
  const add = (textAr: string, textEn: string, right: QuizOption, wrongs: QuizOption[]) => {
    const options = shuffle([right, ...wrongs]);
    qs.push({ textAr, textEn, options, answer: options.indexOf(right) });
  };

  add(
    "ما الانتشار؟",
    "What is diffusion?",
    {
      ar: "الحركة الصافية للجزيئات من التركيز الأعلى إلى الأقل بحركتها العشوائية",
      en: "The net movement of particles from higher to lower concentration by their random motion",
    },
    [
      { ar: "دفع الجزيئات بمضخة تستهلك طاقة", en: "Pushing particles with an energy-using pump" },
      { ar: "حركة الجزيئات من التركيز الأقل إلى الأعلى دائمًا", en: "Particles always moving from lower to higher concentration" },
      { ar: "توقف الجزيئات عند تساوي التركيزين", en: "Particles stopping when concentrations equalise" },
    ],
  );
  add(
    "وُضعت خلية دم حمراء في ماء مقطر. ماذا يحدث؟",
    "A red blood cell is placed in distilled water. What happens?",
    {
      ar: "يدخل الماء بالتناضح فتنتفخ وقد تنفجر",
      en: "Water enters by osmosis, so it swells and may burst",
    },
    [
      { ar: "يخرج الماء فتنكمش وتتسنن", en: "Water leaves, so it shrivels and crenates" },
      { ar: "لا يتغير شيء إطلاقًا", en: "Nothing changes at all" },
      { ar: "تتحول إلى خلية نباتية لها جدار", en: "It turns into a plant cell with a wall" },
    ],
  );
  add(
    "لماذا المحلول الوريدي تركيزه ٠٫٩٪ ملح بالضبط؟",
    "Why is IV fluid exactly 0.9% salt?",
    {
      ar: "لأنه متعادل التركيز مع الدم فلا تنتفخ خلايا الدم ولا تنكمش",
      en: "Because it is isotonic with blood, so blood cells neither swell nor shrink",
    },
    [
      { ar: "لأنه أرخص تركيز ممكن", en: "Because it is the cheapest possible concentration" },
      { ar: "لأنه يقتل البكتيريا بالملح", en: "Because the salt kills bacteria" },
      { ar: "لأنه يجعل خلايا الدم تنتفخ فتكبر", en: "Because it makes blood cells swell bigger" },
    ],
  );
  add(
    "نبات سُقي بماء مالح فذبل. التفسير؟",
    "A plant watered with salty water wilted. Why?",
    {
      ar: "خرج الماء من خلاياه بالتناضح (بلزمة) ففقد ضغط الامتلاء",
      en: "Water left its cells by osmosis (plasmolysis), so it lost turgor pressure",
    },
    [
      { ar: "الملح سدّ مسام الجذور تمامًا", en: "Salt completely blocked the root pores" },
      { ar: "دخل ماء زائد فانفجرت خلاياه", en: "Extra water entered and its cells burst" },
      { ar: "الملح أوقف البناء الضوئي فورًا", en: "Salt instantly stopped photosynthesis" },
    ],
  );
  // Computed from the model: equilibrium counts in the tank.
  const eq = equilibriumConcentration(36, 1, 4, 1);
  add(
    "في خزان الانتشار بدأنا بـ٣٦ جسيمًا يسارًا و٤ يمينًا في حجمين متساويين. عند الاتزان يقارب كل جانب؟",
    "In the diffusion tank we started with 36 particles left and 4 right in equal volumes. At equilibrium each side is about?",
    { ar: `${fmtNum("ar", eq)} جسيمًا`, en: `${eq} particles` },
    [
      { ar: "٣٦ و٤ كما بدأنا", en: "36 and 4, as we started" },
      { ar: "٤٠ وصفرًا", en: "40 and zero" },
      { ar: "١٠ و١٠ واختفى الباقي", en: "10 and 10, the rest vanished" },
    ],
  );
  // Computed from the model: potato mass change at 0.8 mol/L.
  const potato08 = potatoMassChangePct(0.8);
  add(
    "شريحة بطاطس نُقعت في محلول سكر ٠٫٨ مول/لتر في تجربتنا. تغيّر كتلتها يقارب؟",
    "A potato strip soaked in 0.8 mol/L sugar in our practical. Its mass change is about?",
    {
      ar: `نقصت بنحو ${fmtDec("ar", Math.abs(potato08))}٪`,
      en: `It lost about ${Math.abs(potato08).toFixed(1)}%`,
    },
    [
      { ar: "زادت بنحو ١٣٫٥٪", en: "It gained about 13.5%" },
      { ar: "لم تتغير إطلاقًا", en: "It did not change at all" },
      { ar: "زادت بنحو ٥٠٪", en: "It gained about 50%" },
    ],
  );
  add(
    "أي جزيء يعبر الغشاء بالانتشار البسيط مباشرة؟",
    "Which molecule crosses the membrane by simple diffusion directly?",
    { ar: "الأكسجين", en: "Oxygen" },
    [
      { ar: "النشا", en: "Starch" },
      { ar: "بروتين كبير", en: "A large protein" },
      { ar: "الجلوكوز بلا ناقل", en: "Glucose with no carrier" },
    ],
  );
  add(
    "ماذا يميّز النقل النشط عن الانتشار؟",
    "What distinguishes active transport from diffusion?",
    {
      ar: "يحرّك المواد ضد منحدر التركيز ويستهلك طاقة ATP",
      en: "It moves substances against the concentration gradient and uses ATP energy",
    },
    [
      { ar: "يحدث أسرع دائمًا بلا طاقة", en: "It is always faster with no energy" },
      { ar: "ينقل الماء فقط", en: "It transports only water" },
      { ar: "لا يحتاج غشاءً خلويًا", en: "It needs no cell membrane" },
    ],
  );
  add(
    "رششت ملحًا على شرائح خيار فخرج ماؤها. لماذا؟",
    "You sprinkled salt on cucumber slices and their juice came out. Why?",
    {
      ar: "الخارج صار عالي التركيز فخرج الماء من الخلايا بالتناضح",
      en: "The outside became hypertonic, so water left the cells by osmosis",
    },
    [
      { ar: "الملح ذاب فتحول إلى ماء", en: "The salt dissolved and turned into water" },
      { ar: "الملح ضغط على الخيار ميكانيكيًا", en: "The salt mechanically squeezed the cucumber" },
      { ar: "خلايا الخيار انفجرت من دخول الماء", en: "Cucumber cells burst from water entering" },
    ],
  );
  add(
    "عند الاتزان الديناميكي في الخزان، الجزيئات…",
    "At dynamic equilibrium in the tank, the particles…",
    {
      ar: "ما زالت تتحرك وتعبر في الاتجاهين بمعدلين متساويين",
      en: "Still move and cross both ways at equal rates",
    },
    [
      { ar: "تتوقف تمامًا عن الحركة", en: "Stop moving completely" },
      { ar: "تتجمع كلها في جانب واحد", en: "All gather on one side" },
      { ar: "تختفي من الخزان", en: "Vanish from the tank" },
    ],
  );

  return shuffle(qs).slice(0, 8);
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
        token: token ?? "",
        kind: "osmosis",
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
              "٨ أسئلة عن الانتشار والتناضح والخلايا والملح وبوّاب الغشاء — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on diffusion, osmosis, cells, salt and the membrane gatekeeper — every correct answer earns 2 real account points.",
            )}
          </p>
          <button
            type="button"
            onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white"
          >
            <Droplets className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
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
export function DiffusionOsmosisScreen({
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
  const [store, setStore] = useState<OsmStore>(() => loadStore());

  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, []);

  const update = (fn: (s: OsmStore) => OsmStore) => {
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
          <Droplets className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "مختبر الانتشار والتناضح", "Diffusion & Osmosis Lab")}</span>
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
              "كيف تعبر المواد غشاء الخلية؟ جزيئات تنتشر مع منحدر التركيز، وماء يطارد الملح بالتناضح، وغشاء يختار من يعبر ومن يُحجب، ومضخات تدفع ضد المنحدر بطاقة ATP. في هذا المختبر تشغّل خزان الجسيمات، وتغرق خلية دم وخلية نباتية في الملح، وتنقع شرائح البطاطس، وتقف بوّابًا على الغشاء — وتكسب شارة «حارس الغشاء الخلوي».",
              "How do substances cross the cell membrane? Particles diffuse down the concentration gradient, water chases salt by osmosis, the membrane chooses who crosses and who is blocked, and pumps push uphill with ATP energy. In this lab you run the particle tank, drown a blood cell and a plant cell in salt, soak potato strips, and stand gatekeeper at the membrane — earning the “Membrane Guardian” badge.",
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
                "شارة «حارس الغشاء الخلوي» — خلّصت التحديات الستة كلها!",
                "The “Membrane Guardian” badge — you finished all six challenges!",
              )}
            </p>
          )}
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
            <span className="flex items-center gap-1"><Waves className="h-3.5 w-3.5" /> {L(lang, "منحدر التركيز", "Concentration gradient")}</span>
            <span className="flex items-center gap-1"><Droplets className="h-3.5 w-3.5" /> {L(lang, "التناضح والملح", "Osmosis & salt")}</span>
            <span className="flex items-center gap-1"><Leaf className="h-3.5 w-3.5" /> {L(lang, "الامتلاء والبلزمة", "Turgor & plasmolysis")}</span>
            <span className="flex items-center gap-1"><Zap className="h-3.5 w-3.5" /> {L(lang, "النقل النشط", "Active transport")}</span>
          </p>
        </section>

        <DiffusionTank
          lang={lang}
          onEquilibrium={() => update((s) => (s.equilibrium ? s : { ...s, equilibrium: true }))}
          onBlocked={() => update((s) => (s.blockedTried ? s : { ...s, blockedTried: true }))}
        />
        <CellStation
          lang={lang}
          onObserve={(type, plasmolysed) =>
            update((s) => ({
              ...s,
              cellTypes: s.cellTypes.includes(type) ? s.cellTypes : [...s.cellTypes, type],
              plasmolysed: s.plasmolysed || plasmolysed,
            }))
          }
        />
        <PotatoStation
          lang={lang}
          tested={store.potatoTested}
          onTest={(conc) =>
            update((s) =>
              s.potatoTested.includes(conc)
                ? s
                : { ...s, potatoTested: [...s.potatoTested, conc] },
            )
          }
        />
        <GatekeeperStation
          lang={lang}
          onScore={(sc) => update((s) => ({ ...s, gateBest: Math.max(s.gateBest, sc) }))}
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
            <span>
              {L(
                lang,
                "جسمك يستهلك نحو ثلث طاقته اليومية في مضخة واحدة: مضخة الصوديوم والبوتاسيوم التي تضخ ٣ أيونات صوديوم للخارج وتدخل ٢ بوتاسيوم مقابل كل ATP — النقل النشط يعمل في كل خلية من خلاياك الآن.",
                "Your body spends about a third of its daily energy on one pump: the sodium–potassium pump, pushing 3 sodium ions out and 2 potassium in for every ATP — active transport is running in every one of your cells right now.",
              )}
            </span>
          </p>
        </section>
      </div>
    </main>
  );
}
