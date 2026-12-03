// تحديات سريعة — two timed quick challenges:
//   • الحساب الذهني (mental math): 60 seconds of generated arithmetic
//     at three difficulties; the faster and more accurate, the better.
//     +2 points per correct answer, awarded server-side.
//   • الإملاء (dictation): the platform speaks a word (Arabic or
//     English, via the device voice) and the student types it; the
//     correct spelling is revealed after each try. +2 points per
//     correct word, awarded server-side. When the device has no
//     speech voice, a meaning hint + first letter stand in honestly.

import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
Calculator, ChevronLeft, ChevronRight, Clock, Moon, PenLine,
Play, Sun, Trophy, Volume2,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
type Diff = "easy" | "normal" | "hard";

// ---------------- mental math ----------------

function genQuestion(diff: Diff): { text: string; answer: number } {
  const r = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
  if (diff === "easy") {
    const a = r(2, 30); const b = r(2, 30);
    return Math.random() < 0.5
      ? { text: `${a} + ${b}`, answer: a + b }
      : { text: `${Math.max(a, b)} − ${Math.min(a, b)}`, answer: Math.max(a, b) - Math.min(a, b) };
  }
  if (diff === "normal") {
    const kind = r(0, 3);
    if (kind === 0) { const a = r(15, 99); const b = r(15, 99); return { text: `${a} + ${b}`, answer: a + b }; }
    if (kind === 1) { const a = r(3, 12); const b = r(3, 12); return { text: `${a} × ${b}`, answer: a * b }; }
    if (kind === 2) { const a = r(40, 200); const b = r(15, 90); return { text: `${a} − ${b}`, answer: a - b }; }
    const b = r(3, 9); const ans = r(3, 12); return { text: `${b * ans} ÷ ${b}`, answer: ans };
  }
  const kind = r(0, 3);
  if (kind === 0) { const a = r(11, 19); return { text: `${a}²`, answer: a * a }; }
  if (kind === 1) { const a = r(12, 25); const b = r(4, 9); return { text: `${a} × ${b}`, answer: a * b }; }
  if (kind === 2) { const a = r(100, 500); const b = r(50, 300); return { text: `${a} + ${b}`, answer: a + b }; }
  const a = r(3, 15); const b = r(3, 15); const c = r(2, 20);
  return { text: `${a} × ${b} + ${c}`, answer: a * b + c };
}

function MentalMath({ lang, token }: { lang: Lang; token: string | null }) {
  const queryClient = useQueryClient();
  const [diff, setDiff] = useState<Diff>("easy");
  const [phase, setPhase] = useState<"idle" | "playing" | "done">("idle");
  const [timeLeft, setTimeLeft] = useState(60);
  const [q, setQ] = useState<{ text: string; answer: number } | null>(null);
  const [input, setInput] = useState("");
  const [correct, setCorrect] = useState(0);
  const [total, setTotal] = useState(0);
  const [flash, setFlash] = useState<"good" | "bad" | null>(null);
  const [awarded, setAwarded] = useState<number | null>(null);
  const startedRef = useRef(0);
  const stateRef = useRef({ correct: 0, total: 0 });
  stateRef.current = { correct, total };

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; total: number; durationSec: number }) =>
      await api.recordChallengeResult({ token: token ?? undefined, kind: "mental", correct: args.correct, total: args.total, durationSec: args.durationSec, localDate: localToday() }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    },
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
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const start = () => {
    setCorrect(0); setTotal(0); setInput(""); setAwarded(null); setFlash(null);
    setTimeLeft(60); setQ(genQuestion(diff)); startedRef.current = Date.now();
    setPhase("playing");
  };

  const submit = () => {
    if (!q || input.trim() === "") return;
    const ok = Number(input) === q.answer;
    setTotal((v) => v + 1);
    if (ok) setCorrect((v) => v + 1);
    setFlash(ok ? "good" : "bad");
    setTimeout(() => setFlash(null), 350);
    setInput("");
    setQ(genQuestion(diff));
  };

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Calculator className="h-5 w-5 text-accent" /> {L(lang, "الحساب الذهني", "Mental Math")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, "60 ثانية: حل أكبر عدد من العمليات صح. كل إجابة صحيحة بنقطتين.", "60 seconds: solve as many as you can, correctly. Each correct answer earns 2 points.")}
      </p>
      <div className="mt-3 flex gap-2" role="group" aria-label={L(lang, "مستوى الصعوبة", "Difficulty")}>
        {(["easy", "normal", "hard"] as Diff[]).map((d) => (
          <button key={d} type="button" disabled={phase === "playing"} onClick={() => setDiff(d)}
            className="min-h-10 flex-1 rounded-xl text-sm font-bold disabled:opacity-50"
            style={diff === d ? { background: "var(--accent)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)" }}>
            {d === "easy" ? L(lang, "سهل", "Easy") : d === "normal" ? L(lang, "متوسط", "Medium") : L(lang, "صعب", "Hard")}
          </button>
        ))}
      </div>

      {phase === "idle" && (
        <button type="button" onClick={start}
          className="mt-4 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3 font-display font-bold text-white">
          <Play className="h-5 w-5" /> {L(lang, "ابدأ الجولة", "Start the round")}
        </button>
      )}

      {phase === "playing" && q && (
        <div className="pop-in mt-4">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 rounded-full px-3 py-1 font-display font-black"
              style={{ background: timeLeft <= 10 ? "var(--bad-soft)" : "var(--gold-soft)", color: timeLeft <= 10 ? "var(--bad)" : "var(--gold)" }}>
              <Clock className="h-4 w-4" /> {timeLeft}s
            </span>
            <span className="text-sm font-bold text-dim">{L(lang, `صح: ${correct} · الكل: ${total}`, `Correct: ${correct} · Total: ${total}`)}</span>
          </div>
          <p className="mt-4 text-center font-display text-4xl font-black tracking-wide text-ink" dir="ltr">{q.text} = ؟</p>
          <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="mt-4 flex gap-2">
            <label className="sr-only" htmlFor="mental-answer">{L(lang, "الإجابة", "Answer")}</label>
            <input id="mental-answer" type="number" inputMode="numeric" dir="ltr" autoFocus value={input}
              onChange={(e) => setInput(e.target.value)}
              className="min-h-13 w-full rounded-xl border-2 px-3.5 text-center font-display text-xl font-black text-ink outline-none"
              style={{ borderColor: flash === "good" ? "var(--good)" : flash === "bad" ? "var(--bad)" : "var(--border)", background: "var(--bg)" }} />
            <button type="submit" className="min-h-13 shrink-0 rounded-xl bg-accent px-5 font-display font-bold text-white">
              {L(lang, "التالي", "Next")}
            </button>
          </form>
        </div>
      )}

      {phase === "done" && (
        <div className="pop-in mt-4 text-center">
          <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
          <p className="mt-2 font-display text-lg font-bold text-ink">
            {L(lang, `جبت ${correct} صح من ${total}`, `You got ${correct} of ${total} right`)}
          </p>
          <p className="mt-1 text-sm text-dim" role="status">
            {token
              ? awarded !== null
                ? L(lang, `كسبت ${awarded} نقطة انضافت لنقاطك.`, `You earned ${awarded} points, added to your total.`)
                : L(lang, "بنحفظ نتيجتك…", "Saving your result…")
              : L(lang, "سجّل دخولك عشان الإجابات الصحيحة تتحول لنقاط.", "Sign in so correct answers turn into points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 min-h-12 w-full rounded-2xl bg-accent px-4 font-display font-bold text-white">
            {L(lang, "جولة كمان", "Another round")}
          </button>
        </div>
      )}
    </section>
  );
}

// ---------------- dictation ----------------

interface DictWord { word: string; hintAr: string; hintEn: string }
const WORDS_AR: DictWord[] = [
  { word: "المكتبة", hintAr: "مكان نقرأ ونستعير منه الكتب", hintEn: "Where we read and borrow books" },
  { word: "المدرسة", hintAr: "مكان التعلم", hintEn: "Place of learning" },
  { word: "الاستقبال", hintAr: "قبول الضيوف والترحيب بهم", hintEn: "Welcoming guests" },
  { word: "الامتحان", hintAr: "اختبار في آخر الدرس أو الترم", hintEn: "A test at the end of a lesson or term" },
  { word: "المثابرة", hintAr: "الاستمرار وعدم الاستسلام", hintEn: "Persistence, never giving up" },
  { word: "الإسكندرية", hintAr: "مدينة ساحلية عروس البحر المتوسط", hintEn: "The Mediterranean coastal city" },
  { word: "المستشفى", hintAr: "مكان علاج المرضى", hintEn: "Where patients are treated" },
  { word: "الاستقلال", hintAr: "تحرر الوطن وعدم تبعيته", hintEn: "A nation's freedom" },
  { word: "القراءة", hintAr: "هواية الكتب", hintEn: "The books hobby" },
  { word: "الاجتهاد", hintAr: "بذل الجهد في المذاكرة", hintEn: "Working hard at studying" },
  { word: "المسؤولية", hintAr: "تحمل نتيجة أفعالنا", hintEn: "Owning the results of our actions" },
  { word: "التكنولوجيا", hintAr: "علم الأجهزة والحواسيب الحديثة", hintEn: "Modern devices and computing" },
];
const WORDS_EN: DictWord[] = [
  { word: "beautiful", hintAr: "جميل", hintEn: "Pretty, lovely" },
  { word: "because", hintAr: "لأن", hintEn: "For the reason that" },
  { word: "library", hintAr: "مكتبة", hintEn: "Where books are kept" },
  { word: "tomorrow", hintAr: "غداً", hintEn: "The day after today" },
  { word: "knowledge", hintAr: "معرفة", hintEn: "What we learn and know" },
  { word: "different", hintAr: "مختلف", hintEn: "Not the same" },
  { word: "important", hintAr: "مهم", hintEn: "Of great value" },
  { word: "question", hintAr: "سؤال", hintEn: "Something we ask" },
  { word: "elephant", hintAr: "فيل", hintEn: "The big grey animal" },
  { word: "chocolate", hintAr: "شوكولاتة", hintEn: "A sweet brown treat" },
];

function speakWord(word: string, dictLang: "ar" | "en") {
  try {
    const synth = window.speechSynthesis;
    if (!synth) return false;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(word);
    u.lang = dictLang === "ar" ? "ar-EG" : "en-US";
    u.rate = 0.85;
    synth.speak(u);
    return true;
  } catch { return false; }
}

function Dictation({ lang, token }: { lang: Lang; token: string | null }) {
  const queryClient = useQueryClient();
  const [dictLang, setDictLang] = useState<"ar" | "en">(lang === "ar" ? "ar" : "en");
  const words = dictLang === "ar" ? WORDS_AR : WORDS_EN;
  const [phase, setPhase] = useState<"idle" | "playing" | "done">("idle");
  const [idx, setIdx] = useState(0);
  const [order, setOrder] = useState<number[]>([]);
  const [input, setInput] = useState("");
  const [checked, setChecked] = useState<boolean | null>(null);
  const [correct, setCorrect] = useState(0);
  const [awarded, setAwarded] = useState<number | null>(null);
  const startedRef = useRef(0);
  const current: DictWord | null = order.length > 0 ? (words[order[idx] ?? 0] ?? null) : null;

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; total: number; durationSec: number }) =>
      await api.recordChallengeResult({ token: token ?? undefined, kind: "dictation", correct: args.correct, total: args.total, durationSec: args.durationSec, localDate: localToday() }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    },
  });

  const start = () => {
    const shuffled = words.map((_, i) => i).sort(() => Math.random() - 0.5).slice(0, 8);
    setOrder(shuffled); setIdx(0); setInput(""); setChecked(null); setCorrect(0); setAwarded(null);
    startedRef.current = Date.now();
    setPhase("playing");
    const first = words[shuffled[0] ?? 0];
    if (first) setTimeout(() => speakWord(first.word, dictLang), 300);
  };

  const check = () => {
    if (!current || checked !== null) return;
    const ok = input.trim().toLowerCase() === current.word.toLowerCase();
    setChecked(ok);
    if (ok) setCorrect((c) => c + 1);
  };

  const next = () => {
    if (idx + 1 >= order.length) {
      setPhase("done");
      const dur = Math.max(10, Math.round((Date.now() - startedRef.current) / 1000));
      if (token) recordM.mutate({ correct, total: order.length, durationSec: dur });
      return;
    }
    const ni = idx + 1;
    setIdx(ni); setInput(""); setChecked(null);
    const w = words[order[ni] ?? 0];
    if (w) setTimeout(() => speakWord(w.word, dictLang), 250);
  };

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <PenLine className="h-5 w-5 text-accent" /> {L(lang, "الإملاء السريع", "Speed Dictation")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, "اسمع الكلمة واكتبها صح. 8 كلمات في الجولة، وكل كلمة صحيحة بنقطتين. لو الصوت مش متاح، هتلاقي تلميحاً للمعنى وأول حرف.",
          "Listen to the word and type it correctly. 8 words per round, 2 points per correct word. If speech is unavailable, you get a meaning hint and the first letter.")}
      </p>
      <div className="mt-3 flex gap-2" role="group" aria-label={L(lang, "لغة الإملاء", "Dictation language")}>
        {(["ar", "en"] as const).map((d) => (
          <button key={d} type="button" disabled={phase === "playing"} onClick={() => setDictLang(d)}
            className="min-h-10 flex-1 rounded-xl text-sm font-bold disabled:opacity-50"
            style={dictLang === d ? { background: "var(--accent)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)" }}>
            {d === "ar" ? L(lang, "إملاء عربي", "Arabic dictation") : L(lang, "إملاء إنجليزي", "English dictation")}
          </button>
        ))}
      </div>

      {phase === "idle" && (
        <button type="button" onClick={start}
          className="mt-4 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3 font-display font-bold text-white">
          <Play className="h-5 w-5" /> {L(lang, "ابدأ الإملاء", "Start dictation")}
        </button>
      )}

      {phase === "playing" && current && (
        <div className="pop-in mt-4">
          <p className="text-sm font-bold text-dim">{L(lang, `كلمة ${idx + 1} من ${order.length} · صح حتى دلوقتي: ${correct}`, `Word ${idx + 1} of ${order.length} · Correct so far: ${correct}`)}</p>
          <button type="button" onClick={() => speakWord(current.word, dictLang)}
            className="mt-3 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl font-display font-bold text-white"
            style={{ background: "var(--gold)" }}>
            <Volume2 className="h-5.5 w-5.5" /> {L(lang, "اسمع الكلمة", "Listen to the word")}
          </button>
          <p className="mt-2 text-center text-sm text-dim">
            {L(lang, `تلميح: ${current.hintAr} · بتبدأ بحرف «${current.word.charAt(0)}» وطولها ${current.word.length} حرف`,
              `Hint: ${current.hintEn} · starts with “${current.word.charAt(0)}”, ${current.word.length} letters`)}
          </p>
          <form onSubmit={(e) => { e.preventDefault(); if (checked === null) check(); else next(); }} className="mt-3">
            <label className="sr-only" htmlFor="dict-input">{L(lang, "اكتب الكلمة", "Type the word")}</label>
            <input id="dict-input" type="text" autoFocus value={input} disabled={checked !== null}
              onChange={(e) => setInput(e.target.value)}
              dir={dictLang === "ar" ? "rtl" : "ltr"}
              className="min-h-13 w-full rounded-xl border-2 px-3.5 text-center font-display text-xl font-bold text-ink outline-none disabled:opacity-70"
              style={{ borderColor: checked === null ? "var(--border)" : checked ? "var(--good)" : "var(--bad)", background: "var(--bg)" }} />
            {checked !== null && (
              <p className="mt-2 text-center text-sm font-bold" role="status" style={{ color: checked ? "var(--good)" : "var(--bad)" }}>
                {checked
                  ? L(lang, "صح تماماً! أحسنت", "Exactly right! Well done")
                  : L(lang, `الإملاء الصحيح: ${current.word}`, `Correct spelling: ${current.word}`)}
              </p>
            )}
            <button type="submit" disabled={checked === null && input.trim() === ""}
              className="mt-3 min-h-12 w-full rounded-2xl bg-accent px-4 font-display font-bold text-white disabled:opacity-50">
              {checked === null ? L(lang, "تأكيد", "Check") : idx + 1 >= order.length ? L(lang, "النتيجة", "See result") : L(lang, "الكلمة اللي بعدها", "Next word")}
            </button>
          </form>
        </div>
      )}

      {phase === "done" && (
        <div className="pop-in mt-4 text-center">
          <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
          <p className="mt-2 font-display text-lg font-bold text-ink">
            {L(lang, `كتبت ${correct} كلمات صح من ${order.length}`, `You spelled ${correct} of ${order.length} words right`)}
          </p>
          <p className="mt-1 text-sm text-dim" role="status">
            {token
              ? awarded !== null
                ? L(lang, `كسبت ${awarded} نقطة انضافت لنقاطك.`, `You earned ${awarded} points, added to your total.`)
                : L(lang, "بنحفظ نتيجتك…", "Saving your result…")
              : L(lang, "سجّل دخولك عشان الكلمات الصح تتحول لنقاط.", "Sign in so correct words turn into points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 min-h-12 w-full rounded-2xl bg-accent px-4 font-display font-bold text-white">
            {L(lang, "جولة كمان", "Another round")}
          </button>
        </div>
      )}
    </section>
  );
}

// ---------------- screen shell ----------------

export function SpeedScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Clock className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "تحديات سريعة", "Quick Challenges")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>
      <div className="flex flex-col gap-4">
        <MentalMath lang={lang} token={token} />
        <Dictation lang={lang} token={token} />
      </div>
    </main>
  );
}
