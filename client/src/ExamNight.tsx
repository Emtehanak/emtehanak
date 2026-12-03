// وضع ليلة الامتحان — exam-night mode.
//
// One short, focused review session for the night before the exam:
// first the quick summaries of up to three of the subject's key topics
// (composed server-side from those topics' own question explanations),
// then 20 questions from the whole bank with instant feedback and the
// explanation after each answer. The finished session can be saved to
// the student's progress as a practice attempt (recordAttempt).

import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
BookOpen, Check, ChevronLeft, ChevronRight, Moon, MoonStar, Play, Save, Sun, X,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { SubjectPicker } from "./SubjectPicker";
import { localToday } from "./Games";
import {
gradeName, stageOfGrade, subjectName, t, type Lang,
} from "./i18n";

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
type NightQuestion = ApiResponse<typeof api, "getExamNightSession">["questions"][number];

type Phase = "pick" | "summaries" | "quiz" | "done";

export function ExamNightScreen({ lang, theme, onToggleTheme, token, user, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  user: MeUser | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const FwdIcon = lang === "ar" ? ChevronLeft : ChevronRight;
  const queryClient = useQueryClient();
  const defaultGrade = user?.grade ?? "prim1";
  const [grade, setGrade] = useState(defaultGrade);
  const [subject, setSubject] = useState<string>("arabic");
  const bankId = `${grade}-${subject}`;
  const [phase, setPhase] = useState<Phase>("pick");
  const [idx, setIdx] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [saved, setSaved] = useState(false);
  const startedAtRef = useRef<number>(0);

  const sessionQ = useQuery({
    queryKey: ["examNight", token, bankId, localToday()],
    queryFn: () => api.getExamNightSession({ token: token ?? "", bankId, today: localToday() }),
    enabled: phase !== "pick" && Boolean(token),
  });
  const session = sessionQ.data;
  const questions: NightQuestion[] = session?.questions ?? [];
  const current = questions[idx];
  let correctCount = 0;
  answers.forEach((a, i) => {
    const q = questions[i];
    if (a !== null && q && a === q.answer) correctCount += 1;
  });

  const saveM = useMutation({
    mutationFn: async () => {
      const detail = questions.map((q, i) => ({ ...q, chosen: answers[i] ?? null }));
      return await api.recordAttempt({
        token: token ?? "",
        bankId,
        stage: stageOfGrade(grade),
        grade,
        subject,
        topic: null,
        mode: "practice",
        total: questions.length,
        correct: correctCount,
        durationSec: Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)),
        timeLimitSec: null,
        detail,
      });
    },
    onSuccess: () => {
      setSaved(true);
      void queryClient.invalidateQueries({ queryKey: ["attempts"] });
      void queryClient.invalidateQueries({ queryKey: ["learningPath"] });
      void queryClient.invalidateQueries({ queryKey: ["analytics"] });
    },
  });

  const start = () => {
    startedAtRef.current = Date.now();
    setIdx(0);
    setChosen(null);
    setAnswers([]);
    setSaved(false);
    setPhase("summaries");
  };

  const pick = (opt: number) => {
    if (chosen !== null) return;
    setChosen(opt);
    setAnswers((a) => {
      const next = [...a];
      next[idx] = opt;
      return next;
    });
  };

  const next = () => {
    if (idx + 1 >= questions.length) {
      setPhase("done");
    } else {
      setIdx(idx + 1);
      setChosen(null);
    }
  };

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <MoonStar className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{t(lang, "nightTitle")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {phase === "pick" && (
        <div>
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-sm leading-relaxed text-ink">{t(lang, "nightDesc")}</p>
          </div>
          <SubjectPicker lang={lang} grade={grade} subject={subject}
            onChange={(g, s) => { setGrade(g); setSubject(s); }} />
          <button type="button" onClick={start} disabled={!token}
            className="mt-5 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-lg font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-60">
            <Play className="h-5.5 w-5.5" /> {t(lang, "nightStart")}
          </button>
          {!token && <p className="mt-2 text-center text-sm text-dim">{t(lang, "lbSignInHint")}</p>}
        </div>
      )}

      {phase !== "pick" && sessionQ.isPending && (
        <p className="py-10 text-center text-dim">{t(lang, "loadingQuestions")}</p>
      )}
      {phase !== "pick" && sessionQ.error && (
        <div className="py-8 text-center">
          <p className="mb-3" style={{ color: "var(--bad)" }}>{t(lang, "loadError")}</p>
          <button type="button" onClick={() => void sessionQ.refetch()} className="rounded-xl bg-accent px-4 py-2.5 font-bold text-white">
            {t(lang, "retry")}
          </button>
        </div>
      )}

      {phase === "summaries" && session && (
        <div>
          <h2 className="mb-2.5 flex items-center gap-2 font-display text-lg font-bold">
            <BookOpen className="h-5 w-5 text-accent" /> {t(lang, "nightSummaries")}
          </h2>
          <p className="mb-3 text-sm text-dim">{subjectName(subject, lang)} · {gradeName(grade, lang)}</p>
          {session.summaries.length === 0 && (
            <p className="rounded-2xl border border-dashed border-line bg-surface p-4 text-center text-sm text-dim">
              {t(lang, "audioEmpty")}
            </p>
          )}
          <div className="flex flex-col gap-3">
            {session.summaries.map((s) => (
              <section key={s.topic} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
                <h3 className="font-display text-base font-bold text-ink">{s.topic}</h3>
                <p className="mt-0.5 text-xs font-bold text-dim">{t(lang, "nightSummaryFacts", { n: s.facts })}</p>
                <p className="mt-2 text-sm leading-loose text-ink">{s.script}</p>
              </section>
            ))}
          </div>
          <button type="button" onClick={() => setPhase("quiz")}
            className="mt-5 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-lg font-bold text-white shadow-sm transition active:scale-[0.99]">
            {t(lang, "nightToQuestions")} <FwdIcon className="h-5 w-5" />
          </button>
        </div>
      )}

      {phase === "quiz" && session && current && (
        <div>
          <div className="mb-2 flex items-center justify-between text-sm font-bold text-dim">
            <span>{t(lang, "questionOf", { a: idx + 1, b: questions.length })}</span>
            <span>{subjectName(subject, lang)} · {gradeName(grade, lang)}</span>
          </div>
          <div className="mb-4 h-2 overflow-hidden rounded-full bg-surface2">
            <div className="h-full rounded-full transition-all" style={{ width: `${(idx / Math.max(1, questions.length)) * 100}%`, background: "var(--accent)" }} />
          </div>
          <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="font-display text-lg font-bold leading-relaxed text-ink">{current.q}</p>
            <div className="mt-4 flex flex-col gap-2">
              {current.options.map((opt, oi) => {
                const isAnswer = oi === current.answer;
                const isChosen = chosen === oi;
                const revealed = chosen !== null;
                return (
                  <button key={oi} type="button" onClick={() => pick(oi)} disabled={revealed}
                    aria-pressed={isChosen}
                    className="flex min-h-12 items-center gap-2.5 rounded-2xl border-2 px-4 py-2.5 text-start font-bold transition active:scale-[0.99]"
                    style={revealed && isAnswer
                      ? { borderColor: "var(--good)", background: "var(--good-soft)", color: "var(--ink)" }
                      : revealed && isChosen
                        ? { borderColor: "var(--bad)", background: "var(--bad-soft)", color: "var(--ink)" }
                        : { borderColor: "var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
                    <span className="flex-1">{opt}</span>
                    {revealed && isAnswer && <Check className="h-5 w-5 shrink-0" style={{ color: "var(--good)" }} />}
                    {revealed && isChosen && !isAnswer && <X className="h-5 w-5 shrink-0" style={{ color: "var(--bad)" }} />}
                  </button>
                );
              })}
            </div>
            {chosen !== null && (
              <div className="pop-in mt-4 rounded-2xl bg-accentsoft px-4 py-3">
                <p className="flex items-center gap-1.5 text-sm font-black text-accent">
                  {chosen === current.answer ? <Check className="h-4.5 w-4.5" /> : <X className="h-4.5 w-4.5" />}
                  {chosen === current.answer ? t(lang, "correct") : t(lang, "wrong")}
                </p>
                <p className="mt-1 text-sm leading-loose text-ink">{current.why}</p>
              </div>
            )}
          </div>
          {chosen !== null && (
            <button type="button" onClick={next}
              className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white transition active:scale-[0.99]">
              {idx + 1 >= questions.length ? t(lang, "nightDoneTitle") : t(lang, "next")} <FwdIcon className="h-5 w-5" />
            </button>
          )}
        </div>
      )}

      {phase === "done" && session && (
        <div className="pop-in flex flex-col items-center pt-2 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
            <MoonStar className="h-8 w-8" />
          </div>
          <h2 className="mt-3 font-display text-2xl font-bold">{t(lang, "nightDoneTitle")}</h2>
          <p className="mt-1 text-sm text-dim">
            {t(lang, "nightScore", { a: correctCount, b: questions.length })} · {subjectName(subject, lang)}
          </p>
          {!saved ? (
            <button type="button" onClick={() => saveM.mutate()} disabled={saveM.isPending}
              className="mt-5 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white transition active:scale-[0.99] disabled:opacity-60">
              <Save className="h-5 w-5" /> {t(lang, "nightSave")}
            </button>
          ) : (
            <p className="mt-5 flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }} role="status">
              <Check className="h-5 w-5" /> {t(lang, "nightSaved")}
            </p>
          )}
          {saveM.isError && (
            <p className="mt-3 text-sm font-bold" style={{ color: "var(--bad)" }}>{t(lang, "loadError")}</p>
          )}
          <button type="button" onClick={() => setPhase("pick")}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
            {t(lang, "nightAgain")}
          </button>
        </div>
      )}
    </main>
  );
}
