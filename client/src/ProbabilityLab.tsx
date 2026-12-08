// مختبر الاحتمالات — the probability lab.
// (Batch queue #2 of 14, 2026-12-07; built and tested individually,
// held for the batch publish with the rest of the queue.)
//
// Four experiment stations on real probability, all computed by the
// pure model in probabilityModel.ts: (1) coin flips, one die and the
// two-dice sum distribution against their exact theoretical
// probabilities; (2) the law of large numbers as a cumulative
// relative-frequency curve that settles toward the theoretical value
// without any "compensation" for past results; (3) Monty Hall played
// door by door, then simulated in bulk so staying (~1/3) and
// switching (~2/3) can be compared on the same games; (4) biased
// samples from a school survey with a known true answer (52%), where
// sampling only the sports club (~80%) or only the library group
// (~30%) stays wrong no matter how large the biased sample grows.
// Six learn cards, six challenges and an 8-question final quiz paying
// real account points through recordChallengeResult (kind
// "probability", 2 points per correct answer). Progress persists on
// the device; finishing all six challenges earns the «خبير
// الاحتمالات» (Probability Expert) badge.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
Award, BarChart3, BookOpen, Check, ChevronLeft, ChevronRight, Coins,
Dices, DoorClosed, DoorOpen, Flag, GraduationCap, Lightbulb, Moon,
Percent, RotateCcw, Scale, Sun, Trophy, Users, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";
import {
appendBernoulliTrials,
drawSurveySample,
flipCoin,
playMontyHall,
rollDie,
simulateMontyHall,
SCHOOL_GROUPS,
TRUE_SUPPORT_RATE,
TWO_DICE_SUMS,
type FrequencyPoint,
type MontyHallGame,
type MontyHallSimulation,
type SampleMethod,
type SurveySample,
} from "./probabilityModel";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

const arDigits = (s: string) =>
  s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = Math.round(n).toLocaleString("en-US");
  return lang === "ar" ? arDigits(s).replace(/,/g, "٬") : s;
};
const fmtPct = (lang: Lang, rate: number, digits = 1) => {
  const s = `${(rate * 100).toFixed(digits)}%`;
  return lang === "ar" ? arDigits(s).replace(".", "٫").replace("%", "٪") : s;
};
const fmtPoints = (lang: Lang, points: number) => {
  const sign = points > 0 ? "+" : points < 0 ? "−" : "";
  const s = `${sign}${Math.abs(points).toFixed(1)}`;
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
interface ProbabilityStore {
  coinTrials: number;
  diceTrials: number;
  llnTrials: number;
  montyPlayed: boolean;
  montySwitched: boolean;
  montySimTrials: number;
  sampleMethods: string[];
  cardsRead: number[];
  quizBest: number;
}

const STORE_KEY = "emtehanak-probability-v1";
const EMPTY_STORE: ProbabilityStore = {
  coinTrials: 0,
  diceTrials: 0,
  llnTrials: 0,
  montyPlayed: false,
  montySwitched: false,
  montySimTrials: 0,
  sampleMethods: [],
  cardsRead: [],
  quizBest: 0,
};

function loadStore(): ProbabilityStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<ProbabilityStore>;
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
    return {
      coinTrials: num(p.coinTrials),
      diceTrials: num(p.diceTrials),
      llnTrials: num(p.llnTrials),
      montyPlayed: p.montyPlayed === true,
      montySwitched: p.montySwitched === true,
      montySimTrials: num(p.montySimTrials),
      sampleMethods: Array.isArray(p.sampleMethods)
        ? p.sampleMethods.filter((x): x is string => typeof x === "string")
        : [],
      cardsRead: Array.isArray(p.cardsRead)
        ? p.cardsRead.filter((x): x is number => typeof x === "number")
        : [],
      quizBest: num(p.quizBest),
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: ProbabilityStore) {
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
  done: (s: ProbabilityStore) => boolean;
  progress: (s: ProbabilityStore) => string;
}

const CHALLENGES: ChallengeDef[] = [
  {
    id: "experiments",
    ar: "ارمِ العملة ١٠٠ مرة والنرد ١٠٠ مرة وقارن النتائج بالنظرية",
    en: "Flip the coin 100 times and roll dice 100 times, comparing with theory",
    done: (s) => s.coinTrials >= 100 && s.diceTrials >= 100,
    progress: (s) =>
      `${Math.min(s.coinTrials, 100) + Math.min(s.diceTrials, 100)}/200`,
  },
  {
    id: "lln",
    ar: "وصّل تجربة قانون الأعداد الكبيرة إلى ١٠٠٠ محاولة",
    en: "Take a law-of-large-numbers run to 1,000 trials",
    done: (s) => s.llnTrials >= 1000,
    progress: (s) => `${Math.min(s.llnTrials, 1000)}/1000`,
  },
  {
    id: "monty",
    ar: "العب مونتي هول بنفسك وبدّل بابك مرة، ثم حاكِ ٣٠٠ لعبة",
    en: "Play Monty Hall yourself, switch once, then simulate 300 games",
    done: (s) => s.montyPlayed && s.montySwitched && s.montySimTrials >= 300,
    progress: (s) =>
      `${(s.montyPlayed ? 1 : 0) + (s.montySwitched ? 1 : 0) + (s.montySimTrials >= 300 ? 1 : 0)}/3`,
  },
  {
    id: "samples",
    ar: "اسحب عينة ١٠٠ طالب بالطرق الثلاث: عشوائية ورياضية ومكتبة",
    en: "Draw a 100-student sample all three ways: random, sports and library",
    done: (s) => s.sampleMethods.length >= 3,
    progress: (s) => `${Math.min(s.sampleMethods.length, 3)}/3`,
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
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
  ariaLabel: string;
}) {
  return (
    <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={ariaLabel}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          aria-pressed={value === o.id}
          className="min-h-11 flex-1 rounded-2xl border-2 px-3 font-display text-sm font-bold text-ink"
          style={{
            borderColor: value === o.id ? "var(--accent)" : "var(--border)",
            background: value === o.id ? "var(--accent-soft)" : "var(--bg)",
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function RunButtons({
  lang,
  sizes,
  onRun,
  verbAr,
  verbEn,
}: {
  lang: Lang;
  sizes: number[];
  onRun: (n: number) => void;
  verbAr: string;
  verbEn: string;
}) {
  return (
    <div className="mt-3 grid grid-cols-4 gap-2">
      {sizes.map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onRun(n)}
          className="min-h-11 rounded-2xl bg-accent px-2 font-display text-sm font-bold text-white"
        >
          {L(lang, `${verbAr} ${fmtNum(lang, n)}`, `${verbEn} ${n}`)}
        </button>
      ))}
    </div>
  );
}

/** Observed-frequency bar with the exact theoretical value marked. */
function FrequencyBar({
  lang,
  label,
  count,
  total,
  theoretical,
  scaleMax,
  highlight,
}: {
  lang: Lang;
  label: string;
  count: number;
  total: number;
  theoretical: number;
  scaleMax: number;
  highlight?: boolean;
}) {
  const observed = total > 0 ? count / total : 0;
  return (
    <div className="flex items-center gap-2">
      <span className="w-16 shrink-0 text-sm font-bold text-ink">{label}</span>
      <div
        className="relative h-4 flex-1 overflow-visible rounded-full"
        style={{ background: "var(--surface-2)" }}
        role="img"
        aria-label={`${label}: ${fmtNum(lang, count)}/${fmtNum(lang, total)} (${fmtPct(lang, observed)}), ${L(lang, "النظري", "theory")} ${fmtPct(lang, theoretical)}`}
      >
        <div
          className="h-4 rounded-full transition-all duration-300"
          style={{
            width: `${Math.min(100, (observed / scaleMax) * 100)}%`,
            background: highlight ? "var(--gold)" : "var(--accent)",
          }}
        />
        <span
          className="absolute -top-0.5 h-5 w-0.5 rounded"
          style={{
            left: `${Math.min(100, (theoretical / scaleMax) * 100)}%`,
            background: "var(--text)",
          }}
        />
      </div>
      <span className="w-24 shrink-0 text-end text-xs font-bold text-dim" dir="ltr">
        {fmtStr(lang, `${count} · ${(observed * 100).toFixed(1)}%`)}
      </span>
    </div>
  );
}

const PIPS: Record<number, [number, number][]> = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [2, 0], [0, 2], [2, 2]],
  5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
};

function DieFace({ lang, value, size = 56 }: { lang: Lang; value: number; size?: number }) {
  const pips = PIPS[value] ?? [];
  return (
    <span
      className="relative inline-block shrink-0 rounded-2xl border-2 bg-surface shadow-sm"
      style={{ width: size, height: size, borderColor: "var(--border)" }}
      role="img"
      aria-label={L(lang, `نرد ${fmtNum(lang, value)}`, `Die showing ${value}`)}
    >
      {pips.map(([x, y], i) => (
        <span
          key={i}
          className="absolute rounded-full"
          style={{
            width: size / 6,
            height: size / 6,
            left: `${16 + x * 27}%`,
            top: `${16 + y * 27}%`,
            background: value === 1 ? "var(--bad)" : "var(--text)",
          }}
        />
      ))}
    </span>
  );
}

// ------------------------------------------------------------------
// Station 1 — coin & dice experiments.
// ------------------------------------------------------------------
type ExperimentMode = "coin" | "die" | "two";

function ExperimentsStation({
  lang,
  onTrials,
}: {
  lang: Lang;
  onTrials: (kind: "coin" | "dice", n: number) => void;
}) {
  const [mode, setMode] = useState<ExperimentMode>("coin");
  const [coin, setCoin] = useState({ heads: 0, tails: 0 });
  const [die, setDie] = useState<number[]>([0, 0, 0, 0, 0, 0]);
  const [sums, setSums] = useState<number[]>(Array(11).fill(0));
  const [lastCoin, setLastCoin] = useState<"heads" | "tails" | null>(null);
  const [lastDice, setLastDice] = useState<number[]>([]);

  const coinTotal = coin.heads + coin.tails;
  const dieTotal = die.reduce((s, n) => s + n, 0);
  const sumTotal = sums.reduce((s, n) => s + n, 0);

  const run = (n: number) => {
    if (mode === "coin") {
      let heads = 0;
      let last: "heads" | "tails" = "heads";
      for (let i = 0; i < n; i++) {
        last = flipCoin();
        if (last === "heads") heads += 1;
      }
      setCoin((c) => ({ heads: c.heads + heads, tails: c.tails + (n - heads) }));
      setLastCoin(last);
      onTrials("coin", n);
    } else if (mode === "die") {
      const next = [...die];
      let last = 1;
      for (let i = 0; i < n; i++) {
        last = rollDie();
        next[last - 1] = (next[last - 1] ?? 0) + 1;
      }
      setDie(next);
      setLastDice([last]);
      onTrials("dice", n);
    } else {
      const next = [...sums];
      let pair = [1, 1];
      for (let i = 0; i < n; i++) {
        pair = [rollDie(), rollDie()];
        const idx = (pair[0] as number) + (pair[1] as number) - 2;
        next[idx] = (next[idx] ?? 0) + 1;
      }
      setSums(next);
      setLastDice(pair);
      onTrials("dice", n);
    }
  };

  const reset = () => {
    if (mode === "coin") {
      setCoin({ heads: 0, tails: 0 });
      setLastCoin(null);
    } else if (mode === "die") {
      setDie([0, 0, 0, 0, 0, 0]);
      setLastDice([]);
    } else {
      setSums(Array(11).fill(0));
      setLastDice([]);
    }
  };

  return (
    <StationShell
      icon={<Dices className="h-5 w-5" />}
      title={L(lang, "محطة العملة والنرد", "Coin & Dice Station")}
    >
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "جرّب بنفسك وقارن التكرار المشاهد بالاحتمال النظري (الخط الأسود الصغير على كل شريط). العملة العادلة وجهها ٥٠٪، وكل وجه نرد ١ من ٦، ومجموع ٧ في نردين هو الأشهر لأنه يتحقق بـ٦ طرق من ٣٦.",
          "Experiment yourself and compare the observed frequency with the theoretical probability (the small black tick on each bar). A fair coin lands heads 50% of the time, each die face is 1 in 6, and a two-dice sum of 7 is the most common because it has 6 ways out of 36.",
        )}
      </p>

      <ChoiceRow
        value={mode}
        onChange={setMode}
        ariaLabel={L(lang, "نوع التجربة", "Experiment type")}
        options={[
          { id: "coin", label: L(lang, "عملة", "Coin") },
          { id: "die", label: L(lang, "نرد واحد", "One die") },
          { id: "two", label: L(lang, "مجموع نردين", "Two-dice sum") },
        ]}
      />

      <div className="mt-3 flex min-h-20 items-center justify-center gap-3 rounded-2xl border border-line bg-bg px-3 py-3">
        {mode === "coin" ? (
          lastCoin ? (
            <>
              <span
                className="flex h-16 w-16 items-center justify-center rounded-full border-4 font-display text-lg font-black"
                style={{
                  borderColor: "var(--gold)",
                  background: "var(--gold-soft)",
                  color: "var(--gold)",
                }}
                role="img"
                aria-label={L(
                  lang,
                  lastCoin === "heads" ? "وجه" : "ظهر",
                  lastCoin === "heads" ? "Heads" : "Tails",
                )}
              >
                {L(lang, lastCoin === "heads" ? "وجه" : "ظهر", lastCoin === "heads" ? "H" : "T")}
              </span>
              <span className="text-sm font-bold text-dim">
                {L(lang, `آخر رمية: ${lastCoin === "heads" ? "وجه" : "ظهر"} · المجموع ${fmtNum(lang, coinTotal)} رمية`, `Last flip: ${lastCoin} · ${coinTotal} flips in total`)}
              </span>
            </>
          ) : (
            <span className="flex items-center gap-2 text-sm font-bold text-dim">
              <Coins className="h-6 w-6 text-accent" />
              {L(lang, "ارمِ العملة لتبدأ التجربة", "Flip the coin to start")}
            </span>
          )
        ) : lastDice.length > 0 ? (
          <>
            {lastDice.map((v, i) => (
              <DieFace key={i} lang={lang} value={v} />
            ))}
            <span className="text-sm font-bold text-dim">
              {mode === "two"
                ? L(lang, `المجموع ${fmtNum(lang, (lastDice[0] ?? 0) + (lastDice[1] ?? 0))} · ${fmtNum(lang, sumTotal)} رمية`, `Sum ${(lastDice[0] ?? 0) + (lastDice[1] ?? 0)} · ${sumTotal} rolls`)
                : L(lang, `${fmtNum(lang, dieTotal)} رمية حتى الآن`, `${dieTotal} rolls so far`)}
            </span>
          </>
        ) : (
          <span className="flex items-center gap-2 text-sm font-bold text-dim">
            <Dices className="h-6 w-6 text-accent" />
            {L(lang, "ارمِ النرد لتبدأ التجربة", "Roll the dice to start")}
          </span>
        )}
      </div>

      <RunButtons
        lang={lang}
        sizes={[1, 10, 100, 1000]}
        onRun={run}
        verbAr={mode === "coin" ? "ارمِ" : "ارمِ"}
        verbEn={mode === "coin" ? "Flip" : "Roll"}
      />
      <button
        type="button"
        onClick={reset}
        className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-bg px-4 font-display text-sm font-bold text-ink"
      >
        <RotateCcw className="h-4 w-4" />
        {L(lang, "تصفير عدّادات هذه التجربة", "Reset this experiment's counters")}
      </button>

      <div className="mt-4 flex flex-col gap-2">
        {mode === "coin" && (
          <>
            <FrequencyBar lang={lang} label={L(lang, "وجه", "Heads")} count={coin.heads} total={coinTotal} theoretical={0.5} scaleMax={1} />
            <FrequencyBar lang={lang} label={L(lang, "ظهر", "Tails")} count={coin.tails} total={coinTotal} theoretical={0.5} scaleMax={1} />
          </>
        )}
        {mode === "die" &&
          die.map((count, i) => (
            <FrequencyBar
              key={i}
              lang={lang}
              label={L(lang, `وجه ${fmtNum(lang, i + 1)}`, `Face ${i + 1}`)}
              count={count}
              total={dieTotal}
              theoretical={1 / 6}
              scaleMax={0.4}
            />
          ))}
        {mode === "two" &&
          TWO_DICE_SUMS.map((row, i) => (
            <FrequencyBar
              key={row.sum}
              lang={lang}
              label={L(lang, `مجموع ${fmtNum(lang, row.sum)}`, `Sum ${row.sum}`)}
              count={sums[i] ?? 0}
              total={sumTotal}
              theoretical={row.probability}
              scaleMax={0.25}
              highlight={row.sum === 7}
            />
          ))}
      </div>

      <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        {mode === "two"
          ? L(
              lang,
              "مجموع ٢ له طريقة واحدة فقط (١+١) ومجموع ١٢ طريقة واحدة (٦+٦)، أما ٧ فله ٦ طرق — لذلك شريطه الأطول نظريًا وعمليًا.",
              "A sum of 2 has only one way (1+1) and 12 has one way (6+6), while 7 has six ways — so its bar is the longest in theory and in practice.",
            )
          : L(
              lang,
              "بعد رميات قليلة قد تبتعد النسبة كثيرًا عن النظرية؛ كلما زادت الرميات اقتربت منها عادة — وهذا هو قانون الأعداد الكبيرة في المحطة التالية.",
              "After a few trials the percentage can sit far from theory; as trials grow it usually moves closer — that is the law of large numbers, next station.",
            )}
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 2 — law of large numbers.
// ------------------------------------------------------------------
type LlnKind = "heads" | "six";

function LargeNumbersStation({
  lang,
  onTrials,
}: {
  lang: Lang;
  onTrials: (total: number) => void;
}) {
  const [kind, setKind] = useState<LlnKind>("heads");
  const [points, setPoints] = useState<FrequencyPoint[]>([]);
  const probability = kind === "heads" ? 0.5 : 1 / 6;
  const last = points[points.length - 1];
  const total = last?.trials ?? 0;
  const successes = last?.successes ?? 0;
  const frequency = last?.frequency ?? 0;

  const changeKind = (next: LlnKind) => {
    setKind(next);
    setPoints([]);
  };

  const add = (batch: number) => {
    const added = appendBernoulliTrials(probability, total, successes, batch);
    const merged = [...points, ...added];
    setPoints(merged);
    const newTotal = merged[merged.length - 1]?.trials ?? 0;
    onTrials(newTotal);
  };

  // Chart geometry: x is log-scaled so the wild early swings and the
  // calm later stretch are both visible on one curve.
  const W = 320;
  const H = 170;
  const padL = 46;
  const padR = 10;
  const padT = 12;
  const padB = 26;
  const yMax = kind === "heads" ? 1 : 0.5;
  const xMax = Math.max(1000, total);
  const xOf = (trials: number) =>
    padL + (Math.log10(Math.max(1, trials)) / Math.log10(xMax)) * (W - padL - padR);
  const yOf = (freq: number) =>
    padT + (1 - Math.min(yMax, Math.max(0, freq)) / yMax) * (H - padT - padB);
  const line = points.map((p) => `${xOf(p.trials).toFixed(1)},${yOf(p.frequency).toFixed(1)}`).join(" ");

  return (
    <StationShell
      icon={<BarChart3 className="h-5 w-5" />}
      title={L(lang, "قانون الأعداد الكبيرة", "The Law of Large Numbers")}
    >
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "كلما كررت التجربة أكثر، اقترب التكرار النسبي من الاحتمال النظري عادة. لاحظ أن المنحنى يهتز بعنف في البداية ثم يهدأ — من غير أن «يعوّض» الماضي: كل رمية جديدة مستقلة تمامًا.",
          "The more you repeat an experiment, the closer the relative frequency usually moves to the theoretical probability. Notice the curve swinging wildly at first, then calming down — without ever “compensating” for the past: every new trial is independent.",
        )}
      </p>

      <ChoiceRow
        value={kind}
        onChange={changeKind}
        ariaLabel={L(lang, "حدث قانون الأعداد الكبيرة", "Law-of-large-numbers event")}
        options={[
          { id: "heads", label: L(lang, "وجه العملة (٥٠٪)", "Coin heads (50%)") },
          { id: "six", label: L(lang, "ستة النرد (١ من ٦)", "Die six (1 in 6)") },
        ]}
      />

      <div className="mt-3 rounded-2xl border border-line bg-bg p-2">
        {points.length === 0 ? (
          <p className="flex min-h-36 items-center justify-center px-3 text-center text-sm font-bold text-dim">
            {L(lang, "أضف محاولات لترسم منحنى التكرار النسبي", "Add trials to draw the relative-frequency curve")}
          </p>
        ) : (
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full"
            role="img"
            aria-label={L(
              lang,
              `منحنى التكرار النسبي بعد ${fmtNum(lang, total)} محاولة: ${fmtPct(lang, frequency)} مقابل النظري ${fmtPct(lang, probability)}`,
              `Relative-frequency curve after ${total} trials: ${fmtPct(lang, frequency)} against theory ${fmtPct(lang, probability)}`,
            )}
          >
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const y = padT + (1 - f) * (H - padT - padB);
              return (
                <g key={f}>
                  <line x1={padL} x2={W - padR} y1={y} y2={y} stroke="var(--border)" strokeWidth="1" />
                  <text x={padL - 4} y={y + 3} textAnchor="end" fontSize="9" fill="var(--dim)">
                    {fmtStr(lang, `${Math.round(f * yMax * 100)}%`)}
                  </text>
                </g>
              );
            })}
            <line
              x1={padL}
              x2={W - padR}
              y1={yOf(probability)}
              y2={yOf(probability)}
              stroke="var(--gold)"
              strokeWidth="2"
              strokeDasharray="5 4"
            />
            <text x={W - padR} y={yOf(probability) - 4} textAnchor="end" fontSize="9" fontWeight="700" fill="var(--gold)">
              {L(lang, `النظري ${fmtPct(lang, probability)}`, `Theory ${fmtPct(lang, probability)}`)}
            </text>
            <polyline points={line} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" />
            {last && <circle cx={xOf(last.trials)} cy={yOf(last.frequency)} r="4" fill="var(--accent)" />}
            {[1, 10, 100, 1000, 10000].filter((v) => v <= xMax).map((v) => (
              <text key={v} x={xOf(v)} y={H - 8} textAnchor="middle" fontSize="9" fill="var(--dim)">
                {fmtNum(lang, v)}
              </text>
            ))}
          </svg>
        )}
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="font-display text-base font-black text-ink">{fmtNum(lang, total)}</p>
          <p className="text-xs font-bold text-dim">{L(lang, "محاولة", "Trials")}</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="font-display text-base font-black text-ink">
            {total ? fmtPct(lang, frequency) : "—"}
          </p>
          <p className="text-xs font-bold text-dim">{L(lang, "التكرار المشاهد", "Observed")}</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="font-display text-base font-black text-ink">
            {total ? `${fmtPoints(lang, (frequency - probability) * 100)}${L(lang, " نقطة", " pts")}` : "—"}
          </p>
          <p className="text-xs font-bold text-dim">{L(lang, "البعد عن النظرية", "Gap from theory")}</p>
        </div>
      </div>

      <RunButtons lang={lang} sizes={[10, 100, 1000, 10000]} onRun={add} verbAr="أضف" verbEn="Add" />
      <button
        type="button"
        onClick={() => setPoints([])}
        className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-bg px-4 font-display text-sm font-bold text-ink"
      >
        <RotateCcw className="h-4 w-4" />
        {L(lang, "ابدأ منحنى جديدًا", "Start a new curve")}
      </button>

      <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        {L(
          lang,
          "لو ظهر الوجه ٨ مرات من أول ١٠ رميات، فالعملة لا «تدين» لك بظهور لاحقًا؛ النسبة تقترب من ٥٠٪ لأن الرميات الجديدة الكثيرة تُغرق أثر البداية، لا لأن الحظ يصحح نفسه.",
          "If heads appears 8 times in the first 10 flips, the coin does not “owe” you tails later; the percentage nears 50% because many new flips swamp the early streak, not because luck corrects itself.",
        )}
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 3 — Monty Hall.
// ------------------------------------------------------------------
function MontyHallStation({
  lang,
  onPlayed,
  onSimulated,
}: {
  lang: Lang;
  onPlayed: (switched: boolean) => void;
  onSimulated: (trials: number) => void;
}) {
  const [game, setGame] = useState<MontyHallGame | null>(null);
  const [finalPick, setFinalPick] = useState<number | null>(null);
  const [score, setScore] = useState({ stayGames: 0, stayWins: 0, switchGames: 0, switchWins: 0 });
  const [sim, setSim] = useState<MontyHallSimulation | null>(null);

  const pickDoor = (door: number) => {
    if (game) return;
    setGame(playMontyHall(door));
    setFinalPick(null);
  };

  const decide = (switched: boolean) => {
    if (!game || finalPick !== null) return;
    const door = switched ? game.switchDoor : game.firstPick;
    const won = door === game.prizeDoor;
    setFinalPick(door);
    setScore((s) =>
      switched
        ? { ...s, switchGames: s.switchGames + 1, switchWins: s.switchWins + (won ? 1 : 0) }
        : { ...s, stayGames: s.stayGames + 1, stayWins: s.stayWins + (won ? 1 : 0) },
    );
    onPlayed(switched);
  };

  const again = () => {
    setGame(null);
    setFinalPick(null);
  };

  const runSim = (n: number) => {
    setSim(simulateMontyHall(n));
    onSimulated(n);
  };

  const doorLabel = (door: number) => {
    if (!game) return L(lang, `باب ${fmtNum(lang, door + 1)}`, `Door ${door + 1}`);
    if (finalPick !== null) {
      return door === game.prizeDoor
        ? L(lang, "الجائزة", "Prize")
        : L(lang, "عنزة", "Goat");
    }
    if (door === game.hostOpened) return L(lang, "فتحه المذيع: عنزة", "Host opened: goat");
    if (door === game.firstPick) return L(lang, "اختيارك الأول", "Your first pick");
    return L(lang, "الباب الآخر", "The other door");
  };

  return (
    <StationShell
      icon={<DoorClosed className="h-5 w-5" />}
      title={L(lang, "مفارقة مونت هول", "The Monty Hall Paradox")}
    >
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "ثلاثة أبواب: خلف واحد جائزة وخلف الآخرين عنزتان. اختر بابًا، وسيفتح المذيع — الذي يعرف مكان الجائزة — بابًا آخر فيه عنزة. هل تثبت على اختيارك أم تبدّل؟",
          "Three doors: a prize behind one, goats behind the other two. Pick a door, and the host — who knows where the prize is — opens another door revealing a goat. Stay or switch?",
        )}
      </p>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {[0, 1, 2].map((door) => {
          const opened = game !== null && (door === game.hostOpened || finalPick !== null);
          const isPrize = finalPick !== null && game !== null && door === game.prizeDoor;
          const isFinal = finalPick === door;
          return (
            <button
              key={door}
              type="button"
              onClick={() => pickDoor(door)}
              disabled={game !== null}
              aria-label={L(lang, `اختر الباب ${fmtNum(lang, door + 1)}`, `Pick door ${door + 1}`)}
              className="flex min-h-32 flex-col items-center justify-center gap-1 rounded-3xl border-2 px-2 py-3 font-display font-bold text-ink disabled:opacity-100"
              style={{
                borderColor: isFinal
                  ? isPrize
                    ? "var(--good)"
                    : "var(--bad)"
                  : game && door === game.firstPick
                    ? "var(--accent)"
                    : "var(--border)",
                background: isPrize
                  ? "var(--gold-soft)"
                  : opened
                    ? "var(--surface-2)"
                    : "var(--accent-soft)",
              }}
            >
              {opened ? (
                <DoorOpen className="h-10 w-10 text-accent" />
              ) : (
                <DoorClosed className="h-10 w-10 text-accent" />
              )}
              <span className="text-base font-black">{fmtNum(lang, door + 1)}</span>
              <span className="text-xs leading-snug text-dim">{doorLabel(door)}</span>
              {isPrize && <Trophy className="h-5 w-5" style={{ color: "var(--gold)" }} />}
            </button>
          );
        })}
      </div>

      {!game && (
        <p className="mt-3 text-center text-sm font-bold text-dim" role="status">
          {L(lang, "اضغط بابًا لتبدأ اللعبة", "Tap a door to start the game")}
        </p>
      )}

      {game && finalPick === null && (
        <div className="pop-in mt-3">
          <p className="text-center text-sm font-bold text-ink" role="status">
            {L(
              lang,
              `فتح المذيع الباب ${fmtNum(lang, game.hostOpened + 1)} وفيه عنزة. تثبت على الباب ${fmtNum(lang, game.firstPick + 1)} أم تبدّل إلى الباب ${fmtNum(lang, game.switchDoor + 1)}؟`,
              `The host opened door ${game.hostOpened + 1} — a goat. Stay with door ${game.firstPick + 1} or switch to door ${game.switchDoor + 1}?`,
            )}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => decide(false)}
              className="min-h-12 rounded-2xl border-2 border-line bg-bg px-3 font-display font-bold text-ink"
            >
              {L(lang, "أثبت على اختياري", "Stay with my pick")}
            </button>
            <button
              type="button"
              onClick={() => decide(true)}
              className="min-h-12 rounded-2xl bg-accent px-3 font-display font-bold text-white"
            >
              {L(lang, "أبدّل الباب", "Switch doors")}
            </button>
          </div>
        </div>
      )}

      {game && finalPick !== null && (
        <div className="pop-in mt-3 text-center">
          <p className="font-display text-base font-black text-ink" role="status">
            {finalPick === game.prizeDoor
              ? L(lang, "كسبت الجائزة!", "You won the prize!")
              : L(lang, "طلعت عنزة — الجائزة كانت خلف الباب الآخر.", "A goat — the prize was behind the other door.")}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-dim">
            {L(
              lang,
              "اختيارك الأول يصيب الجائزة باحتمال ١ من ٣ فقط؛ وفي الثلثين الباقيين يكون التبديل هو الفائز، لأن المذيع لا يفتح باب الجائزة أبدًا.",
              "Your first pick hits the prize with probability only 1 in 3; in the other two-thirds switching wins, because the host never opens the prize door.",
            )}
          </p>
          <button
            type="button"
            onClick={again}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white"
          >
            <RotateCcw className="h-5 w-5" />
            {L(lang, "العب مرة أخرى", "Play again")}
          </button>
        </div>
      )}

      {(score.stayGames > 0 || score.switchGames > 0) && (
        <p className="mt-3 text-center text-sm font-bold text-dim">
          {L(
            lang,
            `نتيجتك: الثبات ${fmtNum(lang, score.stayWins)}/${fmtNum(lang, score.stayGames)} · التبديل ${fmtNum(lang, score.switchWins)}/${fmtNum(lang, score.switchGames)}`,
            `Your record: stay ${score.stayWins}/${score.stayGames} · switch ${score.switchWins}/${score.switchGames}`,
          )}
        </p>
      )}

      <div className="mt-4 rounded-2xl border border-line bg-bg p-3">
        <p className="font-display text-sm font-bold text-ink">
          {L(lang, "حاكِ آلاف الألعاب دفعة واحدة", "Simulate many games at once")}
        </p>
        <RunButtons lang={lang} sizes={[30, 100, 300, 1000]} onRun={runSim} verbAr="حاكِ" verbEn="Simulate" />
        {sim && (
          <div className="pop-in mt-3 flex flex-col gap-2">
            <FrequencyBar
              lang={lang}
              label={L(lang, "الثبات", "Stay")}
              count={sim.stayWins}
              total={sim.trials}
              theoretical={1 / 3}
              scaleMax={1}
            />
            <FrequencyBar
              lang={lang}
              label={L(lang, "التبديل", "Switch")}
              count={sim.switchWins}
              total={sim.trials}
              theoretical={2 / 3}
              scaleMax={1}
              highlight
            />
            <p className="text-xs leading-relaxed text-dim">
              {L(
                lang,
                `في ${fmtNum(lang, sim.trials)} لعبة: الثبات كسب ${fmtPct(lang, sim.stayRate)} والتبديل كسب ${fmtPct(lang, sim.switchRate)} — قريبًا من الثلث والثلثين كما تقول النظرية.`,
                `In ${sim.trials} games: staying won ${fmtPct(lang, sim.stayRate)} and switching won ${fmtPct(lang, sim.switchRate)} — near one-third and two-thirds, as theory says.`,
              )}
            </p>
          </div>
        )}
      </div>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 4 — biased samples.
// ------------------------------------------------------------------
const SAMPLE_METHODS: { id: SampleMethod; ar: string; en: string; descAr: string; descEn: string }[] = [
  {
    id: "random",
    ar: "عينة عشوائية من المدرسة كلها",
    en: "Random sample of the whole school",
    descAr: "كل طالب له فرصة متساوية تقريبًا في الاختيار.",
    descEn: "Every student has roughly an equal chance of being chosen.",
  },
  {
    id: "sports",
    ar: "فريق الرياضة فقط",
    en: "Sports team only",
    descAr: "تسأل طلاب النادي الرياضي وحدهم عن فسحة أطول للعب.",
    descEn: "You ask only sports-club students about a longer break for play.",
  },
  {
    id: "library",
    ar: "رواد المكتبة فقط",
    en: "Library regulars only",
    descAr: "تسأل رواد المكتبة وحدهم، وكثير منهم يفضل وقتًا أطول للقراءة.",
    descEn: "You ask only library regulars, many of whom prefer more reading time.",
  },
];

function BiasedSamplesStation({
  lang,
  onSample,
}: {
  lang: Lang;
  onSample: (method: SampleMethod) => void;
}) {
  const [method, setMethod] = useState<SampleMethod>("random");
  const [size, setSize] = useState("100");
  const [result, setResult] = useState<SurveySample | null>(null);
  const [history, setHistory] = useState<
    Record<SampleMethod, { runs: number; estimateSum: number }>
  >({
    random: { runs: 0, estimateSum: 0 },
    sports: { runs: 0, estimateSum: 0 },
    library: { runs: 0, estimateSum: 0 },
  });

  const draw = () => {
    const n = Number(size);
    const sample = drawSurveySample(method, n);
    setResult(sample);
    setHistory((h) => ({
      ...h,
      [method]: {
        runs: h[method].runs + 1,
        estimateSum: h[method].estimateSum + sample.estimate,
      },
    }));
    if (n >= 100) onSample(method);
  };

  const groupLabel = (id: string) =>
    id === "sports"
      ? L(lang, "النادي الرياضي", "Sports club")
      : id === "library"
        ? L(lang, "رواد المكتبة", "Library regulars")
        : L(lang, "باقي الطلاب", "Everyone else");

  return (
    <StationShell
      icon={<Users className="h-5 w-5" />}
      title={L(lang, "العينات المتحيزة", "Biased Samples")}
    >
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "مدرسة فيها ١٠٠٠ طالب، ونريد معرفة نسبة المؤيدين لفسحة أطول. الحقيقة الكاملة معروفة هنا للتجربة: التأييد الحقيقي ٥٢٪. جرّب طرق سحب مختلفة وشاهد أيها يقدّر الحقيقة وأيها يضلّلك بثقة.",
          "A school has 1,000 students, and we want the share supporting a longer break. For this experiment the full truth is known: real support is 52%. Try different sampling methods and see which estimates the truth and which confidently misleads you.",
        )}
      </p>

      <div className="mt-3 flex flex-col gap-2 rounded-2xl border border-line bg-bg p-3">
        {SCHOOL_GROUPS.map((g) => (
          <div key={g.id} className="flex items-center gap-2">
            <span className="w-28 shrink-0 text-sm font-bold text-ink">{groupLabel(g.id)}</span>
            <div className="relative h-4 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
              <div
                className="h-4 rounded-full"
                style={{ width: `${g.supportRate * 100}%`, background: "var(--accent)" }}
              />
            </div>
            <span className="w-28 shrink-0 text-end text-xs font-bold text-dim">
              {L(
                lang,
                `${fmtNum(lang, g.students)} طالب · ${fmtPct(lang, g.supportRate, 0)}`,
                `${g.students} students · ${fmtPct(lang, g.supportRate, 0)}`,
              )}
            </span>
          </div>
        ))}
        <p className="text-xs font-bold text-dim">
          {L(
            lang,
            `الحقيقة الكاملة: ${fmtPct(lang, TRUE_SUPPORT_RATE, 0)} من المدرسة كلها تؤيد فسحة أطول.`,
            `The full truth: ${fmtPct(lang, TRUE_SUPPORT_RATE, 0)} of the whole school supports a longer break.`,
          )}
        </p>
      </div>

      <ChoiceRow
        value={method}
        onChange={setMethod}
        ariaLabel={L(lang, "طريقة سحب العينة", "Sampling method")}
        options={SAMPLE_METHODS.map((m) => ({ id: m.id, label: L(lang, m.ar, m.en) }))}
      />
      <p className="mt-2 text-xs leading-relaxed text-dim">
        {(() => {
          const m = SAMPLE_METHODS.find((x) => x.id === method);
          return m ? L(lang, m.descAr, m.descEn) : "";
        })()}
      </p>

      <ChoiceRow
        value={size}
        onChange={setSize}
        ariaLabel={L(lang, "حجم العينة", "Sample size")}
        options={[
          { id: "20", label: L(lang, "٢٠ طالبًا", "20 students") },
          { id: "100", label: L(lang, "١٠٠ طالب", "100 students") },
          { id: "500", label: L(lang, "٥٠٠ طالب", "500 students") },
        ]}
      />

      <button
        type="button"
        onClick={draw}
        className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white"
      >
        <Users className="h-5 w-5" />
        {L(lang, "اسحب العينة واسألهم", "Draw the sample and ask them")}
      </button>

      {result && (
        <div className="pop-in mt-3 rounded-2xl border border-line bg-bg p-3">
          <div className="flex flex-col gap-2">
            <FrequencyBar
              lang={lang}
              label={L(lang, "تقدير العينة", "Sample estimate")}
              count={result.supporters}
              total={result.sampleSize}
              theoretical={TRUE_SUPPORT_RATE}
              scaleMax={1}
              highlight={result.method !== "random"}
            />
          </div>
          <p className="mt-2 text-sm leading-relaxed text-ink" role="status">
            {L(
              lang,
              `العينة قدّرت التأييد بـ${fmtPct(lang, result.estimate)}، والحقيقة ${fmtPct(lang, TRUE_SUPPORT_RATE, 0)} — الخطأ ${fmtPoints(lang, result.errorPoints)} نقطة مئوية.`,
              `The sample estimated support at ${fmtPct(lang, result.estimate)}; the truth is ${fmtPct(lang, TRUE_SUPPORT_RATE, 0)} — an error of ${fmtPoints(lang, result.errorPoints)} percentage points.`,
            )}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-dim">
            {result.method === "random"
              ? L(
                  lang,
                  "العينة العشوائية تخطئ قليلًا بالصدفة، ويقل خطؤها عادة كلما كبرت — لأنها تمثل المدرسة كلها.",
                  "A random sample misses a little by chance, and its error usually shrinks as it grows — because it represents the whole school.",
                )
              : L(
                  lang,
                  "هذه العينة متحيزة: حتى لو سألت ٥٠٠ طالب منها ستبقى النتيجة بعيدة عن الحقيقة. العينة الكبيرة المتحيزة دقيقة في قياس المجموعة الخاطئة!",
                  "This sample is biased: even asking 500 of them stays far from the truth. A large biased sample measures the wrong group very precisely!",
                )}
          </p>
        </div>
      )}

      {(history.random.runs > 0 || history.sports.runs > 0 || history.library.runs > 0) && (
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          {SAMPLE_METHODS.map((m) => {
            const h = history[m.id];
            return (
              <div key={m.id} className="rounded-2xl border border-line bg-bg px-2 py-2">
                <p className="font-display text-base font-black text-ink">
                  {h.runs ? fmtPct(lang, h.estimateSum / h.runs) : "—"}
                </p>
                <p className="text-xs font-bold leading-snug text-dim">
                  {L(lang, m.ar, m.en)}
                  {h.runs ? ` · ${fmtNum(lang, h.runs)}×` : ""}
                </p>
              </div>
            );
          })}
        </div>
      )}

      <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
        <Scale className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        {L(
          lang,
          "قبل أن تصدق أي استطلاع اسأل: من سُئل؟ وكيف اختيروا؟ عينة ممثلة صغيرة أصدق من عينة ضخمة من مجموعة واحدة متحيزة.",
          "Before believing any poll ask: who was asked, and how were they chosen? A small representative sample beats a huge sample from one biased group.",
        )}
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS: { ar: string; en: string; bodyAr: string; bodyEn: string }[] = [
  {
    ar: "الاحتمال رقم بين صفر وواحد",
    en: "Probability is a number from 0 to 1",
    bodyAr: "صفر يعني مستحيلًا، وواحد يعني مؤكدًا، و٠٫٥ يعني فرصة متساوية كوجه العملة. وبالنسبة المئوية: من ٠٪ إلى ١٠٠٪. احتمال الحدث = عدد النتائج المطلوبة ÷ عدد كل النتائج المتساوية الفرصة.",
    bodyEn: "Zero means impossible, one means certain, and 0.5 means an even chance like coin heads. As a percentage: 0% to 100%. An event's probability is favourable outcomes divided by all equally likely outcomes.",
  },
  {
    ar: "فضاء العينة وعدّ الطرق",
    en: "Sample space and counting ways",
    bodyAr: "فضاء العينة هو كل النتائج الممكنة. لنردين ٣٦ نتيجة مرتبة (٦×٦)، ومجموع ٧ يتحقق بست طرق، فاحتماله ٦÷٣٦ = ١÷٦. عدّ الطرق بدقة هو قلب حساب الاحتمالات.",
    bodyEn: "The sample space is every possible outcome. Two dice have 36 ordered outcomes (6×6), and a sum of 7 happens six ways, so its probability is 6/36 = 1/6. Counting ways carefully is the heart of probability.",
  },
  {
    ar: "الأحداث المستقلة ومغالطة المقامر",
    en: "Independent events and the gambler's fallacy",
    bodyAr: "رميات العملة مستقلة: بعد خمسة أوجه متتالية يبقى احتمال الوجه في الرمية التالية ٥٠٪. الاعتقاد بأن الظهر «صار مستحقًا» هو مغالطة المقامر — العملة لا ذاكرة لها.",
    bodyEn: "Coin flips are independent: after five heads in a row, the next flip is still 50% heads. Believing tails is now “due” is the gambler's fallacy — the coin has no memory.",
  },
  {
    ar: "قانون الأعداد الكبيرة",
    en: "The law of large numbers",
    bodyAr: "مع تكرار التجربة مرات كثيرة يقترب التكرار النسبي من الاحتمال النظري عادة، لكنه لا يضمن نتيجة بعينها ولا يعوّض الانحرافات القديمة؛ الرميات الجديدة الكثيرة تخفف أثر البداية فقط.",
    bodyEn: "With many repetitions the relative frequency usually approaches the theoretical probability, but it guarantees no single outcome and never compensates for early deviations; many new trials merely dilute the early effect.",
  },
  {
    ar: "الاحتمال الشرطي ومونت هول",
    en: "Conditional probability and Monty Hall",
    bodyAr: "المعلومة الجديدة تغيّر الاحتمالات. في مونت هول يعرف المذيع مكان الجائزة ولا يفتح بابها أبدًا، ففتحه لباب عنزة ينقل احتمال الثلثين إلى الباب الباقي — لذلك التبديل يكسب ضعف الثبات.",
    bodyEn: "New information changes probabilities. In Monty Hall the host knows the prize and never opens its door, so revealing a goat transfers the two-thirds probability to the remaining door — switching wins twice as often as staying.",
  },
  {
    ar: "العينة الممثلة والتحيز",
    en: "Representative samples and bias",
    bodyAr: "العينة الجيدة تمثل المجتمع كله، وأفضلها العشوائية. العينة المتحيزة — كسؤال فريق الرياضة وحده عن الرياضة — تعطي نتيجة مضللة مهما كبرت، لأن المشكلة في من اخترتهم لا في عددهم.",
    bodyEn: "A good sample represents the whole population, ideally chosen at random. A biased sample — asking only the sports team about sport — misleads however large it grows, because the problem is who you chose, not how many.",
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
  const add = (
    textAr: string,
    textEn: string,
    right: QuizOption,
    wrongs: QuizOption[],
  ) => {
    const { options, answer } = withAnswer(right, wrongs);
    qs.push({ textAr, textEn, options, answer });
  };

  add(
    "ما احتمال ظهور وجه عند رمي عملة عادلة مرة واحدة؟",
    "What is the probability of heads on one flip of a fair coin?",
    { ar: "١ من ٢ (٥٠٪)", en: "1 in 2 (50%)" },
    [
      { ar: "١ من ٦", en: "1 in 6" },
      { ar: "مؤكد ١٠٠٪", en: "Certain, 100%" },
      { ar: "مستحيل صفر٪", en: "Impossible, 0%" },
    ],
  );
  add(
    "ما احتمال ظهور عدد زوجي عند رمي نرد عادل؟",
    "What is the probability of an even number on a fair die?",
    { ar: "٣ من ٦ = ٥٠٪", en: "3 in 6 = 50%" },
    [
      { ar: "٢ من ٦", en: "2 in 6" },
      { ar: "١ من ٦", en: "1 in 6" },
      { ar: "٦ من ٦", en: "6 in 6" },
    ],
  );
  add(
    "عند رمي نردين، لماذا مجموع ٧ هو الأكثر احتمالًا؟",
    "With two dice, why is a sum of 7 the most likely?",
    { ar: "لأنه يتحقق بـ٦ طرق من ٣٦", en: "It has 6 ways out of 36" },
    [
      { ar: "لأن النرد يحب الرقم ٧", en: "Dice prefer the number 7" },
      { ar: "لأنه أكبر مجموع ممكن", en: "It is the largest possible sum" },
      { ar: "لأنه يتحقق بطريقة واحدة", en: "It has only one way" },
    ],
  );
  add(
    "ظهر وجه العملة خمس مرات متتالية. ما احتمال الوجه في الرمية التالية؟",
    "A coin landed heads five times in a row. What is the chance of heads next?",
    { ar: "يبقى ٥٠٪، فالرميات مستقلة", en: "Still 50% — flips are independent" },
    [
      { ar: "أقل من ٥٠٪ لأن الظهر صار مستحقًا", en: "Under 50% because tails is due" },
      { ar: "أكثر من ٥٠٪ لأن العملة ساخنة", en: "Over 50% because the coin is hot" },
      { ar: "صفر، لا يمكن أن يتكرر", en: "Zero — it cannot repeat" },
    ],
  );
  add(
    "ماذا يقول قانون الأعداد الكبيرة؟",
    "What does the law of large numbers say?",
    {
      ar: "التكرار النسبي يقترب من الاحتمال النظري مع كثرة المحاولات",
      en: "Relative frequency approaches the theoretical probability over many trials",
    },
    [
      { ar: "كل نتيجة تظهر عددًا متساويًا تمامًا دائمًا", en: "Every outcome appears exactly equally, always" },
      { ar: "الحظ يعوّض الخسائر السابقة حتمًا", en: "Luck always compensates for past losses" },
      { ar: "المحاولات القليلة أدق من الكثيرة", en: "Few trials are more accurate than many" },
    ],
  );
  add(
    "في مونت هول، بعد أن يفتح المذيع بابًا فيه عنزة، ما أفضل قرار؟",
    "In Monty Hall, after the host opens a goat door, what is the best move?",
    { ar: "التبديل، فيكسب باحتمال الثلثين", en: "Switch — it wins with probability two-thirds" },
    [
      { ar: "الثبات، فيكسب باحتمال الثلثين", en: "Stay — it wins with probability two-thirds" },
      { ar: "لا فرق، الاحتمال متساوٍ تمامًا", en: "No difference — the chances are exactly equal" },
      { ar: "التبديل يكسب دائمًا ١٠٠٪", en: "Switching always wins, 100%" },
    ],
  );
  add(
    "سألتَ فريق كرة القدم وحده: هل تريدون حصة رياضة أطول؟ ما المشكلة؟",
    "You ask only the football team: do you want a longer PE lesson? What is the problem?",
    { ar: "العينة متحيزة ولا تمثل المدرسة", en: "The sample is biased and does not represent the school" },
    [
      { ar: "العينة كبيرة أكثر من اللازم", en: "The sample is too large" },
      { ar: "السؤال يحتاج إجابة بنعم أو لا", en: "The question needs a yes/no answer" },
      { ar: "لا مشكلة إطلاقًا", en: "There is no problem at all" },
    ],
  );
  add(
    "إذا كان احتمال المطر غدًا ٣٠٪، فما احتمال ألا تمطر؟",
    "If the chance of rain tomorrow is 30%, what is the chance it does not rain?",
    { ar: "٧٠٪", en: "70%" },
    [
      { ar: "٣٠٪", en: "30%" },
      { ar: "٥٠٪", en: "50%" },
      { ar: "١٠٠٪", en: "100%" },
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
        token: token ?? "",
        kind: "probability",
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
              "٨ أسئلة عن العملات والنرد وقانون الأعداد الكبيرة ومونت هول والعينات المتحيزة — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on coins, dice, the law of large numbers, Monty Hall and biased samples — every correct answer earns 2 real account points.",
            )}
          </p>
          <button
            type="button"
            onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white"
          >
            <Percent className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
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
export function ProbabilityLabScreen({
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
  const [store, setStore] = useState<ProbabilityStore>(() => loadStore());

  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, []);

  const update = (fn: (s: ProbabilityStore) => ProbabilityStore) => {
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
          <Dices className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "مختبر الاحتمالات", "Probability Lab")}</span>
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
              "الاحتمالات تحكم العملات والنرد والاستطلاعات وحتى قرارات الألعاب التلفزيونية. ارمِ وجرّب وحاكِ بنفسك: من قانون الأعداد الكبيرة إلى مفارقة مونت هول والعينات المتحيزة، واكسب شارة «خبير الاحتمالات».",
              "Probability governs coins, dice, polls and even game-show decisions. Flip, roll and simulate yourself: from the law of large numbers to the Monty Hall paradox and biased samples, and earn the “Probability Expert” badge.",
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
                "شارة «خبير الاحتمالات» — خلّصت التحديات الستة كلها!",
                "The “Probability Expert” badge — you finished all six challenges!",
              )}
            </p>
          )}
        </section>

        <ExperimentsStation
          lang={lang}
          onTrials={(kind, n) =>
            update((s) =>
              kind === "coin"
                ? { ...s, coinTrials: s.coinTrials + n }
                : { ...s, diceTrials: s.diceTrials + n },
            )
          }
        />
        <LargeNumbersStation
          lang={lang}
          onTrials={(total) =>
            update((s) => ({ ...s, llnTrials: Math.max(s.llnTrials, total) }))
          }
        />
        <MontyHallStation
          lang={lang}
          onPlayed={(switched) =>
            update((s) => ({
              ...s,
              montyPlayed: true,
              montySwitched: s.montySwitched || switched,
            }))
          }
          onSimulated={(trials) =>
            update((s) => ({ ...s, montySimTrials: Math.max(s.montySimTrials, trials) }))
          }
        />
        <BiasedSamplesStation
          lang={lang}
          onSample={(method) =>
            update((s) =>
              s.sampleMethods.includes(method)
                ? s
                : { ...s, sampleMethods: [...s.sampleMethods, method] },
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
          <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            {L(
              lang,
              "احتمال ٩٠٪ لا يعني أن الحدث سيقع حتمًا؛ يعني أنه في تجارب كثيرة مشابهة يقع نحو ٩ مرات من كل ١٠. الاحتمال يصف المدى الطويل، لا يتنبأ بيقين عن مرة واحدة.",
              "A 90% probability does not mean the event must happen; it means that in many similar trials it happens about 9 times in 10. Probability describes the long run, not certainty about a single case.",
            )}
          </p>
        </section>
      </div>
    </main>
  );
}
