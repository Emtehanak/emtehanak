// مساعد الواجب بالتلميحات — homework hint helper.
//
// The student writes (or photographs) a homework question and the
// helper coaches instead of solving: a small hint first, then a
// bigger one, then the biggest — with a "try it yourself" box between
// hints where the student's own attempt is checked (right/wrong plus
// feedback that never leaks the answer). The full worked solution is
// locked until all three hints have been seen; the server enforces
// that gate too (homeworkHint mode "reveal" requires prevHints = 3).

import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
Camera, Check, ChevronLeft, ChevronRight, Eye, Lightbulb, Loader2, Lock,
Moon, PenLine, RotateCcw, Sun, X,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { prepareQuestionPhoto, type PreparedPhoto } from "./photoAsk";
import { GRADE_SUBJECTS, subjectName, t, type Lang } from "./i18n";

const FIELDS = actionFields<typeof Actions>();

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
type HintResult = ApiResponse<typeof api, "homeworkHint">;

interface CheckEntry {
  attempt: string;
  verdict: "correct" | "wrong";
  text: string;
}

const HINT_KEYS = ["hwHint1", "hwHint2", "hwHint3"] as const;

export function HomeworkHelperScreen({ lang, theme, onToggleTheme, token, user, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  user: MeUser | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const subjects = user?.grade ? (GRADE_SUBJECTS[user.grade] ?? []) : [];

  const [subject, setSubject] = useState<string>("");
  const [draft, setDraft] = useState("");
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  const [photoError, setPhotoError] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [activeQuestion, setActiveQuestion] = useState<string | null>(null);
  const [usedPhoto, setUsedPhoto] = useState<PreparedPhoto | null>(null);
  const [hints, setHints] = useState<string[]>([]);
  const [attempt, setAttempt] = useState("");
  const [attemptError, setAttemptError] = useState<string | null>(null);
  const [checks, setChecks] = useState<CheckEntry[]>([]);
  const [solution, setSolution] = useState<string | null>(null);
  const [actionError, setActionError] = useState(false);

  const fileRef = useRef<HTMLInputElement | null>(null);

  const subjectArg = subject ? subjectName(subject, lang) : undefined;
  const started = activeQuestion !== null;

  const applyHint = (res: HintResult, sentPhoto: boolean) => {
    setActionError(false);
    if (activeQuestion === null) {
      if (res.questionText) setActiveQuestion(res.questionText);
      else if (draft.trim()) setActiveQuestion(draft.trim());
      else if (sentPhoto) setActiveQuestion(t(lang, "hwPhotoAttached"));
      if (sentPhoto) setUsedPhoto(photo);
    }
    setHints((prev) => [...prev, res.text]);
  };

  const hintMut = useMutation({
    mutationFn: async (vars: { first: boolean }): Promise<HintResult> => {
      if (vars.first && photo) {
        return await api.homeworkHint({
          token: token ?? "", lang, mode: "hint",
          subject: subjectArg,
          prevHints: [],
          imageMime: photo.mimeType, imageData: photo.dataBase64,
        });
      }
      return await api.homeworkHint({
        token: token ?? "", lang, mode: "hint",
        question: (activeQuestion ?? draft.trim()) || undefined,
        subject: subjectArg,
        prevHints: hints,
      });
    },
    onSuccess: (res, vars) => applyHint(res, vars.first && photo !== null),
    onError: () => setActionError(true),
  });

  const checkMut = useMutation({
    mutationFn: async (): Promise<HintResult> => await api.homeworkHint({
      token: token ?? "", lang, mode: "check",
      question: activeQuestion ?? undefined,
      subject: subjectArg,
      prevHints: hints,
      attempt: attempt.trim(),
    }),
    onSuccess: (res) => {
      setActionError(false);
      if (res.verdict) {
        setChecks((prev) => [...prev, { attempt: attempt.trim(), verdict: res.verdict as "correct" | "wrong", text: res.text }]);
        setAttempt("");
      }
    },
    onError: () => setActionError(true),
  });

  const revealMut = useMutation({
    mutationFn: async (): Promise<HintResult> => await api.homeworkHint({
      token: token ?? "", lang, mode: "reveal",
      question: activeQuestion ?? undefined,
      subject: subjectArg,
      prevHints: hints,
    }),
    onSuccess: (res) => { setActionError(false); setSolution(res.text); },
    onError: () => setActionError(true),
  });

  const busy = hintMut.isPending || checkMut.isPending || revealMut.isPending;

  const start = () => {
    if (!photo && draft.trim().length < 2) { setFormError(t(lang, "hwNeedQuestion")); return; }
    setFormError(null);
    hintMut.mutate({ first: true });
  };

  const askBiggerHint = () => hintMut.mutate({ first: false });

  const submitAttempt = () => {
    if (attempt.trim().length < 1) { setAttemptError(t(lang, "hwNeedAttempt")); return; }
    setAttemptError(null);
    checkMut.mutate();
  };

  const resetAll = () => {
    setActiveQuestion(null);
    setUsedPhoto(null);
    setHints([]);
    setChecks([]);
    setSolution(null);
    setAttempt("");
    setDraft("");
    setPhoto(null);
    setFormError(null);
    setAttemptError(null);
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

  const lastCheck = checks[checks.length - 1];
  const solvedBySelf = lastCheck?.verdict === "correct";

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Lightbulb className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{t(lang, "hwTitle")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {!token && (
        <p className="mb-4 rounded-2xl border border-dashed border-line bg-surface p-4 text-center text-sm text-dim">
          {t(lang, "hwNeedSignIn")}
        </p>
      )}

      {!started && (
        <div>
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-sm leading-relaxed text-ink">{t(lang, "hwDesc")}</p>
          </div>

          {subjects.length > 0 && (
            <div className="mb-4">
              <p className="mb-2 text-sm font-bold text-ink">{t(lang, "pickSubject")}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" aria-pressed={subject === ""} onClick={() => setSubject("")}
                  className="min-h-10 rounded-full border-2 px-3.5 text-sm font-bold"
                  style={subject === ""
                    ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
                    : { borderColor: "var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                  {lang === "ar" ? "من غير تحديد" : "No subject"}
                </button>
                {subjects.map((s) => (
                  <button key={s} type="button" aria-pressed={subject === s} onClick={() => setSubject(s)}
                    className="min-h-10 rounded-full border-2 px-3.5 text-sm font-bold"
                    style={subject === s
                      ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
                      : { borderColor: "var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                    {subjectName(s, lang)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <label className="mb-2 block text-sm font-bold text-ink" htmlFor="hw-question">
            {t(lang, "hwQuestionLabel")}
          </label>
          <textarea id="hw-question" {...FIELDS.homeworkHint.question} value={draft}
            onChange={(e) => { setDraft(e.target.value); if (formError) setFormError(null); }}
            placeholder={t(lang, "hwQuestionPlaceholder")} rows={4}
            className="w-full rounded-2xl border border-line bg-surface p-3.5 text-base leading-relaxed text-ink shadow-sm outline-none placeholder:text-dim focus:border-accent" />

          {photo ? (
            <div className="mt-3 flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-sm">
              <img src={photo.previewUrl} alt={t(lang, "hwQuestionLabel")} className="h-16 w-16 shrink-0 rounded-xl object-cover" />
              <p className="min-w-0 flex-1 text-sm leading-relaxed text-ink">{t(lang, "hwPhotoAttached")}</p>
              <button type="button" onClick={() => setPhoto(null)} aria-label={t(lang, "hwPhotoRemove")}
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
                <Camera className="h-5 w-5 text-accent" /> {t(lang, "hwPhotoBtn")}
              </button>
              {photoError && <p className="mt-2 text-center text-sm" style={{ color: "var(--bad)" }}>{t(lang, "hwErrGeneric")}</p>}
            </div>
          )}

          {formError && <p className="mt-3 text-sm font-bold" style={{ color: "var(--bad)" }} role="alert">{formError}</p>}
          {actionError && <p className="mt-3 text-sm font-bold" style={{ color: "var(--bad)" }} role="alert">{t(lang, "hwErrGeneric")}</p>}

          <button type="button" onClick={start} disabled={!token || busy}
            className="mt-4 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-60">
            {hintMut.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Lightbulb className="h-5 w-5" />}
            {hintMut.isPending ? t(lang, "hwLoadingHint") : t(lang, "hwStartBtn")}
          </button>
        </div>
      )}

      {started && (
        <div>
          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-xs font-bold text-dim">{t(lang, "hwQuestionLabel")}{subject ? ` · ${subjectName(subject, lang)}` : ""}</p>
            <p className="mt-1.5 whitespace-pre-wrap text-base font-bold leading-relaxed text-ink">{activeQuestion}</p>
            {usedPhoto && (
              <img src={usedPhoto.previewUrl} alt={t(lang, "hwQuestionLabel")} className="mt-3 max-h-56 w-full rounded-2xl object-contain" />
            )}
          </section>

          {/* Hint ladder: each hint bigger than the one before it. */}
          <div className="mt-4 flex flex-col gap-3">
            {hints.map((h, i) => (
              <section key={i} className="pop-in rounded-3xl border p-4 shadow-sm"
                style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }}>
                <p className="flex items-center gap-2 font-display text-sm font-black" style={{ color: "var(--gold)" }}>
                  <Lightbulb className="h-4.5 w-4.5" /> {t(lang, HINT_KEYS[i] ?? "hwHint1")}
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-loose text-ink">{h}</p>
              </section>
            ))}
          </div>

          {actionError && <p className="mt-3 text-sm font-bold" style={{ color: "var(--bad)" }} role="alert">{t(lang, "hwErrGeneric")}</p>}

          {hints.length < 3 && !solution && (
            <button type="button" onClick={askBiggerHint} disabled={busy}
              className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-60"
              style={{ background: "var(--gold)" }}>
              {hintMut.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Lightbulb className="h-5 w-5" />}
              {hintMut.isPending ? t(lang, "hwLoadingHint") : t(lang, "hwNextHint")}
            </button>
          )}
          {hints.length >= 3 && !solution && (
            <p className="mt-4 rounded-2xl border border-dashed border-line bg-surface p-3.5 text-center text-sm leading-relaxed text-dim">
              {t(lang, "hwHintsDone")}
            </p>
          )}

          {/* Try-it-yourself box: the student's own attempt, checked
              without leaking the answer. */}
          {!solution && (
            <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
                <PenLine className="h-5 w-5 text-accent" /> {t(lang, "hwTryTitle")}
              </h2>
              <div className="mt-3 flex flex-col gap-3">
                {checks.map((c, i) => (
                  <div key={i} className="rounded-2xl border p-3.5"
                    style={c.verdict === "correct"
                      ? { borderColor: "var(--good)", background: "var(--good-soft)" }
                      : { borderColor: "var(--bad)", background: "var(--bad-soft)" }}>
                    <p className="flex items-center gap-2 font-display text-sm font-black"
                      style={{ color: c.verdict === "correct" ? "var(--good)" : "var(--bad)" }}>
                      {c.verdict === "correct" ? <Check className="h-4.5 w-4.5" /> : <X className="h-4.5 w-4.5" />}
                      {c.verdict === "correct" ? t(lang, "hwCorrectTitle") : t(lang, "hwWrongTitle")}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-dim">{c.attempt}</p>
                    <p className="mt-1.5 whitespace-pre-wrap text-sm leading-loose text-ink">{c.text}</p>
                  </div>
                ))}
              </div>
              {!solvedBySelf && (
                <>
                  <label className="sr-only" htmlFor="hw-attempt">{t(lang, "hwTryTitle")}</label>
                  <textarea id="hw-attempt" {...FIELDS.homeworkHint.attempt} value={attempt}
                    onChange={(e) => { setAttempt(e.target.value); if (attemptError) setAttemptError(null); }}
                    placeholder={t(lang, "hwTryPlaceholder")} rows={3}
                    className="mt-3 w-full rounded-2xl border border-line bg-surface p-3.5 text-base leading-relaxed text-ink outline-none placeholder:text-dim focus:border-accent" />
                  {attemptError && <p className="mt-2 text-sm font-bold" style={{ color: "var(--bad)" }} role="alert">{attemptError}</p>}
                  <button type="button" onClick={submitAttempt} disabled={busy}
                    className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-60">
                    {checkMut.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Check className="h-5 w-5" />}
                    {checkMut.isPending ? t(lang, "hwChecking") : t(lang, "hwCheckBtn")}
                  </button>
                </>
              )}
            </section>
          )}

          {/* Full solution: unlocked only after all three hints. */}
          {solution ? (
            <section className="pop-in mt-4 rounded-3xl border p-4 shadow-sm"
              style={{ borderColor: "var(--accent)", background: "var(--accent-soft)" }}>
              <h2 className="flex items-center gap-2 font-display text-base font-black text-accent">
                <Eye className="h-5 w-5" /> {t(lang, "hwSolutionTitle")}
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-loose text-ink">{solution}</p>
            </section>
          ) : hints.length >= 3 ? (
            <button type="button" onClick={() => revealMut.mutate()} disabled={busy}
              className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-accent bg-surface px-4 font-display text-base font-bold text-accent transition active:scale-[0.99] disabled:opacity-60">
              {revealMut.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Eye className="h-5 w-5" />}
              {revealMut.isPending ? t(lang, "hwLoadingSolution") : t(lang, "hwRevealBtn")}
            </button>
          ) : (
            <p className="mt-4 flex items-center justify-center gap-2 text-center text-sm font-semibold text-dim">
              <Lock className="h-4 w-4 shrink-0" /> {t(lang, "hwRevealLocked")}
            </p>
          )}

          <button type="button" onClick={resetAll}
            className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
            <RotateCcw className="h-5 w-5" /> {t(lang, "hwNewBtn")}
          </button>
        </div>
      )}
    </main>
  );
}
