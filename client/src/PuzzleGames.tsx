// ألعاب ذهنية — real puzzle games (Sudoku, 2048, Minesweeper) on the
// platform's shared points system. Each finished round is recorded with
// `recordPuzzleResult`, which awards the points server-side from the
// game's own scoring table, so puzzle play moves the student's level,
// rank, quests and weekly league like every other game.

import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
Bomb, Check, ChevronLeft, ChevronRight, Eraser, Flag, Grid3x3, LayoutGrid,
Play, RotateCcw, Trophy,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
export type PuzzleKind = "sudoku" | "g2048" | "minesweeper";
type Difficulty = "easy" | "normal" | "hard";

function numFmt(lang: Lang): Intl.NumberFormat {
  return new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
}

interface FinishInfo {
  won: boolean;
  pointsAwarded: number | null; // null = not signed in / not saved
}

function DifficultyPicker({ lang, value, onChange }: {
  lang: Lang;
  value: Difficulty;
  onChange: (d: Difficulty) => void;
}) {
  const opts: { id: Difficulty; key: "diffEasy" | "diffNormal" | "diffHard" }[] = [
    { id: "easy", key: "diffEasy" },
    { id: "normal", key: "diffNormal" },
    { id: "hard", key: "diffHard" },
  ];
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm font-bold text-dim">{t(lang, "puzzleDifficulty")}</span>
      <div className="flex gap-1.5">
        {opts.map((o) => (
          <button key={o.id} type="button" onClick={() => onChange(o.id)}
            aria-pressed={value === o.id}
            className={`rounded-full px-3 py-1.5 text-sm font-bold ${value === o.id ? "bg-accent text-white" : "border border-line bg-surface text-ink"}`}>
            {t(lang, o.key)}
          </button>
        ))}
      </div>
    </div>
  );
}

function FinishBanner({ lang, info, onAgain, onBack }: {
  lang: Lang;
  info: FinishInfo;
  onAgain: () => void;
  onBack: () => void;
}) {
  const nf = numFmt(lang);
  return (
    <div className="pop-in mt-4 rounded-3xl border border-line bg-surface p-4 text-center shadow-sm">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
        <Trophy className="h-6 w-6" />
      </div>
      <p className="mt-2 font-display text-lg font-bold">
        {info.pointsAwarded !== null
          ? t(lang, info.won ? "puzzleYouWon" : "puzzleGameOver", { n: nf.format(info.pointsAwarded) })
          : t(lang, info.won ? "puzzleYouWon" : "puzzleGameOver", { n: "0" })}
      </p>
      {info.pointsAwarded !== null && <p className="mt-1 text-sm text-dim">{t(lang, "puzzleSavedNote")}</p>}
      <div className="mt-3 flex justify-center gap-2">
        <button type="button" onClick={onAgain}
          className="flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 font-bold text-white">
          <RotateCcw className="h-4 w-4" /> {t(lang, "playAgain")}
        </button>
        <button type="button" onClick={onBack}
          className="rounded-xl border border-line bg-surface px-4 py-2.5 font-bold text-ink">
          {t(lang, "backToGames")}
        </button>
      </div>
    </div>
  );
}

// ============================ Sudoku ============================

function sudokuSolution(): number[][] {
  const grid: number[][] = Array.from({ length: 9 }, () => Array(9).fill(0));
  const ok = (r: number, c: number, n: number) => {
    for (let i = 0; i < 9; i++) {
      if (grid[r]![i] === n || grid[i]![c] === n) return false;
    }
    const br = Math.floor(r / 3) * 3;
    const bc = Math.floor(c / 3) * 3;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (grid[br + i]![bc + j] === n) return false;
    return true;
  };
  const fill = (pos: number): boolean => {
    if (pos === 81) return true;
    const r = Math.floor(pos / 9);
    const c = pos % 9;
    const nums = [1, 2, 3, 4, 5, 6, 7, 8, 9].sort(() => Math.random() - 0.5);
    for (const n of nums) {
      if (ok(r, c, n)) {
        grid[r]![c] = n;
        if (fill(pos + 1)) return true;
        grid[r]![c] = 0;
      }
    }
    return false;
  };
  fill(0);
  return grid;
}

function makeSudokuPuzzle(diff: Difficulty): { solution: number[][]; given: boolean[][]; grid: number[][] } {
  const solution = sudokuSolution();
  const remove = diff === "easy" ? 34 : diff === "normal" ? 46 : 54;
  const grid = solution.map((row) => [...row]);
  const given = Array.from({ length: 9 }, () => Array(9).fill(true));
  const cells = Array.from({ length: 81 }, (_, i) => i).sort(() => Math.random() - 0.5);
  for (let i = 0; i < remove; i++) {
    const idx = cells[i]!;
    const r = Math.floor(idx / 9);
    const c = idx % 9;
    grid[r]![c] = 0;
    given[r]![c] = false;
  }
  return { solution, given, grid };
}

function SudokuGame({ lang, difficulty, onFinish }: {
  lang: Lang;
  difficulty: Difficulty;
  onFinish: (won: boolean, score: number) => void;
}) {
  const nf = numFmt(lang);
  const [puzzle, setPuzzle] = useState(() => makeSudokuPuzzle(difficulty));
  const { solution, given } = puzzle;
  const [grid, setGrid] = useState<number[][]>(() => puzzle.grid);
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [wrongCell, setWrongCell] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const startedAt = useRef(Date.now());
  const finishedRef = useRef(false);

  const restart = useCallback(() => {
    const p = makeSudokuPuzzle(difficulty);
    setPuzzle(p);
    setGrid(p.grid);
    setSelected(null);
    setMistakes(0);
    setDone(false);
    finishedRef.current = false;
    startedAt.current = Date.now();
  }, [difficulty]);

  useEffect(() => { restart(); }, [restart]);

  const finish = (won: boolean) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setDone(true);
    onFinish(won, 0);
  };

  const place = (n: number) => {
    if (done || !selected) return;
    const [r, c] = selected;
    if (given[r]![c] || grid[r]![c] !== 0) return;
    if (solution[r]![c] === n) {
      const next = grid.map((row) => [...row]);
      next[r]![c] = n;
      setGrid(next);
      if (next.every((row, ri) => row.every((v, ci) => v === solution[ri]![ci]))) finish(true);
    } else {
      const m = mistakes + 1;
      setMistakes(m);
      setWrongCell(`${r}-${c}`);
      window.setTimeout(() => setWrongCell(null), 600);
      if (m >= 3) finish(false);
    }
  };

  const erase = () => {
    if (done || !selected) return;
    const [r, c] = selected;
    if (given[r]![c]) return;
    const next = grid.map((row) => [...row]);
    next[r]![c] = 0;
    setGrid(next);
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="font-bold" style={{ color: mistakes > 0 ? "var(--bad)" : undefined }}>
          {t(lang, "puzzleMistakes", { n: nf.format(mistakes) })}
        </span>
        <button type="button" onClick={restart}
          className="flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1.5 font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {t(lang, "puzzleNewGame")}
        </button>
      </div>
      <div className="mx-auto grid w-full max-w-sm grid-cols-9 overflow-hidden rounded-xl border-2 border-line bg-surface" dir="ltr">
        {grid.map((row, r) =>
          row.map((v, c) => {
            const isSel = selected?.[0] === r && selected?.[1] === c;
            const isWrong = wrongCell === `${r}-${c}`;
            return (
              <button key={`${r}-${c}`} type="button"
                onClick={() => setSelected([r, c])}
                aria-label={`R${r + 1}C${c + 1}`}
                className="flex aspect-square items-center justify-center border text-lg"
                style={{
                  borderColor: "var(--border)",
                  borderRightWidth: c % 3 === 2 && c !== 8 ? 2 : 1,
                  borderBottomWidth: r % 3 === 2 && r !== 8 ? 2 : 1,
                  background: isWrong ? "var(--bad-soft)" : isSel ? "var(--accent-soft)" : undefined,
                  color: given[r]![c] ? "var(--text)" : "var(--accent)",
                  fontWeight: given[r]![c] ? 800 : 600,
                }}>
                {v !== 0 ? v : ""}
              </button>
            );
          }),
        )}
      </div>
      <div className="mx-auto mt-3 grid w-full max-w-sm grid-cols-9 gap-1.5" dir="ltr">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <button key={n} type="button" onClick={() => place(n)}
            className="flex aspect-square items-center justify-center rounded-xl bg-accent font-display text-lg font-black text-white">
            {n}
          </button>
        ))}
      </div>
      <button type="button" onClick={erase}
        className="mx-auto mt-2 flex items-center gap-1.5 rounded-xl border border-line bg-surface px-4 py-2 font-bold text-ink">
        <Eraser className="h-4 w-4" /> {t(lang, "puzzleClearCell")}
      </button>
      {done && <p className="mt-3 text-center text-sm font-bold text-dim">{t(lang, "puzzleNewGame")} ↺</p>}
    </div>
  );
}

// ============================ 2048 ============================

type Grid2048 = number[][];

function spawnTile(g: Grid2048): Grid2048 {
  const empty: [number, number][] = [];
  g.forEach((row, r) => row.forEach((v, c) => { if (v === 0) empty.push([r, c]); }));
  if (empty.length === 0) return g;
  const next = g.map((row) => [...row]);
  const [r, c] = empty[Math.floor(Math.random() * empty.length)]!;
  next[r]![c] = Math.random() < 0.9 ? 2 : 4;
  return next;
}

function freshGrid2048(): Grid2048 {
  const g: Grid2048 = Array.from({ length: 4 }, () => Array(4).fill(0));
  return spawnTile(spawnTile(g));
}

function slideRow(row: number[]): { row: number[]; gained: number } {
  const tiles = row.filter((v) => v !== 0);
  const out: number[] = [];
  let gained = 0;
  for (let i = 0; i < tiles.length; i++) {
    if (i + 1 < tiles.length && tiles[i] === tiles[i + 1]) {
      const merged = tiles[i]! * 2;
      out.push(merged);
      gained += merged;
      i++;
    } else {
      out.push(tiles[i]!);
    }
  }
  while (out.length < 4) out.push(0);
  return { row: out, gained };
}

function moveGrid(g: Grid2048, dir: "left" | "right" | "up" | "down"): { grid: Grid2048; gained: number; moved: boolean } {
  const rot = (m: Grid2048) => m[0]!.map((_, i) => m.map((row) => row[i]!));
  let work = g.map((row) => [...row]);
  if (dir === "right") work = work.map((row) => [...row].reverse());
  if (dir === "up") work = rot(work);
  if (dir === "down") work = rot(work).map((row) => [...row].reverse());
  let gained = 0;
  const slid = work.map((row) => {
    const res = slideRow(row);
    gained += res.gained;
    return res.row;
  });
  let out = slid;
  if (dir === "right") out = out.map((row) => [...row].reverse());
  if (dir === "up") out = rot(out);
  if (dir === "down") out = rot(out.map((row) => [...row].reverse()));
  const moved = JSON.stringify(out) !== JSON.stringify(g);
  return { grid: moved ? spawnTile(out) : out, gained, moved };
}

function canMove(g: Grid2048): boolean {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (g[r]![c] === 0) return true;
      if (c < 3 && g[r]![c] === g[r]![c + 1]) return true;
      if (r < 3 && g[r]![c] === g[r + 1]![c]) return true;
    }
  }
  return false;
}

const TILE_COLORS: Record<number, string> = {
  2: "#eee4da", 4: "#ede0c8", 8: "#f2b179", 16: "#f59563", 32: "#f67c5f",
  64: "#f65e3b", 128: "#edcf72", 256: "#edcc61", 512: "#edc850",
  1024: "#edc53f", 2048: "#edc22e",
};

function Game2048({ lang, onFinish }: {
  lang: Lang;
  onFinish: (won: boolean, score: number) => void;
}) {
  const nf = numFmt(lang);
  const [grid, setGrid] = useState<Grid2048>(() => freshGrid2048());
  const [score, setScore] = useState(0);
  const gridRef = useRef(grid);
  const scoreRef = useRef(0);
  const overRef = useRef(false);
  const wonRef = useRef(false);
  const finishedRef = useRef(false);
  const touchRef = useRef<{ x: number; y: number } | null>(null);

  const finish = useCallback((won: boolean, finalScore: number) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    overRef.current = true;
    onFinish(won, finalScore);
  }, [onFinish]);

  const doMove = useCallback((dir: "left" | "right" | "up" | "down") => {
    if (overRef.current) return;
    const res = moveGrid(gridRef.current, dir);
    if (!res.moved) return;
    gridRef.current = res.grid;
    setGrid(res.grid);
    const newScore = scoreRef.current + res.gained;
    scoreRef.current = newScore;
    setScore(newScore);
    const flat = res.grid.flat();
    if (!wonRef.current && flat.includes(2048)) {
      wonRef.current = true;
      window.setTimeout(() => finish(true, newScore), 350);
    } else if (!canMove(res.grid)) {
      window.setTimeout(() => finish(wonRef.current, newScore), 350);
    }
  }, [finish]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const map: Record<string, "left" | "right" | "up" | "down"> = {
        ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down",
      };
      const dir = map[e.key];
      if (dir) {
        e.preventDefault();
        doMove(dir);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doMove]);

  const restart = () => {
    const g = freshGrid2048();
    gridRef.current = g;
    setGrid(g);
    scoreRef.current = 0;
    setScore(0);
    overRef.current = false;
    wonRef.current = false;
    finishedRef.current = false;
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="font-display text-lg font-black">{t(lang, "puzzleScore", { n: nf.format(score) })}</span>
        <button type="button" onClick={restart}
          className="flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {t(lang, "puzzleNewGame")}
        </button>
      </div>
      <div className="mx-auto grid w-full max-w-sm grid-cols-4 gap-2 rounded-2xl p-2" dir="ltr"
        style={{ background: "#bbada0", touchAction: "none" }}
        onPointerDown={(e) => { touchRef.current = { x: e.clientX, y: e.clientY }; }}
        onPointerUp={(e) => {
          const start = touchRef.current;
          touchRef.current = null;
          if (!start) return;
          const dx = e.clientX - start.x;
          const dy = e.clientY - start.y;
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
          doMove(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
        }}>
        {grid.flatMap((row, r) =>
          row.map((v, c) => (
            <div key={`${r}-${c}`} className="flex aspect-square items-center justify-center rounded-lg font-display font-black"
              style={{
                background: v === 0 ? "rgba(238,228,218,0.35)" : (TILE_COLORS[v] ?? "#3c3a32"),
                color: v <= 4 ? "#776e65" : "#f9f6f2",
                fontSize: v >= 1024 ? 18 : v >= 128 ? 22 : 26,
              }}>
              {v !== 0 ? v : ""}
            </div>
          )),
        )}
      </div>
      <div className="mx-auto mt-3 grid w-40 grid-cols-3 gap-1.5" dir="ltr">
        <span />
        <button type="button" onClick={() => doMove("up")} aria-label="Up" className="flex h-11 items-center justify-center rounded-xl bg-accent text-white">↑</button>
        <span />
        <button type="button" onClick={() => doMove("left")} aria-label="Left" className="flex h-11 items-center justify-center rounded-xl bg-accent text-white">←</button>
        <button type="button" onClick={() => doMove("down")} aria-label="Down" className="flex h-11 items-center justify-center rounded-xl bg-accent text-white">↓</button>
        <button type="button" onClick={() => doMove("right")} aria-label="Right" className="flex h-11 items-center justify-center rounded-xl bg-accent text-white">→</button>
      </div>
    </div>
  );
}

// ============================ Minesweeper ============================

interface MineCell {
  mine: boolean;
  revealed: boolean;
  flagged: boolean;
  around: number;
}

const MINE_CONFIG: Record<Difficulty, { rows: number; cols: number; mines: number }> = {
  easy: { rows: 9, cols: 9, mines: 10 },
  normal: { rows: 12, cols: 12, mines: 24 },
  hard: { rows: 14, cols: 14, mines: 40 },
};

function MinesweeperGame({ lang, difficulty, onFinish }: {
  lang: Lang;
  difficulty: Difficulty;
  onFinish: (won: boolean, score: number) => void;
}) {
  const nf = numFmt(lang);
  const cfg = MINE_CONFIG[difficulty];
  const [round, setRound] = useState(0);
  const [cells, setCells] = useState<MineCell[]>([]);
  const [started, setStarted] = useState(false);
  const [flagMode, setFlagMode] = useState(false);
  const [over, setOver] = useState(false);
  const finishedRef = useRef(false);

  const newBoard = useCallback(() => {
    setCells(Array.from({ length: cfg.rows * cfg.cols }, () => ({ mine: false, revealed: false, flagged: false, around: 0 })));
    setStarted(false);
    setOver(false);
    finishedRef.current = false;
  }, [cfg]);

  useEffect(() => { newBoard(); }, [newBoard, difficulty, round]);

  const neighbors = (idx: number): number[] => {
    const r = Math.floor(idx / cfg.cols);
    const c = idx % cfg.cols;
    const out: number[] = [];
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < cfg.rows && nc >= 0 && nc < cfg.cols) out.push(nr * cfg.cols + nc);
      }
    }
    return out;
  };

  const plant = (board: MineCell[], safeIdx: number): MineCell[] => {
    const next = board.map((cell) => ({ ...cell }));
    const safe = new Set([safeIdx, ...neighbors(safeIdx)]);
    let placed = 0;
    while (placed < cfg.mines) {
      const idx = Math.floor(Math.random() * next.length);
      if (safe.has(idx) || next[idx]!.mine) continue;
      next[idx]!.mine = true;
      placed++;
    }
    next.forEach((cell, idx) => {
      cell.around = neighbors(idx).filter((n) => next[n]!.mine).length;
    });
    return next;
  };

  const finish = (won: boolean, board: MineCell[]) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setOver(true);
    const revealedSafe = board.filter((c) => c.revealed && !c.mine).length;
    onFinish(won, revealedSafe);
  };

  const tap = (idx: number) => {
    if (over) return;
    let board = cells;
    if (!started) {
      board = plant(cells, idx);
      setStarted(true);
    }
    const cell = board[idx];
    if (!cell) return;
    if (flagMode) {
      if (cell.revealed) return;
      const next = board.map((c) => ({ ...c }));
      next[idx]!.flagged = !next[idx]!.flagged;
      setCells(next);
      return;
    }
    if (cell.flagged || cell.revealed) return;
    const next = board.map((c) => ({ ...c }));
    if (cell.mine) {
      next.forEach((c) => { if (c.mine) c.revealed = true; });
      setCells(next);
      finish(false, next);
      return;
    }
    // Flood reveal.
    const stack = [idx];
    while (stack.length > 0) {
      const cur = stack.pop()!;
      const cc = next[cur]!;
      if (cc.revealed || cc.flagged || cc.mine) continue;
      cc.revealed = true;
      if (cc.around === 0) stack.push(...neighbors(cur));
    }
    setCells(next);
    const totalSafe = cfg.rows * cfg.cols - cfg.mines;
    const revealedSafe = next.filter((c) => c.revealed && !c.mine).length;
    if (revealedSafe >= totalSafe) finish(true, next);
  };

  const flagsUsed = cells.filter((c) => c.flagged).length;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="font-bold">{t(lang, "puzzleMinesLeft", { n: nf.format(Math.max(0, cfg.mines - flagsUsed)) })}</span>
        <button type="button" onClick={() => setFlagMode((f) => !f)} aria-pressed={flagMode}
          className={`flex items-center gap-1 rounded-full px-3 py-1.5 font-bold ${flagMode ? "bg-accent text-white" : "border border-line bg-surface text-ink"}`}>
          <Flag className="h-4 w-4" /> {t(lang, "puzzleFlagMode")}
        </button>
        <button type="button" onClick={() => setRound((r) => r + 1)}
          className="flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1.5 font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {t(lang, "puzzleNewGame")}
        </button>
      </div>
      <div className="mx-auto grid w-full gap-1" dir="ltr"
        style={{ gridTemplateColumns: `repeat(${cfg.cols}, minmax(0,1fr))`, maxWidth: cfg.cols * 34 }}>
        {cells.map((cell, idx) => (
          <button key={idx} type="button" onClick={() => tap(idx)}
            aria-label={`cell ${idx + 1}`}
            className="flex aspect-square items-center justify-center rounded-md text-sm font-black"
            style={{
              background: cell.revealed ? (cell.mine ? "var(--bad-soft)" : "var(--surface-2)") : "var(--accent)",
              color: cell.mine ? "var(--bad)" : cell.around === 1 ? "#1d4fd7" : cell.around === 2 ? "var(--good)" : cell.around >= 3 ? "var(--bad)" : undefined,
              opacity: cell.revealed ? 1 : 0.92,
            }}>
            {cell.revealed
              ? cell.mine
                ? <Bomb className="h-4 w-4" />
                : cell.around > 0
                  ? cell.around
                  : ""
              : cell.flagged
                ? <Flag className="h-3.5 w-3.5 text-white" />
                : ""}
          </button>
        ))}
      </div>
    </div>
  );
}

// ============================ hub ============================

const PUZZLE_META: Record<PuzzleKind, { icon: typeof Grid3x3; nameKey: "puzzleSudoku" | "puzzle2048" | "puzzleMines"; descKey: "puzzleSudokuDesc" | "puzzle2048Desc" | "puzzleMinesDesc" }> = {
  sudoku: { icon: Grid3x3, nameKey: "puzzleSudoku", descKey: "puzzleSudokuDesc" },
  g2048: { icon: LayoutGrid, nameKey: "puzzle2048", descKey: "puzzle2048Desc" },
  minesweeper: { icon: Bomb, nameKey: "puzzleMines", descKey: "puzzleMinesDesc" },
};

export function PuzzleHome({ lang, token, user, initialGame, onBack }: {
  lang: Lang;
  token: string | null;
  user: MeUser | null;
  initialGame?: PuzzleKind;
  onBack: () => void;
}) {
  const queryClient = useQueryClient();
  const [game, setGame] = useState<PuzzleKind | null>(initialGame ?? null);
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const [finishInfo, setFinishInfo] = useState<FinishInfo | null>(null);
  const [session, setSession] = useState(0);
  const startedAt = useRef(Date.now());
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  useEffect(() => {
    startedAt.current = Date.now();
    setFinishInfo(null);
  }, [game, session, difficulty]);

  const handleFinish = useCallback(async (won: boolean, score: number) => {
    if (!game) return;
    const durationSec = Math.max(0, Math.round((Date.now() - startedAt.current) / 1000));
    if (!token || !user) {
      setFinishInfo({ won, pointsAwarded: null });
      return;
    }
    try {
      const res = await api.recordPuzzleResult({
        token,
        game,
        difficulty,
        won,
        score,
        durationSec,
        localDate: localToday(),
      });
      setFinishInfo({ won, pointsAwarded: res.pointsAwarded });
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
      void queryClient.invalidateQueries({ queryKey: ["leaderboards"] });
      void queryClient.invalidateQueries({ queryKey: ["me"] });
      void queryClient.invalidateQueries({ queryKey: ["quests"] });
    } catch {
      setFinishInfo({ won, pointsAwarded: null });
    }
  }, [game, difficulty, token, user, queryClient]);

  const Meta = game ? PUZZLE_META[game] : null;

  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <button type="button" onClick={game ? () => setGame(null) : onBack}
          aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          {Meta ? <Meta.icon className="h-5 w-5 text-accent" /> : <LayoutGrid className="h-5 w-5 text-accent" />}
          {game ? t(lang, Meta!.nameKey) : t(lang, "puzzlesTitle")}
        </h2>
      </div>

      {!game && (
        <div className="flex flex-col gap-2.5">
          <p className="text-sm leading-relaxed text-dim">{t(lang, "puzzlesDesc")}</p>
          {(Object.keys(PUZZLE_META) as PuzzleKind[]).map((kind) => {
            const M = PUZZLE_META[kind];
            return (
              <button key={kind} type="button" onClick={() => setGame(kind)}
                className="flex w-full items-start gap-3 rounded-3xl border border-line bg-surface p-4 text-start shadow-sm transition active:scale-[0.99]">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
                  <M.icon className="h-5.5 w-5.5" />
                </span>
                <span className="min-w-0">
                  <span className="block font-display font-bold text-ink">{t(lang, M.nameKey)}</span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-dim">{t(lang, M.descKey)}</span>
                </span>
                <Play className="ms-auto h-5 w-5 shrink-0 text-accent" />
              </button>
            );
          })}
        </div>
      )}

      {game && (
        <div>
          {game !== "g2048" && (
            <div className="mb-3">
              <DifficultyPicker lang={lang} value={difficulty} onChange={setDifficulty} />
            </div>
          )}
          {game === "sudoku" && (
            <SudokuGame key={`sudoku-${session}-${difficulty}`} lang={lang} difficulty={difficulty}
              onFinish={(won, score) => void handleFinish(won, score)} />
          )}
          {game === "g2048" && (
            <Game2048 key={`g2048-${session}`} lang={lang}
              onFinish={(won, score) => void handleFinish(won, score)} />
          )}
          {game === "minesweeper" && (
            <MinesweeperGame key={`mines-${session}-${difficulty}`} lang={lang} difficulty={difficulty}
              onFinish={(won, score) => void handleFinish(won, score)} />
          )}
          {finishInfo && (
            <FinishBanner lang={lang} info={finishInfo}
              onAgain={() => setSession((s) => s + 1)}
              onBack={() => setGame(null)} />
          )}
          {!user && (
            <p className="mt-3 flex items-center gap-2 rounded-2xl border border-dashed border-line bg-surface p-3 text-sm text-dim">
              <Check className="h-4 w-4 shrink-0" /> {t(lang, "socialNeedAccount")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
