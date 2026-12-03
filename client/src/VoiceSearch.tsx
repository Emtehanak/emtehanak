// بحث موحد بالصوت — unified voice search.
//
// From anywhere in the platform (the microphone button in the header
// shortcuts, or the Features hub) the student taps the mic and says a
// lesson name or a question; speech recognition (the browser's Web
// Speech API, via voice.ts) transcribes it, the server matches it
// against the chosen grade's lesson names and question texts
// (`voiceSearch`), and tapping a result — or one exact lesson match —
// takes the student straight there: a lesson opens its exam setup, a
// subject opens its setup, and a question opens its full review with
// the answer and explanation. Typing in the box runs the same search,
// which is also the fallback where the browser has no speech input.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
BookOpen, ChevronLeft, ChevronRight, CircleHelp, Loader2, Mic, Moon,
Search, Square, Sun,
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import {
GRADE_SUBJECTS, STAGES, gradeName, stageName, stageOfGrade, subjectName,
t, type Lang, type StageId,
} from "./i18n";
import { speechRecognitionSupported, startListening, type ListenHandle } from "./voice";

const FIELDS = actionFields<typeof Actions>();

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
type SearchData = ApiResponse<typeof api, "voiceSearch">;
export type VoiceQuestionHit = SearchData["questions"][number];
export type VoiceTopicHit = SearchData["topics"][number];

/** Light letter fold for the local subject-name match (mirrors the
 *  server's search normalization for names only). */
function foldText(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/\u0640/g, "")
    .replace(/[إأآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function VoiceSearchScreen({ lang, theme, onToggleTheme, token, user, onClose, onOpenLesson, onOpenSubject, onOpenQuestion }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string;
  user: MeUser;
  onClose: () => void;
  onOpenLesson: (bankId: string, topic: string) => void;
  onOpenSubject: (bankId: string) => void;
  onOpenQuestion: (hit: VoiceQuestionHit) => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [grade, setGrade] = useState(user.grade ?? "prim1");
  const [query, setQuery] = useState("");
  const [heard, setHeard] = useState("");
  const [listening, setListening] = useState(false);
  const [searchedFor, setSearchedFor] = useState<string | null>(null);
  const supported = speechRecognitionSupported();

  const bankIds = useMemo(
    () => (GRADE_SUBJECTS[grade] ?? []).map((s) => `${grade}-${s}`),
    [grade],
  );

  const handleRef = useRef<ListenHandle | null>(null);
  const heardRef = useRef("");
  const lastRunRef = useRef("");

  const searchM = useMutation({
    mutationFn: async (q: string) => api.voiceSearch({ token, bankIds, query: q }),
    onSuccess: (data, q) => {
      setSearchedFor(q);
      // One exact lesson match: the student named the lesson — take
      // them straight to it instead of making them tap through.
      const top = data.topics[0];
      if (top && top.score >= 100 && data.topics.length === 1) {
        onOpenLesson(top.bankId, top.name);
      }
    },
    onError: () => setSearchedFor(null),
  });
  const runSearchRef = useRef<(q: string) => void>(() => undefined);
  runSearchRef.current = (q: string) => {
    const trimmed = q.trim();
    if (trimmed.length < 2) return;
    lastRunRef.current = trimmed;
    searchM.mutate(trimmed);
  };

  // Typed input searches on a short debounce (voice ends search at once).
  useEffect(() => {
    if (listening) return;
    const q = query.trim();
    if (q.length < 2 || q === lastRunRef.current) return;
    const id = window.setTimeout(() => runSearchRef.current(q), 650);
    return () => window.clearTimeout(id);
  }, [query, listening]);

  // Stop the microphone if the screen goes away mid-listen.
  useEffect(() => () => { handleRef.current?.stop(); }, []);

  const toggleVoice = () => {
    if (listening) {
      handleRef.current?.stop();
      return;
    }
    heardRef.current = "";
    setHeard("");
    const handle = startListening({
      lang: lang === "ar" ? "ar-EG" : "en-US",
      onText: (txt) => {
        heardRef.current = txt;
        setHeard(txt);
        setQuery(txt);
      },
      onEnd: () => {
        setListening(false);
        handleRef.current = null;
        const q = heardRef.current.trim();
        if (q.length >= 2) runSearchRef.current(q);
      },
    });
    if (handle) {
      handleRef.current = handle;
      setListening(true);
    }
  };

  const changeGrade = (g: string) => {
    setGrade(g);
    setSearchedFor(null);
    searchM.reset();
    lastRunRef.current = "";
    const q = query.trim();
    if (q.length >= 2) {
      // Re-run against the new grade's banks (mutation reads the new
      // bankIds on its next render tick, so defer one frame).
      window.setTimeout(() => runSearchRef.current(q), 50);
    }
  };

  const data = searchM.data;
  const subjectOf = (bankId: string) => bankId.slice(bankId.indexOf("-") + 1);

  // Subject matches are computed locally from the searched text — the
  // platform's own subject names in both languages.
  const subjectMatches = useMemo(() => {
    if (!searchedFor) return [];
    const folded = foldText(searchedFor);
    if (folded.length < 2) return [];
    return (GRADE_SUBJECTS[grade] ?? []).filter((s) => {
      const ar = foldText(subjectName(s, "ar"));
      const en = foldText(subjectName(s, "en"));
      return ar.includes(folded) || en.includes(folded) || folded.includes(ar) || folded.includes(en);
    });
  }, [searchedFor, grade]);

  const hasResults = Boolean(
    data && (data.topics.length > 0 || data.questions.length > 0 || subjectMatches.length > 0),
  );
  const stage: StageId = stageOfGrade(grade);
  const gradesOfStage = STAGES.find((s) => s.id === stage)?.grades ?? [];

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Mic className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{t(lang, "vsTitle")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <p className="text-sm leading-relaxed text-ink">{t(lang, "vsDesc")}</p>
        <p className="mt-1.5 text-sm leading-relaxed text-dim">{t(lang, "vsHint")}</p>
      </div>

      {/* Grade scope: the search covers this grade's subjects. */}
      <div className="mt-4">
        <div className="mb-2 flex flex-wrap gap-2" role="radiogroup" aria-label={t(lang, "yourStage")}>
          {STAGES.map((s) => (
            <button key={s.id} type="button" role="radio" aria-checked={stage === s.id}
              onClick={() => changeGrade(s.grades[0] ?? grade)}
              className="min-h-10 rounded-full border-2 px-3.5 text-sm font-bold"
              style={stage === s.id
                ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
                : { borderColor: "var(--border)", color: "var(--ink)" }}>
              {stageName(s.id, lang)}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t(lang, "yourGrade")}>
          {gradesOfStage.map((g) => (
            <button key={g} type="button" role="radio" aria-checked={grade === g}
              onClick={() => changeGrade(g)}
              className="min-h-10 rounded-full border-2 px-3 text-sm font-bold"
              style={grade === g
                ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
                : { borderColor: "var(--border)", color: "var(--ink)" }}>
              {gradeName(g, lang)}
            </button>
          ))}
        </div>
      </div>

      {/* The microphone: one big tap target, pulsing while it listens. */}
      <div className="mt-6 flex flex-col items-center">
        <div className="relative">
          {listening && (
            <span className="anim-bubble-ping absolute inset-0 rounded-full" style={{ background: "var(--bad)" }} aria-hidden="true" />
          )}
          <button type="button" onClick={toggleVoice} disabled={!supported}
            aria-label={listening ? t(lang, "vsStopListening") : t(lang, "vsTapToSpeak")}
            className="relative flex h-20 w-20 items-center justify-center rounded-full text-white shadow-md transition active:scale-95 disabled:opacity-40"
            style={{ background: listening ? "var(--bad)" : "var(--accent)" }}>
            {listening ? <Square className="h-8 w-8" /> : <Mic className="h-9 w-9" />}
          </button>
        </div>
        <p className="mt-3 font-display text-base font-bold" role="status">
          {listening ? t(lang, "vsListening") : t(lang, "vsTapToSpeak")}
        </p>
        {heard && (
          <p className="mt-1.5 max-w-full rounded-2xl bg-accentsoft px-3.5 py-2 text-center font-bold text-accent">
            «{heard}»
          </p>
        )}
        {!supported && (
          <p className="mt-2 max-w-md text-center text-sm leading-relaxed text-dim">{t(lang, "vsUnsupported")}</p>
        )}
      </div>

      {/* Typed fallback / refinement: the same unified search. */}
      <form className="mt-5 flex gap-2" onSubmit={(e) => { e.preventDefault(); runSearchRef.current(query); }}>
        <label className="sr-only" htmlFor="vs-query">{t(lang, "vsTitle")}</label>
        <input id="vs-query" type="search" {...FIELDS.voiceSearch.query}
          value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder={t(lang, "vsPlaceholder")}
          className="min-h-12 min-w-0 flex-1 rounded-2xl border border-line bg-surface px-4 font-bold text-ink shadow-sm outline-none focus:border-accent" />
        <button type="submit" disabled={query.trim().length < 2 || searchM.isPending}
          className="flex min-h-12 shrink-0 items-center gap-1.5 rounded-2xl bg-accent px-4 font-bold text-white shadow-sm disabled:opacity-50">
          {searchM.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />}
          {t(lang, "vsSearchBtn")}
        </button>
      </form>

      {searchM.isPending && (
        <p className="flex items-center justify-center gap-2 py-8 text-dim" role="status">
          <Loader2 className="h-5 w-5 animate-spin" />
          {t(lang, "vsSearching", { grade: gradeName(grade, lang) })}
        </p>
      )}

      {searchM.isError && !searchM.isPending && (
        <div className="py-8 text-center">
          <p className="mb-3" style={{ color: "var(--bad)" }}>{t(lang, "loadError")}</p>
          <button type="button" onClick={() => runSearchRef.current(query)}
            className="rounded-xl bg-accent px-4 py-2.5 font-bold text-white">
            {t(lang, "retry")}
          </button>
        </div>
      )}

      {data && searchedFor && !searchM.isPending && (
        <div className="pop-in">
          <h2 className="mb-3 mt-6 font-display text-base font-bold">
            {t(lang, "vsResultsFor", { q: searchedFor })}
          </h2>

          {!hasResults && (
            <p className="rounded-3xl border border-line bg-surface p-4 text-sm leading-relaxed text-dim shadow-sm">
              {t(lang, "vsNoResults")}
            </p>
          )}

          {subjectMatches.length > 0 && (
            <section aria-label={t(lang, "vsSubjectsHead")}>
              <h3 className="mb-2 mt-4 font-display text-sm font-bold text-dim">{t(lang, "vsSubjectsHead")}</h3>
              <div className="flex flex-col gap-2">
                {subjectMatches.map((s) => (
                  <button key={s} type="button" onClick={() => onOpenSubject(`${grade}-${s}`)}
                    className="flex min-h-13 items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 text-start shadow-sm transition active:scale-[0.99]">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accentsoft text-accent">
                      <BookOpen className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold text-ink">{subjectName(s, lang)}</span>
                      <span className="block text-xs text-dim">{t(lang, "vsOpenSubject")}</span>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {data.topics.length > 0 && (
            <section aria-label={t(lang, "vsLessonsHead")}>
              <h3 className="mb-2 mt-5 font-display text-sm font-bold text-dim">{t(lang, "vsLessonsHead")}</h3>
              <div className="flex flex-col gap-2">
                {data.topics.map((tp) => (
                  <button key={`${tp.bankId}|${tp.name}`} type="button"
                    onClick={() => onOpenLesson(tp.bankId, tp.name)}
                    className="flex min-h-13 items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 text-start shadow-sm transition active:scale-[0.99]">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-goldsoft" style={{ color: "var(--gold)" }}>
                      <BookOpen className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold leading-snug text-ink">{tp.name}</span>
                      <span className="block text-xs text-dim">
                        {subjectName(subjectOf(tp.bankId), lang)} · {gradeName(grade, lang)}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-full bg-accentsoft px-2.5 py-1 text-xs font-bold text-accent">
                      {t(lang, "sumTopicQuestions", { n: tp.count })}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {data.questions.length > 0 && (
            <section aria-label={t(lang, "vsQuestionsHead")}>
              <h3 className="mb-2 mt-5 font-display text-sm font-bold text-dim">{t(lang, "vsQuestionsHead")}</h3>
              <div className="flex flex-col gap-2">
                {data.questions.map((qh, i) => (
                  <button key={`${qh.bankId}|${i}|${qh.q.slice(0, 24)}`} type="button"
                    onClick={() => onOpenQuestion(qh)}
                    className="flex min-h-13 items-start gap-3 rounded-2xl border border-line bg-surface p-3.5 text-start shadow-sm transition active:scale-[0.99]">
                    <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accentsoft text-accent">
                      <CircleHelp className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 block font-bold leading-snug text-ink">{qh.q}</span>
                      <span className="mt-0.5 block text-xs text-dim">
                        {t(lang, "vsQuestionFound", { subject: subjectName(subjectOf(qh.bankId), lang) })}
                        {qh.topic ? ` · ${qh.topic}` : ""}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
