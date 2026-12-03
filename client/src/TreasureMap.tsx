// خريطة الكنز والإحداثيات — the treasure map & coordinates hunt.
//
// The student becomes a treasure hunter on a drawn desert-island
// map and learns the three real navigation skills of the
// geography / maths curriculum by using them, not by reading
// about them:
//
//  1) The compass (البوصلة) — a tappable compass rose with the
//     eight directions and their true degrees (north 0°, east
//     90°, south 180°, west 270°, diagonals at 45° steps), each
//     direction with its opposite and a real-world tip (the sun
//     rises in the east, the compass needle always points
//     north…), plus a 3×3 direction pad that turns the rose's
//     needle to the picked direction.
//  2) The coordinate grid (شبكة الإحداثيات) — an 8×8 map grid
//     whose columns are letters (أ–ح / A–H) and whose rows are
//     numbers (1–8) counted from the bottom, the school
//     convention: a cell's coordinate is read column first, then
//     row («امشِ في الممر الأول وبعدين اطلع السلم»). In Explore
//     mode the hunter walks the grid with the direction pad and
//     the live coordinate readout follows every step.
//  3) The treasure hunt (صيد الكنز) — two real hunts: follow a
//     written route of direction steps («٣ خطوات شرقًا ثم خطوتان
//     شمالًا») with the pad until you stand on the treasure, or
//     read a bare coordinate clue and tap the exact cell — a
//     wrong tap answers with the compass direction of the
//     treasure from where you tapped, so every miss teaches too.
//
// Landmarks drawn on the map (a palm, an oasis, a mountain and a
// pyramid) are decoration for orientation; the treasure is never
// hidden under one. A 6-question quiz closes the screen. All
// content is built-in curriculum reference data — nothing is
// fetched, no server action, no points; the hunter's totals and
// bests persist device-locally, like the other labs.

import { useState } from "react";
import {
  ArrowDown, ArrowDownLeft, ArrowDownRight, ArrowLeft, ArrowRight,
  ArrowUp, ArrowUpLeft, ArrowUpRight, Check, ChevronLeft, ChevronRight,
  Compass, Eye, Flag, Gem, Lightbulb, Moon, RotateCcw, Sun, Target,
  Trophy, X,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

// ------------------------------------------------------------------
// The eight compass directions — true degrees, grid steps and the
// opposite of each. dr counts rows upward (row 1 is the bottom
// row of the grid), so north is +1 row and south is −1.
// ------------------------------------------------------------------
type DirId = "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "nw";

interface DirInfo {
  id: DirId;
  nameAr: string; nameEn: string;
  deg: number;
  dc: number; dr: number;
  opp: DirId;
  tipAr: string; tipEn: string;
}

const DIRS: DirInfo[] = [
  { id: "n", nameAr: "الشمال", nameEn: "North", deg: 0, dc: 0, dr: 1, opp: "s",
    tipAr: "إبرة البوصلة الحمراء بتشاور دايمًا على الشمال — عشان كده البوصلة هي أول أداة لأي مستكشف.",
    tipEn: "The compass needle's red end always points north — that is why the compass is every explorer's first tool." },
  { id: "ne", nameAr: "الشمال الشرقي", nameEn: "Northeast", deg: 45, dc: 1, dr: 1, opp: "sw",
    tipAr: "اتجاه قطري بين الشمال والشرق بالظبط — على الشبكة يعني خطوة يمين وخطوة لفوق مع بعض.",
    tipEn: "Exactly halfway between north and east — on the grid it means one step right and one step up together." },
  { id: "e", nameAr: "الشرق", nameEn: "East", deg: 90, dc: 1, dr: 0, opp: "w",
    tipAr: "الشمس بتشرق كل يوم من الشرق — لو صحيت بدري وبصيت للشمس هتعرف الشرق من غير بوصلة.",
    tipEn: "The sun rises every day in the east — wake up early, face the sunrise, and you know east without a compass." },
  { id: "se", nameAr: "الجنوب الشرقي", nameEn: "Southeast", deg: 135, dc: 1, dr: -1, opp: "nw",
    tipAr: "في مصر، رياح الخماسين الحارة بتيجي غالبًا من الجنوب والجنوب الشرقي من قلب الصحراء.",
    tipEn: "In Egypt, the hot khamaseen winds mostly blow in from the south and southeast, out of the desert." },
  { id: "s", nameAr: "الجنوب", nameEn: "South", deg: 180, dc: 0, dr: -1, opp: "n",
    tipAr: "صعيد مصر في جنوب البلاد — النيل بيجري من الجنوب للشمال لحد ما يصب في البحر المتوسط.",
    tipEn: "Upper Egypt lies in the south of the country — the Nile flows from south to north until it reaches the Mediterranean Sea." },
  { id: "sw", nameAr: "الجنوب الغربي", nameEn: "Southwest", deg: 225, dc: -1, dr: -1, opp: "ne",
    tipAr: "اتجاه قطري بين الجنوب والغرب — عكسه بالظبط هو الشمال الشرقي.",
    tipEn: "Halfway between south and west — its exact opposite is northeast." },
  { id: "w", nameAr: "الغرب", nameEn: "West", deg: 270, dc: -1, dr: 0, opp: "e",
    tipAr: "الشمس بتغرب كل يوم في الغرب — عكس الشرق بالظبط، وبينهم ١٨٠ درجة.",
    tipEn: "The sun sets every day in the west — the exact opposite of east, 180 degrees apart." },
  { id: "nw", nameAr: "الشمال الغربي", nameEn: "Northwest", deg: 315, dc: -1, dr: 1, opp: "se",
    tipAr: "دلتا النيل في شمال غرب مصر، ورياحها الشمالية الغربية هي اللي بتلطّف جو الساحل في الصيف.",
    tipEn: "The Nile Delta sits in Egypt's northwest, and its northwesterly winds are what cool the coast in summer." },
];

const dirOf = (id: DirId): DirInfo => DIRS.find((d) => d.id === id) ?? (DIRS[0] as DirInfo);

// Direction from one cell to another, by the signs of the gaps.
function dirBetween(from: { c: number; r: number }, to: { c: number; r: number }): DirInfo {
  const dc = Math.sign(to.c - from.c);
  const dr = Math.sign(to.r - from.r);
  return DIRS.find((d) => d.dc === dc && d.dr === dr) ?? (DIRS[0] as DirInfo);
}

// ------------------------------------------------------------------
// The grid: 8 columns (letters) × 8 rows (numbers from the bottom)
// ------------------------------------------------------------------
const COLS_AR = ["أ", "ب", "ج", "د", "هـ", "و", "ز", "ح"];
const COLS_EN = ["A", "B", "C", "D", "E", "F", "G", "H"];

const colName = (lang: Lang, c: number) => (lang === "ar" ? COLS_AR[c] : COLS_EN[c]) ?? "";
const coordName = (lang: Lang, c: number, r: number) =>
  lang === "ar" ? `(${colName(lang, c)}، ${r + 1})` : `(${colName(lang, c)}, ${r + 1})`;

interface Cell { c: number; r: number }
const sameCell = (a: Cell, b: Cell) => a.c === b.c && a.r === b.r;

// Decorative landmarks for orientation — never treasure spots.
const LANDMARKS: { c: number; r: number; kind: "palm" | "oasis" | "mountain" | "pyramid"; nameAr: string; nameEn: string }[] = [
  { c: 1, r: 5, kind: "palm", nameAr: "النخلة", nameEn: "The Palm" },
  { c: 2, r: 2, kind: "oasis", nameAr: "الواحة", nameEn: "The Oasis" },
  { c: 5, r: 6, kind: "mountain", nameAr: "الجبل", nameEn: "The Mountain" },
  { c: 6, r: 1, kind: "pyramid", nameAr: "الهرم", nameEn: "The Pyramid" },
];
const isLandmark = (cell: Cell) => LANDMARKS.some((m) => m.c === cell.c && m.r === cell.r);

function randomTarget(exclude: Cell): Cell {
  for (let tries = 0; tries < 60; tries++) {
    const cell = { c: Math.floor(Math.random() * 8), r: Math.floor(Math.random() * 8) };
    if (!sameCell(cell, exclude) && !isLandmark(cell)) return cell;
  }
  return { c: 7, r: 7 };
}

// ------------------------------------------------------------------
// Persistence — device-local, like the other labs.
// ------------------------------------------------------------------
const LS_KEY = "emtehanak-treasuremap-v1";
interface Progress { found: number; bestCoords: number; bestQuiz: number }
function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<Progress>;
      return { found: p.found ?? 0, bestCoords: p.bestCoords ?? 0, bestQuiz: p.bestQuiz ?? 0 };
    }
  } catch { /* private mode */ }
  return { found: 0, bestCoords: 0, bestQuiz: 0 };
}
function saveProgress(p: Progress) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(p)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// The map drawing. Plot area: x 40..344 (8 × 38), y 16..320 —
// row 0 (row number 1) sits at the BOTTOM, school style.
// ------------------------------------------------------------------
const GX = 40, GY = 16, CELL = 38, GRID = CELL * 8;
const cellX = (c: number) => GX + c * CELL;
const cellTop = (r: number) => GY + (7 - r) * CELL;

function LandmarkGlyph({ kind, x, y }: { kind: string; x: number; y: number }) {
  if (kind === "palm") return (
    <g transform={`translate(${x} ${y})`} aria-hidden="true">
      <path d="M0 12 Q2 2 1 -6" fill="none" stroke="#8a6b3f" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M1 -6 Q-10 -13 -15 -9 M1 -6 Q-6 -15 -11 -14 M1 -6 Q2 -16 8 -15 M1 -6 Q10 -13 14 -8" fill="none" stroke="#3f8a4f" strokeWidth="3" strokeLinecap="round" />
      <circle cx="-2" cy="-3" r="2.4" fill="#b97e10" /><circle cx="4" cy="-2" r="2.4" fill="#b97e10" />
    </g>
  );
  if (kind === "oasis") return (
    <g transform={`translate(${x} ${y})`} aria-hidden="true">
      <ellipse cx="0" cy="6" rx="14" ry="6.5" fill="#4d9fc4" opacity="0.85" />
      <ellipse cx="-3" cy="4.5" rx="7" ry="3" fill="#7fc3e0" />
      <path d="M8 4 Q9 -4 8 -9 M8 -9 Q2 -14 -2 -12 M8 -9 Q13 -14 16 -11" fill="none" stroke="#3f8a4f" strokeWidth="2.4" strokeLinecap="round" />
    </g>
  );
  if (kind === "mountain") return (
    <g transform={`translate(${x} ${y})`} aria-hidden="true">
      <polygon points="-15,13 0,-14 15,13" fill="#8d8578" />
      <polygon points="-5,-5 0,-14 6,-4 2,-6 -1,-3 -3,-6" fill="#f4f1ea" />
    </g>
  );
  return (
    <g transform={`translate(${x} ${y})`} aria-hidden="true">
      <polygon points="-15,13 0,-13 15,13" fill="#d9b45c" />
      <polygon points="0,-13 15,13 0,13" fill="#bd9435" />
    </g>
  );
}

function MapGrid({ lang, hunter, treasure, wrongTaps, onCellTap, lastDirDeg }: {
  lang: Lang;
  hunter: Cell;
  treasure: Cell | null; // shown only when revealed
  wrongTaps: Cell[];
  onCellTap: ((cell: Cell) => void) | null;
  lastDirDeg: number | null;
}) {
  const cells: Cell[] = [];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) cells.push({ c, r });
  return (
    <svg viewBox="0 0 360 352" className="mx-auto w-full max-w-md" role="img"
      aria-label={L(lang, "خريطة الكنز: شبكة ٨ أعمدة بحروف و٨ صفوف بأرقام", "The treasure map: a grid of 8 lettered columns and 8 numbered rows")}>
      {/* sand */}
      <rect x={GX} y={GY} width={GRID} height={GRID} rx="10" fill="#efe3c2" />
      {cells.map((cell) => (
        <rect key={`${cell.c}-${cell.r}`} x={cellX(cell.c)} y={cellTop(cell.r)} width={CELL} height={CELL}
          fill={(cell.c + cell.r) % 2 === 0 ? "#f4ead0" : "#ecdcba"} />
      ))}
      {/* grid lines */}
      {Array.from({ length: 9 }, (_, i) => (
        <g key={i} stroke="#c9b183" strokeWidth={i === 0 || i === 8 ? 2 : 1}>
          <line x1={GX + i * CELL} y1={GY} x2={GX + i * CELL} y2={GY + GRID} />
          <line x1={GX} y1={GY + i * CELL} x2={GX + GRID} y2={GY + i * CELL} />
        </g>
      ))}
      <rect x={GX} y={GY} width={GRID} height={GRID} rx="10" fill="none" stroke="#b39b5e" strokeWidth="2.5" />
      {/* landmarks */}
      {LANDMARKS.map((m) => (
        <LandmarkGlyph key={m.kind} kind={m.kind} x={cellX(m.c) + CELL / 2} y={cellTop(m.r) + CELL / 2} />
      ))}
      {/* wrong taps (coordinate hunt) */}
      {wrongTaps.map((cell, i) => (
        <g key={i} stroke="var(--bad)" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
          <line x1={cellX(cell.c) + 11} y1={cellTop(cell.r) + 11} x2={cellX(cell.c) + 27} y2={cellTop(cell.r) + 27} />
          <line x1={cellX(cell.c) + 27} y1={cellTop(cell.r) + 11} x2={cellX(cell.c) + 11} y2={cellTop(cell.r) + 27} />
        </g>
      ))}
      {/* treasure, once revealed */}
      {treasure && (
        <g transform={`translate(${cellX(treasure.c) + CELL / 2} ${cellTop(treasure.r) + CELL / 2})`} aria-hidden="true">
          <circle r="15" fill="var(--gold)" opacity="0.25" />
          <polygon points="0,-11 8,0 0,11 -8,0" fill="var(--gold)" stroke="#fff" strokeWidth="1.6" />
          <polygon points="0,-11 8,0 0,0" fill="#f3cd6b" />
        </g>
      )}
      {/* the hunter */}
      <g transform={`translate(${cellX(hunter.c) + CELL / 2} ${cellTop(hunter.r) + CELL / 2})`} aria-hidden="true">
        <circle r="14" fill="var(--accent)" stroke="#fff" strokeWidth="2.4" />
        {lastDirDeg !== null
          ? <polygon points="0,-8 5.5,5 0,2 -5.5,5" fill="#fff" transform={`rotate(${lastDirDeg})`} />
          : <circle r="4" fill="#fff" />}
      </g>
      {/* tappable layer (coordinate hunt) */}
      {onCellTap && cells.map((cell) => (
        <rect key={`tap-${cell.c}-${cell.r}`} x={cellX(cell.c)} y={cellTop(cell.r)} width={CELL} height={CELL}
          fill="transparent" style={{ cursor: "pointer" }}
          onClick={() => onCellTap(cell)}>
          <title>{coordName(lang, cell.c, cell.r)}</title>
        </rect>
      ))}
      {/* axis labels: letters under the columns, numbers beside the rows */}
      {Array.from({ length: 8 }, (_, c) => (
        <text key={`col-${c}`} x={cellX(c) + CELL / 2} y={GY + GRID + 22} textAnchor="middle"
          fontSize="14" fontWeight="800" fill="var(--dim)">{colName(lang, c)}</text>
      ))}
      {Array.from({ length: 8 }, (_, r) => (
        <text key={`row-${r}`} x={GX - 10} y={cellTop(r) + CELL / 2 + 5} textAnchor="middle"
          fontSize="14" fontWeight="800" fill="var(--dim)">{r + 1}</text>
      ))}
    </svg>
  );
}

// ------------------------------------------------------------------
// The direction pad — a 3×3 spatial pad (kept LTR: east is always
// on the right of a map, whatever the page direction is).
// ------------------------------------------------------------------
const PAD: (DirId | null)[][] = [
  ["nw", "n", "ne"],
  ["w", null, "e"],
  ["sw", "s", "se"],
];
const PAD_ICONS: Record<DirId, typeof ArrowUp> = {
  n: ArrowUp, ne: ArrowUpRight, e: ArrowRight, se: ArrowDownRight,
  s: ArrowDown, sw: ArrowDownLeft, w: ArrowLeft, nw: ArrowUpLeft,
};

function DirectionPad({ lang, onMove, centerLabel, disabled }: {
  lang: Lang;
  onMove: (d: DirInfo) => void;
  centerLabel: string;
  disabled?: boolean;
}) {
  return (
    <div dir="ltr" className="mx-auto grid w-44 grid-cols-3 gap-1.5" role="group"
      aria-label={L(lang, "أزرار الاتجاهات", "Direction buttons")}>
      {PAD.flat().map((id, i) => {
        if (!id) return (
          <span key={i} className="flex min-h-11 items-center justify-center rounded-xl bg-surface2 px-1 text-center text-[11px] font-bold leading-tight text-dim">
            {centerLabel}
          </span>
        );
        const d = dirOf(id);
        const Icon = PAD_ICONS[id];
        return (
          <button key={id} type="button" disabled={disabled} onClick={() => onMove(d)}
            aria-label={L(lang, `امشِ ${d.nameAr}`, `Walk ${d.nameEn}`)}
            className="flex min-h-11 items-center justify-center rounded-xl text-white transition active:scale-95 disabled:opacity-40"
            style={{ background: "var(--accent)" }}>
            <Icon className="h-5 w-5" />
          </button>
        );
      })}
    </div>
  );
}

// ------------------------------------------------------------------
// Quiz — directions, the compass and reading coordinates.
// ------------------------------------------------------------------
const QUIZ: { qAr: string; qEn: string; optionsAr: string[]; optionsEn: string[]; answer: number; whyAr: string; whyEn: string }[] = [
  { qAr: "الشمس بتشرق كل يوم من أي اتجاه؟", qEn: "From which direction does the sun rise every day?",
    optionsAr: ["الغرب", "الشرق", "الشمال", "الجنوب"], optionsEn: ["West", "East", "North", "South"], answer: 1,
    whyAr: "الشمس تشرق من الشرق وتغرب في الغرب — ودي أقدم بوصلة عرفها الإنسان.",
    whyEn: "The sun rises in the east and sets in the west — the oldest compass humans ever had." },
  { qAr: "إبرة البوصلة الحمراء بتشاور دايمًا على أي اتجاه؟", qEn: "Which direction does the compass needle's red end always point to?",
    optionsAr: ["الشرق", "الجنوب", "الشمال", "مكان الكنز"], optionsEn: ["East", "South", "North", "Where the treasure is"], answer: 2,
    whyAr: "إبرة البوصلة مغناطيس بيتجه دايمًا نحو الشمال المغناطيسي للأرض — ومنه بنعرف باقي الاتجاهات.",
    whyEn: "The compass needle is a magnet that always swings toward Earth's magnetic north — and from it we find every other direction." },
  { qAr: "إحداثيات خلية على الشبكة بتتقرأ بأي ترتيب؟", qEn: "In which order is a grid cell's coordinate read?",
    optionsAr: ["الصف (الرقم) الأول وبعدين العمود", "العمود (الحرف) الأول وبعدين الصف (الرقم)", "الأكبر الأول", "أي ترتيب"], optionsEn: ["Row (number) first, then column", "Column (letter) first, then row (number)", "The bigger one first", "Any order"], answer: 1,
    whyAr: "القاعدة: «امشِ في الممر الأول وبعدين اطلع السلم» — العمود بالحرف، وبعده الصف بالرقم.",
    whyEn: "The rule is “along the corridor, then up the stairs” — the column letter first, then the row number." },
  { qAr: "عكس اتجاه «الجنوب الغربي» هو…", qEn: "The exact opposite of southwest is…",
    optionsAr: ["الشمال الشرقي", "الشمال الغربي", "الجنوب الشرقي", "الشرق"], optionsEn: ["Northeast", "Northwest", "Southeast", "East"], answer: 0,
    whyAr: "العكس بيقلب الاتجاهين معًا: جنوب ↔ شمال وغرب ↔ شرق، فعكس الجنوب الغربي هو الشمال الشرقي.",
    whyEn: "The opposite flips both halves: south ↔ north and west ↔ east, so southwest's opposite is northeast." },
  { qAr: "اتجاه الجنوب على البوصلة كام درجة؟", qEn: "How many degrees is south on the compass?",
    optionsAr: ["٩٠ درجة", "٢٧٠ درجة", "١٨٠ درجة", "٤٥ درجة"], optionsEn: ["90°", "270°", "180°", "45°"], answer: 2,
    whyAr: "الشمال صفر، والشرق ٩٠، والجنوب ١٨٠، والغرب ٢٧٠ — بنزود ٩٠ درجة مع كل اتجاه رئيسي.",
    whyEn: "North is 0°, east 90°, south 180° and west 270° — we add 90° for each main direction." },
  { qAr: "لو واقف ووشك للشمال ولفّيت ناحية اليمين، وشك هيبقى لأي اتجاه؟", qEn: "If you stand facing north and turn to your right, which way will you face?",
    optionsAr: ["الغرب", "الجنوب", "الشرق", "الشمال الشرقي"], optionsEn: ["West", "South", "East", "Northeast"], answer: 2,
    whyAr: "وانت وشك للشمال، إيدك اليمين بتشاور على الشرق — جربها بنفسك وانت واقف!",
    whyEn: "Facing north, your right hand points east — try it yourself while standing!" },
];

// ------------------------------------------------------------------
// Screen
// ------------------------------------------------------------------
export function TreasureMapScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [tab, setTab] = useState<"explore" | "hunt" | "quiz">("explore");
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const bump = (fn: (p: Progress) => Progress) => setProgress((p) => { const n = fn(p); saveProgress(n); return n; });

  // ---- compass + explore state ----
  const [selDir, setSelDir] = useState<DirInfo>(DIRS[0] as DirInfo);
  const [pos, setPos] = useState<Cell>({ c: 0, r: 0 });
  const [lastDeg, setLastDeg] = useState<number | null>(null);
  const moveExplorer = (d: DirInfo) => {
    setSelDir(d);
    setLastDeg(d.deg);
    setPos((p) => ({ c: Math.min(7, Math.max(0, p.c + d.dc)), r: Math.min(7, Math.max(0, p.r + d.dr)) }));
  };

  // ---- hunt state ----
  const [huntMode, setHuntMode] = useState<"dirs" | "coords">("dirs");
  // Route hunt: follow written direction steps.
  const [routeTarget, setRouteTarget] = useState<Cell | null>(null);
  const [route, setRoute] = useState<{ dir: DirInfo; steps: number }[]>([]);
  const [routePos, setRoutePos] = useState<Cell>({ c: 0, r: 0 });
  const [routeMoves, setRouteMoves] = useState(0);
  const [routeFound, setRouteFound] = useState<number | null>(null); // points won
  const [routeLastDeg, setRouteLastDeg] = useState<number | null>(null);
  const routeOptimal = route.reduce((n, s) => n + s.steps, 0);

  const startRouteHunt = () => {
    const target = randomTarget({ c: 0, r: 0 });
    // A two-leg route: the east/west leg and the north/south leg,
    // in a shuffled order — always solvable with cardinal steps.
    const legs: { dir: DirInfo; steps: number }[] = [];
    if (target.c > 0) legs.push({ dir: dirOf("e"), steps: target.c });
    if (target.r > 0) legs.push({ dir: dirOf("n"), steps: target.r });
    if (Math.random() < 0.5) legs.reverse();
    setRouteTarget(target); setRoute(legs);
    setRoutePos({ c: 0, r: 0 }); setRouteMoves(0); setRouteFound(null); setRouteLastDeg(null);
  };
  const moveOnRoute = (d: DirInfo) => {
    if (!routeTarget || routeFound !== null) return;
    setRouteLastDeg(d.deg);
    const next = { c: Math.min(7, Math.max(0, routePos.c + d.dc)), r: Math.min(7, Math.max(0, routePos.r + d.dr)) };
    const moves = routeMoves + 1;
    setRoutePos(next); setRouteMoves(moves);
    if (sameCell(next, routeTarget)) {
      const gained = Math.max(5, 20 - Math.max(0, moves - routeOptimal));
      setRouteFound(gained);
      bump((p) => ({ ...p, found: p.found + 1 }));
    }
  };

  // Coordinate hunt: read the clue, tap the cell.
  const COORD_ROUNDS = 6;
  const [coordTarget, setCoordTarget] = useState<Cell | null>(null);
  const [coordRound, setCoordRound] = useState(0);
  const [coordAttempts, setCoordAttempts] = useState(0);
  const [coordWrongs, setCoordWrongs] = useState<Cell[]>([]);
  const [coordScore, setCoordScore] = useState(0);
  const [coordHint, setCoordHint] = useState<string | null>(null);
  const [coordDone, setCoordDone] = useState(false);
  const [coordReveal, setCoordReveal] = useState(false);

  const startCoordRound = (round: number, score: number) => {
    setCoordTarget(randomTarget({ c: 0, r: 0 }));
    setCoordRound(round); setCoordScore(score);
    setCoordAttempts(0); setCoordWrongs([]); setCoordHint(null); setCoordReveal(false);
  };
  const startCoordHunt = () => { setCoordDone(false); startCoordRound(0, 0); };
  const tapCoordCell = (cell: Cell) => {
    if (!coordTarget || coordDone || coordReveal) return;
    if (sameCell(cell, coordTarget)) {
      const gained = coordAttempts === 0 ? 10 : coordAttempts === 1 ? 6 : 3;
      const score = coordScore + gained;
      setCoordScore(score); setCoordReveal(true);
      setCoordHint(L(lang, `لقيته! دي فعلًا خلية ${coordName(lang, cell.c, cell.r)} (+${gained})`, `Found it! That really is cell ${coordName(lang, cell.c, cell.r)} (+${gained})`));
      bump((p) => ({ ...p, found: p.found + 1 }));
      window.setTimeout(() => {
        if (coordRound + 1 >= COORD_ROUNDS) {
          setCoordDone(true);
          bump((p) => ({ ...p, bestCoords: Math.max(p.bestCoords, score) }));
        } else startCoordRound(coordRound + 1, score);
      }, 1200);
      return;
    }
    const attempts = coordAttempts + 1;
    setCoordAttempts(attempts);
    setCoordWrongs((w) => [...w, cell]);
    if (attempts >= 3) {
      setCoordReveal(true);
      setCoordHint(L(lang, `خلصت محاولاتك — الكنز كان في ${coordName(lang, coordTarget.c, coordTarget.r)}. بص عليه مكانه فين!`, `Out of tries — the treasure was at ${coordName(lang, coordTarget.c, coordTarget.r)}. Look where it sits!`));
      window.setTimeout(() => {
        if (coordRound + 1 >= COORD_ROUNDS) {
          setCoordDone(true);
          bump((p) => ({ ...p, bestCoords: Math.max(p.bestCoords, coordScore) }));
        } else startCoordRound(coordRound + 1, coordScore);
      }, 1600);
    } else {
      const d = dirBetween(cell, coordTarget);
      setCoordHint(L(lang, `دي خلية ${coordName(lang, cell.c, cell.r)} — الكنز منها في اتجاه ${d.nameAr}، فاضل لك ${3 - attempts} محاولة`, `That's cell ${coordName(lang, cell.c, cell.r)} — the treasure lies ${d.nameEn.toLowerCase()} of it; ${3 - attempts} ${3 - attempts === 1 ? "try" : "tries"} left`));
    }
  };

  const switchTab = (tb: "explore" | "hunt" | "quiz") => {
    setTab(tb);
    if (tb === "hunt") {
      if (!routeTarget) startRouteHunt();
      if (!coordTarget && !coordDone) startCoordHunt();
    }
  };

  // ---- quiz state ----
  const [quizPicks, setQuizPicks] = useState<Record<number, number>>({});
  const quizAnswered = Object.keys(quizPicks).length;
  const quizScore = QUIZ.reduce((n, q, i) => n + (quizPicks[i] === q.answer ? 1 : 0), 0);
  const pickQuiz = (qi: number, oi: number) => {
    if (quizPicks[qi] !== undefined) return;
    const next = { ...quizPicks, [qi]: oi };
    setQuizPicks(next);
    if (Object.keys(next).length === QUIZ.length) {
      const score = QUIZ.reduce((n, q, i) => n + (next[i] === q.answer ? 1 : 0), 0);
      bump((p) => ({ ...p, bestQuiz: Math.max(p.bestQuiz, score) }));
    }
  };

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Gem className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "خريطة الكنز والإحداثيات", "Treasure Map & Coordinates")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <p className="text-sm leading-relaxed text-ink">
          {L(lang,
            "فيه كنز مدفون في جزيرة صحراوية — ومحدش بيوصله إلا اللي يعرف يقرأ الخريطة! اتعلّم الاتجاهات الثمانية على البوصلة ودرجاتها، وازاي تقرأ إحداثيات أي خلية على الشبكة (العمود بالحرف الأول وبعده الصف بالرقم)، وبعدين انطلق في صيد الكنز: مرة باتباع خطوات اتجاهات مكتوبة، ومرة من دليل إحداثيات واحد.",
            "A treasure is buried on a desert island — and only a true map-reader can reach it! Learn the eight compass directions and their degrees, and how to read any grid cell's coordinate (the letter column first, then the number row) — then hunt the treasure down: once by following written direction steps, and once from a single coordinate clue.")}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
          <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
            <Gem className="h-4 w-4" />
            {L(lang, `كنوز لقيتها: ${progress.found}`, `Treasures found: ${progress.found}`)}
          </span>
          {progress.bestCoords > 0 && (
            <span className="flex items-center gap-1.5 rounded-full bg-goldsoft px-3 py-1" style={{ color: "var(--gold)" }}>
              <Trophy className="h-4 w-4" />
              {L(lang, `أفضل صيد إحداثيات: ${progress.bestCoords} من ${COORD_ROUNDS * 10}`, `Best coordinate hunt: ${progress.bestCoords} of ${COORD_ROUNDS * 10}`)}
            </span>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-3 grid grid-cols-3 gap-2" role="tablist" aria-label={L(lang, "أقسام الخريطة", "Map sections")}>
        {([
          { id: "explore" as const, ar: "البوصلة والخريطة", en: "Compass & Map", icon: Compass },
          { id: "hunt" as const, ar: "صيد الكنز", en: "Treasure Hunt", icon: Target },
          { id: "quiz" as const, ar: "اختبار سريع", en: "Quick Quiz", icon: Lightbulb },
        ]).map((tb) => (
          <button key={tb.id} type="button" role="tab" aria-selected={tab === tb.id}
            onClick={() => switchTab(tb.id)}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl px-2 text-sm font-bold"
            style={tab === tb.id ? { background: "var(--gold)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
            <tb.icon className="h-4.5 w-4.5 shrink-0" /> {L(lang, tb.ar, tb.en)}
          </button>
        ))}
      </div>

      {tab === "explore" && (
        <>
          {/* Compass rose */}
          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "البوصلة", "The compass")}>
            <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
              <svg viewBox="0 0 180 180" className="w-44 shrink-0" role="img"
                aria-label={L(lang, `بوصلة بتشاور على ${selDir.nameAr}، ${selDir.deg} درجة`, `A compass pointing ${selDir.nameEn.toLowerCase()}, ${selDir.deg} degrees`)}>
                <circle cx="90" cy="90" r="84" fill="var(--surface-2)" />
                <circle cx="90" cy="90" r="84" fill="none" stroke="var(--border)" strokeWidth="2" />
                {/* star points: long cardinals, short diagonals */}
                {[0, 90, 180, 270].map((deg) => (
                  <polygon key={deg} points="90,18 97,90 90,76 83,90" fill="var(--gold)"
                    transform={`rotate(${deg} 90 90)`} />
                ))}
                {[45, 135, 225, 315].map((deg) => (
                  <polygon key={deg} points="90,42 95,90 90,80 85,90" fill="var(--dim)" opacity="0.65"
                    transform={`rotate(${deg} 90 90)`} />
                ))}
                {/* the needle turns to the picked direction */}
                <g transform={`rotate(${selDir.deg} 90 90)`}>
                  <polygon points="90,34 97,90 83,90" fill="var(--bad)" />
                  <polygon points="90,146 97,90 83,90" fill="var(--dim)" opacity="0.55" />
                </g>
                <circle cx="90" cy="90" r="7" fill="var(--surface)" stroke="var(--border)" strokeWidth="2" />
                <text x="90" y="14" textAnchor="middle" fontSize="13" fontWeight="900" fill="var(--bad)">{L(lang, "ش", "N")}</text>
                <text x="90" y="176" textAnchor="middle" fontSize="13" fontWeight="900" fill="var(--dim)">{L(lang, "ج", "S")}</text>
                <text x="170" y="95" textAnchor="middle" fontSize="13" fontWeight="900" fill="var(--dim)">{L(lang, "ق", "E")}</text>
                <text x="10" y="95" textAnchor="middle" fontSize="13" fontWeight="900" fill="var(--dim)">{L(lang, "غ", "W")}</text>
              </svg>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap gap-1.5" role="group" aria-label={L(lang, "الاتجاهات الثمانية", "The eight directions")}>
                  {DIRS.map((d) => (
                    <button key={d.id} type="button" onClick={() => setSelDir(d)} aria-pressed={selDir.id === d.id}
                      className="flex min-h-9 items-center gap-1 rounded-full px-3 text-xs font-bold"
                      style={selDir.id === d.id
                        ? { background: "var(--accent)", color: "#fff" }
                        : { background: "var(--surface-2)", color: "var(--ink)" }}>
                      {L(lang, d.nameAr, d.nameEn)} · {d.deg}°
                    </button>
                  ))}
                </div>
                <article className="pop-in mt-3 rounded-2xl bg-accentsoft px-3.5 py-3" aria-live="polite">
                  <h2 className="font-display text-base font-bold text-ink">
                    {L(lang, selDir.nameAr, selDir.nameEn)} · {selDir.deg}°
                    <span className="mt-0.5 block text-sm font-normal text-dim">
                      {L(lang, `عكسه بالظبط: ${dirOf(selDir.opp).nameAr}`, `Its exact opposite: ${dirOf(selDir.opp).nameEn}`)}
                    </span>
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink">{L(lang, selDir.tipAr, selDir.tipEn)}</p>
                </article>
              </div>
            </div>
          </section>

          {/* Free walk on the grid */}
          <section className="mt-3 rounded-3xl border border-line bg-surface p-3 shadow-sm" aria-label={L(lang, "امشِ على الخريطة", "Walk the map")}>
            <div dir="ltr">
              <MapGrid lang={lang} hunter={pos} treasure={null} wrongTaps={[]} onCellTap={null} lastDirDeg={lastDeg} />
            </div>
            <div className="mt-2 flex flex-col items-center gap-3">
              <p className="rounded-2xl bg-goldsoft px-4 py-2.5 text-center font-display text-base font-bold text-ink" role="status">
                {L(lang, `انت واقف عند ${coordName(lang, pos.c, pos.r)}`, `You are standing at ${coordName(lang, pos.c, pos.r)}`)}
                <span className="mt-0.5 block text-xs font-normal leading-relaxed text-dim">
                  {L(lang, "الإحداثي بيتقرأ: حرف العمود الأول، وبعده رقم الصف — والصفوف بتتعد من تحت لفوق",
                    "A coordinate reads: the column letter first, then the row number — and rows count from the bottom up")}
                </span>
              </p>
              <DirectionPad lang={lang} onMove={moveExplorer}
                centerLabel={coordName(lang, pos.c, pos.r)} />
              <button type="button" onClick={() => { setPos({ c: 0, r: 0 }); setLastDeg(null); }}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl px-4 text-sm font-bold"
                style={{ border: "2px solid var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
                <Flag className="h-4 w-4" /> {L(lang, "ارجع لنقطة البداية (أ، 1)", "Back to the start (A, 1)")}
              </button>
            </div>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5 text-xs font-bold text-dim" aria-label={L(lang, "معالم الخريطة", "Map landmarks")}>
              {LANDMARKS.map((m) => (
                <span key={m.kind} className="rounded-full bg-surface2 px-2.5 py-1">
                  {L(lang, m.nameAr, m.nameEn)} {coordName(lang, m.c, m.r)}
                </span>
              ))}
            </div>
          </section>
        </>
      )}

      {tab === "hunt" && (
        <>
          <div className="mb-3 grid grid-cols-2 gap-2" role="group" aria-label={L(lang, "نوع الصيد", "Hunt type")}>
            {([
              { id: "dirs" as const, ar: "باتباع الاتجاهات", en: "Follow Directions" },
              { id: "coords" as const, ar: "بدليل الإحداثيات", en: "Coordinate Clue" },
            ]).map((m) => (
              <button key={m.id} type="button" onClick={() => setHuntMode(m.id)} aria-pressed={huntMode === m.id}
                className="flex min-h-11 items-center justify-center rounded-2xl px-2 font-display text-sm font-bold"
                style={huntMode === m.id ? { background: "var(--accent)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                {L(lang, m.ar, m.en)}
              </button>
            ))}
          </div>

          {huntMode === "dirs" && routeTarget && (
            <section className="rounded-3xl border border-line bg-surface p-3 shadow-sm" aria-label={L(lang, "صيد باتباع الاتجاهات", "The directions hunt")}>
              <div className="mb-2 rounded-2xl bg-accentsoft px-4 py-3" role="status">
                <p className="text-center font-display font-bold leading-relaxed text-ink">
                  {L(lang, "📜 وصفة الوصول للكنز — من نقطة البداية (أ، 1):", "📜 The route to the treasure — from the start (A, 1):")}
                </p>
                <ol className="mt-1.5 space-y-1 text-center text-sm font-bold text-ink">
                  {route.map((leg, i) => (
                    <li key={i}>{i + 1}. {L(lang, `امشِ ${leg.steps} ${leg.steps === 1 ? "خطوة" : leg.steps === 2 ? "خطوتين" : "خطوات"} ناحية ${leg.dir.nameAr}`,
                      `Walk ${leg.steps} ${leg.steps === 1 ? "step" : "steps"} ${leg.dir.nameEn.toLowerCase()}`)}</li>
                  ))}
                </ol>
                <p className="mt-1.5 text-center text-xs font-bold text-dim">
                  {L(lang, `خطواتك لحد دلوقتي: ${routeMoves} · أقل عدد ممكن: ${routeOptimal} · واقف عند ${coordName(lang, routePos.c, routePos.r)}`,
                    `Your steps so far: ${routeMoves} · Fewest possible: ${routeOptimal} · Standing at ${coordName(lang, routePos.c, routePos.r)}`)}
                </p>
              </div>
              {routeFound !== null && (
                <div className="pop-in mb-2 rounded-2xl bg-goldsoft px-4 py-3 text-center" role="status">
                  <p className="font-display text-lg font-bold text-ink">
                    {L(lang, `لقيت الكنز! 🎉 كسبت ${routeFound} نقطة صيد`, `You found the treasure! 🎉 You earned ${routeFound} hunt points`)}
                  </p>
                  <button type="button" onClick={startRouteHunt}
                    className="mt-2 inline-flex min-h-10 items-center gap-2 rounded-xl px-4 font-bold text-white" style={{ background: "var(--accent)" }}>
                    <RotateCcw className="h-4 w-4" /> {L(lang, "كنز جديد", "New treasure")}
                  </button>
                </div>
              )}
              <div dir="ltr">
                <MapGrid lang={lang} hunter={routePos} treasure={routeFound !== null ? routeTarget : null}
                  wrongTaps={[]} onCellTap={null} lastDirDeg={routeLastDeg} />
              </div>
              <div className="mt-2 flex justify-center">
                <DirectionPad lang={lang} onMove={moveOnRoute} disabled={routeFound !== null}
                  centerLabel={coordName(lang, routePos.c, routePos.r)} />
              </div>
            </section>
          )}

          {huntMode === "coords" && coordTarget && !coordDone && (
            <section className="rounded-3xl border border-line bg-surface p-3 shadow-sm" aria-label={L(lang, "صيد بدليل الإحداثيات", "The coordinate hunt")}>
              <p className="mb-2 rounded-2xl bg-accentsoft px-4 py-3 text-center font-display font-bold text-ink" role="status">
                {L(lang, `الكنز رقم ${coordRound + 1} من ${COORD_ROUNDS} مدفون في ${coordName(lang, coordTarget.c, coordTarget.r)} — اضغط خليته على الخريطة!`,
                  `Treasure ${coordRound + 1} of ${COORD_ROUNDS} is buried at ${coordName(lang, coordTarget.c, coordTarget.r)} — tap its cell on the map!`)}
                <span className="mt-0.5 block text-sm font-normal text-dim">
                  {L(lang, `نتيجتك: ${coordScore} · محاولات الخلية دي: ${coordAttempts} من 3`, `Your score: ${coordScore} · Tries on this cell: ${coordAttempts} of 3`)}
                </span>
              </p>
              {coordHint && (
                <p className="mb-2 rounded-xl px-3.5 py-2.5 text-center text-sm font-bold" role="status"
                  style={coordReveal ? { background: "var(--gold-soft)", color: "var(--gold)" } : { background: "var(--bad-soft)", color: "var(--bad)" }}>
                  {coordHint}
                </p>
              )}
              <div dir="ltr">
                <MapGrid lang={lang} hunter={{ c: 0, r: 0 }} treasure={coordReveal ? coordTarget : null}
                  wrongTaps={coordWrongs} onCellTap={coordReveal ? null : tapCoordCell} lastDirDeg={null} />
              </div>
              <p className="mt-1 text-center text-xs leading-relaxed text-dim">
                {L(lang, "فكّر: الحرف بيوديك للعمود، والرقم بيطلعك للصف — من تحت لفوق!", "Think: the letter takes you to the column, the number climbs the row — from the bottom up!")}
              </p>
            </section>
          )}

          {huntMode === "coords" && coordDone && (
            <div className="pop-in rounded-3xl border border-line bg-surface p-5 text-center shadow-sm" role="status">
              <Trophy className="mx-auto h-10 w-10" style={{ color: "var(--gold)" }} />
              <p className="mt-2 font-display text-lg font-bold text-ink">
                {L(lang, `خلّصت صيد الإحداثيات! نتيجتك ${coordScore} من ${COORD_ROUNDS * 10}`, `Coordinate hunt complete! Your score: ${coordScore} of ${COORD_ROUNDS * 10}`)}
              </p>
              <p className="mt-1 text-sm text-dim">
                {coordScore >= 45
                  ? L(lang, "قارئ خرائط محترف — الإحداثيات بقت لعبتك!", "A master map-reader — coordinates are your game now!")
                  : coordScore >= 25
                    ? L(lang, "أحسنت! كام صيد كمان وهتبقى خبير خرائط", "Well done! A few more hunts and you will be a map expert")
                    : L(lang, "بداية كويسة — ارجع لبوصلة الاستكشاف وجرّب تمشي على الشبكة بنفسك", "A good start — go back to the explore compass and practise walking the grid yourself")}
              </p>
              <button type="button" onClick={startCoordHunt}
                className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl px-5 font-bold text-white" style={{ background: "var(--accent)" }}>
                <RotateCcw className="h-4.5 w-4.5" /> {L(lang, "العب تاني", "Play again")}
              </button>
            </div>
          )}
        </>
      )}

      {tab === "quiz" && (
        <section aria-label={L(lang, "اختبار الاتجاهات والإحداثيات", "The directions & coordinates quiz")}>
          <div className="mb-3 flex items-center justify-between rounded-2xl border border-line bg-surface px-4 py-3 shadow-sm">
            <span className="text-sm font-bold text-ink">
              {L(lang, `أجبت ${quizAnswered} من ${QUIZ.length}`, `Answered ${quizAnswered} of ${QUIZ.length}`)}
            </span>
            <span className="flex items-center gap-1.5 text-sm font-bold" style={{ color: "var(--gold)" }}>
              <Trophy className="h-4.5 w-4.5" />
              {L(lang, `الصح: ${quizScore}`, `Correct: ${quizScore}`)}
              {progress.bestQuiz > 0 && <span className="text-dim">· {L(lang, `الأفضل: ${progress.bestQuiz}`, `Best: ${progress.bestQuiz}`)}</span>}
            </span>
          </div>
          <div className="space-y-3">
            {QUIZ.map((q, qi) => {
              const pick = quizPicks[qi];
              return (
                <article key={qi} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
                  <h3 className="font-display text-base font-bold leading-snug text-ink">
                    {qi + 1}. {L(lang, q.qAr, q.qEn)}
                  </h3>
                  <div className="mt-3 grid grid-cols-1 gap-2">
                    {(lang === "ar" ? q.optionsAr : q.optionsEn).map((opt, oi) => {
                      const isAnswer = oi === q.answer;
                      const isPick = pick === oi;
                      const revealed = pick !== undefined;
                      return (
                        <button key={oi} type="button" disabled={revealed} onClick={() => pickQuiz(qi, oi)}
                          aria-pressed={isPick}
                          className="flex min-h-11 items-center gap-2 rounded-xl px-3.5 text-start text-sm font-bold disabled:cursor-default"
                          style={revealed && isAnswer
                            ? { background: "var(--good-soft)", color: "var(--good)", border: "2px solid var(--good)" }
                            : revealed && isPick
                              ? { background: "var(--bad-soft)", color: "var(--bad)", border: "2px solid var(--bad)" }
                              : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                          {revealed && isAnswer ? <Check className="h-4.5 w-4.5 shrink-0" /> : revealed && isPick ? <X className="h-4.5 w-4.5 shrink-0" /> : null}
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {pick !== undefined && (
                    <p className="mt-2.5 flex items-start gap-1.5 rounded-xl bg-accentsoft px-3 py-2 text-sm leading-relaxed text-ink" role="status">
                      <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                      {L(lang, q.whyAr, q.whyEn)}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
          {quizAnswered === QUIZ.length && (
            <div className="pop-in mt-3 rounded-3xl border border-line bg-surface p-4 text-center shadow-sm" role="status">
              <p className="font-display text-lg font-bold text-ink">
                {quizScore === QUIZ.length
                  ? L(lang, "علامة كاملة! انت بقيت ملّاح وكنّاز محترف 🏆", "Full marks! You are a master navigator and treasure hunter 🏆")
                  : quizScore >= 4
                    ? L(lang, `أحسنت! ${quizScore} من ${QUIZ.length} — البوصلة بقت صاحبك`, `Well done! ${quizScore} of ${QUIZ.length} — the compass is your friend now`)
                    : L(lang, `${quizScore} من ${QUIZ.length} — ارجع استكشف البوصلة والخريطة وحاول تاني`, `${quizScore} of ${QUIZ.length} — go explore the compass and map, then try again`)}
              </p>
              <button type="button" onClick={() => setQuizPicks({})}
                className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl px-5 font-bold text-white" style={{ background: "var(--accent)" }}>
                <RotateCcw className="h-4.5 w-4.5" /> {L(lang, "إعادة الاختبار", "Retake the quiz")}
              </button>
            </div>
          )}
        </section>
      )}

      {/* How real explorers navigate — closing strip */}
      {tab !== "quiz" && (
        <section className="mt-3 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={L(lang, "ملاحة حقيقية", "Real navigation")}>
          <h3 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Eye className="h-5 w-5 text-accent" /> {L(lang, "كده الملاحين الحقيقيين بيشتغلوا", "This is how real navigators work")}
          </h3>
          <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-ink">
            <li className="flex gap-2"><Compass className="mt-0.5 h-4 w-4 shrink-0 text-accent" />{L(lang, "خرائط العالم كلها مرسومة والشمال لفوق — عشان كده بنقرأ أي خريطة بنفس الاتجاهات.", "Every world map is drawn with north at the top — that is why we read all maps with the same directions.")}</li>
            <li className="flex gap-2"><Compass className="mt-0.5 h-4 w-4 shrink-0 text-accent" />{L(lang, "شبكة الإحداثيات اللي لعبت بيها هي نفس فكرة خطوط الطول والعرض اللي بتحدد مكان أي مدينة على الأرض!", "The coordinate grid you just played on is the same idea as the latitude and longitude lines that locate any city on Earth!")}</li>
            <li className="flex gap-2"><Compass className="mt-0.5 h-4 w-4 shrink-0 text-accent" />{L(lang, "قبل البوصلة، البحّارة كانوا بيهتدوا بالشمس نهارًا وبالنجم القطبي ليلًا — وهو دايمًا في اتجاه الشمال.", "Before the compass, sailors steered by the sun by day and the Pole Star by night — which always sits in the north.")}</li>
          </ul>
        </section>
      )}
    </main>
  );
}
