// ألغاز شطرنج تعليمية — educational chess puzzles: mate in 1 / mate in 2.
//
// Seventeen composed positions in three graduated levels (see
// chessPuzzleData.ts): classic mate-in-1 patterns, mate-in-2 with a
// forcing key, and mate-in-2 with a sacrifice or a forcing rook check.
// The student always plays White on a real chess board driven by the
// platform's own chess engine (server/src/boardgames.ts) — the same
// engine that powers the arcade chess game — so every move is fully
// legal (castling, en passant, promotion included).
//
// Grading is by the engine, not by the stored line: a move solves the
// puzzle when it really is checkmate, and for mate-in-2 any first move
// after which EVERY Black reply can be mated counts as the key (all
// positions were machine-verified at build time to have that
// property). After a correct key the app answers with Black's toughest
// reply (the one with the fewest mating answers, preferring the stored
// main line), and the student must find the mate. A wrong move is
// rejected with feedback and counted as a mistake; a hint first shows
// the puzzle's hint text, then highlights the piece to move; "show
// solution" plays the stored line move by move. Solving a puzzle
// without the shown solution pays account points server-side through
// recordChallengeResult (kind "chesspuzzle", 5 points once per puzzle
// per day). Progress (stars per puzzle) is kept on the device.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
Check, ChevronLeft, ChevronRight, Crown, Eye, Lightbulb, Moon,
RotateCcw, Star, Sun, Trophy,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";
import { CHESS_LEVELS, CHESS_PUZZLES, fenToState, type ChessPuzzle } from "./chessPuzzleData";
import {
chessApplyToState, chessFindMove, chessInCheck, chessLegalMoves,
chessMoveNotation, chessStatus,
type ChessMove, type ChessState,
} from "../../server/src/boardgames";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const num = (n: number, lang: Lang) =>
  new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(n);

const GLYPHS: Record<string, string> = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };

const PROGRESS_KEY = "emtehanak.chesspuzzles.v1";
type ProgressMap = Record<string, { stars: number; assisted: boolean }>;

function loadProgress(): ProgressMap {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === "object") return parsed as ProgressMap;
  } catch { /* private mode */ }
  return {};
}
function saveProgress(map: ProgressMap) {
  try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(map)); } catch { /* private mode */ }
}

function isMate(state: ChessState): boolean {
  const s = chessStatus(state);
  return s.over && s.result === "checkmate";
}
function matingMoves(state: ChessState): ChessMove[] {
  return chessLegalMoves(state).filter((m) => isMate(chessApplyToState(state, m)));
}
/** A mate-in-2 key: not mate itself, Black still has a move, and every
 *  Black reply can be mated in one. */
function isKeyMove(state: ChessState, move: ChessMove): boolean {
  const after = chessApplyToState(state, move);
  if (isMate(after)) return false;
  const replies = chessLegalMoves(after);
  if (replies.length === 0) return false;
  return replies.every((r) => matingMoves(chessApplyToState(after, r)).length > 0);
}
/** Black's toughest reply: fewest white mating answers; the stored
 *  main-line reply wins ties so the lesson line is what students see. */
function chooseReply(afterKey: ChessState, puzzle: ChessPuzzle): ChessMove | null {
  const replies = chessLegalMoves(afterKey);
  let best: ChessMove | null = null;
  let bestCount = Infinity;
  for (const r of replies) {
    const count = matingMoves(chessApplyToState(afterKey, r)).length;
    if (count < bestCount) { bestCount = count; best = r; }
  }
  const storedEnc = puzzle.solution[1];
  if (storedEnc) {
    const stored = chessFindMove(afterKey, storedEnc);
    if (stored && matingMoves(chessApplyToState(afterKey, stored)).length === bestCount) return stored;
  }
  return best;
}

type Phase = "levels" | "list" | "play";
type Stage = "key" | "replying" | "finish";
type Feedback = { kind: "good" | "bad" | "info"; text: string } | null;

export function ChessPuzzlesScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const FwdIcon = lang === "ar" ? ChevronLeft : ChevronRight;
  const queryClient = useQueryClient();

  const [phase, setPhase] = useState<Phase>("levels");
  const [level, setLevel] = useState<1 | 2 | 3>(1);
  const [puzzle, setPuzzle] = useState<ChessPuzzle | null>(null);
  const [progress, setProgress] = useState<ProgressMap>(loadProgress);

  // ---- play state ----
  const [board, setBoard] = useState<ChessState | null>(null);
  const [stage, setStage] = useState<Stage>("key");
  const [selected, setSelected] = useState<number | null>(null);
  const [promo, setPromo] = useState<{ from: number; to: number } | null>(null);
  const [lastMove, setLastMove] = useState<{ from: number; to: number } | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [hintStage, setHintStage] = useState(0); // 0 none, 1 text, 2 piece highlighted
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [solved, setSolved] = useState(false);
  const [assisted, setAssisted] = useState(false);
  const [earnedStars, setEarnedStars] = useState(0);
  const [showingSolution, setShowingSolution] = useState(false);
  const [awarded, setAwarded] = useState<number | null>(null);
  const startRef = useRef(0);
  const recordedRef = useRef(false);
  const runRef = useRef(0);

  const recordM = useMutation({
    mutationFn: async (args: { level: number; durationSec: number }) =>
      await api.recordChallengeResult({
        token: token ?? undefined, kind: "chesspuzzle", correct: 1, total: 1,
        durationSec: args.durationSec, localDate: localToday(), level: args.level,
      }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
      void queryClient.invalidateQueries({ queryKey: ["me"] });
    },
  });

  const levelPuzzles = useMemo(() => CHESS_PUZZLES.filter((p) => p.level === level), [level]);
  const solvedInLevel = (lv: number) =>
    CHESS_PUZZLES.filter((p) => p.level === lv && progress[p.id]).length;

  function openPuzzle(p: ChessPuzzle) {
    setPuzzle(p);
    setBoard(fenToState(p.fen));
    setStage("key");
    setSelected(null);
    setPromo(null);
    setLastMove(null);
    setMistakes(0);
    setHintStage(0);
    setFeedback(null);
    setSolved(false);
    setAssisted(false);
    setEarnedStars(0);
    setShowingSolution(false);
    setAwarded(null);
    recordedRef.current = false;
    runRef.current += 1;
    startRef.current = Date.now();
    setPhase("play");
  }

  function finishSolve(wasAssisted: boolean) {
    if (!puzzle) return;
    setSolved(true);
    const stars = wasAssisted ? 1 : mistakes === 0 && hintStage < 2 ? 3 : mistakes <= 2 ? 2 : 1;
    setEarnedStars(stars);
    setProgress((prev) => {
      const old = prev[puzzle.id];
      if (old && old.stars >= stars) return prev;
      const next = { ...prev, [puzzle.id]: { stars, assisted: wasAssisted } };
      saveProgress(next);
      return next;
    });
    if (!wasAssisted && token && !recordedRef.current) {
      recordedRef.current = true;
      const idx = CHESS_PUZZLES.findIndex((p) => p.id === puzzle.id);
      recordM.mutate({
        level: idx + 1,
        durationSec: Math.max(1, Math.round((Date.now() - startRef.current) / 1000)),
      });
    }
  }

  // ---- solution playback ----
  useEffect(() => {
    if (!showingSolution || !puzzle) return;
    let state = fenToState(puzzle.fen);
    setBoard(state);
    setLastMove(null);
    setSelected(null);
    setPromo(null);
    let i = 0;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      if (cancelled) return;
      if (i >= puzzle.solution.length) { finishSolve(true); return; }
      const mv = chessFindMove(state, puzzle.solution[i]!);
      if (!mv) return;
      state = chessApplyToState(state, mv);
      setBoard(state);
      setLastMove({ from: mv.from, to: mv.to });
      i += 1;
      timer = setTimeout(step, 950);
    };
    timer = setTimeout(step, 800);
    return () => { cancelled = true; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showingSolution, puzzle]);

  const legal = useMemo(
    () => (board && !solved && !showingSolution && stage !== "replying" && board.turn === "w"
      ? chessLegalMoves(board)
      : []),
    [board, solved, showingSolution, stage],
  );
  const targets = useMemo(() => {
    const map = new Map<number, ChessMove[]>();
    if (selected === null) return map;
    for (const m of legal) {
      if (m.from !== selected) continue;
      const list = map.get(m.to) ?? [];
      list.push(m);
      map.set(m.to, list);
    }
    return map;
  }, [legal, selected]);

  const hintMove = useMemo((): ChessMove | null => {
    if (!puzzle || !board || solved || hintStage < 2) return null;
    if (stage === "finish") return matingMoves(board)[0] ?? null;
    if (stage === "key") {
      const stored = chessFindMove(board, puzzle.solution[0]!);
      if (stored) return stored;
      return matingMoves(board)[0] ?? legal.find((m) => isKeyMove(board, m)) ?? null;
    }
    return null;
  }, [puzzle, board, solved, hintStage, stage, legal]);

  const checkKing = useMemo(() => {
    if (!board) return -1;
    if (!chessInCheck(board, board.turn)) return -1;
    const target = `${board.turn}k`;
    return board.board.indexOf(target);
  }, [board]);

  function tryMove(move: ChessMove) {
    if (!board || !puzzle) return;
    const next = chessApplyToState(board, move);
    setSelected(null);
    setPromo(null);
    if (isMate(next)) {
      setBoard(next);
      setLastMove({ from: move.from, to: move.to });
      setFeedback({ kind: "good", text: L(lang, "كش مات! أحسنت 🎉", "Checkmate! Well done 🎉") });
      finishSolve(false);
      return;
    }
    if (puzzle.level > 1 && stage === "key" && isKeyMove(board, move)) {
      setBoard(next);
      setLastMove({ from: move.from, to: move.to });
      setStage("replying");
      setFeedback({ kind: "info", text: L(lang, "حركة صحيحة! الأسود يفكّر في ردّه…", "Correct move! Black is thinking…") });
      const keyState = next;
      const run = runRef.current;
      setTimeout(() => {
        if (runRef.current !== run) return; // puzzle was restarted meanwhile
        const reply = chooseReply(keyState, puzzle);
        if (!reply) return;
        const after = chessApplyToState(keyState, reply);
        setBoard(after);
        setLastMove({ from: reply.from, to: reply.to });
        setStage("finish");
        setFeedback({
          kind: "info",
          text: L(lang,
            `الأسود ردّ بـ ${chessMoveNotation(keyState, reply)} — الآن أعطِ المات في حركة واحدة!`,
            `Black replied ${chessMoveNotation(keyState, reply)} — now deliver mate in one move!`),
        });
      }, 700);
      return;
    }
    // Wrong move: reject it (the board does not change) and explain.
    setMistakes((m) => m + 1);
    const gaveCheck = chessInCheck(next, "b");
    setFeedback({
      kind: "bad",
      text: gaveCheck
        ? L(lang, "هذا كش، لكنه ليس ماتًا — الملك الأسود ما زال عنده مهرب. فكّر في مربعات هربه!", "That's check, but not mate — the black king still has an escape. Think about its flight squares!")
        : stage === "finish"
          ? L(lang, "ليست حركة المات. ابحث عن كش لا يستطيع الملك الهرب منه ولا أكل صاحبه!", "Not the mating move. Look for a check the king can neither escape nor capture!")
          : L(lang, "ليست الحركة الصحيحة. جرّب قطعة أخرى، أو اطلب تلميحًا!", "Not the right move. Try another piece, or ask for a hint!"),
    });
  }

  function tapSquare(idx: number) {
    if (!board || solved || showingSolution || stage === "replying") return;
    const cell = board.board[idx] ?? "";
    if (selected !== null && targets.has(idx)) {
      const options = targets.get(idx)!;
      if (options.length > 1) { setPromo({ from: selected, to: idx }); return; }
      tryMove(options[0]!);
      return;
    }
    if (cell !== "" && cell[0] === "w") setSelected(idx);
    else setSelected(null);
  }

  function restartPuzzle() {
    if (puzzle) openPuzzle(puzzle);
  }

  const nextPuzzle = useMemo(() => {
    if (!puzzle) return null;
    const list = CHESS_PUZZLES.filter((p) => p.level === puzzle.level);
    const i = list.findIndex((p) => p.id === puzzle.id);
    return i >= 0 && i + 1 < list.length ? list[i + 1]! : null;
  }, [puzzle]);

  const headerTitle = phase === "levels"
    ? L(lang, "ألغاز شطرنج تعليمية", "Educational Chess Puzzles")
    : phase === "list"
      ? (lang === "ar" ? CHESS_LEVELS[level - 1]!.titleAr : CHESS_LEVELS[level - 1]!.titleEn)
      : puzzle
        ? (lang === "ar" ? puzzle.titleAr : puzzle.titleEn)
        : "";

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={() => {
          if (phase === "play") setPhase("list");
          else if (phase === "list") setPhase("levels");
          else onClose();
        }} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Crown className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{headerTitle}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {/* ---------------- level picker ---------------- */}
      {phase === "levels" && (
        <div>
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-sm leading-relaxed text-ink">
              {L(lang,
                "أنت تلعب بالأبيض دائمًا على رقعة شطرنج حقيقية بنفس محرك لعبة الشطرنج في المنصة. في كل لغز: أعطِ كش مات في حركة واحدة أو حركتين — أي حركة مات حقيقية تُقبل، وليست هناك إجابة واحدة محفوظة. الحركة الخاطئة لا تُنفَّذ: ستسمع لماذا ليست ماتًا وتعيد المحاولة. وكل لغز تحلّه بنفسك (من غير «أرني الحل») يكسبك ٥ نقاط في حسابك، مرة واحدة في اليوم لكل لغز.",
                "You always play White on a real chess board powered by the same engine as the platform's chess game. In every puzzle, deliver checkmate in one or two moves — any real mating move counts, there is no single memorised answer. A wrong move is not played: you are told why it is not mate and you try again. Every puzzle you solve yourself (without “show the solution”) earns 5 account points, once per day per puzzle.")}
            </p>
            <p className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
              <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
                <Crown className="h-4 w-4" />
                {L(lang, `${num(CHESS_PUZZLES.length, lang)} لغزًا في ٣ مستويات`, `${CHESS_PUZZLES.length} puzzles in 3 levels`)}
              </span>
              <span className="flex items-center gap-1.5 rounded-full bg-surface2 px-3 py-1">
                <Trophy className="h-4 w-4 text-accent" />
                {L(lang, `${num(CHESS_PUZZLES.filter((p) => progress[p.id]).length, lang)} / ${num(CHESS_PUZZLES.length, lang)} محلولة`, `${CHESS_PUZZLES.filter((p) => progress[p.id]).length} / ${CHESS_PUZZLES.length} solved`)}
              </span>
            </p>
          </div>

          <div className="flex flex-col gap-3" role="group" aria-label={L(lang, "اختر المستوى", "Choose a level")}>
            {CHESS_LEVELS.map((lv) => {
              const total = CHESS_PUZZLES.filter((p) => p.level === lv.level).length;
              const done = solvedInLevel(lv.level);
              return (
                <button key={lv.level} type="button"
                  onClick={() => { setLevel(lv.level); setPhase("list"); }}
                  className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-4 text-start shadow-sm transition active:scale-[0.99]">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accentsoft font-display text-lg font-black text-accent">
                    {num(lv.level, lang)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-base font-bold leading-snug text-ink">
                      {lang === "ar" ? lv.titleAr : lv.titleEn}
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-dim">
                      {lang === "ar" ? lv.descAr : lv.descEn}
                    </span>
                    <span className="mt-2 block h-2 overflow-hidden rounded-full bg-surface2">
                      <span className="block h-full rounded-full bg-accent" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full bg-accentsoft px-2.5 py-1 text-xs font-bold text-accent">
                    {num(done, lang)}/{num(total, lang)}
                  </span>
                  <FwdIcon className="h-5 w-5 shrink-0 text-dim" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ---------------- puzzle list ---------------- */}
      {phase === "list" && (
        <div className="flex flex-col gap-2.5" role="group" aria-label={L(lang, "اختر لغزًا", "Choose a puzzle")}>
          {levelPuzzles.map((p, i) => {
            const rec = progress[p.id];
            return (
              <button key={p.id} type="button" onClick={() => openPuzzle(p)}
                className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-4 text-start shadow-sm transition active:scale-[0.99]">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accentsoft font-display text-base font-black text-accent">
                  {num(i + 1, lang)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-base font-bold leading-snug text-ink">
                    {lang === "ar" ? p.titleAr : p.titleEn}
                  </span>
                  <span className="mt-0.5 block text-xs text-dim">
                    {p.level === 1
                      ? L(lang, "مات في حركة واحدة", "Mate in one move")
                      : L(lang, "مات في حركتين", "Mate in two moves")}
                  </span>
                </span>
                {rec ? (
                  <span className="flex shrink-0 items-center gap-1" aria-label={L(lang, "محلول", "Solved")}>
                    {[1, 2, 3].map((s) => (
                      <Star key={s} className={`h-4 w-4 ${s <= rec.stars ? "fill-[var(--gold)] text-[var(--gold)]" : "text-dim"}`} />
                    ))}
                    <Check className="h-5 w-5 text-[var(--good)]" />
                  </span>
                ) : (
                  <FwdIcon className="h-5 w-5 shrink-0 text-dim" />
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* ---------------- play ---------------- */}
      {phase === "play" && puzzle && board && (
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-accentsoft px-3 py-1 text-sm font-bold text-accent">
              {puzzle.level === 1
                ? L(lang, "الأبيض يلعب ويميت في حركة واحدة", "White to play and mate in one")
                : stage === "finish"
                  ? L(lang, "أعطِ المات الآن في حركة واحدة!", "Now give mate in one move!")
                  : L(lang, "الأبيض يلعب ويميت في حركتين", "White to play and mate in two")}
            </span>
            {mistakes > 0 && (
              <span className="rounded-full bg-badsoft px-3 py-1 text-sm font-bold text-bad">
                {L(lang, `محاولات خاطئة: ${num(mistakes, lang)}`, `Wrong tries: ${mistakes}`)}
              </span>
            )}
            {solved && (
              <span className="flex items-center gap-1 rounded-full bg-goodsoft px-3 py-1 text-sm font-bold text-good">
                <Check className="h-4 w-4" />
                {L(lang, "تم الحل!", "Solved!")}
              </span>
            )}
          </div>

          {/* board */}
          <div className="relative">
            <div className="mx-auto grid w-full max-w-[480px] grid-cols-8 overflow-hidden rounded-2xl border-2 shadow-md"
              style={{ borderColor: "var(--border)", direction: "ltr" }}>
              {Array.from({ length: 64 }, (_, idx) => {
                const r = Math.floor(idx / 8);
                const c = idx % 8;
                const cell = board.board[idx] ?? "";
                const dark = (r + c) % 2 === 1;
                const isSelected = selected === idx;
                const isTarget = targets.has(idx);
                const isLast = lastMove !== null && (lastMove.from === idx || lastMove.to === idx);
                const isCheck = idx === checkKing;
                const isHintFrom = hintMove !== null && hintMove.from === idx;
                const isHintTo = hintMove !== null && hintMove.to === idx;
                return (
                  <button key={idx} type="button" onClick={() => tapSquare(idx)}
                    aria-label={`${"abcdefgh"[c] ?? ""}${8 - r}${cell ? ` ${cell}` : ""}`}
                    className="relative flex aspect-square items-center justify-center"
                    style={{
                      background: isCheck
                        ? "#e05252"
                        : isHintFrom || isHintTo
                          ? "#5b8dd9"
                          : isSelected
                            ? "#7fb069"
                            : isLast
                              ? dark ? "#c9a86a" : "#e8d29a"
                              : dark ? "#b07d4f" : "#eed9b7",
                    }}>
                    {c === 0 && (
                      <span className="absolute start-0.5 top-0.5 text-[9px] font-bold" style={{ color: dark ? "#eed9b7" : "#b07d4f" }}>
                        {8 - r}
                      </span>
                    )}
                    {r === 7 && (
                      <span className="absolute bottom-0.5 end-0.5 text-[9px] font-bold" style={{ color: dark ? "#eed9b7" : "#b07d4f" }}>
                        {"abcdefgh"[c]}
                      </span>
                    )}
                    {isTarget && cell === "" && (
                      <span className="pointer-events-none absolute h-[26%] w-[26%] rounded-full" style={{ background: "rgba(20, 60, 40, 0.35)" }} />
                    )}
                    {isTarget && cell !== "" && (
                      <span className="pointer-events-none absolute inset-[3%] rounded-full border-4" style={{ borderColor: "rgba(20, 60, 40, 0.4)" }} />
                    )}
                    {cell !== "" && (
                      <span className="relative select-none leading-none"
                        style={{
                          fontSize: "clamp(22px, 8.5vw, 40px)",
                          color: cell[0] === "w" ? "#fbfbf7" : "#22252b",
                          textShadow: cell[0] === "w"
                            ? "0 0 3px rgba(0,0,0,0.9), 0 2px 3px rgba(0,0,0,0.55)"
                            : "0 0 2px rgba(255,255,255,0.35), 0 1px 2px rgba(0,0,0,0.4)",
                        }}>
                        {GLYPHS[cell[1]!] ?? ""}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {promo && (
              <div className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl" style={{ background: "rgba(10, 15, 12, 0.55)" }}>
                <div className="pop-in rounded-3xl border border-line bg-surface p-4 text-center shadow-xl">
                  <p className="mb-3 font-display font-bold text-ink">{L(lang, "رقِّ البيدق إلى:", "Promote the pawn to:")}</p>
                  <div className="flex gap-2">
                    {(["q", "r", "b", "n"] as const).map((type) => (
                      <button key={type} type="button" aria-label={type}
                        onClick={() => {
                          const move = legal.find((m) => m.from === promo.from && m.to === promo.to && m.promo === type);
                          setPromo(null);
                          if (move) tryMove(move);
                        }}
                        className="flex h-14 w-14 items-center justify-center rounded-2xl border border-line text-4xl"
                        style={{ color: "#fbfbf7", textShadow: "0 0 3px rgba(0,0,0,0.9)", background: "var(--surface-2)" }}>
                        {GLYPHS[type]}
                      </button>
                    ))}
                  </div>
                  <button type="button" onClick={() => setPromo(null)} className="mt-3 text-sm font-bold text-dim">
                    {L(lang, "إلغاء", "Cancel")}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* feedback */}
          {feedback && (
            <div className={`pop-in mt-3 rounded-2xl border px-4 py-3 text-sm font-bold leading-relaxed ${
              feedback.kind === "good"
                ? "border-line bg-goodsoft text-good"
                : feedback.kind === "bad"
                  ? "border-line bg-badsoft text-bad"
                  : "border-line bg-accentsoft text-accent"
            }`}>
              {feedback.text}
            </div>
          )}

          {/* hint text */}
          {hintStage >= 1 && !solved && (
            <div className="mt-3 rounded-2xl border border-line bg-goldsoft px-4 py-3 text-sm leading-relaxed text-ink">
              <span className="mb-1 flex items-center gap-1.5 font-display font-bold">
                <Lightbulb className="h-4 w-4 text-gold" />
                {L(lang, "تلميح", "Hint")}
              </span>
              {lang === "ar" ? puzzle.hintAr : puzzle.hintEn}
              {hintStage >= 2 && (
                <span className="mt-1 block font-bold text-accent">
                  {L(lang, "القطعة المطلوب تحريكها ومربع وصولها مظلّلان بالأزرق على الرقعة.", "The piece to move and its destination are highlighted in blue on the board.")}
                </span>
              )}
            </div>
          )}

          {/* controls */}
          {!solved && !showingSolution && (
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={() => setHintStage((h) => Math.min(2, h + 1))}
                disabled={hintStage >= 2}
                className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-sm font-bold text-ink disabled:opacity-50">
                <Lightbulb className="h-4 w-4 text-gold" />
                {hintStage === 0
                  ? L(lang, "تلميح", "Hint")
                  : L(lang, "أرني القطعة", "Show me the piece")}
              </button>
              <button type="button" onClick={() => { setAssisted(true); setShowingSolution(true); }}
                className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-sm font-bold text-ink">
                <Eye className="h-4 w-4 text-accent" />
                {L(lang, "أرني الحل", "Show the solution")}
              </button>
              <button type="button" onClick={restartPuzzle}
                className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-sm font-bold text-ink">
                <RotateCcw className="h-4 w-4 text-accent" />
                {L(lang, "ابدأ من جديد", "Restart")}
              </button>
            </div>
          )}

          {/* solved panel */}
          {solved && (
            <div className="screen-in mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <div className="flex items-center gap-2">
                <span className="flex" aria-label={L(lang, "نجومك", "Your stars")}>
                  {[1, 2, 3].map((s) => (
                    <Star key={s} className={`h-6 w-6 ${s <= earnedStars ? "fill-[var(--gold)] text-[var(--gold)]" : "text-dim"}`} />
                  ))}
                </span>
                <span className="font-display text-base font-bold text-ink">
                  {assisted
                    ? L(lang, "شاهدت الحل — جرّب لغزًا آخر بنفسك!", "You watched the solution — try another puzzle yourself!")
                    : mistakes === 0
                      ? L(lang, "مذهل! حللتها من أول محاولة", "Brilliant! Solved on the first try")
                      : L(lang, "أحسنت! تم حل اللغز", "Well done! Puzzle solved")}
                </span>
              </div>
              {awarded !== null && awarded > 0 && (
                <p className="mt-2 flex items-center gap-1.5 text-sm font-bold text-accent">
                  <Trophy className="h-4 w-4" />
                  {L(lang, `أضيفت ${num(awarded, lang)} نقاط إلى حسابك`, `${awarded} points added to your account`)}
                </p>
              )}
              <p className="mt-3 text-sm leading-relaxed text-ink">
                <span className="mb-1 block font-display font-bold">{L(lang, "شرح الحل", "The idea")}</span>
                {lang === "ar" ? puzzle.explainAr : puzzle.explainEn}
              </p>
              <p className="mt-2 text-xs font-bold text-dim">
                {L(lang, "خط الحل:", "Solution line:")}{" "}
                <span dir="ltr" className="inline-block">
                  {(() => {
                    const parts: string[] = [];
                    let s = fenToState(puzzle.fen);
                    for (const enc of puzzle.solution) {
                      const mv = chessFindMove(s, enc);
                      if (!mv) break;
                      parts.push(chessMoveNotation(s, mv));
                      s = chessApplyToState(s, mv);
                    }
                    return parts.join("  ");
                  })()}
                </span>
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {nextPuzzle ? (
                  <button type="button" onClick={() => openPuzzle(nextPuzzle)}
                    className="flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-bold text-white">
                    {L(lang, "اللغز التالي", "Next puzzle")}
                    <FwdIcon className="h-4 w-4" />
                  </button>
                ) : (
                  <button type="button" onClick={() => setPhase("levels")}
                    className="flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-bold text-white">
                    {L(lang, "كل المستويات", "All levels")}
                    <FwdIcon className="h-4 w-4" />
                  </button>
                )}
                <button type="button" onClick={restartPuzzle}
                  className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-sm font-bold text-ink">
                  <RotateCcw className="h-4 w-4 text-accent" />
                  {L(lang, "العبها مرة أخرى", "Play it again")}
                </button>
                <button type="button" onClick={() => setPhase("list")}
                  className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-sm font-bold text-ink">
                  {L(lang, "قائمة الألغاز", "Puzzle list")}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
