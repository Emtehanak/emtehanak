// تدريب الخط والإملاء بالتصوير — handwriting & dictation training.
//
// The student picks a ready practice sentence (or types the dictation
// they were given), writes it by hand in their notebook, and
// photographs the page. The reviewer reads the handwriting from the
// photo and marks it like a teacher: a score out of 100 built from
// spelling (40), letter clarity & legibility (35) and neatness &
// line discipline (25), the recognized text, strengths, word-by-word
// spelling corrections quoted from the student's own writing,
// letter-formation notes, handwriting tips, and the text with its
// spelling corrected. An unreadable photo gets an honest retry
// message instead of a fake score.

import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
ArrowRight, Camera, Check, ChevronLeft, ChevronRight, Eye, Lightbulb,
Loader2, Moon, PenLine, RotateCcw, Star, Sun, Type, X,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { prepareQuestionPhoto, type PreparedPhoto } from "./photoAsk";
import { t, type Lang } from "./i18n";

const FIELDS = actionFields<typeof Actions>();

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
type HandResult = ApiResponse<typeof api, "reviewHandwriting">;

// Ready-made practice sentences the student copies into their
// notebook; picking one also fills the expected-text field so the
// spelling review compares word by word.
const PRACTICE: Record<"ar" | "en", string[]> = {
  ar: [
    "العلم نور يهدي الإنسان إلى طريق النجاح والتقدم في الحياة.",
    "القراءة تفتح أبواب المعرفة وتنمي العقل وتوسع المدارك.",
    "من جد وجد، ومن زرع حصد، ومن سار على الدرب وصل.",
    "الصدق منجاة والكذب مهلكة، فكن صادقًا في قولك وفعلك.",
  ],
  en: [
    "Reading every day makes your mind stronger and your words richer.",
    "Practice makes perfect, so write a little every single day.",
    "A journey of a thousand miles begins with a single step.",
    "Honesty is the best policy in everything we say and do.",
  ],
};

function gradeKey(score: number): "handGradeExcellent" | "handGradeVeryGood" | "handGradeGood" | "handGradeFair" | "handGradeWeak" {
  if (score >= 90) return "handGradeExcellent";
  if (score >= 75) return "handGradeVeryGood";
  if (score >= 60) return "handGradeGood";
  if (score >= 40) return "handGradeFair";
  return "handGradeWeak";
}

export function HandwritingScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  user: MeUser | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  const [writingLang, setWritingLang] = useState<"ar" | "en">(lang);
  const [expected, setExpected] = useState("");
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  const [photoError, setPhotoError] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<HandResult | null>(null);
  const [actionError, setActionError] = useState(false);

  const fileRef = useRef<HTMLInputElement | null>(null);

  const reviewMut = useMutation({
    mutationFn: async (): Promise<HandResult> => await api.reviewHandwriting({
      token: token ?? "", lang, writingLang,
      expectedText: expected.trim() || undefined,
      imageMime: (photo as PreparedPhoto).mimeType, imageData: (photo as PreparedPhoto).dataBase64,
    }),
    onSuccess: (res) => { setActionError(false); setResult(res); },
    onError: () => setActionError(true),
  });

  const submit = () => {
    if (!photo) { setFormError(t(lang, "handNeedPhoto")); return; }
    setFormError(null);
    reviewMut.mutate();
  };

  const resetAll = () => {
    setResult(null);
    setExpected("");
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
    { label: t(lang, "handCatSpelling"), value: result.spelling, max: 40 },
    { label: t(lang, "handCatClarity"), value: result.clarity, max: 35 },
    { label: t(lang, "handCatNeatness"), value: result.neatness, max: 25 },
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
          <span className="truncate">{t(lang, "handTitle")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {!token && (
        <p className="mb-4 rounded-2xl border border-dashed border-line bg-surface p-4 text-center text-sm text-dim">
          {t(lang, "handNeedSignIn")}
        </p>
      )}

      {!result && (
        <div>
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-sm leading-relaxed text-ink">{t(lang, "handDesc")}</p>
          </div>

          <p className="mb-2 text-sm font-bold text-ink">{t(lang, "handLangLabel")}</p>
          <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={t(lang, "handLangLabel")}>
            {(["ar", "en"] as const).map((l) => (
              <button key={l} type="button" aria-pressed={writingLang === l}
                onClick={() => { setWritingLang(l); setExpected(""); }}
                className="min-h-10 rounded-full border-2 px-4 text-sm font-bold"
                style={writingLang === l
                  ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
                  : { borderColor: "var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                {t(lang, l === "ar" ? "handLangAr" : "handLangEn")}
              </button>
            ))}
          </div>

          <p className="mb-2 text-sm font-bold text-ink">{t(lang, "handPracticeLabel")}</p>
          <div className="mb-4 flex flex-col gap-2">
            {PRACTICE[writingLang].map((s) => (
              <button key={s} type="button" aria-pressed={expected === s} onClick={() => setExpected(s)}
                dir={writingLang === "ar" ? "rtl" : "ltr"}
                className="min-h-11 rounded-2xl border-2 px-3.5 py-2.5 text-start text-sm leading-relaxed"
                style={expected === s
                  ? { borderColor: "var(--gold)", background: "var(--gold-soft)", color: "var(--ink)" }
                  : { borderColor: "var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                {s}
              </button>
            ))}
          </div>

          <label className="mb-2 block text-sm font-bold text-ink" htmlFor="hand-expected">
            {t(lang, "handExpectedLabel")}
          </label>
          <textarea id="hand-expected" {...FIELDS.reviewHandwriting.expectedText} value={expected}
            onChange={(e) => setExpected(e.target.value)}
            placeholder={t(lang, "handExpectedPlaceholder")} rows={3}
            dir={writingLang === "ar" ? "rtl" : "ltr"}
            className="w-full rounded-2xl border border-line bg-surface p-3.5 text-base leading-loose text-ink shadow-sm outline-none placeholder:text-dim focus:border-accent" />
          <p className="mb-4 mt-1.5 text-xs leading-relaxed text-dim">{t(lang, "handExpectedHint")}</p>

          <p className="mb-2 text-sm font-bold text-ink">{t(lang, "handPhotoLabel")}</p>
          {photo ? (
            <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-sm">
              <img src={photo.previewUrl} alt={t(lang, "handPhotoLabel")} className="h-16 w-16 shrink-0 rounded-xl object-cover" />
              <p className="min-w-0 flex-1 text-sm leading-relaxed text-ink">{t(lang, "handPhotoAttached")}</p>
              <button type="button" onClick={() => setPhoto(null)} aria-label={t(lang, "handPhotoRemove")}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line text-ink">
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
          ) : (
            <div>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" aria-hidden="true" tabIndex={-1}
                onChange={(e) => { void onPickPhoto(e.target.files?.[0]); e.target.value = ""; }} />
              <button type="button" onClick={() => fileRef.current?.click()}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
                <Camera className="h-5 w-5 text-accent" /> {t(lang, "handPhotoBtn")}
              </button>
              {photoError && <p className="mt-2 text-center text-sm" style={{ color: "var(--bad)" }}>{t(lang, "handErrGeneric")}</p>}
            </div>
          )}
          <p className="mt-2 text-xs leading-relaxed text-dim">{t(lang, "handPhotoTips")}</p>

          {formError && <p className="mt-3 text-sm font-bold" style={{ color: "var(--bad)" }} role="alert">{formError}</p>}
          {actionError && <p className="mt-3 text-sm font-bold" style={{ color: "var(--bad)" }} role="alert">{t(lang, "handErrGeneric")}</p>}

          <button type="button" onClick={submit} disabled={!token || reviewMut.isPending}
            className="mt-4 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-60">
            {reviewMut.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <PenLine className="h-5 w-5" />}
            {reviewMut.isPending ? t(lang, "handReviewing") : t(lang, "handSubmitBtn")}
          </button>
        </div>
      )}

      {result && !result.readable && (
        <div>
          <section className="pop-in rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <Eye className="h-5 w-5 text-accent" /> {t(lang, "handPhotoLabel")}
            </h2>
            <p className="mt-2 text-sm leading-loose text-ink">{t(lang, "handUnreadable")}</p>
          </section>
          <button type="button" onClick={resetAll}
            className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
            <RotateCcw className="h-5 w-5" /> {t(lang, "handNewBtn")}
          </button>
        </div>
      )}

      {result && result.readable && (
        <div>
          {/* Score + categories */}
          <section className="pop-in rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <div className="flex items-center gap-4">
              <div className="flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-full border-4"
                style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }}>
                <span className="font-display text-3xl font-black leading-none text-ink">{result.score}</span>
                <span className="mt-1 text-[11px] font-bold text-dim">{t(lang, "handScoreOutOf")}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-dim">{t(lang, "handScoreLabel")}</p>
                <p className="font-display text-xl font-black" style={{ color: "var(--gold)" }}>
                  {t(lang, gradeKey(result.score))}
                </p>
                <div className="mt-2.5 flex flex-col gap-2">
                  {categories.map((c) => (
                    <div key={c.label} className="flex items-center gap-2">
                      <span className="w-28 shrink-0 truncate text-xs font-semibold text-ink">{c.label}</span>
                      <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full" style={{ background: "var(--surface-2)" }}>
                        <span className="block h-full rounded-full" style={{ width: `${(c.value / c.max) * 100}%`, background: "var(--accent)" }} />
                      </span>
                      <span className="w-11 shrink-0 text-end text-xs font-bold text-dim">{c.value}/{c.max}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            {result.summary && (
              <div className="mt-4 border-t border-line pt-3">
                <p className="text-xs font-bold text-dim">{t(lang, "handSummaryTitle")}</p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-loose text-ink">{result.summary}</p>
              </div>
            )}
          </section>

          {/* The student's own writing, as read from the photo */}
          <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="font-display text-base font-bold text-ink">{t(lang, "handRecognizedTitle")}</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-loose text-ink" dir={writingLang === "ar" ? "rtl" : "ltr"}>
              {result.recognizedText}
            </p>
          </section>

          {/* Strengths */}
          {result.strengths.length > 0 && (
            <section className="mt-4 rounded-3xl border p-4 shadow-sm"
              style={{ borderColor: "var(--good)", background: "var(--good-soft)" }}>
              <h2 className="flex items-center gap-2 font-display text-base font-black" style={{ color: "var(--good)" }}>
                <Star className="h-5 w-5" /> {t(lang, "handStrengthsTitle")}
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

          {/* Spelling corrections */}
          <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <PenLine className="h-5 w-5 text-accent" /> {t(lang, "handErrorsTitle")}
            </h2>
            {result.spellingErrors.length === 0 ? (
              <p className="mt-2 flex items-center gap-2 text-sm leading-relaxed text-ink">
                <Check className="h-5 w-5 shrink-0" style={{ color: "var(--good)" }} />
                {t(lang, "handNoErrors")}
              </p>
            ) : (
              <div className="mt-3 flex flex-col gap-3">
                {result.spellingErrors.map((c, i) => (
                  <div key={i} className="rounded-2xl border border-line p-3.5">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-relaxed">
                      <span className="text-xs font-bold text-dim">{t(lang, "handYouWrote")}</span>
                      <span className="font-semibold line-through decoration-2" style={{ color: "var(--bad)", textDecorationColor: "var(--bad)" }}>
                        {c.original}
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-dim rtl:-scale-x-100" />
                      <span className="text-xs font-bold text-dim">{t(lang, "handCorrectIs")}</span>
                      <span className="font-bold" style={{ color: "var(--good)" }}>{c.fixed}</span>
                    </p>
                    {c.note && <p className="mt-1.5 text-sm leading-relaxed text-dim">{c.note}</p>}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Letter-formation notes */}
          {result.letterNotes.length > 0 && (
            <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
                <Type className="h-5 w-5 text-accent" /> {t(lang, "handLetterNotesTitle")}
              </h2>
              <ul className="mt-2 flex flex-col gap-1.5">
                {result.letterNotes.map((s, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm leading-relaxed text-ink">
                    <Type className="mt-0.5 h-4 w-4 shrink-0 text-dim" />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Handwriting tips */}
          {result.tips.length > 0 && (
            <section className="mt-4 rounded-3xl border p-4 shadow-sm"
              style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }}>
              <h2 className="flex items-center gap-2 font-display text-base font-black" style={{ color: "var(--gold)" }}>
                <Lightbulb className="h-5 w-5" /> {t(lang, "handTipsTitle")}
              </h2>
              <ul className="mt-2 flex flex-col gap-1.5">
                {result.tips.map((s, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm leading-relaxed text-ink">
                    <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Corrected text */}
          {result.correctedText && (
            <section className="mt-4 rounded-3xl border p-4 shadow-sm"
              style={{ borderColor: "var(--accent)", background: "var(--accent-soft)" }}>
              <h2 className="font-display text-base font-black text-accent">{t(lang, "handCorrectedTitle")}</h2>
              <p className="mt-1 text-xs leading-relaxed text-dim">{t(lang, "handCorrectedDesc")}</p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-loose text-ink" dir={writingLang === "ar" ? "rtl" : "ltr"}>
                {result.correctedText}
              </p>
            </section>
          )}

          <button type="button" onClick={resetAll}
            className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
            <RotateCcw className="h-5 w-5" /> {t(lang, "handNewBtn")}
          </button>
        </div>
      )}
    </main>
  );
}
