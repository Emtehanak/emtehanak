// رحلات افتراضية تعليمية — Virtual educational trips.
//
// Guided interactive tours of historical and scientific places
// (data in tripsData.ts): each trip is a route of stops; at every
// stop the student reads a short story-like explanation, discovers a
// "did you know" fact, then answers a checkpoint question with
// instant feedback before the journey continues. Finishing a trip
// shows the tour score; the best score per trip and finished trips
// are kept on the device (like the Stories progress).

import { useMemo, useState, type CSSProperties } from "react";
import {
Check, ChevronLeft, ChevronRight, Clock, Compass, Flag, Lightbulb,
MapPin, Moon, Play, RotateCcw, Sparkles, Star, Sun, Trophy, X,
} from "lucide-react";
import { TRIPS, type Trip } from "./tripsData";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

type Progress = Record<string, { best: number; done: boolean }>;
const PROG_KEY = "emtehanak.tripProgress.v1";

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

function starsFor(score: number, total: number): number {
  const pct = total === 0 ? 0 : score / total;
  if (pct >= 0.99) return 3;
  if (pct >= 0.6) return 2;
  if (pct > 0) return 1;
  return 0;
}

export function VirtualTripsScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const FwdIcon = lang === "ar" ? ChevronLeft : ChevronRight;

  const [progress, setProgress] = useState<Progress>(() => loadProgress());
  const [tripId, setTripId] = useState<string | null>(null);
  const [stopIdx, setStopIdx] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [finished, setFinished] = useState(false);

  const trip: Trip | null = useMemo(() => TRIPS.find((x) => x.id === tripId) ?? null, [tripId]);
  const doneCount = TRIPS.filter((x) => progress[x.id]?.done).length;

  const openTrip = (id: string) => {
    const tr = TRIPS.find((x) => x.id === id);
    if (!tr) return;
    setTripId(id);
    setStopIdx(0);
    setAnswers(tr.stops.map(() => null));
    setFinished(false);
  };

  const closeTrip = () => {
    setTripId(null);
    setStopIdx(0);
    setAnswers([]);
    setFinished(false);
  };

  const score = trip ? trip.stops.reduce((s, st, i) => s + (answers[i] === st.question.answer ? 1 : 0), 0) : 0;

  const finishTrip = () => {
    if (!trip) return;
    setFinished(true);
    setProgress((prev) => {
      const old = prev[trip.id];
      const next: Progress = {
        ...prev,
        [trip.id]: { best: Math.max(old?.best ?? 0, score), done: true },
      };
      saveProgress(next);
      return next;
    });
  };

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={trip ? closeTrip : onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Compass className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{trip ? (lang === "ar" ? trip.titleAr : trip.titleEn) : t(lang, "tripTitle")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {!trip && (
        <div>
          <div className="mb-4 overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
            <div className="p-4">
              <p className="text-sm leading-relaxed text-ink">
                {L(lang,
                  "سافر وانت في مكانك! اختار رحلة وامشِ في محطاتها واحدة واحدة: في كل محطة حكاية ومعلومة مدهشة وسؤال سريع قبل ما تكمّل الطريق. خلّص الرحلة واجمع النجوم.",
                  "Travel without leaving your seat! Pick a trip and walk its stops one by one: at every stop there's a story, an amazing fact, and a quick question before you move on. Finish the trip and collect the stars.")}
              </p>
              <p className="mt-3 flex items-center gap-2 text-sm font-bold" style={{ color: "var(--gold)" }}>
                <Trophy className="h-4.5 w-4.5" />
                {L(lang, `أنهيت ${doneCount} من ${TRIPS.length} رحلات`, `You finished ${doneCount} of ${TRIPS.length} trips`)}
              </p>
            </div>
            <div className="h-2 w-full" style={{ background: "var(--surface-2)" }}>
              <div className="h-full rounded-full transition-all" style={{ width: `${(doneCount / TRIPS.length) * 100}%`, background: "var(--gold)" }} />
            </div>
          </div>

          <div className="flex flex-col gap-4">
            {TRIPS.map((tr) => {
              const p = progress[tr.id];
              const stars = p?.done ? starsFor(p.best, tr.stops.length) : 0;
              return (
                <article key={tr.id} className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
                  <div className="relative">
                    <img src={tr.image} alt={lang === "ar" ? tr.titleAr : tr.titleEn} className="h-44 w-full object-cover" />
                    <span className="absolute start-3 top-3 rounded-full px-3 py-1 text-xs font-bold text-white shadow" style={{ background: "var(--accent)" }}>
                      {lang === "ar" ? tr.catAr : tr.catEn}
                    </span>
                    {p?.done && (
                      <span className="absolute end-3 top-3 flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold shadow" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                        <Check className="h-3.5 w-3.5" />
                        {L(lang, "أنهيتها", "Finished")}
                      </span>
                    )}
                  </div>
                  <div className="p-4">
                    <h2 className="font-display text-lg font-black leading-snug text-ink">{lang === "ar" ? tr.titleAr : tr.titleEn}</h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-dim">{lang === "ar" ? tr.descAr : tr.descEn}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold text-dim">
                      <span className="flex items-center gap-1">
                        <MapPin className="h-4 w-4 text-accent" />
                        {L(lang, `${tr.stops.length} محطات`, `${tr.stops.length} stops`)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-4 w-4 text-accent" />
                        {L(lang, `حوالي ${tr.minutes} دقائق`, `About ${tr.minutes} min`)}
                      </span>
                      {p?.done && (
                        <span className="flex items-center gap-1" aria-label={L(lang, "نجوم الرحلة", "Trip stars")}>
                          {[1, 2, 3].map((n) => (
                            <Star key={n} className="h-4 w-4"
                              style={{ color: "var(--gold)", fill: n <= stars ? "var(--gold)" : "none" }} />
                          ))}
                          <span className="ms-1">{L(lang, `أفضل نتيجة: ${p.best}/${tr.stops.length}`, `Best: ${p.best}/${tr.stops.length}`)}</span>
                        </span>
                      )}
                    </div>
                    <button type="button" onClick={() => openTrip(tr.id)}
                      className="mt-3.5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99]">
                      {p?.done ? <RotateCcw className="h-5 w-5" /> : <Play className="h-5 w-5" />}
                      {p?.done ? L(lang, "سافرها تاني", "Travel it again") : L(lang, "ابدأ الرحلة", "Start the trip")}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {trip && !finished && (() => {
        const stop = trip.stops[stopIdx];
        if (!stop) return null;
        const q = stop.question;
        const picked = answers[stopIdx] ?? null;
        const answered = picked !== null;
        const isLast = stopIdx === trip.stops.length - 1;
        const options = lang === "ar" ? q.optionsAr : q.optionsEn;
        return (
          <div key={`${trip.id}-${stopIdx}`} className="pop-in">
            {/* Route progress */}
            <div className="mb-4 rounded-3xl border border-line bg-surface p-3.5 shadow-sm">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-dim">
                <span>{L(lang, `المحطة ${stopIdx + 1} من ${trip.stops.length}`, `Stop ${stopIdx + 1} of ${trip.stops.length}`)}</span>
                <span className="flex items-center gap-1" style={{ color: "var(--gold)" }}>
                  <Star className="h-4 w-4" style={{ fill: "var(--gold)" }} />
                  {L(lang, `نقاط الرحلة: ${score}`, `Trip score: ${score}`)}
                </span>
              </div>
              <div className="mt-2.5 flex items-center gap-1.5" role="list" aria-label={L(lang, "محطات الرحلة", "Trip stops")}>
                {trip.stops.map((s, i) => (
                  <span key={i} role="listitem" className="h-2 min-w-0 flex-1 rounded-full transition-all"
                    style={{ background: i < stopIdx || (i === stopIdx && answered) ? "var(--accent)" : i === stopIdx ? "var(--gold)" : "var(--surface-2)" }}
                    aria-label={lang === "ar" ? s.nameAr : s.nameEn} />
                ))}
              </div>
              <p className="mt-2 truncate text-xs font-semibold text-ink">
                <MapPin className="me-1 inline h-3.5 w-3.5 text-accent" />
                {lang === "ar" ? stop.nameAr : stop.nameEn}
              </p>
            </div>

            <img src={trip.image} alt={lang === "ar" ? trip.titleAr : trip.titleEn}
              className="mb-4 h-48 w-full rounded-3xl border border-line object-cover shadow-sm" />

            {/* Stop story */}
            <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <h2 className="font-display text-lg font-black leading-snug text-ink">{lang === "ar" ? stop.nameAr : stop.nameEn}</h2>
              <p className="mt-2 text-[15px] leading-loose text-ink">{lang === "ar" ? stop.textAr : stop.textEn}</p>
              <div className="mt-3 flex items-start gap-2 rounded-2xl p-3" style={{ background: "var(--gold-soft)" }}>
                <Sparkles className="mt-0.5 h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
                <p className="text-sm leading-relaxed text-ink">
                  <span className="font-black" style={{ color: "var(--gold)" }}>{L(lang, "هل تعلم؟ ", "Did you know? ")}</span>
                  {lang === "ar" ? stop.factAr : stop.factEn}
                </p>
              </div>
            </section>

            {/* Checkpoint question */}
            <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <h3 className="flex items-center gap-2 font-display text-base font-bold text-ink">
                <Flag className="h-5 w-5 text-accent" />
                {L(lang, "سؤال المحطة — جاوب عشان تكمّل الرحلة", "Stop checkpoint — answer to continue the trip")}
              </h3>
              <p className="mt-2.5 font-bold leading-relaxed text-ink">{lang === "ar" ? q.qAr : q.qEn}</p>
              <div className="mt-3 flex flex-col gap-2">
                {options.map((opt, oi) => {
                  const isRight = q.answer === oi;
                  const isPicked = picked === oi;
                  let cls = "border-line bg-bg text-ink";
                  let style: CSSProperties | undefined;
                  if (answered) {
                    if (isRight) { cls = "border-transparent text-white"; style = { background: "var(--good)" }; }
                    else if (isPicked) { cls = "border-transparent text-white"; style = { background: "var(--bad)" }; }
                    else cls = "border-line bg-bg text-dim";
                  } else if (isPicked) {
                    cls = "border-accent bg-accentsoft text-ink";
                  }
                  return (
                    <button key={oi} type="button" disabled={answered}
                      onClick={() => setAnswers((prev) => prev.map((a, i) => (i === stopIdx ? oi : a)))}
                      className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-start text-sm font-semibold transition active:scale-[0.99] disabled:opacity-100 ${cls}`}
                      style={style}>
                      <span className="min-w-0 flex-1">{opt}</span>
                      {answered && isRight && <Check className="h-4.5 w-4.5 shrink-0" />}
                      {answered && isPicked && !isRight && <X className="h-4.5 w-4.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
              {answered && (
                <div className="pop-in mt-3">
                  <p className={`flex items-center gap-2 font-display text-base font-black`} style={{ color: picked === q.answer ? "var(--good)" : "var(--bad)" }}>
                    {picked === q.answer
                      ? <><Check className="h-5 w-5" /> {L(lang, "إجابة صحيحة — أحسنت!", "Correct — well done!")}</>
                      : <><X className="h-5 w-5" /> {L(lang, "مش دي — الصح فوق بالأخضر", "Not this one — the right answer is in green above")}</>}
                  </p>
                  <p className="mt-2 rounded-xl bg-accentsoft px-3 py-2 text-sm leading-relaxed text-ink">
                    {lang === "ar" ? q.whyAr : q.whyEn}
                  </p>
                </div>
              )}
            </section>

            {/* Navigation */}
            <div className="mt-4 flex items-center gap-2.5">
              <button type="button" disabled={stopIdx === 0}
                onClick={() => setStopIdx((i) => Math.max(0, i - 1))}
                className="flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface px-3 font-bold text-ink disabled:opacity-45">
                <BackIcon className="h-5 w-5" />
                {L(lang, "المحطة اللي فاتت", "Previous stop")}
              </button>
              {!isLast ? (
                <button type="button" disabled={!answered}
                  onClick={() => setStopIdx((i) => Math.min(trip.stops.length - 1, i + 1))}
                  className="flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-accent px-3 font-display font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-50">
                  {L(lang, "المحطة الجاية", "Next stop")}
                  <FwdIcon className="h-5 w-5" />
                </button>
              ) : (
                <button type="button" disabled={!answered} onClick={finishTrip}
                  className="flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl px-3 font-display font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-50"
                  style={{ background: "var(--gold)" }}>
                  <Flag className="h-5 w-5" />
                  {L(lang, "أنهِ الرحلة", "Finish the trip")}
                </button>
              )}
            </div>
            {!answered && (
              <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-xs font-semibold text-dim">
                <Lightbulb className="h-4 w-4" />
                {L(lang, "جاوب سؤال المحطة الأول عشان تفتح الطريق للمحطة الجاية.", "Answer the stop's question first to unlock the road to the next stop.")}
              </p>
            )}
          </div>
        );
      })()}

      {trip && finished && (
        <div className="pop-in">
          <section className="rounded-3xl border border-line bg-surface p-5 text-center shadow-sm">
            <img src={trip.image} alt={lang === "ar" ? trip.titleAr : trip.titleEn}
              className="mx-auto h-40 w-full rounded-2xl object-cover" />
            <div className="mt-4 flex items-center justify-center gap-1.5" aria-label={L(lang, "نجوم الرحلة", "Trip stars")}>
              {[1, 2, 3].map((n) => (
                <Star key={n} className="h-9 w-9"
                  style={{ color: "var(--gold)", fill: n <= starsFor(score, trip.stops.length) ? "var(--gold)" : "none" }} />
              ))}
            </div>
            <h2 className="mt-2 font-display text-2xl font-black text-ink">
              {L(lang, "خلّصت الرحلة!", "You finished the trip!")}
            </h2>
            <p className="mt-1 font-display text-lg font-bold" style={{ color: "var(--gold)" }}>
              {lang === "ar" ? trip.titleAr : trip.titleEn}
            </p>
            <p className="mt-3 text-base leading-relaxed text-ink">
              {L(lang,
                `جاوبت صح على ${score} من ${trip.stops.length} أسئلة في محطات الرحلة.`,
                `You answered ${score} of ${trip.stops.length} stop questions correctly.`)}
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-dim">
              {score === trip.stops.length
                ? L(lang, "رحلة كاملة من غير غلطة — انت مرشد سياحي رسمي!", "A flawless trip — you are officially a tour guide!")
                : score >= Math.ceil(trip.stops.length * 0.6)
                  ? L(lang, "رحلة جميلة! سافرها تاني واجمع النجوم الثلاثة.", "A lovely trip! Travel it again and collect all three stars.")
                  : L(lang, "بداية حلوة يا مسافر! سافرها تاني على مهلك وهتجيب نتيجة أحسن.", "A good start, traveller! Take it again slowly and you'll score better.")}
            </p>
            {(progress[trip.id]?.best ?? 0) > score && (
              <p className="mt-2 text-xs font-semibold text-dim">
                {L(lang, `أفضل نتيجة ليك في الرحلة دي: ${progress[trip.id]?.best}/${trip.stops.length}`, `Your best score on this trip: ${progress[trip.id]?.best}/${trip.stops.length}`)}
              </p>
            )}
          </section>
          <div className="mt-4 flex flex-col gap-2.5">
            <button type="button" onClick={() => openTrip(trip.id)}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white shadow-sm transition active:scale-[0.99]">
              <RotateCcw className="h-5 w-5" />
              {L(lang, "سافر الرحلة تاني", "Travel this trip again")}
            </button>
            <button type="button" onClick={closeTrip}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
              <Compass className="h-5 w-5 text-accent" />
              {L(lang, "كل الرحلات", "All trips")}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
