// Shared helpers for the «ميزات متقدمة» waves 2 and 3 (2026-12-29,
// owner: «كله والمزيد» twice): twenty more advanced features, each
// bilingual with six learn cards, six challenges and an 8-question
// final quiz paying real points through recordChallengeResult (its
// own kind in BOTH editions), no key required anywhere.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Check, X } from "lucide-react";
import { GRADE_SUBJECTS, gradeName, subjectName, type Lang } from "./i18n";
import { askAssistantSmart } from "./localAi";
import { SegmentSpeaker, stopBrowserSpeech } from "./voice";
import {
  L, flagChallenge, fmtNum, learnChallenge, quizChallenge,
  type ChallengeDef, type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

export interface LegendaryProps extends WowScreenProps {
  grade?: string | null;
  userName?: string;
}

export const GRADES = ["prim1", "prim2", "prim3", "prim4", "prim5", "prim6", "prep1", "prep2", "prep3", "sec1", "sec2", "sec3"];

/** Compact quiz builder: [qAr,qEn, aAr,aEn, wAr,wEn, wAr,wEn, wAr,wEn, whyAr,whyEn] */
export type QuizRow = [string, string, string, string, string, string, string, string, string, string, string, string];
export function makeQuiz(rows: QuizRow[]): QuizQ[] {
  return rows.map((r, i) => {
    const optsAr = [r[2], r[4], r[6], r[8]];
    const optsEn = [r[3], r[5], r[7], r[9]];
    const pos = i % 4;
    const move = (arr: string[]) => {
      const [first, ...rest] = arr;
      const out = [...rest];
      out.splice(pos, 0, first ?? "");
      return out;
    };
    return { qAr: r[0], qEn: r[1], optsAr: move(optsAr), optsEn: move(optsEn), answer: pos, whyAr: r[10], whyEn: r[11] };
  });
}
export const cards = (rows: [string, string, string, string][]): LearnCard[] =>
  rows.map(([ar, en, bAr, bEn]) => ({ ar, en, bAr, bEn }));

export function useSpeaker() {
  const ref = useRef<SegmentSpeaker | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const speak = useCallback((text: string, lang: Lang, onSeg?: (i: number) => void) => {
    if (!ref.current) ref.current = new SegmentSpeaker(setSpeaking);
    const parts = text.split(/\n+/).map((s) => s.replace(/[#>*_`]/g, "").trim()).filter(Boolean);
    ref.current.speakSegments(parts.length ? parts : [text], lang, 0, (i) => onSeg?.(i));
  }, []);
  const stop = useCallback(() => { ref.current?.stop(); stopBrowserSpeech(); setSpeaking(false); }, []);
  useEffect(() => () => { ref.current?.stop(); }, []);
  return { speak, stop, speaking };
}

export async function askAI(props: LegendaryProps, question: string, subjectId = "") {
  const res = await askAssistantSmart({
    token: props.token ?? "", lang: props.lang, question,
    grade: props.grade ?? "", subjectId,
  });
  return res.answer;
}

export function BigBtn({ onClick, disabled, children, tone }: {
  onClick: () => void; disabled?: boolean; children: ReactNode; tone?: "gold" | "plain";
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-4 font-display font-bold transition active:scale-[0.99] disabled:opacity-50"
      style={tone === "gold"
        ? { background: "var(--gold)", color: "#fff" }
        : tone === "plain"
          ? { background: "var(--surface)", color: "var(--text)", border: "1px solid var(--border)" }
          : { background: "var(--accent)", color: "var(--on-accent)" }}>
      {children}
    </button>
  );
}

export function GradeSubjectPick({ lang, grade, setGrade, subject, setSubject }: {
  lang: Lang; grade: string; setGrade: (g: string) => void;
  subject: string; setSubject: (s: string) => void;
}) {
  const subjects = GRADE_SUBJECTS[grade] ?? ["math"];
  return (
    <div className="grid gap-2.5">
      <label className="grid gap-1 text-sm font-bold text-ink">
        {L(lang, "الصف الدراسي", "Grade")}
        <select aria-label={L(lang, "الصف الدراسي", "Grade")} value={grade}
          onChange={(e) => { setGrade(e.target.value); setSubject((GRADE_SUBJECTS[e.target.value] ?? ["math"])[0] ?? "math"); }}
          className="min-h-12 rounded-2xl border border-line bg-bg px-3 font-display font-bold text-ink">
          {GRADES.map((g) => <option key={g} value={g}>{gradeName(g, lang)}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-bold text-ink">
        {L(lang, "المادة", "Subject")}
        <select aria-label={L(lang, "المادة", "Subject")} value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="min-h-12 rounded-2xl border border-line bg-bg px-3 font-display font-bold text-ink">
          {subjects.map((s) => <option key={s} value={s}>{subjectName(s, lang)}</option>)}
        </select>
      </label>
    </div>
  );
}

export interface BankQ { q: string; options: string[]; answer: number; why: string }
export function McqBlock({ q, picked, onPick }: {
  q: BankQ; picked: number | null; onPick: (i: number) => void;
}) {
  return (
    <div>
      <p className="font-display text-base font-bold leading-relaxed text-ink">{q.q}</p>
      <div className="mt-3 grid gap-2">
        {q.options.map((opt, i) => {
          const isA = i === q.answer; const isP = picked === i;
          return (
            <button key={`${opt}-${i}`} type="button" disabled={picked !== null} onClick={() => onPick(i)}
              className="min-h-12 rounded-2xl border-2 px-4 text-start font-display font-bold text-ink"
              style={{
                borderColor: picked !== null && isA ? "var(--good)" : isP ? "var(--bad)" : "var(--border)",
                background: picked !== null && isA ? "var(--good-soft)" : isP ? "var(--bad-soft)" : "var(--bg)",
              }}>
              <span dir="auto">{opt}</span>
              {picked !== null && isA && <Check className="ms-2 inline h-5 w-5" style={{ color: "var(--good)" }} />}
              {isP && !isA && <X className="ms-2 inline h-5 w-5" style={{ color: "var(--bad)" }} />}
            </button>
          );
        })}
      </div>
      {picked !== null && q.why && (
        <p className="pop-in mt-3 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm leading-relaxed text-accent">{q.why}</p>
      )}
    </div>
  );
}

export function shellProps(p: LegendaryProps) {
  return { lang: p.lang, theme: p.theme, onToggleTheme: p.onToggleTheme, token: p.token, onClose: p.onClose };
}
export function challengesOf(rows: [string, string, string][]): ChallengeDef[] {
  return [...rows.map(([id, ar, en]) => flagChallenge(id, ar, en)), learnChallenge, quizChallenge];
}

/** Small localStorage JSON store for feature artefacts (inventions,
 *  films, portfolios…) — device-local, like every wow feature. */
export function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }
}
export function saveJson(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
}

export { L, fmtNum };
