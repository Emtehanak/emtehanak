// مساعد المسائل اللفظية — word-problem helper.
//
// The student pastes (or photographs) a math word problem and the
// helper takes it apart instead of solving it outright: first the
// understanding layer (the problem restated simply, every given with
// what it means, the one required unknown, and the signal words that
// point at the operations), then a solving plan of a few steps where
// each step is a question the STUDENT answers — the server checks
// each step on its own, a correct answer unlocks that step's worked
// explanation, a wrong one gets feedback that never leaks the
// result, and a per-step hint is one tap away. The full worked
// solution and the final answer stay locked until every plan step
// has been solved by the student (the server enforces that gate in
// api.wordProblemHelper mode "reveal", exactly like the homework
// helper's solution gate). Stateless — nothing is stored.

import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
Calculator, Camera, Check, ChevronLeft, ChevronRight, Eye, Flag, KeyRound,
Lightbulb, ListChecks, ListOrdered, Loader2, Lock, Moon, PenLine,
RotateCcw, Search, Sparkles, Sun, Target, X,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { prepareQuestionPhoto, type PreparedPhoto } from "./photoAsk";
import { t, type Lang } from "./i18n";

const FIELDS = actionFields<typeof Actions>();

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const num = (n: number, lang: Lang) =>
  new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(n);

type HelperResult = ApiResponse<typeof api, "wordProblemHelper">;
type PlanStep = HelperResult["plan"][number];

interface StepCheck {
  attempt: string;
  verdict: "correct" | "wrong";
  text: string;
}

interface StepState {
  checks: StepCheck[];
  hint: string | null;
  solvedExplanation: string | null;
}

// Ready-made practice problems (hand-verified multi-step word
// problems in the school style, across primary and preparatory
// levels). Tapping one fills the box — the student can solve it
// as-is or edit it first.
const EXAMPLES: { levelAr: string; levelEn: string; problem: string }[] = [
  {
    levelAr: "ابتدائي — جمع وطرح",
    levelEn: "Primary — add & subtract",
    problem: "مع سارة ٤٥ جنيهًا، اشترت كتابًا ثمنه ١٨ جنيهًا وقلمًا ثمنه ٧ جنيهات. كم جنيهًا بقي مع سارة؟",
  },
  {
    levelAr: "ابتدائي — قسمة وتوزيع",
    levelEn: "Primary — division & sharing",
    problem: "عند بائع ١٢٦ برتقالة يريد تعبئتها في صناديق، وكل صندوق يسع ٩ برتقالات. كم صندوقًا يحتاج البائع لتعبئة البرتقال كله؟",
  },
  {
    levelAr: "ابتدائي — ضرب وطرح",
    levelEn: "Primary — multiply & subtract",
    problem: "اشترى تاجر ١٥ صندوقًا، في كل صندوق ٢٤ علبة عصير، ثم باع ٢٠٠ علبة. كم علبة عصير بقيت عند التاجر؟",
  },
  {
    levelAr: "إعدادي — كسور",
    levelEn: "Preparatory — fractions",
    problem: "قرأ أحمد ٣/٥ من كتاب عدد صفحاته ٢٠٠ صفحة يوم الخميس، وقرأ نصف الصفحات الباقية يوم الجمعة. كم صفحة قرأ أحمد يوم الجمعة؟",
  },
  {
    levelAr: "إعدادي — نسبة وخصم",
    levelEn: "Preparatory — percent & discount",
    problem: "سعر حذاء ٤٠٠ جنيه، وعليه خصم ١٥٪. إذا كان مع منى ٣٥٠ جنيهًا، فهل يكفي المبلغ لشراء الحذاء؟ وكم جنيهًا يتبقى معها أو ينقصها؟",
  },
  {
    levelAr: "هندسة — محيط",
    levelEn: "Geometry — perimeter",
    problem: "حديقة على شكل مستطيل طولها ١٢ مترًا وعرضها ٨ أمتار، يُراد إحاطتها بسور من جميع الجهات ما عدا بابًا عرضه متران. كم مترًا من السور نحتاج؟",
  },
];

export function WordProblemScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  const [draft, setDraft] = useState("");
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  const [photoError, setPhotoError] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState(false);

  const [analysis, setAnalysis] = useState<HelperResult | null>(null);
  const [usedPhoto, setUsedPhoto] = useState<PreparedPhoto | null>(null);
  const [stepStates, setStepStates] = useState<StepState[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [attempt, setAttempt] = useState("");
  const [attemptError, setAttemptError] = useState<string | null>(null);
  const [solution, setSolution] = useState<HelperResult | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);

  const problemText = analysis?.problemText ?? "";
  const plan: PlanStep[] = analysis?.plan ?? [];
  const solvedCount = stepStates.filter((s) => s.solvedExplanation !== null).length;
  const allSolved = plan.length > 0 && solvedCount >= plan.length;
  const stepState: StepState | undefined = stepStates[currentStep];
  const stepSolved = stepState?.solvedExplanation != null;

  const contextOf = (a: HelperResult): string => [
    L(lang, `بأسلوب أبسط: ${a.restated}`, `Restated: ${a.restated}`),
    ...a.givens.map((g) => `${g.label}: ${g.value}`),
    L(lang, `المطلوب: ${a.required}`, `Required: ${a.required}`),
  ].join("\n");

  const analyzeMut = useMutation({
    mutationFn: async (): Promise<HelperResult> => {
      if (photo) {
        return await api.wordProblemHelper({
          token: token ?? "", lang, mode: "analyze",
          imageMime: photo.mimeType, imageData: photo.dataBase64,
        });
      }
      return await api.wordProblemHelper({
        token: token ?? "", lang, mode: "analyze", problem: draft.trim(),
      });
    },
    onSuccess: (res) => {
      setActionError(false);
      setAnalysis(res);
      setUsedPhoto(photo);
      setStepStates(res.plan.map(() => ({ checks: [], hint: null, solvedExplanation: null })));
      setCurrentStep(0);
      setAttempt("");
      setAttemptError(null);
      setSolution(null);
    },
    onError: () => setActionError(true),
  });

  const checkMut = useMutation({
    mutationFn: async (): Promise<HelperResult> => {
      const step = plan[currentStep];
      return await api.wordProblemHelper({
        token: token ?? "", lang, mode: "checkStep",
        problem: problemText,
        context: analysis ? contextOf(analysis) : undefined,
        plan,
        stepIndex: currentStep,
        stepTitle: step?.title,
        stepQuestion: step?.question,
        attempt: attempt.trim(),
      });
    },
    onSuccess: (res) => {
      setActionError(false);
      if (!res.verdict) return;
      const verdict = res.verdict;
      setStepStates((prev) => prev.map((s, i) => {
        if (i !== currentStep) return s;
        return {
          ...s,
          checks: [...s.checks, { attempt: attempt.trim(), verdict, text: res.text }],
          solvedExplanation: verdict === "correct" ? (res.stepResult || res.text) : s.solvedExplanation,
        };
      }));
      if (verdict === "correct") setAttempt("");
    },
    onError: () => setActionError(true),
  });

  const hintMut = useMutation({
    mutationFn: async (): Promise<HelperResult> => {
      const step = plan[currentStep];
      return await api.wordProblemHelper({
        token: token ?? "", lang, mode: "hintStep",
        problem: problemText,
        context: analysis ? contextOf(analysis) : undefined,
        plan,
        stepIndex: currentStep,
        stepTitle: step?.title,
        stepQuestion: step?.question,
      });
    },
    onSuccess: (res) => {
      setActionError(false);
      setStepStates((prev) => prev.map((s, i) => (i === currentStep ? { ...s, hint: res.text } : s)));
    },
    onError: () => setActionError(true),
  });

  const revealMut = useMutation({
    mutationFn: async (): Promise<HelperResult> => await api.wordProblemHelper({
      token: token ?? "", lang, mode: "reveal",
      problem: problemText,
      context: analysis ? contextOf(analysis) : undefined,
      plan,
      solvedSteps: stepStates
        .filter((s) => s.solvedExplanation !== null)
        .map((s) => s.solvedExplanation ?? ""),
    }),
    onSuccess: (res) => { setActionError(false); setSolution(res); },
    onError: () => setActionError(true),
  });

  const busy = analyzeMut.isPending || checkMut.isPending || hintMut.isPending || revealMut.isPending;

  const start = () => {
    if (!photo && draft.trim().length < 10) {
      setFormError(L(lang, "اكتب المسألة اللفظية كاملة (١٠ حروف على الأقل) عشان نقدر نفككها.", "Write the full word problem (at least 10 characters) so we can take it apart."));
      return;
    }
    setFormError(null);
    analyzeMut.mutate();
  };

  const submitAttempt = () => {
    if (attempt.trim().length < 1) {
      setAttemptError(L(lang, "اكتب ناتج الخطوة دي بنفسك الأول، وبعدين اضغط «تحقق».", "Write this step's result yourself first, then tap Check."));
      return;
    }
    setAttemptError(null);
    checkMut.mutate();
  };

  const goToStep = (i: number) => {
    setCurrentStep(i);
    setAttempt("");
    setAttemptError(null);
    setActionError(false);
  };

  const resetAll = () => {
    setAnalysis(null);
    setUsedPhoto(null);
    setStepStates([]);
    setCurrentStep(0);
    setAttempt("");
    setAttemptError(null);
    setSolution(null);
    setDraft("");
    setPhoto(null);
    setFormError(null);
    setActionError(false);
  };

  const onPickPhoto = async (file: File | undefined) => {
    if (!file) return;
    setPhotoError(false);
    try {
      setPhoto(await prepareQuestionPhoto(file));
    } catch {
      setPhotoError(true);
    }
  };

  const step = plan[currentStep];

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Calculator className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "مساعد المسائل اللفظية", "Word-Problem Helper")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {!token && (
        <p className="mb-4 rounded-2xl border border-dashed border-line bg-surface p-4 text-center text-sm text-dim">
          {L(lang, "سجّل دخولك بحسابك عشان تستخدم مساعد المسائل اللفظية.", "Sign in with your account to use the Word-Problem Helper.")}
        </p>
      )}

      {!analysis && (
        <div>
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-sm leading-relaxed text-ink">
              {L(lang,
                "المسألة اللفظية مش بتتخوف منها لما تتفكك: هنمشي مع بعض بأربع مراحل — نفهم المسألة (المعطيات والمطلوب والكلمات المفتاحية)، نخطط للحل، نحل خطوة خطوة وانت اللي بتحسب كل خطوة وأنا أتحقق منها، وفي الآخر بس بيظهر الحل الكامل عشان تراجعه. الإجابة مش هتظهر قبل ما تحاول بنفسك.",
                "A word problem stops being scary once it is taken apart: we walk together through four stages — understand the problem (givens, the required unknown and the signal words), plan the solution, solve step by step with YOU computing each step while I check it, and only at the very end does the full solution appear for review. The answer never shows before you try it yourself.")}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5" aria-hidden="true">
              {[
                { icon: Search, label: L(lang, "١ · الفهم", "1 · Understand") },
                { icon: ListOrdered, label: L(lang, "٢ · الخطة", "2 · Plan") },
                { icon: PenLine, label: L(lang, "٣ · الحل خطوة بخطوة", "3 · Solve step by step") },
                { icon: Flag, label: L(lang, "٤ · التحقق", "4 · Check") },
              ].map((s) => (
                <span key={s.label} className="flex items-center gap-1.5 rounded-full bg-accentsoft px-2.5 py-1 text-xs font-bold text-accent">
                  <s.icon className="h-3.5 w-3.5" /> {s.label}
                </span>
              ))}
            </div>
          </div>

          <p className="mb-2 text-sm font-bold text-ink">
            {L(lang, "جرّب مسألة جاهزة:", "Try a ready-made problem:")}
          </p>
          <div className="mb-4 flex flex-col gap-2" role="group" aria-label={L(lang, "مسائل جاهزة للتدريب", "Ready-made practice problems")}>
            {EXAMPLES.map((ex) => (
              <button key={ex.problem} type="button" aria-pressed={draft.trim() === ex.problem}
                onClick={() => { setDraft(ex.problem); setPhoto(null); if (formError) setFormError(null); }}
                className="rounded-2xl border-2 p-3 text-start"
                style={draft.trim() === ex.problem
                  ? { borderColor: "var(--accent)", background: "var(--accent-soft)" }
                  : { borderColor: "var(--border)", background: "var(--surface)" }}>
                <span className="text-xs font-black text-accent">{L(lang, ex.levelAr, ex.levelEn)}</span>
                <span className="mt-1 block text-sm leading-relaxed text-ink">{ex.problem}</span>
              </button>
            ))}
          </div>

          <label className="mb-2 block text-sm font-bold text-ink" htmlFor="wp-problem">
            {L(lang, "المسألة اللفظية", "The word problem")}
          </label>
          <textarea id="wp-problem" {...FIELDS.wordProblemHelper.problem} value={draft}
            onChange={(e) => { setDraft(e.target.value); if (formError) setFormError(null); }}
            placeholder={L(lang, "مثال: اشترت سلمى ٦ علب ألوان، في كل علبة ١٢ قلمًا، وأعطت أختها ١٥ قلمًا. كم قلمًا بقي مع سلمى؟", "Example: Salma bought 6 boxes of colours, 12 pencils in each box, and gave her sister 15 pencils. How many pencils does Salma have left?")}
            rows={4}
            className="w-full rounded-2xl border border-line bg-surface p-3.5 text-base leading-relaxed text-ink shadow-sm outline-none placeholder:text-dim focus:border-accent" />

          {photo ? (
            <div className="mt-3 flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-sm">
              <img src={photo.previewUrl} alt={L(lang, "المسألة اللفظية", "The word problem")} className="h-16 w-16 shrink-0 rounded-xl object-cover" />
              <p className="min-w-0 flex-1 text-sm leading-relaxed text-ink">
                {L(lang, "صورة المسألة جاهزة — هنقراها ونفككها.", "The problem photo is ready — we will read it and take it apart.")}
              </p>
              <button type="button" onClick={() => setPhoto(null)} aria-label={L(lang, "حذف الصورة", "Remove the photo")}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line text-ink">
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
          ) : (
            <div className="mt-3">
              <input ref={fileRef} type="file" accept="image/*" className="hidden" aria-hidden="true" tabIndex={-1}
                onChange={(e) => { void onPickPhoto(e.target.files?.[0]); e.target.value = ""; }} />
              <button type="button" onClick={() => fileRef.current?.click()}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
                <Camera className="h-5 w-5 text-accent" />
                {L(lang, "أو صوّر المسألة من الكتاب", "Or photograph the problem from the book")}
              </button>
              {photoError && (
                <p className="mt-2 text-center text-sm" style={{ color: "var(--bad)" }}>
                  {L(lang, "الصورة دي مش صالحة — جرّب صورة تانية أوضح.", "That photo is not usable — try a clearer one.")}
                </p>
              )}
            </div>
          )}

          {formError && <p className="mt-3 text-sm font-bold" style={{ color: "var(--bad)" }} role="alert">{formError}</p>}
          {actionError && (
            <p className="mt-3 text-sm font-bold" style={{ color: "var(--bad)" }} role="alert">
              {L(lang, "حصلت مشكلة في تفكيك المسألة — جرّب تاني.", "Something went wrong taking the problem apart — try again.")}
            </p>
          )}

          <button type="button" onClick={start} disabled={!token || busy}
            className="mt-4 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-60">
            {analyzeMut.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />}
            {analyzeMut.isPending
              ? L(lang, "بنفكك المسألة…", "Taking the problem apart…")
              : L(lang, "فكّك المسألة وابدأ الحل", "Break it down and start solving")}
          </button>
        </div>
      )}

      {analysis && (
        <div>
          {/* The problem itself */}
          <section className="pop-in rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-xs font-bold text-dim">{L(lang, "مسألتك", "Your problem")}</p>
            <p className="mt-1.5 whitespace-pre-wrap text-base font-bold leading-relaxed text-ink">{problemText}</p>
            {usedPhoto && (
              <img src={usedPhoto.previewUrl} alt={L(lang, "المسألة اللفظية", "The word problem")} className="mt-3 max-h-56 w-full rounded-2xl object-contain" />
            )}
          </section>

          {/* Stage 1 — understanding */}
          <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <Search className="h-5 w-5 text-accent" />
              {L(lang, "أولًا: نفهم المسألة", "First: understand the problem")}
            </h2>
            {analysis.restated && (
              <p className="mt-2.5 whitespace-pre-wrap text-sm leading-loose text-ink">{analysis.restated}</p>
            )}
            {analysis.givens.length > 0 && (
              <>
                <p className="mt-3.5 text-sm font-black text-ink">{L(lang, "المعطيات — اللي نعرفه:", "The givens — what we know:")}</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {analysis.givens.map((g, i) => (
                    <div key={i} className="rounded-2xl bg-surface2 p-3">
                      <p className="font-display text-base font-black text-accent">{g.value}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-dim">{g.label}</p>
                    </div>
                  ))}
                </div>
              </>
            )}
            {analysis.required && (
              <div className="mt-3 flex items-start gap-2.5 rounded-2xl border p-3.5"
                style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }}>
                <Target className="mt-0.5 h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
                <p className="text-sm leading-relaxed text-ink">
                  <span className="font-black">{L(lang, "المطلوب: ", "Required: ")}</span>
                  {analysis.required}
                </p>
              </div>
            )}
            {analysis.keywords.length > 0 && (
              <>
                <p className="mt-3.5 flex items-center gap-1.5 text-sm font-black text-ink">
                  <KeyRound className="h-4.5 w-4.5 text-accent" />
                  {L(lang, "كلمات مفتاحية تدلّك على الطريق:", "Signal words that point the way:")}
                </p>
                <div className="mt-2 flex flex-col gap-2">
                  {analysis.keywords.map((k, i) => (
                    <p key={i} className="rounded-2xl border border-line p-3 text-sm leading-relaxed">
                      <span className="font-display font-black text-accent">«{k.word}»</span>
                      <span className="text-dim"> — {k.clue}</span>
                    </p>
                  ))}
                </div>
              </>
            )}
          </section>

          {/* Stage 2 — the plan */}
          <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <ListOrdered className="h-5 w-5 text-accent" />
              {L(lang, "ثانيًا: خطة الحل", "Second: the solving plan")}
            </h2>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface2" role="progressbar"
              aria-valuenow={solvedCount} aria-valuemin={0} aria-valuemax={plan.length}
              aria-label={L(lang, "تقدم الخطوات", "Step progress")}>
              <div className="h-full rounded-full transition-all duration-500"
                style={{ width: `${plan.length ? (solvedCount / plan.length) * 100 : 0}%`, background: "var(--accent)" }} />
            </div>
            <p className="mt-1.5 text-xs font-bold text-dim">
              {L(lang, `حلّيت ${num(solvedCount, lang)} من ${num(plan.length, lang)} خطوات`, `You solved ${solvedCount} of ${plan.length} steps`)}
            </p>
            <div className="mt-3 flex flex-col gap-2">
              {plan.map((s, i) => {
                const st = stepStates[i];
                const done = st?.solvedExplanation != null;
                const isCurrent = i === currentStep;
                return (
                  <button key={i} type="button" onClick={() => goToStep(i)} aria-pressed={isCurrent}
                    aria-label={L(lang, `الخطوة ${num(i + 1, lang)}: ${s.title}`, `Step ${i + 1}: ${s.title}`)}
                    className="flex items-center gap-3 rounded-2xl border-2 p-3 text-start transition active:scale-[0.99]"
                    style={isCurrent
                      ? { borderColor: "var(--accent)", background: "var(--accent-soft)" }
                      : { borderColor: "var(--border)", background: "var(--surface)" }}>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-sm font-black text-white"
                      style={{ background: done ? "var(--good)" : isCurrent ? "var(--accent)" : "var(--dim)" }}>
                      {done ? <Check className="h-4.5 w-4.5" /> : num(i + 1, lang)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-display text-sm font-bold leading-snug text-ink">{s.title}</span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-dim">{s.question}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Stage 3 — solve the current step */}
          {step && !solution && (
            <section className="mt-4 rounded-3xl border-2 border-accent bg-surface p-4 shadow-sm">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
                <PenLine className="h-5 w-5 text-accent" />
                {L(lang, `ثالثًا: حل الخطوة ${num(currentStep + 1, lang)} بنفسك`, `Third: solve step ${currentStep + 1} yourself`)}
              </h2>
              <p className="mt-2 font-display text-base font-black leading-relaxed text-ink">{step.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-dim">{step.question}</p>

              {stepState && stepState.checks.length > 0 && (
                <div className="mt-3 flex flex-col gap-2.5">
                  {stepState.checks.map((c, i) => (
                    <div key={i} className="rounded-2xl border p-3.5"
                      style={c.verdict === "correct"
                        ? { borderColor: "var(--good)", background: "var(--good-soft)" }
                        : { borderColor: "var(--bad)", background: "var(--bad-soft)" }}>
                      <p className="flex items-center gap-2 font-display text-sm font-black"
                        style={{ color: c.verdict === "correct" ? "var(--good)" : "var(--bad)" }}>
                        {c.verdict === "correct" ? <Check className="h-4.5 w-4.5" /> : <X className="h-4.5 w-4.5" />}
                        {c.verdict === "correct" ? L(lang, "صح! كمّل كده", "Correct! Keep going") : L(lang, "مش بالضبط — راجع وحاول تاني", "Not quite — rethink and retry")}
                      </p>
                      <p className="mt-1 text-xs font-semibold text-dim">
                        {L(lang, "إجابتك: ", "Your answer: ")}{c.attempt}
                      </p>
                      <p className="mt-1.5 whitespace-pre-wrap text-sm leading-loose text-ink">{c.text}</p>
                    </div>
                  ))}
                </div>
              )}

              {stepSolved && stepState?.solvedExplanation && (
                <div className="pop-in mt-3 rounded-2xl border p-3.5"
                  style={{ borderColor: "var(--accent)", background: "var(--accent-soft)" }}>
                  <p className="flex items-center gap-2 font-display text-sm font-black text-accent">
                    <ListChecks className="h-4.5 w-4.5" />
                    {L(lang, "تنفيذ الخطوة دي:", "This step, worked out:")}
                  </p>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm leading-loose text-ink">{stepState.solvedExplanation}</p>
                </div>
              )}

              {actionError && (
                <p className="mt-3 text-sm font-bold" style={{ color: "var(--bad)" }} role="alert">
                  {L(lang, "حصلت مشكلة — جرّب تاني.", "Something went wrong — try again.")}
                </p>
              )}

              {!stepSolved && (
                <>
                  <label className="sr-only" htmlFor="wp-attempt">
                    {L(lang, "ناتج الخطوة", "The step's result")}
                  </label>
                  <textarea id="wp-attempt" {...FIELDS.wordProblemHelper.attempt} value={attempt}
                    onChange={(e) => { setAttempt(e.target.value); if (attemptError) setAttemptError(null); }}
                    placeholder={L(lang, "اكتب ناتج الخطوة دي هنا (الرقم وطريقة حسابه لو حابب)…", "Write this step's result here (the number, and your working if you like)…")}
                    rows={2}
                    className="mt-3 w-full rounded-2xl border border-line bg-surface p-3.5 text-base leading-relaxed text-ink outline-none placeholder:text-dim focus:border-accent" />
                  {attemptError && <p className="mt-2 text-sm font-bold" style={{ color: "var(--bad)" }} role="alert">{attemptError}</p>}
                  <div className="mt-3 flex gap-2.5">
                    <button type="button" onClick={submitAttempt} disabled={busy}
                      className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-60">
                      {checkMut.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Check className="h-5 w-5" />}
                      {checkMut.isPending ? L(lang, "بنتحقق…", "Checking…") : L(lang, "تحقق من إجابتي", "Check my answer")}
                    </button>
                    <button type="button" onClick={() => hintMut.mutate()} disabled={busy || stepState?.hint != null}
                      className="flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-60"
                      style={{ background: "var(--gold)" }}>
                      {hintMut.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Lightbulb className="h-5 w-5" />}
                      {L(lang, "تلميح", "Hint")}
                    </button>
                  </div>
                  {stepState?.hint && (
                    <div className="pop-in mt-3 rounded-2xl border p-3.5"
                      style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }}>
                      <p className="flex items-center gap-2 font-display text-sm font-black" style={{ color: "var(--gold)" }}>
                        <Lightbulb className="h-4.5 w-4.5" />
                        {L(lang, "تلميح للخطوة دي:", "A hint for this step:")}
                      </p>
                      <p className="mt-1.5 whitespace-pre-wrap text-sm leading-loose text-ink">{stepState.hint}</p>
                    </div>
                  )}
                </>
              )}

              {stepSolved && currentStep + 1 < plan.length && (
                <button type="button" onClick={() => goToStep(currentStep + 1)}
                  className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99]">
                  {L(lang, `الخطوة اللي بعدها: ${plan[currentStep + 1]?.title ?? ""}`, `Next step: ${plan[currentStep + 1]?.title ?? ""}`)}
                  <BackIcon className="h-5 w-5 rotate-180" />
                </button>
              )}
            </section>
          )}

          {/* Stage 4 — the full solution, locked until every step is solved */}
          {solution ? (
            <section className="pop-in mt-4 rounded-3xl border p-4 shadow-sm"
              style={{ borderColor: "var(--accent)", background: "var(--accent-soft)" }}>
              <h2 className="flex items-center gap-2 font-display text-base font-black text-accent">
                <Sparkles className="h-5 w-5" />
                {L(lang, "رابعًا: الحل الكامل — برافو، وصلت بنفسك!", "Fourth: the full solution — bravo, you got there yourself!")}
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-loose text-ink">{solution.text}</p>
              {solution.finalAnswer && (
                <p className="mt-3 rounded-2xl bg-surface p-3.5 text-center font-display text-lg font-black text-accent">
                  {L(lang, "الإجابة النهائية: ", "Final answer: ")}{solution.finalAnswer}
                </p>
              )}
              {solution.checkTip && (
                <div className="mt-3 rounded-2xl border border-line bg-surface p-3.5">
                  <p className="flex items-center gap-2 font-display text-sm font-black text-ink">
                    <Flag className="h-4.5 w-4.5 text-accent" />
                    {L(lang, "إزاي تتحقق من حلك في أي مسألة شبهها؟", "How to check yourself on any similar problem?")}
                  </p>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm leading-loose text-ink">{solution.checkTip}</p>
                </div>
              )}
            </section>
          ) : allSolved ? (
            <button type="button" onClick={() => revealMut.mutate()} disabled={busy}
              className="mt-4 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-60">
              {revealMut.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Eye className="h-5 w-5" />}
              {revealMut.isPending
                ? L(lang, "بنجمّع الحل الكامل…", "Putting the full solution together…")
                : L(lang, "خلّصت كل الخطوات — شوف الحل الكامل والتحقق", "You finished every step — see the full solution & check")}
            </button>
          ) : (
            <p className="mt-4 flex items-center justify-center gap-2 text-center text-sm font-semibold text-dim">
              <Lock className="h-4 w-4 shrink-0" />
              {L(lang, "الحل الكامل بيفتح بعد ما تحل كل خطوات الخطة بنفسك.", "The full solution unlocks after you solve every plan step yourself.")}
            </p>
          )}

          <button type="button" onClick={resetAll}
            className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
            <RotateCcw className="h-5 w-5" />
            {L(lang, "مسألة جديدة", "A new problem")}
          </button>
        </div>
      )}
    </main>
  );
}
