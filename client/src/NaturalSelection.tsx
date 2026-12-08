// محاكاة الانتخاب الطبيعي — the natural selection simulation.
// (Batch queue #8 of 14, 2026-12-07; built and tested individually,
// held for the batch publish with the rest of the queue.)
//
// Evolution by natural selection, hands-on, from the pure model in
// naturalSelectionModel.ts: (1) peppered moths — a dominant dark
// allele spreads or retreats as soot blackens or clean air pales
// the bark, generation by generation; (2) finch beaks — the mean
// beak depth responds to the available food by the breeder's
// equation R = h²·S; (3) the three ingredients — variation,
// inheritance and selection switched on/off to discover that only
// all three together make a population evolve; (4) a camouflage
// hunt where you play the bird and spot the moths that stand out.
// Six learn cards, six challenges and an 8-question final quiz
// paying real account points through recordChallengeResult (kind
// "naturalselection", 2 points per correct answer). Progress
// persists on the device; finishing all six challenges earns the
// «راصد الانتخاب الطبيعي» badge.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
Award, Bird, BookOpen, Check, ChevronLeft, ChevronRight, Dna, Eye,
Flag, GraduationCap, Leaf, Lightbulb, Moon, Pause, Play, RotateCcw,
Sprout, Sun, Trophy, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";
import {
BEAK_GENS, FOODS, HERITABILITY, INGREDIENT_GENS, MOTH_GENS,
beakHistogram, evolves, simulateBeaks, simulateIngredients,
simulateMoths, type FoodKind, type Ingredients, type MothEnv,
} from "./naturalSelectionModel";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

const arDigits = (s: string) =>
  s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = String(n);
  return lang === "ar" ? arDigits(s) : s;
};
const fmtStr = (lang: Lang, s: string) => (lang === "ar" ? arDigits(s) : s);
const fmtPct = (lang: Lang, share: number) =>
  lang === "ar" ? `${arDigits(String(Math.round(share * 100)))}٪` : `${Math.round(share * 100)}%`;
const fmtMm = (lang: Lang, mm: number) => {
  const s = mm.toFixed(1);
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
// Persistent progress + challenges.
// ------------------------------------------------------------------
interface SelStore {
  mothEnvs: string[];
  beakFoods: string[];
  ingMissing: boolean;
  ingAll: boolean;
  huntFound: number;
  cardsRead: number[];
  quizBest: number;
}

const STORE_KEY = "emtehanak-naturalselection-v1";
const EMPTY_STORE: SelStore = {
  mothEnvs: [],
  beakFoods: [],
  ingMissing: false,
  ingAll: false,
  huntFound: 0,
  cardsRead: [],
  quizBest: 0,
};

function loadStore(): SelStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<SelStore>;
    const num = (v: unknown) =>
      typeof v === "number" && Number.isFinite(v) ? v : 0;
    const strs = (v: unknown) =>
      Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
    return {
      mothEnvs: strs(p.mothEnvs),
      beakFoods: strs(p.beakFoods),
      ingMissing: p.ingMissing === true,
      ingAll: p.ingAll === true,
      huntFound: num(p.huntFound),
      cardsRead: Array.isArray(p.cardsRead)
        ? p.cardsRead.filter((x): x is number => typeof x === "number")
        : [],
      quizBest: num(p.quizBest),
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: SelStore) {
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
  done: (s: SelStore) => boolean;
  progress: (s: SelStore) => string;
}

const mothGoal = (s: SelStore) =>
  ["soot", "recovery"].filter((e) => s.mothEnvs.includes(e)).length;
const beakGoal = (s: SelStore) =>
  ["large", "small"].filter((f) => s.beakFoods.includes(f)).length;

const CHALLENGES: ChallengeDef[] = [
  {
    id: "moths",
    ar: "شغّل الفراشات في السخام ثم في عودة الهواء النظيف",
    en: "Run the moths through soot, then through clean-air recovery",
    done: (s) => mothGoal(s) >= 2,
    progress: (s) => `${mothGoal(s)}/2`,
  },
  {
    id: "beaks",
    ar: "غيّر مناقير العصافير بالبذور الكبيرة ثم الصغيرة",
    en: "Shift the finch beaks with large seeds, then small seeds",
    done: (s) => beakGoal(s) >= 2,
    progress: (s) => `${beakGoal(s)}/2`,
  },
  {
    id: "ingredients",
    ar: "اكتشف أن المكونات الثلاثة كلها لازمة للتطور",
    en: "Discover that all three ingredients are needed to evolve",
    done: (s) => s.ingMissing && s.ingAll,
    progress: (s) => `${(s.ingMissing ? 1 : 0) + (s.ingAll ? 1 : 0)}/2`,
  },
  {
    id: "hunt",
    ar: "اصطد ٦ فراشات مكشوفة التمويه بعين الطائر",
    en: "Spot 6 badly camouflaged moths with a bird's eye",
    done: (s) => s.huntFound >= 6,
    progress: (s) => `${Math.min(s.huntFound, 6)}/6`,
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
  disabled,
}: {
  lang: Lang;
  label: string;
  options: { id: T; ar: string; en: string; subAr?: string; subEn?: string }[];
  value: T;
  onPick: (id: T) => void;
  disabled?: boolean;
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
          disabled={disabled}
          onClick={() => onPick(o.id)}
          className="min-h-12 rounded-2xl border-2 px-2 py-1.5 font-display text-sm font-bold text-ink disabled:opacity-50"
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

function RunControls({
  lang,
  gen,
  gens,
  playing,
  onPlayPause,
  onStep,
  onReset,
}: {
  lang: Lang;
  gen: number;
  gens: number;
  playing: boolean;
  onPlayPause: () => void;
  onStep: () => void;
  onReset: () => void;
}) {
  const finished = gen >= gens;
  return (
    <div className="mt-3 flex items-center gap-2">
      <button
        type="button"
        onClick={onPlayPause}
        disabled={finished}
        className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white disabled:opacity-50"
      >
        {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
        {playing
          ? L(lang, "إيقاف مؤقت", "Pause")
          : gen === 0
            ? L(lang, "شغّل الأجيال", "Run the generations")
            : L(lang, "أكمل", "Continue")}
      </button>
      <button
        type="button"
        onClick={onStep}
        disabled={finished || playing}
        className="min-h-12 rounded-2xl border-2 border-line bg-bg px-3 font-display text-sm font-bold text-ink disabled:opacity-50"
      >
        {L(lang, "جيل واحد", "One generation")}
      </button>
      <button
        type="button"
        onClick={onReset}
        aria-label={L(lang, "ابدأ من جديد", "Start over")}
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-line bg-bg text-ink"
      >
        <RotateCcw className="h-5 w-5" />
      </button>
    </div>
  );
}

/** Advance `gen` on a timer while playing. */
function useGenerationPlayer(gens: number, stepMs = 420) {
  const [gen, setGen] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setGen((g) => {
        if (g >= gens) {
          setPlaying(false);
          return g;
        }
        return g + 1;
      });
    }, stepMs);
    return () => window.clearInterval(id);
  }, [playing, gens, stepMs]);
  const reset = () => {
    setPlaying(false);
    setGen(0);
  };
  return { gen, setGen, playing, setPlaying, reset };
}

/** A drawn moth: two wing ellipses and a body, dark or light. */
function MothGlyph({
  x,
  y,
  dark,
  scale = 1,
  rotate = 0,
}: {
  x: number;
  y: number;
  dark: boolean;
  scale?: number;
  rotate?: number;
}) {
  const wing = dark ? "#2b2622" : "#e8e0cc";
  const edge = dark ? "#171310" : "#b8ab8c";
  const spot = dark ? "#4a4038" : "#c9bb9a";
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`}>
      <ellipse cx="-2.6" cy="-0.6" rx="3.1" ry="1.9" fill={wing} stroke={edge} strokeWidth="0.35" transform="rotate(-24)" />
      <ellipse cx="2.6" cy="-0.6" rx="3.1" ry="1.9" fill={wing} stroke={edge} strokeWidth="0.35" transform="rotate(24)" />
      <ellipse cx="-2" cy="1.5" rx="2.2" ry="1.4" fill={wing} stroke={edge} strokeWidth="0.35" transform="rotate(18)" />
      <ellipse cx="2" cy="1.5" rx="2.2" ry="1.4" fill={wing} stroke={edge} strokeWidth="0.35" transform="rotate(-18)" />
      <circle cx="-2.7" cy="-1" r="0.55" fill={spot} />
      <circle cx="2.7" cy="-1" r="0.55" fill={spot} />
      <ellipse cx="0" cy="0.4" rx="0.85" ry="2.3" fill={dark ? "#1d1916" : "#d8cbab"} stroke={edge} strokeWidth="0.35" />
    </g>
  );
}

// Deterministic moth resting spots on the trunk (seeded, stable).
const MOTH_SPOTS = Array.from({ length: 24 }, (_, i) => ({
  // Low-discrepancy spread so moths cover the whole trunk.
  x: 9 + ((i * 37 + ((i * i) % 13)) % 82),
  y: 7 + ((i * 29 + ((i * 7) % 11)) % 46),
  rotate: ((i * 47) % 70) - 35,
  scale: 0.85 + ((i * 13) % 5) * 0.09,
}));

function barkColour(darkness: number): string {
  // Pale lichen (#cfc4a8) → soot black-brown (#33291f).
  const mix = (from: number, to: number) => Math.round(from + (to - from) * darkness);
  return `rgb(${mix(207, 51)}, ${mix(196, 41)}, ${mix(168, 31)})`;
}

// ------------------------------------------------------------------
// Station 1 — peppered moths.
// ------------------------------------------------------------------
const MOTH_ENVS: { id: MothEnv; ar: string; en: string; subAr: string; subEn: string }[] = [
  { id: "clean", ar: "غابة نظيفة", en: "Clean forest", subAr: "لحاء فاتح", subEn: "pale bark" },
  { id: "soot", ar: "مدينة المصانع", en: "Factory city", subAr: "سخام أسود", subEn: "black soot" },
  { id: "recovery", ar: "عودة الهواء النظيف", en: "Clean air returns", subAr: "السخام يزول", subEn: "soot washes away" },
];

function MothStation({
  lang,
  onRun,
}: {
  lang: Lang;
  onRun: (env: MothEnv) => void;
}) {
  const [env, setEnv] = useState<MothEnv>("soot");
  const run = useMemo(() => simulateMoths(env), [env]);
  const { gen, setGen, playing, setPlaying, reset } = useGenerationPlayer(MOTH_GENS);
  const cur = run[gen] ?? (run[0] as (typeof run)[number]);
  const countedRef = useRef<string | null>(null);

  useEffect(() => {
    if (gen >= MOTH_GENS && countedRef.current !== env) {
      countedRef.current = env;
      onRun(env);
    }
  }, [gen, env, onRun]);

  const pickEnv = (e: MothEnv) => {
    setEnv(e);
    countedRef.current = null;
    reset();
  };

  const darkCount = Math.round(cur.darkShare * MOTH_SPOTS.length);
  const chartPoints = run
    .slice(0, gen + 1)
    .map((g) => `${(g.gen / MOTH_GENS) * 100},${34 - g.darkShare * 30}`)
    .join(" ");

  return (
    <StationShell
      icon={<Eye className="h-5 w-5" />}
      title={L(lang, "الفراشات المنقّطة — التمويه والطيور", "Peppered Moths — Camouflage and Birds")}
    >
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "فراشة حقيقية تعيش على جذوع الشجر: أغلبها فاتح منقّط، وقليل منها غامق بسبب أليل سائد. الطيور تأكل ما تراه بسهولة، والناجون يتكاثرون ويرث أبناؤهم اللون. غيّر البيئة وشغّل ٣٠ جيلًا وشاهد النسب تتبدّل — الأفراد لا يتغيرون، النسب في الجماعة هي التي تتغير. (نموذج تعليمي مبسط)",
          "A real moth that rests on tree trunks: most are pale and speckled, a few are dark because of a dominant allele. Birds eat the ones they can spot; survivors breed and their offspring inherit the colour. Change the environment, run 30 generations and watch the shares shift — individuals do not change, the population's proportions do. (Simplified teaching model)",
        )}
      </p>
      <ChoiceRow
        lang={lang}
        label={L(lang, "بيئة الفراشات", "Moth environment")}
        options={MOTH_ENVS}
        value={env}
        onPick={pickEnv}
        disabled={playing}
      />

      <svg
        viewBox="0 0 100 60"
        className="mt-3 w-full rounded-2xl border border-line"
        style={{ direction: "ltr", background: barkColour(cur.darkness) }}
        role="img"
        aria-label={L(
          lang,
          `جذع شجرة عليه فراشات: الغامقة ${fmtPct(lang, cur.darkShare)} والفاتحة ${fmtPct(lang, cur.lightShare)}`,
          `A tree trunk with moths: ${fmtPct(lang, cur.darkShare)} dark, ${fmtPct(lang, cur.lightShare)} light`,
        )}
      >
        {[18, 38, 58, 80].map((x) => (
          <path
            key={x}
            d={`M ${x} 0 q 3 20 -1 34 q -3 14 1 26`}
            fill="none"
            stroke="rgba(0,0,0,0.18)"
            strokeWidth="2.4"
          />
        ))}
        {MOTH_SPOTS.map((s, i) => (
          <MothGlyph
            key={i}
            x={s.x}
            y={s.y}
            dark={i < darkCount}
            rotate={s.rotate}
            scale={s.scale}
          />
        ))}
      </svg>

      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl bg-bg px-2 py-2">
          <p className="font-display text-lg font-black text-ink">{fmtNum(lang, gen)}</p>
          <p className="text-xs font-bold text-dim">{L(lang, "الجيل", "Generation")}</p>
        </div>
        <div className="rounded-2xl bg-bg px-2 py-2">
          <p className="font-display text-lg font-black text-ink">{fmtPct(lang, cur.darkShare)}</p>
          <p className="text-xs font-bold text-dim">{L(lang, "فراشات غامقة", "Dark moths")}</p>
        </div>
        <div className="rounded-2xl bg-bg px-2 py-2">
          <p className="font-display text-lg font-black text-ink">{fmtPct(lang, cur.lightShare)}</p>
          <p className="text-xs font-bold text-dim">{L(lang, "فراشات فاتحة", "Light moths")}</p>
        </div>
      </div>

      <svg
        viewBox="0 0 100 38"
        className="mt-3 w-full rounded-2xl border border-line bg-bg"
        style={{ direction: "ltr" }}
        role="img"
        aria-label={L(lang, "رسم نسبة الفراشات الغامقة عبر الأجيال", "Chart of the dark moth share across generations")}
      >
        <line x1="0" y1="34" x2="100" y2="34" stroke="var(--border)" strokeWidth="0.6" />
        <line x1="0" y1="19" x2="100" y2="19" stroke="var(--border)" strokeWidth="0.4" strokeDasharray="2 2" />
        {gen > 0 && (
          <polyline points={chartPoints} fill="none" stroke="var(--accent)" strokeWidth="1.4" />
        )}
        <circle
          cx={(gen / MOTH_GENS) * 100}
          cy={34 - cur.darkShare * 30}
          r="1.8"
          fill="var(--gold)"
          stroke="#fff"
          strokeWidth="0.5"
        />
        <text x="1.5" y="7" fontSize="3.6" fontWeight="700" fill="var(--dim)">
          {L(lang, "نسبة الغامقة", "dark share")}
        </text>
      </svg>

      <p className="mt-2 text-sm leading-relaxed text-dim" role="status">
        {gen === 0
          ? L(
              lang,
              env === "recovery"
                ? "نبدأ حيث انتهى عصر السخام: الغامقة هي الغالبة، وقوانين الهواء النظيف بدأت تغسل الجذوع."
                : "نبدأ بجماعة أغلبها فاتح وقليل منها غامق — التنوّع موجود قبل أن تتغير البيئة.",
              env === "recovery"
                ? "We start where the soot era ended: dark moths dominate, and clean-air laws are washing the trunks."
                : "We start with mostly light moths and a few dark ones — the variation exists before the environment changes.",
            )
          : gen >= MOTH_GENS
            ? L(
                lang,
                env === "soot"
                  ? `بعد ${fmtNum(lang, MOTH_GENS)} جيلًا على لحاء مسودّ صارت الغامقة ${fmtPct(lang, cur.darkShare)}: الطيور رأت الفاتحة فأكلتها، فانتشر أليل الغمق.`
                  : env === "recovery"
                    ? `مع عودة اللحاء الفاتح تراجعت الغامقة إلى ${fmtPct(lang, cur.darkShare)}: الانتخاب انعكس لأن البيئة انعكست.`
                    : `على اللحاء الفاتح بقيت الفاتحة غالبة (${fmtPct(lang, cur.lightShare)}) والغامقة نادرة لأنها مكشوفة للطيور.`,
                env === "soot"
                  ? `After ${MOTH_GENS} generations on blackened bark, dark moths are ${fmtPct(lang, cur.darkShare)}: birds spotted the light ones, so the dark allele spread.`
                  : env === "recovery"
                    ? `As the bark paled again, dark moths fell to ${fmtPct(lang, cur.darkShare)}: selection reversed because the environment reversed.`
                    : `On pale bark the light form stayed dominant (${fmtPct(lang, cur.lightShare)}) and the dark form rare, exposed to birds.`,
              )
            : L(
                lang,
                `الجيل ${fmtNum(lang, gen)}: من يندمج مع اللحاء ينجو ويتكاثر أكثر، فتتحرك النسب جيلًا بعد جيل.`,
                `Generation ${gen}: whoever blends with the bark survives and breeds more, so the shares move generation after generation.`,
              )}
      </p>

      <RunControls
        lang={lang}
        gen={gen}
        gens={MOTH_GENS}
        playing={playing}
        onPlayPause={() => setPlaying(!playing)}
        onStep={() => setGen(Math.min(MOTH_GENS, gen + 1))}
        onReset={reset}
      />
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 2 — finch beaks.
// ------------------------------------------------------------------
const FOOD_OPTIONS: { id: FoodKind; ar: string; en: string; subAr: string; subEn: string }[] = [
  { id: "small", ar: "بذور صغيرة طرية", en: "Small soft seeds", subAr: "موسم مطير", subEn: "wet season" },
  { id: "insects", ar: "حشرات", en: "Insects", subAr: "غذاء متوازن", subEn: "balanced food" },
  { id: "large", ar: "بذور كبيرة صلبة", en: "Large hard seeds", subAr: "جفاف", subEn: "drought" },
];

function FinchGlyph({ meanMm }: { meanMm: number }) {
  // Beak length/depth scale with the population mean (8–14 mm).
  const beakLen = 6 + (meanMm - 8) * 1.5;
  const beakDepth = 2.6 + (meanMm - 8) * 0.85;
  return (
    <svg
      viewBox="0 0 100 56"
      className="w-full"
      style={{ direction: "ltr" }}
      role="img"
      aria-label=""
    >
      <ellipse cx="38" cy="36" rx="24" ry="14" fill="#8a6f4d" />
      <path d="M 18 30 Q 4 24 2 12 Q 16 16 24 26 Z" fill="#6d5638" />
      <ellipse cx="40" cy="34" rx="15" ry="8" fill="#77592f" transform="rotate(-14 40 34)" />
      <circle cx="60" cy="22" r="10.5" fill="#9a7c55" />
      <circle cx="63" cy="20" r="1.7" fill="#1d1916" />
      <path
        d={`M 69 ${22 - beakDepth / 2} L ${69 + beakLen} 22.6 L 69 ${22 + beakDepth / 2} Z`}
        fill="#d9a441"
        stroke="#a97a24"
        strokeWidth="0.7"
      />
      <line x1="34" y1="49" x2="34" y2="54" stroke="#6d5638" strokeWidth="1.6" />
      <line x1="44" y1="49" x2="44" y2="54" stroke="#6d5638" strokeWidth="1.6" />
      <line x1="8" y1="54.5" x2="92" y2="54.5" stroke="var(--border)" strokeWidth="1.4" />
    </svg>
  );
}

function BeakStation({
  lang,
  onRun,
}: {
  lang: Lang;
  onRun: (food: FoodKind) => void;
}) {
  const [food, setFood] = useState<FoodKind>("large");
  const run = useMemo(() => simulateBeaks(food), [food]);
  const { gen, setGen, playing, setPlaying, reset } = useGenerationPlayer(BEAK_GENS);
  const cur = run[gen] ?? (run[0] as (typeof run)[number]);
  const countedRef = useRef<string | null>(null);
  const optimum = FOODS.find((f) => f.id === food)?.optimumMm ?? 10.5;
  const hist = beakHistogram(cur.meanMm);
  const maxShare = Math.max(...hist.map((h) => h.share), 0.01);

  useEffect(() => {
    if (gen >= BEAK_GENS && countedRef.current !== food) {
      countedRef.current = food;
      onRun(food);
    }
  }, [gen, food, onRun]);

  const pickFood = (f: FoodKind) => {
    setFood(f);
    countedRef.current = null;
    reset();
  };

  return (
    <StationShell
      icon={<Bird className="h-5 w-5" />}
      title={L(lang, "مناقير العصافير — الغذاء يغيّر المنقار", "Finch Beaks — Food Reshapes the Beak")}
    >
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "عصافير داروين في جزر غالاباغوس: المناقير تختلف أصلًا بين الأفراد، والأبناء يشبهون آباءهم. إذا لم يبقَ إلا بذور كبيرة صلبة، نجا أصحاب المناقير العميقة وتكاثروا، فازداد متوسط عمق المنقار جيلًا بعد جيل — بمعادلة المربّي: الاستجابة = الوراثية × الانتخاب. (نموذج تعليمي مبسط)",
          "Darwin's finches in the Galápagos: beaks already vary between individuals, and offspring resemble their parents. If only large hard seeds remain, deep-beaked birds survive and breed, so the average beak depth grows generation after generation — by the breeder's equation: response = heritability × selection. (Simplified teaching model)",
        )}
      </p>
      <ChoiceRow
        lang={lang}
        label={L(lang, "الغذاء المتاح", "Available food")}
        options={FOOD_OPTIONS}
        value={food}
        onPick={pickFood}
        disabled={playing}
      />

      <div className="mt-3 grid grid-cols-2 items-center gap-2 rounded-2xl border border-line bg-bg p-2">
        <FinchGlyph meanMm={cur.meanMm} />
        <div className="text-center">
          <p className="font-display text-2xl font-black text-ink">
            {fmtMm(lang, cur.meanMm)} {L(lang, "مم", "mm")}
          </p>
          <p className="text-xs font-bold text-dim">
            {L(lang, "متوسط عمق المنقار", "Average beak depth")}
          </p>
          <p className="mt-2 font-display text-lg font-black text-ink">
            {fmtPct(lang, cur.wellFittedShare)}
          </p>
          <p className="text-xs font-bold text-dim">
            {L(lang, "منقارهم يناسب الغذاء", "whose beaks fit the food")}
          </p>
          <p className="mt-2 text-xs font-bold text-dim">
            {L(lang, "الجيل", "Generation")} {fmtNum(lang, gen)}/{fmtNum(lang, BEAK_GENS)}
          </p>
        </div>
      </div>

      <div
        className="mt-3 flex items-end gap-1 rounded-2xl border border-line bg-bg px-3 pb-2 pt-3"
        style={{ direction: "ltr" }}
        role="img"
        aria-label={L(
          lang,
          `توزيع أعماق المناقير حول متوسط ${fmtMm(lang, cur.meanMm)} مليمتر`,
          `Distribution of beak depths around a mean of ${cur.meanMm.toFixed(1)} millimetres`,
        )}
      >
        {hist.map((h) => (
          <div key={h.mm} className="flex flex-1 flex-col items-center gap-1">
            <div
              className="w-full rounded-t-md transition-all duration-300"
              style={{
                height: `${Math.max(3, (h.share / maxShare) * 64)}px`,
                background:
                  Math.abs(h.mm - optimum) <= 1.5 ? "var(--accent)" : "var(--surface-2)",
              }}
            />
            <span className="text-[10px] font-bold text-dim">{fmtNum(lang, h.mm)}</span>
          </div>
        ))}
      </div>
      <p className="mt-1 text-xs font-bold text-dim">
        {L(
          lang,
          "الأعمدة الخضراء: أعماق المناقير الأنسب لهذا الغذاء. التوزيع كله يزحف نحوها عبر الأجيال.",
          "Green bars: the beak depths best suited to this food. The whole distribution creeps toward them across generations.",
        )}
      </p>

      <p className="mt-2 text-sm leading-relaxed text-dim" role="status">
        {gen === 0
          ? L(
              lang,
              `نبدأ بمتوسط ${fmtMm(lang, cur.meanMm)} مم، والأمثل لهذا الغذاء نحو ${fmtMm(lang, optimum)} مم.`,
              `We start at a mean of ${cur.meanMm.toFixed(1)} mm; the optimum for this food is about ${optimum.toFixed(1)} mm.`,
            )
          : gen >= BEAK_GENS
            ? L(
                lang,
                food === "insects"
                  ? "الغذاء يناسب المنقار الحالي، فبقي المتوسط ثابتًا تقريبًا: لا انتخاب اتجاهي بلا ضغط."
                  : `بعد ${fmtNum(lang, BEAK_GENS)} جيلًا صار المتوسط ${fmtMm(lang, cur.meanMm)} مم: لم يمدّ أي عصفور منقاره، بل نجا وتكاثر أصحاب المناقير الأنسب.`,
                food === "insects"
                  ? "The food already suits the current beak, so the mean stayed put: no directional selection without pressure."
                  : `After ${BEAK_GENS} generations the mean is ${cur.meanMm.toFixed(1)} mm: no bird stretched its beak — the best-fitted ones survived and bred.`,
              )
            : L(
                lang,
                `الوراثية هنا ${fmtPct(lang, HERITABILITY)}: جزء من فرق الناجين ينتقل للأبناء، فيتحرك المتوسط قليلًا كل جيل.`,
                `Heritability here is ${fmtPct(lang, HERITABILITY)}: part of the survivors' advantage passes to offspring, so the mean moves a little each generation.`,
              )}
      </p>

      <RunControls
        lang={lang}
        gen={gen}
        gens={BEAK_GENS}
        playing={playing}
        onPlayPause={() => setPlaying(!playing)}
        onStep={() => setGen(Math.min(BEAK_GENS, gen + 1))}
        onReset={reset}
      />
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 3 — the three ingredients.
// ------------------------------------------------------------------
const INGREDIENT_DEFS: {
  id: keyof Ingredients;
  ar: string;
  en: string;
  descAr: string;
  descEn: string;
}[] = [
  {
    id: "variation",
    ar: "التنوّع",
    en: "Variation",
    descAr: "الأفراد يختلفون في الصفة أصلًا",
    descEn: "Individuals already differ in the trait",
  },
  {
    id: "inheritance",
    ar: "الوراثة",
    en: "Inheritance",
    descAr: "الأبناء يشبهون آباءهم في الصفة",
    descEn: "Offspring resemble their parents in the trait",
  },
  {
    id: "selection",
    ar: "الانتخاب",
    en: "Selection",
    descAr: "أصحاب الصفة ينجون ويتكاثرون أكثر",
    descEn: "Trait-bearers survive and breed more",
  },
];

function IngredientsStation({
  lang,
  onTried,
}: {
  lang: Lang;
  onTried: (allThree: boolean) => void;
}) {
  const [ing, setIng] = useState<Ingredients>({
    variation: true,
    inheritance: true,
    selection: false,
  });
  const [ran, setRan] = useState(false);
  const shares = useMemo(() => simulateIngredients(ing), [ing]);
  const finalShare = shares[shares.length - 1] ?? 0;
  const allThree = evolves(ing);

  const toggle = (id: keyof Ingredients) => {
    setIng((prev) => ({ ...prev, [id]: !prev[id] }));
    setRan(false);
  };

  const runIt = () => {
    setRan(true);
    onTried(allThree);
  };

  const missing = INGREDIENT_DEFS.filter((d) => !ing[d.id]);

  return (
    <StationShell
      icon={<Dna className="h-5 w-5" />}
      title={L(lang, "المكونات الثلاثة — وصفة الانتخاب الطبيعي", "The Three Ingredients — The Recipe of Natural Selection")}
    >
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "صفة مفيدة موجودة عند ٢٠٪ من الجماعة. شغّل المكونات وأطفئها ثم مرّر ١٥ جيلًا: متى تنتشر الصفة ومتى تقف مكانها؟ جرّب كل الاحتمالات واكتشف الشرط الكامل بنفسك.",
          "A useful trait exists in 20% of the population. Switch the ingredients on and off, then run 15 generations: when does the trait spread and when does it stay put? Try the combinations and discover the full condition yourself.",
        )}
      </p>

      <div className="mt-3 flex flex-col gap-2">
        {INGREDIENT_DEFS.map((d) => {
          const on = ing[d.id];
          return (
            <button
              key={d.id}
              type="button"
              role="switch"
              aria-checked={on}
              aria-label={L(lang, d.ar, d.en)}
              onClick={() => toggle(d.id)}
              className="flex min-h-12 items-center gap-3 rounded-2xl border-2 px-3.5 py-2 text-start"
              style={{
                borderColor: on ? "var(--accent)" : "var(--border)",
                background: on ? "var(--accent-soft)" : "var(--bg)",
              }}
            >
              <span
                className="relative h-7 w-12 shrink-0 rounded-full transition-colors"
                style={{ background: on ? "var(--accent)" : "var(--surface-2)" }}
              >
                <span
                  className="absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all"
                  style={{ insetInlineStart: on ? "22px" : "2px" }}
                />
              </span>
              <span className="flex-1">
                <span className="block font-display text-sm font-black text-ink">
                  {L(lang, d.ar, d.en)}
                </span>
                <span className="block text-xs font-bold text-dim">
                  {L(lang, d.descAr, d.descEn)}
                </span>
              </span>
              <span className="shrink-0 font-display text-sm font-black" style={{ color: on ? "var(--good)" : "var(--dim)" }}>
                {on ? L(lang, "يعمل", "ON") : L(lang, "مطفأ", "OFF")}
              </span>
            </button>
          );
        })}
      </div>

      <div
        className="mt-3 flex items-end gap-1 rounded-2xl border border-line bg-bg px-3 pb-2 pt-3"
        style={{ direction: "ltr" }}
        role="img"
        aria-label={L(
          lang,
          ran
            ? `نسبة الصفة المفيدة عبر ١٥ جيلًا، انتهت عند ${fmtPct(lang, finalShare)}`
            : "رسم نسبة الصفة المفيدة عبر الأجيال",
          ran
            ? `Share of the useful trait across 15 generations, ending at ${fmtPct(lang, finalShare)}`
            : "Chart of the useful trait's share across generations",
        )}
      >
        {shares.map((share, i) => (
          <div
            key={i}
            className="flex-1 rounded-t-md transition-all duration-500"
            style={{
              height: `${Math.max(3, (ran ? share : (shares[0] ?? 0)) * 72)}px`,
              background: allThree && ran ? "var(--good)" : "var(--accent)",
              opacity: ran ? 1 : 0.35,
            }}
          />
        ))}
      </div>
      <p className="mt-1 text-xs font-bold text-dim">
        {L(
          lang,
          `كل عمود جيل، وارتفاعه نسبة أصحاب الصفة المفيدة (${fmtNum(lang, INGREDIENT_GENS)} جيلًا).`,
          `Each bar is a generation; its height is the share carrying the useful trait (${INGREDIENT_GENS} generations).`,
        )}
      </p>

      {ran && (
        <p
          className="pop-in mt-3 rounded-2xl p-3 text-sm font-bold leading-relaxed text-ink"
          style={{ background: allThree ? "var(--good-soft)" : "var(--gold-soft)" }}
          role="status"
        >
          {allThree
            ? L(
                lang,
                `انتشرت الصفة من ٢٠٪ إلى ${fmtPct(lang, finalShare)}: تنوّع موجود، يُورث، ويُنتخب — فتطورت الجماعة.`,
                `The trait spread from 20% to ${fmtPct(lang, finalShare)}: variation exists, is inherited, and is selected — so the population evolved.`,
              )
            : L(
                lang,
                `وقفت الصفة عند ${fmtPct(lang, finalShare)} ولم تنتشر. الناقص: ${missing.map((d) => d.ar).join(" و")}. بلا المكونات الثلاثة معًا لا يحدث تطور بالانتخاب الطبيعي.`,
                `The trait stayed at ${fmtPct(lang, finalShare)} and did not spread. Missing: ${missing.map((d) => d.en).join(" and ")}. Without all three ingredients together, evolution by natural selection does not happen.`,
              )}
        </p>
      )}

      <button
        type="button"
        onClick={runIt}
        className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white"
      >
        <Play className="h-5 w-5" />
        {L(lang, `مرّر ${fmtNum(lang, INGREDIENT_GENS)} جيلًا`, `Run ${INGREDIENT_GENS} generations`)}
      </button>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 4 — camouflage hunt (you are the bird).
// ------------------------------------------------------------------
const HUNT_SPOTS = Array.from({ length: 12 }, (_, i) => ({
  x: 11 + ((i * 29 + ((i * i) % 7)) % 78),
  y: 9 + ((i * 23 + ((i * 5) % 9)) % 42),
  rotate: ((i * 61) % 80) - 40,
}));

function HuntStation({
  lang,
  onFound,
}: {
  lang: Lang;
  onFound: () => void;
}) {
  const [round, setRound] = useState(0);
  const [found, setFound] = useState<number[]>([]);
  const [wrong, setWrong] = useState<number | null>(null);
  const darkBark = round % 2 === 1;
  // Three moths mismatch the bark each round; which three rotates.
  const targets = useMemo(
    () => [0, 1, 2].map((k) => (round * 5 + k * 4 + 1) % 12),
    [round],
  );
  const roundDone = targets.every((i) => found.includes(i));

  const tap = (i: number) => {
    if (found.includes(i) || roundDone) return;
    if (targets.includes(i)) {
      setFound((prev) => [...prev, i]);
      onFound();
    } else {
      setWrong(i);
      window.setTimeout(() => setWrong(null), 450);
    }
  };

  const nextRound = () => {
    setRound((r) => r + 1);
    setFound([]);
    setWrong(null);
  };

  return (
    <StationShell
      icon={<Eye className="h-5 w-5" />}
      title={L(lang, "صيد التمويه — أنت الطائر", "Camouflage Hunt — You Are the Bird")}
    >
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(
          lang,
          darkBark
            ? "اللحاء مسودّ بالسخام. ثلاث فراشات فاتحة مكشوفة بين الغامقة المندمجة — المسها قبل أن تختبئ. هكذا ترى الطيور فريستها فعلًا."
            : "اللحاء فاتح نظيف. ثلاث فراشات غامقة مكشوفة بين الفاتحة المندمجة — المسها قبل أن تختبئ. هكذا ترى الطيور فريستها فعلًا.",
          darkBark
            ? "The bark is blackened with soot. Three light moths stand out among the blended dark ones — tap them before they hide. This is how birds really find their prey."
            : "The bark is clean and pale. Three dark moths stand out among the blended light ones — tap them before they hide. This is how birds really find their prey.",
        )}
      </p>

      <div
        className="relative mt-3 overflow-hidden rounded-2xl border border-line"
        style={{ background: barkColour(darkBark ? 0.92 : 0.1), direction: "ltr" }}
      >
        <svg viewBox="0 0 100 60" className="block w-full" aria-hidden="true">
          {[18, 38, 58, 80].map((x) => (
            <path
              key={x}
              d={`M ${x} 0 q 3 20 -1 34 q -3 14 1 26`}
              fill="none"
              stroke="rgba(0,0,0,0.18)"
              strokeWidth="2.4"
            />
          ))}
          {HUNT_SPOTS.map((s, i) => {
            const isTarget = targets.includes(i);
            const mothDark = darkBark ? !isTarget : isTarget;
            const isFound = found.includes(i);
            return (
              <g key={i} opacity={isFound ? 0.25 : 1}>
                <MothGlyph x={s.x} y={s.y} dark={mothDark} rotate={s.rotate} scale={1.15} />
                {isFound && (
                  <g stroke="var(--good)" strokeWidth="1.1" strokeLinecap="round">
                    <line x1={s.x - 3.4} y1={s.y - 3.4} x2={s.x + 3.4} y2={s.y + 3.4} />
                    <line x1={s.x + 3.4} y1={s.y - 3.4} x2={s.x - 3.4} y2={s.y + 3.4} />
                  </g>
                )}
                {wrong === i && (
                  <circle cx={s.x} cy={s.y} r="5.2" fill="none" stroke="var(--bad)" strokeWidth="1" />
                )}
              </g>
        );
          })}
        </svg>
        {HUNT_SPOTS.map((s, i) => (
          <button
            key={i}
            type="button"
            onClick={() => tap(i)}
            aria-label={L(lang, `فراشة رقم ${fmtNum(lang, i + 1)}`, `Moth number ${i + 1}`)}
            className="absolute h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ left: `${s.x}%`, top: `${(s.y / 60) * 100}%` }}
          />
        ))}
      </div>

      <p className="mt-2 text-sm font-bold text-dim" role="status">
        {roundDone
          ? L(
              lang,
              "أمسكت بالمكشوفات الثلاث! المندمجة نجت — وستورث تمويهها لأبنائها.",
              "You caught all three exposed moths! The blended ones survived — and will pass their camouflage to their offspring.",
            )
          : L(
              lang,
              `وجدت ${fmtNum(lang, found.length)} من ٣ مكشوفات في هذه الجولة.`,
              `Found ${found.length} of 3 exposed moths this round.`,
            )}
      </p>
      {roundDone && (
        <button
          type="button"
          onClick={nextRound}
          className="pop-in mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white"
        >
          <RotateCcw className="h-5 w-5" />
          {L(
            lang,
            darkBark ? "جولة على لحاء فاتح" : "جولة على لحاء مسودّ",
            darkBark ? "A round on pale bark" : "A round on soot-black bark",
          )}
        </button>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS = [
  {
    ar: "التنوّع أولًا: من أين تأتي الصفات؟",
    en: "Variation first: where do traits come from?",
    bodyAr: "الطفرات العشوائية في الحمض النووي تصنع نسخًا جديدة من الجينات (أليلات)، والتكاثر الجنسي يخلطها في كل جيل. الطفرة لا تحدث لأن الكائن «يحتاجها» — تحدث عشوائيًا، ثم البيئة هي التي تقرر إن كانت مفيدة أم ضارة أم بلا أثر. أليل الفراشة الغامقة وُجد قبل أن تسودّ الجذوع.",
    bodyEn: "Random mutations in DNA create new gene versions (alleles), and sexual reproduction shuffles them every generation. A mutation does not happen because the organism “needs” it — it happens at random, then the environment decides whether it helps, harms, or does nothing. The dark moth allele existed before the trunks blackened.",
  },
  {
    ar: "قصة الفراشة المنقّطة الحقيقية",
    en: "The real peppered moth story",
    bodyAr: "سُجّلت أول فراشة غامقة قرب مانشستر سنة ١٨٤٨، وبحلول ١٨٩٥ صارت نحو ٩٨٪ من فراشات المناطق الصناعية غامقة بعدما سوّد السخام الجذوع وقتل الأشنات الفاتحة. تجارب كيتلويل في الخمسينيات أظهرت الطيور وهي تأكل المكشوفة. وبعد قوانين الهواء النظيف عادت الفاتحة للغلبة — انتخاب طبيعي رُصد ذهابًا وإيابًا خلال قرن واحد.",
    bodyEn: "The first dark moth was recorded near Manchester in 1848, and by 1895 about 98% of moths in industrial areas were dark after soot blackened trunks and killed the pale lichens. Kettlewell's 1950s experiments filmed birds eating the exposed ones. After clean-air laws, the light form regained dominance — natural selection observed forwards and backwards within a century.",
  },
  {
    ar: "عصافير داروين ومناقيرها",
    en: "Darwin's finches and their beaks",
    bodyAr: "في جزر غالاباغوس تعيش أكثر من ١٣ نوعًا من العصافير القريبة، مناقيرها مختلفة بحسب الغذاء: عميقة قوية لكسر البذور، ورفيعة مدببة لالتقاط الحشرات. وفي جفاف ١٩٧٧ على جزيرة دافني ماتت العصافير الصغيرة المنقار أكثر، فازداد متوسط عمق المنقار في الجيل التالي — قياس مباشر للانتخاب أثناء حدوثه.",
    bodyEn: "More than 13 closely related finch species live in the Galápagos, their beaks shaped by food: deep and strong for cracking seeds, thin and pointed for picking insects. In the 1977 drought on Daphne Major, small-beaked finches died more, and the next generation's average beak depth rose — selection measured as it happened.",
  },
  {
    ar: "«الأصلح» لا تعني الأقوى",
    en: "“Fittest” does not mean strongest",
    bodyAr: "اللياقة في علم التطور تعني: كم نسلًا يترك الكائن مقارنة بغيره في بيئته الحالية. فراشة فاتحة ضعيفة على لحاء فاتح «أصلح» من غامقة قوية مكشوفة للطيور. وإذا تغيرت البيئة انقلبت اللياقة: ما كان ميزة صار عبئًا. لا يوجد «أفضل» مطلق — يوجد أنسب لهذه البيئة الآن.",
    bodyEn: "Fitness in evolution means: how many offspring an organism leaves compared with others in its current environment. A weak light moth on pale bark is “fitter” than a strong dark one exposed to birds. If the environment changes, fitness flips: yesterday's advantage becomes a burden. There is no absolute “best” — only best-suited to this environment now.",
  },
  {
    ar: "الأفراد لا يتطورون — الجماعات تتطور",
    en: "Individuals do not evolve — populations do",
    bodyAr: "الفراشة الفاتحة لا تصير غامقة لأن الجذع اسودّ، والعصفور لا يطيل منقاره لأن البذور صلبة. الذي يتغير هو نسب الصفات في الجماعة عبر الأجيال: من وُلد بالصفة المناسبة نجا وتكاثر أكثر. الحاجة لا تصنع الصفة؛ الانتخاب ينشر ما وُجد أصلًا.",
    bodyEn: "A light moth does not turn dark because the trunk blackened, and a finch does not lengthen its beak because seeds are hard. What changes is the proportions of traits in the population across generations: those born with the suitable trait survive and breed more. Need does not create the trait; selection spreads what already existed.",
  },
  {
    ar: "الانتخاب يعمل الآن: مقاومة المضادات",
    en: "Selection at work now: antibiotic resistance",
    bodyAr: "في أي جماعة بكتيريا توجد قلة تقاوم المضاد الحيوي بالصدفة. الدواء يقتل الباقي، والمقاومة تتكاثر وتنشر جيناتها — نفس منطق الفراشات تمامًا لكن في أيام لا عقود. لذلك إكمال جرعة الدواء وعدم الإفراط في المضادات يبطئان انتشار المقاومة.",
    bodyEn: "In any bacterial population, a few happen to resist an antibiotic. The drug kills the rest, and the resistant ones multiply and spread their genes — exactly the moth logic, but in days instead of decades. That is why finishing a prescribed course and not overusing antibiotics slow the spread of resistance.",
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
    "ما المكونات الثلاثة اللازمة للتطور بالانتخاب الطبيعي؟",
    "What are the three ingredients needed for evolution by natural selection?",
    {
      ar: "التنوّع والوراثة والانتخاب",
      en: "Variation, inheritance and selection",
    },
    [
      { ar: "الحاجة والجهد والوقت", en: "Need, effort and time" },
      { ar: "القوة والسرعة والذكاء", en: "Strength, speed and intelligence" },
      { ar: "الغذاء والماء والهواء", en: "Food, water and air" },
    ],
  );
  add(
    "اسودّت جذوع الشجر بالسخام. لماذا انتشرت الفراشات الغامقة؟",
    "Tree trunks blackened with soot. Why did dark moths spread?",
    {
      ar: "الطيور رأت الفاتحة بسهولة فأكلتها، فتكاثرت الغامقة المندمجة أكثر",
      en: "Birds easily spotted and ate the light ones, so the blended dark ones bred more",
    },
    [
      { ar: "الفراشات الفاتحة غيّرت لونها لتناسب الجذع", en: "Light moths changed their colour to match the trunk" },
      { ar: "السخام صبغ أجنحة الفراشات فصارت غامقة", en: "Soot dyed the moths' wings dark" },
      { ar: "الفراشات أرادت أن تختبئ فتطورت", en: "The moths wanted to hide, so they evolved" },
    ],
  );
  add(
    "من أين جاء أليل الفراشة الغامقة أصلًا؟",
    "Where did the dark moth allele originally come from?",
    {
      ar: "طفرة عشوائية وُجدت قبل أن تتغير البيئة",
      en: "A random mutation that existed before the environment changed",
    },
    [
      { ar: "صنعته الفراشات عندما احتاجته", en: "The moths made it when they needed it" },
      { ar: "نقلته الطيور من مدينة أخرى", en: "Birds carried it from another city" },
      { ar: "صنعه السخام داخل أجسام الفراشات", en: "Soot created it inside the moths' bodies" },
    ],
  );
  // Computed from the model: dark share after 30 sooty generations.
  const sootFinal = simulateMoths("soot")[MOTH_GENS];
  const sootPct = Math.round((sootFinal?.darkShare ?? 0.99) * 100);
  add(
    `في محاكاة الفراشات، بعد ${MOTH_GENS} جيلًا على لحاء مسودّ بالسخام، نسبة الفراشات الغامقة تقارب؟`,
    `In the moth simulation, after ${MOTH_GENS} generations on soot-black bark, the dark moth share is about?`,
    { ar: `${arDigits(String(sootPct))}٪`, en: `${sootPct}%` },
    [
      { ar: "١٠٪ كما بدأت", en: "10%, as it started" },
      { ar: "٥٠٪ بالضبط دائمًا", en: "Exactly 50% always" },
      { ar: "٠٪ — اختفت الغامقة", en: "0% — the dark form vanished" },
    ],
  );
  // Computed from the model: beak mean after drought generations.
  const droughtFinal = simulateBeaks("large")[BEAK_GENS];
  const droughtMm = (droughtFinal?.meanMm ?? 13.8).toFixed(1);
  add(
    `عصافير متوسط منقارها ١٠٫٥ مم لم يبقَ لها إلا بذور كبيرة صلبة. بعد ${BEAK_GENS} جيلًا في المحاكاة، المتوسط يقارب؟`,
    `Finches with a 10.5 mm average beak are left with only large hard seeds. After ${BEAK_GENS} generations in the simulation, the average is about?`,
    { ar: `${arDigits(droughtMm).replace(".", "٫")} مم`, en: `${droughtMm} mm` },
    [
      { ar: "٨٫٢ مم", en: "8.2 mm" },
      { ar: "١٠٫٥ مم بلا تغيير", en: "10.5 mm, unchanged" },
      { ar: "٢٠ مم", en: "20 mm" },
    ],
  );
  add(
    "صفة مفيدة موجودة ومُنتخبة، لكن الأبناء لا يشبهون آباءهم فيها. ماذا يحدث؟",
    "A useful trait exists and is selected, but offspring do not resemble their parents in it. What happens?",
    {
      ar: "لا تنتشر الصفة: بلا وراثة لا استجابة للانتخاب",
      en: "The trait does not spread: without inheritance there is no response to selection",
    },
    [
      { ar: "تنتشر أسرع لأنها مفيدة", en: "It spreads faster because it is useful" },
      { ar: "تختفي الجماعة كلها فورًا", en: "The whole population vanishes at once" },
      { ar: "تصير الصفة سائدة في جيل واحد", en: "The trait becomes dominant in one generation" },
    ],
  );
  add(
    "ماذا تعني «اللياقة» في علم التطور؟",
    "What does “fitness” mean in evolution?",
    {
      ar: "عدد النسل الذي يتركه الكائن مقارنة بغيره في بيئته",
      en: "How many offspring an organism leaves compared with others in its environment",
    },
    [
      { ar: "قوة العضلات والسرعة", en: "Muscle strength and speed" },
      { ar: "طول العمر وحده", en: "Lifespan alone" },
      { ar: "أن يكون الكائن الأكبر حجمًا", en: "Being the largest organism" },
    ],
  );
  add(
    "لماذا تصبح البكتيريا مقاومة للمضاد الحيوي؟",
    "Why do bacteria become resistant to an antibiotic?",
    {
      ar: "قلة مقاومة أصلًا تنجو من الدواء وتتكاثر وتنشر جيناتها",
      en: "A few already-resistant bacteria survive the drug, multiply and spread their genes",
    },
    [
      { ar: "الدواء يعلّم كل البكتيريا المقاومة", en: "The drug teaches all the bacteria to resist" },
      { ar: "البكتيريا تقرر أن تتغير لتنجو", en: "Bacteria decide to change in order to survive" },
      { ar: "المضاد يتحول إلى غذاء للبكتيريا", en: "The antibiotic turns into food for the bacteria" },
    ],
  );
  add(
    "عادت القوانين فنظّفت الهواء واللحاء صار فاتحًا. ماذا حدث للفراشات الغامقة؟",
    "Clean-air laws returned and the bark paled again. What happened to the dark moths?",
    {
      ar: "تراجعت نسبتها لأنها صارت مكشوفة للطيور",
      en: "Their share fell because they became exposed to birds",
    },
    [
      { ar: "بقيت غالبة للأبد لأنها الأقوى", en: "They stayed dominant forever because they are strongest" },
      { ar: "تحولت كلها إلى فاتحة في جيل واحد", en: "They all turned light in one generation" },
      { ar: "اختفت الفراشات كلها من الغابة", en: "All the moths vanished from the forest" },
    ],
  );
  add(
    "أي جملة صحيحة عن التطور؟",
    "Which sentence about evolution is correct?",
    {
      ar: "الجماعات تتطور عبر الأجيال بتغيّر نسب الصفات، لا الأفراد في حياتهم",
      en: "Populations evolve across generations as trait proportions change, not individuals in their lifetimes",
    },
    [
      { ar: "كل فرد يتطور إذا احتاج صفة جديدة", en: "Every individual evolves if it needs a new trait" },
      { ar: "التطور دائمًا نحو الأقوى والأذكى", en: "Evolution always moves toward the strongest and smartest" },
      { ar: "الانتخاب الطبيعي يخطط للمستقبل", en: "Natural selection plans for the future" },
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
        kind: "naturalselection",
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
              "٨ أسئلة عن الفراشات والمناقير والمكونات الثلاثة واللياقة — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on moths, beaks, the three ingredients and fitness — every correct answer earns 2 real account points.",
            )}
          </p>
          <button
            type="button"
            onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white"
          >
            <Leaf className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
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
export function NaturalSelectionScreen({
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
  const [store, setStore] = useState<SelStore>(() => loadStore());

  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, []);

  const update = (fn: (s: SelStore) => SelStore) => {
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
          <Bird className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "محاكاة الانتخاب الطبيعي", "Natural Selection Simulation")}</span>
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
              "كيف تتغير الكائنات عبر الأجيال دون أن يخطط أحد؟ أفراد يختلفون، وأبناء يشبهون آباءهم، وبيئة تنتقي من ينجو ويتكاثر أكثر. في هذه المحاكاة تسوّد جذوع الفراشات المنقّطة ثم تنظّفها، وتغيّر غذاء عصافير داروين، وتطفئ مكونات الانتخاب واحدًا واحدًا، وتصطاد بعين الطائر — وتكسب شارة «راصد الانتخاب الطبيعي».",
              "How do living things change across generations with nobody planning it? Individuals vary, offspring resemble their parents, and the environment selects who survives and breeds more. In this simulation you blacken the peppered moths' trunks then clean them, change Darwin's finches' food, switch the ingredients of selection off one by one, and hunt with a bird's eye — earning the “Natural Selection Observer” badge.",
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
                "شارة «راصد الانتخاب الطبيعي» — خلّصت التحديات الستة كلها!",
                "The “Natural Selection Observer” badge — you finished all six challenges!",
              )}
            </p>
          )}
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
            <span className="flex items-center gap-1"><Eye className="h-3.5 w-3.5" /> {L(lang, "التمويه", "Camouflage")}</span>
            <span className="flex items-center gap-1"><Bird className="h-3.5 w-3.5" /> {L(lang, "المناقير", "Beaks")}</span>
            <span className="flex items-center gap-1"><Dna className="h-3.5 w-3.5" /> {L(lang, "التنوّع والوراثة", "Variation & inheritance")}</span>
            <span className="flex items-center gap-1"><Sprout className="h-3.5 w-3.5" /> {L(lang, "الأجيال", "Generations")}</span>
          </p>
        </section>

        <MothStation
          lang={lang}
          onRun={(env) =>
            update((s) =>
              s.mothEnvs.includes(env) ? s : { ...s, mothEnvs: [...s.mothEnvs, env] },
            )
          }
        />
        <BeakStation
          lang={lang}
          onRun={(food) =>
            update((s) =>
              s.beakFoods.includes(food) ? s : { ...s, beakFoods: [...s.beakFoods, food] },
            )
          }
        />
        <IngredientsStation
          lang={lang}
          onTried={(allThree) =>
            update((s) =>
              allThree ? { ...s, ingAll: true } : { ...s, ingMissing: true },
            )
          }
        />
        <HuntStation
          lang={lang}
          onFound={() => update((s) => ({ ...s, huntFound: s.huntFound + 1 }))}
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
                "نشر داروين «أصل الأنواع» سنة ١٨٥٩، وفي نفس الوقت تقريبًا وصل ألفريد راسل والاس للفكرة نفسها من ملاحظاته في إندونيسيا — فكرة واحدة اكتشفها عالمان مستقلان لأن الأدلة كانت في الطبيعة نفسها.",
                "Darwin published “On the Origin of Species” in 1859, and at almost the same time Alfred Russel Wallace reached the same idea from his observations in Indonesia — one idea found by two independent scientists because the evidence was in nature itself.",
              )}
            </span>
          </p>
        </section>
      </div>
    </main>
  );
}
