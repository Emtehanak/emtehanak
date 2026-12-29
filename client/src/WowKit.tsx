// Shared kit for the 14-feature "wow" queue (2026-12-11): one screen
// shell (header, progress, badge), station/slider/stat pieces, learn
// cards, the 8-question final quiz paying real account points through
// recordChallengeResult (2 points per correct answer, a fresh kind per
// feature in BOTH the hosted and static Pages editions), and the
// challenges list. Each feature file keeps only its own interactive
// core, learn cards, quiz and challenges.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Award, BookOpen, Check, ChevronLeft, ChevronRight, GraduationCap,
  Moon, RotateCcw, ShieldCheck, Sun, Target, Trophy, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";
import worldMapImg from "./assets/world-map.webp";

export const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
export const arDigits = (s: string) =>
  s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
export const fmtNum = (lang: Lang, n: number) => {
  const s = Math.round(n).toLocaleString("en-US");
  return lang === "ar" ? arDigits(s) : s;
};
export const fmt1 = (lang: Lang, n: number) => {
  const s = n.toFixed(1);
  return lang === "ar" ? arDigits(s).replace(".", "٫") : s;
};

export type WowKind =
  | "football" | "musicstudio" | "gamemaker" | "emergency"
  | "photography" | "fashion" | "reserve" | "mars" | "pyramid"
  | "island" | "epidemic" | "dubbing" | "racecar" | "fantasyworld"
  | "cairometro" | "restoration" | "atc" | "robotrace" | "redsea" | "amusement" | "antarctic" | "animationstudio" | "suez" | "dam" | "weatherballoon" | "glassblowing" | "fishfarm" | "hotairballoon"
  | "voicetutor" | "examhall" | "digitaltwin" | "city3d" | "bodyjourney" | "magiccamera" | "debateai" | "examstudio" | "audiolibrary" | "signcamera"
  | "spacevoyage" | "inventionlab" | "egyptages" | "lessonfilm" | "voicetranslate" | "fitnesscam" | "historytrial" | "realstock" | "deepdive" | "universeatlas" | "virtualdoctor" | "futurecity" | "sciencedetective" | "orchestracam" | "smartfarmer" | "fighterpilot" | "archaeodig" | "theatredirector" | "entrepreneur" | "natureguardian"
  | "liveteacher" | "virtualschool" | "voiceexam" | "talkingbook" | "timetravel" | "limitlesslab" | "thanaweyacoach" | "globaldebate" | "drawlesson" | "platformhero";

export interface WowStore {
  flags: Record<string, boolean>;
  cardsRead: number[];
  quizBest: number;
}
const EMPTY: WowStore = { flags: {}, cardsRead: [], quizBest: 0 };

export function useWowStore(key: string) {
  const [store, setStore] = useState<WowStore>(() => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return { ...EMPTY, flags: {}, cardsRead: [] };
      const p = JSON.parse(raw) as Partial<WowStore>;
      return {
        flags: p.flags && typeof p.flags === "object" ? p.flags : {},
        cardsRead: Array.isArray(p.cardsRead)
          ? p.cardsRead.filter((x): x is number => typeof x === "number") : [],
        quizBest: typeof p.quizBest === "number" && Number.isFinite(p.quizBest)
          ? p.quizBest : 0,
      };
    } catch {
      return { ...EMPTY, flags: {}, cardsRead: [] };
    }
  });
  const update = (fn: (s: WowStore) => WowStore) => {
    setStore((prev) => {
      const next = fn(prev);
      if (next !== prev) {
        try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* private mode */ }
      }
      return next;
    });
  };
  const mark = (flag: string) =>
    update((s) => (s.flags[flag] ? s : { ...s, flags: { ...s.flags, [flag]: true } }));
  return { store, update, mark };
}

export interface ChallengeDef {
  id: string; ar: string; en: string;
  done: (s: WowStore) => boolean;
  progress: (s: WowStore) => string;
}
export const flagChallenge = (id: string, ar: string, en: string): ChallengeDef => ({
  id, ar, en,
  done: (s) => s.flags[id] === true,
  progress: (s) => (s.flags[id] ? "1/1" : "0/1"),
});
export const learnChallenge: ChallengeDef = {
  id: "learn",
  ar: "اقرأ بطاقات التعلّم الست كلها",
  en: "Read all six learn cards",
  done: (s) => s.cardsRead.length >= 6,
  progress: (s) => `${Math.min(s.cardsRead.length, 6)}/6`,
};
export const quizChallenge: ChallengeDef = {
  id: "quiz",
  ar: "هات ٦ من ٨ أو أكثر في الاختبار الختامي",
  en: "Score 6 of 8 or more in the final quiz",
  done: (s) => s.quizBest >= 6,
  progress: (s) => `${Math.min(s.quizBest, 8)}/8`,
};

export interface LearnCard { ar: string; en: string; bAr: string; bEn: string }
export interface QuizQ {
  qAr: string; qEn: string;
  optsAr: string[]; optsEn: string[];
  answer: number; whyAr: string; whyEn: string;
}

export function StationShell({ icon, title, children }: {
  icon: ReactNode; title: string; children: ReactNode;
}) {
  return (
    <section className="level-node exam-arena mt-5 rounded-[2.2rem] p-5">
      <h2 className="flex items-center gap-2.5 font-display text-base font-black text-ink">
        <span className="island-orb icon-medallion h-12 w-12 shrink-0 rounded-full border-2 border-white" style={{ background: "linear-gradient(135deg, var(--accent), color-mix(in srgb, var(--accent) 55%, var(--gold)))" }}>{icon}</span>{title}
      </h2>
      {children}
    </section>
  );
}

export function SliderRow({ label, value, min, max, step, val, set, ariaLabel }: {
  label: string; value: string; min: number; max: number; step: number;
  val: number; set: (n: number) => void; ariaLabel: string;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2 text-sm">
        <span className="font-bold text-ink">{label}</span>
        <span className="shrink-0 rounded-full bg-accentsoft px-2.5 py-0.5 text-xs font-bold text-accent">{value}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={val}
        aria-label={ariaLabel} onChange={(e) => set(Number(e.target.value))}
        className="w-full accent-[var(--accent)]" />
    </div>
  );
}

export function StatCard({ label, value, color }: {
  label: string; value: string; color?: string;
}) {
  return (
    <div className="rounded-2xl border border-line px-2 py-2.5 text-center" style={{ background: "linear-gradient(160deg, var(--accent-soft), var(--surface) 75%)" }}>
      <span className="block text-[11px] font-bold text-dim">{label}</span>
      <span className="block font-display text-sm font-bold"
        style={{ color: color ?? "var(--text)" }}>{value}</span>
    </div>
  );
}

export function ChipRow<T extends string>({ lang, options, value, set, ariaLabel }: {
  lang: Lang;
  options: { id: T; ar: string; en: string }[];
  value: T; set: (v: T) => void; ariaLabel: string;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={ariaLabel}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id}
          onClick={() => set(o.id)}
          className="min-h-10 rounded-full border px-3.5 py-1.5 text-xs font-bold transition active:scale-[0.98]"
          style={value === o.id
            ? { background: "linear-gradient(135deg, var(--accent), color-mix(in srgb, var(--accent) 60%, var(--gold)))", color: "#fff", borderColor: "transparent", boxShadow: "0 8px 18px -10px var(--accent)" }
            : { background: "var(--surface)", color: "var(--text)", borderColor: "var(--border)" }}>
          {L(lang, o.ar, o.en)}
        </button>
      ))}
    </div>
  );
}

export function Meter({ label, pct, color, right }: {
  label: string; pct: number; color: string; right: string;
}) {
  const p = Math.max(0, Math.min(100, pct));
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs font-bold">
        <span className="text-ink">{label}</span>
        <span className="text-dim">{right}</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full" style={{ background: "var(--surface-2)" }}>
        <div className="progress-shine h-full rounded-full transition-all duration-500"
          style={{ width: `${p}%`, background: `linear-gradient(90deg, ${color}, color-mix(in srgb, ${color} 55%, var(--gold)))` }} />
      </div>
    </div>
  );
}

function FinalQuiz({ lang, token, kind, quiz, introAr, introEn, icon, onScore }: {
  lang: Lang; token: string | null; kind: WowKind; quiz: QuizQ[];
  introAr: string; introEn: string; icon: ReactNode;
  onScore: (score: number) => void;
}) {
  const queryClient = useQueryClient();
  const [started, setStarted] = useState(false);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [awarded, setAwarded] = useState<number | null>(null);
  const startedRef = useRef(Date.now());
  const done = started && idx >= quiz.length;
  const q = quiz[idx];

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; durationSec: number }) =>
      await api.recordChallengeResult({
        token: token ?? "",
        kind,
        correct: args.correct,
        total: quiz.length,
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
    setIdx(0); setPicked(null); setScore(0); setAwarded(null);
    startedRef.current = Date.now();
    setStarted(true);
  };
  const pick = (i: number) => {
    if (picked !== null || !q) return;
    setPicked(i);
    if (i === q.answer) setScore((s) => s + 1);
  };
  const next = () => {
    const nextIdx = idx + 1;
    setPicked(null);
    setIdx(nextIdx);
    if (nextIdx >= quiz.length) {
      onScore(score);
      if (token) {
        const dur = Math.max(10, Math.round((Date.now() - startedRef.current) / 1000));
        recordM.mutate({ correct: score, durationSec: dur });
      }
    }
  };

  return (
    <StationShell icon={<GraduationCap className="h-5 w-5" />}
      title={L(lang, "الاختبار الختامي", "Final Quiz")}>
      {started && !done && (
        <p className="mt-1 text-sm font-bold text-dim">
          {fmtNum(lang, idx + 1)}/{fmtNum(lang, quiz.length)}
        </p>
      )}
      {!started && (
        <div className="pop-in mt-3 text-center">
          <p className="text-sm leading-relaxed text-dim">{L(lang, introAr, introEn)}</p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            {icon} {L(lang, "ابدأ الاختبار", "Start the quiz")}
          </button>
        </div>
      )}
      {started && !done && q && (
        <div className="pop-in mt-3" key={idx}>
          <p className="font-display text-lg font-bold leading-relaxed text-ink">
            {L(lang, q.qAr, q.qEn)}
          </p>
          <div className="mt-3 grid gap-2">
            {(lang === "ar" ? q.optsAr : q.optsEn).map((opt, i) => {
              const isAnswer = i === q.answer;
              const isPicked = picked === i;
              return (
                <button key={`${opt}-${i}`} type="button"
                  onClick={() => pick(i)} disabled={picked !== null}
                  className="min-h-12 rounded-2xl border-2 px-4 text-start font-display text-base font-bold text-ink"
                  style={{
                    borderColor: picked !== null && isAnswer ? "var(--good)"
                      : isPicked ? "var(--bad)" : "var(--border)",
                    background: picked !== null && isAnswer ? "var(--good-soft)"
                      : isPicked ? "var(--bad-soft)" : "var(--bg)",
                  }}>
                  <span className="me-2 inline-flex h-7 w-7 items-center justify-center rounded-full align-middle font-display text-xs font-black" style={{ background: picked !== null && isAnswer ? "var(--good)" : isPicked ? "var(--bad)" : "var(--accent-soft)", color: picked !== null && (isAnswer || isPicked) ? "#fff" : "var(--accent)" }}>{lang === "ar" ? ["أ","ب","ج","د","هـ","و"][i] : ["A","B","C","D","E","F"][i]}</span>
                  <span dir="auto" className="inline-block">{opt}</span>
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
          {picked !== null && (
            <div className="pop-in mt-3">
              <p className="rounded-2xl bg-accentsoft px-3 py-2.5 text-sm leading-relaxed text-accent">
                {L(lang, q.whyAr, q.whyEn)}
              </p>
              <button type="button" onClick={next}
                className="mt-2.5 flex min-h-12 w-full items-center justify-center rounded-2xl bg-accent px-4 font-display font-bold text-white">
                {idx + 1 >= quiz.length
                  ? L(lang, "شوف النتيجة", "See the result")
                  : L(lang, "السؤال اللي بعده", "Next question")}
              </button>
            </div>
          )}
        </div>
      )}
      {done && (
        <div className="pop-in mt-3 text-center">
          <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
          <p className="mt-2 font-display text-lg font-bold text-ink">
            {L(lang,
              `جبت ${fmtNum(lang, score)} من ${fmtNum(lang, quiz.length)}`,
              `You scored ${score} of ${quiz.length}`)}
          </p>
          <p className="mt-1 text-sm text-dim" role="status">
            {token
              ? awarded !== null
                ? awarded > 0
                  ? L(lang,
                      `كسبت ${fmtNum(lang, awarded)} نقطة انضافت لنقاطك.`,
                      `You earned ${awarded} points, added to your total.`)
                  : L(lang, "مفيش نقاط المرة دي — جرّب تاني.", "No points this time — try again.")
                : L(lang, "بنحفظ نتيجتك…", "Saving your result…")
              : L(lang,
                  "سجّل دخولك عشان الإجابات الصحيحة تتحول لنقاط.",
                  "Sign in so correct answers turn into points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <RotateCcw className="h-5 w-5" /> {L(lang, "اختبار جديد", "New quiz")}
          </button>
        </div>
      )}
    </StationShell>
  );
}

export interface WowScreenProps {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}

export function WowScreenShell({ lang, theme, onToggleTheme, token, onClose,
  titleAr, titleEn, icon, introAr, introEn, badgeAr, badgeEn,
  store, update, challenges, learnCards, quiz, kind,
  quizIntroAr, quizIntroEn, footnoteAr, footnoteEn, children,
}: WowScreenProps & {
  titleAr: string; titleEn: string; icon: ReactNode;
  introAr: string; introEn: string; badgeAr: string; badgeEn: string;
  store: WowStore;
  update: (fn: (s: WowStore) => WowStore) => void;
  challenges: ChallengeDef[]; learnCards: LearnCard[]; quiz: QuizQ[];
  kind: WowKind; quizIntroAr: string; quizIntroEn: string;
  footnoteAr: string; footnoteEn: string; children: ReactNode;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [openCard, setOpenCard] = useState<number | null>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, []);
  const doneCount = useMemo(
    () => challenges.filter((c) => c.done(store)).length, [challenges, store]);
  const allDone = doneCount === challenges.length;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <span className="shrink-0 text-accent">{icon}</span>
          <span className="truncate">{L(lang, titleAr, titleEn)}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="flex flex-col">
        <section className="interior-hero world-hero min-h-64">
          <img src={worldMapImg} alt="" className="world-hero-img absolute inset-0 h-full w-full object-cover" style={{objectPosition:"50% 52%"}} />
          <div className="absolute inset-0 bg-gradient-to-t from-[#071331]/95 via-[#071331]/38 to-transparent" aria-hidden="true" />
          <span className="hero-orb" style={{ width: 110, height: 110, top: -45, insetInlineEnd: -25, background: "rgba(255,214,120,.35)" }} aria-hidden="true" />
          {[18, 46, 78].map((x, i) => (
            <span key={x} className="hero-sparkle" style={{ width: 5, height: 5, top: `${16 + i * 26}%`, insetInlineStart: `${x}%`, animationDelay: `${i * 0.5}s` }} aria-hidden="true" />
          ))}
          <div className="relative p-5">
          <div className="flex items-start gap-3">
            <span className="icon-medallion h-14 w-14 shrink-0" style={{ background: "linear-gradient(135deg, rgba(255,255,255,.32), rgba(255,255,255,.12))", border: "1px solid rgba(255,255,255,.4)" }}>
              <span className="[&_svg]:h-7 [&_svg]:w-7">{icon}</span>
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-xl font-black leading-tight">{L(lang, titleAr, titleEn)}</p>
              <p className="mt-1 text-sm leading-relaxed text-white/85">{L(lang, introAr, introEn)}</p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            {[
              { v: `${fmtNum(lang, doneCount)}/${fmtNum(lang, challenges.length)}`, l: L(lang, "تحديات خلصت", "Challenges done") },
              { v: fmtNum(lang, learnCards.length), l: L(lang, "بطاقات تعلّم", "Learn cards") },
              { v: fmtNum(lang, quiz.length), l: L(lang, "أسئلة الاختبار", "Quiz questions") },
            ].map((x) => (
              <div key={x.l} className="hero-stat px-2 py-2.5">
                <p className="font-display text-base font-black leading-none">{x.v}</p>
                <p className="mt-1 text-[11px] font-bold text-white/80">{x.l}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-2">
            <Target className="h-4 w-4 shrink-0" />
            <div className="h-2.5 flex-1 overflow-hidden rounded-full" style={{ background: "rgba(255,255,255,.28)" }}>
              <div className="progress-shine h-2.5 rounded-full transition-all duration-500"
                style={{ width: `${(doneCount / challenges.length) * 100}%`, background: "linear-gradient(90deg,#ffd678,var(--gold))" }} />
            </div>
            <span className="text-sm font-black">
              {fmtNum(lang, doneCount)}/{fmtNum(lang, challenges.length)}
            </span>
          </div>
          </div>
          {allDone && (
            <p className="pop-in relative mx-5 mb-5 flex items-center gap-2 rounded-2xl p-3 font-display text-sm font-black text-white"
              style={{ background: "linear-gradient(135deg, rgba(243,201,92,.95), var(--gold))", textShadow: "0 1px 6px rgba(0,0,0,.25)" }} role="status">
              <Award className="h-5 w-5 shrink-0" />
              {L(lang,
                `شارة «${badgeAr}» — خلّصت التحديات الستة كلها!`,
                `The “${badgeEn}” badge — you finished all six challenges!`)}
            </p>
          )}
        </section>

        <nav className="journey-path mt-5 grid grid-cols-4 gap-2" aria-label={L(lang,"مراحل الميزة","Feature stages")}>
          {[
            {n:1,label:L(lang,"المحطة","Station"),done:true},
            {n:2,label:L(lang,"التعلّم","Learn"),done:store.cardsRead.length>=6},
            {n:3,label:L(lang,"الاختبار","Quiz"),done:store.quizBest>=6},
            {n:4,label:L(lang,"الشارة","Badge"),done:allDone},
          ].map((st)=>(
            <span key={st.n} className="relative z-10 flex flex-col items-center gap-1 text-center">
              <span className="island-orb flex h-12 w-12 items-center justify-center rounded-full border-2 border-white font-display text-base font-black text-white shadow-xl" style={{background:st.done?"linear-gradient(145deg,#2fe0bd,#047857)":"linear-gradient(145deg,#818cf8,#312e81)"}}>{st.done?<Check className="h-6 w-6"/>:fmtNum(lang,st.n)}</span>
              <span className="text-xs font-black text-ink">{st.label}</span>
            </span>
          ))}
        </nav>
        {children}

        <StationShell icon={<BookOpen className="h-5 w-5" />}
          title={L(lang, "بطاقات التعلّم", "Learn Cards")}>
          <div className="journey-path mt-3 grid gap-3 ps-2">
            {learnCards.map((c, i) => {
              const read = store.cardsRead.includes(i);
              const open = openCard === i;
              return (
                <div key={c.en} className="overflow-hidden rounded-2xl border border-line" style={{ background: read ? "linear-gradient(150deg, var(--good-soft), var(--surface) 65%)" : "linear-gradient(150deg, var(--accent-soft), var(--surface) 60%)" }}>
                  <button type="button" aria-expanded={open}
                    onClick={() => {
                      setOpenCard(open ? null : i);
                      if (!read) update((s) =>
                        s.cardsRead.includes(i) ? s : { ...s, cardsRead: [...s.cardsRead, i] });
                    }}
                    className="flex min-h-12 w-full items-center gap-2 px-3.5 py-2.5 text-start">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                      style={{
                        background: read ? "var(--good-soft)" : "var(--surface-2)",
                        color: read ? "var(--good)" : "var(--dim)",
                      }}>
                      {read ? <Check className="h-4 w-4" /> : <span className="font-display text-xs font-black">{fmtNum(lang, i + 1)}</span>}
                    </span>
                    <span className="flex-1 font-display text-sm font-bold text-ink">
                      {L(lang, c.ar, c.en)}
                    </span>
                  </button>
                  {open && (
                    <p className="pop-in px-3.5 pb-3.5 text-sm leading-relaxed text-dim">
                      {L(lang, c.bAr, c.bEn)}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </StationShell>

        <FinalQuiz lang={lang} token={token} kind={kind} quiz={quiz}
          introAr={quizIntroAr} introEn={quizIntroEn} icon={icon}
          onScore={(sc) => update((s) => ({ ...s, quizBest: Math.max(s.quizBest, sc) }))} />

        <section className="level-node exam-arena mt-5 rounded-[2.2rem] p-5">
          <h2 className="flex items-center gap-2.5 font-display text-base font-black text-ink">
            <span className="island-orb icon-medallion h-12 w-12 shrink-0 rounded-full border-2 border-white" style={{ background: "linear-gradient(135deg,#f3c95c,var(--gold))" }}><Trophy className="h-5 w-5" /></span>
            {L(lang, "التحديات", "Challenges")}
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            {challenges.map((c) => {
              const done = c.done(store);
              return (
                <li key={c.id}
                  className="flex items-center gap-2.5 rounded-2xl border border-line px-3.5 py-2.5"
                  style={{ background: done ? "linear-gradient(140deg, var(--good-soft), var(--surface) 70%)" : "var(--bg)" }}>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                    style={{
                      background: done ? "var(--good-soft)" : "var(--surface-2)",
                      color: done ? "var(--good)" : "var(--dim)",
                    }}>
                    {done ? <Check className="h-4 w-4" /> : <Target className="h-4 w-4" />}
                  </span>
                  <span className="flex-1 text-sm font-bold text-ink">{L(lang, c.ar, c.en)}</span>
                  <span className="shrink-0 font-display text-sm font-black text-dim" dir="ltr">
                    {lang === "ar" ? arDigits(c.progress(store)) : c.progress(store)}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <span>{L(lang, footnoteAr, footnoteEn)}</span>
          </p>
        </section>
      </div>
    </main>
  );
}
