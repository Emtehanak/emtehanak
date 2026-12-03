// المسار التعليمي — learning path (progress map).
//
// Each subject bank becomes a path of stages: its topics in bank
// order. A stage is passed when the student scores 60%+ on a topic
// quiz of 5+ questions (server-computed in getLearningPath from the
// student's real attempts); the next stage unlocks only after the
// previous one is passed. Tapping an unlocked stage jumps into the
// normal exam setup scoped to that topic (App's onStartStage).

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
Check, ChevronLeft, ChevronRight, Flag, Lock, Map as MapIcon, Moon, Play, RotateCcw, Sun,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { SubjectPicker } from "./SubjectPicker";
import {
gradeName, subjectName, t, type Lang,
} from "./i18n";

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;

export function LearningPathScreen({ lang, theme, onToggleTheme, token, user, onClose, onStartStage }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  user: MeUser | null;
  onClose: () => void;
  onStartStage: (bankId: string, topic: string) => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const nf = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
  const defaultGrade = user?.grade ?? "prim1";
  const [grade, setGrade] = useState(defaultGrade);
  const [subject, setSubject] = useState<string>("arabic");
  const bankId = `${grade}-${subject}`;

  const pathQ = useQuery({
    queryKey: ["learningPath", token, bankId],
    queryFn: () => api.getLearningPath({ token: token ?? "", bankId }),
    enabled: Boolean(token),
  });
  const path = pathQ.data;
  const firstUnpassed = path?.stages.findIndex((s) => !s.passed) ?? -1;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <MapIcon className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{t(lang, "pathTitle")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <p className="text-sm leading-relaxed text-ink">{t(lang, "pathDesc")}</p>
        {path && path.stages.length > 0 && (
          <div className="mt-3">
            <div className="mb-1.5 flex items-center justify-between text-sm font-bold">
              <span>{t(lang, "pathProgress", { a: path.passedCount, b: path.stages.length })}</span>
              <span className="text-dim">{subjectName(subject, lang)} · {gradeName(grade, lang)}</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-surface2">
              <div className="h-full rounded-full transition-all" style={{ width: `${(path.passedCount / Math.max(1, path.stages.length)) * 100}%`, background: "var(--accent)" }} />
            </div>
          </div>
        )}
      </div>

      <SubjectPicker lang={lang} grade={grade} subject={subject}
        onChange={(g, s) => { setGrade(g); setSubject(s); }} />

      <div className="mt-5">
        {pathQ.isPending && <p className="py-8 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
        {pathQ.error && (
          <div className="py-6 text-center">
            <p className="mb-3" style={{ color: "var(--bad)" }}>{t(lang, "loadError")}</p>
            <button type="button" onClick={() => void pathQ.refetch()} className="rounded-xl bg-accent px-4 py-2.5 font-bold text-white">
              {t(lang, "retry")}
            </button>
          </div>
        )}
        {path && path.stages.length === 0 && (
          <p className="rounded-2xl border border-dashed border-line bg-surface p-4 text-center text-sm text-dim">
            {t(lang, "loadError")}
          </p>
        )}
        {path && path.stages.length > 0 && (
          <ol className="relative flex flex-col gap-3">
            {path.stages.map((s, i) => {
              const isCurrent = i === firstUnpassed && s.unlocked;
              return (
                <li key={s.name} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 font-display text-base font-black"
                      style={s.passed
                        ? { background: "var(--good)", borderColor: "var(--good)", color: "#fff" }
                        : isCurrent
                          ? { background: "var(--accent-soft)", borderColor: "var(--accent)", color: "var(--accent)" }
                          : { background: "var(--surface)", borderColor: "var(--border)", color: "var(--dim)" }}>
                      {s.passed ? <Check className="h-5 w-5" /> : !s.unlocked ? <Lock className="h-4.5 w-4.5" /> : nf.format(i + 1)}
                    </span>
                    {i < path.stages.length - 1 && (
                      <span className="mt-1 w-0.5 flex-1 rounded" style={{ background: s.passed ? "var(--good)" : "var(--border)", minHeight: 14 }} />
                    )}
                  </div>
                  <div
                    className="min-w-0 flex-1 rounded-3xl border bg-surface p-4 shadow-sm"
                    style={{
                      borderColor: isCurrent ? "var(--accent)" : "var(--border)",
                      borderWidth: isCurrent ? 2 : 1,
                      opacity: s.unlocked ? 1 : 0.65,
                    }}>
                    <p className="flex flex-wrap items-center gap-2 font-display text-base font-bold text-ink">
                      <span className="min-w-0">{s.name}</span>
                      {s.passed && (
                        <span className="rounded-full px-2 py-0.5 text-[11px] font-black" style={{ background: "var(--good-soft)", color: "var(--good)" }}>
                          {t(lang, "pathPassed")}
                        </span>
                      )}
                      {isCurrent && (
                        <span className="flex items-center gap-1 rounded-full bg-accentsoft px-2 py-0.5 text-[11px] font-black text-accent">
                          <Flag className="h-3 w-3" /> {t(lang, "pathCurrent")}
                        </span>
                      )}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-dim">
                      {t(lang, "pathQuestionsCount", { n: nf.format(s.count) })}
                      {" · "}
                      {s.bestPct !== null ? t(lang, "pathBest", { n: Math.round(s.bestPct) }) : t(lang, "pathNotTried")}
                    </p>
                    {!s.unlocked && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-xs font-bold text-dim">
                        <Lock className="h-3.5 w-3.5" /> {t(lang, "pathLocked")}
                      </p>
                    )}
                    {s.unlocked && (
                      <button type="button" onClick={() => onStartStage(bankId, s.name)}
                        className="mt-3 flex min-h-11 items-center gap-2 rounded-xl bg-accent px-4 font-bold text-white transition active:scale-[0.99]">
                        {s.passed ? <RotateCcw className="h-4.5 w-4.5" /> : <Play className="h-4.5 w-4.5" />}
                        {s.passed ? t(lang, "pathReviewStage") : t(lang, "pathStartStage")}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </main>
  );
}
