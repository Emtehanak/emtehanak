// سباق جداول الضرب — the multiplication tables race.
//
// A timed race through the multiplication tables in five graduated
// levels: each level is a 60-second race on a drawn track — every
// correct answer drives the student's rocket one checkpoint closer
// to the finish flag, and the three star checkpoints on the track
// are the level's star thresholds, so the student SEES the next
// star coming. Levels widen the tables step by step (2–5, then
// 4–7, then 6–9), level 4 mixes in missing-factor questions
// (؟ × ٨ = ٥٦) over tables 7–12, and the legend level races tables
// 11–15 with missing factors and two-digit × one-digit sprints.
// A live combo streak (with the platform's float-up / combo-pop
// feedback motion) rewards unbroken runs, a wrong answer shows the
// correct product before the next question so the race also
// teaches, and finishing a race pays real account points
// server-side through recordChallengeResult (kind "multirace",
// the same 2-points-per-correct rule as the other timed
// challenges, capped by the server). Stars, best scores and level
// unlocks (the next level opens at one star) persist on the
// device, like the other labs. (Fifth of the seven newly chosen
// features, 2026-12-05; cyber safety and the rhetoric workshop
// have since landed, closing the round of seven.)

import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeft, ChevronRight, Flag, Flame, Lock, Moon, Play,
  Rocket, RotateCcw, Star, Sun, Timer, Trophy, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

// Western digits → Arabic-Indic digits for Arabic labels.
const arDigits = (s: string) => s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = String(n);
  return lang === "ar" ? arDigits(s) : s;
};

// ------------------------------------------------------------------
// Levels — the tables widen step by step; stars are correct-answer
// counts inside the level's 60 seconds.
// ------------------------------------------------------------------
interface LevelDef {
  id: number;
  nameAr: string; nameEn: string;
  descAr: string; descEn: string;
  tables: number[];
  maxFactor: number;
  missing: boolean; // ؟ × b = product questions join in
  big: boolean;     // two-digit × one-digit sprints join in
  stars: [number, number, number];
  seconds: number;
}

const LEVELS: LevelDef[] = [
  {
    id: 1, nameAr: "الانطلاق", nameEn: "Warm-Up",
    descAr: "جداول ٢ و٣ و٤ و٥ — بداية هادية تتعود فيها على إيقاع السباق.",
    descEn: "Tables 2, 3, 4 and 5 — a gentle start to find the race's rhythm.",
    tables: [2, 3, 4, 5], maxFactor: 9, missing: false, big: false,
    stars: [8, 12, 16], seconds: 60,
  },
  {
    id: 2, nameAr: "السرعة", nameEn: "Speed",
    descAr: "جداول ٤ و٥ و٦ و٧ — الجداول الوسطى اللي بتيجي في كل امتحان.",
    descEn: "Tables 4, 5, 6 and 7 — the middle tables that show up in every exam.",
    tables: [4, 5, 6, 7], maxFactor: 9, missing: false, big: false,
    stars: [9, 13, 17], seconds: 60,
  },
  {
    id: 3, nameAr: "الإتقان", nameEn: "Mastery",
    descAr: "جداول ٦ و٧ و٨ و٩ — أصعب الجداول المفردة، وجدول ٩ له حيله.",
    descEn: "Tables 6, 7, 8 and 9 — the hardest single tables, and 9 has its tricks.",
    tables: [6, 7, 8, 9], maxFactor: 9, missing: false, big: false,
    stars: [9, 13, 17], seconds: 60,
  },
  {
    id: 4, nameAr: "الأبطال", nameEn: "Champions",
    descAr: "جداول ٧ لحد ١٢ مع أسئلة العامل المفقود: ؟ × ٨ = ٥٦ — فكّر بالعكس!",
    descEn: "Tables 7 to 12 with missing-factor questions: ? × 8 = 56 — think backwards!",
    tables: [7, 8, 9, 11, 12], maxFactor: 9, missing: true, big: false,
    stars: [8, 12, 16], seconds: 60,
  },
  {
    id: 5, nameAr: "الأسطورة", nameEn: "Legend",
    descAr: "جداول ١١ لحد ١٥ وعامل مفقود وضرب عدد من رقمين × رقم واحد — سباق الأساطير.",
    descEn: "Tables 11 to 15, missing factors and two-digit × one-digit sprints — the legends' race.",
    tables: [11, 12, 13, 14, 15], maxFactor: 9, missing: true, big: true,
    stars: [8, 11, 15], seconds: 60,
  },
];

// ------------------------------------------------------------------
// Question generation — never the same question twice in a row.
// ------------------------------------------------------------------
interface RaceQ { text: string; answer: number }

const pick = (arr: number[]) => arr[Math.floor(Math.random() * arr.length)] ?? 2;
const rand = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));

function genQuestion(level: LevelDef, avoid?: string): RaceQ {
  for (let tries = 0; tries < 12; tries++) {
    const roll = Math.random();
    let q: RaceQ;
    if (level.big && roll < 0.28) {
      const a = rand(11, 19);
      const b = rand(3, 9);
      q = { text: `${a} × ${b}`, answer: a * b };
    } else if (level.missing && roll < 0.45) {
      const a = pick(level.tables);
      const b = rand(2, level.maxFactor);
      q = Math.random() < 0.5
        ? { text: `? × ${b} = ${a * b}`, answer: a }
        : { text: `${a} × ? = ${a * b}`, answer: b };
    } else {
      const a = pick(level.tables);
      const b = rand(2, level.maxFactor);
      q = Math.random() < 0.5
        ? { text: `${a} × ${b}`, answer: a * b }
        : { text: `${b} × ${a}`, answer: a * b };
    }
    if (q.text !== avoid) return q;
  }
  const a = pick(level.tables);
  return { text: `${a} × 3`, answer: a * 3 };
}

function starsFor(level: LevelDef, correct: number): number {
  if (correct >= level.stars[2]) return 3;
  if (correct >= level.stars[1]) return 2;
  if (correct >= level.stars[0]) return 1;
  return 0;
}

// ------------------------------------------------------------------
// Device-local progress: stars + best score per level.
// ------------------------------------------------------------------
const STORE_KEY = "multirace.v1";
interface RaceStore { stars: Record<string, number>; best: Record<string, number> }

function loadStore(): RaceStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { stars: {}, best: {} };
    const parsed = JSON.parse(raw) as Partial<RaceStore>;
    return { stars: parsed.stars ?? {}, best: parsed.best ?? {} };
  } catch {
    return { stars: {}, best: {} };
  }
}

function saveStore(s: RaceStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// The race itself.
// ------------------------------------------------------------------
function Race({ lang, token, level, onExit, onFinished }: {
  lang: Lang;
  token: string | null;
  level: LevelDef;
  onExit: () => void;
  onFinished: (correct: number, stars: number) => void;
}) {
  const queryClient = useQueryClient();
  const [phase, setPhase] = useState<"playing" | "done">("playing");
  const [timeLeft, setTimeLeft] = useState(level.seconds);
  const [q, setQ] = useState<RaceQ>(() => genQuestion(level));
  const [input, setInput] = useState("");
  const [correct, setCorrect] = useState(0);
  const [total, setTotal] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [flash, setFlash] = useState<"good" | "bad" | null>(null);
  const [lastWrong, setLastWrong] = useState<string | null>(null);
  const [floatKey, setFloatKey] = useState(0);
  const [awarded, setAwarded] = useState<number | null>(null);
  const startedRef = useRef(Date.now());
  const stateRef = useRef({ correct: 0, total: 0 });
  stateRef.current = { correct, total };
  const inputRef = useRef<HTMLInputElement | null>(null);

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; total: number; durationSec: number }) =>
      await api.recordChallengeResult({ token: token ?? undefined, kind: "multirace", correct: args.correct, total: args.total, durationSec: args.durationSec, localDate: localToday() }),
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
          onFinished(stateRef.current.correct, starsFor(level, stateRef.current.correct));
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const submit = () => {
    if (phase !== "playing" || input.trim() === "") return;
    const ok = Number(input) === q.answer;
    setTotal((v) => v + 1);
    if (ok) {
      setCorrect((v) => v + 1);
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setBestStreak((b) => Math.max(b, nextStreak));
      setLastWrong(null);
      setFloatKey((k) => k + 1);
    } else {
      setStreak(0);
      setLastWrong(`${q.text.replace("?", "؟")} = ${q.answer}`);
    }
    setFlash(ok ? "good" : "bad");
    setTimeout(() => setFlash(null), 380);
    setInput("");
    setQ((prev) => genQuestion(level, prev.text));
    inputRef.current?.focus();
  };

  const progress = Math.min(1, correct / level.stars[2]);
  const earned = starsFor(level, correct);

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex min-w-0 items-center gap-2 font-display text-base font-bold text-ink">
          <Rocket className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, `المستوى ${fmtNum(lang, level.id)}: ${level.nameAr}`, `Level ${level.id}: ${level.nameEn}`)}</span>
        </h2>
        <button type="button" onClick={onExit}
          className="flex shrink-0 items-center gap-1 rounded-full border border-line px-3 py-1 text-sm font-bold text-dim">
          <X className="h-4 w-4" /> {L(lang, "إنهاء", "Quit")}
        </button>
      </div>

      {phase === "playing" && (
        <div className="pop-in mt-4">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 rounded-full px-3 py-1 font-display font-black"
              style={{ background: timeLeft <= 10 ? "var(--bad-soft)" : "var(--gold-soft)", color: timeLeft <= 10 ? "var(--bad)" : "var(--gold)" }}>
              <Timer className="h-4 w-4" /> {fmtNum(lang, timeLeft)}{L(lang, " ث", "s")}
            </span>
            <span className="text-sm font-bold text-dim">
              {L(lang, `صح: ${fmtNum(lang, correct)} · الكل: ${fmtNum(lang, total)}`, `Correct: ${correct} · Total: ${total}`)}
            </span>
            {streak >= 3 ? (
              <span key={streak} className="anim-combo flex items-center gap-1 rounded-full px-3 py-1 font-display font-black"
                style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
                <Flame className="h-4 w-4" /> ×{fmtNum(lang, streak)}
              </span>
            ) : (
              <span className="flex items-center gap-1 px-3 py-1 text-sm font-bold text-dim">
                <Star className="h-4 w-4" style={{ color: "var(--gold)" }} /> {fmtNum(lang, earned)}/٣
              </span>
            )}
          </div>

          {/* The track: the rocket drives toward the finish flag;
              the three stars sit on their real thresholds. */}
          <div className="relative mt-6 mb-2 px-1" dir="ltr" aria-hidden="true">
            <div className="h-3 rounded-full" style={{ background: "var(--surface-2)" }}>
              <div className="h-3 rounded-full transition-all duration-500"
                style={{ width: `${Math.max(2, progress * 100)}%`, background: "var(--accent)" }} />
            </div>
            {level.stars.map((s, i) => (
              <span key={i} className="absolute -top-2.5 flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full border-2"
                style={{
                  left: `${(s / level.stars[2]) * 100}%`,
                  borderColor: correct >= s ? "var(--gold)" : "var(--border)",
                  background: correct >= s ? "var(--gold-soft)" : "var(--surface)",
                }}>
                <Star className="h-4 w-4" style={{ color: "var(--gold)", fill: correct >= s ? "var(--gold)" : "none" }} />
              </span>
            ))}
            <span className="absolute -top-3 flex h-9 w-9 items-center justify-center rounded-full transition-all duration-500"
              style={{ left: `calc(${progress * 100}% - 18px)`, background: "var(--accent)", color: "#fff" }}>
              <Rocket className="h-5 w-5 -rotate-45" />
            </span>
            <Flag className="absolute -top-2 right-0 h-5 w-5" style={{ color: "var(--gold)" }} />
          </div>

          <div className={`relative mt-6 ${flash === "bad" ? "anim-shake" : ""}`}>
            {flash === "good" && (
              <span key={floatKey} className="anim-float-up pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 font-display text-xl font-black"
                style={{ color: "var(--good)" }}>+2</span>
            )}
            <p className="text-center font-display text-4xl font-black tracking-wide text-ink" dir="ltr">
              {q.text} {q.text.includes("=") ? "" : "= ؟"}
            </p>
          </div>

          {lastWrong && (
            <p className="mt-2 text-center text-sm font-bold" style={{ color: "var(--bad)" }} role="status" dir="ltr">
              {lastWrong}
            </p>
          )}

          <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="mt-4 flex gap-2">
            <label className="sr-only" htmlFor="multirace-answer">{L(lang, "الإجابة", "Answer")}</label>
            <input id="multirace-answer" ref={inputRef} type="number" inputMode="numeric" dir="ltr" autoFocus value={input}
              onChange={(e) => setInput(e.target.value)}
              className="min-h-13 w-full rounded-xl border-2 px-3.5 text-center font-display text-xl font-black text-ink outline-none"
              style={{ borderColor: flash === "good" ? "var(--good)" : flash === "bad" ? "var(--bad)" : "var(--border)", background: "var(--bg)" }} />
            <button type="submit" className="min-h-13 shrink-0 rounded-xl bg-accent px-5 font-display font-bold text-white">
              {L(lang, "التالي", "Next")}
            </button>
          </form>
          <p className="mt-3 text-center text-sm text-dim">
            {L(lang, `النجوم عند ${fmtNum(lang, level.stars[0])} و${fmtNum(lang, level.stars[1])} و${fmtNum(lang, level.stars[2])} إجابة صحيحة — وكل إجابة صح بنقطتين على حسابك.`,
              `Stars at ${level.stars[0]}, ${level.stars[1]} and ${level.stars[2]} correct answers — and every correct answer earns 2 account points.`)}
          </p>
        </div>
      )}

      {phase === "done" && (
        <div className="pop-in mt-4 text-center">
          <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
          <div className="mt-2 flex items-center justify-center gap-1.5" aria-label={L(lang, `كسبت ${fmtNum(lang, earned)} من ٣ نجوم`, `You earned ${earned} of 3 stars`)}>
            {[0, 1, 2].map((i) => (
              <Star key={i} className="h-8 w-8" style={{ color: "var(--gold)", fill: i < earned ? "var(--gold)" : "none" }} />
            ))}
          </div>
          <p className="mt-2 font-display text-lg font-bold text-ink">
            {L(lang, `جبت ${fmtNum(lang, correct)} صح من ${fmtNum(lang, total)}`, `You got ${correct} of ${total} right`)}
          </p>
          <p className="mt-1 text-sm text-dim">
            {L(lang, `أطول سلسلة صح: ${fmtNum(lang, bestStreak)}`, `Best correct streak: ${bestStreak}`)}
            {earned === 0 ? L(lang, ` — النجمة الأولى عند ${fmtNum(lang, level.stars[0])} صح، قرّبت!`, ` — the first star is at ${level.stars[0]} correct, keep going!`) : ""}
          </p>
          <p className="mt-1 text-sm text-dim" role="status">
            {token
              ? awarded !== null
                ? awarded > 0
                  ? L(lang, `كسبت ${fmtNum(lang, awarded)} نقطة انضافت لنقاطك.`, `You earned ${awarded} points, added to your total.`)
                  : L(lang, "السباق قصير أو مفيش إجابات صح — مفيش نقاط المرة دي.", "The race was too short or had no correct answers — no points this time.")
                : L(lang, "بنحفظ نتيجتك…", "Saving your result…")
              : L(lang, "سجّل دخولك عشان الإجابات الصحيحة تتحول لنقاط.", "Sign in so correct answers turn into points.")}
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={onExit}
              className="min-h-12 flex-1 rounded-2xl border-2 border-line px-4 font-display font-bold text-ink">
              {L(lang, "المستويات", "Levels")}
            </button>
            <button type="button"
              onClick={() => {
                setCorrect(0); setTotal(0); setInput(""); setAwarded(null); setFlash(null);
                setStreak(0); setBestStreak(0); setLastWrong(null);
                setTimeLeft(level.seconds); setQ(genQuestion(level));
                startedRef.current = Date.now(); setPhase("playing");
              }}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
              <RotateCcw className="h-5 w-5" /> {L(lang, "سباق كمان", "Race again")}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------------
// Screen shell — level select + the running race.
// ------------------------------------------------------------------
export function MultiplicationRaceScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<RaceStore>(() => loadStore());
  const [racing, setRacing] = useState<LevelDef | null>(null);

  const unlocked = (level: LevelDef) =>
    level.id === 1 || (store.stars[String(level.id - 1)] ?? 0) >= 1;

  const handleFinished = (level: LevelDef, correct: number, stars: number) => {
    setStore((prev) => {
      const next: RaceStore = {
        stars: { ...prev.stars, [String(level.id)]: Math.max(prev.stars[String(level.id)] ?? 0, stars) },
        best: { ...prev.best, [String(level.id)]: Math.max(prev.best[String(level.id)] ?? 0, correct) },
      };
      saveStore(next);
      return next;
    });
  };

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Rocket className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "سباق جداول الضرب", "Multiplication Tables Race")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {racing ? (
        <Race lang={lang} token={token} level={racing}
          onExit={() => setRacing(null)}
          onFinished={(correct, stars) => handleFinished(racing, correct, stars)} />
      ) : (
        <div className="flex flex-col gap-4">
          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-sm leading-relaxed text-dim">
              {L(lang, "٦٠ ثانية في كل سباق: كل إجابة صحيحة بتقرّب صاروخك من خط النهاية، والنجوم الثلاثة واقفين على المضمار عند أعدادهم — شوفهم وانت بتجري! النجمة الأولى في أي مستوى بتفتح المستوى اللي بعده، ونجومك وأحسن نتائجك محفوظة على جهازك.",
                "60 seconds per race: every correct answer drives your rocket toward the finish line, and the three stars stand on the track at their counts — watch them as you run! The first star in a level unlocks the next one, and your stars and best scores are saved on your device.")}
            </p>
          </section>
          {LEVELS.map((level) => {
            const isOpen = unlocked(level);
            const stars = store.stars[String(level.id)] ?? 0;
            const best = store.best[String(level.id)] ?? 0;
            return (
              <section key={level.id} className="rounded-3xl border border-line bg-surface p-4 shadow-sm"
                style={isOpen ? undefined : { opacity: 0.75 }}>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="flex min-w-0 items-center gap-2 font-display text-base font-bold text-ink">
                    {isOpen
                      ? <Rocket className="h-5 w-5 shrink-0 text-accent" />
                      : <Lock className="h-5 w-5 shrink-0 text-dim" />}
                    <span className="truncate">{L(lang, `المستوى ${fmtNum(lang, level.id)}: ${level.nameAr}`, `Level ${level.id}: ${level.nameEn}`)}</span>
                  </h2>
                  <span className="flex shrink-0 items-center gap-1" aria-label={L(lang, `${fmtNum(lang, stars)} من ٣ نجوم`, `${stars} of 3 stars`)}>
                    {[0, 1, 2].map((i) => (
                      <Star key={i} className="h-4 w-4" style={{ color: "var(--gold)", fill: i < stars ? "var(--gold)" : "none" }} />
                    ))}
                  </span>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-dim">{L(lang, level.descAr, level.descEn)}</p>
                <p className="mt-1 text-sm font-bold text-dim">
                  {isOpen
                    ? best > 0
                      ? L(lang, `أحسن نتيجة: ${fmtNum(lang, best)} صح · النجوم عند ${fmtNum(lang, level.stars[0])}/${fmtNum(lang, level.stars[1])}/${fmtNum(lang, level.stars[2])}`, `Best: ${best} correct · stars at ${level.stars[0]}/${level.stars[1]}/${level.stars[2]}`)
                      : L(lang, `النجوم عند ${fmtNum(lang, level.stars[0])}/${fmtNum(lang, level.stars[1])}/${fmtNum(lang, level.stars[2])} إجابة صحيحة`, `Stars at ${level.stars[0]}/${level.stars[1]}/${level.stars[2]} correct answers`)
                    : L(lang, "اكسب نجمة واحدة على الأقل في المستوى اللي قبله عشان يفتح.", "Earn at least one star in the previous level to unlock this one.")}
                </p>
                <button type="button" disabled={!isOpen} onClick={() => setRacing(level)}
                  className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white disabled:opacity-50">
                  <Play className="h-5 w-5" /> {L(lang, "ابدأ السباق", "Start the race")}
                </button>
              </section>
            );
          })}
        </div>
      )}
    </main>
  );
}
