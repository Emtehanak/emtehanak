// ألعاب لوحية حقيقية — real board games (chess, Connect Four, tic-tac-toe,
// checkers, Othello, Gomoku, Mancala, Dots & Boxes, Breakthrough,
// Ultimate Tic-Tac-Toe, Quoridor, Snakes & Ladders).
//
// Pure game logic with no platform dependencies, shared by:
//   - the server actions, which validate every online-match move against
//     the position replayed from the match's stored move list, and
//   - the client, which renders the boards, computes legal moves for the
//     player, and runs the computer opponent (alpha-beta search) for the
//     vs-computer mode at three difficulty levels.
//
// Online matches store only the move list (strings). Replaying the list
// through `applyMove` rebuilds the exact position on either side, so the
// two can never drift apart.
//
// Move encodings:
//   chess     — "e2e4", promotion "e7e8q" (from-square, to-square, promo)
//   connect4  — the column as a string, "0".."6" (the disc drops itself)
//   tictactoe — the cell as a string, "0".."8" (row-major, top-left first)
//   checkers  — the full path of one move as square indices joined by
//               "-": "42-35" for a step, "42-28-14" for a jump chain
//               (indices follow the chess layout: 0 = a8 … 63 = h1)
//   othello   — the cell as a string, "0".."63", or "pass" when the side
//               to move has no legal placement
//   gomoku    — the cell as a string, "0".."80" on the 9×9 board
//   mancala   — the pit as a string, "0".."5" for player 1's pits or
//               "7".."12" for player 2's pits (absolute pit indices)
//   dots      — the edge as a string, "0".."39" (0..19 horizontal edges,
//               20..39 vertical edges of the 4×4 boxes grid)
//   breakthrough — one pawn step as square indices "from-to" (same
//               0 = a8 … 63 = h1 layout as chess/checkers)
//   ultimate  — the cell as a string, "0".."80" (mini-board × 9 + cell)
//   quoridor  — a pawn move "m<cell 0..80>", or a wall "h<idx 0..63>" /
//               "v<idx 0..63>" (wall anchors on the 8×8 anchor grid)
//   snakes    — the literal string "roll": the dice value is a pure
//               deterministic function of the replayed state, so the
//               server and both clients always agree on the roll and a
//               client cannot choose its own dice.
//
// In every game the match host moves first: white in chess, the first
// disc colour in Connect Four, X in tic-tac-toe, the red pieces in
// checkers, the black discs in Othello, the black stones in Gomoku,
// player 1's pits in Mancala, the first line in Dots & Boxes. Mancala
// and Dots & Boxes can grant the mover another turn (last stone in the
// store / a completed box), so their side to move comes from the
// replayed state — see `boardSideToMove` — not from the move count.

export type BoardGameKind = "chess" | "connect4" | "tictactoe" | "checkers" | "othello" | "gomoku" | "mancala" | "dots" | "breakthrough" | "ultimate" | "quoridor" | "snakes";

// ================================ chess ================================

export type ChessColor = "w" | "b";
export type ChessPieceType = "p" | "n" | "b" | "r" | "q" | "k";

export interface ChessState {
  /** 64 cells, index 0 = a8 … 63 = h1. A cell is "" or color+type ("wp"). */
  board: string[];
  turn: ChessColor;
  /** Subset of "KQkq" — castling rights still available. */
  castling: string;
  /** En-passant target square index, or -1. */
  ep: number;
  /** Halfmove clock (for the fifty-move draw). */
  half: number;
  full: number;
}

export interface ChessMove {
  from: number;
  to: number;
  promo: ChessPieceType | null;
  capture: boolean;
  epCapture: boolean;
  doublePush: boolean;
  castle: "K" | "Q" | null;
}

const FILES = "abcdefgh";

export function chessSquareName(idx: number): string {
  const row = Math.floor(idx / 8);
  const col = idx % 8;
  return `${FILES[col] ?? "a"}${8 - row}`;
}

export function chessSquareIndex(name: string): number {
  const col = FILES.indexOf(name[0] ?? "a");
  const rank = Number(name[1] ?? "8");
  return (8 - rank) * 8 + col;
}

export function initialChessState(): ChessState {
  const board = new Array<string>(64).fill("");
  const back: ChessPieceType[] = ["r", "n", "b", "q", "k", "b", "n", "r"];
  for (let c = 0; c < 8; c++) {
    board[c] = `b${back[c]!}`;
    board[8 + c] = "bp";
    board[48 + c] = "wp";
    board[56 + c] = `w${back[c]!}`;
  }
  return { board, turn: "w", castling: "KQkq", ep: -1, half: 0, full: 1 };
}

function pieceAt(state: ChessState, idx: number): string {
  return state.board[idx] ?? "";
}

function kingIndex(state: ChessState, color: ChessColor): number {
  const target = `${color}k`;
  for (let i = 0; i < 64; i++) if (state.board[i] === target) return i;
  return -1;
}

/** Is `idx` attacked by any piece of color `by`? */
export function chessSquareAttacked(state: ChessState, idx: number, by: ChessColor): boolean {
  const row = Math.floor(idx / 8);
  const col = idx % 8;
  const board = state.board;
  // Pawns: a white pawn attacks from one row below (row+1), black from row-1.
  const pawnRow = by === "w" ? row + 1 : row - 1;
  if (pawnRow >= 0 && pawnRow < 8) {
    for (const dc of [-1, 1]) {
      const c = col + dc;
      if (c >= 0 && c < 8 && board[pawnRow * 8 + c] === `${by}p`) return true;
    }
  }
  // Knights.
  for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]] as const) {
    const r = row + dr;
    const c = col + dc;
    if (r >= 0 && r < 8 && c >= 0 && c < 8 && board[r * 8 + c] === `${by}n`) return true;
  }
  // King.
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && r < 8 && c >= 0 && c < 8 && board[r * 8 + c] === `${by}k`) return true;
    }
  }
  // Sliders: bishops/queens on diagonals, rooks/queens on lines.
  const ray = (dirs: readonly (readonly [number, number])[], types: string): boolean => {
    for (const [dr, dc] of dirs) {
      let r = row + dr;
      let c = col + dc;
      while (r >= 0 && r < 8 && c >= 0 && c < 8) {
        const p = board[r * 8 + c] ?? "";
        if (p !== "") {
          if (p[0] === by && types.includes(p[1] ?? "")) return true;
          break;
        }
        r += dr;
        c += dc;
      }
    }
    return false;
  };
  if (ray([[1, 1], [1, -1], [-1, 1], [-1, -1]], "bq")) return true;
  if (ray([[1, 0], [-1, 0], [0, 1], [0, -1]], "rq")) return true;
  return false;
}

export function chessInCheck(state: ChessState, color: ChessColor): boolean {
  const k = kingIndex(state, color);
  return k >= 0 && chessSquareAttacked(state, k, color === "w" ? "b" : "w");
}

function pseudoMoves(state: ChessState, color: ChessColor): ChessMove[] {
  const moves: ChessMove[] = [];
  const board = state.board;
  const enemy = color === "w" ? "b" : "w";
  const push = (from: number, to: number, extra?: Partial<ChessMove>) => {
    moves.push({
      from, to,
      promo: null, capture: (board[to] ?? "") !== "", epCapture: false, doublePush: false, castle: null,
      ...extra,
    });
  };
  for (let i = 0; i < 64; i++) {
    const piece = board[i] ?? "";
    if (piece === "" || piece[0] !== color) continue;
    const type = piece[1] as ChessPieceType;
    const row = Math.floor(i / 8);
    const col = i % 8;
    if (type === "p") {
      const dir = color === "w" ? -1 : 1;
      const startRow = color === "w" ? 6 : 1;
      const promoRow = color === "w" ? 0 : 7;
      const oneRow = row + dir;
      if (oneRow >= 0 && oneRow < 8) {
        const one = oneRow * 8 + col;
        if ((board[one] ?? "") === "") {
          if (oneRow === promoRow) {
            for (const promo of ["q", "r", "b", "n"] as ChessPieceType[]) push(i, one, { promo });
          } else {
            push(i, one);
            if (row === startRow) {
              const two = (row + 2 * dir) * 8 + col;
              if ((board[two] ?? "") === "") push(i, two, { doublePush: true });
            }
          }
        }
        for (const dc of [-1, 1]) {
          const c = col + dc;
          if (c < 0 || c > 7) continue;
          const target = oneRow * 8 + c;
          const tp = board[target] ?? "";
          if (tp !== "" && tp[0] === enemy) {
            if (oneRow === promoRow) {
              for (const promo of ["q", "r", "b", "n"] as ChessPieceType[]) push(i, target, { promo, capture: true });
            } else {
              push(i, target, { capture: true });
            }
          } else if (target === state.ep) {
            push(i, target, { capture: true, epCapture: true });
          }
        }
      }
    } else if (type === "n" || type === "k") {
      const deltas = type === "n"
        ? [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]
        : [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
      for (const [dr, dc] of deltas as [number, number][]) {
        const r = row + dr;
        const c = col + dc;
        if (r < 0 || r > 7 || c < 0 || c > 7) continue;
        const tp = board[r * 8 + c] ?? "";
        if (tp === "" || tp[0] === enemy) push(i, r * 8 + c);
      }
      if (type === "k") {
        // Castling: rights present, path empty, and king not in/through check.
        const home = color === "w" ? 60 : 4;
        if (i === home && !chessSquareAttacked(state, home, enemy)) {
          const rights = state.castling;
          const tryCastle = (right: string, emptyIdx: number[], transit: number[], dest: number, side: "K" | "Q") => {
            if (!rights.includes(right)) return;
            if (emptyIdx.some((s) => (board[s] ?? "") !== "")) return;
            if (transit.some((s) => chessSquareAttacked(state, s, enemy))) return;
            push(i, dest, { castle: side });
          };
          if (color === "w") {
            tryCastle("K", [61, 62], [61, 62], 62, "K");
            tryCastle("Q", [59, 58, 57], [59, 58], 58, "Q");
          } else {
            tryCastle("k", [5, 6], [5, 6], 6, "K");
            tryCastle("q", [3, 2, 1], [3, 2], 2, "Q");
          }
        }
      }
    } else {
      const dirs = type === "b"
        ? [[1, 1], [1, -1], [-1, 1], [-1, -1]]
        : type === "r"
          ? [[1, 0], [-1, 0], [0, 1], [0, -1]]
          : [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [dr, dc] of dirs as [number, number][]) {
        let r = row + dr;
        let c = col + dc;
        while (r >= 0 && r < 8 && c >= 0 && c < 8) {
          const target = r * 8 + c;
          const tp = board[target] ?? "";
          if (tp === "") push(i, target);
          else {
            if (tp[0] === enemy) push(i, target);
            break;
          }
          r += dr;
          c += dc;
        }
      }
    }
  }
  return moves;
}

export function chessApplyToState(state: ChessState, move: ChessMove): ChessState {
  const board = [...state.board];
  const piece = board[move.from] ?? "";
  const color = piece[0] as ChessColor;
  board[move.from] = "";
  if (move.epCapture) {
    const capturedIdx = color === "w" ? move.to + 8 : move.to - 8;
    board[capturedIdx] = "";
  }
  board[move.to] = move.promo ? `${color}${move.promo}` : piece;
  if (move.castle === "K") {
    const rowBase = color === "w" ? 56 : 0;
    board[rowBase + 5] = board[rowBase + 7] ?? "";
    board[rowBase + 7] = "";
  } else if (move.castle === "Q") {
    const rowBase = color === "w" ? 56 : 0;
    board[rowBase + 3] = board[rowBase + 0] ?? "";
    board[rowBase + 0] = "";
  }
  let castling = state.castling;
  const drop = (ch: string) => { castling = castling.replace(ch, ""); };
  if (piece === "wk") { drop("K"); drop("Q"); }
  if (piece === "bk") { drop("k"); drop("q"); }
  if (move.from === 63 || move.to === 63) drop("K");
  if (move.from === 56 || move.to === 56) drop("Q");
  if (move.from === 7 || move.to === 7) drop("k");
  if (move.from === 0 || move.to === 0) drop("q");
  return {
    board,
    turn: color === "w" ? "b" : "w",
    castling,
    ep: move.doublePush ? (move.from + move.to) / 2 : -1,
    half: piece[1] === "p" || move.capture ? 0 : state.half + 1,
    full: color === "b" ? state.full + 1 : state.full,
  };
}

/** All fully-legal moves for the side to move. */
export function chessLegalMoves(state: ChessState): ChessMove[] {
  const color = state.turn;
  return pseudoMoves(state, color).filter((m) => {
    const next = chessApplyToState(state, m);
    return !chessInCheck(next, color);
  });
}

export function chessMoveToString(move: ChessMove): string {
  return `${chessSquareName(move.from)}${chessSquareName(move.to)}${move.promo ?? ""}`;
}

/** Find the legal move matching an encoded string, or null if illegal. */
export function chessFindMove(state: ChessState, encoded: string): ChessMove | null {
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(encoded)) return null;
  return chessLegalMoves(state).find((m) => chessMoveToString(m) === encoded) ?? null;
}

/** Replay a move list from the initial position; null if any move is illegal. */
export function chessReplay(encodedMoves: string[]): ChessState | null {
  let state = initialChessState();
  for (const enc of encodedMoves) {
    const move = chessFindMove(state, enc);
    if (!move) return null;
    state = chessApplyToState(state, move);
  }
  return state;
}

export type ChessGameStatus =
  | { over: false; inCheck: boolean }
  | { over: true; result: "checkmate" | "stalemate" | "draw"; winner: ChessColor | null; inCheck: boolean };

function chessInsufficientMaterial(state: ChessState): boolean {
  const pieces = state.board.filter((p) => p !== "" && p[1] !== "k");
  if (pieces.length === 0) return true;
  if (pieces.length === 1) return pieces[0]![1] === "b" || pieces[0]![1] === "n";
  return false;
}

export function chessStatus(state: ChessState): ChessGameStatus {
  const inCheck = chessInCheck(state, state.turn);
  const legal = chessLegalMoves(state);
  if (legal.length > 0) {
    if (state.half >= 100 || chessInsufficientMaterial(state)) {
      return { over: true, result: "draw", winner: null, inCheck };
    }
    return { over: false, inCheck };
  }
  if (inCheck) {
    return { over: true, result: "checkmate", winner: state.turn === "w" ? "b" : "w", inCheck };
  }
  return { over: true, result: "stalemate", winner: null, inCheck };
}

/** Short display notation for a move (not full SAN — no disambiguation). */
export function chessMoveNotation(state: ChessState, move: ChessMove): string {
  const piece = pieceAt(state, move.from);
  const type = piece[1] ?? "p";
  if (move.castle === "K") return "O-O";
  if (move.castle === "Q") return "O-O-O";
  const dest = chessSquareName(move.to);
  if (type === "p") {
    const base = move.capture ? `${FILES[move.from % 8] ?? ""}x${dest}` : dest;
    return move.promo ? `${base}=${move.promo.toUpperCase()}` : base;
  }
  return `${type.toUpperCase()}${move.capture ? "x" : ""}${dest}`;
}

// ---- chess evaluation + search (the computer opponent) ----

const PIECE_VALUES: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

// Piece-square tables from White's perspective, row 0 = rank 8.
const PST: Record<string, number[]> = {
  p: [
    0, 0, 0, 0, 0, 0, 0, 0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
    5, 5, 10, 25, 25, 10, 5, 5,
    0, 0, 0, 20, 20, 0, 0, 0,
    5, -5, -10, 0, 0, -10, -5, 5,
    5, 10, 10, -20, -20, 10, 10, 5,
    0, 0, 0, 0, 0, 0, 0, 0,
  ],
  n: [
    -50, -40, -30, -30, -30, -30, -40, -50,
    -40, -20, 0, 0, 0, 0, -20, -40,
    -30, 0, 10, 15, 15, 10, 0, -30,
    -30, 5, 15, 20, 20, 15, 5, -30,
    -30, 0, 15, 20, 20, 15, 0, -30,
    -30, 5, 10, 15, 15, 10, 5, -30,
    -40, -20, 0, 5, 5, 0, -20, -40,
    -50, -40, -30, -30, -30, -30, -40, -50,
  ],
  b: [
    -20, -10, -10, -10, -10, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 10, 10, 5, 0, -10,
    -10, 5, 5, 10, 10, 5, 5, -10,
    -10, 0, 10, 10, 10, 10, 0, -10,
    -10, 10, 10, 10, 10, 10, 10, -10,
    -10, 5, 0, 0, 0, 0, 5, -10,
    -20, -10, -10, -10, -10, -10, -10, -20,
  ],
  r: [
    0, 0, 0, 0, 0, 0, 0, 0,
    5, 10, 10, 10, 10, 10, 10, 5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    0, 0, 0, 5, 5, 0, 0, 0,
  ],
  q: [
    -20, -10, -10, -5, -5, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 5, 5, 5, 0, -10,
    -5, 0, 5, 5, 5, 5, 0, -5,
    0, 0, 5, 5, 5, 5, 0, -5,
    -10, 5, 5, 5, 5, 5, 0, -10,
    -10, 0, 5, 0, 0, 0, 0, -10,
    -20, -10, -10, -5, -5, -10, -10, -20,
  ],
  k: [
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -20, -30, -30, -40, -40, -30, -30, -20,
    -10, -20, -20, -20, -20, -20, -20, -10,
    20, 20, 0, 0, 0, 0, 20, 20,
    20, 30, 10, 0, 0, 10, 30, 20,
  ],
};

/** Static evaluation in centipawns, from White's perspective. */
export function chessEvaluate(state: ChessState): number {
  let score = 0;
  for (let i = 0; i < 64; i++) {
    const piece = state.board[i] ?? "";
    if (piece === "") continue;
    const type = piece[1] ?? "p";
    const table = PST[type];
    const pst = table ? (piece[0] === "w" ? table[i]! : table[(7 - Math.floor(i / 8)) * 8 + (i % 8)]!) : 0;
    const value = (PIECE_VALUES[type] ?? 0) + pst;
    score += piece[0] === "w" ? value : -value;
  }
  return score;
}

function orderChessMoves(state: ChessState, moves: ChessMove[]): ChessMove[] {
  return moves
    .map((m) => {
      const victim = m.epCapture ? 100 : (PIECE_VALUES[pieceAt(state, m.to)[1] ?? ""] ?? 0);
      const attacker = PIECE_VALUES[pieceAt(state, m.from)[1] ?? ""] ?? 0;
      return { m, score: (m.capture ? 10000 + victim * 10 - attacker : 0) + (m.promo ? 9000 : 0) };
    })
    .sort((a, b) => b.score - a.score)
    .map((x) => x.m);
}

function negamax(state: ChessState, depth: number, alpha: number, beta: number, ply: number): number {
  if (depth === 0) {
    const evalW = chessEvaluate(state);
    return state.turn === "w" ? evalW : -evalW;
  }
  const moves = orderChessMoves(state, chessLegalMoves(state));
  if (moves.length === 0) {
    if (chessInCheck(state, state.turn)) return -100000 + ply;
    return 0;
  }
  if (state.half >= 100 || chessInsufficientMaterial(state)) return 0;
  let best = -Infinity;
  for (const move of moves) {
    const value = -negamax(chessApplyToState(state, move), depth - 1, -beta, -alpha, ply + 1);
    if (value > best) best = value;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/** The computer's move at the given search depth; null when the game is over. */
export function chessBestMove(state: ChessState, depth: number): string | null {
  const moves = orderChessMoves(state, chessLegalMoves(state));
  if (moves.length === 0) return null;
  let bestMove = moves[0]!;
  let best = -Infinity;
  let alpha = -Infinity;
  for (const move of moves) {
    const value = -negamax(chessApplyToState(state, move), depth - 1, -Infinity, -alpha, 1);
    // Small random tie-break so equal moves vary between games.
    const jitter = Math.random() * 6;
    if (value + jitter > best) {
      best = value + jitter;
      bestMove = move;
    }
    if (value > alpha) alpha = value;
  }
  return chessMoveToString(bestMove);
}

// ============================ Connect Four ============================

export const C4_COLS = 7;
export const C4_ROWS = 6;

/** 42 cells, index = row*7 + col, row 0 = top. 0 empty, 1/2 = players. */
export function initialC4Board(): number[] {
  return new Array<number>(C4_COLS * C4_ROWS).fill(0);
}

export function c4LegalColumns(board: number[]): number[] {
  const cols: number[] = [];
  for (let c = 0; c < C4_COLS; c++) if ((board[c] ?? 0) === 0) cols.push(c);
  return cols;
}

/** Drop `player`'s disc into `col`; returns the new board or null if full/illegal. */
export function c4Apply(board: number[], col: number, player: number): number[] | null {
  if (col < 0 || col >= C4_COLS) return null;
  const next = [...board];
  for (let r = C4_ROWS - 1; r >= 0; r--) {
    const idx = r * C4_COLS + col;
    if ((next[idx] ?? 0) === 0) {
      next[idx] = player;
      return next;
    }
  }
  return null;
}

/** Winning player (1/2), 0 for a draw on a full board, null while playing. */
export function c4Winner(board: number[]): number | null {
  const at = (r: number, c: number) => (r < 0 || r >= C4_ROWS || c < 0 || c >= C4_COLS ? -1 : (board[r * C4_COLS + c] ?? 0));
  for (let r = 0; r < C4_ROWS; r++) {
    for (let c = 0; c < C4_COLS; c++) {
      const p = at(r, c);
      if (p <= 0) continue;
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]] as const) {
        if (at(r + dr, c + dc) === p && at(r + 2 * dr, c + 2 * dc) === p && at(r + 3 * dr, c + 3 * dc) === p) return p;
      }
    }
  }
  return board.every((v) => v !== 0) ? 0 : null;
}

function c4WindowScore(counts: { mine: number; theirs: number; empty: number }): number {
  if (counts.mine > 0 && counts.theirs > 0) return 0;
  if (counts.mine === 4) return 100000;
  if (counts.mine === 3 && counts.empty === 1) return 120;
  if (counts.mine === 2 && counts.empty === 2) return 12;
  if (counts.theirs === 3 && counts.empty === 1) return -140;
  if (counts.theirs === 2 && counts.empty === 2) return -10;
  return 0;
}

function c4Evaluate(board: number[], player: number): number {
  const other = player === 1 ? 2 : 1;
  let score = 0;
  // Centre column preference.
  for (let r = 0; r < C4_ROWS; r++) {
    const v = board[r * C4_COLS + 3] ?? 0;
    if (v === player) score += 6;
    else if (v === other) score -= 6;
  }
  const scan = (cells: number[]) => {
    const counts = { mine: 0, theirs: 0, empty: 0 };
    for (const idx of cells) {
      const v = board[idx] ?? 0;
      if (v === player) counts.mine++;
      else if (v === other) counts.theirs++;
      else counts.empty++;
    }
    score += c4WindowScore(counts);
  };
  for (let r = 0; r < C4_ROWS; r++) for (let c = 0; c + 3 < C4_COLS; c++) scan([0, 1, 2, 3].map((k) => r * C4_COLS + c + k));
  for (let c = 0; c < C4_COLS; c++) for (let r = 0; r + 3 < C4_ROWS; r++) scan([0, 1, 2, 3].map((k) => (r + k) * C4_COLS + c));
  for (let r = 0; r + 3 < C4_ROWS; r++) for (let c = 0; c + 3 < C4_COLS; c++) scan([0, 1, 2, 3].map((k) => (r + k) * C4_COLS + c + k));
  for (let r = 3; r < C4_ROWS; r++) for (let c = 0; c + 3 < C4_COLS; c++) scan([0, 1, 2, 3].map((k) => (r - k) * C4_COLS + c + k));
  return score;
}

function c4Negamax(board: number[], toMove: number, root: number, depth: number, alpha: number, beta: number): number {
  const winner = c4Winner(board);
  if (winner !== null) {
    if (winner === 0) return 0;
    return winner === toMove ? 1000000 + depth : -1000000 - depth;
  }
  if (depth === 0) {
    const evalFor = c4Evaluate(board, root);
    return toMove === root ? evalFor : -evalFor;
  }
  const other = toMove === 1 ? 2 : 1;
  // Centre-first move ordering searches much better.
  const cols = c4LegalColumns(board).sort((a, b) => Math.abs(3 - a) - Math.abs(3 - b));
  let best = -Infinity;
  for (const col of cols) {
    const next = c4Apply(board, col, toMove);
    if (!next) continue;
    const value = -c4Negamax(next, other, root, depth - 1, -beta, -alpha);
    if (value > best) best = value;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/** The computer's Connect Four column at the given search depth. */
export function c4BestColumn(board: number[], player: number, depth: number): number | null {
  const cols = c4LegalColumns(board);
  if (cols.length === 0 || c4Winner(board) !== null) return null;
  const other = player === 1 ? 2 : 1;
  let bestCol: number | null = null;
  let best = -Infinity;
  let alpha = -Infinity;
  for (const col of cols.sort((a, b) => Math.abs(3 - a) - Math.abs(3 - b))) {
    const next = c4Apply(board, col, player);
    if (!next) continue;
    const value = -c4Negamax(next, other, player, depth - 1, -Infinity, -alpha);
    const jitter = Math.random() * 2;
    if (value + jitter > best) {
      best = value + jitter;
      bestCol = col;
    }
    if (value > alpha) alpha = value;
  }
  return bestCol;
}

// ============================= tic-tac-toe =============================

export const XO_LINES: readonly (readonly [number, number, number])[] = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

/** Winning player (1/2), 0 for a draw, null while playing. Board: 9 cells, 0 empty. */
export function xoWinner(board: number[]): number | null {
  for (const [a, b, c] of XO_LINES) {
    const v = board[a] ?? 0;
    if (v !== 0 && v === (board[b] ?? 0) && v === (board[c] ?? 0)) return v;
  }
  return board.every((v) => v !== 0) ? 0 : null;
}

function xoMinimax(board: number[], toMove: number, root: number, depth: number): number {
  const winner = xoWinner(board);
  if (winner !== null) {
    if (winner === 0) return 0;
    return winner === root ? 10 - depth : depth - 10;
  }
  const other = toMove === 1 ? 2 : 1;
  const maximizing = toMove === root;
  let best = maximizing ? -Infinity : Infinity;
  for (let i = 0; i < 9; i++) {
    if ((board[i] ?? 0) !== 0) continue;
    const next = [...board];
    next[i] = toMove;
    const value = xoMinimax(next, other, root, depth + 1);
    best = maximizing ? Math.max(best, value) : Math.min(best, value);
  }
  return best;
}

/** A perfect tic-tac-toe move for `player` (never loses). */
export function xoBestCell(board: number[], player: number): number | null {
  if (xoWinner(board) !== null) return null;
  const other = player === 1 ? 2 : 1;
  let bestCell: number | null = null;
  let best = -Infinity;
  for (let i = 0; i < 9; i++) {
    if ((board[i] ?? 0) !== 0) continue;
    const next = [...board];
    next[i] = player;
    const value = xoMinimax(next, other, player, 0);
    if (value > best) {
      best = value;
      bestCell = i;
    }
  }
  return bestCell;
}

// ============================== checkers ==============================
//
// English/American draughts on the 8×8 board: men step one diagonal
// square forward, kings step one diagonal square in any direction, and
// captures (jumping over an adjacent enemy onto the empty square
// beyond) are allowed in all four diagonal directions, are compulsory
// when available, and must be chained while the same piece can keep
// jumping. A man that reaches the far row is crowned and the turn ends
// at once. A player with no pieces or no legal move loses.

export interface CheckersState {
  /** 64 cells, index 0 = a8 … 63 = h1 (same layout as chess). A cell is
   * "" or "r"/"R" (player 1 man/king) / "b"/"B" (player 2 man/king).
   * Pieces only ever sit on dark squares ((row + col) odd). */
  board: string[];
  turn: 1 | 2;
}

const CK_DIRS: readonly (readonly [number, number])[] = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

function ckColorOf(piece: string): 0 | 1 | 2 {
  if (piece === "r" || piece === "R") return 1;
  if (piece === "b" || piece === "B") return 2;
  return 0;
}

export function initialCheckersState(): CheckersState {
  const board = new Array<string>(64).fill("");
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      if ((row + col) % 2 === 0) continue;
      if (row < 3) board[row * 8 + col] = "b";
      else if (row > 4) board[row * 8 + col] = "r";
    }
  }
  return { board, turn: 1 };
}

function ckCrowned(piece: string, to: number): string {
  const row = Math.floor(to / 8);
  if (piece === "r" && row === 0) return "R";
  if (piece === "b" && row === 7) return "B";
  return piece;
}

function ckJumpsFrom(board: string[], idx: number): { to: number; jumped: number }[] {
  const color = ckColorOf(board[idx] ?? "");
  if (color === 0) return [];
  const row = Math.floor(idx / 8);
  const col = idx % 8;
  const out: { to: number; jumped: number }[] = [];
  for (const [dr, dc] of CK_DIRS) {
    const midR = row + dr;
    const midC = col + dc;
    const toR = row + 2 * dr;
    const toC = col + 2 * dc;
    if (toR < 0 || toR > 7 || toC < 0 || toC > 7) continue;
    const midColor = ckColorOf(board[midR * 8 + midC] ?? "");
    if (midColor === 0 || midColor === color) continue;
    if ((board[toR * 8 + toC] ?? "") !== "") continue;
    out.push({ to: toR * 8 + toC, jumped: midR * 8 + midC });
  }
  return out;
}

function ckStepsFrom(board: string[], idx: number): number[] {
  const piece = board[idx] ?? "";
  const color = ckColorOf(piece);
  if (color === 0) return [];
  const isKing = piece === "R" || piece === "B";
  const row = Math.floor(idx / 8);
  const col = idx % 8;
  const dirs = isKing ? CK_DIRS : CK_DIRS.filter(([dr]) => (color === 1 ? dr === -1 : dr === 1));
  const out: number[] = [];
  for (const [dr, dc] of dirs) {
    const r = row + dr;
    const c = col + dc;
    if (r < 0 || r > 7 || c < 0 || c > 7) continue;
    if ((board[r * 8 + c] ?? "") === "") out.push(r * 8 + c);
  }
  return out;
}

/** Apply one hop (a step or a single jump) without switching the turn. */
export function ckApplyHop(state: CheckersState, from: number, to: number): CheckersState {
  const board = [...state.board];
  const piece = board[from] ?? "";
  board[from] = "";
  if (Math.abs(Math.floor(from / 8) - Math.floor(to / 8)) === 2) {
    board[(from + to) / 2] = "";
  }
  board[to] = ckCrowned(piece, to);
  return { board, turn: state.turn };
}

/** All maximal jump chains starting at `idx` (each path includes `idx`). */
function ckChainsFrom(board: string[], idx: number): number[][] {
  const results: number[][] = [];
  const walk = (b: string[], cur: number, path: number[]) => {
    const jumps = ckJumpsFrom(b, cur);
    if (jumps.length === 0) {
      if (path.length > 1) results.push(path);
      return;
    }
    for (const j of jumps) {
      const piece = b[cur] ?? "";
      const nb = [...b];
      nb[cur] = "";
      nb[j.jumped] = "";
      nb[j.to] = ckCrowned(piece, j.to);
      const newPath = [...path, j.to];
      // Crowning ends the turn immediately — the chain cannot continue.
      if (nb[j.to] !== piece) {
        results.push(newPath);
        continue;
      }
      walk(nb, j.to, newPath);
    }
  };
  walk(board, idx, [idx]);
  return results;
}

/**
 * All legal moves for the side to move, each a full path of square
 * indices (length ≥ 2). When any capture exists, only captures are
 * legal (the forced-capture rule).
 */
export function ckLegalMoves(state: CheckersState): number[][] {
  const captures: number[][] = [];
  const steps: number[][] = [];
  for (let i = 0; i < 64; i++) {
    if (ckColorOf(state.board[i] ?? "") !== state.turn) continue;
    captures.push(...ckChainsFrom(state.board, i));
    for (const to of ckStepsFrom(state.board, i)) steps.push([i, to]);
  }
  return captures.length > 0 ? captures : steps;
}

export function ckMoveToString(path: number[]): string {
  return path.join("-");
}

export function ckApplyMove(state: CheckersState, path: number[]): CheckersState {
  let s = state;
  for (let i = 0; i + 1 < path.length; i++) s = ckApplyHop(s, path[i]!, path[i + 1]!);
  return { board: s.board, turn: state.turn === 1 ? 2 : 1 };
}

/** Find the legal move matching an encoded path string, or null. */
export function ckFindMove(state: CheckersState, encoded: string): number[] | null {
  if (!/^\d{1,2}(-\d{1,2})+$/.test(encoded)) return null;
  return ckLegalMoves(state).find((m) => ckMoveToString(m) === encoded) ?? null;
}

/** Replay a move list from the initial position; null if any move is illegal. */
export function ckReplay(encodedMoves: string[]): CheckersState | null {
  let state = initialCheckersState();
  for (const enc of encodedMoves) {
    const move = ckFindMove(state, enc);
    if (!move) return null;
    state = ckApplyMove(state, move);
  }
  return state;
}

export function ckStatus(state: CheckersState): { over: boolean; winner: 1 | 2 | null } {
  if (ckLegalMoves(state).length > 0) return { over: false, winner: null };
  return { over: true, winner: state.turn === 1 ? 2 : 1 };
}

function ckEvaluate(state: CheckersState): number {
  let score = 0;
  for (let i = 0; i < 64; i++) {
    const piece = state.board[i] ?? "";
    if (piece === "") continue;
    const row = Math.floor(i / 8);
    const col = i % 8;
    let value = 0;
    if (piece === "R" || piece === "B") value = 290;
    else {
      value = 100 + (piece === "r" ? 7 - row : row) * 6;
      if (col >= 2 && col <= 5 && row >= 2 && row <= 5) value += 8;
      // Keeping men on the home row guards the crowning squares.
      if ((piece === "r" && row === 7) || (piece === "b" && row === 0)) value += 6;
    }
    score += piece === "r" || piece === "R" ? value : -value;
  }
  return score;
}

function ckNegamax(state: CheckersState, depth: number, alpha: number, beta: number): number {
  const moves = ckLegalMoves(state);
  if (moves.length === 0) return -100000 - depth;
  if (depth === 0) {
    const evalP1 = ckEvaluate(state);
    return state.turn === 1 ? evalP1 : -evalP1;
  }
  let best = -Infinity;
  for (const move of moves) {
    const value = -ckNegamax(ckApplyMove(state, move), depth - 1, -beta, -alpha);
    if (value > best) best = value;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/** The computer's checkers move (encoded path) at the given search depth. */
export function ckBestMove(state: CheckersState, depth: number): string | null {
  const moves = ckLegalMoves(state);
  if (moves.length === 0) return null;
  let bestMove = moves[0]!;
  let best = -Infinity;
  let alpha = -Infinity;
  for (const move of moves) {
    const value = -ckNegamax(ckApplyMove(state, move), depth - 1, -Infinity, -alpha);
    const jitter = Math.random() * 4;
    if (value + jitter > best) {
      best = value + jitter;
      bestMove = move;
    }
    if (value > alpha) alpha = value;
  }
  return ckMoveToString(bestMove);
}

// ============================== Othello ===============================
//
// Standard Othello/Reversi: place a disc so it brackets one or more
// opponent lines, which flip. A side with no legal placement passes;
// the game ends when neither side can move, and the player with more
// discs wins (an equal count is a draw).

export interface OthelloState {
  /** 64 cells, index 0 = a8 … 63 = h1. 0 empty, 1/2 = players. */
  board: number[];
  turn: 1 | 2;
}

export function initialOthelloBoard(): number[] {
  const board = new Array<number>(64).fill(0);
  board[27] = 2;
  board[28] = 1;
  board[35] = 1;
  board[36] = 2;
  return board;
}

const OT_DIRS: readonly (readonly [number, number])[] = [
  [-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1],
];

/** The discs a placement at `cell` would flip, or null when illegal. */
export function otFlips(board: number[], cell: number, player: number): number[] | null {
  if ((board[cell] ?? 0) !== 0) return null;
  const other = player === 1 ? 2 : 1;
  const row = Math.floor(cell / 8);
  const col = cell % 8;
  const flips: number[] = [];
  for (const [dr, dc] of OT_DIRS) {
    const line: number[] = [];
    let r = row + dr;
    let c = col + dc;
    while (r >= 0 && r < 8 && c >= 0 && c < 8 && (board[r * 8 + c] ?? 0) === other) {
      line.push(r * 8 + c);
      r += dr;
      c += dc;
    }
    if (line.length > 0 && r >= 0 && r < 8 && c >= 0 && c < 8 && (board[r * 8 + c] ?? 0) === player) {
      flips.push(...line);
    }
  }
  return flips.length > 0 ? flips : null;
}

export function otLegalMoves(board: number[], player: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < 64; i++) if (otFlips(board, i, player) !== null) out.push(i);
  return out;
}

/** Place `player`'s disc at `cell` and flip; null when illegal. */
export function otApply(board: number[], cell: number, player: number): number[] | null {
  const flips = otFlips(board, cell, player);
  if (flips === null) return null;
  const next = [...board];
  next[cell] = player;
  for (const f of flips) next[f] = player;
  return next;
}

export function otCount(board: number[]): { p1: number; p2: number } {
  let p1 = 0;
  let p2 = 0;
  for (const v of board) {
    if (v === 1) p1++;
    else if (v === 2) p2++;
  }
  return { p1, p2 };
}

/** Winner once the game is over (1/2, 0 = draw), null while playing. */
export function otWinner(board: number[]): 1 | 2 | 0 | null {
  if (otLegalMoves(board, 1).length > 0 || otLegalMoves(board, 2).length > 0) return null;
  const { p1, p2 } = otCount(board);
  return p1 === p2 ? 0 : p1 > p2 ? 1 : 2;
}

/**
 * Replay an Othello move list (cells and "pass" entries); null when any
 * entry is illegal — a pass is legal only when the side to move has no
 * placement and the game is not over.
 */
export function otReplay(encodedMoves: string[]): OthelloState | null {
  let board = initialOthelloBoard();
  let turn: 1 | 2 = 1;
  for (const enc of encodedMoves) {
    if (enc === "pass") {
      if (otWinner(board) !== null) return null;
      if (otLegalMoves(board, turn).length > 0) return null;
      turn = turn === 1 ? 2 : 1;
      continue;
    }
    if (!/^\d{1,2}$/.test(enc)) return null;
    const next = otApply(board, Number(enc), turn);
    if (!next) return null;
    board = next;
    turn = turn === 1 ? 2 : 1;
  }
  return { board, turn };
}

const OT_PST: number[] = [
  120, -20, 20, 5, 5, 20, -20, 120,
  -20, -40, -5, -5, -5, -5, -40, -20,
  20, -5, 15, 3, 3, 15, -5, 20,
  5, -5, 3, 3, 3, 3, -5, 5,
  5, -5, 3, 3, 3, 3, -5, 5,
  20, -5, 15, 3, 3, 15, -5, 20,
  -20, -40, -5, -5, -5, -5, -40, -20,
  120, -20, 20, 5, 5, 20, -20, 120,
];

function otEvaluate(board: number[], player: number): number {
  const other = player === 1 ? 2 : 1;
  let score = 0;
  let empties = 0;
  for (let i = 0; i < 64; i++) {
    const v = board[i] ?? 0;
    if (v === 0) empties++;
    else if (v === player) score += OT_PST[i]!;
    else score -= OT_PST[i]!;
  }
  score += (otLegalMoves(board, player).length - otLegalMoves(board, other).length) * 6;
  // Late in the game, raw disc count decides — weigh it in directly.
  if (empties <= 10) {
    const { p1, p2 } = otCount(board);
    score += (player === 1 ? p1 - p2 : p2 - p1) * 12;
  }
  return score;
}

function otNegamax(board: number[], turn: number, root: number, depth: number, alpha: number, beta: number): number {
  const winner = otWinner(board);
  if (winner !== null) {
    if (winner === 0) return 0;
    const { p1, p2 } = otCount(board);
    const diff = root === 1 ? p1 - p2 : p2 - p1;
    const rootValue = (winner === root ? 100000 : -100000) + diff * 10;
    return turn === root ? rootValue : -rootValue;
  }
  if (depth === 0) {
    const e = otEvaluate(board, root);
    return turn === root ? e : -e;
  }
  const other = turn === 1 ? 2 : 1;
  const moves = otLegalMoves(board, turn);
  if (moves.length === 0) return -otNegamax(board, other, root, depth - 1, -beta, -alpha);
  let best = -Infinity;
  for (const cell of moves) {
    const next = otApply(board, cell, turn);
    if (!next) continue;
    const value = -otNegamax(next, other, root, depth - 1, -beta, -alpha);
    if (value > best) best = value;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/** The computer's Othello placement at the given search depth. */
export function otBestCell(board: number[], player: number, depth: number): number | null {
  const moves = otLegalMoves(board, player);
  if (moves.length === 0) return null;
  const other = player === 1 ? 2 : 1;
  let bestCell = moves[0]!;
  let best = -Infinity;
  let alpha = -Infinity;
  for (const cell of moves) {
    const next = otApply(board, cell, player);
    if (!next) continue;
    const value = -otNegamax(next, other, player, depth - 1, -Infinity, -alpha);
    const jitter = Math.random() * 2;
    if (value + jitter > best) {
      best = value + jitter;
      bestCell = cell;
    }
    if (value > alpha) alpha = value;
  }
  return bestCell;
}

// ============================== Gomoku ===============================
//
// Five in a row on a 9×9 board: players alternate placing one stone on
// any empty intersection; the first to line up five (or more) stones
// horizontally, vertically or diagonally wins. A full board with no
// five in a row is a draw.

export const GM_SIZE = 9;

export function initialGomokuBoard(): number[] {
  return new Array<number>(GM_SIZE * GM_SIZE).fill(0);
}

const GM_DIRS: readonly (readonly [number, number])[] = [[0, 1], [1, 0], [1, 1], [1, -1]];

/** The winning line's cells for `player`, or null when they have none. */
export function gmWinLine(board: number[], player: number): number[] | null {
  for (let r = 0; r < GM_SIZE; r++) {
    for (let c = 0; c < GM_SIZE; c++) {
      if ((board[r * GM_SIZE + c] ?? 0) !== player) continue;
      for (const [dr, dc] of GM_DIRS) {
        const line = [r * GM_SIZE + c];
        let rr = r + dr;
        let cc = c + dc;
        while (rr >= 0 && rr < GM_SIZE && cc >= 0 && cc < GM_SIZE && (board[rr * GM_SIZE + cc] ?? 0) === player) {
          line.push(rr * GM_SIZE + cc);
          rr += dr;
          cc += dc;
        }
        if (line.length >= 5) return line;
      }
    }
  }
  return null;
}

/** Winning player (1/2), 0 for a draw on a full board, null while playing. */
export function gmWinner(board: number[]): number | null {
  if (gmWinLine(board, 1)) return 1;
  if (gmWinLine(board, 2)) return 2;
  return board.every((v) => v !== 0) ? 0 : null;
}

/** Place `player`'s stone at `cell`; null when occupied/illegal. */
export function gmApply(board: number[], cell: number, player: number): number[] | null {
  if (cell < 0 || cell >= GM_SIZE * GM_SIZE || (board[cell] ?? 0) !== 0) return null;
  const next = [...board];
  next[cell] = player;
  return next;
}

/** Score of the longest run through `cell` if `player` played there. */
function gmRunScore(board: number[], cell: number, player: number): number {
  const row = Math.floor(cell / GM_SIZE);
  const col = cell % GM_SIZE;
  let best = 0;
  for (const [dr, dc] of GM_DIRS) {
    let count = 1;
    let openEnds = 0;
    for (const sign of [1, -1] as const) {
      let r = row + dr * sign;
      let c = col + dc * sign;
      while (r >= 0 && r < GM_SIZE && c >= 0 && c < GM_SIZE && (board[r * GM_SIZE + c] ?? 0) === player) {
        count++;
        r += dr * sign;
        c += dc * sign;
      }
      if (r >= 0 && r < GM_SIZE && c >= 0 && c < GM_SIZE && (board[r * GM_SIZE + c] ?? 0) === 0) openEnds++;
    }
    // A run of n with open ends: five wins outright, an open four is
    // nearly as good, a closed four must be blocked, and so on.
    const value = count >= 5 ? 1000000
      : count === 4 ? (openEnds === 2 ? 120000 : openEnds === 1 ? 14000 : 0)
      : count === 3 ? (openEnds === 2 ? 2600 : openEnds === 1 ? 240 : 0)
      : count === 2 ? (openEnds === 2 ? 190 : openEnds === 1 ? 24 : 0)
      : openEnds > 0 ? 4 : 0;
    if (value > best) best = value;
  }
  return best;
}

/** Heuristic value of a cell for `player`: attack + defence combined. */
function gmCellValue(board: number[], cell: number, player: number): number {
  const other = player === 1 ? 2 : 1;
  return gmRunScore(board, cell, player) * 1.0 + gmRunScore(board, cell, other) * 0.92;
}

/** Empty cells worth considering: near existing stones (all, at start). */
function gmCandidates(board: number[]): number[] {
  const seen = new Set<number>();
  let anyStone = false;
  for (let i = 0; i < board.length; i++) {
    if ((board[i] ?? 0) === 0) continue;
    anyStone = true;
    const r = Math.floor(i / GM_SIZE);
    const c = i % GM_SIZE;
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const rr = r + dr;
        const cc = c + dc;
        if (rr < 0 || rr >= GM_SIZE || cc < 0 || cc >= GM_SIZE) continue;
        const idx = rr * GM_SIZE + cc;
        if ((board[idx] ?? 0) === 0) seen.add(idx);
      }
    }
  }
  if (!anyStone) return [Math.floor(board.length / 2)];
  return [...seen];
}

function gmEvaluate(board: number[], player: number): number {
  const other = player === 1 ? 2 : 1;
  let score = 0;
  for (let i = 0; i < board.length; i++) {
    const v = board[i] ?? 0;
    if (v === 0) continue;
    // Value each stone by the best run it belongs to (counted once per
    // direction start — cheap approximation, fine for a school AI).
    const r = Math.floor(i / GM_SIZE);
    const c = i % GM_SIZE;
    for (const [dr, dc] of GM_DIRS) {
      const pr = r - dr;
      const pc = c - dc;
      if (pr >= 0 && pr < GM_SIZE && pc >= 0 && pc < GM_SIZE && (board[pr * GM_SIZE + pc] ?? 0) === v) continue;
      let count = 0;
      let rr = r;
      let cc = c;
      while (rr >= 0 && rr < GM_SIZE && cc >= 0 && cc < GM_SIZE && (board[rr * GM_SIZE + cc] ?? 0) === v) {
        count++;
        rr += dr;
        cc += dc;
      }
      let openEnds = 0;
      if (pr >= 0 && pr < GM_SIZE && pc >= 0 && pc < GM_SIZE && (board[pr * GM_SIZE + pc] ?? 0) === 0) openEnds++;
      if (rr >= 0 && rr < GM_SIZE && cc >= 0 && cc < GM_SIZE && (board[rr * GM_SIZE + cc] ?? 0) === 0) openEnds++;
      const value = count >= 5 ? 1000000
        : count === 4 ? (openEnds === 2 ? 120000 : openEnds === 1 ? 14000 : 0)
        : count === 3 ? (openEnds === 2 ? 2600 : openEnds === 1 ? 240 : 0)
        : count === 2 ? (openEnds === 2 ? 190 : openEnds === 1 ? 24 : 0)
        : 4;
      score += v === player ? value : -value;
    }
    void other;
  }
  return score;
}

function gmNegamax(board: number[], toMove: number, root: number, depth: number, alpha: number, beta: number): number {
  const winner = gmWinner(board);
  if (winner !== null) {
    if (winner === 0) return 0;
    return winner === toMove ? 10000000 + depth : -10000000 - depth;
  }
  if (depth === 0) {
    const e = gmEvaluate(board, root);
    return toMove === root ? e : -e;
  }
  const other = toMove === 1 ? 2 : 1;
  const candidates = gmCandidates(board)
    .map((cell) => ({ cell, value: gmCellValue(board, cell, toMove) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, depth >= 3 ? 10 : 14);
  let best = -Infinity;
  for (const { cell } of candidates) {
    const next = gmApply(board, cell, toMove);
    if (!next) continue;
    const value = -gmNegamax(next, other, root, depth - 1, -beta, -alpha);
    if (value > best) best = value;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/** The computer's Gomoku cell at the given search depth. */
export function gmBestCell(board: number[], player: number, depth: number): number | null {
  if (gmWinner(board) !== null) return null;
  const candidates = gmCandidates(board);
  if (candidates.length === 0) return null;
  const other = player === 1 ? 2 : 1;
  let bestCell = candidates[0]!;
  let best = -Infinity;
  let alpha = -Infinity;
  const ordered = candidates
    .map((cell) => ({ cell, value: gmCellValue(board, cell, player) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 14);
  for (const { cell } of ordered) {
    const next = gmApply(board, cell, player);
    if (!next) continue;
    const value = -gmNegamax(next, other, player, depth - 1, -Infinity, -alpha);
    const jitter = Math.random() * 3;
    if (value + jitter > best) {
      best = value + jitter;
      bestCell = cell;
    }
    if (value > alpha) alpha = value;
  }
  return bestCell;
}

// ============================== Mancala ==============================
//
// Kalah: each player owns six small pits and a store (the large pit at
// their right). A move picks up all the stones in one of your pits and
// sows them one by one counter-clockwise, including your own store but
// skipping the opponent's. Landing your last stone in your store earns
// another turn; landing it in an empty pit on your side captures that
// stone and everything in the opposite pit into your store. The game
// ends when one side's small pits are all empty — the other side's
// remaining stones go to its owner's store — and the bigger store wins.
//
// Pit indices: 0..5 = player 1's pits, 6 = player 1's store,
//              7..12 = player 2's pits, 13 = player 2's store.

export interface MancalaState {
  pits: number[];
  turn: 1 | 2;
}

export function initialMancalaState(): MancalaState {
  return { pits: [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0], turn: 1 };
}

export function mcStoreOf(player: 1 | 2): number {
  return player === 1 ? 6 : 13;
}

export function mcPitsOf(player: 1 | 2): number[] {
  return player === 1 ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12];
}

/** Winner once the game is over (1/2, 0 = draw), null while playing. */
export function mcWinner(state: MancalaState): 1 | 2 | 0 | null {
  const sideEmpty = (p: 1 | 2) => mcPitsOf(p).every((i) => (state.pits[i] ?? 0) === 0);
  if (!sideEmpty(1) || !sideEmpty(2)) return null;
  const s1 = state.pits[6] ?? 0;
  const s2 = state.pits[13] ?? 0;
  return s1 === s2 ? 0 : s1 > s2 ? 1 : 2;
}

/** Legal pit indices for the side to move (its own non-empty pits). */
export function mcLegalMoves(state: MancalaState): number[] {
  if (mcWinner(state) !== null) return [];
  return mcPitsOf(state.turn).filter((i) => (state.pits[i] ?? 0) > 0);
}

/** Sow the stones of pit `pit` for the side to move; null when illegal. */
export function mcApplyMove(state: MancalaState, pit: number): MancalaState | null {
  const player = state.turn;
  if (!mcPitsOf(player).includes(pit) || (state.pits[pit] ?? 0) === 0) return null;
  if (mcWinner(state) !== null) return null;
  const pits = [...state.pits];
  const myStore = mcStoreOf(player);
  const oppStore = mcStoreOf(player === 1 ? 2 : 1);
  let stones = pits[pit] ?? 0;
  pits[pit] = 0;
  let idx = pit;
  let last = pit;
  while (stones > 0) {
    idx = (idx + 1) % 14;
    if (idx === oppStore) continue;
    pits[idx] = (pits[idx] ?? 0) + 1;
    last = idx;
    stones--;
  }
  // Capture: last stone landed in an empty pit on my side.
  if (mcPitsOf(player).includes(last) && (pits[last] ?? 0) === 1) {
    const opposite = 12 - last;
    if ((pits[opposite] ?? 0) > 0) {
      pits[myStore] = (pits[myStore] ?? 0) + 1 + (pits[opposite] ?? 0);
      pits[last] = 0;
      pits[opposite] = 0;
    }
  }
  // Game end: a side with no stones left ends the game; the other
  // side's remaining stones are swept into its owner's store.
  const empty = (p: 1 | 2) => mcPitsOf(p).every((i) => (pits[i] ?? 0) === 0);
  if (empty(1) || empty(2)) {
    for (const p of [1, 2] as const) {
      const store = mcStoreOf(p);
      for (const i of mcPitsOf(p)) {
        pits[store] = (pits[store] ?? 0) + (pits[i] ?? 0);
        pits[i] = 0;
      }
    }
  }
  const extraTurn = last === myStore;
  return { pits, turn: extraTurn ? player : player === 1 ? 2 : 1 };
}

/** Replay a Mancala move list; null if any move is illegal. */
export function mcReplay(encodedMoves: string[]): MancalaState | null {
  let state = initialMancalaState();
  for (const enc of encodedMoves) {
    if (!/^\d{1,2}$/.test(enc)) return null;
    const next = mcApplyMove(state, Number(enc));
    if (!next) return null;
    state = next;
  }
  return state;
}

function mcEvaluate(state: MancalaState, player: 1 | 2): number {
  const other = player === 1 ? 2 : 1;
  const storeDiff = (state.pits[mcStoreOf(player)] ?? 0) - (state.pits[mcStoreOf(other)] ?? 0);
  const pitSum = (p: 1 | 2) => mcPitsOf(p).reduce((s, i) => s + (state.pits[i] ?? 0), 0);
  let score = storeDiff * 4 + (pitSum(player) - pitSum(other)) * 0.6;
  // Stones close to the store are closer to scoring; a pit that lands
  // exactly in the store (extra turn) is valuable too.
  for (const i of mcPitsOf(player)) {
    const n = state.pits[i] ?? 0;
    if (n === 0) continue;
    const dist = (mcStoreOf(player) - i + 14) % 14;
    if (n === dist) score += 2.2;
    else if (n > 0) score += Math.max(0, 1 - Math.abs(n - dist) * 0.12);
  }
  for (const i of mcPitsOf(other)) {
    const n = state.pits[i] ?? 0;
    if (n === 0) continue;
    const dist = (mcStoreOf(other) - i + 14) % 14;
    if (n === dist) score -= 2.2;
  }
  return score;
}

function mcNegamax(state: MancalaState, depth: number, alpha: number, beta: number): number {
  const winner = mcWinner(state);
  if (winner !== null) {
    if (winner === 0) return 0;
    const diff = (state.pits[6] ?? 0) - (state.pits[13] ?? 0);
    const rootValue = (winner === 1 ? 10000 : -10000) + diff * 10;
    return state.turn === 1 ? rootValue : -rootValue;
  }
  if (depth === 0) {
    const e = mcEvaluate(state, 1);
    return state.turn === 1 ? e : -e;
  }
  const moves = mcLegalMoves(state);
  if (moves.length === 0) return 0;
  let best = -Infinity;
  for (const pit of moves) {
    const next = mcApplyMove(state, pit);
    if (!next) continue;
    // An extra turn keeps the same side to move — no sign flip then.
    const value = next.turn === state.turn
      ? mcNegamax(next, depth - 1, alpha, beta)
      : -mcNegamax(next, depth - 1, -beta, -alpha);
    if (value > best) best = value;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/** The computer's Mancala pit (absolute index) at the given search depth. */
export function mcBestMove(state: MancalaState, depth: number): number | null {
  const moves = mcLegalMoves(state);
  if (moves.length === 0) return null;
  let bestPit = moves[0]!;
  let best = -Infinity;
  let alpha = -Infinity;
  for (const pit of moves) {
    const next = mcApplyMove(state, pit);
    if (!next) continue;
    const value = next.turn === state.turn
      ? mcNegamax(next, depth - 1, alpha, Infinity)
      : -mcNegamax(next, depth - 1, -Infinity, -alpha);
    const jitter = Math.random() * 0.4;
    if (value + jitter > best) {
      best = value + jitter;
      bestPit = pit;
    }
    if (value > alpha) alpha = value;
  }
  return bestPit;
}

// =========================== Dots & Boxes ============================
//
// The classic pencil game on a 4×4 grid of boxes (5×5 dots). Players
// alternate drawing one undrawn edge; completing the fourth side of a
// box claims it for the mover AND grants another turn, so chains of
// boxes can fall in one go. When every edge is drawn, the player with
// more boxes wins (8–8 is a draw).
//
// Edge indices: horizontal edges 0..19 — h(row, col) = row*4 + col for
// row 0..4, col 0..3; vertical edges 20..39 — v(row, col) =
// 20 + row*5 + col for row 0..3, col 0..4. Box (row, col), row/col
// 0..3, is bounded by h(row, col), h(row+1, col), v(row, col) and
// v(row, col+1).

export interface DotsState {
  edges: boolean[];
  /** Box owners: 0 = unclaimed, 1/2 = players. Index = row*4 + col. */
  boxes: number[];
  turn: 1 | 2;
}

export const DB_BOXES = 4;
export const DB_EDGES = 40;

export function initialDotsState(): DotsState {
  return { edges: new Array<boolean>(DB_EDGES).fill(false), boxes: new Array<number>(DB_BOXES * DB_BOXES).fill(0), turn: 1 };
}

export function dbHEdge(row: number, col: number): number {
  return row * 4 + col;
}

export function dbVEdge(row: number, col: number): number {
  return 20 + row * 5 + col;
}

/** The four edge indices bounding box (row, col). */
export function dbBoxEdges(row: number, col: number): [number, number, number, number] {
  return [dbHEdge(row, col), dbHEdge(row + 1, col), dbVEdge(row, col), dbVEdge(row, col + 1)];
}

/** Boxes (indices) that touch edge `edge` — one or two of them. */
export function dbEdgeBoxes(edge: number): number[] {
  const out: number[] = [];
  for (let r = 0; r < DB_BOXES; r++) {
    for (let c = 0; c < DB_BOXES; c++) {
      if (dbBoxEdges(r, c).includes(edge)) out.push(r * DB_BOXES + c);
    }
  }
  return out;
}

export function dbLegalMoves(state: DotsState): number[] {
  const out: number[] = [];
  for (let i = 0; i < DB_EDGES; i++) if (!state.edges[i]) out.push(i);
  return out;
}

export function dbBoxCounts(state: DotsState): { p1: number; p2: number } {
  let p1 = 0;
  let p2 = 0;
  for (const v of state.boxes) {
    if (v === 1) p1++;
    else if (v === 2) p2++;
  }
  return { p1, p2 };
}

/** Winner once every edge is drawn (1/2, 0 = draw), null while playing. */
export function dbWinner(state: DotsState): 1 | 2 | 0 | null {
  if (state.edges.some((e) => !e)) return null;
  const { p1, p2 } = dbBoxCounts(state);
  return p1 === p2 ? 0 : p1 > p2 ? 1 : 2;
}

/** How many boxes drawing `edge` would complete right now (0, 1 or 2). */
export function dbClaimsWith(state: DotsState, edge: number): number {
  let claims = 0;
  for (const box of dbEdgeBoxes(edge)) {
    if ((state.boxes[box] ?? 0) !== 0) continue;
    const r = Math.floor(box / DB_BOXES);
    const c = box % DB_BOXES;
    const edges = dbBoxEdges(r, c);
    if (edges.every((e) => e === edge || state.edges[e])) claims++;
  }
  return claims;
}

/** Draw `edge` for the side to move; null when already drawn/illegal. */
export function dbApplyMove(state: DotsState, edge: number): DotsState | null {
  if (edge < 0 || edge >= DB_EDGES || state.edges[edge]) return null;
  if (dbWinner(state) !== null) return null;
  const edges = [...state.edges];
  edges[edge] = true;
  const boxes = [...state.boxes];
  let claimed = 0;
  for (const box of dbEdgeBoxes(edge)) {
    if ((boxes[box] ?? 0) !== 0) continue;
    const r = Math.floor(box / DB_BOXES);
    const c = box % DB_BOXES;
    if (dbBoxEdges(r, c).every((e) => edges[e])) {
      boxes[box] = state.turn;
      claimed++;
    }
  }
  return { edges, boxes, turn: claimed > 0 ? state.turn : state.turn === 1 ? 2 : 1 };
}

/** Replay a Dots & Boxes move list; null if any move is illegal. */
export function dbReplay(encodedMoves: string[]): DotsState | null {
  let state = initialDotsState();
  for (const enc of encodedMoves) {
    if (!/^\d{1,2}$/.test(enc)) return null;
    const next = dbApplyMove(state, Number(enc));
    if (!next) return null;
    state = next;
  }
  return state;
}

/**
 * Is `edge` "safe" — after drawing it, no box stands one edge away
 * from completion for the opponent? (Claiming edges are handled
 * separately; a claiming edge is never merely safe.)
 */
function dbIsSafe(state: DotsState, edge: number): boolean {
  const after = dbApplyMove(state, edge);
  if (!after) return false;
  for (let b = 0; b < DB_BOXES * DB_BOXES; b++) {
    if ((after.boxes[b] ?? 0) !== 0) continue;
    const r = Math.floor(b / DB_BOXES);
    const c = b % DB_BOXES;
    const drawn = dbBoxEdges(r, c).filter((e) => after.edges[e]).length;
    if (drawn === 3) return false;
  }
  return true;
}

/**
 * Size of the chain a give-away `edge` would hand the opponent: the
 * connected run of boxes that stand at two drawn edges once the edge
 * opens the first box of the chain. Used by the hard computer to
 * sacrifice the smallest chain available.
 */
function dbChainSize(state: DotsState, edge: number): number {
  const after = dbApplyMove(state, edge);
  if (!after) return 0;
  const twoSided = (box: number): boolean => {
    if ((after.boxes[box] ?? 0) !== 0) return false;
    const r = Math.floor(box / DB_BOXES);
    const c = box % DB_BOXES;
    return dbBoxEdges(r, c).filter((e) => after.edges[e]).length === 2;
  };
  const seen = new Set<number>();
  const stack = dbEdgeBoxes(edge).filter(twoSided);
  while (stack.length > 0) {
    const box = stack.pop()!;
    if (seen.has(box)) continue;
    seen.add(box);
    const r = Math.floor(box / DB_BOXES);
    const c = box % DB_BOXES;
    for (const e of dbBoxEdges(r, c)) {
      for (const nb of dbEdgeBoxes(e)) {
        if (nb !== box && !seen.has(nb) && twoSided(nb)) stack.push(nb);
      }
    }
  }
  return seen.size;
}

/**
 * The computer's Dots & Boxes edge. All levels claim free boxes first;
 * medium and hard then prefer safe edges; hard sacrifices the smallest
 * chain when every move gives something away; easy often just plays
 * any edge (and sometimes misses a free box).
 */
export function dbBestEdge(state: DotsState, difficulty: "easy" | "normal" | "hard"): number | null {
  const legal = dbLegalMoves(state);
  if (legal.length === 0) return null;
  const randomOf = (list: number[]) => list[Math.floor(Math.random() * list.length)]!;
  const claiming = legal.filter((e) => dbClaimsWith(state, e) > 0);
  if (difficulty === "easy" && Math.random() < 0.4) return randomOf(legal);
  if (claiming.length > 0) {
    // Take the edge that claims the most boxes at once.
    const best = Math.max(...claiming.map((e) => dbClaimsWith(state, e)));
    return randomOf(claiming.filter((e) => dbClaimsWith(state, e) === best));
  }
  if (difficulty === "easy") return randomOf(legal);
  const safe = legal.filter((e) => dbIsSafe(state, e));
  if (safe.length > 0) return randomOf(safe);
  if (difficulty === "normal") return randomOf(legal);
  // Hard: every remaining edge opens a chain — give away the smallest.
  let bestEdge = legal[0]!;
  let bestSize = Infinity;
  for (const e of legal) {
    const size = dbChainSize(state, e);
    if (size < bestSize) {
      bestSize = size;
      bestEdge = e;
    }
  }
  return bestEdge;
}

// ============================ Breakthrough ============================
//
// Breakthrough: each side starts with two full rows of pawns. A pawn
// moves one square straight forward into an empty square, or one
// square diagonally forward — into an empty square or capturing an
// enemy pawn. The first side to land a pawn on the opponent's home
// row wins; capturing every enemy pawn, or leaving the side to move
// with no legal move, wins too. There are no draws.

export interface BreakthroughState {
  /** 64 cells, index 0 = a8 … 63 = h1 (same layout as chess). 0 empty,
   * 1/2 = players. Player 1 starts on rows 6–7 and moves toward row 0;
   * player 2 starts on rows 0–1 and moves toward row 7. */
  board: number[];
  turn: 1 | 2;
}

export interface BtMove {
  from: number;
  to: number;
}

export function initialBreakthroughState(): BreakthroughState {
  const board = new Array<number>(64).fill(0);
  for (let i = 0; i < 16; i++) board[i] = 2;
  for (let i = 48; i < 64; i++) board[i] = 1;
  return { board, turn: 1 };
}

export function btLegalMoves(state: BreakthroughState): BtMove[] {
  const moves: BtMove[] = [];
  const me = state.turn;
  const dir = me === 1 ? -1 : 1;
  for (let i = 0; i < 64; i++) {
    if ((state.board[i] ?? 0) !== me) continue;
    const row = Math.floor(i / 8);
    const col = i % 8;
    const r = row + dir;
    if (r < 0 || r > 7) continue;
    for (const dc of [0, -1, 1]) {
      const c = col + dc;
      if (c < 0 || c > 7) continue;
      const to = r * 8 + c;
      const v = state.board[to] ?? 0;
      if (dc === 0) {
        if (v === 0) moves.push({ from: i, to });
      } else if (v !== me) {
        moves.push({ from: i, to });
      }
    }
  }
  return moves;
}

export function btMoveToString(move: BtMove): string {
  return `${move.from}-${move.to}`;
}

export function btApplyMove(state: BreakthroughState, move: BtMove): BreakthroughState {
  const board = [...state.board];
  board[move.to] = board[move.from] ?? state.turn;
  board[move.from] = 0;
  return { board, turn: state.turn === 1 ? 2 : 1 };
}

/** Find the legal move matching an encoded "from-to" string, or null. */
export function btFindMove(state: BreakthroughState, encoded: string): BtMove | null {
  if (!/^\d{1,2}-\d{1,2}$/.test(encoded)) return null;
  return btLegalMoves(state).find((m) => btMoveToString(m) === encoded) ?? null;
}

/** Replay a move list from the initial position; null if any move is illegal. */
export function btReplay(encodedMoves: string[]): BreakthroughState | null {
  let state = initialBreakthroughState();
  for (const enc of encodedMoves) {
    const move = btFindMove(state, enc);
    if (!move) return null;
    state = btApplyMove(state, move);
  }
  return state;
}

/** The winner (1/2) once the game is over, null while playing. */
export function btWinner(state: BreakthroughState): 1 | 2 | null {
  for (let c = 0; c < 8; c++) {
    if ((state.board[c] ?? 0) === 1) return 1;
    if ((state.board[56 + c] ?? 0) === 2) return 2;
  }
  let p1 = 0;
  let p2 = 0;
  for (const v of state.board) {
    if (v === 1) p1++;
    else if (v === 2) p2++;
  }
  if (p2 === 0) return 1;
  if (p1 === 0) return 2;
  if (btLegalMoves(state).length === 0) return state.turn === 1 ? 2 : 1;
  return null;
}

function btEvaluate(state: BreakthroughState): number {
  // From player 1's perspective: material plus advancement — a pawn
  // one step from the home row is nearly a won game.
  let score = 0;
  for (let i = 0; i < 64; i++) {
    const v = state.board[i] ?? 0;
    if (v === 0) continue;
    const row = Math.floor(i / 8);
    const adv = v === 1 ? 7 - row : row;
    const value = 100 + adv * 14 + adv * adv * 7;
    score += v === 1 ? value : -value;
  }
  return score;
}

function btNegamax(state: BreakthroughState, depth: number, alpha: number, beta: number): number {
  const winner = btWinner(state);
  if (winner !== null) return winner === state.turn ? 100000 + depth : -100000 - depth;
  if (depth === 0) {
    const e = btEvaluate(state);
    return state.turn === 1 ? e : -e;
  }
  let best = -Infinity;
  for (const move of btLegalMoves(state)) {
    const value = -btNegamax(btApplyMove(state, move), depth - 1, -beta, -alpha);
    if (value > best) best = value;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/** The computer's Breakthrough move (encoded) at the given search depth. */
export function btBestMove(state: BreakthroughState, depth: number): string | null {
  const moves = btLegalMoves(state);
  if (moves.length === 0 || btWinner(state) !== null) return null;
  let bestMove = moves[0]!;
  let best = -Infinity;
  let alpha = -Infinity;
  for (const move of moves) {
    const value = -btNegamax(btApplyMove(state, move), depth - 1, -Infinity, -alpha);
    const jitter = Math.random() * 4;
    if (value + jitter > best) {
      best = value + jitter;
      bestMove = move;
    }
    if (value > alpha) alpha = value;
  }
  return btMoveToString(bestMove);
}

// ======================== Ultimate Tic-Tac-Toe ========================
//
// Nine ordinary tic-tac-toe boards in a 3×3 meta grid. The cell you
// play in decides which mini board your opponent must play in next;
// if that board is already won or full, the opponent may play
// anywhere. Winning a mini board claims it on the meta grid, and
// three claimed boards in a row win the game. If every mini board is
// decided with no meta line, the game is a draw.

export interface UltimateState {
  /** 81 cells: index = miniBoard * 9 + cellInBoard (both row-major). */
  cells: number[];
  turn: 1 | 2;
  /** Mini board the side to move must play in, or -1 for free choice. */
  forced: number;
}

export function initialUltimateState(): UltimateState {
  return { cells: new Array<number>(81).fill(0), turn: 1, forced: -1 };
}

/** Winner of one mini board (0 = nobody yet — or a full drawn board). */
export function utMiniWinner(cells: number[], b: number): 0 | 1 | 2 {
  const base = b * 9;
  for (const [a, bb, c] of XO_LINES) {
    const v = cells[base + a] ?? 0;
    if (v !== 0 && v === (cells[base + bb] ?? 0) && v === (cells[base + c] ?? 0)) return v as 1 | 2;
  }
  return 0;
}

/** A mini board is done when it has a winner or no empty cell left. */
export function utMiniDone(cells: number[], b: number): boolean {
  if (utMiniWinner(cells, b) !== 0) return true;
  for (let i = 0; i < 9; i++) if ((cells[b * 9 + i] ?? 0) === 0) return false;
  return true;
}

/** The meta grid: the winner of each mini board (0 = unclaimed). */
export function utMeta(cells: number[]): (0 | 1 | 2)[] {
  return Array.from({ length: 9 }, (_, b) => utMiniWinner(cells, b));
}

/** Winner once the game is over (1/2, 0 = draw), null while playing. */
export function utWinner(state: UltimateState): 1 | 2 | 0 | null {
  const meta = utMeta(state.cells);
  for (const [a, b, c] of XO_LINES) {
    const v = meta[a] ?? 0;
    if (v !== 0 && v === (meta[b] ?? 0) && v === (meta[c] ?? 0)) return v;
  }
  for (let b = 0; b < 9; b++) if (!utMiniDone(state.cells, b)) return null;
  return 0;
}

export function utLegalMoves(state: UltimateState): number[] {
  if (utWinner(state) !== null) return [];
  const out: number[] = [];
  const boards = state.forced >= 0 && !utMiniDone(state.cells, state.forced)
    ? [state.forced]
    : [0, 1, 2, 3, 4, 5, 6, 7, 8];
  for (const b of boards) {
    if (utMiniDone(state.cells, b)) continue;
    for (let i = 0; i < 9; i++) {
      const idx = b * 9 + i;
      if ((state.cells[idx] ?? 0) === 0) out.push(idx);
    }
  }
  return out;
}

/** Play `cell` for the side to move; null when illegal. */
export function utApply(state: UltimateState, cell: number): UltimateState | null {
  if (!utLegalMoves(state).includes(cell)) return null;
  const cells = [...state.cells];
  cells[cell] = state.turn;
  const target = cell % 9;
  return {
    cells,
    turn: state.turn === 1 ? 2 : 1,
    forced: utMiniDone(cells, target) ? -1 : target,
  };
}

/** Replay a move list from the initial position; null if any move is illegal. */
export function utReplay(encodedMoves: string[]): UltimateState | null {
  let state = initialUltimateState();
  for (const enc of encodedMoves) {
    if (!/^\d{1,2}$/.test(enc)) return null;
    const next = utApply(state, Number(enc));
    if (!next) return null;
    state = next;
  }
  return state;
}

function utEvaluate(state: UltimateState, player: 1 | 2): number {
  const other = player === 1 ? 2 : 1;
  const meta = utMeta(state.cells);
  let score = 0;
  for (let b = 0; b < 9; b++) {
    const w = meta[b] ?? 0;
    const weight = b === 4 ? 46 : b % 2 === 0 ? 22 : 10;
    if (w === player) score += 300 + weight;
    else if (w === other) score -= 300 + weight;
    else if (!utMiniDone(state.cells, b)) {
      // Mini-board progress: two in a line is a threat, one is a start.
      const base = b * 9;
      for (const [a, bb, c] of XO_LINES) {
        const line = [state.cells[base + a] ?? 0, state.cells[base + bb] ?? 0, state.cells[base + c] ?? 0];
        const mine = line.filter((v) => v === player).length;
        const theirs = line.filter((v) => v === other).length;
        if (mine === 2 && theirs === 0) score += 16;
        else if (theirs === 2 && mine === 0) score -= 16;
        else if (mine === 1 && theirs === 0) score += 2;
        else if (theirs === 1 && mine === 0) score -= 2;
      }
    }
  }
  // Meta-level threats: two claimed boards in a line with the third open.
  for (const [a, b, c] of XO_LINES) {
    const line = [meta[a] ?? 0, meta[b] ?? 0, meta[c] ?? 0];
    const mine = line.filter((v) => v === player).length;
    const theirs = line.filter((v) => v === other).length;
    const open = [a, b, c].some((idx) => (meta[idx] ?? 0) === 0 && !utMiniDone(state.cells, idx));
    if (mine === 2 && open) score += 280;
    if (theirs === 2 && open) score -= 280;
    if (mine === 1 && theirs === 0) score += 24;
    if (theirs === 1 && mine === 0) score -= 24;
  }
  return score;
}

function utNegamax(state: UltimateState, depth: number, alpha: number, beta: number): number {
  const winner = utWinner(state);
  if (winner !== null) {
    if (winner === 0) return 0;
    // The winner is whoever just moved — never the side to move.
    return -100000 - depth;
  }
  if (depth === 0) return utEvaluate(state, state.turn);
  const moves = utLegalMoves(state)
    .map((cell) => {
      const next = utApply(state, cell);
      return { cell, next, hint: next ? utEvaluate(next, state.turn) : -Infinity };
    })
    .filter((x) => x.next !== null)
    .sort((a, b) => b.hint - a.hint)
    .slice(0, depth >= 2 ? 10 : 81);
  let best = -Infinity;
  for (const { next } of moves) {
    const value = -utNegamax(next!, depth - 1, -beta, -alpha);
    if (value > best) best = value;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/** The computer's Ultimate Tic-Tac-Toe cell at the given search depth. */
export function utBestCell(state: UltimateState, depth: number): number | null {
  const legal = utLegalMoves(state);
  if (legal.length === 0) return null;
  const other = state.turn === 1 ? 2 : 1;
  void other;
  let bestCell = legal[0]!;
  let best = -Infinity;
  let alpha = -Infinity;
  const ordered = legal
    .map((cell) => {
      const next = utApply(state, cell);
      return { cell, next, hint: next ? utEvaluate(next, state.turn) : -Infinity };
    })
    .filter((x) => x.next !== null)
    .sort((a, b) => b.hint - a.hint)
    .slice(0, 14);
  for (const { cell, next } of ordered) {
    const value = -utNegamax(next!, depth - 1, -Infinity, -alpha);
    const jitter = Math.random() * 3;
    if (value + jitter > best) {
      best = value + jitter;
      bestCell = cell;
    }
    if (value > alpha) alpha = value;
  }
  return bestCell;
}

// ============================== Quoridor ==============================
//
// Quoridor: each player's pawn starts in the middle of their home row
// and must reach the opposite row first. On a turn a player either
// moves their pawn one square orthogonally (jumping straight over an
// adjacent opponent, or sidestepping diagonally when the jump is
// blocked by a wall or the board edge), or spends one of their ten
// walls: a wall spans two squares, blocks pawn movement across it,
// may not overlap or cross another wall, and may never completely
// block either player's path to the goal row (checked by BFS).
//
// Wall anchors sit on an 8×8 grid: a horizontal wall "h<r*8+c>" blocks
// the passages between rows r/r+1 at columns c and c+1; a vertical
// wall "v<r*8+c>" blocks the passages between columns c/c+1 at rows
// r and r+1.

export interface QuoridorState {
  /** Pawn cells on the 9×9 grid (index = row*9 + col, row 0 = top). */
  p1: number;
  p2: number;
  hWalls: boolean[];
  vWalls: boolean[];
  wallsLeft: [number, number];
  turn: 1 | 2;
}

export function initialQuoridorState(): QuoridorState {
  return {
    p1: 76,
    p2: 4,
    hWalls: new Array<boolean>(64).fill(false),
    vWalls: new Array<boolean>(64).fill(false),
    wallsLeft: [10, 10],
    turn: 1,
  };
}

/** Is the passage between two orthogonally adjacent cells walled off? */
function qrEdgeBlocked(state: QuoridorState, a: number, b: number): boolean {
  const ar = Math.floor(a / 9);
  const ac = a % 9;
  const br = Math.floor(b / 9);
  const bc = b % 9;
  if (ar === br) {
    const c = Math.min(ac, bc);
    if (state.vWalls[ar * 8 + c]) return true;
    if (ar > 0 && (state.vWalls[(ar - 1) * 8 + c] ?? false)) return true;
    return false;
  }
  const r = Math.min(ar, br);
  if (state.hWalls[r * 8 + ac]) return true;
  if (ac > 0 && (state.hWalls[r * 8 + ac - 1] ?? false)) return true;
  return false;
}

/** Orthogonal neighbours of `cell` reachable through open passages. */
function qrNeighbors(state: QuoridorState, cell: number): number[] {
  const r = Math.floor(cell / 9);
  const c = cell % 9;
  const out: number[] = [];
  for (const [rr, cc] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]] as const) {
    if (rr < 0 || rr > 8 || cc < 0 || cc > 8) continue;
    const n = rr * 9 + cc;
    if (!qrEdgeBlocked(state, cell, n)) out.push(n);
  }
  return out;
}

/** Shortest wall-only path length from `player`'s pawn to their goal
 * row, or -1 when the walls leave no path at all. */
export function qrShortest(state: QuoridorState, player: 1 | 2): number {
  const start = player === 1 ? state.p1 : state.p2;
  const goalRow = player === 1 ? 0 : 8;
  if (Math.floor(start / 9) === goalRow) return 0;
  const dist = new Array<number>(81).fill(-1);
  dist[start] = 0;
  const queue = [start];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const n of qrNeighbors(state, cur)) {
      if ((dist[n] ?? -1) !== -1) continue;
      dist[n] = (dist[cur] ?? 0) + 1;
      if (Math.floor(n / 9) === goalRow) return dist[n]!;
      queue.push(n);
    }
  }
  return -1;
}

/** One shortest path (cells, start first) for `player`, or null. */
function qrPath(state: QuoridorState, player: 1 | 2): number[] | null {
  const start = player === 1 ? state.p1 : state.p2;
  const goalRow = player === 1 ? 0 : 8;
  const parent = new Array<number>(81).fill(-2);
  parent[start] = -1;
  const queue = [start];
  let goal = -1;
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (Math.floor(cur / 9) === goalRow) {
      goal = cur;
      break;
    }
    for (const n of qrNeighbors(state, cur)) {
      if ((parent[n] ?? -2) !== -2) continue;
      parent[n] = cur;
      queue.push(n);
    }
  }
  if (goal === -1) return null;
  const path: number[] = [];
  let cur = goal;
  while (cur !== -1) {
    path.unshift(cur);
    cur = parent[cur] ?? -1;
  }
  return path;
}

/** The winner once a pawn reaches its goal row, null while playing. */
export function qrWinner(state: QuoridorState): 1 | 2 | null {
  if (Math.floor(state.p1 / 9) === 0) return 1;
  if (Math.floor(state.p2 / 9) === 8) return 2;
  return null;
}

/** Destination cells for the side to move's pawn (jumps included). */
export function qrPawnMoves(state: QuoridorState): number[] {
  const me = state.turn === 1 ? state.p1 : state.p2;
  const opp = state.turn === 1 ? state.p2 : state.p1;
  const out: number[] = [];
  for (const n of qrNeighbors(state, me)) {
    if (n !== opp) {
      out.push(n);
      continue;
    }
    const dr = Math.floor(n / 9) - Math.floor(me / 9);
    const dc = (n % 9) - (me % 9);
    const jr = Math.floor(n / 9) + dr;
    const jc = (n % 9) + dc;
    let jumped = false;
    if (jr >= 0 && jr <= 8 && jc >= 0 && jc <= 8) {
      const land = jr * 9 + jc;
      if (!qrEdgeBlocked(state, n, land)) {
        out.push(land);
        jumped = true;
      }
    }
    if (!jumped) {
      for (const s of qrNeighbors(state, n)) {
        if (s !== me && s !== n && !out.includes(s)) out.push(s);
      }
    }
  }
  return out;
}

/** May the side to move place this wall? (Stock, overlap/crossing,
 * and both players must keep a path to their goal row.) */
export function qrWallLegal(state: QuoridorState, kind: "h" | "v", idx: number): boolean {
  if (idx < 0 || idx > 63) return false;
  if ((state.wallsLeft[state.turn - 1] ?? 0) <= 0) return false;
  const c = idx % 8;
  if (kind === "h") {
    if (state.hWalls[idx] || state.vWalls[idx]) return false;
    if (c > 0 && (state.hWalls[idx - 1] ?? false)) return false;
    if (c < 7 && (state.hWalls[idx + 1] ?? false)) return false;
  } else {
    if (state.vWalls[idx] || state.hWalls[idx]) return false;
    if (idx >= 8 && (state.vWalls[idx - 8] ?? false)) return false;
    if (idx < 56 && (state.vWalls[idx + 8] ?? false)) return false;
  }
  const trial: QuoridorState = {
    ...state,
    hWalls: [...state.hWalls],
    vWalls: [...state.vWalls],
  };
  if (kind === "h") trial.hWalls[idx] = true;
  else trial.vWalls[idx] = true;
  return qrShortest(trial, 1) !== -1 && qrShortest(trial, 2) !== -1;
}

/** All legal moves for the side to move, encoded ("m<cell>", "h<i>", "v<i>"). */
export function qrLegalMoves(state: QuoridorState): string[] {
  if (qrWinner(state) !== null) return [];
  const out = qrPawnMoves(state).map((cell) => `m${cell}`);
  if ((state.wallsLeft[state.turn - 1] ?? 0) > 0) {
    for (let i = 0; i < 64; i++) {
      if (qrWallLegal(state, "h", i)) out.push(`h${i}`);
      if (qrWallLegal(state, "v", i)) out.push(`v${i}`);
    }
  }
  return out;
}

/** Apply an encoded Quoridor move; null when illegal. */
export function qrApplyMove(state: QuoridorState, encoded: string): QuoridorState | null {
  if (!/^[mhv]\d{1,2}$/.test(encoded)) return null;
  if (!qrLegalMoves(state).includes(encoded)) return null;
  const next: QuoridorState = {
    p1: state.p1,
    p2: state.p2,
    hWalls: [...state.hWalls],
    vWalls: [...state.vWalls],
    wallsLeft: [state.wallsLeft[0] ?? 0, state.wallsLeft[1] ?? 0],
    turn: state.turn === 1 ? 2 : 1,
  };
  const idx = Number(encoded.slice(1));
  if (encoded[0] === "m") {
    if (state.turn === 1) next.p1 = idx;
    else next.p2 = idx;
  } else {
    if (encoded[0] === "h") next.hWalls[idx] = true;
    else next.vWalls[idx] = true;
    next.wallsLeft[state.turn - 1] = (next.wallsLeft[state.turn - 1] ?? 0) - 1;
  }
  return next;
}

/** Replay a move list from the initial position; null if any move is illegal. */
export function qrReplay(encodedMoves: string[]): QuoridorState | null {
  let state = initialQuoridorState();
  for (const enc of encodedMoves) {
    const next = qrApplyMove(state, enc);
    if (!next) return null;
    state = next;
  }
  return state;
}

/**
 * The computer's Quoridor move (encoded). Every level can step along
 * its shortest path; medium and hard also weigh wall placements that
 * lengthen the opponent's path more than their own, with hard looking
 * at every wall near the opponent's route.
 */
export function qrBestMove(state: QuoridorState, difficulty: "easy" | "normal" | "hard"): string | null {
  const pawnMoves = qrPawnMoves(state);
  if (pawnMoves.length === 0 || qrWinner(state) !== null) return null;
  const me = state.turn;
  const opp: 1 | 2 = me === 1 ? 2 : 1;
  const randomPawn = () => `m${pawnMoves[Math.floor(Math.random() * pawnMoves.length)]!}`;
  if (difficulty === "easy" && Math.random() < 0.3) return randomPawn();

  const evaluate = (s: QuoridorState): number => {
    const myDist = qrShortest(s, me);
    const opDist = qrShortest(s, opp);
    if (myDist === -1 || opDist === -1) return -Infinity;
    return (opDist - myDist) * 10
      + ((s.wallsLeft[me - 1] ?? 0) - (s.wallsLeft[opp - 1] ?? 0)) * 0.4;
  };

  const candidates: string[] = pawnMoves.map((cell) => `m${cell}`);
  if (difficulty !== "easy" && (state.wallsLeft[me - 1] ?? 0) > 0) {
    // Wall candidates: anchors touching the opponent's shortest path.
    const path = qrPath(state, opp) ?? [];
    const anchors = new Set<number>();
    for (const cell of path) {
      const r = Math.floor(cell / 9);
      const c = cell % 9;
      for (const [ar, ac] of [[r, c], [r - 1, c], [r, c - 1], [r - 1, c - 1]] as const) {
        if (ar >= 0 && ar <= 7 && ac >= 0 && ac <= 7) anchors.add(ar * 8 + ac);
      }
    }
    const list = [...anchors];
    const picked = difficulty === "hard" ? list : list.slice(0, 10);
    for (const idx of picked) {
      if (qrWallLegal(state, "h", idx)) candidates.push(`h${idx}`);
      if (qrWallLegal(state, "v", idx)) candidates.push(`v${idx}`);
    }
  }

  let bestMove = candidates[0]!;
  let best = -Infinity;
  for (const enc of candidates) {
    const next = qrApplyMove(state, enc);
    if (!next) continue;
    const value = evaluate(next) + Math.random() * (difficulty === "hard" ? 0.6 : 1.6);
    if (value > best) {
      best = value;
      bestMove = enc;
    }
  }
  return bestMove;
}

// ========================= Snakes & Ladders ===========================
//
// The classic race to square 100 on a 10×10 board. The dice is not
// random at runtime: it is a pure function of the replayed state
// (both positions, the side to move and the roll count), so the
// server and both clients compute the very same roll for every
// "roll" move and nobody can pick a favourable number. Rolling a six
// earns another turn. Overshooting square 100 bounces back, ladders
// climb and snakes slide — the standard map below.

export const SL_LADDERS: Record<number, number> = {
  2: 38, 4: 14, 9: 31, 21: 42, 28: 84, 36: 44, 51: 67, 71: 91, 80: 100,
};

export const SL_SNAKES: Record<number, number> = {
  16: 6, 47: 26, 49: 11, 56: 53, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 98: 78,
};

export interface SnakesState {
  /** Token squares: 0 = the start (off the board), 1..100 on it. */
  pos: [number, number];
  turn: 1 | 2;
  /** How many rolls the game has seen — part of the dice seed. */
  rolls: number;
  /** The most recent roll (0 before the first one), for display. */
  lastDice: number;
}

export function initialSnakesState(): SnakesState {
  return { pos: [0, 0], turn: 1, rolls: 0, lastDice: 0 };
}

/** The deterministic dice value (1..6) for the side to move now. */
export function slDice(state: SnakesState): number {
  const s = `emtehanak-snakes:${state.pos[0]},${state.pos[1]},${state.turn},${state.rolls}`;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (Math.abs(h) % 6) + 1;
}

/** The winner once a token sits on square 100, null while playing. */
export function slWinner(state: SnakesState): 1 | 2 | null {
  if (state.pos[0] === 100) return 1;
  if (state.pos[1] === 100) return 2;
  return null;
}

/** Roll the dice for the side to move and advance their token. */
export function slApplyRoll(state: SnakesState): SnakesState | null {
  if (slWinner(state) !== null) return null;
  const d = slDice(state);
  const me = state.turn;
  let target = (state.pos[me - 1] ?? 0) + d;
  if (target > 100) target = 100 - (target - 100);
  target = SL_LADDERS[target] ?? SL_SNAKES[target] ?? target;
  const pos: [number, number] = [state.pos[0] ?? 0, state.pos[1] ?? 0];
  pos[me - 1] = target;
  return {
    pos,
    // A six rolls again; a finished game keeps the turn with the winner.
    turn: target === 100 || d === 6 ? me : me === 1 ? 2 : 1,
    rolls: state.rolls + 1,
    lastDice: d,
  };
}

/** Replay a move list (every entry must be "roll"); null otherwise. */
export function slReplay(encodedMoves: string[]): SnakesState | null {
  let state = initialSnakesState();
  for (const enc of encodedMoves) {
    if (enc !== "roll") return null;
    const next = slApplyRoll(state);
    if (!next) return null;
    state = next;
  }
  return state;
}

// ====================== shared online-match helpers ======================

/** Whose turn a move list implies: even length = host (first player). */
export function boardTurnOf(moveCount: number): "host" | "guest" {
  return moveCount % 2 === 0 ? "host" : "guest";
}

/**
 * The side to move in a match, derived by replaying its move list
 * through the game's full rules. For games where turns strictly
 * alternate this equals `boardTurnOf(moves.length)`; Mancala and
 * Dots & Boxes can grant the mover another turn (last stone in the
 * store / a completed box), so only the replayed state knows whose
 * turn it really is. Returns null when the list does not replay.
 */
export function boardSideToMove(game: BoardGameKind, moves: string[]): "host" | "guest" | null {
  switch (game) {
    case "chess": {
      const state = chessReplay(moves);
      return state ? (state.turn === "w" ? "host" : "guest") : null;
    }
    case "checkers": {
      const state = ckReplay(moves);
      return state ? (state.turn === 1 ? "host" : "guest") : null;
    }
    case "othello": {
      const state = otReplay(moves);
      return state ? (state.turn === 1 ? "host" : "guest") : null;
    }
    case "mancala": {
      const state = mcReplay(moves);
      return state ? (state.turn === 1 ? "host" : "guest") : null;
    }
    case "dots": {
      const state = dbReplay(moves);
      return state ? (state.turn === 1 ? "host" : "guest") : null;
    }
    case "snakes": {
      // Rolling a six earns another roll — only the replay knows.
      const state = slReplay(moves);
      return state ? (state.turn === 1 ? "host" : "guest") : null;
    }
    default:
      // connect4 / tictactoe / gomoku / breakthrough / ultimate /
      // quoridor: turns strictly alternate.
      return boardTurnOf(moves.length);
  }
}

/**
 * Validate and apply one encoded move to a match's move list.
 * Returns the outcome after the move, or null when the move is illegal
 * for the current position.
 */
export function boardApplyEncoded(
  game: BoardGameKind,
  moves: string[],
  encoded: string,
): { moves: string[]; over: boolean; winnerSide: "host" | "guest" | "draw" | null } | null {
  const side = boardTurnOf(moves.length);
  const playerNum = side === "host" ? 1 : 2;
  if (game === "chess") {
    const state = chessReplay(moves);
    if (!state) return null;
    if (chessStatus(state).over) return null;
    const move = chessFindMove(state, encoded);
    if (!move) return null;
    const next = chessApplyToState(state, move);
    const status = chessStatus(next);
    const nextMoves = [...moves, encoded];
    if (!status.over) return { moves: nextMoves, over: false, winnerSide: null };
    if (status.result === "checkmate") {
      return { moves: nextMoves, over: true, winnerSide: status.winner === "w" ? "host" : "guest" };
    }
    return { moves: nextMoves, over: true, winnerSide: "draw" };
  }
  if (game === "connect4") {
    if (!/^[0-6]$/.test(encoded)) return null;
    let board = initialC4Board();
    for (let i = 0; i < moves.length; i++) {
      const applied = c4Apply(board, Number(moves[i]), i % 2 === 0 ? 1 : 2);
      if (!applied) return null;
      board = applied;
    }
    if (c4Winner(board) !== null) return null;
    const next = c4Apply(board, Number(encoded), playerNum);
    if (!next) return null;
    const winner = c4Winner(next);
    const nextMoves = [...moves, encoded];
    if (winner === null) return { moves: nextMoves, over: false, winnerSide: null };
    return { moves: nextMoves, over: true, winnerSide: winner === 0 ? "draw" : winner === 1 ? "host" : "guest" };
  }
  if (game === "checkers") {
    const state = ckReplay(moves);
    if (!state) return null;
    if (ckStatus(state).over) return null;
    const move = ckFindMove(state, encoded);
    if (!move) return null;
    const next = ckApplyMove(state, move);
    const status = ckStatus(next);
    const nextMoves = [...moves, encoded];
    if (!status.over) return { moves: nextMoves, over: false, winnerSide: null };
    return { moves: nextMoves, over: true, winnerSide: status.winner === 1 ? "host" : "guest" };
  }
  if (game === "othello") {
    const state = otReplay(moves);
    if (!state) return null;
    if (otWinner(state.board) !== null) return null;
    const nextMoves = [...moves, encoded];
    if (encoded === "pass") {
      // A pass is legal only when the side to move truly has no placement.
      if (otLegalMoves(state.board, state.turn).length > 0) return null;
      return { moves: nextMoves, over: false, winnerSide: null };
    }
    if (!/^\d{1,2}$/.test(encoded)) return null;
    const next = otApply(state.board, Number(encoded), state.turn);
    if (!next) return null;
    const winner = otWinner(next);
    if (winner === null) return { moves: nextMoves, over: false, winnerSide: null };
    return { moves: nextMoves, over: true, winnerSide: winner === 0 ? "draw" : winner === 1 ? "host" : "guest" };
  }
  if (game === "gomoku") {
    if (!/^\d{1,2}$/.test(encoded)) return null;
    const board = new Array<number>(GM_SIZE * GM_SIZE).fill(0);
    for (let i = 0; i < moves.length; i++) {
      const cell = Number(moves[i]);
      if ((board[cell] ?? 0) !== 0) return null;
      board[cell] = i % 2 === 0 ? 1 : 2;
    }
    if (gmWinner(board) !== null) return null;
    const next = gmApply(board, Number(encoded), playerNum);
    if (!next) return null;
    const winner = gmWinner(next);
    const nextMoves = [...moves, encoded];
    if (winner === null) return { moves: nextMoves, over: false, winnerSide: null };
    return { moves: nextMoves, over: true, winnerSide: winner === 0 ? "draw" : winner === 1 ? "host" : "guest" };
  }
  if (game === "mancala") {
    const state = mcReplay(moves);
    if (!state) return null;
    if (mcWinner(state) !== null) return null;
    if (!/^\d{1,2}$/.test(encoded)) return null;
    const next = mcApplyMove(state, Number(encoded));
    if (!next) return null;
    const winner = mcWinner(next);
    const nextMoves = [...moves, encoded];
    if (winner === null) return { moves: nextMoves, over: false, winnerSide: null };
    return { moves: nextMoves, over: true, winnerSide: winner === 0 ? "draw" : winner === 1 ? "host" : "guest" };
  }
  if (game === "dots") {
    const state = dbReplay(moves);
    if (!state) return null;
    if (dbWinner(state) !== null) return null;
    if (!/^\d{1,2}$/.test(encoded)) return null;
    const next = dbApplyMove(state, Number(encoded));
    if (!next) return null;
    const winner = dbWinner(next);
    const nextMoves = [...moves, encoded];
    if (winner === null) return { moves: nextMoves, over: false, winnerSide: null };
    return { moves: nextMoves, over: true, winnerSide: winner === 0 ? "draw" : winner === 1 ? "host" : "guest" };
  }
  if (game === "breakthrough") {
    const state = btReplay(moves);
    if (!state) return null;
    if (btWinner(state) !== null) return null;
    const move = btFindMove(state, encoded);
    if (!move) return null;
    const next = btApplyMove(state, move);
    const winner = btWinner(next);
    const nextMoves = [...moves, encoded];
    if (winner === null) return { moves: nextMoves, over: false, winnerSide: null };
    return { moves: nextMoves, over: true, winnerSide: winner === 1 ? "host" : "guest" };
  }
  if (game === "ultimate") {
    const state = utReplay(moves);
    if (!state) return null;
    if (utWinner(state) !== null) return null;
    if (!/^\d{1,2}$/.test(encoded)) return null;
    const next = utApply(state, Number(encoded));
    if (!next) return null;
    const winner = utWinner(next);
    const nextMoves = [...moves, encoded];
    if (winner === null) return { moves: nextMoves, over: false, winnerSide: null };
    return { moves: nextMoves, over: true, winnerSide: winner === 0 ? "draw" : winner === 1 ? "host" : "guest" };
  }
  if (game === "quoridor") {
    const state = qrReplay(moves);
    if (!state) return null;
    if (qrWinner(state) !== null) return null;
    const next = qrApplyMove(state, encoded);
    if (!next) return null;
    const winner = qrWinner(next);
    const nextMoves = [...moves, encoded];
    if (winner === null) return { moves: nextMoves, over: false, winnerSide: null };
    return { moves: nextMoves, over: true, winnerSide: winner === 1 ? "host" : "guest" };
  }
  if (game === "snakes") {
    const state = slReplay(moves);
    if (!state) return null;
    if (slWinner(state) !== null) return null;
    if (encoded !== "roll") return null;
    const next = slApplyRoll(state);
    if (!next) return null;
    const winner = slWinner(next);
    const nextMoves = [...moves, encoded];
    if (winner === null) return { moves: nextMoves, over: false, winnerSide: null };
    return { moves: nextMoves, over: true, winnerSide: winner === 1 ? "host" : "guest" };
  }
  // tictactoe
  if (!/^[0-8]$/.test(encoded)) return null;
  const board = new Array<number>(9).fill(0);
  for (let i = 0; i < moves.length; i++) {
    const cell = Number(moves[i]);
    if ((board[cell] ?? 0) !== 0) return null;
    board[cell] = i % 2 === 0 ? 1 : 2;
  }
  if (xoWinner(board) !== null) return null;
  const cell = Number(encoded);
  if ((board[cell] ?? 0) !== 0) return null;
  board[cell] = playerNum;
  const winner = xoWinner(board);
  const nextMoves = [...moves, encoded];
  if (winner === null) return { moves: nextMoves, over: false, winnerSide: null };
  return { moves: nextMoves, over: true, winnerSide: winner === 0 ? "draw" : winner === 1 ? "host" : "guest" };
}
