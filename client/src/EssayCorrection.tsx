// تصحيح التعبير والمقالات — essay & writing correction.
//
// The student writes an essay/expression piece or photographs it from
// their notebook, and the corrector marks it like a teacher: a score
// out of 100 with four category bars (ideas, organization, language,
// style), the teacher's summary, the student's real strengths,
// phrase-by-phrase corrections (their own words → the fix → why),
// style notes, and a polished rewrite of their own text.

import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
ArrowRight, Camera, Check, ChevronLeft, ChevronRight, Loader2, Moon,
PenLine, RotateCcw, Sparkles, Star, Sun, X,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { prepareQuestionPhoto, type PreparedPhoto } from "./photoAsk";
import { t, type Lang } from "./i18n";

const FIELDS = actionFields<typeof Actions>();

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
type EssayResult = ApiResponse<typeof api, "correctEssay">;

function gradeKey(score: number): "essayGradeExcellent" | "essayGradeVeryGood" | "essayGradeGood" | "essayGradeFair" | "essayGradeWeak" {
  if (score >= 90) return "essayGradeExcellent";
  if (score >= 75) return "essayGradeVeryGood";
  if (score >= 60) return "essayGradeGood";
  if (score >= 40) return "essayGradeFair";
  return "essayGradeWeak";
}

export function EssayCorrectionScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  user: MeUser | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  const [essayLang, setEssayLang] = useState<"ar" | "en">(lang);
  const [topic, setTopic] = useState("");
  const [draft, setDraft] = useState("");
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  const [photoError, setPhotoError] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<EssayResult | null>(null);
  const [actionError, setActionError] = useState(false);

  const fileRef = useRef<HTMLInputElement | null>(null);

  const correctMut = useMutation({
    mutationFn: async (): Promise<EssayResult> => {
      if (photo) {
        return await api.correctEssay({
          token: token ?? "", lang, essayLang,
          topic: topic.trim() || undefined,
          imageMime: photo.mimeType, imageData: photo.dataBase64,
        });
      }
      return await api.correctEssay({
        token: token ?? "", lang, essayLang,
        topic: topic.trim() || undefined,
        text: draft.trim(),
      });
    },
    onSuccess: (res) => { setActionError(false); setResult(res); },
    onError: () => setActionError(true),
  });

  const submit = () => {
    if (!photo && draft.trim().length < 20) { setFormError(t(lang, "essayNeedText")); return; }
    setFormError(null);
    correctMut.mutate();
  };

  const resetAll = () => {
    setResult(null);
    setDraft("");
    setTopic("");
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

  const categories = result ? [
    { label: t(lang, "essayCatIdeas"), value: result.ideas },
    { label: t(lang, "essayCatOrganization"), value: result.organization },
    { label: t(lang, "essayCatLanguage"), value: result.language },
    { label: t(lang, "essayCatStyle"), value: result.style },
  ] : [];

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <PenLine className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{t(lang, "essayTitle")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {!token && (
        <p className="mb-4 rounded-2xl border border-dashed border-line bg-surface p-4 text-center text-sm text-dim">
          {t(lang, "essayNeedSignIn")}
        </p>
      )}

      {!result && (
        <div>
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-sm leading-relaxed text-ink">{t(lang, "essayDesc")}</p>
          </div>

          <p className="mb-2 text-sm font-bold text-ink">{t(lang, "essayLangLabel")}</p>
          <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={t(lang, "essayLangLabel")}>
            {(["ar", "en"] as const).map((l) => (
              <button key={l} type="button" aria-pressed={essayLang === l} onClick={() => setEssayLang(l)}
                className="min-h-10 rounded-full border-2 px-4 text-sm font-bold"
                style={essayLang === l
                  ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
                  : { borderColor: "var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                {t(lang, l === "ar" ? "essayLangAr" : "essayLangEn")}
              </button>
            ))}
          </div>

          <label className="mb-2 block text-sm font-bold text-ink" htmlFor="essay-topic">
            {t(lang, "essayTopicLabel")}
          </label>
          <input id="essay-topic" {...FIELDS.correctEssay.topic} value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder={t(lang, "essayTopicPlaceholder")}
            className="mb-4 w-full rounded-2xl border border-line bg-surface p-3.5 text-base text-ink shadow-sm outline-none placeholder:text-dim focus:border-accent" />

          <label className="mb-2 block text-sm font-bold text-ink" htmlFor="essay-text">
            {t(lang, "essayTextLabel")}
          </label>
          <textarea id="essay-text" {...FIELDS.correctEssay.text} value={draft}
            onChange={(e) => { setDraft(e.target.value); if (formError) setFormError(null); }}
            placeholder={t(lang, "essayTextPlaceholder")} rows={9}
            dir={essayLang === "ar" ? "rtl" : "ltr"}
            className="w-full rounded-2xl border border-line bg-surface p-3.5 text-base leading-loose text-ink shadow-sm outline-none placeholder:text-dim focus:border-accent" />

          {photo ? (
            <div className="mt-3 flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-sm">
              <img src={photo.previewUrl} alt={t(lang, "essayTextLabel")} className="h-16 w-16 shrink-0 rounded-xl object-cover" />
              <p className="min-w-0 flex-1 text-sm leading-relaxed text-ink">{t(lang, "essayPhotoAttached")}</p>
              <button type="button" onClick={() => setPhoto(null)} aria-label={t(lang, "essayPhotoRemove")}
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
                <Camera className="h-5 w-5 text-accent" /> {t(lang, "essayPhotoBtn")}
              </button>
              {photoError && <p className="mt-2 text-center text-sm" style={{ color: "var(--bad)" }}>{t(lang, "essayErrGeneric")}</p>}
            </div>
          )}

          {formError && <p className="mt-3 text-sm font-bold" style={{ color: "var(--bad)" }} role="alert">{formError}</p>}
          {actionError && <p className="mt-3 text-sm font-bold" style={{ color: "var(--bad)" }} role="alert">{t(lang, "essayErrGeneric")}</p>}

          <button type="button" onClick={submit} disabled={!token || correctMut.isPending}
            className="mt-4 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-60">
            {correctMut.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <PenLine className="h-5 w-5" />}
            {correctMut.isPending ? t(lang, "essayCorrecting") : t(lang, "essaySubmitBtn")}
          </button>
        </div>
      )}

      {result && (
        <div>
          {/* Score + categories */}
          <section className="pop-in rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <div className="flex items-center gap-4">
              <div className="flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-full border-4"
                style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }}>
                <span className="font-display text-3xl font-black leading-none text-ink">{result.score}</span>
                <span className="mt-1 text-[11px] font-bold text-dim">{t(lang, "essayScoreOutOf")}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-dim">{t(lang, "essayScoreLabel")}</p>
                <p className="font-display text-xl font-black" style={{ color: "var(--gold)" }}>
                  {t(lang, gradeKey(result.score))}
                </p>
                <div className="mt-2.5 flex flex-col gap-2">
                  {categories.map((c) => (
                    <div key={c.label} className="flex items-center gap-2">
                      <span className="w-28 shrink-0 truncate text-xs font-semibold text-ink">{c.label}</span>
                      <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full" style={{ background: "var(--surface-2)" }}>
                        <span className="block h-full rounded-full" style={{ width: `${(c.value / 25) * 100}%`, background: "var(--accent)" }} />
                      </span>
                      <span className="w-9 shrink-0 text-end text-xs font-bold text-dim">{c.value}/25</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            {result.summary && (
              <div className="mt-4 border-t border-line pt-3">
                <p className="text-xs font-bold text-dim">{t(lang, "essaySummaryTitle")}</p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-loose text-ink">{result.summary}</p>
              </div>
            )}
          </section>

          {/* The student's own text (recognized from the photo, or as typed) */}
          <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="font-display text-base font-bold text-ink">{t(lang, "essayYourText")}</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-loose text-ink" dir={essayLang === "ar" ? "rtl" : "ltr"}>
              {result.essayText}
            </p>
          </section>

          {/* Strengths */}
          {result.strengths.length > 0 && (
            <section className="mt-4 rounded-3xl border p-4 shadow-sm"
              style={{ borderColor: "var(--good)", background: "var(--good-soft)" }}>
              <h2 className="flex items-center gap-2 font-display text-base font-black" style={{ color: "var(--good)" }}>
                <Star className="h-5 w-5" /> {t(lang, "essayStrengthsTitle")}
              </h2>
              <ul className="mt-2 flex flex-col gap-1.5">
                {result.strengths.map((s, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm leading-relaxed text-ink">
                    <Check className="mt-0.5 h-4.5 w-4.5 shrink-0" style={{ color: "var(--good)" }} />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Corrections */}
          <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <PenLine className="h-5 w-5 text-accent" /> {t(lang, "essayCorrectionsTitle")}
            </h2>
            {result.corrections.length === 0 ? (
              <p className="mt-2 flex items-center gap-2 text-sm leading-relaxed text-ink">
                <Check className="h-5 w-5 shrink-0" style={{ color: "var(--good)" }} />
                {t(lang, "essayNoCorrections")}
              </p>
            ) : (
              <div className="mt-3 flex flex-col gap-3">
                {result.corrections.map((c, i) => (
                  <div key={i} className="rounded-2xl border border-line p-3.5">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-relaxed">
                      <span className="text-xs font-bold text-dim">{t(lang, "essayYouWrote")}</span>
                      <span className="font-semibold line-through decoration-2" style={{ color: "var(--bad)", textDecorationColor: "var(--bad)" }}>
                        {c.original}
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-dim rtl:-scale-x-100" />
                      <span className="text-xs font-bold text-dim">{t(lang, "essayCorrectIs")}</span>
                      <span className="font-bold" style={{ color: "var(--good)" }}>{c.fixed}</span>
                    </p>
                    {c.note && <p className="mt-1.5 text-sm leading-relaxed text-dim">{c.note}</p>}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Style notes */}
          {result.styleNotes.length > 0 && (
            <section className="mt-4 rounded-3xl border p-4 shadow-sm"
              style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }}>
              <h2 className="flex items-center gap-2 font-display text-base font-black" style={{ color: "var(--gold)" }}>
                <Sparkles className="h-5 w-5" /> {t(lang, "essayStyleNotesTitle")}
              </h2>
              <ul className="mt-2 flex flex-col gap-1.5">
                {result.styleNotes.map((s, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm leading-relaxed text-ink">
                    <Sparkles className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Improved version */}
          {result.improved && (
            <section className="mt-4 rounded-3xl border p-4 shadow-sm"
              style={{ borderColor: "var(--accent)", background: "var(--accent-soft)" }}>
              <h2 className="font-display text-base font-black text-accent">{t(lang, "essayImprovedTitle")}</h2>
              <p className="mt-1 text-xs leading-relaxed text-dim">{t(lang, "essayImprovedDesc")}</p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-loose text-ink" dir={essayLang === "ar" ? "rtl" : "ltr"}>
                {result.improved}
              </p>
            </section>
          )}

          <button type="button" onClick={resetAll}
            className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
            <RotateCcw className="h-5 w-5" /> {t(lang, "essayNewBtn")}
          </button>
        </div>
      )}
    </main>
  );
}
