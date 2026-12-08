// امتحان شفوي مع الروبوت — an oral exam with the robot.
//
// The robot asks real questions from the student's own subject bank
// out loud, in the platform's natural production voice
// (getOralExamAudio — never the device synthesizer), and the student
// answers in their own words: spoken into the microphone (the
// browser's speech recognizer transcribes, via voice.ts) or typed
// where the browser has no speech input. The platform grades each
// spoken answer against the question's own correct answer and
// explanation (evaluateOralAnswer — the answer key never reaches the
// client before grading), shows the verdict, score and correction,
// and can read the correction aloud too. The sitting itself is
// stateless: (bankId, seed, count) re-derive it server-side on every
// call, exactly like the read-aloud question audio.

import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
CheckCircle2, ChevronLeft, ChevronRight, CircleAlert, Loader2, MessagesSquare,
Mic, Moon, RotateCcw, Send, Square, Sun, Volume2, XCircle,
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import { isStaticEdition } from "./edition";
import { t, type Lang } from "./i18n";
import { SubjectPicker } from "./SubjectPicker";
import { SegmentSpeaker, speechLangOf, speechRecognitionSupported, startListening, type ListenHandle } from "./voice";
import robotWave from "./assets/robot-wave.webp";
import robotThink from "./assets/robot-think.webp";
import robotHappy from "./assets/robot-happy.webp";

// GitHub Pages edition: the sitting's speech is composed locally
// (the question text for "question"; the bank's own correct answer +
// explanation — re-derived from the sitting coordinates — for the
// "answer" correction) and spoken by the browser's own voice.
const STATIC_VOICE = isStaticEdition();

const FIELDS = actionFields<typeof Actions>();

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
type EvalResult = ApiResponse<typeof api, "evaluateOralAnswer">;

interface Sitting {
  bankId: string;
  seed: number;
  count: number;
  questions: { q: string }[];
}

const COUNT_CHOICES = [3, 5, 8, 10];

/** The recognizer language follows the question's own script: an
 *  Arabic question is answered in Arabic, a Latin-script one in
 *  English — the same rule the server uses to pick the voice. */
function questionLangOf(q: string): "ar-EG" | "en-US" {
  const arabic = (q.match(/[؀-ۿ]/g) ?? []).length;
  const latin = (q.match(/[A-Za-zÀ-ÿ]/g) ?? []).length;
  return latin > arabic ? "en-US" : "ar-EG";
}

export function OralExamScreen({ lang, theme, onToggleTheme, token, user, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string;
  user: MeUser;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const NextIcon = lang === "ar" ? ChevronLeft : ChevronRight;
  const nf = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");

  const [grade, setGrade] = useState(user.grade ?? "prim1");
  const [subject, setSubject] = useState("arabic");
  const [count, setCount] = useState(5);
  const [sitting, setSitting] = useState<Sitting | null>(null);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<(EvalResult | null)[]>([]);
  const [heard, setHeard] = useState("");
  const [typed, setTyped] = useState("");
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [audioFailed, setAudioFailed] = useState(false);
  const [startError, setStartError] = useState(false);
  const [finished, setFinished] = useState(false);

  const supported = speechRecognitionSupported();
  const listenRef = useRef<ListenHandle | null>(null);
  const heardRef = useRef("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const speakerRef = useRef<SegmentSpeaker | null>(null);
  const playSessionRef = useRef(0);

  const stopAudio = () => {
    playSessionRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
    speakerRef.current?.stop();
    setSpeaking(false);
  };

  /** Plays one kind of sitting speech ("question" or the "answer"
   *  correction) part by part, like every platform voice. */
  const playSpeech = async (s: Sitting, idx: number, kind: "question" | "answer") => {
    stopAudio();
    const session = ++playSessionRef.current;
    setAudioFailed(false);
    setSpeaking(true);
    if (STATIC_VOICE) {
      // Compose the same spoken texts the server composes
      // (oralSpeech): the question alone, or the correction.
      try {
        let text: string;
        let speechLang: "ar" | "en";
        if (kind === "question") {
          const qText = s.questions[idx]?.q ?? "";
          speechLang = speechLangOf(qText);
          text = speechLang === "ar" ? `السؤال رقم ${idx + 1}: ${qText}` : `Question ${idx + 1}: ${qText}`;
        } else {
          const exam = await api.startExam({ token, bankId: s.bankId, count: s.count, seed: s.seed });
          if (session !== playSessionRef.current) return;
          const q = exam.questions[idx];
          if (!q) throw new Error("question_not_found");
          const correct = (q.options[q.answer] ?? "").replace(/\s+/g, " ").trim();
          const why = q.why.replace(/\s+/g, " ").trim();
          speechLang = speechLangOf([q.q, ...q.options].join(" "));
          text = speechLang === "ar"
            ? `الإجابة الصحيحة: ${correct}. ${why}`
            : `The correct answer: ${correct}. ${why}`;
        }
        if (!speakerRef.current) {
          speakerRef.current = new SegmentSpeaker((speaking) => {
            if (!speaking) setSpeaking(false);
          });
        }
        const ok = speakerRef.current.speakSegments([text], speechLang, 0, () => undefined);
        if (!ok) {
          setSpeaking(false);
          setAudioFailed(true);
        }
      } catch {
        if (session === playSessionRef.current) {
          setSpeaking(false);
          setAudioFailed(true);
        }
      }
      return;
    }
    const el = new Audio();
    el.preload = "auto";
    audioRef.current = el;
    let part = 0;
    let total = Number.POSITIVE_INFINITY;
    let playedAny = false;
    while (session === playSessionRef.current && part < total) {
      let res: { ok: boolean; url: string | null; total: number };
      try {
        res = await api.getOralExamAudio({
          token, bankId: s.bankId, seed: s.seed, count: s.count, index: idx, kind, part,
        });
      } catch {
        res = { ok: false, url: null, total: 0 };
      }
      if (session !== playSessionRef.current) return;
      total = res.total;
      if (!res.ok || !res.url) break;
      el.src = res.url;
      const done = new Promise<void>((resolve) => {
        el.onended = () => resolve();
        el.onerror = () => resolve();
      });
      try {
        await el.play();
        playedAny = true;
      } catch {
        break;
      }
      await done;
      if (session !== playSessionRef.current) return;
      part += 1;
    }
    if (session === playSessionRef.current) {
      audioRef.current = null;
      setSpeaking(false);
      if (!playedAny) setAudioFailed(true);
    }
  };

  const startM = useMutation({
    mutationFn: async () => {
      const seed = Math.floor(Math.random() * 1_000_000_000);
      const bankId = `${grade}-${subject}`;
      const res = await api.startOralExam({ token, bankId, count, seed });
      return { sitting: { bankId, seed, count, questions: res.questions } satisfies Sitting };
    },
    onSuccess: ({ sitting: s }) => {
      setStartError(false);
      setSitting(s);
      setIndex(0);
      setResults(new Array(s.questions.length).fill(null));
      setHeard("");
      setTyped("");
      setFinished(false);
      void playSpeech(s, 0, "question");
    },
    onError: () => setStartError(true),
  });

  const evalM = useMutation({
    mutationFn: async (args: { s: Sitting; idx: number; text: string }) =>
      await api.evaluateOralAnswer({
        token, bankId: args.s.bankId, seed: args.s.seed, count: args.s.count,
        index: args.idx, heard: args.text, lang,
      }),
    onSuccess: (res, args) => {
      setResults((prev) => {
        const next = [...prev];
        next[args.idx] = res;
        return next;
      });
    },
  });

  const submitAnswer = (text: string) => {
    if (!sitting) return;
    const trimmed = text.trim();
    if (trimmed.length < 1 || evalM.isPending) return;
    evalM.mutate({ s: sitting, idx: index, text: trimmed });
  };

  const toggleMic = () => {
    if (!sitting) return;
    if (listening) {
      listenRef.current?.stop();
      return;
    }
    const q = sitting.questions[index];
    if (!q) return;
    heardRef.current = "";
    setHeard("");
    const handle = startListening({
      lang: questionLangOf(q.q),
      onText: (text) => {
        heardRef.current = text;
        setHeard(text);
      },
      onEnd: () => {
        setListening(false);
        listenRef.current = null;
        const text = heardRef.current.trim();
        if (text.length >= 1) submitAnswer(text);
      },
    });
    if (handle) {
      listenRef.current = handle;
      setListening(true);
    }
  };

  // Stop mic + voice if the screen goes away mid-sitting.
  useEffect(() => () => {
    listenRef.current?.stop();
    playSessionRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
    }
  }, []);

  const current = sitting?.questions[index] ?? null;
  const result = results[index] ?? null;
  const answeredCount = results.filter(Boolean).length;
  const totalScore = results.reduce((sum, r) => sum + (r ? r.score : 0), 0);
  const avgScore = answeredCount > 0 ? Math.round(totalScore / answeredCount) : 0;

  const goNext = () => {
    if (!sitting) return;
    stopAudio();
    listenRef.current?.stop();
    setListening(false);
    setHeard("");
    setTyped("");
    evalM.reset();
    if (index + 1 >= sitting.questions.length) {
      setFinished(true);
    } else {
      const next = index + 1;
      setIndex(next);
      void playSpeech(sitting, next, "question");
    }
  };

  const restart = () => {
    stopAudio();
    listenRef.current?.stop();
    setListening(false);
    setSitting(null);
    setFinished(false);
    setResults([]);
    setHeard("");
    setTyped("");
    evalM.reset();
  };

  const robotImg = evalM.isPending
    ? robotThink
    : result && result.verdict === "correct"
      ? robotHappy
      : robotWave;

  const verdictChip = (r: EvalResult) => {
    if (r.verdict === "correct") {
      return (
        <span className="flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-black" style={{ background: "var(--good-soft)", color: "var(--good)" }}>
          <CheckCircle2 className="h-4 w-4" /> {L(lang, "إجابة صحيحة", "Correct")}
        </span>
      );
    }
    if (r.verdict === "partial") {
      return (
        <span className="flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-black" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
          <CircleAlert className="h-4 w-4" /> {L(lang, "إجابة ناقصة", "Partly right")}
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-black" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
        <XCircle className="h-4 w-4" /> {L(lang, "إجابة خطأ", "Not right")}
      </span>
    );
  };

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <MessagesSquare className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "امتحان شفوي مع الروبوت", "Oral Exam with the Robot")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {/* ---------- setup ---------- */}
      {!sitting && (
        <div>
          <div className="mb-4 flex items-center gap-3 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <img src={robotWave} alt="" className="anim-bot-float h-20 w-auto shrink-0 select-none" draggable={false} />
            <p className="text-sm leading-relaxed text-ink">
              {L(lang,
                "الروبوت هيسألك أسئلة من المادة بصوته، وانت تجاوب بصوتك بكلماتك الخاصة — وهو هيقيّم إجابتك ويصححها لك فوراً. مفيش اختيارات: الامتحان الشفوي بيقيس فهمك الحقيقي.",
                "The robot will ask you questions from the subject out loud, and you answer in your own words with your voice — it grades your answer and corrects it on the spot. No choices: an oral exam measures your real understanding.")}
            </p>
          </div>

          <p className="mb-2 text-sm font-bold text-ink">{L(lang, "اختر المادة", "Pick the subject")}</p>
          <SubjectPicker lang={lang} grade={grade} subject={subject}
            onChange={(g, s) => { setGrade(g); setSubject(s); }} />

          <p className="mb-2 mt-5 text-sm font-bold text-ink">{L(lang, "عدد الأسئلة", "Number of questions")}</p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={L(lang, "عدد الأسئلة", "Number of questions")}>
            {COUNT_CHOICES.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={count === c}
                onClick={() => setCount(c)}
                className="min-h-11 rounded-full border-2 px-5 font-bold"
                style={count === c
                  ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
                  : { borderColor: "var(--border)", color: "var(--ink)" }}>
                {nf.format(c)}
              </button>
            ))}
          </div>

          {startError && (
            <p className="mt-4 rounded-xl px-3 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">
              {L(lang, "الامتحان ما بدأش — حاول تاني.", "The exam didn't start — please try again.")}
            </p>
          )}
          <button type="button" onClick={() => startM.mutate()} disabled={startM.isPending}
            className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-black text-white transition active:scale-[0.99] disabled:opacity-60">
            {startM.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Mic className="h-5 w-5" />}
            {L(lang, "ابدأ الامتحان الشفوي", "Start the oral exam")}
          </button>
        </div>
      )}

      {/* ---------- summary ---------- */}
      {sitting && finished && (
        <div>
          <section className="pop-in rounded-3xl border border-line bg-surface p-5 text-center shadow-sm">
            <img src={robotHappy} alt="" className="anim-bot-bounce mx-auto h-24 w-auto select-none" draggable={false} />
            <p className="mt-2 font-display text-xl font-black text-ink">
              {L(lang, "خلّصت الامتحان الشفوي!", "You finished the oral exam!")}
            </p>
            <p className="mt-1 text-sm text-dim">
              {L(lang, `درجتك: ${nf.format(avgScore)} من ١٠٠ في ${nf.format(answeredCount)} أسئلة`,
                `Your score: ${avgScore} out of 100 across ${answeredCount} questions`)}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-ink">
              {avgScore >= 85
                ? L(lang, "ممتاز! فهمك للمادة قوي وبتعبّر عنه بكلماتك.", "Excellent! Your understanding is strong and you express it in your own words.")
                : avgScore >= 50
                  ? L(lang, "كويس! راجع التصحيحات اللي تحت وجرّب تاني وهتتحسن.", "Good! Review the corrections below and try again — you'll improve.")
                  : L(lang, "لا بأس — راجع التصحيحات وذاكر الشرح، وبعدين جرّب امتحان جديد.", "That's okay — review the corrections, study the explanations, then try a new exam.")}
            </p>
          </section>

          <div className="mt-4 flex flex-col gap-2.5">
            {sitting.questions.map((q, i) => {
              const r = results[i] ?? null;
              return (
                <div key={i} className="rounded-2xl border border-line bg-surface p-3.5 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 flex-1 text-sm font-bold leading-relaxed text-ink">
                      {nf.format(i + 1)}. {q.q}
                    </p>
                    {r && (
                      <span className="shrink-0 rounded-full bg-accentsoft px-2.5 py-1 text-xs font-black text-accent">
                        {nf.format(r.score)}٪
                      </span>
                    )}
                  </div>
                  {r && (
                    <p className="mt-1.5 text-xs leading-relaxed text-dim">
                      {L(lang, "الإجابة الصحيحة: ", "Correct answer: ")}{r.correctAnswer}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex flex-col gap-2.5">
            <button type="button" onClick={restart}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-black text-white transition active:scale-[0.99]">
              <RotateCcw className="h-5 w-5" /> {L(lang, "امتحان شفوي جديد", "New oral exam")}
            </button>
            <button type="button" onClick={onClose}
              className="flex min-h-12 w-full items-center justify-center rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
              {L(lang, "إنهاء", "Done")}
            </button>
          </div>
        </div>
      )}

      {/* ---------- the exam itself ---------- */}
      {sitting && !finished && current && (
        <div>
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-sm font-black text-accent">
              {L(lang, `السؤال ${nf.format(index + 1)} من ${nf.format(sitting.questions.length)}`,
                `Question ${index + 1} of ${sitting.questions.length}`)}
            </p>
            {answeredCount > 0 && (
              <p className="text-xs font-bold text-dim">
                {L(lang, `درجتك حتى الآن: ${nf.format(avgScore)}٪`, `Your score so far: ${avgScore}%`)}
              </p>
            )}
          </div>
          <div className="mb-4 h-2 overflow-hidden rounded-full bg-surface2" role="progressbar"
            aria-valuenow={index + 1} aria-valuemin={1} aria-valuemax={sitting.questions.length}
            aria-label={L(lang, "تقدم الامتحان", "Exam progress")}>
            <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${((index + 1) / sitting.questions.length) * 100}%` }} />
          </div>

          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <div className="flex items-start gap-3">
              <img src={robotImg} alt=""
                className={`h-20 w-auto shrink-0 select-none ${speaking ? "anim-bot-sway" : "anim-bot-float"}`}
                draggable={false} />
              <div className="min-w-0 flex-1">
                <p className="font-display text-base font-bold leading-relaxed text-ink">{current.q}</p>
                <button type="button" onClick={() => (speaking ? stopAudio() : void playSpeech(sitting, index, "question"))}
                  className="mt-2.5 flex min-h-10 items-center gap-1.5 rounded-xl bg-accent px-3 text-sm font-bold text-white">
                  {speaking ? <Square className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  {speaking
                    ? L(lang, "إيقاف الصوت", "Stop the voice")
                    : L(lang, "اسمع السؤال من الروبوت", "Hear the robot ask")}
                </button>
                {audioFailed && (
                  <p className="mt-2 text-xs font-bold" style={{ color: "var(--bad)" }} role="alert">
                    {L(lang, "الصوت ما اشتغلش — اقرأ السؤال وجاوب عادي.", "The voice didn't play — read the question and answer as usual.")}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* answering */}
          {!result && (
            <div className="mt-4">
              {supported ? (
                <>
                  <button type="button" onClick={toggleMic} disabled={evalM.isPending}
                    className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl px-4 font-display text-base font-black text-white transition active:scale-[0.99] disabled:opacity-60"
                    style={{ background: listening ? "var(--bad)" : "var(--accent)" }}>
                    {listening ? <Square className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                    {listening
                      ? L(lang, "بسمعك… جاوب واضغط للإيقاف", "Listening… answer, then tap to stop")
                      : L(lang, "جاوب بصوتك", "Answer with your voice")}
                  </button>
                  {heard && (
                    <div className="mt-3 rounded-2xl border border-line bg-bg px-3.5 py-3" aria-live="polite">
                      <p className="text-[11px] font-black text-dim">{L(lang, "سمعتك بتقول", "I heard you say")}</p>
                      <p className="mt-0.5 text-sm font-bold leading-relaxed text-ink">{heard}</p>
                    </div>
                  )}
                </>
              ) : (
                <p className="rounded-xl px-3 py-2.5 text-sm font-bold leading-relaxed" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                  {L(lang, "المتصفح ده مش بيدعم الإدخال الصوتي — اكتب إجابتك تحت بدل الكلام.",
                    "This browser doesn't support voice input — type your answer below instead.")}
                </p>
              )}

              {evalM.isPending && (
                <p className="mt-3 flex items-center gap-1.5 text-sm font-bold text-dim" role="status">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {L(lang, "الروبوت بيقيّم إجابتك…", "The robot is grading your answer…")}
                </p>
              )}
              {evalM.isError && (
                <p className="mt-3 rounded-xl px-3 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">
                  {L(lang, "التقييم ما وصلش — حاول تاني.", "The grading didn't arrive — please try again.")}
                </p>
              )}

              <div className="mt-3 flex items-end gap-2">
                <label className="sr-only" htmlFor="oral-typed-answer">
                  {L(lang, "أو اكتب إجابتك", "Or type your answer")}
                </label>
                <textarea id="oral-typed-answer" {...FIELDS.evaluateOralAnswer.heard} rows={2}
                  value={typed} onChange={(e) => setTyped(e.target.value)}
                  placeholder={L(lang, "أو اكتب إجابتك هنا…", "Or type your answer here…")}
                  className="min-h-12 flex-1 resize-none rounded-2xl border border-line bg-surface px-3.5 py-3 text-sm leading-relaxed text-ink outline-none focus:border-accent" />
                <button type="button" onClick={() => submitAnswer(typed)}
                  disabled={typed.trim().length < 1 || evalM.isPending}
                  aria-label={L(lang, "قيّم إجابتي المكتوبة", "Grade my typed answer")}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent text-white disabled:opacity-50">
                  <Send className="h-5 w-5" />
                </button>
              </div>
            </div>
          )}

          {/* the verdict + correction */}
          {result && (
            <section className="pop-in mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-live="polite">
              <div className="flex flex-wrap items-center gap-2">
                {verdictChip(result)}
                <span className="text-sm font-black text-ink">
                  {L(lang, `الدرجة: ${nf.format(result.score)} من ١٠٠`, `Score: ${result.score} out of 100`)}
                </span>
              </div>
              <p className="mt-3 text-sm leading-loose text-ink">{result.feedback}</p>
              <div className="mt-3 rounded-2xl px-3.5 py-3" style={{ background: "var(--good-soft)" }}>
                <p className="text-[11px] font-black" style={{ color: "var(--good)" }}>
                  {L(lang, "الإجابة الصحيحة", "The correct answer")}
                </p>
                <p className="mt-0.5 text-sm font-bold leading-relaxed text-ink">{result.correctAnswer}</p>
                {result.why && <p className="mt-1.5 text-sm leading-loose text-ink">{result.why}</p>}
              </div>
              <div className="mt-3 flex flex-col gap-2.5">
                <button type="button" onClick={() => (speaking ? stopAudio() : void playSpeech(sitting, index, "answer"))}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-bg px-3 text-sm font-bold text-ink">
                  {speaking ? <Square className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  {speaking ? L(lang, "إيقاف الصوت", "Stop the voice") : L(lang, "اسمع التصحيح بصوت الروبوت", "Hear the correction in the robot's voice")}
                </button>
                <button type="button" onClick={goNext}
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-black text-white transition active:scale-[0.99]">
                  {index + 1 >= sitting.questions.length
                    ? L(lang, "شوف النتيجة", "See the result")
                    : L(lang, "السؤال التالي", "Next question")}
                  <NextIcon className="h-5 w-5" />
                </button>
              </div>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
