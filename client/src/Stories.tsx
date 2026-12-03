// قصص المنهج التفاعلية — Interactive curriculum stories.
//
// The prescribed English story for each secondary grade (content and
// provenance in storiesData.ts), read chapter by chapter: an English
// summary with its Arabic translation, the chapter's key vocabulary
// with meanings and examples, and a short comprehension quiz with
// instant correction and explanations. Reading progress (finished
// chapters + best quiz score per chapter) is kept on the device.

import { useMemo, useState } from "react";
import {
BookOpen, Check, ChevronLeft, ChevronRight, GraduationCap, Lightbulb,
ListChecks, Moon, RotateCcw, Sparkles, Sun, Users, X,
} from "lucide-react";
import { STORIES, type Story, type StoryChapter } from "./storiesData";
import { gradeName, t, type Lang } from "./i18n";

type Progress = Record<string, { done: number[]; best: Record<string, number> }>;
const PROG_KEY = "emtehanak.storyProgress.v1";

function loadProgress(): Progress {
  try {
    const raw = window.localStorage.getItem(PROG_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Progress;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveProgress(p: Progress) {
  try {
    window.localStorage.setItem(PROG_KEY, JSON.stringify(p));
  } catch {
    /* storage unavailable — progress simply won't persist */
  }
}

function Paragraphs({ text, ltr }: { text: string; ltr?: boolean }) {
  return (
    <div dir={ltr ? "ltr" : undefined} className={ltr ? "text-left" : undefined}>
      {text.split("\n\n").map((p, i) => (
        <p key={i} className="mb-3 text-[15px] leading-loose last:mb-0">{p}</p>
      ))}
    </div>
  );
}

function ChapterQuiz({ lang, story, chapter, onChecked }: {
  lang: Lang;
  story: Story;
  chapter: StoryChapter;
  onChecked: (score: number) => void;
}) {
  const [answers, setAnswers] = useState<(number | null)[]>(() => chapter.quiz.map(() => null));
  const [checked, setChecked] = useState(false);
  const [hint, setHint] = useState(false);
  const score = chapter.quiz.reduce((s, q, i) => s + (answers[i] === q.answer ? 1 : 0), 0);

  const check = () => {
    if (answers.some((a) => a === null)) {
      setHint(true);
      return;
    }
    setHint(false);
    setChecked(true);
    onChecked(score);
  };

  const retry = () => {
    setAnswers(chapter.quiz.map(() => null));
    setChecked(false);
    setHint(false);
  };

  return (
    <section className="mt-6 rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h3 className="flex items-center gap-2 font-display text-base font-bold">
        <ListChecks className="h-5 w-5 text-accent" /> {t(lang, "storyQuiz")}
      </h3>
      <div className="mt-3 flex flex-col gap-4">
        {chapter.quiz.map((q, qi) => (
          <fieldset key={qi}>
            <legend className="sr-only">{q.q}</legend>
            <p dir="ltr" className="text-left font-bold leading-relaxed text-ink">{qi + 1}. {q.q}</p>
            <div className="mt-2 flex flex-col gap-2">
              {q.options.map((opt, oi) => {
                const picked = answers[qi] === oi;
                const isRight = q.answer === oi;
                let cls = "border-line bg-bg text-ink";
                if (checked) {
                  if (isRight) cls = "border-transparent text-white";
                  else if (picked) cls = "border-transparent text-white";
                  else cls = "border-line bg-bg text-dim";
                } else if (picked) {
                  cls = "border-accent bg-accentsoft text-ink";
                }
                return (
                  <button key={oi} type="button" disabled={checked}
                    dir="ltr"
                    onClick={() => setAnswers((prev) => prev.map((a, i) => (i === qi ? oi : a)))}
                    className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm font-semibold transition active:scale-[0.99] disabled:opacity-100 ${cls}`}
                    style={checked && isRight ? { background: "var(--good)" } : checked && picked && !isRight ? { background: "var(--bad)" } : undefined}>
                    <span className="min-w-0 flex-1">{opt}</span>
                    {checked && isRight && <Check className="h-4.5 w-4.5 shrink-0" />}
                    {checked && picked && !isRight && <X className="h-4.5 w-4.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
            {checked && (
              <p className="mt-2 rounded-xl bg-accentsoft px-3 py-2 text-sm leading-relaxed text-ink">
                {lang === "ar" ? q.whyAr : q.whyEn}
              </p>
            )}
          </fieldset>
        ))}
      </div>
      {hint && !checked && (
        <p className="mt-3 text-sm font-bold" style={{ color: "var(--bad)" }} role="alert">{t(lang, "storyAnswerAll")}</p>
      )}
      {!checked ? (
        <button type="button" onClick={check}
          className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99]">
          <Check className="h-5 w-5" /> {t(lang, "storyCheck")}
        </button>
      ) : (
        <div className="mt-4">
          <p className="rounded-2xl bg-goldsoft px-4 py-3 text-center font-display text-base font-bold text-ink" role="status">
            {t(lang, "storyScore", { score, total: chapter.quiz.length })}
            {" — "}
            {score === chapter.quiz.length ? t(lang, "storyPerfect") : t(lang, "storyGoodTry")}
          </p>
          <button type="button" onClick={retry}
            className="mt-2.5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-bg px-4 font-bold text-ink">
            <RotateCcw className="h-5 w-5" /> {t(lang, "storyRetry")}
          </button>
        </div>
      )}
      <span className="sr-only">{story.titleEn} — {chapter.titleEn}</span>
    </section>
  );
}

export function StoriesScreen({ lang, theme, onToggleTheme, userGrade, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  userGrade: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const FwdIcon = lang === "ar" ? ChevronLeft : ChevronRight;
  const [progress, setProgress] = useState<Progress>(() => loadProgress());
  const [storyId, setStoryId] = useState<string | null>(null);
  const [chapterIdx, setChapterIdx] = useState<number | null>(null);

  const story = useMemo(() => STORIES.find((s) => s.id === storyId) ?? null, [storyId]);
  const chapter = story && chapterIdx !== null ? story.chapters[chapterIdx] ?? null : null;
  const myStory = useMemo(() => STORIES.find((s) => s.grade === userGrade) ?? null, [userGrade]);
  const orderedStories = useMemo(() => {
    if (!myStory) return STORIES;
    return [myStory, ...STORIES.filter((s) => s.id !== myStory.id)];
  }, [myStory]);

  const markChecked = (s: Story, idx: number, score: number) => {
    setProgress((prev) => {
      const cur = prev[s.id] ?? { done: [], best: {} };
      const done = cur.done.includes(idx) ? cur.done : [...cur.done, idx].sort((a, b) => a - b);
      const best = { ...cur.best, [String(idx)]: Math.max(cur.best[String(idx)] ?? 0, score) };
      const next = { ...prev, [s.id]: { done, best } };
      saveProgress(next);
      return next;
    });
  };

  const back = () => {
    if (chapterIdx !== null) setChapterIdx(null);
    else if (storyId !== null) setStoryId(null);
    else onClose();
  };

  const headerTitle = chapter && story
    ? `${t(lang, "storyChapter", { n: (chapterIdx ?? 0) + 1 })}: ${lang === "ar" ? chapter.titleAr : chapter.titleEn}`
    : story
      ? (lang === "ar" ? story.titleAr : story.titleEn)
      : t(lang, "storyTitle");

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={back} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <BookOpen className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{headerTitle}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {/* ---------- library ---------- */}
      {!story && (
        <div>
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-sm leading-relaxed text-ink">{t(lang, "storyDesc")}</p>
          </div>
          <div className="flex flex-col gap-3">
            {orderedStories.map((s) => {
              const done = progress[s.id]?.done.length ?? 0;
              const pct = Math.round((done / s.chapters.length) * 100);
              const mine = myStory?.id === s.id;
              return (
                <button key={s.id} type="button"
                  onClick={() => { setStoryId(s.id); setChapterIdx(null); }}
                  className="rounded-3xl border border-line bg-surface p-4 text-start shadow-sm transition active:scale-[0.99]">
                  <span className="flex items-start gap-3">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
                      <BookOpen className="h-6 w-6" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span dir="ltr" className="block text-left font-display text-lg font-black leading-snug text-ink">{s.titleEn}</span>
                      <span className="mt-0.5 block text-sm font-bold text-ink">
                        {lang === "ar" ? s.titleAr : s.titleEn}
                        {" · "}
                        <span className="font-semibold text-dim">{t(lang, "storyBy")} {lang === "ar" ? s.authorAr : s.authorEn}</span>
                      </span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-accentsoft px-2.5 py-1 text-xs font-bold text-accent">
                          <GraduationCap className="h-3.5 w-3.5" /> {gradeName(s.grade, lang)}
                        </span>
                        <span className="rounded-full bg-bg px-2.5 py-1 text-xs font-bold text-dim">
                          {t(lang, "storyChaptersCount", { n: s.chapters.length })}
                        </span>
                        {mine && (
                          <span className="rounded-full px-2.5 py-1 text-xs font-bold text-white" style={{ background: "var(--gold)" }}>
                            {t(lang, "storyYourGrade")}
                          </span>
                        )}
                      </span>
                    </span>
                    <FwdIcon className="mt-1 h-5 w-5 shrink-0 text-dim" />
                  </span>
                  <span className="mt-3 block">
                    <span className="flex items-center justify-between text-xs font-bold text-dim">
                      <span>{t(lang, "storyProgress", { done, total: s.chapters.length })}</span>
                      <span>{pct}%</span>
                    </span>
                    <span className="mt-1 block h-2 overflow-hidden rounded-full bg-bg">
                      <span className="block h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
                    </span>
                  </span>
                  <span className="mt-3 inline-flex items-center gap-1.5 font-display text-sm font-bold text-accent">
                    <Sparkles className="h-4 w-4" />
                    {done > 0 && done < s.chapters.length ? t(lang, "storyContinueReading") : t(lang, "storyStartReading")}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ---------- story overview ---------- */}
      {story && !chapter && (
        <div>
          <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p dir="ltr" className="text-left font-display text-2xl font-black leading-snug">{story.titleEn}</p>
            <p className="mt-1 text-sm font-bold text-dim">
              {lang === "ar" ? story.titleAr : story.titleEn} · {t(lang, "storyBy")} {lang === "ar" ? story.authorAr : story.authorEn} · {gradeName(story.grade, lang)}
            </p>
            <div className="mt-3">
              <Paragraphs text={lang === "ar" ? story.introAr : story.introEn} ltr={lang === "en"} />
            </div>
            {lang === "en" && (
              <div className="mt-3 border-t border-line pt-3">
                <Paragraphs text={story.introAr} />
              </div>
            )}
            <p className="mt-3 flex items-start gap-2 rounded-2xl bg-goldsoft px-3 py-2.5 text-sm leading-relaxed text-ink">
              <Lightbulb className="mt-0.5 h-4.5 w-4.5 shrink-0" style={{ color: "var(--gold)" }} />
              <span><span className="font-bold">{t(lang, "storyMoral")}:</span> {lang === "ar" ? story.moralAr : story.moralEn}</span>
            </p>
          </div>

          <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold">
            <Users className="h-5 w-5 text-accent" /> {t(lang, "storyCharacters")}
          </h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {story.characters.map((c) => (
              <div key={c.nameEn} className="rounded-2xl border border-line bg-surface p-3.5 shadow-sm">
                <p dir="ltr" className="text-left font-display text-base font-bold text-ink">{c.nameEn}</p>
                <p className="text-xs font-bold text-accent">{c.nameAr}</p>
                <p className="mt-1 text-sm leading-relaxed text-dim">{lang === "ar" ? c.roleAr : c.roleEn}</p>
              </div>
            ))}
          </div>

          <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold">
            <BookOpen className="h-5 w-5 text-accent" /> {t(lang, "storyChapters")}
          </h2>
          {(progress[story.id]?.done.length ?? 0) === story.chapters.length && (
            <p className="mb-3 rounded-2xl px-4 py-3 text-center font-display text-sm font-bold text-white" style={{ background: "var(--good)" }} role="status">
              {t(lang, "storyStoryDone")}
            </p>
          )}
          <div className="flex flex-col gap-2">
            {story.chapters.map((ch, i) => {
              const done = progress[story.id]?.done.includes(i) ?? false;
              const best = progress[story.id]?.best[String(i)];
              return (
                <button key={i} type="button" onClick={() => setChapterIdx(i)}
                  className="flex min-h-12 items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-start shadow-sm transition active:scale-[0.99]">
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display text-sm font-black text-white ${done ? "" : "bg-accent"}`}
                    style={done ? { background: "var(--good)" } : undefined}>
                    {done ? <Check className="h-4.5 w-4.5" /> : i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span dir="ltr" className="block truncate text-left font-bold text-ink">{ch.titleEn}</span>
                    <span className="block truncate text-xs text-dim">
                      {ch.titleAr}
                      {best !== undefined && ` · ${t(lang, "storyScore", { score: best, total: ch.quiz.length })}`}
                    </span>
                  </span>
                  {done && (
                    <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: "var(--good)" }}>
                      {t(lang, "storyDoneBadge")}
                    </span>
                  )}
                  <FwdIcon className="h-5 w-5 shrink-0 text-dim" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ---------- chapter reading ---------- */}
      {story && chapter && chapterIdx !== null && (
        <div key={`${story.id}-${chapterIdx}`}>
          <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-xs font-bold text-accent">{t(lang, "storyChapter", { n: chapterIdx + 1 })} · {lang === "ar" ? story.titleAr : story.titleEn}</p>
            <h2 dir="ltr" className="mt-1 text-left font-display text-xl font-black leading-snug">{chapter.titleEn}</h2>
            <p className="text-sm font-bold text-dim">{chapter.titleAr}</p>

            <h3 className="mt-4 font-display text-sm font-black text-accent">{t(lang, "storySummaryEn")}</h3>
            <div className="mt-1.5">
              <Paragraphs text={chapter.summaryEn} ltr />
            </div>
            <h3 className="mt-4 font-display text-sm font-black text-accent">{t(lang, "storySummaryAr")}</h3>
            <div className="mt-1.5">
              <Paragraphs text={chapter.summaryAr} />
            </div>
          </div>

          <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h3 className="flex items-center gap-2 font-display text-base font-bold">
              <Sparkles className="h-5 w-5 text-accent" /> {t(lang, "storyVocab")}
            </h3>
            <div className="mt-3 flex flex-col gap-2.5">
              {chapter.vocab.map((v) => (
                <div key={v.word} className="rounded-2xl bg-bg px-3.5 py-3">
                  <p className="flex flex-wrap items-baseline gap-x-2">
                    <span dir="ltr" className="font-display text-base font-black text-ink">{v.word}</span>
                    <span className="text-sm font-bold text-accent">{v.meaningAr}</span>
                  </p>
                  <p dir="ltr" className="mt-0.5 text-left text-sm text-dim">{v.meaningEn}</p>
                  <p dir="ltr" className="mt-1 text-left text-sm leading-relaxed text-ink">
                    <span className="font-bold text-dim">{t(lang, "storyExample")}:</span> {v.example}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <ChapterQuiz key={`${story.id}-${chapterIdx}`} lang={lang} story={story} chapter={chapter}
            onChecked={(score) => markChecked(story, chapterIdx, score)} />

          <div className="mt-4 flex gap-2.5">
            <button type="button" disabled={chapterIdx === 0} onClick={() => setChapterIdx(chapterIdx - 1)}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-3 font-bold text-ink disabled:opacity-40">
              <BackIcon className="h-5 w-5" /> {t(lang, "storyPrevChapter")}
            </button>
            {chapterIdx < story.chapters.length - 1 ? (
              <button type="button" onClick={() => setChapterIdx(chapterIdx + 1)}
                className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-3 font-display font-bold text-white shadow-sm">
                {t(lang, "storyNextChapter")} <FwdIcon className="h-5 w-5" />
              </button>
            ) : (
              <button type="button" onClick={() => setChapterIdx(null)}
                className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-3 font-display font-bold text-white shadow-sm">
                <BookOpen className="h-5 w-5" /> {t(lang, "storyBackToStory")}
              </button>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
