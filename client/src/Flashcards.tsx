// بطاقات فلاش للمراجعة السريعة — flashcards for quick review.
//
// A deck is dealt by the server (getFlashcardDeck) from the subject
// bank's own questions: the front is the question, the back is its
// correct answer plus its own explanation. The student flips the card
// (real 3D CSS flip, tap to flip), then judges it — «عارفها» retires
// the card, «ناسيها» stores a forgotten mark server-side so the
// platform deals that card first in the next round for the same bank.

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
Check, Layers, Lightbulb, Play, RotateCcw, X,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import {
GRADE_SUBJECTS, STAGES, gradeName, stageName, stageOfGrade, subjectName,
t, type Lang, type StageId,
} from "./i18n";

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
type Deck = ApiResponse<typeof api, "getFlashcardDeck">;

export function FlashcardsScreen({ lang, token, user }: {
  lang: Lang;
  token: string | null;
  user: MeUser | null;
}) {
  const queryClient = useQueryClient();
  const defaultGrade = user?.role === "student" && user.grade ? user.grade : "prim1";
  const [stage, setStage] = useState<StageId>(user?.role === "student" && user.grade ? stageOfGrade(user.grade) : "prim");
  const [grade, setGrade] = useState(defaultGrade);
  const [subject, setSubject] = useState<string>(() => (GRADE_SUBJECTS[defaultGrade] ?? ["arabic"])[0] ?? "arabic");
  const [round, setRound] = useState(0);
  const [started, setStarted] = useState(false);
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [knownThisRound, setKnownThisRound] = useState(0);
  const [forgotThisRound, setForgotThisRound] = useState(0);

  const bankId = `${grade}-${subject}`;
  const grades = STAGES.find((s) => s.id === stage)?.grades ?? [];
  const subjects = GRADE_SUBJECTS[grade] ?? [];

  const deckQ = useQuery({
    queryKey: ["flashcards", token, bankId, round],
    queryFn: () => api.getFlashcardDeck({ token: token ?? "", bankId }),
    enabled: started && Boolean(token),
  });
  const deck: Deck | undefined = deckQ.data;
  const card = deck?.cards[cardIdx];

  const markM = useMutation({
    mutationFn: async (args: { qIndex: number; known: boolean }) =>
      await api.markFlashcard({ token: token ?? "", bankId, qIndex: args.qIndex, known: args.known }),
  });

  const startRound = () => {
    setCardIdx(0);
    setFlipped(false);
    setKnownThisRound(0);
    setForgotThisRound(0);
    setStarted(true);
  };

  const judge = (known: boolean) => {
    if (!card) return;
    markM.mutate({ qIndex: card.index, known });
    if (known) setKnownThisRound((n) => n + 1);
    else setForgotThisRound((n) => n + 1);
    setFlipped(false);
    // Small delay so the flip-back reads as a fresh card.
    setTimeout(() => setCardIdx((i) => i + 1), 120);
  };

  const newRound = () => {
    void queryClient.invalidateQueries({ queryKey: ["flashcards"] });
    setRound((r) => r + 1);
    startRound();
  };

  const done = started && deck && cardIdx >= deck.cards.length;

  return (
    <div>
      <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <p className="flex items-center gap-2 font-display text-lg font-bold">
          <Layers className="h-5 w-5 text-accent" /> {t(lang, "flashTitle")}
        </p>
        <p className="mt-1 text-sm leading-relaxed text-dim">{t(lang, "flashDesc")}</p>
        <p className="mt-2 flex items-start gap-2 rounded-2xl bg-accentsoft px-3.5 py-2.5 text-sm leading-relaxed text-ink">
          <Lightbulb className="mt-0.5 h-4.5 w-4.5 shrink-0 text-accent" />
          {t(lang, "flashHow")}
        </p>
      </div>

      {!started && (
        <div>
          <div className="mb-2 flex flex-wrap gap-2" role="radiogroup" aria-label={t(lang, "yourStage")}>
            {STAGES.map((s) => (
              <button key={s.id} type="button" role="radio" aria-checked={stage === s.id}
                onClick={() => {
                  setStage(s.id);
                  const g = s.grades[0] ?? grade;
                  setGrade(g);
                  setSubject((GRADE_SUBJECTS[g] ?? ["arabic"])[0] ?? "arabic");
                }}
                className="min-h-11 rounded-full border-2 px-4 font-bold"
                style={stage === s.id
                  ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
                  : { borderColor: "var(--border)", color: "var(--ink)" }}>
                {stageName(s.id, lang)}
              </button>
            ))}
          </div>
          <div className="mb-4 flex flex-wrap gap-2" role="radiogroup" aria-label={t(lang, "yourGrade")}>
            {grades.map((g) => (
              <button key={g} type="button" role="radio" aria-checked={grade === g}
                onClick={() => { setGrade(g); setSubject((GRADE_SUBJECTS[g] ?? ["arabic"])[0] ?? "arabic"); }}
                className="min-h-11 rounded-full border-2 px-3.5 text-sm font-bold"
                style={grade === g
                  ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
                  : { borderColor: "var(--border)", color: "var(--ink)" }}>
                {gradeName(g, lang)}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label={t(lang, "pickSubject")}>
            {subjects.map((s) => (
              <button key={s} type="button" role="radio" aria-checked={subject === s}
                onClick={() => setSubject(s)}
                className="flex min-h-12 items-center justify-center rounded-2xl border-2 px-3 font-bold"
                style={subject === s
                  ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
                  : { borderColor: "var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                {subjectName(s, lang)}
              </button>
            ))}
          </div>
          <button type="button" onClick={startRound} disabled={!token}
            className="mt-5 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-lg font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-60">
            <Play className="h-5.5 w-5.5" /> {t(lang, "flashStart")}
          </button>
          {!token && <p className="mt-2 text-center text-sm text-dim">{t(lang, "lbSignInHint")}</p>}
        </div>
      )}

      {started && deckQ.isPending && <p className="py-10 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
      {started && deckQ.error && (
        <div className="py-8 text-center">
          <p className="mb-3" style={{ color: "var(--bad)" }}>{t(lang, "loadError")}</p>
          <button type="button" onClick={() => void deckQ.refetch()} className="rounded-xl bg-accent px-4 py-2.5 font-bold text-white">
            {t(lang, "retry")}
          </button>
        </div>
      )}

      {started && deck && !done && card && (
        <div>
          <div className="mb-2 flex items-center justify-between text-sm font-bold text-dim">
            <span>{t(lang, "flashCardOf", { a: cardIdx + 1, b: deck.cards.length })}</span>
            <span>{subjectName(subject, lang)} · {gradeName(grade, lang)}</span>
          </div>
          <div className="mb-4 h-2 overflow-hidden rounded-full bg-surface2">
            <div className="h-full rounded-full transition-all" style={{ width: `${(cardIdx / deck.cards.length) * 100}%`, background: "var(--accent)" }} />
          </div>

          <button type="button" onClick={() => setFlipped(!flipped)} aria-label={t(lang, "flashTapToFlip")}
            className="flip-scene block h-72 w-full text-start sm:h-80">
            <span className={`flip-inner block h-full w-full ${flipped ? "flipped" : ""}`}>
              <span className="flip-face flex flex-col rounded-3xl border-2 border-line bg-surface p-5 shadow-sm">
                <span className="mb-2 flex items-center gap-1.5 text-xs font-black uppercase tracking-wide text-accent">
                  <Layers className="h-4 w-4" /> {t(lang, "flashQuestionSide")}
                </span>
                <span className="flex w-full flex-1 items-center overflow-y-auto font-display text-lg font-bold leading-relaxed text-ink">
                  {card.front}
                </span>
                <span className="mt-2 text-center text-xs font-bold text-dim">{t(lang, "flashTapToFlip")}</span>
              </span>
              <span className="flip-face back flex flex-col rounded-3xl border-2 p-5 shadow-sm" style={{ borderColor: "var(--accent)", background: "var(--accent-soft)" }}>
                <span className="mb-2 flex items-center gap-1.5 text-xs font-black uppercase tracking-wide text-accent">
                  <Check className="h-4 w-4" /> {t(lang, "flashAnswerSide")}
                </span>
                <span className="block overflow-y-auto">
                  <span className="block font-display text-lg font-black leading-relaxed text-ink">{card.answer}</span>
                  <span className="mt-2 block text-sm leading-loose text-ink">{card.why}</span>
                </span>
              </span>
            </span>
          </button>

          {flipped ? (
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button type="button" onClick={() => judge(false)}
                className="flex min-h-13 items-center justify-center gap-2 rounded-2xl px-3 font-display font-bold text-white" style={{ background: "var(--bad)" }}>
                <X className="h-5 w-5" /> {t(lang, "flashForgot")}
              </button>
              <button type="button" onClick={() => judge(true)}
                className="flex min-h-13 items-center justify-center gap-2 rounded-2xl px-3 font-display font-bold text-white" style={{ background: "var(--good)" }}>
                <Check className="h-5 w-5" /> {t(lang, "flashKnow")}
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setFlipped(true)}
              className="mt-4 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
              <RotateCcw className="h-5 w-5" /> {t(lang, "flashAnswerSide")}
            </button>
          )}
        </div>
      )}

      {done && deck && (
        <div className="pop-in flex flex-col items-center pt-2 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
            <Layers className="h-8 w-8" />
          </div>
          <h2 className="mt-3 font-display text-2xl font-bold">{t(lang, "flashDoneTitle")}</h2>
          <p className="mt-1 text-sm text-dim">{t(lang, "flashDoneDesc", { a: knownThisRound, b: deck.cards.length })}</p>
          {forgotThisRound > 0 && <p className="mt-1 text-sm text-dim">{t(lang, "flashDoneForgotten")}</p>}
          <div className="mt-4 grid w-full grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-line bg-surface p-3 shadow-sm">
              <p className="font-display text-lg font-black" style={{ color: "var(--good)" }}>{knownThisRound}</p>
              <p className="text-[11px] leading-tight text-dim">{t(lang, "flashKnow")}</p>
            </div>
            <div className="rounded-2xl border border-line bg-surface p-3 shadow-sm">
              <p className="font-display text-lg font-black" style={{ color: "var(--bad)" }}>{forgotThisRound}</p>
              <p className="text-[11px] leading-tight text-dim">{t(lang, "flashForgot")}</p>
            </div>
          </div>
          <p className="mt-3 text-sm text-dim">{t(lang, "flashKnownTotal", { n: deck.knownCount + knownThisRound })}</p>
          <button type="button" onClick={newRound}
            className="mt-5 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <RotateCcw className="h-5 w-5" /> {t(lang, "flashAgain")}
          </button>
          <button type="button" onClick={() => setStarted(false)}
            className="mt-2.5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
            {t(lang, "pickSubject")}
          </button>
        </div>
      )}
    </div>
  );
}
