// الترجمة الفورية بالصور — instant translation by photo.
//
// The student photographs an English word or sentence — from their
// book, a worksheet, anywhere — and the robot does the rest: it
// reads the English text from the photo (translatePhotoText),
// translates it into Arabic, explains its meaning and usage simply,
// gives a natural example sentence with its Arabic translation, and
// breaks out the key words with their meanings. A "listen" button
// pronounces the English text and its example sentence in the
// platform's natural production voice (getTranslationAudio, keyed by
// the stored translation's id — never the device synthesizer). A
// photo with no readable English text gets an honest retry message
// instead of an invented translation.

import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
BookOpenText, Camera, ChevronLeft, ChevronRight, Languages, Lightbulb,
Loader2, Moon, Pause, Play, RotateCcw, Square, Sun, Volume2, X,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { prepareQuestionPhoto, type PreparedPhoto } from "./photoAsk";
import { t, type Lang } from "./i18n";

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
type TranslateResult = ApiResponse<typeof api, "translatePhotoText">;

export function PhotoTranslateScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  user: MeUser | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  const [photoError, setPhotoError] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<TranslateResult | null>(null);
  const [actionError, setActionError] = useState(false);

  const fileRef = useRef<HTMLInputElement | null>(null);

  const translateMut = useMutation({
    mutationFn: async (): Promise<TranslateResult> => await api.translatePhotoText({
      token: token ?? "", lang,
      imageMime: (photo as PreparedPhoto).mimeType, imageData: (photo as PreparedPhoto).dataBase64,
    }),
    onSuccess: (res) => { setActionError(false); setResult(res); },
    onError: () => setActionError(true),
  });

  const submit = () => {
    if (!photo) { setFormError(t(lang, "ptNeedPhoto")); return; }
    setFormError(null);
    translateMut.mutate();
  };

  const resetAll = () => {
    setResult(null);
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

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Languages className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{t(lang, "ptTitle")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {!token && (
        <p className="mb-4 rounded-2xl border border-dashed border-line bg-surface p-4 text-center text-sm text-dim">
          {t(lang, "ptNeedSignIn")}
        </p>
      )}

      {!result && (
        <div>
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-sm leading-relaxed text-ink">{t(lang, "ptDesc")}</p>
          </div>

          <p className="mb-2 text-sm font-bold text-ink">{t(lang, "ptPhotoLabel")}</p>
          {photo ? (
            <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-sm">
              <img src={photo.previewUrl} alt={t(lang, "ptPhotoLabel")} className="h-16 w-16 shrink-0 rounded-xl object-cover" />
              <p className="min-w-0 flex-1 text-sm leading-relaxed text-ink">{t(lang, "ptPhotoAttached")}</p>
              <button type="button" onClick={() => setPhoto(null)} aria-label={t(lang, "ptPhotoRemove")}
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
                <Camera className="h-5 w-5 text-accent" /> {t(lang, "ptPhotoBtn")}
              </button>
              {photoError && <p className="mt-2 text-center text-sm" style={{ color: "var(--bad)" }}>{t(lang, "ptErrGeneric")}</p>}
            </div>
          )}
          <p className="mt-2 text-xs leading-relaxed text-dim">{t(lang, "ptPhotoTips")}</p>

          {formError && <p className="mt-3 text-sm font-bold" style={{ color: "var(--bad)" }} role="alert">{formError}</p>}
          {actionError && <p className="mt-3 text-sm font-bold" style={{ color: "var(--bad)" }} role="alert">{t(lang, "ptErrGeneric")}</p>}

          <button type="button" onClick={submit} disabled={!token || translateMut.isPending}
            className="mt-4 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-60">
            {translateMut.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Languages className="h-5 w-5" />}
            {translateMut.isPending ? t(lang, "ptTranslating") : t(lang, "ptSubmitBtn")}
          </button>
        </div>
      )}

      {result && !result.found && (
        <div>
          <section className="pop-in rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <Camera className="h-5 w-5 text-accent" /> {t(lang, "ptPhotoLabel")}
            </h2>
            <p className="mt-2 text-sm leading-loose text-ink">{t(lang, "ptNotFound")}</p>
          </section>
          <button type="button" onClick={resetAll}
            className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
            <RotateCcw className="h-5 w-5" /> {t(lang, "ptNewBtn")}
          </button>
        </div>
      )}

      {result && result.found && (
        <div>
          {/* The photographed text + its translation + pronunciation */}
          <section className="pop-in rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-xs font-bold text-dim">{t(lang, "ptOriginalTitle")}</p>
            <p className="mt-1 font-display text-xl font-black leading-relaxed text-ink" dir="ltr" lang="en">
              {result.originalText}
            </p>
            <div className="mt-4 border-t border-line pt-3">
              <p className="text-xs font-bold text-dim">{t(lang, "ptTranslationTitle")}</p>
              <p className="mt-1 text-base font-bold leading-loose text-ink">{result.translation}</p>
            </div>
            {token && result.id != null && (
              <div className="mt-4">
                <PronunciationPlayer key={result.id} token={token} translationId={result.id} lang={lang} />
              </div>
            )}
          </section>

          {/* Explanation */}
          {result.explanation && (
            <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
                <Lightbulb className="h-5 w-5 text-accent" /> {t(lang, "ptExplanationTitle")}
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-loose text-ink">{result.explanation}</p>
            </section>
          )}

          {/* Example sentence */}
          {result.exampleEn && (
            <section className="mt-4 rounded-3xl border p-4 shadow-sm"
              style={{ borderColor: "var(--accent)", background: "var(--accent-soft)" }}>
              <h2 className="flex items-center gap-2 font-display text-base font-black text-accent">
                <BookOpenText className="h-5 w-5" /> {t(lang, "ptExampleTitle")}
              </h2>
              <p className="mt-2 text-base font-bold leading-relaxed text-ink" dir="ltr" lang="en">{result.exampleEn}</p>
              {result.exampleAr && (
                <p className="mt-1.5 text-sm leading-loose text-ink">{result.exampleAr}</p>
              )}
            </section>
          )}

          {/* Key words */}
          {result.words.length > 0 && (
            <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
                <Languages className="h-5 w-5 text-accent" /> {t(lang, "ptWordsTitle")}
              </h2>
              <div className="mt-3 flex flex-col gap-2">
                {result.words.map((w, i) => (
                  <div key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 rounded-2xl border border-line px-3.5 py-2.5">
                    <span className="font-display text-base font-black text-ink" dir="ltr" lang="en">{w.en}</span>
                    <span className="text-sm leading-relaxed text-ink">{w.ar}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          <button type="button" onClick={resetAll}
            className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
            <RotateCcw className="h-5 w-5" /> {t(lang, "ptNewBtn")}
          </button>
        </div>
      )}
    </main>
  );
}

// Chunked pronunciation playback for one stored translation: the
// platform voice speaks the photographed English text followed by
// its example sentence. Mirrors the read-aloud player — chunks are
// fetched by part index, the next ones prefetched while the current
// one plays, and unmounting (or a new translation) stops playback.
function PronunciationPlayer({ token, translationId, lang }: {
  token: string;
  translationId: number;
  lang: Lang;
}) {
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [failed, setFailed] = useState(false);

  const sessionRef = useRef(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const partsRef = useRef(new Map<number, Promise<{ ok: boolean; url: string | null; total: number }>>());

  const stop = useCallback(() => {
    sessionRef.current += 1;
    audioRef.current?.pause();
    setPlaying(false);
    setPaused(false);
    setPreparing(false);
  }, []);

  const fetchPart = useCallback((part: number) => {
    const have = partsRef.current.get(part);
    if (have) return have;
    const p = api.getTranslationAudio({ token, translationId, part })
      .catch(() => ({ ok: false, url: null, total: 0 }));
    partsRef.current.set(part, p);
    return p;
  }, [token, translationId]);

  const playFrom = useCallback(async (startPart: number) => {
    const session = ++sessionRef.current;
    setFailed(false);
    setPreparing(true);
    let part = startPart;
    let total = Number.POSITIVE_INFINITY;
    while (session === sessionRef.current && part < total) {
      const res = await fetchPart(part);
      if (session !== sessionRef.current) return;
      total = res.total;
      const el = audioRef.current;
      if (!res.ok || !res.url || !el) {
        setFailed(true);
        setPlaying(false);
        setPaused(false);
        setPreparing(false);
        return;
      }
      if (part + 1 < total) void fetchPart(part + 1);
      if (part + 2 < total) void fetchPart(part + 2);
      el.src = res.url;
      const done = new Promise<void>((resolve) => {
        el.onended = () => resolve();
        el.onerror = () => resolve();
      });
      try {
        await el.play();
      } catch {
        if (session === sessionRef.current) {
          setFailed(true);
          setPlaying(false);
          setPaused(false);
          setPreparing(false);
        }
        return;
      }
      if (session !== sessionRef.current) return;
      setPreparing(false);
      setPlaying(true);
      setPaused(false);
      await done;
      if (session !== sessionRef.current) return;
      part += 1;
    }
    if (session === sessionRef.current) {
      sessionRef.current += 1;
      setPlaying(false);
      setPaused(false);
      setPreparing(false);
    }
  }, [fetchPart]);

  useEffect(() => {
    const el = new Audio();
    el.preload = "auto";
    audioRef.current = el;
    return () => {
      sessionRef.current += 1;
      el.pause();
      el.src = "";
    };
  }, []);

  const togglePause = () => {
    const el = audioRef.current;
    if (!el || !playing) return;
    if (paused) {
      void el.play().catch(() => undefined);
      setPaused(false);
    } else {
      el.pause();
      setPaused(true);
    }
  };

  return (
    <div className="w-full">
      {!playing && !preparing ? (
        <button type="button" onClick={() => void playFrom(0)}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 px-4 font-display text-base font-bold transition active:scale-[0.99]"
          style={{ borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }}>
          <Volume2 className="h-5 w-5" />
          {t(lang, "ptListenBtn")}
        </button>
      ) : (
        <div className="flex gap-2">
          <button type="button" onClick={togglePause} disabled={preparing}
            className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white disabled:opacity-70">
            {preparing
              ? <><Loader2 className="h-5 w-5 animate-spin" /> {t(lang, "ptListening")}</>
              : paused
                ? <><Play className="h-5 w-5" /> {t(lang, "focusResume")}</>
                : <><Pause className="h-5 w-5" /> {t(lang, "audioPause")}</>}
          </button>
          <button type="button" onClick={stop} aria-label={t(lang, "ptStopBtn")}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
            <Square className="h-5 w-5" /> {t(lang, "ptStopBtn")}
          </button>
        </div>
      )}
      {playing && !paused && (
        <p className="mt-2 flex items-center gap-2 text-xs font-black text-accent" role="status">
          <Volume2 className="h-4 w-4 animate-pulse" />
          {t(lang, "ptPlaying")}
        </p>
      )}
      {failed && (
        <p className="mt-2 rounded-xl px-3 py-2 text-sm font-bold" style={{ background: "var(--gold-soft)", color: "var(--gold)" }} role="alert">
          {t(lang, "ptListenError")}
        </p>
      )}
    </div>
  );
}
