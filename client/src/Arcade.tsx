// ركن الألعاب الترفيهية — real entertainment games, not question games.
//
// Twelve complete board games, each playable three ways:
//   - against the computer, at three difficulty levels (easy / normal /
//     hard) — a real alpha-beta search opponent from the shared rules
//     module (server/src/boardgames.ts);
//   - online against real players: challenge anyone on the platform
//     with a quick match or from the open-challenges lobby, or play a
//     friend with a match code — both clients poll `getBoardMatch`
//     while the server validates every move against the full rules;
//   - two players on the same device (pass-and-play).
//
//   chess     — full rules: legal moves, check/checkmate/stalemate,
//               castling, en passant, promotion, draws.
//   checkers  — forced captures, jump chains, crowning.
//   connect4  — drop discs, four in a row wins.
//   othello   — flip trapped discs; most discs at the end wins.
//   tictactoe — the classic 3×3; the hard computer never loses.
//   gomoku    — place stones on a 9×9 grid; five in a row wins.
//   mancala   — Kalah: sow your pits' stones, capture, fill your store;
//               landing in the store earns another turn.
//   dots      — Dots & Boxes: draw edges, complete boxes to claim them
//               (and play again); most boxes at the end wins.
//   breakthrough — pawn race: advance/capture, first pawn home wins.
//   ultimate  — Ultimate Tic-Tac-Toe: nine mini boards; the cell you
//               play in sends your opponent to that board; claim
//               three boards in a row to win.
//   quoridor  — race your pawn to the far row; spend walls to slow
//               your opponent (a wall may never block the path fully).
//   snakes    — Snakes & Ladders: deterministic dice from the shared
//               rules module, ladders climb, snakes slide, a six rolls
//               again, first to square 100 wins.

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
ArrowDown, ArrowUp, ArrowUpDown, Bot, Check, ChevronLeft, ChevronRight, Circle, CircleDot, Coins,
Component, Contrast, Copy, Crown, Dices,
Disc3, Fence, Flag, Globe, Hash, History, Hourglass, LayoutGrid, Loader2, LogIn, Play, Plus, Rocket, RotateCcw,
Smartphone, Swords, Target, Trophy, Users, X, Zap,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { UserAvatar } from "./UserAvatar";
import { stageName, t, type DictKey, type Lang, type StageId } from "./i18n";
import {
btApplyMove, btBestMove, btFindMove, btLegalMoves, btMoveToString, btReplay, btWinner,
c4Apply, c4BestColumn, c4LegalColumns, c4Winner, chessApplyToState, chessBestMove,
chessFindMove, chessLegalMoves, chessMoveNotation, chessMoveToString,
chessReplay, chessStatus, ckApplyHop, ckApplyMove, ckBestMove, ckFindMove, ckLegalMoves,
ckMoveToString, ckReplay, ckStatus, dbApplyMove, dbBestEdge, dbBoxCounts, dbHEdge, dbReplay, dbVEdge, dbWinner,
gmApply, gmBestCell, gmWinLine, gmWinner, initialBreakthroughState, initialC4Board, initialCheckersState, initialChessState,
initialDotsState, initialGomokuBoard, initialMancalaState, initialOthelloBoard, initialQuoridorState, initialSnakesState,
initialUltimateState, mcApplyMove, mcBestMove, mcLegalMoves,
mcPitsOf, mcReplay, mcStoreOf, mcWinner, otApply, otBestCell, otCount, otLegalMoves, otReplay, otWinner,
qrApplyMove, qrBestMove, qrPawnMoves, qrReplay, qrWallLegal, qrWinner,
slApplyRoll, slReplay, slWinner, SL_LADDERS, SL_SNAKES,
utApply, utBestCell, utLegalMoves, utMeta, utMiniDone, utReplay, utWinner,
xoBestCell, xoWinner,
XO_LINES, type BoardGameKind, type BreakthroughState, type CheckersState, type ChessColor, type ChessMove, type ChessState,
type DotsState, type MancalaState, type QuoridorState, type SnakesState, type UltimateState,
} from "../../server/src/boardgames";

const FIELDS = actionFields<typeof Actions>();

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
type MatchState = NonNullable<ApiResponse<typeof api, "getBoardMatch">["match"]>;
type OpenEntry = ApiResponse<typeof api, "listOpenMatches">["entries"][number];
export type ArcadeDifficulty = "easy" | "normal" | "hard";

export const ARCADE_META: Record<BoardGameKind, { icon: typeof Crown; nameKey: DictKey; descKey: DictKey }> = {
  chess: { icon: Crown, nameKey: "arcadeChess", descKey: "arcadeChessDesc" },
  checkers: { icon: Disc3, nameKey: "arcadeCheckers", descKey: "arcadeCheckersDesc" },
  connect4: { icon: CircleDot, nameKey: "arcadeConnect4", descKey: "arcadeConnect4Desc" },
  othello: { icon: Contrast, nameKey: "arcadeOthello", descKey: "arcadeOthelloDesc" },
  tictactoe: { icon: Hash, nameKey: "arcadeXo", descKey: "arcadeXoDesc" },
  gomoku: { icon: Target, nameKey: "arcadeGomoku", descKey: "arcadeGomokuDesc" },
  mancala: { icon: Coins, nameKey: "arcadeMancala", descKey: "arcadeMancalaDesc" },
  dots: { icon: LayoutGrid, nameKey: "arcadeDots", descKey: "arcadeDotsDesc" },
  breakthrough: { icon: Rocket, nameKey: "arcadeBreakthrough", descKey: "arcadeBreakthroughDesc" },
  ultimate: { icon: Component, nameKey: "arcadeUltimate", descKey: "arcadeUltimateDesc" },
  quoridor: { icon: Fence, nameKey: "arcadeQuoridor", descKey: "arcadeQuoridorDesc" },
  snakes: { icon: Dices, nameKey: "arcadeSnakes", descKey: "arcadeSnakesDesc" },
};

export const ARCADE_ORDER: BoardGameKind[] = ["chess", "checkers", "connect4", "othello", "tictactoe", "gomoku", "mancala", "dots", "breakthrough", "ultimate", "quoridor", "snakes"];

function numFmt(lang: Lang): Intl.NumberFormat {
  return new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
}

function matchErrText(lang: Lang, error: string | null): string {
  switch (error) {
    case "match_not_found": return t(lang, "arcadeErrNotFound");
    case "realtime_unreachable": return t(lang, "arcadeErrRealtime");
    case "match_own": return t(lang, "arcadeErrOwn");
    case "match_full": return t(lang, "arcadeErrFull");
    default: return t(lang, "arcadeErrGeneric");
  }
}

// ================================ chess UI ================================

const GLYPHS: Record<string, string> = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
const PIECE_ORDER: Record<string, number> = { q: 0, r: 1, b: 2, n: 3, p: 4 };

/** Captured pieces for each side + material balance (from White's view). */
function chessCaptured(state: ChessState): { byWhite: string[]; byBlack: string[]; balance: number } {
  const start: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const values: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };
  const present: Record<string, Record<string, number>> = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
  for (const cell of state.board) {
    if (cell === "" || cell[1] === "k") continue;
    const rec = present[cell[0]!]!;
    rec[cell[1]!] = (rec[cell[1]!] ?? 0) + 1;
  }
  const missing = (color: "w" | "b"): string[] => {
    const out: string[] = [];
    const rec = present[color]!;
    for (const type of ["q", "r", "b", "n", "p"]) {
      const gone = (start[type] ?? 0) - (rec[type] ?? 0);
      for (let i = 0; i < gone; i++) out.push(`${color}${type}`);
    }
    return out.sort((a, b) => (PIECE_ORDER[a[1]!] ?? 9) - (PIECE_ORDER[b[1]!] ?? 9));
  };
  const byWhite = missing("b");
  const byBlack = missing("w");
  const sum = (list: string[]) => list.reduce((s, p) => s + (values[p[1]!] ?? 0), 0);
  return { byWhite, byBlack, balance: sum(byWhite) - sum(byBlack) };
}

function chessNotations(moves: string[]): string[] {
  const out: string[] = [];
  let state = initialChessState();
  for (const enc of moves) {
    const move = chessFindMove(state, enc);
    if (!move) break;
    out.push(chessMoveNotation(state, move));
    state = chessApplyToState(state, move);
  }
  return out;
}

function ChessBoard({ lang, state, orientation, movable, onMove, lastMove }: {
  lang: Lang;
  state: ChessState;
  orientation: ChessColor;
  /** The colour the viewer may move right now (null = view only). */
  movable: ChessColor | null;
  onMove: (encoded: string) => void;
  lastMove: { from: number; to: number } | null;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const [promo, setPromo] = useState<{ from: number; to: number } | null>(null);

  // Selection belongs to one position only — reset whenever it changes.
  useEffect(() => {
    setSelected(null);
    setPromo(null);
  }, [state]);

  const legal = useMemo(() => (movable !== null && movable === state.turn ? chessLegalMoves(state) : []), [state, movable]);
  const targets = useMemo(() => {
    if (selected === null) return new Map<number, ChessMove[]>();
    const map = new Map<number, ChessMove[]>();
    for (const m of legal) {
      if (m.from !== selected) continue;
      const list = map.get(m.to) ?? [];
      list.push(m);
      map.set(m.to, list);
    }
    return map;
  }, [legal, selected]);

  const status = chessStatus(state);
  const checkKing = status.inCheck ? state.board.findIndex((p) => p === `${state.turn}k`) : -1;

  const tap = (idx: number) => {
    if (!movable || status.over) return;
    const cell = state.board[idx] ?? "";
    if (selected !== null && targets.has(idx)) {
      const options = targets.get(idx)!;
      if (options.length > 1 || options[0]!.promo) {
        setPromo({ from: selected, to: idx });
        return;
      }
      onMove(chessMoveToString(options[0]!));
      return;
    }
    if (cell !== "" && cell[0] === movable) setSelected(idx);
    else setSelected(null);
  };

  const rows = orientation === "w" ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const cols = orientation === "w" ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];

  return (
    <div className="relative">
      <div className="mx-auto grid w-full max-w-[480px] grid-cols-8 overflow-hidden rounded-2xl border-2 shadow-md" style={{ borderColor: "var(--border)", direction: "ltr" }}>
        {rows.map((r) =>
          cols.map((c) => {
            const idx = r * 8 + c;
            const cell = state.board[idx] ?? "";
            const dark = (r + c) % 2 === 1;
            const isSelected = selected === idx;
            const isTarget = targets.has(idx);
            const isLast = lastMove !== null && (lastMove.from === idx || lastMove.to === idx);
            const isCheck = idx === checkKing;
            return (
              <button key={idx} type="button" onClick={() => tap(idx)}
                aria-label={`${"abcdefgh"[c] ?? ""}${8 - r}${cell ? ` ${cell}` : ""}`}
                className="relative flex aspect-square items-center justify-center"
                style={{
                  background: isCheck
                    ? "#e05252"
                    : isSelected
                      ? "#7fb069"
                      : isLast
                        ? dark ? "#c9a86a" : "#e8d29a"
                        : dark ? "#b07d4f" : "#eed9b7",
                }}>
                {c === cols[0] && (
                  <span className="absolute start-0.5 top-0.5 text-[9px] font-bold" style={{ color: dark ? "#eed9b7" : "#b07d4f" }}>
                    {8 - r}
                  </span>
                )}
                {r === rows[7] && (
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
                  <span
                    className="relative select-none leading-none"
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
          }),
        )}
      </div>

      {promo && (
        <div className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl" style={{ background: "rgba(10, 15, 12, 0.55)" }}>
          <div className="pop-in rounded-3xl border border-line bg-surface p-4 text-center shadow-xl">
            <p className="mb-3 font-display font-bold text-ink">{t(lang, "arcadePromoteTo")}</p>
            <div className="flex gap-2">
              {(["q", "r", "b", "n"] as const).map((type) => (
                <button key={type} type="button"
                  aria-label={type}
                  onClick={() => {
                    const move = legal.find((m) => m.from === promo.from && m.to === promo.to && m.promo === type);
                    setPromo(null);
                    if (move) onMove(chessMoveToString(move));
                  }}
                  className="flex h-14 w-14 items-center justify-center rounded-2xl border border-line text-4xl"
                  style={{ color: state.turn === "w" ? "#fbfbf7" : "#22252b", textShadow: state.turn === "w" ? "0 0 3px rgba(0,0,0,0.9)" : "none", background: "var(--surface-2)" }}>
                  {GLYPHS[type]}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setPromo(null)} className="mt-3 text-sm font-bold text-dim">
              {t(lang, "duelCancel")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ChessCapturedRow({ state, orientation, lang }: { state: ChessState; orientation: ChessColor; lang: Lang }) {
  const { byWhite, byBlack, balance } = chessCaptured(state);
  const nf = numFmt(lang);
  const topList = orientation === "w" ? byBlack : byWhite;
  const bottomList = orientation === "w" ? byWhite : byBlack;
  const render = (list: string[], color: "w" | "b", adv: number) => (
    <div className="flex min-h-7 items-center gap-1 px-1" dir="ltr">
      <span className="flex flex-wrap text-xl leading-none" style={{ color: color === "w" ? "#fbfbf7" : "#22252b", textShadow: color === "w" ? "0 0 2px rgba(0,0,0,0.9)" : "0 0 2px rgba(255,255,255,0.4)" }}>
        {list.map((p, i) => <span key={i} className="-ms-1.5 first:ms-0">{GLYPHS[p[1]!]}</span>)}
      </span>
      {adv > 0 && <span className="text-xs font-black text-dim">+{nf.format(adv)}</span>}
    </div>
  );
  const topColor = orientation === "w" ? "w" : "b";
  const bottomColor = orientation === "w" ? "b" : "w";
  return (
    <div className="mx-auto w-full max-w-[480px]">
      {render(topList, topColor, orientation === "w" ? -balance : balance)}
      {render(bottomList, bottomColor, orientation === "w" ? balance : -balance)}
    </div>
  );
}

function MoveList({ notations }: { notations: string[] }) {
  if (notations.length === 0) return null;
  return (
    <div className="mx-auto mt-3 flex max-w-[480px] flex-wrap gap-x-3 gap-y-1 rounded-2xl border border-line bg-surface px-3.5 py-2.5" dir="ltr">
      {notations.map((n, i) => (
        <span key={i} className="text-sm text-ink">
          {i % 2 === 0 && <span className="me-1 font-bold text-dim">{i / 2 + 1}.</span>}
          <span className="font-semibold">{n}</span>
        </span>
      ))}
    </div>
  );
}

// ============================= Connect Four UI =============================

function c4WinCells(board: number[]): Set<number> {
  const cells = new Set<number>();
  const winner = c4Winner(board);
  if (winner === null || winner === 0) return cells;
  const at = (r: number, c: number) => (r < 0 || r >= 6 || c < 0 || c >= 7 ? -1 : (board[r * 7 + c] ?? 0));
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 7; c++) {
      if (at(r, c) !== winner) continue;
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]] as const) {
        if (at(r + dr, c + dc) === winner && at(r + 2 * dr, c + 2 * dc) === winner && at(r + 3 * dr, c + 3 * dc) === winner) {
          for (let k = 0; k < 4; k++) cells.add((r + k * dr) * 7 + (c + k * dc));
        }
      }
    }
  }
  return cells;
}

const C4_COLORS: Record<number, string> = { 1: "#e0483e", 2: "#f2b91e" };

function Connect4Board({ board, canPlay, onColumn, lastIdx }: {
  board: number[];
  canPlay: boolean;
  onColumn: (col: number) => void;
  lastIdx: number | null;
}) {
  const winCells = useMemo(() => c4WinCells(board), [board]);
  const legal = useMemo(() => new Set(c4LegalColumns(board)), [board]);
  return (
    <div className="mx-auto grid w-full max-w-[440px] grid-cols-7 gap-1.5 rounded-3xl p-2.5 shadow-md" style={{ background: "#2456a6", direction: "ltr" }}>
      {Array.from({ length: 7 }, (_, col) => (
        <button key={col} type="button" disabled={!canPlay || !legal.has(col)}
          onClick={() => onColumn(col)}
          aria-label={`column ${col + 1}`}
          className="flex flex-col gap-1.5 rounded-xl py-1 transition enabled:active:scale-[0.98]"
          style={{ background: canPlay && legal.has(col) ? "rgba(255,255,255,0.08)" : "transparent" }}>
          {Array.from({ length: 6 }, (_, row) => {
            const idx = row * 7 + col;
            const v = board[idx] ?? 0;
            const isWin = winCells.has(idx);
            const isLast = idx === lastIdx;
            return (
              <span key={row} className="flex aspect-square w-full items-center justify-center rounded-full"
                style={{
                  background: v === 0 ? "var(--bg)" : C4_COLORS[v],
                  boxShadow: isWin
                    ? "0 0 0 3px #fff, 0 0 12px 3px rgba(255,255,255,0.8)"
                    : isLast && v !== 0
                      ? "inset 0 0 0 3px rgba(255,255,255,0.55)"
                      : "inset 0 2px 5px rgba(0,0,0,0.35)",
                }}>
                {v !== 0 && <span className="h-[38%] w-[38%] rounded-full" style={{ background: "rgba(255,255,255,0.28)" }} />}
              </span>
            );
          })}
        </button>
      ))}
    </div>
  );
}

// ============================= tic-tac-toe UI =============================

function XoBoard({ board, canPlay, onCell }: {
  board: number[];
  canPlay: boolean;
  onCell: (cell: number) => void;
}) {
  const winLine = useMemo(() => {
    for (const line of XO_LINES) {
      const [a, b, c] = line;
      const v = board[a!] ?? 0;
      if (v !== 0 && v === (board[b!] ?? 0) && v === (board[c!] ?? 0)) return new Set(line);
    }
    return new Set<number>();
  }, [board]);
  return (
    <div className="mx-auto grid w-full max-w-[340px] grid-cols-3 gap-2" style={{ direction: "ltr" }}>
      {board.map((v, i) => (
        <button key={i} type="button" disabled={!canPlay || v !== 0}
          onClick={() => onCell(i)}
          aria-label={`cell ${i + 1}`}
          className="flex aspect-square items-center justify-center rounded-3xl border-2 shadow-sm transition enabled:active:scale-[0.97]"
          style={{
            borderColor: winLine.has(i) ? "var(--gold)" : "var(--border)",
            background: winLine.has(i) ? "var(--gold-soft)" : "var(--surface)",
          }}>
          {v === 1 && <X className="h-12 w-12" style={{ color: "var(--accent)" }} strokeWidth={3} />}
          {v === 2 && <Circle className="h-10 w-10" style={{ color: "var(--gold)" }} strokeWidth={3} />}
        </button>
      ))}
    </div>
  );
}

// ============================= checkers UI =============================

const CK_COLORS: Record<number, { disc: string; ring: string }> = {
  1: { disc: "#c93a3a", ring: "#8f2424" },
  2: { disc: "#2b2f36", ring: "#101216" },
};

/**
 * Checkers board with tap-to-move: tap one of your pieces, then tap a
 * highlighted destination. Jump chains are played hop by hop — after
 * each hop the board previews the intermediate position and only the
 * continuation hops of the same piece stay highlighted until the chain
 * completes and the full move is submitted.
 */
function CheckersBoard({ state, orientation, movable, onMove }: {
  state: CheckersState;
  /** Player whose pieces sit at the bottom (1 or 2). */
  orientation: 1 | 2;
  /** The player number the viewer may move right now (null = view only). */
  movable: 1 | 2 | null;
  onMove: (encoded: string) => void;
}) {
  const [path, setPath] = useState<number[]>([]);

  useEffect(() => {
    setPath([]);
  }, [state]);

  const legal = useMemo(
    () => (movable !== null && movable === state.turn ? ckLegalMoves(state) : []),
    [state, movable],
  );
  // The position after the hops chosen so far (mid-chain preview).
  const preview = useMemo(() => {
    let s = state;
    for (let i = 0; i + 1 < path.length; i++) s = ckApplyHop(s, path[i]!, path[i + 1]!);
    return s;
  }, [state, path]);

  const selectable = useMemo(() => new Set(legal.map((m) => m[0]!)), [legal]);
  const nextHops = useMemo(() => {
    // destination → true when landing there completes the whole move
    const map = new Map<number, boolean>();
    if (path.length === 0) return map;
    for (const m of legal) {
      if (!path.every((v, i) => m[i] === v)) continue;
      const dest = m[path.length];
      if (dest === undefined) continue;
      map.set(dest, m.length === path.length + 1);
    }
    return map;
  }, [legal, path]);

  const tap = (idx: number) => {
    if (movable === null || movable !== state.turn) return;
    if (path.length > 0 && nextHops.has(idx)) {
      const newPath = [...path, idx];
      if (nextHops.get(idx)) {
        onMove(ckMoveToString(newPath));
        setPath([]);
      } else {
        setPath(newPath);
      }
      return;
    }
    if (selectable.has(idx)) setPath([idx]);
    else setPath([]);
  };

  const rows = orientation === 1 ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const cols = orientation === 1 ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const lastSquare = path.length > 0 ? path[path.length - 1]! : -1;

  return (
    <div className="mx-auto grid w-full max-w-[480px] grid-cols-8 overflow-hidden rounded-2xl border-2 shadow-md" style={{ borderColor: "var(--border)", direction: "ltr" }}>
      {rows.map((r) =>
        cols.map((c) => {
          const idx = r * 8 + c;
          const cell = preview.board[idx] ?? "";
          const dark = (r + c) % 2 === 1;
          const player = cell === "r" || cell === "R" ? 1 : cell === "b" || cell === "B" ? 2 : 0;
          const isKing = cell === "R" || cell === "B";
          const isSelected = path[0] === idx && path.length > 0;
          const isLast = idx === lastSquare && path.length > 1;
          const isTarget = nextHops.has(idx);
          const canSelect = path.length === 0 && selectable.has(idx);
          return (
            <button key={idx} type="button" onClick={() => tap(idx)}
              aria-label={`${"abcdefgh"[c] ?? ""}${8 - r}${cell ? ` ${cell}` : ""}`}
              className="relative flex aspect-square items-center justify-center"
              style={{
                background: isSelected || isLast
                  ? "#7fb069"
                  : dark ? "#b07d4f" : "#eed9b7",
              }}>
              {isTarget && cell === "" && (
                <span className="pointer-events-none absolute h-[30%] w-[30%] rounded-full" style={{ background: "rgba(20, 60, 40, 0.4)" }} />
              )}
              {isTarget && cell !== "" && (
                <span className="pointer-events-none absolute inset-[3%] rounded-full border-4" style={{ borderColor: "rgba(20, 60, 40, 0.45)" }} />
              )}
              {player !== 0 && (
                <span className="relative flex h-[78%] w-[78%] items-center justify-center rounded-full shadow-md"
                  style={{
                    background: CK_COLORS[player]!.disc,
                    border: `3px solid ${CK_COLORS[player]!.ring}`,
                    boxShadow: canSelect ? "0 0 0 3px rgba(255,255,255,0.65), 0 2px 5px rgba(0,0,0,0.4)" : "0 2px 5px rgba(0,0,0,0.4)",
                  }}>
                  <span className="flex h-[62%] w-[62%] items-center justify-center rounded-full" style={{ border: "2px solid rgba(255,255,255,0.35)" }}>
                    {isKing && <Crown className="h-[70%] w-[70%]" style={{ color: "#f2c14e" }} strokeWidth={2.4} />}
                  </span>
                </span>
              )}
            </button>
          );
        }),
      )}
    </div>
  );
}

// ============================== Othello UI ==============================

const OT_DISC: Record<number, string> = { 1: "#22252b", 2: "#fbfbf7" };

function OthelloBoard({ board, turn, movable, onCell }: {
  board: number[];
  turn: 1 | 2;
  /** The player number the viewer may move right now (null = view only). */
  movable: 1 | 2 | null;
  onCell: (cell: number) => void;
}) {
  const legal = useMemo(
    () => new Set(movable !== null && movable === turn ? otLegalMoves(board, turn) : []),
    [board, turn, movable],
  );
  return (
    <div className="mx-auto grid w-full max-w-[440px] grid-cols-8 gap-1 rounded-2xl p-2 shadow-md" style={{ background: "#1e7a4c", direction: "ltr" }}>
      {board.map((v, i) => (
        <button key={i} type="button" disabled={v !== 0 || !legal.has(i)}
          onClick={() => onCell(i)}
          aria-label={`cell ${i + 1}`}
          className="relative flex aspect-square items-center justify-center rounded-md"
          style={{ background: "#21975c" }}>
          {v !== 0 && (
            <span className="h-[82%] w-[82%] rounded-full shadow-md"
              style={{ background: OT_DISC[v], boxShadow: "inset 0 -3px 6px rgba(0,0,0,0.35), 0 2px 4px rgba(0,0,0,0.35)" }} />
          )}
          {v === 0 && legal.has(i) && (
            <span className="h-[34%] w-[34%] rounded-full" style={{ background: "rgba(255,255,255,0.45)" }} />
          )}
        </button>
      ))}
    </div>
  );
}

function OthelloScore({ lang, board, p1Label, p2Label }: {
  lang: Lang;
  board: number[];
  p1Label: string;
  p2Label: string;
}) {
  const { p1, p2 } = otCount(board);
  const nf = numFmt(lang);
  const chip = (player: 1 | 2, label: string, count: number) => (
    <div className="flex flex-1 items-center gap-2 rounded-2xl border border-line bg-surface px-3 py-2">
      <span className="h-5 w-5 shrink-0 rounded-full shadow" style={{ background: OT_DISC[player], border: "1px solid rgba(0,0,0,0.25)" }} />
      <span className="min-w-0 flex-1 truncate text-sm font-bold text-ink">{label}</span>
      <span className="font-display text-base font-black text-ink">{nf.format(count)}</span>
    </div>
  );
  return (
    <div className="mx-auto mb-3 flex max-w-[440px] gap-2">
      {chip(1, p1Label, p1)}
      {chip(2, p2Label, p2)}
    </div>
  );
}

// ============================== Gomoku UI ==============================

const GM_STONE: Record<number, string> = { 1: "#22252b", 2: "#fbfbf7" };

function GomokuBoard({ board, canPlay, onCell, lastIdx }: {
  board: number[];
  canPlay: boolean;
  onCell: (cell: number) => void;
  lastIdx: number | null;
}) {
  const winCells = useMemo(() => {
    const cells = new Set<number>();
    for (const p of [1, 2]) {
      const line = gmWinLine(board, p);
      if (line) for (const c of line) cells.add(c);
    }
    return cells;
  }, [board]);
  return (
    <div className="mx-auto grid w-full max-w-[440px] grid-cols-9 gap-0 rounded-2xl border-2 p-1.5 shadow-md"
      style={{ background: "#e8cf9f", borderColor: "#b07d4f", direction: "ltr" }}>
      {board.map((v, i) => {
        const isWin = winCells.has(i);
        const isLast = i === lastIdx && v !== 0;
        return (
          <button key={i} type="button" disabled={!canPlay || v !== 0}
            onClick={() => onCell(i)}
            aria-label={`cell ${i + 1}`}
            className="relative flex aspect-square items-center justify-center"
            style={{
              background: isWin ? "rgba(224, 168, 58, 0.55)" : "transparent",
              boxShadow: "inset 0 0 0 0.5px rgba(140, 100, 50, 0.45)",
              borderRadius: 6,
            }}>
            {v !== 0 && (
              <span className="h-[86%] w-[86%] rounded-full"
                style={{
                  background: GM_STONE[v],
                  boxShadow: isLast
                    ? "0 0 0 2.5px #e0483e, inset 0 -3px 5px rgba(0,0,0,0.3), 0 2px 3px rgba(0,0,0,0.35)"
                    : "inset 0 -3px 5px rgba(0,0,0,0.3), 0 2px 3px rgba(0,0,0,0.35)",
                  border: v === 2 ? "1px solid rgba(0,0,0,0.3)" : undefined,
                }} />
            )}
            {v === 0 && canPlay && (
              <span className="h-[16%] w-[16%] rounded-full" style={{ background: "rgba(120, 84, 40, 0.35)" }} />
            )}
          </button>
        );
      })}
    </div>
  );
}

// ============================== Mancala UI ==============================

function MancalaPit({ count, movable, isLast, onTap, label }: {
  count: number;
  movable: boolean;
  isLast: boolean;
  onTap: () => void;
  label: string;
}) {
  const dots = Math.min(count, 12);
  return (
    <button type="button" disabled={!movable} onClick={onTap} aria-label={label}
      className="relative flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-2xl border-2 px-1 py-1.5 transition enabled:active:scale-[0.97]"
      style={{
        borderColor: movable ? "var(--accent)" : "var(--border)",
        background: movable ? "var(--accent-soft)" : "var(--surface-2)",
        boxShadow: isLast ? "0 0 0 3px rgba(224, 168, 58, 0.65)" : undefined,
      }}>
      <span className="flex max-w-[44px] flex-wrap items-center justify-center gap-[3px]" dir="ltr">
        {Array.from({ length: dots }, (_, i) => (
          <span key={i} className="h-[9px] w-[9px] rounded-full" style={{ background: "#b07d4f", boxShadow: "inset 0 -1.5px 2px rgba(0,0,0,0.35)" }} />
        ))}
      </span>
      <span className="font-display text-sm font-black leading-none text-ink">{count}</span>
    </button>
  );
}

function MancalaStore({ lang, count, color }: { lang: Lang; count: number; color: string }) {
  const nf = numFmt(lang);
  return (
    <div className="flex w-[52px] shrink-0 flex-col items-center justify-center gap-1 rounded-2xl border-2 py-2"
      style={{ borderColor: color, background: "var(--surface)" }}>
      <Coins className="h-5 w-5" style={{ color }} />
      <span className="font-display text-lg font-black leading-none text-ink">{nf.format(count)}</span>
      <span className="text-[10px] font-bold leading-none text-dim">{t(lang, "arcadeStoreLabel")}</span>
    </div>
  );
}

/**
 * Mancala board: the `orientation` player sits at the bottom (their
 * pits run left → right in sowing order, their store on the right);
 * the other player's pits run along the top with their store on the
 * left. Only the `movable` player's non-empty pits can be tapped.
 */
function MancalaBoard({ lang, state, orientation, movable, onPit, lastPit }: {
  lang: Lang;
  state: MancalaState;
  orientation: 1 | 2;
  movable: 1 | 2 | null;
  onPit: (pit: number) => void;
  lastPit: number | null;
}) {
  const topPlayer: 1 | 2 = orientation === 1 ? 2 : 1;
  const bottomPits = mcPitsOf(orientation);
  const topPits = [...mcPitsOf(topPlayer)].reverse();
  const canTap = (pit: number) => movable !== null && mcPitsOf(movable).includes(pit) && (state.pits[pit] ?? 0) > 0;
  const pitEl = (pit: number) => (
    <MancalaPit key={pit} count={state.pits[pit] ?? 0} movable={canTap(pit)}
      isLast={lastPit === pit} onTap={() => onPit(pit)} label={`pit ${pit + 1}`} />
  );
  return (
    <div className="mx-auto flex w-full max-w-[480px] items-stretch gap-2 rounded-3xl border border-line bg-surface p-2.5 shadow-sm" style={{ direction: "ltr" }}>
      <MancalaStore lang={lang} count={state.pits[mcStoreOf(topPlayer)] ?? 0} color="var(--gold)" />
      <div className="grid flex-1 grid-rows-2 gap-2">
        <div className="grid grid-cols-6 gap-1.5">{topPits.map(pitEl)}</div>
        <div className="grid grid-cols-6 gap-1.5">{bottomPits.map(pitEl)}</div>
      </div>
      <MancalaStore lang={lang} count={state.pits[mcStoreOf(orientation)] ?? 0} color="var(--accent)" />
    </div>
  );
}

// =========================== Dots & Boxes UI ===========================

const DB_PLAYER_COLOR: Record<number, string> = { 1: "var(--accent)", 2: "var(--gold)" };
const DB_PLAYER_SOFT: Record<number, string> = { 1: "var(--accent-soft)", 2: "var(--gold-soft)" };

/**
 * Dots & Boxes board rendered as a 9×9 mini-grid: dots on the even
 * crossings, tappable edge strips between them, and box cells that
 * fill with the owner's colour once claimed.
 */
function DotsBoard({ state, canPlay, onEdge, lastEdge }: {
  state: DotsState;
  canPlay: boolean;
  onEdge: (edge: number) => void;
  lastEdge: number | null;
}) {
  const track = "22px 1fr 22px 1fr 22px 1fr 22px 1fr 22px";
  const cells: ReactNode[] = [];
  for (let gr = 0; gr < 9; gr++) {
    for (let gc = 0; gc < 9; gc++) {
      const key = `${gr}-${gc}`;
      if (gr % 2 === 0 && gc % 2 === 0) {
        cells.push(<span key={key} className="m-auto h-[9px] w-[9px] rounded-full" style={{ background: "var(--text)" }} />);
        continue;
      }
      if (gr % 2 === 0 || gc % 2 === 0) {
        const isH = gr % 2 === 0;
        const edge = isH ? dbHEdge(gr / 2, (gc - 1) / 2) : dbVEdge((gr - 1) / 2, gc / 2);
        const drawn = state.edges[edge] ?? false;
        const isLast = lastEdge === edge;
        cells.push(
          <button key={key} type="button" disabled={!canPlay || drawn}
            onClick={() => onEdge(edge)}
            aria-label={`edge ${edge + 1}`}
            className="flex items-center justify-center rounded-full transition enabled:active:scale-95"
            style={{ minHeight: 0, padding: 0 }}>
            <span className={isH ? "h-[7px] w-full rounded-full" : "h-full w-[7px] rounded-full"}
              style={{
                background: drawn ? (isLast ? "#e0483e" : "var(--text)") : "var(--border)",
                opacity: drawn ? 1 : 0.55,
              }} />
          </button>,
        );
        continue;
      }
      const r = (gr - 1) / 2;
      const c = (gc - 1) / 2;
      const owner = state.boxes[r * 4 + c] ?? 0;
      cells.push(
        <span key={key} className="flex items-center justify-center rounded-lg"
          style={{ background: owner !== 0 ? DB_PLAYER_SOFT[owner] : "transparent" }}>
          {owner !== 0 && <span className="h-[38%] w-[38%] min-h-3 min-w-3 rounded-full" style={{ background: DB_PLAYER_COLOR[owner] }} />}
        </span>,
      );
    }
  }
  return (
    <div className="mx-auto grid w-full max-w-[440px] rounded-3xl border border-line bg-surface p-3 shadow-sm"
      style={{ gridTemplateColumns: track, gridTemplateRows: track, direction: "ltr", aspectRatio: "1" }}>
      {cells}
    </div>
  );
}

function DotsScore({ lang, state, p1Label, p2Label }: {
  lang: Lang;
  state: DotsState;
  p1Label: string;
  p2Label: string;
}) {
  const { p1, p2 } = dbBoxCounts(state);
  const nf = numFmt(lang);
  const chip = (player: 1 | 2, label: string, count: number) => (
    <div className="flex flex-1 items-center gap-2 rounded-2xl border border-line bg-surface px-3 py-2">
      <span className="h-5 w-5 shrink-0 rounded-md shadow" style={{ background: DB_PLAYER_COLOR[player] }} />
      <span className="min-w-0 flex-1 truncate text-sm font-bold text-ink">{label}</span>
      <span className="text-xs font-bold text-dim">{t(lang, "arcadeBoxesLabel")}</span>
      <span className="font-display text-base font-black text-ink">{nf.format(count)}</span>
    </div>
  );
  return (
    <div className="mx-auto mb-3 flex max-w-[440px] gap-2">
      {chip(1, p1Label, p1)}
      {chip(2, p2Label, p2)}
    </div>
  );
}

// =========================== Breakthrough UI ===========================

const BT_COLORS: Record<number, { disc: string; ring: string }> = {
  1: { disc: "#0e6b5c", ring: "#084c40" },
  2: { disc: "#b3541e", ring: "#7e3a12" },
};

/**
 * Breakthrough board with tap-to-move: tap one of your pawns, then tap
 * a highlighted square (straight ahead, or diagonally to advance or
 * capture). Player 1's pawns move up the board, player 2's move down.
 */
function BreakthroughBoard({ state, orientation, movable, onMove }: {
  state: BreakthroughState;
  orientation: 1 | 2;
  movable: 1 | 2 | null;
  onMove: (encoded: string) => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    setSelected(null);
  }, [state]);

  const legal = useMemo(
    () => (movable !== null && movable === state.turn ? btLegalMoves(state) : []),
    [state, movable],
  );
  const targets = useMemo(
    () => new Map(legal.filter((m) => m.from === selected).map((m) => [m.to, m])),
    [legal, selected],
  );
  const selectable = useMemo(() => new Set(legal.map((m) => m.from)), [legal]);

  const tap = (idx: number) => {
    if (movable === null || movable !== state.turn) return;
    if (selected !== null && targets.has(idx)) {
      onMove(btMoveToString(targets.get(idx)!));
      setSelected(null);
      return;
    }
    if ((state.board[idx] ?? 0) === movable) setSelected(idx);
    else setSelected(null);
  };

  const rows = orientation === 1 ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const cols = orientation === 1 ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];

  return (
    <div className="mx-auto grid w-full max-w-[480px] grid-cols-8 overflow-hidden rounded-2xl border-2 shadow-md" style={{ borderColor: "var(--border)", direction: "ltr" }}>
      {rows.map((r) =>
        cols.map((c) => {
          const idx = r * 8 + c;
          const v = state.board[idx] ?? 0;
          const dark = (r + c) % 2 === 1;
          const isSelected = selected === idx;
          const isTarget = targets.has(idx);
          const canSelect = selectable.has(idx);
          return (
            <button key={idx} type="button" onClick={() => tap(idx)}
              aria-label={`${"abcdefgh"[c] ?? ""}${8 - r}${v ? ` player ${v}` : ""}`}
              className="relative flex aspect-square items-center justify-center"
              style={{ background: isSelected ? "#7fb069" : dark ? "#b07d4f" : "#eed9b7" }}>
              {isTarget && v === 0 && (
                <span className="pointer-events-none absolute h-[30%] w-[30%] rounded-full" style={{ background: "rgba(20, 60, 40, 0.4)" }} />
              )}
              {isTarget && v !== 0 && (
                <span className="pointer-events-none absolute inset-[3%] rounded-full border-4" style={{ borderColor: "rgba(160, 30, 30, 0.55)" }} />
              )}
              {v !== 0 && (
                <span className="relative flex h-[76%] w-[76%] items-center justify-center rounded-full shadow-md"
                  style={{
                    background: BT_COLORS[v]!.disc,
                    border: `3px solid ${BT_COLORS[v]!.ring}`,
                    boxShadow: canSelect ? "0 0 0 3px rgba(255,255,255,0.65), 0 2px 5px rgba(0,0,0,0.4)" : "0 2px 5px rgba(0,0,0,0.4)",
                  }}>
                  {v === 1
                    ? <ArrowUp className="h-[62%] w-[62%] text-white" strokeWidth={3} />
                    : <ArrowDown className="h-[62%] w-[62%] text-white" strokeWidth={3} />}
                </span>
              )}
            </button>
          );
        }),
      )}
    </div>
  );
}

// ====================== Ultimate Tic-Tac-Toe UI =======================

const UT_TINT: Record<number, string> = { 1: "var(--accent-soft)", 2: "var(--gold-soft)" };

/**
 * The 9×9 ultimate board: nine mini boards separated by heavier
 * lines. The mini board the side to move is sent to glows softly;
 * a claimed mini board is tinted in its owner's colour with the big
 * symbol on its centre cell.
 */
function UltimateBoard({ state, canPlay, onCell }: {
  state: UltimateState;
  canPlay: boolean;
  onCell: (cell: number) => void;
}) {
  const legal = useMemo(
    () => new Set(canPlay && utWinner(state) === null ? utLegalMoves(state) : []),
    [state, canPlay],
  );
  const meta = useMemo(() => utMeta(state.cells), [state.cells]);
  const forcedActive = state.forced >= 0 && !utMiniDone(state.cells, state.forced) && utWinner(state) === null;

  const cells: ReactNode[] = [];
  for (let R = 0; R < 9; R++) {
    for (let C = 0; C < 9; C++) {
      const mini = Math.floor(R / 3) * 3 + Math.floor(C / 3);
      const inner = (R % 3) * 3 + (C % 3);
      const idx = mini * 9 + inner;
      const v = state.cells[idx] ?? 0;
      const owner = meta[mini] ?? 0;
      const isCentre = inner === 4;
      cells.push(
        <button key={idx} type="button" disabled={!legal.has(idx)}
          onClick={() => onCell(idx)}
          aria-label={`cell ${idx + 1}`}
          className="relative flex aspect-square items-center justify-center"
          style={{
            background: owner !== 0
              ? UT_TINT[owner]
              : forcedActive && state.forced === mini
                ? "rgba(224, 168, 58, 0.16)"
                : "var(--surface)",
            boxShadow: [
              C % 3 === 2 && C < 8 ? "inset -2.5px 0 0 var(--text)" : C < 8 ? "inset -1px 0 0 var(--border)" : "",
              R % 3 === 2 && R < 8 ? "inset 0 -2.5px 0 var(--text)" : R < 8 ? "inset 0 -1px 0 var(--border)" : "",
            ].filter(Boolean).join(", ") || undefined,
          }}>
          {owner !== 0 && isCentre ? (
            owner === 1
              ? <X className="h-[92%] w-[92%]" style={{ color: "var(--accent)" }} strokeWidth={3.2} />
              : <Circle className="h-[84%] w-[84%]" style={{ color: "var(--gold)" }} strokeWidth={3.2} />
          ) : v === 1 ? (
            <X className="h-[62%] w-[62%]" style={{ color: "var(--accent)" }} strokeWidth={3} />
          ) : v === 2 ? (
            <Circle className="h-[54%] w-[54%]" style={{ color: "var(--gold)" }} strokeWidth={3} />
          ) : legal.has(idx) ? (
            <span className="h-[18%] w-[18%] rounded-full" style={{ background: "rgba(224, 168, 58, 0.75)" }} />
          ) : null}
        </button>,
      );
    }
  }
  return (
    <div className="mx-auto grid w-full max-w-[440px] grid-cols-9 overflow-hidden rounded-2xl border-2 shadow-md"
      style={{ borderColor: "var(--text)", direction: "ltr" }}>
      {cells}
    </div>
  );
}

// ============================= Quoridor UI =============================

const QR_PAWN: Record<number, string> = { 1: "var(--accent)", 2: "var(--gold)" };

/**
 * Quoridor board on a 17×17 mini-grid: pawn squares on the even
 * crossings, wall slots in the gaps between them. Tapping a glowing
 * square moves the pawn; tapping a faint wall slot places a wall
 * there (placed walls render as solid wooden bars).
 */
function QuoridorBoard({ state, movable, onMove }: {
  state: QuoridorState;
  /** The player number the viewer may move right now (null = view only). */
  movable: 1 | 2 | null;
  onMove: (encoded: string) => void;
}) {
  const canAct = movable !== null && movable === state.turn && qrWinner(state) === null;
  const pawnTargets = useMemo(
    () => new Set(canAct ? qrPawnMoves(state) : []),
    [state, canAct],
  );
  const wallOptions = useMemo(() => {
    const h = new Set<number>();
    const v = new Set<number>();
    if (canAct && (state.wallsLeft[state.turn - 1] ?? 0) > 0) {
      for (let i = 0; i < 64; i++) {
        if (qrWallLegal(state, "h", i)) h.add(i);
        if (qrWallLegal(state, "v", i)) v.add(i);
      }
    }
    return { h, v };
  }, [state, canAct]);

  const track = Array.from({ length: 17 }, (_, i) => (i % 2 === 0 ? "1fr" : "11px")).join(" ");
  const items: ReactNode[] = [];

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const cell = r * 9 + c;
      const pawn = state.p1 === cell ? 1 : state.p2 === cell ? 2 : 0;
      const isTarget = pawnTargets.has(cell);
      const isGoalRow = (movable === 1 && r === 0) || (movable === 2 && r === 8);
      items.push(
        <button key={`sq-${cell}`} type="button" disabled={!isTarget}
          onClick={() => onMove(`m${cell}`)}
          aria-label={`square ${cell + 1}`}
          className="relative flex items-center justify-center rounded-[22%]"
          style={{
            gridRow: 2 * r + 1,
            gridColumn: 2 * c + 1,
            minHeight: 0,
            padding: 0,
            background: isTarget ? "rgba(127, 176, 105, 0.55)" : isGoalRow ? "var(--gold-soft)" : "var(--surface-2)",
            boxShadow: "inset 0 0 0 1px var(--border)",
          }}>
          {pawn !== 0 && (
            <span className="h-[74%] w-[74%] rounded-full shadow-md"
              style={{ background: QR_PAWN[pawn], border: "2px solid rgba(0,0,0,0.3)", boxShadow: "inset 0 -3px 5px rgba(0,0,0,0.3), 0 2px 3px rgba(0,0,0,0.35)" }} />
          )}
          {pawn === 0 && isTarget && (
            <span className="h-[30%] w-[30%] rounded-full" style={{ background: "rgba(20, 60, 40, 0.45)" }} />
          )}
        </button>,
      );
    }
  }

  for (let a = 0; a < 64; a++) {
    const r = Math.floor(a / 8);
    const c = a % 8;
    if (state.hWalls[a]) {
      items.push(
        <span key={`hw-${a}`} className="rounded-full"
          style={{ gridRow: 2 * r + 2, gridColumn: `${2 * c + 1} / span 3`, background: "#8a5a2b", boxShadow: "0 1px 3px rgba(0,0,0,0.4)", zIndex: 2 }} />,
      );
    } else if (wallOptions.h.has(a)) {
      items.push(
        <button key={`hw-${a}`} type="button" onClick={() => onMove(`h${a}`)}
          aria-label={`horizontal wall ${a + 1}`}
          className="flex items-center justify-center rounded-full transition enabled:active:scale-95"
          style={{ gridRow: 2 * r + 2, gridColumn: `${2 * c + 1} / span 3`, minHeight: 0, padding: 0, zIndex: 2 }}>
          <span className="h-[6px] w-full rounded-full" style={{ background: "rgba(138, 90, 43, 0.4)" }} />
        </button>,
      );
    }
    if (state.vWalls[a]) {
      items.push(
        <span key={`vw-${a}`} className="rounded-full"
          style={{ gridRow: `${2 * r + 1} / span 3`, gridColumn: 2 * c + 2, background: "#8a5a2b", boxShadow: "0 1px 3px rgba(0,0,0,0.4)", zIndex: 2 }} />,
      );
    } else if (wallOptions.v.has(a)) {
      items.push(
        <button key={`vw-${a}`} type="button" onClick={() => onMove(`v${a}`)}
          aria-label={`vertical wall ${a + 1}`}
          className="flex items-center justify-center rounded-full transition enabled:active:scale-95"
          style={{ gridRow: `${2 * r + 1} / span 3`, gridColumn: 2 * c + 2, minHeight: 0, padding: 0, zIndex: 2 }}>
          <span className="h-full w-[6px] rounded-full" style={{ background: "rgba(138, 90, 43, 0.4)" }} />
        </button>,
      );
    }
  }

  return (
    <div className="mx-auto grid w-full max-w-[440px] rounded-3xl border border-line bg-surface p-2.5 shadow-sm"
      style={{ gridTemplateColumns: track, gridTemplateRows: track, direction: "ltr", aspectRatio: "1" }}>
      {items}
    </div>
  );
}

function QuoridorWalls({ lang, state, p1Label, p2Label }: {
  lang: Lang;
  state: QuoridorState;
  p1Label: string;
  p2Label: string;
}) {
  const nf = numFmt(lang);
  const chip = (player: 1 | 2, label: string) => (
    <div className="flex flex-1 items-center gap-2 rounded-2xl border border-line bg-surface px-3 py-2">
      <span className="h-5 w-5 shrink-0 rounded-full shadow" style={{ background: QR_PAWN[player], border: "1px solid rgba(0,0,0,0.25)" }} />
      <span className="min-w-0 flex-1 truncate text-sm font-bold text-ink">{label}</span>
      <Fence className="h-4 w-4 shrink-0 text-dim" />
      <span className="font-display text-base font-black text-ink">{nf.format(state.wallsLeft[player - 1] ?? 0)}</span>
    </div>
  );
  return (
    <div className="mx-auto mb-3 flex max-w-[440px] gap-2">
      {chip(1, p1Label)}
      {chip(2, p2Label)}
    </div>
  );
}

// ========================= Snakes & Ladders UI =========================
//
// A real physical board, drawn as one SVG: a 10×10 boustrophedon grid of
// colourful numbered squares in a wooden frame, wooden ladders (two rails
// + rungs) from each ladder foot to its top, and full snakes — S-curved
// tapering banded bodies with heads, eyes, forked tongues — from each
// snake head down to its tail square. The maps come from the shared rules
// module (SL_LADDERS / SL_SNAKES), so the picture can never disagree with
// the game logic. Rolls animate: the dice tumbles, the pawn hops square
// by square along the path (bouncing off 100), then slides down the
// snake's own curve or climbs the ladder.

const SL_PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function DiceFace({ value, size = 58, rolling = false }: { value: number; size?: number; rolling?: boolean }) {
  const pips = SL_PIPS[value] ?? [];
  return (
    <span className={`grid shrink-0 grid-cols-3 rounded-[22%] p-[17%] ${rolling ? "sl-dice-rolling" : ""}`}
      style={{
        width: size, height: size, direction: "ltr",
        background: "linear-gradient(145deg,#ffffff 0%,#f1f5f9 55%,#cbd5e1 100%)",
        border: "2px solid #94a3b8",
        boxShadow: "0 6px 14px rgba(15,23,42,.28), inset 0 2px 3px rgba(255,255,255,.9), inset 0 -3px 5px rgba(100,116,139,.35)",
      }}
      role="img" aria-label={`dice ${value}`}>
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className="m-auto rounded-full" style={{
          width: size * 0.17, height: size * 0.17,
          background: pips.includes(i)
            ? value === 1
              ? "radial-gradient(circle at 35% 30%,#f87171,#b91c1c 75%)"
              : "radial-gradient(circle at 35% 30%,#475569,#0f172a 75%)"
            : "transparent",
          boxShadow: pips.includes(i) ? "inset 0 1px 2px rgba(0,0,0,.5)" : undefined,
        }} />
      ))}
    </span>
  );
}

/** Display row/col (0 = top-left) of a board square, boustrophedon order. */
function slSquareRC(sq: number): { row: number; col: number } {
  const fromBottom = Math.floor((sq - 1) / 10);
  const within = (sq - 1) % 10;
  return { row: 9 - fromBottom, col: fromBottom % 2 === 0 ? within : 9 - within };
}

type SlPt = { x: number; y: number };

/** Centre of a square in board units (the board is 1000×1000, cells 100). */
function slCenter(sq: number): SlPt {
  if (sq <= 0) return { x: -6, y: 950 };
  const { row, col } = slSquareRC(sq);
  return { x: col * 100 + 50, y: row * 100 + 50 };
}

const SL_TOKEN: Record<number, string> = { 1: "#2563eb", 2: "#dc2626" };
const SL_TOKEN_DARK: Record<number, string> = { 1: "#1e40af", 2: "#991b1b" };

const SL_CELL_COLORS = ["#fef3c7", "#d1fae5", "#dbeafe", "#fce7f3", "#ede9fe", "#ffedd5"];

/* ------------------------------ snake art ------------------------------ */

interface SlSnakeArt {
  head: number;
  tail: number;
  spine: SlPt[];
  ribbon: string;
  bands: { a: SlPt; b: SlPt }[];
  spots: { p: SlPt; r: number }[];
  headAngle: number;
  body: string;
  dark: string;
  band: string;
  belly: string;
}

const SL_SNAKE_PALETTES: [string, string, string, string][] = [
  ["#22c55e", "#14532d", "#facc15", "#bbf7d0"],
  ["#a855f7", "#581c87", "#f0abfc", "#e9d5ff"],
  ["#f97316", "#7c2d12", "#fde68a", "#fed7aa"],
  ["#14b8a6", "#134e4a", "#5eead4", "#99f6e4"],
  ["#ec4899", "#831843", "#fbcfe8", "#f9a8d4"],
  ["#3b82f6", "#1e3a8a", "#93c5fd", "#bfdbfe"],
  ["#ef4444", "#7f1d1d", "#fca5a5", "#fecaca"],
  ["#84cc16", "#365314", "#fde047", "#d9f99d"],
  ["#6366f1", "#312e81", "#a5b4fc", "#c7d2fe"],
  ["#d97706", "#78350f", "#fcd34d", "#fde68a"],
];

function slSnakeArt(head: number, tail: number, idx: number): SlSnakeArt {
  const A = slCenter(head);
  const B = slCenter(tail);
  const dx = B.x - A.x;
  const dy = B.y - A.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;
  const waves = Math.min(3, Math.max(1.15, len / 270));
  const amp = Math.min(58, 26 + len * 0.055);
  const phase = idx * 1.7;
  const N = 72;
  const spine: SlPt[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const sway = Math.sin(t * waves * Math.PI * 2 + phase) * amp * Math.pow(Math.sin(Math.PI * t), 0.65);
    spine.push({ x: A.x + dx * t + px * sway, y: A.y + dy * t + py * sway });
  }
  const widthAt = (t: number) => 17.5 * (1 - t) + 3 * t + Math.sin(t * Math.PI) * 3.5;
  const left: SlPt[] = [];
  const right: SlPt[] = [];
  const bands: { a: SlPt; b: SlPt }[] = [];
  const spots: { p: SlPt; r: number }[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const p = spine[i]!;
    const q = spine[Math.min(N, i + 1)]!;
    const o = spine[Math.max(0, i - 1)]!;
    let tx = q.x - o.x;
    let ty = q.y - o.y;
    const tl = Math.max(0.001, Math.hypot(tx, ty));
    tx /= tl; ty /= tl;
    const w = widthAt(t);
    left.push({ x: p.x - ty * w, y: p.y + tx * w });
    right.push({ x: p.x + ty * w, y: p.y - tx * w });
    if (i % 7 === 3 && t > 0.04 && t < 0.94) {
      bands.push({ a: left[i]!, b: right[i]! });
    }
    if (i % 5 === 1 && t > 0.05 && t < 0.92) {
      const side = (i / 5) % 2 === 0 ? 1 : -1;
      spots.push({ p: { x: p.x - ty * w * 0.48 * side, y: p.y + tx * w * 0.48 * side }, r: Math.max(2.6, w * 0.3) });
    }
  }
  const ribbon =
    left.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ") +
    " " + [...right].reverse().map((p) => `L${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ") + " Z";
  const neck = spine[5]!;
  // The head faces away from the neck; near a board edge, turn it
  // sideways so the tongue is not clipped by the frame.
  let headRad = Math.atan2(A.y - neck.y, A.x - neck.x);
  if (A.y < 85 && Math.sin(headRad) < -0.22) {
    headRad = Math.atan2(-0.22, (Math.cos(headRad) >= 0 ? 1 : -1) * 0.976);
  }
  if (A.x < 85 && Math.cos(headRad) < -0.22) {
    headRad = Math.atan2((Math.sin(headRad) >= 0 ? 1 : -1) * 0.976, -0.22);
  }
  if (A.x > 915 && Math.cos(headRad) > 0.22) {
    headRad = Math.atan2((Math.sin(headRad) >= 0 ? 1 : -1) * 0.976, 0.22);
  }
  const headAngle = (headRad * 180) / Math.PI;
  const [body, dark, band, belly] = SL_SNAKE_PALETTES[idx % SL_SNAKE_PALETTES.length]!;
  return { head, tail, spine, ribbon, bands, spots, headAngle, body, dark, band, belly };
}

const SL_SNAKE_ART: SlSnakeArt[] = Object.entries(SL_SNAKES)
  .map(([h, t]) => [Number(h), t] as const)
  .sort((a, b) => Math.abs(b[0] - b[1]) - Math.abs(a[0] - a[1]))
  .map(([h, t], i) => slSnakeArt(h, t, i));

function SlSnake({ art, id }: { art: SlSnakeArt; id: number }) {
  const head = slCenter(art.head);
  const spineD = art.spine.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  return (
    <g>
      <defs>
        <clipPath id={`sl-snake-clip-${id}`}>
          <path d={art.ribbon} />
        </clipPath>
      </defs>
      {/* soft shadow, then the tapering body */}
      <path d={art.ribbon} transform="translate(5,7)" fill="rgba(15,23,42,.20)" />
      <path d={art.ribbon} fill={art.body} stroke={art.dark} strokeWidth={3} strokeLinejoin="round" />
      <g clipPath={`url(#sl-snake-clip-${id})`}>
        {art.bands.map((b, i) => (
          <line key={i} x1={b.a.x} y1={b.a.y} x2={b.b.x} y2={b.b.y}
            stroke={art.band} strokeWidth={13} strokeLinecap="round" opacity={0.55} />
        ))}
        <path d={spineD} fill="none" stroke={art.belly} strokeWidth={9}
          strokeLinecap="round" strokeDasharray="2 16" opacity={0.5} />
        {art.spots.map((s, i) => (
          <circle key={i} cx={s.p.x} cy={s.p.y} r={s.r} fill={art.dark} opacity={0.35} />
        ))}
      </g>
      {/* head: eyes, brows, nostrils, mouth and a forked tongue */}
      <g transform={`translate(${head.x},${head.y}) rotate(${art.headAngle.toFixed(1)})`}>
        <path d="M30,0 L54,0 M54,0 L66,-9 M54,0 L66,9" fill="none" stroke="#e11d48"
          strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" />
        <ellipse cx={0} cy={0} rx={37} ry={28} fill={art.body} stroke={art.dark} strokeWidth={3.5} />
        <path d="M-24,-16 Q-6,-26 14,-18 M-26,4 Q-8,-4 12,2" fill="none" stroke={art.band}
          strokeWidth={6} strokeLinecap="round" opacity={0.65} />
        <circle cx={-12} cy={17} r={5} fill={art.band} opacity={0.7} />
        <circle cx={4} cy={20} r={4} fill={art.band} opacity={0.7} />
        {[-14, 14].map((ey) => (
          <g key={ey}>
            <circle cx={11} cy={ey} r={10} fill="#ffffff" stroke={art.dark} strokeWidth={2.4} />
            <circle cx={14.5} cy={ey} r={4.8} fill="#0f172a" />
            <circle cx={16} cy={ey - 2} r={1.9} fill="#ffffff" />
            <path d={`M0,${ey + (ey < 0 ? -11 : 11)} Q11,${ey + (ey < 0 ? -16 : 16)} 22,${ey + (ey < 0 ? -10 : 10)}`}
              fill="none" stroke={art.dark} strokeWidth={3.4} strokeLinecap="round" />
          </g>
        ))}
        <circle cx={29} cy={-6} r={2.4} fill={art.dark} />
        <circle cx={29} cy={6} r={2.4} fill={art.dark} />
        <path d="M16,-13 Q33,0 16,13" fill="none" stroke={art.dark} strokeWidth={3.2} strokeLinecap="round" />
      </g>
    </g>
  );
}

/* ------------------------------ ladder art ------------------------------ */

interface SlLadderArt {
  from: number;
  to: number;
  railA: [SlPt, SlPt];
  railB: [SlPt, SlPt];
  rungs: [SlPt, SlPt][];
}

function slLadderArt(from: number, to: number): SlLadderArt {
  const A = slCenter(from);
  const B = slCenter(to);
  const dx = B.x - A.x;
  const dy = B.y - A.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;
  const half = 27;
  const ext = 14;
  const a0 = { x: A.x - ux * ext, y: A.y - uy * ext };
  const b0 = { x: B.x + ux * ext, y: B.y + uy * ext };
  const railA: [SlPt, SlPt] = [
    { x: a0.x + px * half, y: a0.y + py * half },
    { x: b0.x + px * half, y: b0.y + py * half },
  ];
  const railB: [SlPt, SlPt] = [
    { x: a0.x - px * half, y: a0.y - py * half },
    { x: b0.x - px * half, y: b0.y - py * half },
  ];
  const rungs: [SlPt, SlPt][] = [];
  const count = Math.max(2, Math.round(len / 58));
  for (let i = 1; i < count; i++) {
    const t = i / count;
    const cx = A.x + dx * t;
    const cy = A.y + dy * t;
    rungs.push([
      { x: cx + px * half, y: cy + py * half },
      { x: cx - px * half, y: cy - py * half },
    ]);
  }
  return { from, to, railA, railB, rungs };
}

const SL_LADDER_ART: SlLadderArt[] = Object.entries(SL_LADDERS)
  .map(([f, t]) => slLadderArt(Number(f), t));

function SlLadder({ art }: { art: SlLadderArt }) {
  const line = (p: [SlPt, SlPt], stroke: string, w: number, opacity = 1) => (
    <line x1={p[0].x} y1={p[0].y} x2={p[1].x} y2={p[1].y}
      stroke={stroke} strokeWidth={w} strokeLinecap="round" opacity={opacity} />
  );
  return (
    <g>
      <g transform="translate(4,6)" opacity={0.18}>
        {line(art.railA, "#0f172a", 15)}
        {line(art.railB, "#0f172a", 15)}
      </g>
      {art.rungs.map((r, i) => (
        <g key={i}>
          {line(r, "#92400e", 12)}
          {line(r, "#f59e0b", 5.5)}
        </g>
      ))}
      {line(art.railA, "#78350f", 16)}
      {line(art.railB, "#78350f", 16)}
      {line(art.railA, "#b45309", 10)}
      {line(art.railB, "#b45309", 10)}
      {line(art.railA, "#fbbf24", 3.4, 0.85)}
      {line(art.railB, "#fbbf24", 3.4, 0.85)}
    </g>
  );
}

/* --------------------------- roll animation --------------------------- */

interface SlAnimView {
  tokens: [SlPt, SlPt];
  hop: [number, number];
  dice: number;
  rolling: boolean;
  busy: boolean;
  mover: 1 | 2 | null;
  event: "snake" | "ladder" | null;
  eventSq: number | null;
}

export function slIdleView(state: SnakesState): SlAnimView {
  const same = state.pos[0] === state.pos[1] && state.pos[0] > 0;
  const at = (player: 1 | 2): SlPt => {
    const c = slCenter(state.pos[player - 1] ?? 0);
    return same ? { x: c.x + (player === 1 ? -25 : 25), y: c.y + 4 } : c;
  };
  return {
    tokens: [at(1), at(2)],
    hop: [0, 0],
    dice: state.lastDice,
    rolling: false,
    busy: false,
    mover: null,
    event: null,
    eventSq: null,
  };
}

const slEase = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const slLerpPt = (a: SlPt, b: SlPt, t: number): SlPt => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

/**
 * Watches the game state; when exactly one new roll lands, replays it as
 * an animation — dice tumble, pawn hops square by square, then a slide
 * down the snake's curve or a climb up the ladder — while `busy` blocks
 * the next roll. Bigger jumps (reconnect, reset) snap instantly, and
 * reduced-motion users always snap.
 */
function useSnakesAnim(state: SnakesState): SlAnimView {
  const [view, setView] = useState<SlAnimView>(() => slIdleView(state));
  const prevRef = useRef<SnakesState>(state);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = state;
    cancelAnimationFrame(rafRef.current);
    const reduced = typeof window !== "undefined"
      && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced || state.rolls !== prev.rolls + 1 || state.lastDice < 1) {
      setView(slIdleView(state));
      return;
    }
    const mover = prev.turn;
    const from = prev.pos[mover - 1] ?? 0;
    const dice = state.lastDice;
    const path: number[] = [];
    for (let i = 1; i <= dice; i++) {
      let s = from + i;
      if (s > 100) s = 200 - s;
      path.push(s);
    }
    const landing = path[path.length - 1] ?? from;
    const final = state.pos[mover - 1] ?? landing;
    const event: SlAnimView["event"] = final === landing ? null : final > landing ? "ladder" : "snake";
    const snakeArt = event === "snake" ? SL_SNAKE_ART.find((a) => a.head === landing) : undefined;
    const other = slIdleView(prev).tokens[mover === 1 ? 1 : 0]!;
    const startPt = slCenter(from);
    const diceMs = 680;
    const stepMs = 250;
    const pauseMs = event ? 320 : 0;
    const slideMs = event
      ? Math.min(1150, Math.max(600, Math.hypot(slCenter(final).x - slCenter(landing).x, slCenter(final).y - slCenter(landing).y) * 1.15))
      : 0;
    const total = diceMs + path.length * stepMs + pauseMs + slideMs;
    const faces = [3, 6, 2, 5, 1, 4, 6, 3, 5, 2];
    const t0 = performance.now();

    const frame = (now: number) => {
      const el = now - t0;
      let moverPt = startPt;
      let hop = 0;
      let diceFace = dice;
      let rolling = false;
      let ev: SlAnimView["event"] = null;
      if (el < diceMs) {
        rolling = true;
        diceFace = faces[Math.floor(el / 85) % faces.length]!;
      } else if (el < diceMs + path.length * stepMs) {
        const stepFloat = (el - diceMs) / stepMs;
        const idx = Math.min(path.length - 1, Math.floor(stepFloat));
        const frac = Math.min(1, stepFloat - idx);
        const a = idx === 0 ? startPt : slCenter(path[idx - 1]!);
        moverPt = slLerpPt(a, slCenter(path[idx]!), slEase(frac));
        hop = Math.sin(frac * Math.PI);
      } else if (el < diceMs + path.length * stepMs + pauseMs) {
        moverPt = slCenter(landing);
        ev = event;
        hop = Math.sin(((el - diceMs - path.length * stepMs) / pauseMs) * Math.PI) * 0.7;
      } else if (event) {
        const frac = slEase(Math.min(1, (el - diceMs - path.length * stepMs - pauseMs) / slideMs));
        ev = event;
        if (snakeArt) {
          const spine = snakeArt.spine;
          const f = frac * (spine.length - 1);
          const i = Math.min(spine.length - 2, Math.floor(f));
          moverPt = slLerpPt(spine[i]!, spine[i + 1]!, f - i);
          hop = Math.sin(frac * Math.PI) * 0.35;
        } else {
          moverPt = slLerpPt(slCenter(landing), slCenter(final), frac);
          hop = Math.sin(frac * Math.PI) * 0.55;
        }
      } else {
        moverPt = slCenter(final);
      }
      if (el >= total) {
        setView(slIdleView(state));
        return;
      }
      setView({
        tokens: mover === 1 ? [moverPt, other] : [other, moverPt],
        hop: mover === 1 ? [hop, 0] : [0, hop],
        dice: diceFace,
        rolling,
        busy: true,
        mover,
        event: ev,
        eventSq: ev ? landing : null,
      });
      rafRef.current = requestAnimationFrame(frame);
    };
    rafRef.current = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafRef.current);
  }, [state]);

  return view;
}

/* ------------------------------- the board ------------------------------- */

function SlPawn({ player, at, hop }: { player: 1 | 2; at: SlPt; hop: number }) {
  if (at.x < -40) return null;
  const scale = 1 + hop * 0.22;
  const lift = hop * 26;
  return (
    <g transform={`translate(${at.x.toFixed(1)},${(at.y - lift).toFixed(1)}) scale(${scale.toFixed(3)})`}>
      <ellipse cx={0} cy={30 + lift * 0.4} rx={25 - hop * 6} ry={8} fill="rgba(15,23,42,.28)" />
      <ellipse cx={0} cy={24} rx={26} ry={11} fill={SL_TOKEN_DARK[player]} stroke="#ffffff" strokeWidth={3} />
      <path d="M-19,22 Q-15,-2 0,-4 Q15,-2 19,22 Z" fill={`url(#sl-pawn-${player})`} stroke="#ffffff" strokeWidth={3} strokeLinejoin="round" />
      <circle cx={0} cy={-17} r={14.5} fill={`url(#sl-pawn-${player})`} stroke="#ffffff" strokeWidth={3} />
      <circle cx={-5} cy={-22} r={4.2} fill="rgba(255,255,255,.75)" />
      <text x={0} y={15} textAnchor="middle" fontSize={19} fontWeight={900} fill="#ffffff"
        style={{ paintOrder: "stroke", stroke: SL_TOKEN_DARK[player], strokeWidth: 3 }}>
        {player}
      </text>
    </g>
  );
}

export function SnakesBoard({ lang, state, anim }: { lang: Lang; state: SnakesState; anim: SlAnimView }) {
  const nf = numFmt(lang);
  const cells = useMemo(() => {
    const out: { sq: number; row: number; col: number }[] = [];
    for (let sq = 1; sq <= 100; sq++) out.push({ sq, ...slSquareRC(sq) });
    return out;
  }, []);
  const eventCenter = anim.eventSq ? slCenter(anim.eventSq) : null;
  return (
    <div>
      <div className="mx-auto w-full max-w-[540px] rounded-[22px] p-2 shadow-xl sm:p-2.5"
        style={{
          background: "linear-gradient(145deg,#92400e 0%,#b45309 38%,#78350f 72%,#92400e 100%)",
          boxShadow: "0 18px 38px rgba(69,26,3,.35), inset 0 2px 3px rgba(255,255,255,.35), inset 0 -3px 6px rgba(0,0,0,.35)",
        }}>
        <svg viewBox="0 0 1000 1000" className="block h-auto w-full overflow-hidden rounded-[14px]"
          style={{ direction: "ltr", background: "#fffbeb" }}
          role="img"
          aria-label={lang === "ar" ? "لوحة السلم والثعبان" : "Snakes and ladders board"}>
          <defs>
            <radialGradient id="sl-pawn-1" cx="35%" cy="28%" r="85%">
              <stop offset="0%" stopColor="#93c5fd" />
              <stop offset="55%" stopColor="#2563eb" />
              <stop offset="100%" stopColor="#1e3a8a" />
            </radialGradient>
            <radialGradient id="sl-pawn-2" cx="35%" cy="28%" r="85%">
              <stop offset="0%" stopColor="#fca5a5" />
              <stop offset="55%" stopColor="#dc2626" />
              <stop offset="100%" stopColor="#7f1d1d" />
            </radialGradient>
            <linearGradient id="sl-gold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="55%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#fbbf24" />
            </linearGradient>
          </defs>

          {cells.map(({ sq, row, col }) => (
            <g key={sq}>
              <rect x={col * 100} y={row * 100} width={100} height={100}
                fill={sq === 100 ? "url(#sl-gold)" : sq === 1 ? "#bbf7d0" : SL_CELL_COLORS[(col + row * 2) % SL_CELL_COLORS.length]}
                stroke="rgba(120,72,20,.28)" strokeWidth={1.6} />
              {(row + col) % 2 === 1 && sq !== 100 && (
                <rect x={col * 100} y={row * 100} width={100} height={100} fill="rgba(15,23,42,.045)" />
              )}
              {sq === 100 && (
                <text x={col * 100 + 50} y={row * 100 + 68} textAnchor="middle" fontSize={52} fill="rgba(146,64,14,.55)">★</text>
              )}
              {sq === 1 && (
                <text x={col * 100 + 50} y={row * 100 + 86} textAnchor="middle" fontSize={21} fontWeight={900} fill="#15803d">
                  {lang === "ar" ? "البداية" : "START"}
                </text>
              )}
              <text x={col * 100 + 8} y={row * 100 + 27} fontSize={sq === 100 ? 24 : 25} fontWeight={800}
                fill={sq === 100 ? "#78350f" : "rgba(51,65,85,.78)"}>
                {nf.format(sq)}
              </text>
            </g>
          ))}

          {SL_LADDER_ART.map((art) => <SlLadder key={`l-${art.from}`} art={art} />)}
          {SL_SNAKE_ART.map((art, i) => <SlSnake key={`s-${art.head}`} art={art} id={i} />)}

          {eventCenter && (
            <circle cx={eventCenter.x} cy={eventCenter.y} r={42} fill="none"
              stroke={anim.event === "snake" ? "#e11d48" : "#16a34a"} strokeWidth={7}
              className="sl-event-ring" />
          )}

          <SlPawn player={2} at={anim.tokens[1]} hop={anim.hop[1]} />
          <SlPawn player={1} at={anim.tokens[0]} hop={anim.hop[0]} />
        </svg>
      </div>
      {(state.pos[0] === 0 || state.pos[1] === 0) && (
        <div className="mx-auto mt-2.5 flex max-w-[540px] items-center gap-2 text-xs font-bold text-dim">
          <span>{t(lang, "arcadeStartSquare")}:</span>
          {([1, 2] as const).filter((p) => state.pos[p - 1] === 0).map((p) => (
            <span key={p} className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-black text-white shadow"
              style={{ background: SL_TOKEN[p], border: "2px solid #fff" }}>
              {p}
            </span>
          ))}
        </div>
      )}
      <div className="mx-auto mt-2 flex max-w-[540px] flex-wrap gap-x-5 gap-y-1 text-xs font-bold text-dim">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-9 rounded-full" style={{ background: "repeating-linear-gradient(90deg,#b45309 0 6px,#f59e0b 6px 12px)" }} />
          {t(lang, "arcadeLadderLabel")}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-9 rounded-full" style={{ background: "repeating-linear-gradient(90deg,#22c55e 0 8px,#facc15 8px 13px)" }} />
          {t(lang, "arcadeSnakeLabel")}
        </span>
      </div>
    </div>
  );
}

// ========================= local games (computer / same device) =========================

function aiChessMove(state: ChessState, difficulty: ArcadeDifficulty): string | null {
  const legal = chessLegalMoves(state);
  if (legal.length === 0) return null;
  if (difficulty === "easy") {
    if (Math.random() < 0.45) return chessMoveToString(legal[Math.floor(Math.random() * legal.length)]!);
    return chessBestMove(state, 1);
  }
  if (difficulty === "normal") return chessBestMove(state, 2);
  return chessBestMove(state, 3);
}

function aiC4Column(board: number[], player: number, difficulty: ArcadeDifficulty): number | null {
  const legal = c4LegalColumns(board);
  if (legal.length === 0) return null;
  if (difficulty === "easy") {
    if (Math.random() < 0.35) return legal[Math.floor(Math.random() * legal.length)]!;
    return c4BestColumn(board, player, 2);
  }
  if (difficulty === "normal") return c4BestColumn(board, player, 4);
  return c4BestColumn(board, player, 6);
}

function aiCkMove(state: CheckersState, difficulty: ArcadeDifficulty): string | null {
  const legal = ckLegalMoves(state);
  if (legal.length === 0) return null;
  if (difficulty === "easy") {
    if (Math.random() < 0.45) return ckMoveToString(legal[Math.floor(Math.random() * legal.length)]!);
    return ckBestMove(state, 2);
  }
  if (difficulty === "normal") return ckBestMove(state, 4);
  return ckBestMove(state, 6);
}

function aiOtCell(board: number[], player: number, difficulty: ArcadeDifficulty): number | null {
  const legal = otLegalMoves(board, player);
  if (legal.length === 0) return null;
  if (difficulty === "easy") {
    if (Math.random() < 0.5) return legal[Math.floor(Math.random() * legal.length)]!;
    return otBestCell(board, player, 2);
  }
  if (difficulty === "normal") return otBestCell(board, player, 4);
  return otBestCell(board, player, 6);
}

function aiXoCell(board: number[], player: number, difficulty: ArcadeDifficulty): number | null {
  const empty = board.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
  if (empty.length === 0) return null;
  const randomCell = () => empty[Math.floor(Math.random() * empty.length)]!;
  if (difficulty === "easy") return Math.random() < 0.65 ? randomCell() : xoBestCell(board, player);
  if (difficulty === "normal") return Math.random() < 0.25 ? randomCell() : xoBestCell(board, player);
  return xoBestCell(board, player);
}

function aiGomokuCell(board: number[], player: number, difficulty: ArcadeDifficulty): number | null {
  const empty = board.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
  if (empty.length === 0) return null;
  if (difficulty === "easy") {
    if (Math.random() < 0.5) return empty[Math.floor(Math.random() * empty.length)]!;
    return gmBestCell(board, player, 1);
  }
  if (difficulty === "normal") return gmBestCell(board, player, 2);
  return gmBestCell(board, player, 3);
}

function aiBtMove(state: BreakthroughState, difficulty: ArcadeDifficulty): string | null {
  const legal = btLegalMoves(state);
  if (legal.length === 0) return null;
  if (difficulty === "easy") {
    if (Math.random() < 0.45) return btMoveToString(legal[Math.floor(Math.random() * legal.length)]!);
    return btBestMove(state, 2);
  }
  if (difficulty === "normal") return btBestMove(state, 3);
  return btBestMove(state, 4);
}

function aiUtCell(state: UltimateState, difficulty: ArcadeDifficulty): number | null {
  const legal = utLegalMoves(state);
  if (legal.length === 0) return null;
  if (difficulty === "easy") {
    if (Math.random() < 0.5) return legal[Math.floor(Math.random() * legal.length)]!;
    return utBestCell(state, 1);
  }
  if (difficulty === "normal") return utBestCell(state, 2);
  return utBestCell(state, 3);
}

function aiMancalaPit(state: MancalaState, difficulty: ArcadeDifficulty): number | null {
  const legal = mcLegalMoves(state);
  if (legal.length === 0) return null;
  if (difficulty === "easy") {
    if (Math.random() < 0.45) return legal[Math.floor(Math.random() * legal.length)]!;
    return mcBestMove(state, 2);
  }
  if (difficulty === "normal") return mcBestMove(state, 5);
  return mcBestMove(state, 8);
}

function ResultBanner({ title, subtitle, pointsLine, pointsBad }: {
  title: string;
  subtitle?: string;
  /** The match-points line ("+4 game & XP points" / "−5 …"), when awarded. */
  pointsLine?: string | null;
  pointsBad?: boolean;
}) {
  return (
    <div className="pop-in mx-auto mt-4 max-w-[480px] rounded-3xl border-2 p-4 text-center shadow-sm" style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }}>
      <Trophy className="mx-auto h-8 w-8" style={{ color: "var(--gold)" }} />
      <p className="mt-1.5 font-display text-xl font-black text-ink">{title}</p>
      {subtitle && <p className="mt-0.5 text-sm text-dim">{subtitle}</p>}
      {pointsLine && (
        <p className="mx-auto mt-2 inline-block rounded-full bg-surface px-3.5 py-1 font-display text-sm font-black"
          style={{ color: pointsBad ? "var(--bad)" : "var(--gold)" }}>
          {pointsLine}
        </p>
      )}
    </div>
  );
}

// ===================== match points for local computer games =====================

type LocalOutcome = "win" | "draw" | "loss";

function localTodayStr(): string {
  const d = new Date();
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function pointsLineText(lang: Lang, nf: Intl.NumberFormat, points: number | null): string | null {
  if (points === null || points === 0) return null;
  return t(lang, "arcadePointsEarned", { n: `${points > 0 ? "+" : ""}${nf.format(points)}` });
}

/**
 * Records one finished game against the computer on the server and
 * returns the match points it awarded (win 2/4/10, draw 1/2/5,
 * loss −1/−2/−5 by difficulty — the server computes them; the client
 * only reports the outcome). Same-device games earn nothing: the winner
 * may be the friend holding the phone, not the account owner. Each
 * `round` (one played game) is recorded exactly once.
 */
function useLocalMatchPoints({ token, game, mode, difficulty, outcome, round }: {
  token: string | null;
  game: BoardGameKind;
  mode: "ai" | "local";
  difficulty: ArcadeDifficulty;
  outcome: LocalOutcome | null;
  round: number;
}): number | null {
  const queryClient = useQueryClient();
  const [awarded, setAwarded] = useState<number | null>(null);
  const startedRef = useRef<number>(Date.now());
  const recordedRef = useRef<number>(-1);
  useEffect(() => {
    startedRef.current = Date.now();
    setAwarded(null);
  }, [round]);
  useEffect(() => {
    if (mode !== "ai" || outcome === null || token === null) return;
    if (recordedRef.current === round) return;
    recordedRef.current = round;
    const durationSec = Math.max(0, Math.round((Date.now() - startedRef.current) / 1000));
    void api
      .recordBoardGameResult({ token, game, difficulty, outcome, durationSec, localDate: localTodayStr() })
      .then((res) => {
        setAwarded(res.pointsAwarded);
        void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
        void queryClient.invalidateQueries({ queryKey: ["leaderboards"] });
        void queryClient.invalidateQueries({ queryKey: ["me"] });
      })
      .catch(() => {
        // The game itself already ended; a failed points save must not
        // break the result screen.
      });
  }, [mode, outcome, token, game, difficulty, round, queryClient]);
  return awarded;
}

function ChessLocal({ lang, mode, difficulty, token, onExit }: {
  lang: Lang;
  mode: "ai" | "local";
  difficulty: ArcadeDifficulty;
  token: string | null;
  onExit: () => void;
}) {
  const [state, setState] = useState<ChessState>(() => initialChessState());
  const [moves, setMoves] = useState<string[]>([]);
  const [orientation, setOrientation] = useState<ChessColor>("w");
  const [thinking, setThinking] = useState(false);
  const [resigned, setResigned] = useState<ChessColor | null>(null);
  const [confirmResign, setConfirmResign] = useState(false);
  const [round, setRound] = useState(0);
  const status = chessStatus(state);
  const over = status.over || resigned !== null;
  const nf = numFmt(lang);

  // The account holder always plays White against the computer.
  let outcome: LocalOutcome | null = null;
  if (mode === "ai") {
    if (resigned !== null) outcome = resigned === "w" ? "loss" : "win";
    else if (status.over) outcome = status.result === "checkmate" ? (status.winner === "w" ? "win" : "loss") : "draw";
  }
  const awarded = useLocalMatchPoints({ token, game: "chess", mode, difficulty, outcome, round });

  const lastMove = useMemo(() => {
    if (moves.length === 0) return null;
    const replayed = chessReplay(moves.slice(0, -1));
    const last = moves[moves.length - 1]!;
    const move = replayed ? chessFindMove(replayed, last) : null;
    return move ? { from: move.from, to: move.to } : null;
  }, [moves]);

  const applyEncoded = (encoded: string) => {
    const move = chessFindMove(state, encoded);
    if (!move) return;
    setMoves((m) => [...m, encoded]);
    setState(chessApplyToState(state, move));
  };

  // Computer opponent (plays Black).
  useEffect(() => {
    if (mode !== "ai" || over || state.turn !== "b") return;
    setThinking(true);
    const timer = window.setTimeout(() => {
      const encoded = aiChessMove(state, difficulty);
      setThinking(false);
      if (encoded) {
        const move = chessFindMove(state, encoded);
        if (move) {
          setMoves((m) => [...m, encoded]);
          setState(chessApplyToState(state, move));
        }
      }
    }, 420);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, mode, over]);

  const notations = useMemo(() => chessNotations(moves), [moves]);
  const movable: ChessColor | null = over ? null : mode === "ai" ? (state.turn === "w" ? "w" : null) : state.turn;

  let banner: { title: string; subtitle?: string } | null = null;
  if (resigned !== null) {
    const winnerColor = resigned === "w" ? "b" : "w";
    banner = mode === "ai"
      ? { title: winnerColor === "w" ? t(lang, "arcadeYouWon") : t(lang, "arcadeYouLost") }
      : { title: winnerColor === "w" ? t(lang, "arcadeFirstPlayerWins") : t(lang, "arcadeSecondPlayerWins") };
  } else if (status.over) {
    if (status.result === "checkmate") {
      banner = mode === "ai"
        ? { title: status.winner === "w" ? t(lang, "arcadeYouWon") : t(lang, "arcadeYouLost"), subtitle: t(lang, "arcadeCheckmate") }
        : { title: status.winner === "w" ? t(lang, "arcadeFirstPlayerWins") : t(lang, "arcadeSecondPlayerWins"), subtitle: t(lang, "arcadeCheckmate") };
    } else if (status.result === "stalemate") {
      banner = { title: t(lang, "arcadeDraw"), subtitle: t(lang, "arcadeStalemate") };
    } else {
      banner = { title: t(lang, "arcadeDraw"), subtitle: t(lang, "arcadeDrawGame") };
    }
  }

  const turnText = over
    ? null
    : thinking
      ? t(lang, "arcadeComputerThinking")
      : mode === "ai"
        ? state.turn === "w" ? t(lang, "arcadeYourTurn") : t(lang, "arcadeOpponentTurn")
        : state.turn === "w" ? t(lang, "arcadeWhiteTurn") : t(lang, "arcadeBlackTurn");

  return (
    <div>
      <div className="mb-2 flex items-center justify-center gap-2">
        <p className="text-center font-display text-base font-bold text-ink">
          {turnText}
          {!over && status.inCheck && <span className="ms-2 rounded-full px-2.5 py-0.5 text-xs font-black text-white" style={{ background: "var(--bad)" }}>{t(lang, "arcadeCheck")}</span>}
        </p>
        {thinking && <Loader2 className="h-4.5 w-4.5 animate-spin text-accent" />}
      </div>
      <ChessCapturedRow state={state} orientation={orientation} lang={lang} />
      <ChessBoard lang={lang} state={state} orientation={orientation} movable={movable} onMove={applyEncoded} lastMove={lastMove} />
      <div className="mx-auto mt-3 flex max-w-[480px] flex-wrap items-center justify-center gap-2">
        <button type="button" onClick={() => setOrientation((o) => (o === "w" ? "b" : "w"))}
          className="flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-bold text-ink">
          <ArrowUpDown className="h-4 w-4" /> {t(lang, "arcadeFlipBoard")}
        </button>
        <button type="button" onClick={() => { setState(initialChessState()); setMoves([]); setResigned(null); setConfirmResign(false); setRound((r) => r + 1); }}
          className="flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {t(lang, "arcadeNewGame")}
        </button>
        {!over && (
          confirmResign ? (
            <span className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
              {t(lang, "arcadeResignConfirm")}
              <button type="button" className="underline" onClick={() => { setResigned(mode === "ai" ? "w" : state.turn); setConfirmResign(false); }}>
                {t(lang, "arcadeResign")}
              </button>
              <button type="button" aria-label={t(lang, "duelCancel")} onClick={() => setConfirmResign(false)}><X className="h-4 w-4" /></button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirmResign(true)}
              className="flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-bold" style={{ color: "var(--bad)" }}>
              <Flag className="h-4 w-4" /> {t(lang, "arcadeResign")}
            </button>
          )
        )}
        <button type="button" onClick={onExit} className="flex min-h-10 items-center rounded-xl px-3 text-sm font-bold text-dim">
          {t(lang, "arcadeBackToArcade")}
        </button>
      </div>
      {banner && <ResultBanner title={banner.title} subtitle={banner.subtitle} pointsLine={pointsLineText(lang, nf, awarded)} pointsBad={awarded !== null && awarded < 0} />}
      <MoveList notations={notations} />
    </div>
  );
}

function Connect4Local({ lang, mode, difficulty, token, onExit }: {
  lang: Lang;
  mode: "ai" | "local";
  difficulty: ArcadeDifficulty;
  token: string | null;
  onExit: () => void;
}) {
  const [board, setBoard] = useState<number[]>(() => initialC4Board());
  const [turn, setTurn] = useState(1);
  const [lastIdx, setLastIdx] = useState<number | null>(null);
  const [thinking, setThinking] = useState(false);
  const [round, setRound] = useState(0);
  const winner = c4Winner(board);
  const over = winner !== null;
  const nf = numFmt(lang);

  // The account holder is player 1 against the computer.
  const outcome: LocalOutcome | null = mode !== "ai" || !over
    ? null
    : winner === 0 ? "draw" : winner === 1 ? "win" : "loss";
  const awarded = useLocalMatchPoints({ token, game: "connect4", mode, difficulty, outcome, round });

  const drop = (col: number, player: number, current: number[]) => {
    const next = c4Apply(current, col, player);
    if (!next) return;
    const idx = next.findIndex((v, i) => v !== (current[i] ?? 0));
    setLastIdx(idx >= 0 ? idx : null);
    setBoard(next);
    setTurn(player === 1 ? 2 : 1);
  };

  useEffect(() => {
    if (mode !== "ai" || over || turn !== 2) return;
    setThinking(true);
    const timer = window.setTimeout(() => {
      const col = aiC4Column(board, 2, difficulty);
      setThinking(false);
      if (col !== null) drop(col, 2, board);
    }, 380);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board, turn, mode, over]);

  const banner = !over ? null : winner === 0
    ? { title: t(lang, "arcadeDraw") }
    : mode === "ai"
      ? { title: winner === 1 ? t(lang, "arcadeYouWon") : t(lang, "arcadeYouLost") }
      : { title: winner === 1 ? t(lang, "arcadeFirstPlayerWins") : t(lang, "arcadeSecondPlayerWins") };

  return (
    <div>
      <p className="mb-3 flex items-center justify-center gap-2 text-center font-display text-base font-bold text-ink">
        <span className="h-4 w-4 rounded-full border border-black/20" style={{ background: over ? "var(--border)" : C4_COLORS[turn] }} />
        {over
          ? t(lang, "arcadeDrawGame")
          : thinking
            ? t(lang, "arcadeComputerThinking")
            : mode === "ai"
              ? turn === 1 ? t(lang, "arcadeYourTurn") : t(lang, "arcadeOpponentTurn")
              : t(lang, "arcadeTurnOf", { name: turn === 1 ? t(lang, "arcadePlayer1") : t(lang, "arcadePlayer2") })}
        {thinking && <Loader2 className="h-4.5 w-4.5 animate-spin text-accent" />}
      </p>
      <Connect4Board board={board} canPlay={!over && !(mode === "ai" && turn === 2)} onColumn={(col) => drop(col, turn, board)} lastIdx={lastIdx} />
      <p className="mt-2.5 text-center text-sm text-dim">{t(lang, "arcadeTapColumn")}</p>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        <button type="button" onClick={() => { setBoard(initialC4Board()); setTurn(1); setLastIdx(null); setRound((r) => r + 1); }}
          className="flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {t(lang, "arcadeNewGame")}
        </button>
        <button type="button" onClick={onExit} className="flex min-h-10 items-center rounded-xl px-3 text-sm font-bold text-dim">
          {t(lang, "arcadeBackToArcade")}
        </button>
      </div>
      {banner && <ResultBanner title={banner.title} pointsLine={pointsLineText(lang, nf, awarded)} pointsBad={awarded !== null && awarded < 0} />}
    </div>
  );
}

function XoLocal({ lang, mode, difficulty, token, onExit }: {
  lang: Lang;
  mode: "ai" | "local";
  difficulty: ArcadeDifficulty;
  token: string | null;
  onExit: () => void;
}) {
  const [board, setBoard] = useState<number[]>(() => new Array<number>(9).fill(0));
  const [turn, setTurn] = useState(1);
  const [round, setRound] = useState(0);
  const winner = xoWinner(board);
  const over = winner !== null;
  const nf = numFmt(lang);

  // The account holder is player 1 (X) against the computer.
  const outcome: LocalOutcome | null = mode !== "ai" || !over
    ? null
    : winner === 0 ? "draw" : winner === 1 ? "win" : "loss";
  const awarded = useLocalMatchPoints({ token, game: "tictactoe", mode, difficulty, outcome, round });

  const play = (cell: number, player: number, current: number[]) => {
    if ((current[cell] ?? 0) !== 0 || xoWinner(current) !== null) return;
    const next = [...current];
    next[cell] = player;
    setBoard(next);
    setTurn(player === 1 ? 2 : 1);
  };

  useEffect(() => {
    if (mode !== "ai" || over || turn !== 2) return;
    const timer = window.setTimeout(() => {
      const cell = aiXoCell(board, 2, difficulty);
      if (cell !== null) play(cell, 2, board);
    }, 350);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board, turn, mode, over]);

  const banner = !over ? null : winner === 0
    ? { title: t(lang, "arcadeDraw") }
    : mode === "ai"
      ? { title: winner === 1 ? t(lang, "arcadeYouWon") : t(lang, "arcadeYouLost") }
      : { title: winner === 1 ? t(lang, "arcadeFirstPlayerWins") : t(lang, "arcadeSecondPlayerWins") };

  return (
    <div>
      <p className="mb-3 text-center font-display text-base font-bold text-ink">
        {over
          ? t(lang, "arcadeDrawGame")
          : mode === "ai"
            ? turn === 1 ? t(lang, "arcadeYourTurn") : t(lang, "arcadeOpponentTurn")
            : t(lang, "arcadeTurnOf", { name: turn === 1 ? `${t(lang, "arcadePlayer1")} (X)` : `${t(lang, "arcadePlayer2")} (O)` })}
      </p>
      <XoBoard board={board} canPlay={!over && !(mode === "ai" && turn === 2)} onCell={(cell) => play(cell, turn, board)} />
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <button type="button" onClick={() => { setBoard(new Array<number>(9).fill(0)); setTurn(1); setRound((r) => r + 1); }}
          className="flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {t(lang, "arcadeNewGame")}
        </button>
        <button type="button" onClick={onExit} className="flex min-h-10 items-center rounded-xl px-3 text-sm font-bold text-dim">
          {t(lang, "arcadeBackToArcade")}
        </button>
      </div>
      {banner && <ResultBanner title={banner.title} pointsLine={pointsLineText(lang, nf, awarded)} pointsBad={awarded !== null && awarded < 0} />}
    </div>
  );
}

function CheckersLocal({ lang, mode, difficulty, token, onExit }: {
  lang: Lang;
  mode: "ai" | "local";
  difficulty: ArcadeDifficulty;
  token: string | null;
  onExit: () => void;
}) {
  const [state, setState] = useState<CheckersState>(() => initialCheckersState());
  const [resigned, setResigned] = useState<1 | 2 | null>(null);
  const [confirmResign, setConfirmResign] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [round, setRound] = useState(0);
  const status = ckStatus(state);
  const over = status.over || resigned !== null;
  const winner: 1 | 2 | null = resigned !== null ? (resigned === 1 ? 2 : 1) : status.winner;
  const nf = numFmt(lang);

  // The account holder plays the red pieces (player 1) against the computer.
  const outcome: LocalOutcome | null = mode !== "ai" || !over || winner === null
    ? null
    : winner === 1 ? "win" : "loss";
  const awarded = useLocalMatchPoints({ token, game: "checkers", mode, difficulty, outcome, round });

  useEffect(() => {
    if (mode !== "ai" || over || state.turn !== 2) return;
    setThinking(true);
    const timer = window.setTimeout(() => {
      const encoded = aiCkMove(state, difficulty);
      setThinking(false);
      if (encoded) {
        const move = ckFindMove(state, encoded);
        if (move) setState(ckApplyMove(state, move));
      }
    }, 420);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, mode, over]);

  const banner = !over || winner === null ? null : mode === "ai"
    ? { title: winner === 1 ? t(lang, "arcadeYouWon") : t(lang, "arcadeYouLost") }
    : { title: winner === 1 ? t(lang, "arcadeFirstPlayerWins") : t(lang, "arcadeSecondPlayerWins") };

  return (
    <div>
      <p className="mb-3 flex items-center justify-center gap-2 text-center font-display text-base font-bold text-ink">
        <span className="h-4 w-4 rounded-full border border-black/20" style={{ background: over ? "var(--border)" : CK_COLORS[state.turn]!.disc }} />
        {over
          ? t(lang, "arcadeDrawGame")
          : thinking
            ? t(lang, "arcadeComputerThinking")
            : mode === "ai"
              ? state.turn === 1 ? t(lang, "arcadeYourTurn") : t(lang, "arcadeOpponentTurn")
              : t(lang, "arcadeTurnOf", { name: state.turn === 1 ? t(lang, "arcadePlayer1") : t(lang, "arcadePlayer2") })}
        {thinking && <Loader2 className="h-4.5 w-4.5 animate-spin text-accent" />}
      </p>
      <CheckersBoard state={state} orientation={1}
        movable={over ? null : mode === "ai" ? (state.turn === 1 ? 1 : null) : state.turn}
        onMove={(encoded) => {
          const move = ckFindMove(state, encoded);
          if (move) setState(ckApplyMove(state, move));
        }} />
      <div className="mx-auto mt-3 flex max-w-[480px] flex-wrap items-center justify-center gap-2">
        <button type="button" onClick={() => { setState(initialCheckersState()); setResigned(null); setConfirmResign(false); setRound((r) => r + 1); }}
          className="flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {t(lang, "arcadeNewGame")}
        </button>
        {!over && (
          confirmResign ? (
            <span className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
              {t(lang, "arcadeResignConfirm")}
              <button type="button" className="underline" onClick={() => { setResigned(mode === "ai" ? 1 : state.turn); setConfirmResign(false); }}>
                {t(lang, "arcadeResign")}
              </button>
              <button type="button" aria-label={t(lang, "duelCancel")} onClick={() => setConfirmResign(false)}><X className="h-4 w-4" /></button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirmResign(true)}
              className="flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-bold" style={{ color: "var(--bad)" }}>
              <Flag className="h-4 w-4" /> {t(lang, "arcadeResign")}
            </button>
          )
        )}
        <button type="button" onClick={onExit} className="flex min-h-10 items-center rounded-xl px-3 text-sm font-bold text-dim">
          {t(lang, "arcadeBackToArcade")}
        </button>
      </div>
      {banner && <ResultBanner title={banner.title} pointsLine={pointsLineText(lang, nf, awarded)} pointsBad={awarded !== null && awarded < 0} />}
    </div>
  );
}

function OthelloLocal({ lang, mode, difficulty, token, onExit }: {
  lang: Lang;
  mode: "ai" | "local";
  difficulty: ArcadeDifficulty;
  token: string | null;
  onExit: () => void;
}) {
  const [board, setBoard] = useState<number[]>(() => initialOthelloBoard());
  const [turn, setTurn] = useState<1 | 2>(1);
  const [notice, setNotice] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const winner = otWinner(board);
  const over = winner !== null;
  const nf = numFmt(lang);

  // The account holder plays the black discs (player 1) against the computer.
  const outcome: LocalOutcome | null = mode !== "ai" || !over
    ? null
    : winner === 0 ? "draw" : winner === 1 ? "win" : "loss";
  const awarded = useLocalMatchPoints({ token, game: "othello", mode, difficulty, outcome, round });

  /** After `mover` plays, whose turn is next — a side with no legal
   * placement passes automatically (with a notice). */
  const advance = (next: number[], mover: 1 | 2) => {
    const other: 1 | 2 = mover === 1 ? 2 : 1;
    setBoard(next);
    if (otWinner(next) !== null) return;
    if (otLegalMoves(next, other).length > 0) {
      setTurn(other);
    } else if (otLegalMoves(next, mover).length > 0) {
      setNotice(t(lang, "arcadePassNotice"));
      setTurn(mover);
    }
  };

  const play = (cell: number, player: 1 | 2, current: number[]) => {
    const next = otApply(current, cell, player);
    if (!next) return;
    setNotice(null);
    advance(next, player);
  };

  useEffect(() => {
    if (mode !== "ai" || over || turn !== 2) return;
    const timer = window.setTimeout(() => {
      if (otLegalMoves(board, 2).length === 0) {
        // The computer has no placement — its turn passes back.
        if (otLegalMoves(board, 1).length > 0) {
          setNotice(t(lang, "arcadePassNotice"));
          setTurn(1);
        }
        return;
      }
      const cell = aiOtCell(board, 2, difficulty);
      if (cell !== null) play(cell, 2, board);
    }, 420);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board, turn, mode, over]);

  const banner = !over ? null : winner === 0
    ? { title: t(lang, "arcadeDraw") }
    : mode === "ai"
      ? { title: winner === 1 ? t(lang, "arcadeYouWon") : t(lang, "arcadeYouLost") }
      : { title: winner === 1 ? t(lang, "arcadeFirstPlayerWins") : t(lang, "arcadeSecondPlayerWins") };

  return (
    <div>
      <p className="mb-3 text-center font-display text-base font-bold text-ink">
        {over
          ? t(lang, "arcadeDrawGame")
          : mode === "ai"
            ? turn === 1 ? t(lang, "arcadeYourTurn") : t(lang, "arcadeOpponentTurn")
            : t(lang, "arcadeTurnOf", { name: turn === 1 ? t(lang, "arcadePlayer1") : t(lang, "arcadePlayer2") })}
      </p>
      <OthelloScore lang={lang} board={board}
        p1Label={mode === "ai" ? t(lang, "arcadeYou") : t(lang, "arcadePlayer1")}
        p2Label={mode === "ai" ? t(lang, "arcadeComputer") : t(lang, "arcadePlayer2")} />
      <OthelloBoard board={board} turn={turn}
        movable={over ? null : mode === "ai" ? (turn === 1 ? 1 : null) : turn}
        onCell={(cell) => play(cell, turn, board)} />
      {notice && !over && (
        <p className="mx-auto mt-3 max-w-[440px] rounded-xl bg-accentsoft px-3.5 py-2 text-center text-sm font-bold text-accent">
          {notice}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <button type="button" onClick={() => { setBoard(initialOthelloBoard()); setTurn(1); setNotice(null); setRound((r) => r + 1); }}
          className="flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {t(lang, "arcadeNewGame")}
        </button>
        <button type="button" onClick={onExit} className="flex min-h-10 items-center rounded-xl px-3 text-sm font-bold text-dim">
          {t(lang, "arcadeBackToArcade")}
        </button>
      </div>
      {banner && <ResultBanner title={banner.title} pointsLine={pointsLineText(lang, nf, awarded)} pointsBad={awarded !== null && awarded < 0} />}
    </div>
  );
}

function GomokuLocal({ lang, mode, difficulty, token, onExit }: {
  lang: Lang;
  mode: "ai" | "local";
  difficulty: ArcadeDifficulty;
  token: string | null;
  onExit: () => void;
}) {
  const [board, setBoard] = useState<number[]>(() => initialGomokuBoard());
  const [turn, setTurn] = useState<1 | 2>(1);
  const [lastIdx, setLastIdx] = useState<number | null>(null);
  const [round, setRound] = useState(0);
  const winner = gmWinner(board);
  const over = winner !== null;
  const nf = numFmt(lang);

  // The account holder plays the black stones (player 1) vs the computer.
  const outcome: LocalOutcome | null = mode !== "ai" || !over
    ? null
    : winner === 0 ? "draw" : winner === 1 ? "win" : "loss";
  const awarded = useLocalMatchPoints({ token, game: "gomoku", mode, difficulty, outcome, round });

  const play = (cell: number, player: 1 | 2, current: number[]) => {
    const next = gmApply(current, cell, player);
    if (!next) return;
    setBoard(next);
    setLastIdx(cell);
    setTurn(player === 1 ? 2 : 1);
  };

  useEffect(() => {
    if (mode !== "ai" || over || turn !== 2) return;
    const timer = window.setTimeout(() => {
      const cell = aiGomokuCell(board, 2, difficulty);
      if (cell !== null) play(cell, 2, board);
    }, 400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board, turn, mode, over]);

  const banner = !over ? null : winner === 0
    ? { title: t(lang, "arcadeDraw") }
    : mode === "ai"
      ? { title: winner === 1 ? t(lang, "arcadeYouWon") : t(lang, "arcadeYouLost") }
      : { title: winner === 1 ? t(lang, "arcadeFirstPlayerWins") : t(lang, "arcadeSecondPlayerWins") };

  return (
    <div>
      <p className="mb-3 flex items-center justify-center gap-2 text-center font-display text-base font-bold text-ink">
        <span className="h-4 w-4 rounded-full border border-black/25" style={{ background: over ? "var(--border)" : GM_STONE[turn] }} />
        {over
          ? t(lang, "arcadeDrawGame")
          : mode === "ai"
            ? turn === 1 ? t(lang, "arcadeYourTurn") : t(lang, "arcadeOpponentTurn")
            : t(lang, "arcadeTurnOf", { name: turn === 1 ? t(lang, "arcadePlayer1") : t(lang, "arcadePlayer2") })}
      </p>
      <GomokuBoard board={board} canPlay={!over && !(mode === "ai" && turn === 2)} onCell={(cell) => play(cell, turn, board)} lastIdx={lastIdx} />
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <button type="button" onClick={() => { setBoard(initialGomokuBoard()); setTurn(1); setLastIdx(null); setRound((r) => r + 1); }}
          className="flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {t(lang, "arcadeNewGame")}
        </button>
        <button type="button" onClick={onExit} className="flex min-h-10 items-center rounded-xl px-3 text-sm font-bold text-dim">
          {t(lang, "arcadeBackToArcade")}
        </button>
      </div>
      {banner && <ResultBanner title={banner.title} pointsLine={pointsLineText(lang, nf, awarded)} pointsBad={awarded !== null && awarded < 0} />}
    </div>
  );
}

function MancalaLocal({ lang, mode, difficulty, token, onExit }: {
  lang: Lang;
  mode: "ai" | "local";
  difficulty: ArcadeDifficulty;
  token: string | null;
  onExit: () => void;
}) {
  const [state, setState] = useState<MancalaState>(() => initialMancalaState());
  const [lastPit, setLastPit] = useState<number | null>(null);
  const [extraTurn, setExtraTurn] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [round, setRound] = useState(0);
  const winner = mcWinner(state);
  const over = winner !== null;
  const nf = numFmt(lang);

  // The account holder is player 1 (bottom pits) against the computer.
  const outcome: LocalOutcome | null = mode !== "ai" || !over
    ? null
    : winner === 0 ? "draw" : winner === 1 ? "win" : "loss";
  const awarded = useLocalMatchPoints({ token, game: "mancala", mode, difficulty, outcome, round });

  const play = (pit: number, current: MancalaState) => {
    const next = mcApplyMove(current, pit);
    if (!next) return;
    setExtraTurn(next.turn === current.turn && mcWinner(next) === null);
    setLastPit(pit);
    setState(next);
  };

  useEffect(() => {
    if (mode !== "ai" || over || state.turn !== 2) return;
    setThinking(true);
    const timer = window.setTimeout(() => {
      const pit = aiMancalaPit(state, difficulty);
      setThinking(false);
      if (pit !== null) play(pit, state);
    }, 480);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, mode, over]);

  const banner = !over ? null : winner === 0
    ? { title: t(lang, "arcadeDraw") }
    : mode === "ai"
      ? { title: winner === 1 ? t(lang, "arcadeYouWon") : t(lang, "arcadeYouLost") }
      : { title: winner === 1 ? t(lang, "arcadeFirstPlayerWins") : t(lang, "arcadeSecondPlayerWins") };

  return (
    <div>
      <p className="mb-3 flex items-center justify-center gap-2 text-center font-display text-base font-bold text-ink">
        {over
          ? t(lang, "arcadeDrawGame")
          : thinking
            ? t(lang, "arcadeComputerThinking")
            : mode === "ai"
              ? state.turn === 1 ? t(lang, "arcadeYourTurn") : t(lang, "arcadeOpponentTurn")
              : t(lang, "arcadeTurnOf", { name: state.turn === 1 ? t(lang, "arcadePlayer1") : t(lang, "arcadePlayer2") })}
        {thinking && <Loader2 className="h-4.5 w-4.5 animate-spin text-accent" />}
      </p>
      <MancalaBoard lang={lang} state={state} orientation={1}
        movable={over ? null : mode === "ai" ? (state.turn === 1 ? 1 : null) : state.turn}
        onPit={(pit) => play(pit, state)} lastPit={lastPit} />
      {!over && extraTurn && (
        <p className="mx-auto mt-3 max-w-[440px] rounded-xl bg-accentsoft px-3.5 py-2 text-center text-sm font-bold text-accent">
          {t(lang, "arcadeExtraTurn")}
        </p>
      )}
      <p className="mt-2.5 text-center text-sm text-dim">{t(lang, "arcadeMancalaHint")}</p>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        <button type="button" onClick={() => { setState(initialMancalaState()); setLastPit(null); setExtraTurn(false); setRound((r) => r + 1); }}
          className="flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {t(lang, "arcadeNewGame")}
        </button>
        <button type="button" onClick={onExit} className="flex min-h-10 items-center rounded-xl px-3 text-sm font-bold text-dim">
          {t(lang, "arcadeBackToArcade")}
        </button>
      </div>
      {banner && <ResultBanner title={banner.title} pointsLine={pointsLineText(lang, nf, awarded)} pointsBad={awarded !== null && awarded < 0} />}
    </div>
  );
}

function DotsLocal({ lang, mode, difficulty, token, onExit }: {
  lang: Lang;
  mode: "ai" | "local";
  difficulty: ArcadeDifficulty;
  token: string | null;
  onExit: () => void;
}) {
  const [state, setState] = useState<DotsState>(() => initialDotsState());
  const [lastEdge, setLastEdge] = useState<number | null>(null);
  const [extraTurn, setExtraTurn] = useState(false);
  const [round, setRound] = useState(0);
  const winner = dbWinner(state);
  const over = winner !== null;
  const nf = numFmt(lang);

  // The account holder is player 1 against the computer.
  const outcome: LocalOutcome | null = mode !== "ai" || !over
    ? null
    : winner === 0 ? "draw" : winner === 1 ? "win" : "loss";
  const awarded = useLocalMatchPoints({ token, game: "dots", mode, difficulty, outcome, round });

  const play = (edge: number, current: DotsState) => {
    const next = dbApplyMove(current, edge);
    if (!next) return;
    setExtraTurn(next.turn === current.turn && dbWinner(next) === null);
    setLastEdge(edge);
    setState(next);
  };

  useEffect(() => {
    if (mode !== "ai" || over || state.turn !== 2) return;
    const timer = window.setTimeout(() => {
      const edge = dbBestEdge(state, difficulty);
      if (edge !== null) play(edge, state);
    }, 420);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, mode, over]);

  const banner = !over ? null : winner === 0
    ? { title: t(lang, "arcadeDraw") }
    : mode === "ai"
      ? { title: winner === 1 ? t(lang, "arcadeYouWon") : t(lang, "arcadeYouLost") }
      : { title: winner === 1 ? t(lang, "arcadeFirstPlayerWins") : t(lang, "arcadeSecondPlayerWins") };

  return (
    <div>
      <p className="mb-3 flex items-center justify-center gap-2 text-center font-display text-base font-bold text-ink">
        <span className="h-4 w-4 rounded-md border border-black/15" style={{ background: over ? "var(--border)" : DB_PLAYER_COLOR[state.turn] }} />
        {over
          ? t(lang, "arcadeDrawGame")
          : mode === "ai"
            ? state.turn === 1 ? t(lang, "arcadeYourTurn") : t(lang, "arcadeOpponentTurn")
            : t(lang, "arcadeTurnOf", { name: state.turn === 1 ? t(lang, "arcadePlayer1") : t(lang, "arcadePlayer2") })}
      </p>
      <DotsScore lang={lang} state={state}
        p1Label={mode === "ai" ? t(lang, "arcadeYou") : t(lang, "arcadePlayer1")}
        p2Label={mode === "ai" ? t(lang, "arcadeComputer") : t(lang, "arcadePlayer2")} />
      <DotsBoard state={state} canPlay={!over && !(mode === "ai" && state.turn === 2)}
        onEdge={(edge) => play(edge, state)} lastEdge={lastEdge} />
      {!over && extraTurn && (
        <p className="mx-auto mt-3 max-w-[440px] rounded-xl bg-accentsoft px-3.5 py-2 text-center text-sm font-bold text-accent">
          {t(lang, "arcadeExtraTurn")}
        </p>
      )}
      <p className="mt-2.5 text-center text-sm text-dim">{t(lang, "arcadeDotsHint")}</p>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        <button type="button" onClick={() => { setState(initialDotsState()); setLastEdge(null); setExtraTurn(false); setRound((r) => r + 1); }}
          className="flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {t(lang, "arcadeNewGame")}
        </button>
        <button type="button" onClick={onExit} className="flex min-h-10 items-center rounded-xl px-3 text-sm font-bold text-dim">
          {t(lang, "arcadeBackToArcade")}
        </button>
      </div>
      {banner && <ResultBanner title={banner.title} pointsLine={pointsLineText(lang, nf, awarded)} pointsBad={awarded !== null && awarded < 0} />}
    </div>
  );
}

function BreakthroughLocal({ lang, mode, difficulty, token, onExit }: {
  lang: Lang;
  mode: "ai" | "local";
  difficulty: ArcadeDifficulty;
  token: string | null;
  onExit: () => void;
}) {
  const [state, setState] = useState<BreakthroughState>(() => initialBreakthroughState());
  const [resigned, setResigned] = useState<1 | 2 | null>(null);
  const [confirmResign, setConfirmResign] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [round, setRound] = useState(0);
  const ruleWinner = btWinner(state);
  const over = ruleWinner !== null || resigned !== null;
  const winner: 1 | 2 | null = resigned !== null ? (resigned === 1 ? 2 : 1) : ruleWinner;
  const nf = numFmt(lang);

  // The account holder plays the green pawns (player 1) vs the computer.
  const outcome: LocalOutcome | null = mode !== "ai" || !over || winner === null
    ? null
    : winner === 1 ? "win" : "loss";
  const awarded = useLocalMatchPoints({ token, game: "breakthrough", mode, difficulty, outcome, round });

  useEffect(() => {
    if (mode !== "ai" || over || state.turn !== 2) return;
    setThinking(true);
    const timer = window.setTimeout(() => {
      const encoded = aiBtMove(state, difficulty);
      setThinking(false);
      if (encoded) {
        const move = btFindMove(state, encoded);
        if (move) setState(btApplyMove(state, move));
      }
    }, 420);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, mode, over]);

  const banner = !over || winner === null ? null : mode === "ai"
    ? { title: winner === 1 ? t(lang, "arcadeYouWon") : t(lang, "arcadeYouLost") }
    : { title: winner === 1 ? t(lang, "arcadeFirstPlayerWins") : t(lang, "arcadeSecondPlayerWins") };

  return (
    <div>
      <p className="mb-3 flex items-center justify-center gap-2 text-center font-display text-base font-bold text-ink">
        <span className="h-4 w-4 rounded-full border border-black/20" style={{ background: over ? "var(--border)" : BT_COLORS[state.turn]!.disc }} />
        {over
          ? t(lang, "arcadeDrawGame")
          : thinking
            ? t(lang, "arcadeComputerThinking")
            : mode === "ai"
              ? state.turn === 1 ? t(lang, "arcadeYourTurn") : t(lang, "arcadeOpponentTurn")
              : t(lang, "arcadeTurnOf", { name: state.turn === 1 ? t(lang, "arcadePlayer1") : t(lang, "arcadePlayer2") })}
        {thinking && <Loader2 className="h-4.5 w-4.5 animate-spin text-accent" />}
      </p>
      <BreakthroughBoard state={state} orientation={1}
        movable={over ? null : mode === "ai" ? (state.turn === 1 ? 1 : null) : state.turn}
        onMove={(encoded) => {
          const move = btFindMove(state, encoded);
          if (move) setState(btApplyMove(state, move));
        }} />
      <div className="mx-auto mt-3 flex max-w-[480px] flex-wrap items-center justify-center gap-2">
        <button type="button" onClick={() => { setState(initialBreakthroughState()); setResigned(null); setConfirmResign(false); setRound((r) => r + 1); }}
          className="flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {t(lang, "arcadeNewGame")}
        </button>
        {!over && (
          confirmResign ? (
            <span className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
              {t(lang, "arcadeResignConfirm")}
              <button type="button" className="underline" onClick={() => { setResigned(mode === "ai" ? 1 : state.turn); setConfirmResign(false); }}>
                {t(lang, "arcadeResign")}
              </button>
              <button type="button" aria-label={t(lang, "duelCancel")} onClick={() => setConfirmResign(false)}><X className="h-4 w-4" /></button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirmResign(true)}
              className="flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-bold" style={{ color: "var(--bad)" }}>
              <Flag className="h-4 w-4" /> {t(lang, "arcadeResign")}
            </button>
          )
        )}
        <button type="button" onClick={onExit} className="flex min-h-10 items-center rounded-xl px-3 text-sm font-bold text-dim">
          {t(lang, "arcadeBackToArcade")}
        </button>
      </div>
      {banner && <ResultBanner title={banner.title} pointsLine={pointsLineText(lang, nf, awarded)} pointsBad={awarded !== null && awarded < 0} />}
    </div>
  );
}

function UltimateLocal({ lang, mode, difficulty, token, onExit }: {
  lang: Lang;
  mode: "ai" | "local";
  difficulty: ArcadeDifficulty;
  token: string | null;
  onExit: () => void;
}) {
  const [state, setState] = useState<UltimateState>(() => initialUltimateState());
  const [round, setRound] = useState(0);
  const winner = utWinner(state);
  const over = winner !== null;
  const nf = numFmt(lang);

  // The account holder plays X (player 1) against the computer.
  const outcome: LocalOutcome | null = mode !== "ai" || !over
    ? null
    : winner === 0 ? "draw" : winner === 1 ? "win" : "loss";
  const awarded = useLocalMatchPoints({ token, game: "ultimate", mode, difficulty, outcome, round });

  useEffect(() => {
    if (mode !== "ai" || over || state.turn !== 2) return;
    const timer = window.setTimeout(() => {
      const cell = aiUtCell(state, difficulty);
      if (cell !== null) {
        const next = utApply(state, cell);
        if (next) setState(next);
      }
    }, 420);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, mode, over]);

  const banner = !over ? null : winner === 0
    ? { title: t(lang, "arcadeDraw") }
    : mode === "ai"
      ? { title: winner === 1 ? t(lang, "arcadeYouWon") : t(lang, "arcadeYouLost") }
      : { title: winner === 1 ? t(lang, "arcadeFirstPlayerWins") : t(lang, "arcadeSecondPlayerWins") };

  return (
    <div>
      <p className="mb-3 text-center font-display text-base font-bold text-ink">
        {over
          ? t(lang, "arcadeDrawGame")
          : mode === "ai"
            ? state.turn === 1 ? t(lang, "arcadeYourTurn") : t(lang, "arcadeOpponentTurn")
            : t(lang, "arcadeTurnOf", { name: state.turn === 1 ? `${t(lang, "arcadePlayer1")} (X)` : `${t(lang, "arcadePlayer2")} (O)` })}
      </p>
      <UltimateBoard state={state} canPlay={!over && !(mode === "ai" && state.turn === 2)}
        onCell={(cell) => {
          const next = utApply(state, cell);
          if (next) setState(next);
        }} />
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <button type="button" onClick={() => { setState(initialUltimateState()); setRound((r) => r + 1); }}
          className="flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {t(lang, "arcadeNewGame")}
        </button>
        <button type="button" onClick={onExit} className="flex min-h-10 items-center rounded-xl px-3 text-sm font-bold text-dim">
          {t(lang, "arcadeBackToArcade")}
        </button>
      </div>
      {banner && <ResultBanner title={banner.title} pointsLine={pointsLineText(lang, nf, awarded)} pointsBad={awarded !== null && awarded < 0} />}
    </div>
  );
}

function QuoridorLocal({ lang, mode, difficulty, token, onExit }: {
  lang: Lang;
  mode: "ai" | "local";
  difficulty: ArcadeDifficulty;
  token: string | null;
  onExit: () => void;
}) {
  const [state, setState] = useState<QuoridorState>(() => initialQuoridorState());
  const [resigned, setResigned] = useState<1 | 2 | null>(null);
  const [confirmResign, setConfirmResign] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [round, setRound] = useState(0);
  const ruleWinner = qrWinner(state);
  const over = ruleWinner !== null || resigned !== null;
  const winner: 1 | 2 | null = resigned !== null ? (resigned === 1 ? 2 : 1) : ruleWinner;
  const nf = numFmt(lang);

  // The account holder plays the green pawn (player 1, bottom) vs the computer.
  const outcome: LocalOutcome | null = mode !== "ai" || !over || winner === null
    ? null
    : winner === 1 ? "win" : "loss";
  const awarded = useLocalMatchPoints({ token, game: "quoridor", mode, difficulty, outcome, round });

  useEffect(() => {
    if (mode !== "ai" || over || state.turn !== 2) return;
    setThinking(true);
    const timer = window.setTimeout(() => {
      const encoded = qrBestMove(state, difficulty);
      setThinking(false);
      if (encoded) {
        const next = qrApplyMove(state, encoded);
        if (next) setState(next);
      }
    }, 460);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, mode, over]);

  const banner = !over || winner === null ? null : mode === "ai"
    ? { title: winner === 1 ? t(lang, "arcadeYouWon") : t(lang, "arcadeYouLost") }
    : { title: winner === 1 ? t(lang, "arcadeFirstPlayerWins") : t(lang, "arcadeSecondPlayerWins") };

  return (
    <div>
      <p className="mb-3 flex items-center justify-center gap-2 text-center font-display text-base font-bold text-ink">
        <span className="h-4 w-4 rounded-full border border-black/20" style={{ background: over ? "var(--border)" : QR_PAWN[state.turn] }} />
        {over
          ? t(lang, "arcadeDrawGame")
          : thinking
            ? t(lang, "arcadeComputerThinking")
            : mode === "ai"
              ? state.turn === 1 ? t(lang, "arcadeYourTurn") : t(lang, "arcadeOpponentTurn")
              : t(lang, "arcadeTurnOf", { name: state.turn === 1 ? t(lang, "arcadePlayer1") : t(lang, "arcadePlayer2") })}
        {thinking && <Loader2 className="h-4.5 w-4.5 animate-spin text-accent" />}
      </p>
      <QuoridorWalls lang={lang} state={state}
        p1Label={mode === "ai" ? t(lang, "arcadeYou") : t(lang, "arcadePlayer1")}
        p2Label={mode === "ai" ? t(lang, "arcadeComputer") : t(lang, "arcadePlayer2")} />
      <QuoridorBoard state={state}
        movable={over ? null : mode === "ai" ? (state.turn === 1 ? 1 : null) : state.turn}
        onMove={(encoded) => {
          const next = qrApplyMove(state, encoded);
          if (next) setState(next);
        }} />
      <p className="mt-2.5 text-center text-sm text-dim">{t(lang, "arcadeQuoridorHint")}</p>
      <div className="mx-auto mt-3 flex max-w-[480px] flex-wrap items-center justify-center gap-2">
        <button type="button" onClick={() => { setState(initialQuoridorState()); setResigned(null); setConfirmResign(false); setRound((r) => r + 1); }}
          className="flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {t(lang, "arcadeNewGame")}
        </button>
        {!over && (
          confirmResign ? (
            <span className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
              {t(lang, "arcadeResignConfirm")}
              <button type="button" className="underline" onClick={() => { setResigned(mode === "ai" ? 1 : state.turn); setConfirmResign(false); }}>
                {t(lang, "arcadeResign")}
              </button>
              <button type="button" aria-label={t(lang, "duelCancel")} onClick={() => setConfirmResign(false)}><X className="h-4 w-4" /></button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirmResign(true)}
              className="flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-bold" style={{ color: "var(--bad)" }}>
              <Flag className="h-4 w-4" /> {t(lang, "arcadeResign")}
            </button>
          )
        )}
        <button type="button" onClick={onExit} className="flex min-h-10 items-center rounded-xl px-3 text-sm font-bold text-dim">
          {t(lang, "arcadeBackToArcade")}
        </button>
      </div>
      {banner && <ResultBanner title={banner.title} pointsLine={pointsLineText(lang, nf, awarded)} pointsBad={awarded !== null && awarded < 0} />}
    </div>
  );
}

function SnakesLocal({ lang, mode, difficulty, token, onExit }: {
  lang: Lang;
  mode: "ai" | "local";
  difficulty: ArcadeDifficulty;
  token: string | null;
  onExit: () => void;
}) {
  const [state, setState] = useState<SnakesState>(() => initialSnakesState());
  const [lastRoller, setLastRoller] = useState<1 | 2 | null>(null);
  const [round, setRound] = useState(0);
  const winner = slWinner(state);
  const over = winner !== null;
  const nf = numFmt(lang);
  const anim = useSnakesAnim(state);

  // The account holder is player 1 (green token) against the computer.
  const outcome: LocalOutcome | null = mode !== "ai" || !over
    ? null
    : winner === 1 ? "win" : "loss";
  const awarded = useLocalMatchPoints({ token, game: "snakes", mode, difficulty, outcome, round });

  const roll = (current: SnakesState) => {
    const next = slApplyRoll(current);
    if (!next) return;
    setLastRoller(current.turn);
    setState(next);
  };

  // The computer (player 2) rolls on its own turn — a rolled six keeps
  // the turn with it, so this effect simply fires again.
  useEffect(() => {
    if (mode !== "ai" || over || state.turn !== 2 || anim.busy) return;
    const timer = window.setTimeout(() => roll(state), 650);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, mode, over, anim.busy]);

  const banner = !over || anim.busy ? null : mode === "ai"
    ? { title: winner === 1 ? t(lang, "arcadeYouWon") : t(lang, "arcadeYouLost") }
    : { title: winner === 1 ? t(lang, "arcadeFirstPlayerWins") : t(lang, "arcadeSecondPlayerWins") };

  const turnName = state.turn === 1
    ? mode === "ai" ? t(lang, "arcadeYou") : t(lang, "arcadePlayer1")
    : mode === "ai" ? t(lang, "arcadeComputer") : t(lang, "arcadePlayer2");
  const rollerName = lastRoller === null ? null : lastRoller === 1
    ? mode === "ai" ? t(lang, "arcadeYou") : t(lang, "arcadePlayer1")
    : mode === "ai" ? t(lang, "arcadeComputer") : t(lang, "arcadePlayer2");

  return (
    <div>
      <p className="mb-3 flex items-center justify-center gap-2 text-center font-display text-base font-bold text-ink">
        <span className="h-4 w-4 rounded-full border border-black/20" style={{ background: over && !anim.busy ? "var(--border)" : SL_TOKEN[anim.busy && anim.mover ? anim.mover : state.turn] }} />
        {anim.event === "snake"
          ? (lang === "ar" ? "الثعبان بلعه ونزّله لتحت!" : "The snake swallowed them down!")
          : anim.event === "ladder"
            ? (lang === "ar" ? "طلع السلم لفوق!" : "Up the ladder!")
            : over && !anim.busy ? t(lang, "arcadeDrawGame") : t(lang, "arcadeTurnOf", { name: turnName })}
      </p>
      <SnakesBoard lang={lang} state={state} anim={anim} />
      <div className="mx-auto mt-4 flex max-w-[540px] items-center justify-center gap-3">
        {anim.dice > 0 && (
          <span className="flex items-center gap-2.5">
            <DiceFace value={anim.dice} rolling={anim.rolling} />
            {rollerName && <span className="text-sm font-bold text-dim">{rollerName}</span>}
          </span>
        )}
        {!over && !(mode === "ai" && state.turn === 2) && (
          <button type="button" disabled={anim.busy} onClick={() => roll(state)}
            className="flex min-h-12 items-center gap-2 rounded-2xl bg-accent px-5 font-display font-bold text-white disabled:opacity-50">
            <Dices className="h-5 w-5" /> {t(lang, "arcadeRollDice")}
          </button>
        )}
        {!over && mode === "ai" && state.turn === 2 && !anim.busy && (
          <span className="flex items-center gap-2 text-sm font-bold text-dim">
            <Loader2 className="h-4.5 w-4.5 animate-spin text-accent" /> {t(lang, "arcadeComputerThinking")}
          </span>
        )}
      </div>
      <p className="mt-2.5 text-center text-sm text-dim">{t(lang, "arcadeSnakesHint")}</p>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        <button type="button" onClick={() => { setState(initialSnakesState()); setLastRoller(null); setRound((r) => r + 1); }}
          className="flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {t(lang, "arcadeNewGame")}
        </button>
        <button type="button" onClick={onExit} className="flex min-h-10 items-center rounded-xl px-3 text-sm font-bold text-dim">
          {t(lang, "arcadeBackToArcade")}
        </button>
      </div>
      {banner && <ResultBanner title={banner.title} pointsLine={pointsLineText(lang, nf, awarded)} pointsBad={awarded !== null && awarded < 0} />}
    </div>
  );
}

/** Online snakes: same animated board; a roll arriving by poll replays
 *  (dice, hops, slide/climb) before the next roll is offered. */
function SnakesOnline({ lang, state, finished, myTurn, pending, onRoll }: {
  lang: Lang;
  state: SnakesState;
  finished: boolean;
  myTurn: boolean;
  pending: boolean;
  onRoll: () => void;
}) {
  const anim = useSnakesAnim(state);
  return (
    <>
      <SnakesBoard lang={lang} state={state} anim={anim} />
      {anim.event && (
        <p className="mt-2.5 text-center font-display text-base font-bold text-ink" aria-live="polite">
          {anim.event === "snake"
            ? (lang === "ar" ? "الثعبان بلعه ونزّله لتحت!" : "The snake swallowed them down!")
            : (lang === "ar" ? "طلع السلم لفوق!" : "Up the ladder!")}
        </p>
      )}
      <div className="mx-auto mt-4 flex max-w-[540px] items-center justify-center gap-3">
        {anim.dice > 0 && <DiceFace value={anim.dice} rolling={anim.rolling} />}
        {!finished && myTurn && (
          <button type="button" disabled={pending || anim.busy} onClick={onRoll}
            className="flex min-h-12 items-center gap-2 rounded-2xl bg-accent px-5 font-display font-bold text-white disabled:opacity-50">
            {pending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Dices className="h-5 w-5" />}
            {t(lang, "arcadeRollDice")}
          </button>
        )}
      </div>
    </>
  );
}

// ============================ online matches ============================

function OnlineWaiting({ lang, match, onCancel, leaving }: {
  lang: Lang;
  match: MatchState;
  onCancel: () => void;
  leaving: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const copyCode = () => {
    try {
      void navigator.clipboard.writeText(match.code).then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      });
    } catch { /* clipboard unavailable — the code is on screen */ }
  };
  const Meta = ARCADE_META[match.game];
  const isPublic = match.visibility === "public";
  return (
    <div className="pop-in flex flex-col items-center pt-2 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accentsoft text-accent">
        <Hourglass className="h-7 w-7 animate-pulse" />
      </span>
      <h3 className="mt-3 font-display text-lg font-bold">{t(lang, isPublic ? "arcadeSearching" : "arcadeWaitingFriend")}</h3>
      <p className="mt-1 text-sm text-dim">{t(lang, Meta.nameKey)}</p>
      <p className="mt-5 text-sm font-bold text-dim">{t(lang, "arcadeYourCode")}</p>
      <div className="mt-1.5 flex items-center gap-2">
        <span dir="ltr" className="rounded-2xl border-2 border-dashed border-accent bg-accentsoft px-5 py-3 font-display text-3xl font-black tracking-[0.25em] text-accent">
          {match.code}
        </span>
        <button type="button" onClick={copyCode} aria-label={t(lang, "arcadeYourCode")}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-accent">
          {copied ? <Check className="h-5 w-5" style={{ color: "var(--good)" }} /> : <Copy className="h-5 w-5" />}
        </button>
      </div>
      <p className="mt-4 max-w-sm text-sm leading-relaxed text-dim">{t(lang, isPublic ? "arcadeSearchingNote" : "arcadeShareCode")}</p>
      <button type="button" disabled={leaving} onClick={onCancel}
        className="mt-6 flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 font-bold text-dim disabled:opacity-50">
        {leaving ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <X className="h-4.5 w-4.5" />}
        {t(lang, "arcadeCancelMatch")}
      </button>
    </div>
  );
}

function MatchPlayers({ lang, match }: { lang: Lang; match: MatchState }) {
  const chip = (name: string, preset: string | null, isTurn: boolean, label: string) => (
    <div className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl border px-2.5 py-2"
      style={isTurn
        ? { background: "var(--accent-soft)", borderColor: "var(--accent)" }
        : { background: "var(--surface)", borderColor: "var(--border)" }}>
      <UserAvatar source={{ name, avatarPreset: preset, avatarUrl: null }} size={34} />
      <div className="min-w-0">
        <p className="truncate text-[11px] font-bold text-dim">{label}</p>
        <p className="truncate text-sm font-bold text-ink">{name}</p>
      </div>
      {isTurn && match.status === "active" && <span className="ms-auto h-2 w-2 shrink-0 animate-pulse rounded-full" style={{ background: "var(--accent)" }} />}
    </div>
  );
  return (
    <div className="mx-auto mb-3 flex max-w-[480px] items-stretch gap-2">
      {chip(match.me.name, match.me.avatarPreset, match.turn === "me", t(lang, "arcadeYou"))}
      {match.opponent
        ? chip(match.opponent.name, match.opponent.avatarPreset, match.turn === "opponent", t(lang, "duelOpponentLabel"))
        : chip("…", null, false, t(lang, "duelOpponentLabel"))}
    </div>
  );
}

function OnlineRoom({ lang, token, matchId, onDone }: {
  lang: Lang;
  token: string;
  matchId: number;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [confirmResign, setConfirmResign] = useState(false);
  const [moveError, setMoveError] = useState<string | null>(null);
  const [chessFlipped, setChessFlipped] = useState(false);

  const q = useQuery({
    queryKey: ["boardMatch", token, matchId],
    queryFn: () => api.getBoardMatch({ token, matchId }),
    refetchInterval: (query) => {
      const s = query.state.data?.match?.status;
      return s === "finished" || s === "cancelled" ? false : 2000;
    },
  });
  const match = q.data?.match ?? null;
  const nf = numFmt(lang);

  // A finished match has just awarded both players their points on the
  // server — refresh the points-bearing queries so progress and the
  // leaderboards move as soon as the player leaves this room.
  const finishedNow = match?.status === "finished";
  useEffect(() => {
    if (!finishedNow) return;
    void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    void queryClient.invalidateQueries({ queryKey: ["leaderboards"] });
    void queryClient.invalidateQueries({ queryKey: ["me"] });
    void queryClient.invalidateQueries({ queryKey: ["boardMatchHistory"] });
  }, [finishedNow, queryClient]);

  const leaveM = useMutation({
    mutationFn: async () => await api.leaveBoardMatch({ token, matchId }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["boardMatchHistory"] });
      onDone();
    },
    onError: () => onDone(),
  });

  const moveM = useMutation({
    mutationFn: async (move: string) => await api.submitBoardMove({ token, matchId, move }),
    onSuccess: (res) => {
      if (!res.ok) setMoveError(t(lang, "arcadeErrGeneric"));
      void queryClient.invalidateQueries({ queryKey: ["boardMatch", token, matchId] });
    },
    onError: () => setMoveError(t(lang, "arcadeErrGeneric")),
  });

  const submit = (move: string) => {
    setMoveError(null);
    moveM.mutate(move);
  };

  if (q.isPending || !match) {
    return <p className="py-10 text-center text-dim">{t(lang, "loadingQuestions")}</p>;
  }

  if (match.status === "cancelled") {
    return (
      <div className="py-6 text-center">
        <p className="text-dim">{t(lang, "arcadeErrGeneric")}</p>
        <button type="button" onClick={onDone} className="mt-4 rounded-xl bg-accent px-4 py-2.5 font-bold text-white">
          {t(lang, "arcadeBackToArcade")}
        </button>
      </div>
    );
  }

  if (match.status === "waiting") {
    return <OnlineWaiting lang={lang} match={match} onCancel={() => leaveM.mutate()} leaving={leaveM.isPending} />;
  }

  const finished = match.status === "finished";
  const myTurn = match.turn === "me" && !finished;

  // --- derive the position from the move list ---
  let chessState: ChessState | null = null;
  let chessLast: { from: number; to: number } | null = null;
  let c4Board: number[] | null = null;
  let c4Last: number | null = null;
  let xoBoard: number[] | null = null;
  let ckState: CheckersState | null = null;
  let otBoard: number[] | null = null;
  let otTurn: 1 | 2 = 1;
  let gmBoard: number[] | null = null;
  let gmLast: number | null = null;
  let mcState: MancalaState | null = null;
  let mcLast: number | null = null;
  let dbState: DotsState | null = null;
  let dbLast: number | null = null;
  let btState: BreakthroughState | null = null;
  let utState: UltimateState | null = null;
  let qrState: QuoridorState | null = null;
  let slState: SnakesState | null = null;
  if (match.game === "checkers") {
    ckState = ckReplay(match.moves) ?? initialCheckersState();
  } else if (match.game === "othello") {
    const s = otReplay(match.moves);
    otBoard = s?.board ?? initialOthelloBoard();
    otTurn = s?.turn ?? 1;
  } else if (match.game === "gomoku") {
    const b = initialGomokuBoard();
    match.moves.forEach((enc, i) => { b[Number(enc)] = i % 2 === 0 ? 1 : 2; });
    gmBoard = b;
    gmLast = match.moves.length > 0 ? Number(match.moves[match.moves.length - 1]) : null;
  } else if (match.game === "mancala") {
    mcState = mcReplay(match.moves) ?? initialMancalaState();
    mcLast = match.moves.length > 0 ? Number(match.moves[match.moves.length - 1]) : null;
  } else if (match.game === "dots") {
    dbState = dbReplay(match.moves) ?? initialDotsState();
    dbLast = match.moves.length > 0 ? Number(match.moves[match.moves.length - 1]) : null;
  } else if (match.game === "breakthrough") {
    btState = btReplay(match.moves) ?? initialBreakthroughState();
  } else if (match.game === "ultimate") {
    utState = utReplay(match.moves) ?? initialUltimateState();
  } else if (match.game === "quoridor") {
    qrState = qrReplay(match.moves) ?? initialQuoridorState();
  } else if (match.game === "snakes") {
    slState = slReplay(match.moves) ?? initialSnakesState();
  } else if (match.game === "chess") {
    chessState = chessReplay(match.moves) ?? initialChessState();
    if (match.moves.length > 0) {
      const before = chessReplay(match.moves.slice(0, -1));
      const mv = before ? chessFindMove(before, match.moves[match.moves.length - 1]!) : null;
      if (mv) chessLast = { from: mv.from, to: mv.to };
    }
  } else if (match.game === "connect4") {
    let b = initialC4Board();
    match.moves.forEach((enc, i) => {
      const next = c4Apply(b, Number(enc), i % 2 === 0 ? 1 : 2);
      if (next) {
        const idx = next.findIndex((v, j) => v !== (b[j] ?? 0));
        c4Last = idx >= 0 ? idx : c4Last;
        b = next;
      }
    });
    c4Board = b;
  } else {
    const b = new Array<number>(9).fill(0);
    match.moves.forEach((enc, i) => { b[Number(enc)] = i % 2 === 0 ? 1 : 2; });
    xoBoard = b;
  }

  const resultTitle = !finished
    ? null
    : match.winner === "draw"
      ? t(lang, "arcadeDraw")
      : match.winner === "me"
        ? t(lang, "arcadeYouWon")
        : t(lang, "arcadeYouLost");

  const chessOrientation: ChessColor = chessFlipped
    ? match.isHost ? "b" : "w"
    : match.isHost ? "w" : "b";

  return (
    <div>
      <MatchPlayers lang={lang} match={match} />
      {!finished && (
        <p className="mb-2 text-center font-display text-base font-bold text-ink">
          {myTurn ? t(lang, "arcadeYourTurn") : t(lang, "arcadeOpponentTurn")}
          {match.game === "chess" && chessState && chessStatus(chessState).inCheck && (
            <span className="ms-2 rounded-full px-2.5 py-0.5 text-xs font-black text-white" style={{ background: "var(--bad)" }}>{t(lang, "arcadeCheck")}</span>
          )}
        </p>
      )}
      {match.game === "chess" && chessState && (
        <>
          <ChessCapturedRow state={chessState} orientation={chessOrientation} lang={lang} />
          <ChessBoard
            lang={lang}
            state={chessState}
            orientation={chessOrientation}
            movable={myTurn ? (match.isHost ? "w" : "b") : null}
            onMove={submit}
            lastMove={chessLast}
          />
        </>
      )}
      {match.game === "connect4" && c4Board && (
        <Connect4Board board={c4Board} canPlay={myTurn} onColumn={(col) => submit(String(col))} lastIdx={c4Last} />
      )}
      {match.game === "tictactoe" && xoBoard && (
        <XoBoard board={xoBoard} canPlay={myTurn} onCell={(cell) => submit(String(cell))} />
      )}
      {match.game === "checkers" && ckState && (
        <CheckersBoard state={ckState} orientation={match.isHost ? 1 : 2}
          movable={myTurn ? (match.isHost ? 1 : 2) : null}
          onMove={submit} />
      )}
      {match.game === "othello" && otBoard && (
        <>
          <OthelloScore lang={lang} board={otBoard}
            p1Label={match.isHost ? match.me.name : (match.opponent?.name ?? "")}
            p2Label={match.isHost ? (match.opponent?.name ?? "") : match.me.name} />
          <OthelloBoard board={otBoard} turn={otTurn}
            movable={myTurn ? (match.isHost ? 1 : 2) : null}
            onCell={(cell) => submit(String(cell))} />
          {myTurn && otLegalMoves(otBoard, match.isHost ? 1 : 2).length === 0 && (
            <div className="mx-auto mt-3 max-w-[440px] text-center">
              <p className="text-sm font-bold text-dim">{t(lang, "arcadeNoMovesPass")}</p>
              <button type="button" disabled={moveM.isPending} onClick={() => submit("pass")}
                className="mt-2 min-h-11 rounded-xl bg-accent px-5 font-display font-bold text-white disabled:opacity-50">
                {t(lang, "arcadePassBtn")}
              </button>
            </div>
          )}
        </>
      )}
      {match.game === "gomoku" && gmBoard && (
        <GomokuBoard board={gmBoard} canPlay={myTurn} onCell={(cell) => submit(String(cell))} lastIdx={gmLast} />
      )}
      {match.game === "mancala" && mcState && (
        <MancalaBoard lang={lang} state={mcState} orientation={match.isHost ? 1 : 2}
          movable={myTurn ? (match.isHost ? 1 : 2) : null}
          onPit={(pit) => submit(String(pit))} lastPit={mcLast} />
      )}
      {match.game === "dots" && dbState && (
        <>
          <DotsScore lang={lang} state={dbState}
            p1Label={match.isHost ? match.me.name : (match.opponent?.name ?? "")}
            p2Label={match.isHost ? (match.opponent?.name ?? "") : match.me.name} />
          <DotsBoard state={dbState} canPlay={myTurn} onEdge={(edge) => submit(String(edge))} lastEdge={dbLast} />
        </>
      )}
      {match.game === "breakthrough" && btState && (
        <BreakthroughBoard state={btState} orientation={match.isHost ? 1 : 2}
          movable={myTurn ? (match.isHost ? 1 : 2) : null}
          onMove={submit} />
      )}
      {match.game === "ultimate" && utState && (
        <UltimateBoard state={utState} canPlay={myTurn} onCell={(cell) => submit(String(cell))} />
      )}
      {match.game === "quoridor" && qrState && (
        <>
          <QuoridorWalls lang={lang} state={qrState}
            p1Label={match.isHost ? match.me.name : (match.opponent?.name ?? "")}
            p2Label={match.isHost ? (match.opponent?.name ?? "") : match.me.name} />
          <QuoridorBoard state={qrState}
            movable={myTurn ? (match.isHost ? 1 : 2) : null}
            onMove={submit} />
          {myTurn && (
            <p className="mt-2.5 text-center text-sm text-dim">{t(lang, "arcadeQuoridorHint")}</p>
          )}
        </>
      )}
      {match.game === "snakes" && slState && (
        <SnakesOnline lang={lang} state={slState} finished={finished} myTurn={myTurn}
          pending={moveM.isPending} onRoll={() => submit("roll")} />
      )}
      {moveError && (
        <p className="mx-auto mt-3 max-w-[480px] rounded-xl px-3.5 py-2.5 text-center text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">
          {moveError}
        </p>
      )}
      {match.game === "chess" && <MoveList notations={chessNotations(match.moves)} />}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {match.game === "chess" && (
          <button type="button" onClick={() => setChessFlipped((f) => !f)}
            className="flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-bold text-ink">
            <ArrowUpDown className="h-4 w-4" /> {t(lang, "arcadeFlipBoard")}
          </button>
        )}
        {!finished && (
          confirmResign ? (
            <span className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
              {t(lang, "arcadeResignConfirm")}
              <button type="button" className="underline" onClick={() => leaveM.mutate()}>{t(lang, "arcadeResign")}</button>
              <button type="button" aria-label={t(lang, "duelCancel")} onClick={() => setConfirmResign(false)}><X className="h-4 w-4" /></button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirmResign(true)}
              className="flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm font-bold" style={{ color: "var(--bad)" }}>
              <Flag className="h-4 w-4" /> {t(lang, "arcadeResign")}
            </button>
          )
        )}
        <button type="button" onClick={() => { void queryClient.invalidateQueries({ queryKey: ["boardMatchHistory"] }); onDone(); }}
          className="flex min-h-10 items-center rounded-xl px-3 text-sm font-bold text-dim">
          {t(lang, "arcadeBackToArcade")}
        </button>
      </div>
      {finished && resultTitle && (
        <ResultBanner title={resultTitle}
          subtitle={match.vsFriend ? t(lang, "friendMatchNoPoints") : undefined}
          pointsLine={pointsLineText(lang, nf, match.myPoints)}
          pointsBad={match.myPoints !== null && match.myPoints < 0} />
      )}
    </div>
  );
}

// ============================ lobby + home ============================

type ArcadeView =
  | { kind: "home" }
  | { kind: "lobby"; game: BoardGameKind }
  | { kind: "play"; game: BoardGameKind; mode: "ai" | "local"; difficulty: ArcadeDifficulty }
  | { kind: "room"; matchId: number };

export function ArcadeHome({ lang, token, user, initialGame, initialMatchId, onBack }: {
  lang: Lang;
  token: string | null;
  user: MeUser | null;
  initialGame?: BoardGameKind;
  /** Opens straight into this online match's room (friend-challenge deep link). */
  initialMatchId?: number;
  onBack: () => void;
}) {
  const queryClient = useQueryClient();
  const [view, setView] = useState<ArcadeView>(
    initialMatchId
      ? { kind: "room", matchId: initialMatchId }
      : initialGame
        ? { kind: "lobby", game: initialGame }
        : { kind: "home" },
  );
  const [difficulty, setDifficulty] = useState<ArcadeDifficulty>("normal");
  const [joinCode, setJoinCode] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);
  const nf = numFmt(lang);
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  const historyQ = useQuery({
    queryKey: ["boardMatchHistory", token],
    queryFn: () => api.getBoardMatchHistory({ token: token ?? undefined }),
    enabled: token !== null && view.kind === "home",
  });

  const createM = useMutation({
    mutationFn: async (game: BoardGameKind) => await api.createBoardMatch({ token: token ?? "", game }),
    onSuccess: (res) => {
      if (res.ok && res.matchId !== null) setView({ kind: "room", matchId: res.matchId });
      else setJoinError(matchErrText(lang, res.error));
    },
    onError: () => setJoinError(t(lang, "arcadeErrGeneric")),
  });

  const joinM = useMutation({
    mutationFn: async (code: string) => await api.joinBoardMatch({ token: token ?? "", code }),
    onSuccess: (res) => {
      if (res.ok && res.matchId !== null) {
        setJoinError(null);
        setView({ kind: "room", matchId: res.matchId });
      } else {
        setJoinError(matchErrText(lang, res.error));
      }
    },
    onError: () => setJoinError(t(lang, "arcadeErrGeneric")),
  });

  // Open challenges across the platform (public waiting matches).
  const openQ = useQuery({
    queryKey: ["openMatches", token],
    queryFn: () => api.listOpenMatches({ token: token ?? undefined }),
    enabled: token !== null && (view.kind === "lobby" || view.kind === "home"),
    refetchInterval: 6000,
  });

  const quickM = useMutation({
    mutationFn: async (game: BoardGameKind) => await api.quickBoardMatch({ token: token ?? "", game }),
    onSuccess: (res) => {
      if (res.ok && res.matchId !== null) {
        setJoinError(null);
        setView({ kind: "room", matchId: res.matchId });
      } else {
        setJoinError(matchErrText(lang, res.error));
      }
    },
    onError: () => setJoinError(t(lang, "arcadeErrGeneric")),
  });

  const joinOpenM = useMutation({
    mutationFn: async (matchId: number) => await api.joinOpenMatch({ token: token ?? "", matchId }),
    onSuccess: (res) => {
      if (res.ok && res.matchId !== null) {
        setJoinError(null);
        void queryClient.invalidateQueries({ queryKey: ["openMatches"] });
        setView({ kind: "room", matchId: res.matchId });
      } else {
        setJoinError(matchErrText(lang, res.error));
        void queryClient.invalidateQueries({ queryKey: ["openMatches"] });
      }
    },
    onError: () => setJoinError(t(lang, "arcadeErrGeneric")),
  });

  const openRow = (e: OpenEntry, showGame: boolean) => {
    const Meta = ARCADE_META[e.game];
    return (
      <div key={e.id} className="flex items-center gap-3 rounded-2xl border border-line bg-bg px-3.5 py-2.5">
        <UserAvatar source={{ name: e.hostName, avatarPreset: e.hostAvatarPreset, avatarUrl: null }} size={38} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-ink">{e.hostName}</p>
          <p className="truncate text-xs text-dim">
            {showGame ? `${t(lang, Meta.nameKey)} · ` : ""}
            {e.hostStage === "prim" || e.hostStage === "prep" || e.hostStage === "sec"
              ? stageName(e.hostStage as StageId, lang)
              : ""}
          </p>
        </div>
        {e.isMine ? (
          <button type="button" onClick={() => setView({ kind: "room", matchId: e.id })}
            className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-accentsoft px-3 text-sm font-bold text-accent">
            <Hourglass className="h-4 w-4" /> {t(lang, "arcadeYourChallenge")}
          </button>
        ) : (
          <button type="button" disabled={joinOpenM.isPending}
            onClick={() => joinOpenM.mutate(e.id)}
            className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-accent px-3.5 font-display text-sm font-bold text-white disabled:opacity-50">
            <Swords className="h-4 w-4" /> {t(lang, "arcadeChallengeBtn")}
          </button>
        )}
      </div>
    );
  };

  const header = (title: string, back: () => void) => (
    <div className="mb-3 flex items-center gap-2">
      <button type="button" onClick={back} aria-label={t(lang, "back")}
        className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
        <BackIcon className="h-5 w-5" />
      </button>
      <h2 className="flex items-center gap-2 font-display text-lg font-bold">
        <Crown className="h-5 w-5 text-accent" /> {title}
      </h2>
    </div>
  );

  if (view.kind === "room") {
    return (
      <div>
        {header(t(lang, "arcadeTitle"), () => {
          void queryClient.invalidateQueries({ queryKey: ["boardMatchHistory"] });
          setView({ kind: "home" });
        })}
        <OnlineRoom lang={lang} token={token ?? ""} matchId={view.matchId}
          onDone={() => {
            void queryClient.invalidateQueries({ queryKey: ["boardMatchHistory"] });
            setView({ kind: "home" });
          }} />
      </div>
    );
  }

  if (view.kind === "play") {
    const title = t(lang, ARCADE_META[view.game].nameKey);
    return (
      <div>
        {header(title, () => setView({ kind: "lobby", game: view.game }))}
        {view.game === "chess" && <ChessLocal lang={lang} mode={view.mode} difficulty={view.difficulty} token={token} onExit={() => setView({ kind: "lobby", game: view.game })} />}
        {view.game === "checkers" && <CheckersLocal lang={lang} mode={view.mode} difficulty={view.difficulty} token={token} onExit={() => setView({ kind: "lobby", game: view.game })} />}
        {view.game === "connect4" && <Connect4Local lang={lang} mode={view.mode} difficulty={view.difficulty} token={token} onExit={() => setView({ kind: "lobby", game: view.game })} />}
        {view.game === "othello" && <OthelloLocal lang={lang} mode={view.mode} difficulty={view.difficulty} token={token} onExit={() => setView({ kind: "lobby", game: view.game })} />}
        {view.game === "tictactoe" && <XoLocal lang={lang} mode={view.mode} difficulty={view.difficulty} token={token} onExit={() => setView({ kind: "lobby", game: view.game })} />}
        {view.game === "gomoku" && <GomokuLocal lang={lang} mode={view.mode} difficulty={view.difficulty} token={token} onExit={() => setView({ kind: "lobby", game: view.game })} />}
        {view.game === "mancala" && <MancalaLocal lang={lang} mode={view.mode} difficulty={view.difficulty} token={token} onExit={() => setView({ kind: "lobby", game: view.game })} />}
        {view.game === "dots" && <DotsLocal lang={lang} mode={view.mode} difficulty={view.difficulty} token={token} onExit={() => setView({ kind: "lobby", game: view.game })} />}
        {view.game === "breakthrough" && <BreakthroughLocal lang={lang} mode={view.mode} difficulty={view.difficulty} token={token} onExit={() => setView({ kind: "lobby", game: view.game })} />}
        {view.game === "ultimate" && <UltimateLocal lang={lang} mode={view.mode} difficulty={view.difficulty} token={token} onExit={() => setView({ kind: "lobby", game: view.game })} />}
        {view.game === "quoridor" && <QuoridorLocal lang={lang} mode={view.mode} difficulty={view.difficulty} token={token} onExit={() => setView({ kind: "lobby", game: view.game })} />}
        {view.game === "snakes" && <SnakesLocal lang={lang} mode={view.mode} difficulty={view.difficulty} token={token} onExit={() => setView({ kind: "lobby", game: view.game })} />}
      </div>
    );
  }

  if (view.kind === "lobby") {
    const game = view.game;
    const Meta = ARCADE_META[game];
    return (
      <div>
        {header(t(lang, Meta.nameKey), () => setView({ kind: "home" }))}
        <p className="mb-4 text-sm leading-relaxed text-dim">{t(lang, Meta.descKey)}</p>

        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={t(lang, "arcadeVsComputer")}>
          <h3 className="flex items-center gap-2 font-display text-base font-bold">
            <Bot className="h-5 w-5 text-accent" /> {t(lang, "arcadeVsComputer")}
          </h3>
          <p className="mb-2 mt-3 text-sm font-bold text-dim">{t(lang, "arcadeDifficulty")}</p>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t(lang, "arcadeDifficulty")}>
            {(["easy", "normal", "hard"] as ArcadeDifficulty[]).map((d) => (
              <button key={d} type="button" role="radio" aria-checked={difficulty === d}
                onClick={() => setDifficulty(d)}
                className="min-h-11 rounded-xl border-2 px-2 font-display font-bold"
                style={difficulty === d
                  ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--text)" }
                  : { borderColor: "var(--border)", color: "var(--dim)" }}>
                {t(lang, d === "easy" ? "arcadeDiffEasy" : d === "normal" ? "arcadeDiffNormal" : "arcadeDiffHard")}
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs leading-relaxed text-dim">{t(lang, "arcadePointsRuleDiff")}</p>
          <button type="button" onClick={() => setView({ kind: "play", game, mode: "ai", difficulty })}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Play className="h-5 w-5" /> {t(lang, "arcadeStartGame")}
          </button>
          <button type="button" onClick={() => setView({ kind: "play", game, mode: "local", difficulty })}
            className="mt-2.5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-bg px-4 font-display font-bold text-ink">
            <Smartphone className="h-5 w-5 text-accent" /> {t(lang, "arcadeLocal")}
          </button>
        </section>

        <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={t(lang, "arcadeVsFriend")}>
          <h3 className="flex items-center gap-2 font-display text-base font-bold">
            <Globe className="h-5 w-5 text-accent" /> {t(lang, "arcadeVsFriend")}
            <span className="ms-auto flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold text-white" style={{ background: "var(--bad)" }}>
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> {t(lang, "duelLiveBadge")}
            </span>
          </h3>
          {!token || !user ? (
            <p className="mt-3 rounded-2xl border border-dashed border-line p-4 text-center text-sm leading-relaxed text-dim">
              {t(lang, "arcadeNeedAccount")}
            </p>
          ) : (
            <>
              <button type="button" disabled={quickM.isPending}
                onClick={() => quickM.mutate(game)}
                className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white disabled:opacity-50">
                {quickM.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Zap className="h-5 w-5" />}
                {t(lang, "arcadeQuickMatch")}
              </button>
              <p className="mt-2 text-xs leading-relaxed text-dim">{t(lang, "arcadeQuickMatchDesc")}</p>
              {joinError && (
                <p className="mt-2.5 rounded-xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">
                  {joinError}
                </p>
              )}

              <h4 className="mb-2 mt-5 flex items-center gap-2 font-display text-sm font-bold text-ink">
                <Swords className="h-4.5 w-4.5 text-accent" /> {t(lang, "arcadeOpenChallenges")}
              </h4>
              {(() => {
                const entries = (openQ.data?.entries ?? []).filter((e) => e.game === game);
                if (openQ.isPending) return <p className="py-2 text-center text-sm text-dim">{t(lang, "loadingQuestions")}</p>;
                if (entries.length === 0) {
                  return (
                    <p className="rounded-2xl border border-dashed border-line p-3.5 text-center text-sm leading-relaxed text-dim">
                      {t(lang, "arcadeOpenEmpty")}
                    </p>
                  );
                }
                return <div className="flex flex-col gap-2">{entries.map((e) => openRow(e, false))}</div>;
              })()}

              <div className="mt-5 flex items-center gap-3" aria-hidden="true">
                <span className="h-px flex-1" style={{ background: "var(--border)" }} />
                <span className="text-xs font-bold text-dim">{t(lang, "arcadeOrFriend")}</span>
                <span className="h-px flex-1" style={{ background: "var(--border)" }} />
              </div>
              <button type="button" disabled={createM.isPending}
                onClick={() => createM.mutate(game)}
                className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-accent px-4 font-display font-bold text-accent disabled:opacity-50">
                {createM.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus className="h-5 w-5" />}
                {t(lang, "arcadeCreateMatch")}
              </button>
              <label htmlFor="arcade-code" className="mb-1.5 mt-4 block text-sm font-bold text-dim">
                {t(lang, "arcadeEnterCode")}
              </label>
              <input
                {...FIELDS.joinBoardMatch.code}
                id="arcade-code"
                type="text"
                value={joinCode}
                onChange={(e) => { setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6)); setJoinError(null); }}
                placeholder="ABC123"
                autoComplete="off"
                dir="ltr"
                className="w-full rounded-xl border border-line bg-bg px-3.5 py-3 text-center font-display text-xl font-black uppercase tracking-[0.3em] text-ink outline-none"
              />
              <button type="button" disabled={joinCode.trim().length < 4 || joinM.isPending}
                onClick={() => joinM.mutate(joinCode.trim())}
                className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-accent px-4 font-display font-bold text-accent disabled:opacity-50">
                {joinM.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <LogIn className="h-5 w-5" />}
                {t(lang, "arcadeJoinBtn")}
              </button>
            </>
          )}
          <p className="mt-3 text-xs leading-relaxed text-dim">{t(lang, "arcadePointsRuleOnline")}</p>
        </section>
      </div>
    );
  }

  // ---- home ----
  return (
    <div>
      {header(t(lang, "arcadeTitle"), onBack)}
      <p className="mb-4 text-sm leading-relaxed text-dim">{t(lang, "arcadeDesc")}</p>

      {historyQ.data?.openMatchId !== null && historyQ.data?.openMatchId !== undefined && (
        <button type="button" onClick={() => setView({ kind: "room", matchId: historyQ.data!.openMatchId! })}
          className="mb-4 flex w-full items-center gap-3 rounded-3xl border-2 p-4 text-start shadow-sm transition active:scale-[0.99]"
          style={{ borderColor: "var(--bad)", background: "var(--bad-soft)" }}>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface" style={{ color: "var(--bad)" }}>
            <Crown className="h-5.5 w-5.5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display font-bold text-ink">
              {t(lang, "arcadeOpenTitle")} — {historyQ.data.openMatchGame ? t(lang, ARCADE_META[historyQ.data.openMatchGame].nameKey) : ""}
            </span>
            <span className="block text-sm font-bold" style={{ color: "var(--bad)" }}>{t(lang, "arcadeResume")}</span>
          </span>
        </button>
      )}

      {token && user && openQ.data && openQ.data.entries.length > 0 && (
        <section className="mb-4" aria-label={t(lang, "arcadeOpenChallenges")}>
          <h3 className="mb-2.5 flex items-center gap-2 font-display text-base font-bold">
            <Swords className="h-5 w-5 text-accent" /> {t(lang, "arcadeOpenChallenges")}
            <span className="flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: "var(--bad)" }}>
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> {t(lang, "duelLiveBadge")}
            </span>
          </h3>
          <div className="flex flex-col gap-2">
            {openQ.data.entries.slice(0, 6).map((e) => openRow(e, true))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-2.5">
        {ARCADE_ORDER.map((g) => {
          const Meta = ARCADE_META[g];
          return (
            <button key={g} type="button" onClick={() => setView({ kind: "lobby", game: g })}
              className="flex items-start gap-3 rounded-3xl border border-line bg-surface p-4 text-start shadow-sm transition active:scale-[0.99]">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white" style={{ background: "var(--accent)" }}>
                <Meta.icon className="h-6 w-6" />
              </span>
              <span className="min-w-0">
                <span className="block font-display text-lg font-bold text-ink">{t(lang, Meta.nameKey)}</span>
                <span className="mt-0.5 block text-sm leading-relaxed text-dim">{t(lang, Meta.descKey)}</span>
                <span className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-bold text-dim">
                  <span className="flex items-center gap-1 rounded-full bg-accentsoft px-2 py-0.5 text-accent"><Bot className="h-3 w-3" /> {t(lang, "arcadeVsComputer")}</span>
                  <span className="flex items-center gap-1 rounded-full bg-accentsoft px-2 py-0.5 text-accent"><Globe className="h-3 w-3" /> {t(lang, "arcadeVsFriend")}</span>
                  <span className="flex items-center gap-1 rounded-full bg-accentsoft px-2 py-0.5 text-accent"><Users className="h-3 w-3" /> {t(lang, "arcadeLocal")}</span>
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {token && user && (
        <section className="mt-5" aria-label={t(lang, "arcadeHistoryTitle")}>
          <h3 className="mb-2.5 flex items-center gap-2 font-display text-base font-bold">
            <History className="h-5 w-5 text-accent" /> {t(lang, "arcadeHistoryTitle")}
            {historyQ.data && historyQ.data.wins > 0 && (
              <span className="ms-auto flex items-center gap-1 rounded-full bg-goldsoft px-2.5 py-1 text-xs font-black" style={{ color: "var(--gold)" }}>
                <Trophy className="h-3.5 w-3.5" /> {t(lang, "arcadeWins")}: {nf.format(historyQ.data.wins)}
              </span>
            )}
          </h3>
          {historyQ.isPending && <p className="py-3 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
          {historyQ.data && historyQ.data.matches.length === 0 && (
            <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
              {t(lang, "arcadeHistoryEmpty")}
            </p>
          )}
          <div className="flex flex-col gap-2">
            {historyQ.data?.matches.map((m) => {
              const Meta = ARCADE_META[m.game];
              return (
                <div key={m.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 py-2.5 shadow-sm">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accentsoft text-accent">
                    <Meta.icon className="h-4.5 w-4.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-ink">{t(lang, Meta.nameKey)} · {m.opponentName}</p>
                    <p className="text-xs text-dim">{m.finishedAt ? m.finishedAt.slice(0, 10) : ""}</p>
                  </div>
                  <span className="shrink-0 rounded-full px-2.5 py-1 text-xs font-black"
                    style={m.result === "win"
                      ? { background: "var(--good-soft)", color: "var(--good)" }
                      : m.result === "loss"
                        ? { background: "var(--bad-soft)", color: "var(--bad)" }
                        : { background: "var(--surface-2)", color: "var(--dim)" }}>
                    {m.result === "win" ? t(lang, "duelWinShort") : m.result === "loss" ? t(lang, "duelLossShort") : t(lang, "duelDrawShort")}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
