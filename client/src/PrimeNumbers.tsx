// مغامرة الأعداد الأولية — the prime numbers adventure.
// (Feature #14 of the fourteen newly chosen features, 2026-12-06.)
//
// Five stations around one idea — some numbers can only be divided
// by 1 and themselves, and every other number is built from them:
//
//   • The Sieve of Eratosthenes, run by hand: a 1–100 grid where the
//     student steps through the ancient algorithm one prime at a
//     time — 2 crosses its multiples, then 3, then 5, then 7 — and
//     watches the 25 primes survive, exactly as Eratosthenes found
//     them over two thousand years ago. Each step explains WHY the
//     crossing starts at p×p and why primes up to 10 are enough for
//     a grid of 100.
//   • Prime-or-composite game: a 60-second classification race —
//     prime, composite, or "neither" (the number 1, the classic
//     trap) — over numbers that grow as the score grows, with the
//     factorisation shown after every miss so the race teaches.
//   • The factorisation tree: pick a composite number and split it
//     by choosing real factor pairs, branch by branch, until every
//     leaf is prime — then the tree reads out the prime
//     factorisation with exponents (72 = 2³ × 3²), and different
//     split choices prove the tree always ends at the same leaves.
//   • Six learn cards (what a prime is, why 1 is neither, the sieve
//     idea, the factor tree, twin primes & Goldbach, divisibility
//     tricks for 2, 3, 5, 7, 11).
//   • A final quiz of 8 generated questions.
//
// The game and the quiz pay real account points server-side through
// recordChallengeResult (kind "primes", 2 points per correct answer,
// the platform's usual rule). Progress — challenges, best game
// score, factored numbers, read cards, quiz best — persists on the
// device; finishing all six challenges earns the «صيّاد الأعداد
// الأولية» (Prime Hunter) badge.

import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Award, BookOpen, Check, ChevronLeft, ChevronRight, Eraser, Flag,
  Flame, GraduationCap, Leaf, Moon, Play, RotateCcw, Sparkles,
  Sun, Timer, TreePine, Trophy, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

const arDigits = (s: string) => s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = String(n);
  return lang === "ar" ? arDigits(s) : s;
};
const fmtStr = (lang: Lang, s: string) => (lang === "ar" ? arDigits(s) : s);

// ------------------------------------------------------------------
// Number theory — everything computed for real.
// ------------------------------------------------------------------
function isPrime(n: number): boolean {
  if (n < 2) return false;
  if (n % 2 === 0) return n === 2;
  for (let d = 3; d * d <= n; d += 2) if (n % d === 0) return false;
  return true;
}

function primeFactors(n: number): number[] {
  const out: number[] = [];
  let m = n;
  for (let d = 2; d * d <= m; d++) {
    while (m % d === 0) { out.push(d); m = Math.floor(m / d); }
  }
  if (m > 1) out.push(m);
  return out;
}

/** "72 = 2³ × 3²" style factorisation text (western digits; the
 *  caller localises them). */
function factorisationText(n: number): string {
  const f = primeFactors(n);
  const counts = new Map<number, number>();
  for (const p of f) counts.set(p, (counts.get(p) ?? 0) + 1);
  const sup = (e: number) => String(e).replace(/[0-9]/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(d)] ?? d);
  const parts = [...counts.entries()].map(([p, e]) => (e > 1 ? `${p}${sup(e)}` : `${p}`));
  return `${n} = ${parts.join(" × ")}`;
}

/** All factor pairs (a, b) with 2 ≤ a ≤ b and a×b = n. */
function factorPairs(n: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let a = 2; a * a <= n; a++) if (n % a === 0) out.push([a, n / a]);
  return out;
}

const PRIMES_TO_100 = Array.from({ length: 99 }, (_, i) => i + 2).filter(isPrime);
const SIEVE_STEPS = [2, 3, 5, 7];

// ------------------------------------------------------------------
// Persistent device store.
// ------------------------------------------------------------------
interface PrimeStore {
  sieveDone: boolean;
  gameBest: number;
  factored: number[]; // distinct numbers fully factored in the tree
  cardsRead: number[]; // learn-card indices opened
  quizBest: number; // best quiz score out of 8
}

const STORE_KEY = "emtehanak-primes-v1";
const EMPTY_STORE: PrimeStore = { sieveDone: false, gameBest: 0, factored: [], cardsRead: [], quizBest: 0 };

function loadStore(): PrimeStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const parsed = JSON.parse(raw) as Partial<PrimeStore>;
    return {
      sieveDone: parsed.sieveDone === true,
      gameBest: typeof parsed.gameBest === "number" ? parsed.gameBest : 0,
      factored: Array.isArray(parsed.factored) ? parsed.factored.filter((x): x is number => typeof x === "number") : [],
      cardsRead: Array.isArray(parsed.cardsRead) ? parsed.cardsRead.filter((x): x is number => typeof x === "number") : [],
      quizBest: typeof parsed.quizBest === "number" ? parsed.quizBest : 0,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: PrimeStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Challenges — derived from the store, never checked off by hand.
// ------------------------------------------------------------------
interface ChallengeDef { id: string; ar: string; en: string; done: (s: PrimeStore) => boolean; progress: (s: PrimeStore) => string }

const CHALLENGES: ChallengeDef[] = [
  {
    id: "sieve", ar: "خلّص الغربال لحد الآخر واكتشف الأعداد الأولية الـ٢٥ بنفسك", en: "Finish the sieve and discover all 25 primes yourself",
    done: (s) => s.sieveDone, progress: (s) => (s.sieveDone ? "1/1" : "0/1"),
  },
  {
    id: "game10", ar: "هات ١٠ إجابات صح في جولة واحدة من لعبة أوّلي أم مركّب", en: "Score 10 correct in one prime-or-composite round",
    done: (s) => s.gameBest >= 10, progress: (s) => `${Math.min(s.gameBest, 10)}/10`,
  },
  {
    id: "tree3", ar: "حلّل ٣ أعداد مختلفة بشجرة التحليل لحد الأوراق الأولية", en: "Factor 3 different numbers down to prime leaves in the tree",
    done: (s) => s.factored.length >= 3, progress: (s) => `${Math.min(s.factored.length, 3)}/3`,
  },
  {
    id: "treebig", ar: "حلّل عددًا من ٩٠ أو أكبر بشجرة التحليل", en: "Factor a number of 90 or more in the tree",
    done: (s) => s.factored.some((n) => n >= 90), progress: (s) => (s.factored.some((n) => n >= 90) ? "1/1" : "0/1"),
  },
  {
    id: "learn", ar: "اقرأ بطاقات التعلّم الست كلها", en: "Read all six learn cards",
    done: (s) => s.cardsRead.length >= 6, progress: (s) => `${Math.min(s.cardsRead.length, 6)}/6`,
  },
  {
    id: "quiz", ar: "هات ٦ من ٨ أو أكثر في الاختبار الختامي", en: "Score 6 of 8 or more in the final quiz",
    done: (s) => s.quizBest >= 6, progress: (s) => `${Math.min(s.quizBest, 8)}/8`,
  },
];

// ------------------------------------------------------------------
// Station 1 — the sieve, stepped by hand.
// ------------------------------------------------------------------
function SieveStation({ lang, onDone }: { lang: Lang; onDone: () => void }) {
  const [stepIdx, setStepIdx] = useState(0); // how many of SIEVE_STEPS are processed
  const [crossed, setCrossed] = useState<Set<number>>(new Set([1]));
  const [found, setFound] = useState<number[]>([]);
  const finished = stepIdx >= SIEVE_STEPS.length;

  const reset = () => { setStepIdx(0); setCrossed(new Set([1])); setFound([]); };

  const nextStep = () => {
    const p = SIEVE_STEPS[stepIdx];
    if (p === undefined) return;
    const next = new Set(crossed);
    for (let m = p * p; m <= 100; m += p) next.add(m);
    setCrossed(next);
    setStepIdx(stepIdx + 1);
    if (stepIdx + 1 >= SIEVE_STEPS.length) {
      const survivors = Array.from({ length: 99 }, (_, i) => i + 2).filter((n) => !next.has(n));
      setFound(survivors);
      onDone();
    }
  };

  const currentPrime = SIEVE_STEPS[stepIdx];

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Eraser className="h-5 w-5 text-accent" />
        {L(lang, "غربال إراتوستينس — خطوة بخطوة", "The Sieve of Eratosthenes — step by step")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, "من أكتر من ٢٠٠٠ سنة، العالم اليوناني إراتوستينس لقى طريقة ذكية: اكتب الأعداد من ١ لـ١٠٠، واشطب مضاعفات كل عدد أوّلي — اللي يفضل واقف في الآخر هي الأعداد الأولية نفسها. جرّبها بإيدك:",
          "Over 2,000 years ago the Greek scholar Eratosthenes found a clever way: write the numbers 1–100, cross out the multiples of each prime — whatever is still standing at the end IS the primes. Run it by hand:")}
      </p>

      <div className="mt-3 rounded-2xl p-3" style={{ background: "var(--accent-soft)" }} role="status">
        {finished ? (
          <p className="text-sm font-bold leading-relaxed text-ink">
            {L(lang, `خلص الغربال! الأعداد اللي فضلت واقفة هي الأولية: ${fmtNum(lang, found.length)} عدد أوّلي بين ١ و١٠٠. لاحظ إننا وقّفنا عند ٧: أي عدد مركّب لحد ١٠٠ لازم يكون له عامل أوّلي ≤ ١٠ (لأن ١٠×١٠ = ١٠٠)، فمضاعفات ٢ و٣ و٥ و٧ كفاية خالص.`,
              `The sieve is done! The numbers still standing are the primes: ${found.length} primes between 1 and 100. Notice we stopped at 7: every composite up to 100 must have a prime factor ≤ 10 (because 10×10 = 100), so the multiples of 2, 3, 5 and 7 are all it takes.`)}
          </p>
        ) : currentPrime !== undefined ? (
          <p className="text-sm font-bold leading-relaxed text-ink">
            {L(lang, `الخطوة الجاية: العدد ${fmtNum(lang, currentPrime)} أوّلي (أصغر عدد لسه واقف) — هنشطب مضاعفاته بدايةً من ${fmtNum(lang, currentPrime)}×${fmtNum(lang, currentPrime)} = ${fmtNum(lang, currentPrime * currentPrime)}، لأن المضاعفات الأصغر اتشطبت قبل كده بعوامل أصغر.`,
              `Next step: ${currentPrime} is prime (the smallest number still standing) — we cross out its multiples starting at ${currentPrime}×${currentPrime} = ${currentPrime * currentPrime}, because the smaller multiples were already crossed by smaller factors.`)}
          </p>
        ) : null}
      </div>

      <div className="mt-3 grid grid-cols-10 gap-1" dir="ltr" aria-label={L(lang, "شبكة الأعداد من ١ إلى ١٠٠", "Number grid 1 to 100")}>
        {Array.from({ length: 100 }, (_, i) => i + 1).map((n) => {
          const isCrossed = crossed.has(n);
          const isFound = finished && !isCrossed && n > 1;
          const isCurrent = !finished && currentPrime === n;
          return (
            <span key={n}
              className="flex h-8 items-center justify-center rounded-lg font-display text-[13px] font-bold"
              style={{
                background: isFound ? "var(--gold-soft)" : isCurrent ? "var(--accent)" : "var(--surface-2)",
                color: isFound ? "var(--gold)" : isCurrent ? "#fff" : "var(--dim)",
                opacity: isCrossed ? 0.38 : 1,
                textDecoration: isCrossed ? "line-through" : "none",
              }}>
              {n}
            </span>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-sm font-bold text-dim">
          {L(lang, `الخطوة ${fmtNum(lang, Math.min(stepIdx + 1, 4))} من ٤ · اتشطب ${fmtNum(lang, crossed.size)} عدد`,
            `Step ${Math.min(stepIdx + 1, 4)} of 4 · ${crossed.size} numbers crossed`)}
        </p>
        <div className="flex gap-2">
          <button type="button" onClick={reset}
            className="flex min-h-11 items-center gap-1.5 rounded-xl border border-line px-3.5 font-display text-sm font-bold text-ink">
            <RotateCcw className="h-4 w-4" /> {L(lang, "من الأول", "Restart")}
          </button>
          {!finished && (
            <button type="button" onClick={nextStep}
              className="flex min-h-11 items-center gap-1.5 rounded-xl bg-accent px-4 font-display text-sm font-bold text-white">
              <Play className="h-4 w-4" /> {L(lang, `اشطب مضاعفات ${fmtNum(lang, currentPrime ?? 0)}`, `Cross multiples of ${currentPrime ?? 0}`)}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 2 — prime or composite? A 60-second classification race.
// ------------------------------------------------------------------
type Cls = "prime" | "composite" | "neither";
const clsOf = (n: number): Cls => (n === 1 ? "neither" : isPrime(n) ? "prime" : "composite");

function genGameNumber(correctSoFar: number, avoid: number): number {
  const max = correctSoFar < 5 ? 30 : correctSoFar < 12 ? 60 : correctSoFar < 20 ? 120 : 200;
  for (let tries = 0; tries < 12; tries++) {
    const roll = Math.random();
    const n = roll < 0.06 ? 1 : 2 + Math.floor(Math.random() * (max - 1));
    if (n !== avoid) return n;
  }
  return avoid === 7 ? 11 : 7;
}

function ClassifyGame({ lang, token, onBest }: { lang: Lang; token: string | null; onBest: (correct: number) => void }) {
  const queryClient = useQueryClient();
  const [phase, setPhase] = useState<"idle" | "playing" | "done">("idle");
  const [timeLeft, setTimeLeft] = useState(60);
  const [n, setN] = useState(7);
  const [correct, setCorrect] = useState(0);
  const [total, setTotal] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [flash, setFlash] = useState<"good" | "bad" | null>(null);
  const [explain, setExplain] = useState<string | null>(null);
  const [awarded, setAwarded] = useState<number | null>(null);
  const startedRef = useRef(Date.now());
  const stateRef = useRef({ correct: 0, total: 0 });
  stateRef.current = { correct, total };

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; total: number; durationSec: number }) =>
      await api.recordChallengeResult({ token: token ?? undefined, kind: "primes", correct: args.correct, total: args.total, durationSec: args.durationSec, localDate: localToday() }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    },
    onError: () => setAwarded(0),
  });

  useEffect(() => {
    if (phase !== "playing") return;
    const id = setInterval(() => {
      setTimeLeft((s) => {
        if (s <= 1) {
          clearInterval(id);
          setPhase("done");
          const dur = Math.round((Date.now() - startedRef.current) / 1000);
          if (token && stateRef.current.total > 0) {
            recordM.mutate({ correct: stateRef.current.correct, total: stateRef.current.total, durationSec: Math.max(dur, 1) });
          }
          onBest(stateRef.current.correct);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const start = () => {
    setCorrect(0); setTotal(0); setStreak(0); setBestStreak(0);
    setFlash(null); setExplain(null); setAwarded(null);
    setTimeLeft(60); setN(genGameNumber(0, 0));
    startedRef.current = Date.now();
    setPhase("playing");
  };

  const answer = (cls: Cls) => {
    if (phase !== "playing") return;
    const ok = clsOf(n) === cls;
    setTotal((v) => v + 1);
    if (ok) {
      setCorrect((v) => v + 1);
      const ns = streak + 1;
      setStreak(ns);
      setBestStreak((b) => Math.max(b, ns));
      setExplain(null);
    } else {
      setStreak(0);
      setExplain(
        n === 1
          ? L(lang, "الواحد الصحيح حالة خاصة: مش أوّلي (لأنه له قاسم واحد بس) ومش مركّب.", "1 is a special case: not prime (it has only one divisor) and not composite.")
          : clsOf(n) === "prime"
            ? L(lang, `${fmtNum(lang, n)} أوّلي: مبيتقسمش غير على ١ ونفسه.`, `${n} is prime: it divides only by 1 and itself.`)
            : L(lang, `${fmtNum(lang, n)} مركّب: ${fmtStr(lang, factorisationText(n))}.`, `${n} is composite: ${factorisationText(n)}.`),
      );
    }
    setFlash(ok ? "good" : "bad");
    setTimeout(() => setFlash(null), 380);
    setN((prev) => genGameNumber(correct + (ok ? 1 : 0), prev));
  };

  const btnCls = "flex min-h-13 flex-1 items-center justify-center rounded-2xl px-3 font-display text-base font-bold";

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Timer className="h-5 w-5 text-accent" />
        {L(lang, "لعبة: أوّلي أم مركّب؟", "Game: prime or composite?")}
      </h2>

      {phase === "idle" && (
        <div className="pop-in mt-3 text-center">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang, "٦٠ ثانية: هيظهرلك عدد، وقرّر بسرعة: أوّلي؟ مركّب؟ ولا الواحد الصحيح الماكر اللي مش ده ولا ده؟ الأعداد بتكبر كل ما تجاوب صح أكتر، وكل إجابة صح بنقطتين على حسابك.",
              "60 seconds: a number appears — decide fast: prime? composite? or the tricky 1, which is neither? The numbers grow as you score, and every correct answer earns 2 account points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Play className="h-5 w-5" /> {L(lang, "ابدأ الجولة", "Start the round")}
          </button>
        </div>
      )}

      {phase === "playing" && (
        <div className="pop-in mt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 rounded-full px-3 py-1 font-display font-black"
              style={{ background: timeLeft <= 10 ? "var(--bad-soft)" : "var(--gold-soft)", color: timeLeft <= 10 ? "var(--bad)" : "var(--gold)" }}>
              <Timer className="h-4 w-4" /> {fmtNum(lang, timeLeft)}{L(lang, " ث", "s")}
            </span>
            <span className="text-sm font-bold text-dim">
              {L(lang, `صح: ${fmtNum(lang, correct)} · الكل: ${fmtNum(lang, total)}`, `Correct: ${correct} · Total: ${total}`)}
            </span>
            {streak >= 3 && (
              <span key={streak} className="anim-combo flex items-center gap-1 rounded-full px-3 py-1 font-display font-black"
                style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
                <Flame className="h-4 w-4" /> ×{fmtNum(lang, streak)}
              </span>
            )}
          </div>

          <div className={`relative mt-4 ${flash === "bad" ? "anim-shake" : ""}`}>
            {flash === "good" && (
              <span key={total} className="anim-float-up pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 font-display text-xl font-black"
                style={{ color: "var(--good)" }}>+2</span>
            )}
            <p className="text-center font-display text-6xl font-black text-ink" dir="ltr">{n}</p>
          </div>

          {explain && (
            <p className="mt-2 text-center text-sm font-bold" style={{ color: "var(--bad)" }} role="status">
              {explain}
            </p>
          )}

          <div className="mt-4 flex gap-2">
            <button type="button" onClick={() => answer("prime")}
              className={btnCls} style={{ background: "var(--accent)", color: "#fff" }}>
              {L(lang, "أوّلي", "Prime")}
            </button>
            <button type="button" onClick={() => answer("composite")}
              className={btnCls} style={{ background: "var(--gold)", color: "#fff" }}>
              {L(lang, "مركّب", "Composite")}
            </button>
            <button type="button" onClick={() => answer("neither")}
              className={`${btnCls} border-2 border-line text-ink`}>
              {L(lang, "لا ده ولا ده", "Neither")}
            </button>
          </div>
          <p className="mt-3 text-center text-sm text-dim">
            {L(lang, "تلميح سريع: جرّب القسمة على ٢ و٣ و٥ و٧ — لو العدد أصغر من ١٢١ ومعدّاش عليهم، غالبًا أوّلي.",
              "Quick trick: try dividing by 2, 3, 5 and 7 — a number under 121 that survives all four is prime.")}
          </p>
        </div>
      )}

      {phase === "done" && (
        <div className="pop-in mt-3 text-center">
          <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
          <p className="mt-2 font-display text-lg font-bold text-ink">
            {L(lang, `جبت ${fmtNum(lang, correct)} صح من ${fmtNum(lang, total)}`, `You got ${correct} of ${total} right`)}
          </p>
          <p className="mt-1 text-sm text-dim">
            {L(lang, `أطول سلسلة صح: ${fmtNum(lang, bestStreak)}`, `Best correct streak: ${bestStreak}`)}
          </p>
          <p className="mt-1 text-sm text-dim" role="status">
            {token
              ? awarded !== null
                ? awarded > 0
                  ? L(lang, `كسبت ${fmtNum(lang, awarded)} نقطة انضافت لنقاطك.`, `You earned ${awarded} points, added to your total.`)
                  : L(lang, "الجولة قصيرة أو مفيش إجابات صح — مفيش نقاط المرة دي.", "The round was too short or had no correct answers — no points this time.")
                : L(lang, "بنحفظ نتيجتك…", "Saving your result…")
              : L(lang, "سجّل دخولك عشان الإجابات الصحيحة تتحول لنقاط.", "Sign in so correct answers turn into points.")}
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => setPhase("idle")}
              className="min-h-12 flex-1 rounded-2xl border-2 border-line px-4 font-display font-bold text-ink">
              {L(lang, "رجوع", "Back")}
            </button>
            <button type="button" onClick={start}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
              <RotateCcw className="h-5 w-5" /> {L(lang, "جولة كمان", "Play again")}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------------
// Station 3 — the factorisation tree.
// ------------------------------------------------------------------
interface TreeNode { id: number; value: number; children: [TreeNode, TreeNode] | null }

let nextNodeId = 1;
const makeNode = (value: number): TreeNode => ({ id: nextNodeId++, value, children: null });

function splitNode(node: TreeNode, targetId: number, a: number, b: number): TreeNode {
  if (node.id === targetId) return { ...node, children: [makeNode(a), makeNode(b)] };
  if (!node.children) return node;
  return { ...node, children: [splitNode(node.children[0], targetId, a, b), splitNode(node.children[1], targetId, a, b)] };
}

function collectLeaves(node: TreeNode, out: TreeNode[]) {
  if (!node.children) { out.push(node); return; }
  collectLeaves(node.children[0], out);
  collectLeaves(node.children[1], out);
}

const TREE_NUMBERS = [12, 18, 24, 30, 36, 42, 48, 60, 72, 84, 90, 96, 100, 108, 120];

function TreeView({ lang, node, depth, onSplit }: {
  lang: Lang; node: TreeNode; depth: number; onSplit: (id: number, a: number, b: number) => void;
}) {
  const prime = isPrime(node.value);
  const pairs = !node.children && !prime ? factorPairs(node.value) : [];
  return (
    <div className="flex flex-col items-center">
      <span className="flex h-11 min-w-11 items-center justify-center rounded-full border-2 px-2 font-display text-base font-black"
        style={{
          borderColor: prime ? "var(--gold)" : "var(--accent)",
          background: prime ? "var(--gold-soft)" : "var(--accent-soft)",
          color: "var(--ink)",
        }}
        aria-label={prime ? L(lang, `${fmtNum(lang, node.value)} عدد أوّلي`, `${node.value} is prime`) : undefined}>
        {fmtNum(lang, node.value)}
        {prime && <Leaf className="ms-1 h-3.5 w-3.5" style={{ color: "var(--gold)" }} />}
      </span>
      {!node.children && pairs.length > 0 && (
        <div className="mt-2 flex flex-wrap justify-center gap-1.5">
          {pairs.map(([a, b]) => (
            <button key={`${a}x${b}`} type="button" onClick={() => onSplit(node.id, a, b)}
              className="min-h-9 rounded-full border border-line bg-surface px-3 font-display text-sm font-bold text-ink"
              aria-label={L(lang, `قسّم ${fmtNum(lang, node.value)} إلى ${fmtNum(lang, a)} في ${fmtNum(lang, b)}`, `Split ${node.value} into ${a} times ${b}`)}>
              <span dir="ltr">{a} × {b}</span>
            </button>
          ))}
        </div>
      )}
      {node.children && (
        <div className="mt-2 flex items-start gap-3 border-t-2 pt-2" style={{ borderColor: "var(--border)" }}>
          <TreeView lang={lang} node={node.children[0]} depth={depth + 1} onSplit={onSplit} />
          <TreeView lang={lang} node={node.children[1]} depth={depth + 1} onSplit={onSplit} />
        </div>
      )}
    </div>
  );
}

function FactorTree({ lang, onFactored }: { lang: Lang; onFactored: (n: number) => void }) {
  const [rootValue, setRootValue] = useState(72);
  const [root, setRoot] = useState<TreeNode>(() => makeNode(72));
  const leaves: TreeNode[] = [];
  collectLeaves(root, leaves);
  const complete = leaves.every((lf) => isPrime(lf.value));

  const choose = (n: number) => { setRootValue(n); setRoot(makeNode(n)); };
  const handleSplit = (id: number, a: number, b: number) => {
    const next = splitNode(root, id, a, b);
    setRoot(next);
    const ls: TreeNode[] = [];
    collectLeaves(next, ls);
    if (ls.every((lf) => isPrime(lf.value))) onFactored(rootValue);
  };

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <TreePine className="h-5 w-5 text-accent" />
        {L(lang, "شجرة التحليل إلى العوامل الأولية", "The prime factorisation tree")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, "اختار عددًا مركّبًا، وقسّمه لزوج عوامل، وقسّم كل فرع مركّب تاني — لحد ما كل الأوراق تبقى أعداد أولية. جرّب تقسيمات مختلفة لنفس العدد: الأوراق الأولية في الآخر هي هي دايمًا — دي «المبرهنة الأساسية في الحساب».",
          "Pick a composite number, split it into a factor pair, and split every composite branch again — until every leaf is prime. Try different splits of the same number: the prime leaves at the end are always the same — that is the Fundamental Theorem of Arithmetic.")}
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={L(lang, "اختار عددًا للتحليل", "Choose a number to factor")}>
        {TREE_NUMBERS.map((n) => (
          <button key={n} type="button" onClick={() => choose(n)}
            className="min-h-10 rounded-full px-3.5 font-display text-sm font-bold"
            style={n === rootValue
              ? { background: "var(--accent)", color: "#fff" }
              : { border: "1px solid var(--border)", color: "var(--ink)" }}>
            <span dir="ltr">{n}</span>
          </button>
        ))}
      </div>

      <div className="mt-4 overflow-x-auto rounded-2xl p-4" style={{ background: "var(--bg)" }}>
        <div className="flex justify-center" dir="ltr">
          <TreeView lang={lang} node={root} depth={0} onSplit={handleSplit} />
        </div>
      </div>

      {complete ? (
        <div className="pop-in mt-3 rounded-2xl p-3 text-center" style={{ background: "var(--good-soft)" }} role="status">
          <p className="font-display text-lg font-black text-ink" dir="ltr">{fmtStr(lang, factorisationText(rootValue))}</p>
          <p className="mt-1 text-sm font-bold" style={{ color: "var(--good)" }}>
            {L(lang, "الشجرة اكتملت — كل الأوراق أولية!", "The tree is complete — every leaf is prime!")}
          </p>
        </div>
      ) : (
        <p className="mt-3 text-center text-sm text-dim">
          {L(lang, "اضغط على زوج عوامل تحت أي عدد مركّب عشان تقسّمه.", "Tap a factor pair under any composite number to split it.")}
        </p>
      )}
    </section>
  );
}

// ------------------------------------------------------------------
// Station 4 — learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS: Array<{ ar: string; en: string; bodyAr: string; bodyEn: string }> = [
  {
    ar: "إيه هو العدد الأوّلي؟", en: "What is a prime number?",
    bodyAr: "عدد طبيعي أكبر من ١ له قاسمان بس: ١ ونفسه. ٢ و٣ و٥ و٧ و١١ أولية. أما المركّب فله قواسم تانية: ١٢ = ٢×٦ = ٣×٤ فهو مركّب. والأعداد الأولية هي «ذرات» الأعداد: كل عدد مركّب بيتبني منها بالضرب.",
    bodyEn: "A natural number greater than 1 with exactly two divisors: 1 and itself. 2, 3, 5, 7 and 11 are prime. A composite has other divisors: 12 = 2×6 = 3×4. Primes are the 'atoms' of numbers: every composite is built from them by multiplication.",
  },
  {
    ar: "ليه ١ مش أوّلي؟", en: "Why is 1 not prime?",
    bodyAr: "لأن الأوّلي لازم يكون له قاسمان مختلفان، والواحد له قاسم واحد بس (نفسه). وكمان لو اعتبرناه أوّلي، التحليل الوحيد هيبوظ: ٦ = ٢×٣ = ١×٢×٣ = ١×١×٢×٣… فالرياضيين اتفقوا: ١ لا أوّلي ولا مركّب — حالة خاصة لوحده.",
    bodyEn: "A prime needs exactly two different divisors, and 1 has only one (itself). Also, if 1 were prime, unique factorisation would break: 6 = 2×3 = 1×2×3 = 1×1×2×3… So mathematicians agree: 1 is neither prime nor composite — a special case of its own.",
  },
  {
    ar: "فكرة الغربال", en: "The sieve idea",
    bodyAr: "غربال إراتوستينس (حوالي ٢٤٠ ق.م): اكتب الأعداد، واشطب مضاعفات ٢ (ما عدا ٢ نفسه)، وبعدين مضاعفات ٣، وبعدين ٥، وبعدين ٧ — واللي يفضل هو الأولي. للوصول لـ١٠٠ يكفي الغربلة بأوّليات لحد ١٠، لأن أي مركّب ≤ ١٠٠ له عامل أوّلي ≤ جذر ١٠٠ = ١٠.",
    bodyEn: "Eratosthenes' sieve (around 240 BC): write the numbers, cross out multiples of 2 (except 2 itself), then of 3, then 5, then 7 — what remains is prime. To reach 100, sieving with primes up to 10 is enough, because any composite ≤ 100 has a prime factor ≤ √100 = 10.",
  },
  {
    ar: "شجرة التحليل والمبرهنة الأساسية", en: "The factor tree & the fundamental theorem",
    bodyAr: "أي عدد مركّب ممكن يتقسّم لأزواج عوامل لحد ما نوصل لأعداد أولية بس. والمبرهنة الأساسية في الحساب بتقول: الناتج الأخير واحد مهما اختلفت طريقة التقسيم — ٧٢ دايمًا = ٢³×٣². عشان كده التحليل الأولي زي بصمة العدد بالظبط.",
    bodyEn: "Any composite can be split into factor pairs until only primes remain. The Fundamental Theorem of Arithmetic says the final result is the same however you split — 72 is always 2³×3². That is why prime factorisation is a number's fingerprint.",
  },
  {
    ar: "توائم الأوليات وحدسية جولدباخ", en: "Twin primes & Goldbach's conjecture",
    bodyAr: "التوائم الأولية أزواج فرقهم ٢: (٣،٥) و(٥،٧) و(١١،١٣) و(١٧،١٩) — ولحد النهارده محدش عارف هل عددهم لا نهائي ولا لأ! وحدسية جولدباخ (١٧٤٢): كل عدد زوجي أكبر من ٢ هو مجموع عددين أوليين (١٠٠ = ٣+٩٧) — اتأكدت بالكمبيوتر لأعداد ضخمة، ولسه من غير برهان.",
    bodyEn: "Twin primes are pairs 2 apart: (3,5), (5,7), (11,13), (17,19) — and to this day nobody knows whether there are infinitely many! Goldbach's conjecture (1742): every even number above 2 is the sum of two primes (100 = 3+97) — checked by computer for huge numbers, still unproven.",
  },
  {
    ar: "حيل القسمة السريعة", en: "Quick divisibility tricks",
    bodyAr: "على ٢: آخر رقم زوجي. على ٣: مجموع الأرقام يقبل القسمة على ٣. على ٥: آخر رقم ٠ أو ٥. على ٧: جرّب القسمة فعلًا (أو اطرح ضعف آخر رقم من الباقي وكرر). على ١١: الفرق بين مجموع الأرقام الفردية والزوجية المواضع ٠ أو مضاعف ١١. بالحيل دي تحسم أولية أغلب الأعداد بسرعة.",
    bodyEn: "By 2: the last digit is even. By 3: the digit sum divides by 3. By 5: the last digit is 0 or 5. By 7: actually divide (or subtract twice the last digit from the rest and repeat). By 11: the alternating digit sum is 0 or a multiple of 11. These tricks settle most numbers fast.",
  },
];

function LearnCards({ lang, read, onRead }: { lang: Lang; read: number[]; onRead: (i: number) => void }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <BookOpen className="h-5 w-5 text-accent" />
        {L(lang, "بطاقات التعلّم", "Learn cards")}
        <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, read.length)}/٦</span>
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
// Station 5 — the final quiz (8 generated questions).
// ------------------------------------------------------------------
interface QuizQ { textAr: string; textEn: string; options: string[]; answer: number }

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i]; a[i] = a[j] as T; a[j] = tmp as T;
  }
  return a;
}

function makeQuiz(): QuizQ[] {
  const qs: QuizQ[] = [];
  const pickFrom = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)] as T;

  // 1) Is n prime?
  {
    const n = pickFrom([29, 33, 37, 39, 43, 49, 51, 53, 57, 61, 67, 71, 77, 79, 83, 87, 89, 91, 97]);
    qs.push({
      textAr: `هل العدد ${arDigits(String(n))} أوّلي؟`, textEn: `Is ${n} prime?`,
      options: shuffle(["yes", "no"]),
      answer: -1, // resolved right below, once the shuffle lands
    });
    const q1 = qs[qs.length - 1];
    if (q1) q1.answer = q1.options.indexOf(isPrime(n) ? "yes" : "no");
  }
  // 2) Which of these is prime?
  {
    const p = pickFrom(PRIMES_TO_100.filter((x) => x > 20));
    const comps = shuffle([p + 1, p - 1, p * 2, p + 9].filter((x) => !isPrime(x) && x > 1)).slice(0, 3);
    const opts = shuffle([String(p), ...comps.map(String)]);
    qs.push({
      textAr: "أيّ عدد من دول أوّلي؟", textEn: "Which of these numbers is prime?",
      options: opts, answer: opts.indexOf(String(p)),
    });
  }
  // 3) Prime factorisation of n.
  {
    const n = pickFrom([36, 48, 60, 72, 84, 90, 100, 108, 120]);
    const right = factorisationText(n).split(" = ")[1] ?? "";
    const wrong1 = factorisationText(n).replace("×", "+");
    const wrong2 = `${primeFactors(n)[0]} × ${n / (primeFactors(n)[0] ?? 1)}`;
    const wrong3 = factorisationText(n + 12).split(" = ")[1] ?? "";
    const opts = shuffle([right, wrong1, wrong2, wrong3].filter((v, i, a) => a.indexOf(v) === i));
    while (opts.length < 4) opts.push("—");
    qs.push({
      textAr: `إيه التحليل الأولي للعدد ${arDigits(String(n))}؟`, textEn: `What is the prime factorisation of ${n}?`,
      options: opts, answer: opts.indexOf(right),
    });
  }
  // 4) Next prime after n.
  {
    const n = pickFrom([40, 55, 70, 85, 100, 110, 130]);
    let nxt = n + 1;
    while (!isPrime(nxt)) nxt++;
    const uniq = [...new Set([String(nxt), String(nxt + 2), String(nxt + 6), String(n + 4)])];
    const opts = shuffle(uniq);
    qs.push({
      textAr: `إيه أصغر عدد أوّلي أكبر من ${arDigits(String(n))}؟`, textEn: `What is the smallest prime greater than ${n}?`,
      options: opts, answer: opts.indexOf(String(nxt)),
    });
  }
  // 5) How many primes between 1 and 50? (real count: 15)
  {
    const count = PRIMES_TO_100.filter((p) => p <= 50).length;
    const opts = shuffle([count, count - 2, count + 2, count + 5].map(String));
    qs.push({
      textAr: "كام عدد أوّلي بين ١ و٥٠؟", textEn: "How many primes are there between 1 and 50?",
      options: opts, answer: opts.indexOf(String(count)),
    });
  }
  // 6) Smallest prime factor.
  {
    const n = pickFrom([35, 55, 65, 77, 85, 91, 95, 115, 119, 121, 143]);
    const spf = primeFactors(n)[0] ?? 0;
    const opts = shuffle([spf, spf === 5 ? 7 : 5, spf === 7 ? 11 : 7, spf === 11 ? 13 : 11].map(String));
    qs.push({
      textAr: `إيه أصغر عامل أوّلي للعدد ${arDigits(String(n))}؟`, textEn: `What is the smallest prime factor of ${n}?`,
      options: opts, answer: opts.indexOf(String(spf)),
    });
  }
  // 7) The number 1.
  {
    const opts = shuffle(["neither", "prime", "composite", "both"]);
    qs.push({
      textAr: "العدد ١ يُصنّف إزاي؟", textEn: "How is the number 1 classified?",
      options: opts, answer: opts.indexOf("neither"),
    });
  }
  // 8) Sieve knowledge.
  {
    const opts = shuffle(["2357", "235", "23", "all"]);
    qs.push({
      textAr: "في غربال إراتوستينس لحد ١٠٠، بأوّليات إيه بنغربل؟", textEn: "In the sieve up to 100, which primes do we sieve with?",
      options: opts, answer: opts.indexOf("2357"),
    });
  }
  return qs;
}

/** Localised display label for the quiz's symbolic option keys. */
function optionLabel(lang: Lang, qIdx: number, opt: string): string {
  if (qIdx === 0) return opt === "yes" ? L(lang, "أيوه، أوّلي", "Yes, prime") : L(lang, "لأ، مركّب", "No, composite");
  if (qIdx === 6) {
    if (opt === "neither") return L(lang, "لا أوّلي ولا مركّب", "Neither prime nor composite");
    if (opt === "prime") return L(lang, "أوّلي", "Prime");
    if (opt === "composite") return L(lang, "مركّب", "Composite");
    return L(lang, "أوّلي ومركّب معًا", "Both prime and composite");
  }
  if (qIdx === 7) {
    if (opt === "2357") return fmtStr(lang, "2 و3 و5 و7");
    if (opt === "235") return fmtStr(lang, "2 و3 و5 بس");
    if (opt === "23") return fmtStr(lang, "2 و3 بس");
    return L(lang, "كل الأعداد الأولية لحد ١٠٠", "Every prime up to 100");
  }
  return fmtStr(lang, opt);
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
      await api.recordChallengeResult({ token: token ?? undefined, kind: "primes", correct: args.correct, total: args.total, durationSec: args.durationSec, localDate: localToday() }),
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
            {L(lang, "٨ أسئلة بتتولّد لحظتها: أولية أعداد حقيقية، واختيار الأوّلي، والتحليل الأولي، والأوّلي التالي، وأصغر عامل أوّلي — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions generated on the spot: primality of real numbers, spotting the prime, prime factorisation, the next prime and the smallest prime factor — every correct answer earns 2 real account points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Play className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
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
                  <span dir="ltr" className="inline-block">{optionLabel(lang, idx, opt)}</span>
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
export function PrimeNumbersScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<PrimeStore>(() => loadStore());

  const update = (fn: (s: PrimeStore) => PrimeStore) => {
    setStore((prev) => {
      const next = fn(prev);
      saveStore(next);
      return next;
    });
  };

  const doneCount = CHALLENGES.filter((c) => c.done(store)).length;
  const allDone = doneCount === CHALLENGES.length;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Sparkles className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "مغامرة الأعداد الأولية", "Prime Numbers Adventure")}</span>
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
            {L(lang, "أعداد مبتتقسمش غير على ١ ونفسها — ومنها بيتبني كل عدد تاني. اغربل زي إراتوستينس، والعب أوّلي أم مركّب، وحلّل بشجرة العوامل، واختم بالاختبار: ٦ تحديات ووراهم شارة «صيّاد الأعداد الأولية».",
              "Numbers that divide only by 1 and themselves — and every other number is built from them. Sieve like Eratosthenes, play prime-or-composite, factor with the tree, and finish with the quiz: six challenges guard the “Prime Hunter” badge.")}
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
              {L(lang, "شارة «صيّاد الأعداد الأولية» — خلّصت التحديات الستة كلها!", "The “Prime Hunter” badge — you finished all six challenges!")}
            </p>
          )}
        </section>

        <SieveStation lang={lang} onDone={() => update((s) => (s.sieveDone ? s : { ...s, sieveDone: true }))} />
        <ClassifyGame lang={lang} token={token} onBest={(c) => update((s) => ({ ...s, gameBest: Math.max(s.gameBest, c) }))} />
        <FactorTree lang={lang} onFactored={(n) => update((s) => (s.factored.includes(n) ? s : { ...s, factored: [...s.factored, n] }))} />
        <LearnCards lang={lang} read={store.cardsRead} onRead={(i) => update((s) => (s.cardsRead.includes(i) ? s : { ...s, cardsRead: [...s.cardsRead, i] }))} />
        <FinalQuiz lang={lang} token={token} onScore={(sc) => update((s) => ({ ...s, quizBest: Math.max(s.quizBest, sc) }))} />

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
        </section>
      </div>
    </main>
  );
}
