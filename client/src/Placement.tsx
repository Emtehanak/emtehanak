// اختبار تحديد المستوى — placement test.
//
// For every subject in the student's grade, a short 8-question quiz is
// sampled from that subject's bank. Answers are graded SERVER-side
// (submitPlacement re-derives the key from the same seed), and the
// stored result carries the level (beginner / foundation / good /
// advanced) plus the bank's own topics the student missed — the
// platform's "start here, focus on this" recommendation. Shown when a
// student registers (home banner) and re-runnable any time.

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
BarChart3, Check, ChevronLeft, ChevronRight, Compass, Crosshair,
Moon, Play, RotateCcw, Sun, Target, X,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import {
GRADE_SUBJECTS, STAGES, gradeName, stageName, subjectName, t, type DictKey, type Lang,
} from "./i18n";

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
type PlacementData = ApiResponse<typeof api, "getPlacement">;
type PlacementResult = PlacementData["results"][number];
type SubmitResult = ApiResponse<typeof api, "submitPlacement">;

const LEVEL_KEYS: Record<PlacementResult["level"], { label: DictKey; rec: DictKey; color: string }> = {
  beginner: { label: "placementLevelBeginner", rec: "placementRecBeginner", color: "var(--bad)" },
  foundation: { label: "placementLevelFoundation", rec: "placementRecFoundation", color: "var(--gold)" },
  good: { label: "placementLevelGood", rec: "placementRecGood", color: "var(--accent)" },
  advanced: { label: "placementLevelAdvanced", rec: "placementRecAdvanced", color: "var(--good)" },
};

function numFmt(lang: Lang): Intl.NumberFormat {
  return new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
}

interface QuizState {
  bankId: string;
  subject: string;
  seed: number;
  questions: { q: string; options: string[]; topic: string | null }[];
  idx: number;
  chosen: number | null;
  answers: number[];
}

export function PlacementScreen({ lang, theme, onToggleTheme, token, user, onClose, onPractice }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  user: MeUser | null;
  onClose: () => void;
  onPractice: (bankId: string, topic: string | null) => void;
}) {
  const queryClient = useQueryClient();
  const nf = numFmt(lang);
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [quiz, setQuiz] = useState<QuizState | null>(null);
  const [result, setResult] = useState<(SubmitResult & { subject: string; bankId: string }) | null>(null);
  const [starting, setStarting] = useState<string | null>(null);
  const [startError, setStartError] = useState(false);

  // The student's own grade when their profile has one; anyone else
  // (a student who never set a grade, a parent/teacher, the admin)
  // picks a grade right here — the server only needs a signed-in
  // account, so no one lands on a dead end.
  const [pickedGrade, setPickedGrade] = useState<string | null>(null);
  const grade = pickedGrade ?? user?.grade ?? null;
  const subjects = grade ? GRADE_SUBJECTS[grade] ?? [] : [];

  const placementQ = useQuery({
    queryKey: ["placement", token],
    queryFn: () => api.getPlacement({ token: token ?? "" }),
    enabled: Boolean(token),
  });
  const byBank = new Map((placementQ.data?.results ?? []).map((r) => [r.bankId, r]));

  const submitM = useMutation({
    mutationFn: async (args: { bankId: string; seed: number; answers: number[] }) =>
      await api.submitPlacement({ token: token ?? "", ...args }),
    onSuccess: (res) => {
      if (quiz) setResult({ ...res, subject: quiz.subject, bankId: quiz.bankId });
      setQuiz(null);
      void queryClient.invalidateQueries({ queryKey: ["placement"] });
    },
  });

  const startQuiz = async (subject: string) => {
    if (!grade || !token) return;
    const bankId = `${grade}-${subject}`;
    setStarting(bankId);
    setStartError(false);
    try {
      const res = await api.startPlacement({ token, bankId });
      setResult(null);
      setQuiz({ bankId, subject, seed: res.seed, questions: res.questions, idx: 0, chosen: null, answers: [] });
    } catch {
      setStartError(true);
    } finally {
      setStarting(null);
    }
  };

  const answer = (opt: number) => {
    if (!quiz) return;
    setQuiz({ ...quiz, chosen: opt });
  };

  const next = () => {
    if (!quiz || quiz.chosen === null) return;
    const answers = [...quiz.answers, quiz.chosen];
    if (quiz.idx + 1 >= quiz.questions.length) {
      submitM.mutate({ bankId: quiz.bankId, seed: quiz.seed, answers });
    } else {
      setQuiz({ ...quiz, answers, idx: quiz.idx + 1, chosen: null });
    }
  };

  const current = quiz?.questions[quiz.idx];

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Compass className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{t(lang, "placementTitle")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {!quiz && !result && (
        <div>
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-sm leading-relaxed text-ink">{t(lang, "placementDesc")}</p>
            {grade && (
              <p className="mt-1.5 flex items-center gap-2 text-sm font-bold text-dim">
                {gradeName(grade, lang)}
                {pickedGrade && (
                  <button type="button" onClick={() => setPickedGrade(null)}
                    className="rounded-full bg-accentsoft px-2.5 py-1 text-xs font-bold text-accent">
                    {t(lang, "placementChangeGrade")}
                  </button>
                )}
              </p>
            )}
          </div>
          {startError && (
            <p className="mb-3 rounded-xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
              {t(lang, "loadError")}
            </p>
          )}
          {!grade && (
            <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <h2 className="mb-3 font-display text-base font-bold">{t(lang, "placementPickGradeTitle")}</h2>
              <div className="flex flex-col gap-4">
                {STAGES.map((s) => (
                  <div key={s.id}>
                    <p className="mb-1.5 text-sm font-bold text-dim">{stageName(s.id, lang)}</p>
                    <div className="flex flex-wrap gap-2">
                      {s.grades.map((g) => (
                        <button key={g} type="button" onClick={() => setPickedGrade(g)}
                          className="min-h-11 rounded-full border-2 border-line bg-bg px-4 font-display text-sm font-bold text-ink transition active:scale-[0.98]">
                          {gradeName(g, lang)}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {grade && (
            <>
              <h2 className="mb-2.5 font-display text-base font-bold">{t(lang, "placementAllSubjects")}</h2>
              <div className="flex flex-col gap-2.5">
                {subjects.map((sub) => {
                  const bankId = `${grade}-${sub}`;
                  const r = byBank.get(bankId);
                  const meta = r ? LEVEL_KEYS[r.level] : null;
                  return (
                    <div key={sub} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
                      <div className="flex items-center gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
                          <Target className="h-5.5 w-5.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-display font-bold text-ink">{subjectName(sub, lang)}</p>
                          {r && meta ? (
                            <p className="text-sm font-bold" style={{ color: meta.color }}>
                              {t(lang, meta.label)} · {nf.format(Math.round(r.scorePct))}%
                            </p>
                          ) : (
                            <p className="text-sm text-dim">{t(lang, "placementNotTested")}</p>
                          )}
                        </div>
                        <button type="button" disabled={starting !== null}
                          onClick={() => void startQuiz(sub)}
                          className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-accent px-3.5 font-bold text-white disabled:opacity-60">
                          {r ? <RotateCcw className="h-4.5 w-4.5" /> : <Play className="h-4.5 w-4.5" />}
                          {starting === bankId ? t(lang, "loadingQuestions") : r ? t(lang, "placementRetake") : t(lang, "placementStart")}
                        </button>
                      </div>
                      {r && r.weakTopics.length > 0 && (
                        <div className="mt-3">
                          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-black text-dim">
                            <Crosshair className="h-3.5 w-3.5" /> {t(lang, "placementFocusOn")}
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {r.weakTopics.map((topic) => (
                              <button key={topic} type="button" onClick={() => onPractice(bankId, topic)}
                                className="rounded-full border border-line bg-surface2 px-3 py-1.5 text-xs font-bold text-ink transition active:scale-[0.98]">
                                {topic}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {quiz && current && (
        <div>
          <div className="mb-2 flex items-center justify-between text-sm font-bold text-dim">
            <span>{subjectName(quiz.subject, lang)}</span>
            <span>{t(lang, "placementQuestionOf", { a: quiz.idx + 1, b: quiz.questions.length })}</span>
          </div>
          <div className="mb-4 h-2 overflow-hidden rounded-full bg-surface2">
            <div className="h-full rounded-full transition-all" style={{ width: `${(quiz.idx / quiz.questions.length) * 100}%`, background: "var(--accent)" }} />
          </div>
          <div className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
            <p className="font-display text-lg font-bold leading-relaxed text-ink">{current.q}</p>
            {current.topic && <p className="mt-1.5 text-xs font-bold text-dim">{current.topic}</p>}
            <div className="mt-4 flex flex-col gap-2" role="radiogroup" aria-label={t(lang, "placementTitle")}>
              {current.options.map((opt, i) => (
                <button key={i} type="button" role="radio" aria-checked={quiz.chosen === i}
                  onClick={() => answer(i)}
                  className="min-h-12 rounded-2xl border-2 px-4 py-3 text-start font-bold transition"
                  style={quiz.chosen === i
                    ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--ink)" }
                    : { borderColor: "var(--border)", color: "var(--ink)" }}>
                  {opt}
                </button>
              ))}
            </div>
          </div>
          <button type="button" onClick={next} disabled={quiz.chosen === null || submitM.isPending}
            className="mt-4 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white disabled:opacity-50">
            {submitM.isPending
              ? t(lang, "loadingQuestions")
              : quiz.idx + 1 >= quiz.questions.length ? t(lang, "placementFinish") : t(lang, "placementNext")}
          </button>
          {quiz.chosen === null && <p className="mt-2 text-center text-xs text-dim">{t(lang, "placementPickAnswer")}</p>}
          <button type="button" onClick={() => setQuiz(null)}
            className="mt-2 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-2xl px-4 text-sm font-bold text-dim">
            <X className="h-4 w-4" /> {t(lang, "quitGame")}
          </button>
        </div>
      )}

      {result && (
        <div className="pop-in">
          <div className="rounded-3xl border border-line bg-surface p-5 text-center shadow-sm">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
              <BarChart3 className="h-7 w-7" />
            </span>
            <h2 className="mt-3 font-display text-xl font-bold">{t(lang, "placementResultTitle", { subject: subjectName(result.subject, lang) })}</h2>
            <p className="mt-1 text-sm text-dim">{t(lang, "placementScoreLine", { a: result.correct, b: result.total, p: Math.round(result.scorePct) })}</p>
            <p className="mt-3 inline-block rounded-full px-4 py-1.5 font-display font-black text-white" style={{ background: LEVEL_KEYS[result.level].color }}>
              {t(lang, LEVEL_KEYS[result.level].label)}
            </p>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-dim">{t(lang, LEVEL_KEYS[result.level].rec)}</p>
          </div>

          <div className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="mb-2 flex items-center gap-1.5 font-display font-bold">
              <Crosshair className="h-4.5 w-4.5 text-accent" /> {t(lang, "placementFocusOn")}
            </p>
            {result.weakTopics.length === 0 ? (
              <p className="flex items-center gap-2 text-sm leading-relaxed text-dim">
                <Check className="h-4.5 w-4.5 shrink-0" style={{ color: "var(--good)" }} /> {t(lang, "placementNoWeak")}
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {result.perTopic.filter((p) => result.weakTopics.includes(p.topic)).map((p) => (
                  <div key={p.topic} className="flex items-center gap-3">
                    <span className="min-w-0 flex-1 truncate text-sm font-bold text-ink">{p.topic}</span>
                    <span className="shrink-0 text-xs font-bold text-dim">{p.correct}/{p.total}</span>
                    <button type="button" onClick={() => onPractice(result.bankId, p.topic)}
                      className="flex min-h-9 shrink-0 items-center gap-1 rounded-lg bg-accent px-2.5 text-xs font-bold text-white">
                      <Play className="h-3.5 w-3.5" /> {t(lang, "placementPracticeTopic")}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button type="button" onClick={() => setResult(null)}
            className="mt-4 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            {t(lang, "placementAllSubjects")}
          </button>
        </div>
      )}
    </main>
  );
}
