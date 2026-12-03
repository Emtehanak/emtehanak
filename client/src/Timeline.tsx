// خط زمني تاريخي تفاعلي — an interactive history timeline.
//
// Egypt's great events from the unification of the Two Lands
// (c. 3100 BC) to the January 2011 revolution, drawn as one vertical
// timeline the student travels down: era filters at the top (Pharaonic
// / Greek & Roman / Islamic / modern), a year badge and a coloured
// era dot on the line for every event, and tapping an event opens its
// story — a short account, a memorable fact, and one quick question.
// Correct answers are kept on the device (localStorage) with a
// progress bar, in the same discovery style as the chemistry lab.
// All content is built-in curriculum reference data
// (client/src/timelineData.ts); nothing is fetched.

import { useMemo, useState, type CSSProperties } from "react";
import {
Check, ChevronDown, ChevronLeft, ChevronRight, Hourglass, Landmark, Moon,
Sparkles, Sun, Trophy, X,
} from "lucide-react";
import { ERAS, TIMELINE_EVENTS, TOTAL_EVENTS, type EraId, type TimelineEvent } from "./timelineData";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

const STORE_KEY = "emtehanak.timeline.v1";

interface TimelineStore {
  // eventId -> the option index the student picked (first pick sticks,
  // so the score reflects what they actually knew).
  picks: Record<string, number>;
  read: string[];
}

function loadStore(): TimelineStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === "object") {
      const p = parsed as { picks?: unknown; read?: unknown };
      const picks: Record<string, number> = {};
      if (p.picks && typeof p.picks === "object") {
        for (const [k, v] of Object.entries(p.picks as Record<string, unknown>)) {
          if (typeof v === "number" && Number.isFinite(v)) picks[k] = v;
        }
      }
      return {
        picks,
        read: Array.isArray(p.read) ? p.read.filter((x): x is string => typeof x === "string") : [],
      };
    }
  } catch { /* private mode */ }
  return { picks: {}, read: [] };
}

function saveStore(s: TimelineStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

function yearLabel(lang: Lang, ev: TimelineEvent): string {
  const abs = Math.abs(ev.year);
  if (lang === "ar") return `${ev.circa ? "حوالي " : ""}${abs} ${ev.year < 0 ? "ق.م" : "م"}`;
  return `${ev.circa ? "c. " : ""}${abs} ${ev.year < 0 ? "BC" : "AD"}`;
}

export function HistoryTimelineScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [eraFilter, setEraFilter] = useState<EraId | "all">("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [store, setStore] = useState<TimelineStore>(loadStore);

  const eraById = useMemo(() => new Map(ERAS.map((e) => [e.id, e])), []);
  const shown = useMemo(
    () => TIMELINE_EVENTS.filter((ev) => eraFilter === "all" || ev.era === eraFilter),
    [eraFilter],
  );
  const correctCount = useMemo(
    () => TIMELINE_EVENTS.filter((ev) => store.picks[ev.id] === ev.answer).length,
    [store],
  );
  const readCount = store.read.length;

  const openEvent = (ev: TimelineEvent) => {
    setOpenId((cur) => (cur === ev.id ? null : ev.id));
    if (!store.read.includes(ev.id)) {
      const next = { ...store, read: [...store.read, ev.id] };
      setStore(next);
      saveStore(next);
    }
  };

  const pick = (ev: TimelineEvent, idx: number) => {
    if (store.picks[ev.id] !== undefined) return;
    const next = { ...store, picks: { ...store.picks, [ev.id]: idx } };
    setStore(next);
    saveStore(next);
  };

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Hourglass className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "خط زمني تاريخي تفاعلي", "Interactive History Timeline")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {/* ---- intro + progress ---- */}
      <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <p className="text-sm leading-relaxed text-ink">
          {L(lang,
            "سافر عبر تاريخ مصر من توحيد الملك مينا لقطرَي البلاد حتى ثورة 25 يناير: كل حدث في مكانه على الخط الزمني بسنة حدوثه. اضغط على أي حدث لتقرأ قصته ومعلومة سريعة عنه، وجواب على سؤاله لتختبر نفسك.",
            "Travel through Egypt's history from King Menes uniting the Two Lands to the January 25 Revolution: every event sits on the timeline in its true year. Tap any event to read its story and a quick fact about it, then answer its question to test yourself.")}
        </p>
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
          <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
            <Trophy className="h-4 w-4" />
            {L(lang, `أجبت صح على ${correctCount} من ${TOTAL_EVENTS} سؤالاً`, `${correctCount} of ${TOTAL_EVENTS} questions answered correctly`)}
          </span>
          {readCount > 0 && (
            <span className="rounded-full bg-surface2 px-3 py-1">
              {L(lang, `قرأت ${readCount} حدثاً`, `${readCount} events read`)}
            </span>
          )}
        </p>
        <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-surface2" role="progressbar"
          aria-valuenow={correctCount} aria-valuemin={0} aria-valuemax={TOTAL_EVENTS}
          aria-label={L(lang, "تقدم أسئلة الخط الزمني", "Timeline questions progress")}>
          <div className="h-full rounded-full transition-all duration-700" style={{ width: `${TOTAL_EVENTS ? (correctCount / TOTAL_EVENTS) * 100 : 0}%`, background: "var(--accent)" }} />
        </div>
      </div>

      {/* ---- era filters ---- */}
      <div className="mb-5 flex flex-wrap gap-1.5" role="group" aria-label={L(lang, "تصفية حسب العصر", "Filter by era")}>
        <button type="button" onClick={() => setEraFilter("all")}
          aria-pressed={eraFilter === "all"}
          className="min-h-9 rounded-full px-3 text-xs font-bold"
          style={eraFilter === "all"
            ? { background: "var(--accent)", color: "#fff" }
            : { background: "var(--surface-2)", color: "var(--ink)" }}>
          {L(lang, `كل العصور (${TOTAL_EVENTS})`, `All eras (${TOTAL_EVENTS})`)}
        </button>
        {ERAS.map((era) => {
          const count = TIMELINE_EVENTS.filter((ev) => ev.era === era.id).length;
          const on = eraFilter === era.id;
          return (
            <button key={era.id} type="button" onClick={() => setEraFilter(on ? "all" : era.id)}
              aria-pressed={on}
              className="flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold"
              style={on
                ? { background: era.color, color: "#fff" }
                : { background: "var(--surface-2)", color: "var(--ink)" }}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: on ? "#fff" : era.color }} />
              {L(lang, era.nameAr, era.nameEn)} ({count})
            </button>
          );
        })}
      </div>

      {/* ---- the timeline ---- */}
      <div className="relative">
        {/* the line itself: a slim rail down the start side */}
        <span aria-hidden="true" className="absolute bottom-2 top-2 w-1 rounded-full bg-surface2" style={{ insetInlineStart: 15 }} />
        <ol className="flex flex-col gap-3">
          {shown.map((ev) => {
            const era = eraById.get(ev.era);
            const open = openId === ev.id;
            const picked = store.picks[ev.id];
            const answered = picked !== undefined;
            const isRight = answered && picked === ev.answer;
            return (
              <li key={ev.id} className="relative" style={{ paddingInlineStart: 44 }}>
                <span aria-hidden="true"
                  className="absolute top-4 flex h-8 w-8 items-center justify-center rounded-full border-2 bg-surface"
                  style={{ insetInlineStart: 0, borderColor: era?.color ?? "var(--border)" }}>
                  <span className="h-3 w-3 rounded-full" style={{ background: era?.color ?? "var(--accent)" }} />
                </span>
                <article className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
                  <button type="button" onClick={() => openEvent(ev)}
                    aria-expanded={open}
                    aria-label={L(lang, `${ev.titleAr} — ${yearLabel(lang, ev)}`, `${ev.titleEn} — ${yearLabel(lang, ev)}`)}
                    className="flex w-full items-start gap-3 p-4 text-start">
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full px-2.5 py-0.5 text-xs font-black text-white" style={{ background: era?.color ?? "var(--accent)" }}>
                          {yearLabel(lang, ev)}
                        </span>
                        <span className="text-[11px] font-bold text-dim">{era ? L(lang, era.nameAr, era.nameEn) : ""}</span>
                        {answered && (
                          <span className="flex items-center gap-0.5 text-[11px] font-bold" style={{ color: isRight ? "var(--good)" : "var(--bad)" }}>
                            {isRight ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                            {isRight ? L(lang, "أجبت صح", "Answered right") : L(lang, "أجبت خطأ", "Answered wrong")}
                          </span>
                        )}
                      </span>
                      <span className="mt-1.5 block font-display text-base font-bold leading-snug text-ink">
                        {L(lang, ev.titleAr, ev.titleEn)}
                      </span>
                    </span>
                    <span className="mt-1 shrink-0 text-dim" aria-hidden="true">
                      {open ? <ChevronDown className="h-5 w-5" /> : <Landmark className="h-5 w-5" />}
                    </span>
                  </button>
                  {open && (
                    <div className="pop-in border-t border-line px-4 pb-4 pt-3">
                      <p className="text-sm leading-relaxed text-ink">{L(lang, ev.infoAr, ev.infoEn)}</p>
                      <p className="mt-2.5 flex items-start gap-1.5 rounded-xl bg-goldsoft px-3 py-2 text-sm leading-relaxed text-ink">
                        <Sparkles className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} />
                        {L(lang, ev.factAr, ev.factEn)}
                      </p>
                      <div className="mt-3">
                        <p className="text-sm font-bold text-ink">{L(lang, ev.qAr, ev.qEn)}</p>
                        <div className="mt-2 grid grid-cols-1 gap-1.5">
                          {(lang === "ar" ? ev.optionsAr : ev.optionsEn).map((opt, idx) => {
                            const isAnswer = idx === ev.answer;
                            const isPick = picked === idx;
                            let style: CSSProperties = { border: "2px solid var(--border)", color: "var(--ink)" };
                            if (answered && isAnswer) style = { background: "var(--good-soft)", border: "2px solid var(--good)", color: "var(--ink)" };
                            else if (answered && isPick) style = { background: "var(--bad-soft)", border: "2px solid var(--bad)", color: "var(--ink)" };
                            return (
                              <button key={idx} type="button" disabled={answered}
                                onClick={() => pick(ev, idx)}
                                aria-label={opt}
                                className="flex min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-start text-sm font-semibold disabled:cursor-default"
                                style={style}>
                                <span className="flex-1">{opt}</span>
                                {answered && isAnswer && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
                                {answered && isPick && !isAnswer && <X className="h-4 w-4 shrink-0" style={{ color: "var(--bad)" }} />}
                              </button>
                            );
                          })}
                        </div>
                        {answered && (
                          <p className="mt-2 text-sm font-bold" role="status" style={{ color: isRight ? "var(--good)" : "var(--bad)" }}>
                            {isRight
                              ? L(lang, "إجابة صحيحة! أحسنت 🎉", "Correct! Well done 🎉")
                              : L(lang, "مش صح — الإجابة الصحيحة مظللة بالأخضر فوق.", "Not quite — the correct answer is highlighted in green above.")}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              </li>
            );
          })}
        </ol>
      </div>

      <p className="mt-5 text-center text-xs leading-relaxed text-dim">
        {L(lang,
          "التواريخ هنا هي التواريخ المعتمدة في كتب الدراسات الاجتماعية، وتواريخ العصور القديمة تقريبية كما يذكرها المؤرخون.",
          "The dates here are the standard ones in social-studies books; ancient-era dates are approximate, as historians present them.")}
      </p>
    </main>
  );
}
