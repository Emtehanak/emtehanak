// مختبر الروبوت المتحرك — Robot Lab.
//
// The student becomes a robot programmer: on a drawn maze grid
// they build a real program out of command blocks — move forward,
// turn left, turn right, and loop blocks that repeat a group of
// commands — then press Run and watch the robot execute their
// program step by step, turning 90° at a time, collecting stars
// on the way and bumping into walls when a step is wrong (the run
// stops at the faulty step, which is exactly how debugging is
// taught). Six levels grow from a straight walk to a full
// serpentine maze, each with a par (the most efficient block
// count): finishing earns 1 star, collecting every star earns
// another, and finishing within par earns the third. A learn tab
// teaches the six programming ideas behind the game (algorithm,
// sequence, turning, loops, walls & bounds, debugging) with
// worked examples, and a 6-question quiz closes the screen. All
// mazes are hand-designed and hand-verified solvable; nothing is
// fetched, no server action — the same client-only pattern as the
// sibling lab features. (Fourth of the seven newly chosen
// features, 2026-12-05.)

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp, Blocks, Bot, Bug, Check, ChevronLeft, ChevronRight,
  Compass, Flag, Footprints, Lightbulb, ListOrdered, Moon, Play,
  RefreshCcw, Repeat, RotateCcw, RotateCw, Sparkles, Square, Star,
  Sun, Target, Trash2, Trophy, Undo2, X,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const nf = (lang: Lang, n: number) => new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(n);

// ------------------------------------------------------------------
// Directions — 0 north, 1 east, 2 south, 3 west. A left turn is
// −90° (counter-clockwise), a right turn is +90°.
// ------------------------------------------------------------------
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
const DIR_AR = ["الشمال", "الشرق", "الجنوب", "الغرب"];
const DIR_EN = ["north", "east", "south", "west"];

// ------------------------------------------------------------------
// Levels — ASCII maps: # wall, . floor, S start, G goal, * star.
// Every map was traced by hand: the documented solution below
// reaches the goal collecting every star.
// ------------------------------------------------------------------
interface LevelDef {
  id: string;
  nameAr: string; nameEn: string;
  hintAr: string; hintEn: string;
  dir: number; // starting facing
  par: number; // most efficient block count
  map: string[];
}
const LEVELS: LevelDef[] = [
  {
    id: "steps", nameAr: "المستوى ١ — أول خطوات", nameEn: "Level 1 — First Steps",
    hintAr: "الروبوت وشه للشرق والهدف قدامه على طول في نفس الصف — امشِ للأمام بس!", hintEn: "The robot faces east and the goal is straight ahead on the same row — just walk forward!",
    dir: 1, par: 4,
    map: [
      ".....",
      ".....",
      "S...G",
      ".....",
      ".....",
    ],
  },
  {
    id: "turn", nameAr: "المستوى ٢ — أول لفة", nameEn: "Level 2 — The First Turn",
    hintAr: "امشِ للأمام ٣ خطوات، وبعدين لف يمين وامشِ خطوتين — وصلت!", hintEn: "Walk forward three steps, then turn right and walk two more — done!",
    dir: 0, par: 6,
    map: [
      ".....",
      "....G",
      ".....",
      ".....",
      "..S..",
    ],
  },
  {
    id: "wall", nameAr: "المستوى ٣ — الحائط الأفقي", nameEn: "Level 3 — The Long Wall",
    hintAr: "فيه حائط طويل في النص! اطلع بالعمود الأول لحد فوق خالص (وهتلمس النجمة في طريقك)، وبعدين لف يمين وامشِ لآخر الصف.", hintEn: "A long wall blocks the middle! Go up the first column to the very top (you will touch the star on your way), then turn right and walk to the end of the row.",
    dir: 0, par: 9,
    map: [
      "....G",
      "*....",
      ".###.",
      ".....",
      "S....",
    ],
  },
  {
    id: "stars", nameAr: "المستوى ٤ — نجمتان وعمود مسدود", nameEn: "Level 4 — Two Stars, One Blocked Column",
    hintAr: "العمود اللي في النص مسدود من تحت — الطريق الوحيد من فوق: اطلع للصف الأول، وعدّي من فوق العمود، وانزل عند الهدف. النجمتان على طريقك من فوق!", hintEn: "The middle column is blocked from below — the only way is over the top: climb to the first row, cross above the column, and come down at the goal. Both stars are on the top route!",
    dir: 1, par: 13,
    map: [
      "*..*..",
      "..#...",
      "S.#..G",
      "..#...",
      "......",
    ],
  },
  {
    id: "loop", nameAr: "المستوى ٥ — ممر الحلقة", nameEn: "Level 5 — The Loop Corridor",
    hintAr: "ممر طويل ومستقيم: ٦ خطوات للأمام. جرّب حلقة ×٣ فيها أمر «أمام» مرتين — ٣ أوامر بس بدل ٦، وهتكسب نجمة الكفاءة!", hintEn: "A long straight corridor: 6 steps forward. Try a ×3 loop holding the “forward” command twice — only 3 blocks instead of 6, and you earn the efficiency star!",
    dir: 1, par: 3,
    map: [
      "#######",
      "S.*.*.G",
      "#######",
    ],
  },
  {
    id: "maze", nameAr: "المستوى ٦ — المتاهة الكبيرة", nameEn: "Level 6 — The Great Maze",
    hintAr: "متاهة متعرجة زي الثعبان: اطلع بالعمود الأول للآخر، وامشِ يمين خطوتين، وانزل بالعمود التالت للآخر، وامشِ يمين لآخر الصف، واطلع بالعمود الأخير لحد العلم. النجمتان في طريقك!", hintEn: "A winding snake maze: climb the first column to the top, walk right two steps, descend the third column to the bottom, walk right to the end of the row, and climb the last column up to the flag. Both stars are on your way!",
    dir: 0, par: 22,
    map: [
      "...##G",
      ".#.##.",
      "*#.##*",
      ".#.##.",
      ".#....",
      "S###..",
    ],
  },
];

interface ParsedLevel {
  w: number; h: number;
  walls: Set<string>;
  start: { x: number; y: number };
  goal: { x: number; y: number };
  stars: { x: number; y: number }[];
}
const key = (x: number, y: number) => `${x},${y}`;
function parseLevel(def: LevelDef): ParsedLevel {
  const walls = new Set<string>();
  let start = { x: 0, y: 0 };
  let goal = { x: 0, y: 0 };
  const stars: { x: number; y: number }[] = [];
  def.map.forEach((row, y) => {
    row.split("").forEach((ch, x) => {
      if (ch === "#") walls.add(key(x, y));
      else if (ch === "S") start = { x, y };
      else if (ch === "G") goal = { x, y };
      else if (ch === "*") stars.push({ x, y });
    });
  });
  return { w: def.map[0]?.length ?? 0, h: def.map.length, walls, start, goal, stars };
}
const PARSED: Record<string, ParsedLevel> = Object.fromEntries(LEVELS.map((lv) => [lv.id, parseLevel(lv)]));

// ------------------------------------------------------------------
// Program model — a flat list of blocks; a loop block repeats its
// body. Block count (for par) = commands + 1 per loop + its body.
// ------------------------------------------------------------------
type Cmd = "F" | "L" | "R";
type Block = { kind: "cmd"; cmd: Cmd } | { kind: "loop"; times: number; body: Cmd[] };
const CMD_ICON: Record<Cmd, typeof ArrowUp> = { F: ArrowUp, L: RotateCcw, R: RotateCw };
const CMD_AR: Record<Cmd, string> = { F: "للأمام", L: "لف شمال", R: "لف يمين" };
const CMD_EN: Record<Cmd, string> = { F: "Forward", L: "Turn left", R: "Turn right" };

function blockCount(blocks: Block[]): number {
  return blocks.reduce((n, b) => n + (b.kind === "cmd" ? 1 : 1 + b.body.length), 0);
}
function expandProgram(blocks: Block[]): Cmd[] {
  const out: Cmd[] = [];
  for (const b of blocks) {
    if (b.kind === "cmd") out.push(b.cmd);
    else for (let i = 0; i < b.times; i++) out.push(...b.body);
  }
  return out;
}

// ------------------------------------------------------------------
// Learn concepts
// ------------------------------------------------------------------
interface Concept { id: string; icon: typeof ListOrdered; color: string; titleAr: string; titleEn: string; bodyAr: string; bodyEn: string; formulaAr: string; formulaEn: string; exampleAr: string; exampleEn: string }
const CONCEPTS: Concept[] = [
  {
    id: "algorithm", icon: ListOrdered, color: "#0e6b5c",
    titleAr: "١ — الخوارزمية: خطوات مرتبة لحل مشكلة", titleEn: "1 — The Algorithm: Ordered Steps That Solve a Problem",
    bodyAr: "البرنامج اللي بتكتبه للروبوت اسمه «خوارزمية»: مجموعة خطوات واضحة ومرتبة، لو الروبوت نفّذها بالترتيب هيوصل للنتيجة اللي انت عايزها. كل برمجة في العالم — من لعبة بسيطة لتطبيق كبير — هي في الحقيقة خوارزميات مكتوبة بلغة يفهمها الجهاز.",
    bodyEn: "The program you write for the robot is called an “algorithm”: a set of clear, ordered steps which, if the robot follows them in order, reach the result you want. All programming in the world — from a simple game to a huge app — is really algorithms written in a language the machine understands.",
    formulaAr: "خوارزمية = مشكلة + خطوات مرتبة + نتيجة", formulaEn: "Algorithm = problem + ordered steps + result",
    exampleAr: "مثال: خوارزمية المستوى الأول = «أمام، أمام، أمام، أمام» — أربع خطوات مرتبة وصلت الروبوت للعلم.",
    exampleEn: "Example: the level-1 algorithm = “forward, forward, forward, forward” — four ordered steps that took the robot to the flag.",
  },
  {
    id: "sequence", icon: Footprints, color: "#3f7fbf",
    titleAr: "٢ — التسلسل: الترتيب بيغيّر كل حاجة", titleEn: "2 — Sequence: Order Changes Everything",
    bodyAr: "الروبوت بينفّذ أوامرك بنفس ترتيبها بالظبط، من الأول للآخر، من غير ما يفكر أو يبدّل. عشان كده نفس الأوامر بترتيب مختلف بتوصل لمكان مختلف تمامًا — ودي أول قاعدة في البرمجة: فكّر في الترتيب قبل ما تشغّل.",
    bodyEn: "The robot executes your commands in exactly their order, first to last, without thinking or swapping. That is why the same commands in a different order reach a completely different place — the first rule of programming: think about the order before you run.",
    formulaAr: "نفس الأوامر + ترتيب مختلف = نتيجة مختلفة", formulaEn: "Same commands + different order = different result",
    exampleAr: "مثال: «أمام، لف يمين، أمام» بيوديك شرقًا بعد خطوة، أما «لف يمين، أمام، أمام» بيوديك جنوبًا خطوتين — جربها بنفسك!",
    exampleEn: "Example: “forward, turn right, forward” takes you east after one step, while “turn right, forward, forward” takes you south two steps — try it yourself!",
  },
  {
    id: "turning", icon: Compass, color: "#b97e10",
    titleAr: "٣ — الاتجاه والدوران: كل لفة ٩٠ درجة", titleEn: "3 — Direction & Turning: Every Turn Is 90°",
    bodyAr: "الروبوت دايمًا وشه لاتجاه من الأربعة: شمال، شرق، جنوب، غرب. أمر «لف شمال» بيلف وشه ٩٠ درجة عكس اتجاه عقارب الساعة، و«لف يمين» بيلفه ٩٠ درجة مع العقارب. الروبوت مش بيتحرك وانت بتلفه — هو بيلف في مكانه بس، والحركة بتحصل بأمر «أمام» بس.",
    bodyEn: "The robot always faces one of the four directions: north, east, south, west. “Turn left” rotates its face 90° counter-clockwise, and “turn right” rotates it 90° clockwise. The robot does not move while turning — it only spins in place; movement happens with the “forward” command alone.",
    formulaAr: "لفة واحدة = ٩٠° · لفتان = ١٨٠° (الاتجاه العكسي) · ٤ لفات = ٣٦٠° (دايرة كاملة)", formulaEn: "1 turn = 90° · 2 turns = 180° (the opposite way) · 4 turns = 360° (a full circle)",
    exampleAr: "مثال: الروبوت وشه للشمال. لفة يمين واحدة → الشرق. لفتان يمين → الجنوب. ٣ لفات → الغرب. ٤ لفات → الشمال من تاني!",
    exampleEn: "Example: the robot faces north. One right turn → east. Two right turns → south. Three → west. Four → north again!",
  },
  {
    id: "loops", icon: Repeat, color: "#7a5fb5",
    titleAr: "٤ — الحلقات: اكتب مرة وكرّر كتير", titleEn: "4 — Loops: Write Once, Repeat Many Times",
    bodyAr: "لما تلاقي نفسك بتكتب نفس الأوامر ورا بعض كذا مرة، المبرمج الشاطر بيستخدم «حلقة»: مجموعة أوامر بتتنفذ عدد مرات محدد. الحلقة بتخلي البرنامج أقصر وأوضح وأسهل في التصحيح — وده سرّ نجمة الكفاءة في المستويات: الوصول للهدف بأقل عدد أوامر.",
    bodyEn: "When you find yourself writing the same commands over and over, the smart programmer uses a “loop”: a group of commands executed a set number of times. A loop makes the program shorter, clearer and easier to fix — and it is the secret of the efficiency star in the levels: reaching the goal with the fewest blocks.",
    formulaAr: "حلقة ×ن فيها ك أوامر = ن × ك خطوات منفّذة", formulaEn: "A ×n loop holding k commands = n × k executed steps",
    exampleAr: "مثال: ممر المستوى الخامس محتاج ٦ خطوات «أمام». بدل ٦ أوامر: حلقة ×٣ فيها «أمام، أمام» = ٣ أوامر بس بتنفذ ٦ خطوات!",
    exampleEn: "Example: the level-5 corridor needs 6 “forward” steps. Instead of 6 commands: a ×3 loop holding “forward, forward” = only 3 blocks executing 6 steps!",
  },
  {
    id: "walls", icon: Blocks, color: "#c96a2c",
    titleAr: "٥ — الجدران والحدود: الروبوت ما بيعدّيش الحواجز", titleEn: "5 — Walls & Bounds: The Robot Cannot Pass Barriers",
    bodyAr: "الروبوت بينفّذ أوامرك بحذافيرها — حتى لو الأمر غلط! لو وشه لجدار وأمرته بـ«أمام»، هيخبط في الجدار والتشغيل هيقف عند الخطوة دي. عشان كده المبرمج بيراجع الطريق بعينه قبل التشغيل: كل خطوة «أمام» لازم الخلية اللي قدام الروبوت تكون فاضية.",
    bodyEn: "The robot follows your commands to the letter — even when a command is wrong! If it faces a wall and you order “forward”, it bumps into the wall and the run stops at that step. So a programmer reviews the path with their eyes before running: every “forward” step needs the cell in front of the robot to be empty.",
    formulaAr: "«أمام» + جدار قدامك = خبطة وتوقّف عند الخطوة دي", formulaEn: "“Forward” + a wall ahead = a bump and a stop at that step",
    exampleAr: "مثال: في المستوى التالت، لو بدأت بـ«لف يمين» وبعدين «أمام» من نقطة البداية، هتخبط في الحائط الأفقي فورًا — الطريق الصح بيطلع لفوق الأول.",
    exampleEn: "Example: in level 3, if you start with “turn right” then “forward” from the start, you bump into the long wall at once — the right path climbs up first.",
  },
  {
    id: "debug", icon: Bug, color: "#c93a3a",
    titleAr: "٦ — تصحيح الأخطاء: شغّل، راقب، صلّح", titleEn: "6 — Debugging: Run, Watch, Fix",
    bodyAr: "الغلطة في البرمجة اسمها «بَج» (Bug)، وإيجادها وتصليحها اسمه «تصحيح الأخطاء» (Debugging). الطريقة الذهبية: شغّل البرنامج وراقب الروبوت خطوة خطوة — أول خطوة يتصرف فيها غلط هي مكان الغلطة أو قبلها بخطوة. صلّح الخطوة دي بس وشغّل تاني. كل المبرمجين في العالم بيشتغلوا كده!",
    bodyEn: "A mistake in programming is called a “bug”, and finding and fixing it is “debugging”. The golden method: run the program and watch the robot step by step — the first step where it behaves wrongly is where the bug is, or one step before it. Fix only that step and run again. Every programmer in the world works this way!",
    formulaAr: "شغّل → راقب خطوة خطوة → لاقي أول غلطة → صلّحها → شغّل تاني", formulaEn: "Run → watch step by step → find the first bug → fix it → run again",
    exampleAr: "مثال: لو الروبوت خبط في الخطوة ٤، متغيّرش البرنامج كله — راجع الأمر الرابع واللي قبله، غالبًا لفة ناقصة أو لفة زيادة.",
    exampleEn: "Example: if the robot bumps at step 4, do not rewrite the whole program — review the fourth command and the one before it; usually a missing or extra turn.",
  },
];

// ------------------------------------------------------------------
// Quiz
// ------------------------------------------------------------------
interface QuizQ { qAr: string; qEn: string; optionsAr: string[]; optionsEn: string[]; answer: number; whyAr: string; whyEn: string }
const QUIZ: QuizQ[] = [
  {
    qAr: "الروبوت وشه للشرق، وضغطت أمر «لف شمال» مرة واحدة — يبقى وشه لفين؟",
    qEn: "The robot faces east, and you press “turn left” once — which way does it face now?",
    optionsAr: ["الغرب", "الجنوب", "الشمال", "الشرق"],
    optionsEn: ["West", "South", "North", "East"],
    answer: 2,
    whyAr: "اللف شمال بيلف الروبوت ٩٠ درجة عكس اتجاه عقارب الساعة: من الشرق بيروح للشمال.",
    whyEn: "Turning left rotates the robot 90° counter-clockwise: from east it goes to north.",
  },
  {
    qAr: "حلقة ×٣ فيها أمر واحد «للأمام» — الروبوت هيمشي كام خطوة لما تتنفذ؟",
    qEn: "A ×3 loop holds one “forward” command — how many steps does the robot walk when it runs?",
    optionsAr: ["خطوة واحدة", "خطوتين", "٩ خطوات", "٣ خطوات"],
    optionsEn: ["One step", "Two steps", "9 steps", "3 steps"],
    answer: 3,
    whyAr: "الحلقة بتكرر اللي جواها ٣ مرات: أمر «أمام» واحد × ٣ تكرارات = ٣ خطوات.",
    whyEn: "The loop repeats its contents 3 times: one “forward” command × 3 repeats = 3 steps.",
  },
  {
    qAr: "ليه ترتيب الأوامر في البرنامج مهم جدًا؟",
    qEn: "Why does the order of commands in a program matter so much?",
    optionsAr: ["الروبوت بيختار الترتيب بنفسه", "مش مهم خالص، أي ترتيب يوصل", "لأن الروبوت بينفّذها بالترتيب، فتغيير الترتيب بيغيّر النتيجة", "عشان شكل البرنامج يبقى أحلى"],
    optionsEn: ["The robot picks the order itself", "It does not matter at all; any order works", "Because the robot executes them in order, so changing the order changes the result", "So the program looks nicer"],
    answer: 2,
    whyAr: "الروبوت بينفّذ الأوامر بنفس ترتيبها من الأول للآخر — وده اسمه «التسلسل»، وأي تبديل في الترتيب بيودي الروبوت لمكان مختلف.",
    whyEn: "The robot executes the commands in their exact order, first to last — that is “sequence”, and any swap in the order takes the robot somewhere different.",
  },
  {
    qAr: "الروبوت وشه لجدار، وأمرته بـ«للأمام» — إيه اللي هيحصل؟",
    qEn: "The robot faces a wall, and you order “forward” — what happens?",
    optionsAr: ["هيعدّي من خلال الجدار", "هيلف لوحده ويدوّر على طريق", "هيطير فوق الجدار", "هيخبط في الجدار والتشغيل هيقف عند الخطوة دي"],
    optionsEn: ["It passes through the wall", "It turns by itself and finds a way", "It flies over the wall", "It bumps into the wall and the run stops at that step"],
    answer: 3,
    whyAr: "الروبوت بينفّذ الأوامر بحذافيرها ومش بيقدر يعدي الحواجز — هيخبط والتشغيل هيقف، وساعتها تراجع الخطوة دي وتصلحها.",
    whyEn: "The robot follows commands to the letter and cannot pass barriers — it bumps and the run stops, and then you review and fix that step.",
  },
  {
    qAr: "«تصحيح الأخطاء» (Debugging) معناه إيه؟",
    qEn: "What does “debugging” mean?",
    optionsAr: ["مسح البرنامج كله والبدء من الصفر", "تشغيل البرنامج بسرعة أكبر", "تلوين أوامر البرنامج", "تلاقي الخطوة الغلط في البرنامج وتصلّحها"],
    optionsEn: ["Deleting the whole program and starting over", "Running the program faster", "Colouring the program's commands", "Finding the wrong step in the program and fixing it"],
    answer: 3,
    whyAr: "تصحيح الأخطاء هو إنك تراقب البرنامج أثناء التشغيل، تلاقي أول خطوة غلط، وتصلّحها — من غير ما تهدّ البرنامج كله.",
    whyEn: "Debugging means watching the program as it runs, finding the first wrong step, and fixing it — without tearing down the whole program.",
  },
  {
    qAr: "إمتى البرنامج يبقى «أكفأ» ويكسب نجمة الكفاءة؟",
    qEn: "When is a program “more efficient” and earning the efficiency star?",
    optionsAr: ["لما أوامره تبقى كتيرة جدًا", "لما يبقى فيه لفات كتير", "لما يوصل الروبوت للهدف بأقل عدد من الأوامر", "لما يبدأ دايمًا بحلقة"],
    optionsEn: ["When it has very many commands", "When it has lots of turns", "When it takes the robot to the goal with the fewest commands", "When it always starts with a loop"],
    answer: 2,
    whyAr: "الكفاءة يعني توصل لنفس النتيجة بشغل أقل: أوامر أقل — وغالبًا الحلقات هي اللي بتختصر التكرار وبتكسبك النجمة.",
    whyEn: "Efficiency means reaching the same result with less work: fewer commands — and loops are usually what cut the repetition and earn you the star.",
  },
];

// ------------------------------------------------------------------
// Progress — device-local, same pattern as the sibling lab features.
// ------------------------------------------------------------------
const LS_KEY = "emtehanak-robotlab-v1";
interface Progress { done: string[]; stars: Record<string, number>; bestQuiz: number }
function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return { done: [], stars: {}, bestQuiz: 0 };
    const p = JSON.parse(raw) as Partial<Progress>;
    return {
      done: Array.isArray(p.done) ? p.done.filter((x): x is string => typeof x === "string") : [],
      stars: p.stars && typeof p.stars === "object" ? p.stars : {},
      bestQuiz: typeof p.bestQuiz === "number" ? p.bestQuiz : 0,
    };
  } catch { return { done: [], stars: {}, bestQuiz: 0 }; }
}
function saveProgress(p: Progress) { try { localStorage.setItem(LS_KEY, JSON.stringify(p)); } catch { /* private mode */ } }

type RunState = "idle" | "running" | "won" | "crashed" | "ended";

// ------------------------------------------------------------------
// Screen
// ------------------------------------------------------------------
export function RobotLabScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [tab, setTab] = useState<"program" | "learn" | "quiz">("program");
  const [progress, setProgress] = useState<Progress>(loadProgress);

  // ---- level + program state ----
  const [levelId, setLevelId] = useState<string>(LEVELS[0]!.id);
  const level = LEVELS.find((lv) => lv.id === levelId) ?? LEVELS[0]!;
  const parsed = PARSED[level.id]!;
  const [programs, setPrograms] = useState<Record<string, Block[]>>({});
  const program = programs[level.id] ?? [];
  const [draft, setDraft] = useState<{ times: number; body: Cmd[] } | null>(null);

  // ---- robot + run state ----
  const [bot, setBotState] = useState(() => ({ x: parsed.start.x, y: parsed.start.y, dir: level.dir }));
  const botRef = useRef(bot);
  const setBot = (b: { x: number; y: number; dir: number }) => { botRef.current = b; setBotState(b); };
  const [collected, setCollectedState] = useState<Set<string>>(new Set());
  const collectedRef = useRef<Set<string>>(new Set());
  const setCollected = (s: Set<string>) => { collectedRef.current = s; setCollectedState(s); };
  const [runState, setRunState] = useState<RunState>("idle");
  const [stepNow, setStepNow] = useState(0);
  const [stepTotal, setStepTotal] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [feedbackTone, setFeedbackTone] = useState<"info" | "good" | "bad">("info");
  const stepsRef = useRef<Cmd[]>([]);
  const idxRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const parsedRef = useRef(parsed);
  parsedRef.current = parsed;
  const levelRef = useRef(level);
  levelRef.current = level;

  const stopTimer = () => {
    if (timerRef.current !== null) { window.clearInterval(timerRef.current); timerRef.current = null; }
  };
  useEffect(() => stopTimer, []);

  const say = (msg: string, tone: "info" | "good" | "bad") => { setFeedback(msg); setFeedbackTone(tone); };

  const resetBot = () => {
    stopTimer();
    const p = parsedRef.current;
    setBot({ x: p.start.x, y: p.start.y, dir: levelRef.current.dir });
    setCollected(new Set());
    setRunState("idle");
    setStepNow(0);
    setStepTotal(0);
    idxRef.current = 0;
    stepsRef.current = [];
  };

  const switchLevel = (id: string) => {
    const lv = LEVELS.find((x) => x.id === id) ?? LEVELS[0]!;
    stopTimer();
    setLevelId(lv.id);
    setDraft(null);
    const p = PARSED[lv.id]!;
    botRef.current = { x: p.start.x, y: p.start.y, dir: lv.dir };
    setBotState(botRef.current);
    collectedRef.current = new Set();
    setCollectedState(collectedRef.current);
    setRunState("idle");
    setStepNow(0);
    setStepTotal(0);
    idxRef.current = 0;
    stepsRef.current = [];
    setFeedback(null);
  };

  // ---- program editing (any edit parks the robot back at start) ----
  const setProgram = (blocks: Block[]) => {
    setPrograms((prev) => ({ ...prev, [level.id]: blocks }));
  };
  const touchProgram = () => { if (runState !== "idle") resetBot(); };

  const addCmd = (cmd: Cmd) => {
    if (runState === "running") return;
    touchProgram();
    if (draft) {
      if (draft.body.length >= 6) { say(L(lang, "الحلقة آخرها ٦ أوامر — اقفلها وابدأ واحدة جديدة لو محتاج أكتر.", "A loop holds at most 6 commands — close it and start a new one if you need more."), "bad"); return; }
      setDraft({ ...draft, body: [...draft.body, cmd] });
      return;
    }
    if (program.length >= 30) { say(L(lang, "البرنامج وصل لآخره (٣٠ أمر) — امسح أوامر مش محتاجها الأول.", "The program is full (30 blocks) — delete blocks you do not need first."), "bad"); return; }
    setProgram([...program, { kind: "cmd", cmd }]);
  };

  const startLoop = (times: number) => {
    if (runState === "running") return;
    touchProgram();
    if (draft) { say(L(lang, "انت بالفعل بتكتب حلقة — اقفلها الأول بزر «إنهاء الحلقة».", "You are already writing a loop — close it first with the “Close loop” button."), "bad"); return; }
    if (program.length >= 30) { say(L(lang, "البرنامج وصل لآخره (٣٠ أمر).", "The program is full (30 blocks)."), "bad"); return; }
    setDraft({ times, body: [] });
    say(L(lang, `بدأت حلقة ×${nf(lang, times)}: اختر الأوامر اللي هتتكرر، وبعدين اضغط «إنهاء الحلقة».`, `You started a ×${times} loop: pick the commands to repeat, then press “Close loop”.`), "info");
  };

  const closeLoop = () => {
    if (!draft) return;
    if (draft.body.length === 0) { say(L(lang, "الحلقة فاضية! اختر أمر واحد على الأقل يتكرر، أو امسح الحلقة بزر التراجع.", "The loop is empty! Pick at least one command to repeat, or cancel the loop with the undo button."), "bad"); return; }
    setProgram([...program, { kind: "loop", times: draft.times, body: draft.body }]);
    setDraft(null);
    say(L(lang, `اتقفلت الحلقة ×${nf(lang, draft.times)} وبقت أمر في برنامجك ✓`, `The ×${draft.times} loop is closed and is now a block in your program ✓`), "good");
  };

  const removeBlock = (i: number) => {
    if (runState === "running") return;
    touchProgram();
    setProgram(program.filter((_, j) => j !== i));
  };

  const undoLast = () => {
    if (runState === "running") return;
    touchProgram();
    if (draft) {
      if (draft.body.length > 0) setDraft({ ...draft, body: draft.body.slice(0, -1) });
      else setDraft(null);
      return;
    }
    if (program.length > 0) setProgram(program.slice(0, -1));
  };

  const clearAll = () => {
    if (runState === "running") return;
    resetBot();
    setProgram([]);
    setDraft(null);
    say(L(lang, "مسحت البرنامج كله — ابدأ من جديد!", "You cleared the whole program — start fresh!"), "info");
  };

  // ---- execution engine ----
  const finishRun = (b: { x: number; y: number; dir: number }) => {
    stopTimer();
    const p = parsedRef.current;
    const onGoal = b.x === p.goal.x && b.y === p.goal.y;
    if (onGoal && collectedRef.current.size < p.stars.length) {
      setRunState("ended");
      say(L(lang, `وصلت للعلم فعلًا… بس نسيت ${nf(lang, p.stars.length - collectedRef.current.size)} نجمة في الطريق! عدّي عليها وانت ماشي.`, `You reached the flag… but you left ${p.stars.length - collectedRef.current.size} star(s) behind on the way! Pass over them as you go.`), "bad");
      return;
    }
    setRunState("ended");
    say(L(lang, "البرنامج خلّص والروبوت لسه موصلش للعلم — راجع خطواتك: في لفة ناقصة أو خطوات «أمام» محتاجة تزودها؟", "The program ended and the robot has not reached the flag — review your steps: is a turn missing, or do you need more “forward” steps?"), "bad");
  };

  const winRun = () => {
    stopTimer();
    setRunState("won");
    const lv = levelRef.current;
    const p = parsedRef.current;
    const blocks = blockCount(programs[lv.id] ?? []);
    const allStars = collectedRef.current.size >= p.stars.length;
    const efficient = blocks <= lv.par;
    const earned = 1 + (allStars ? 1 : 0) + (efficient ? 1 : 0);
    setProgress((prev) => {
      const next: Progress = {
        done: prev.done.includes(lv.id) ? prev.done : [...prev.done, lv.id],
        stars: { ...prev.stars, [lv.id]: Math.max(prev.stars[lv.id] ?? 0, earned) },
        bestQuiz: prev.bestQuiz,
      };
      saveProgress(next);
      return next;
    });
    say(
      L(lang,
        `🎉 وصلت! الروبوت نفّذ برنامجك ووصل للعلم وكسبت ${nf(lang, earned)} من ٣ نجوم${allStars ? " · جمعت كل النجوم" : ""}${efficient ? ` · برنامج أكفأ (${nf(lang, blocks)} أمر بس)` : ` · برنامجك ${nf(lang, blocks)} أمر والأكفأ ${nf(lang, lv.par)} — جرّب تختصره بالحلقات!`}`,
        `🎉 You made it! The robot ran your program, reached the flag and earned ${earned} of 3 stars${allStars ? " · collected every star" : ""}${efficient ? ` · an efficient program (only ${blocks} blocks)` : ` · your program is ${blocks} blocks and the most efficient is ${lv.par} — try shortening it with loops!`}`),
      "good",
    );
  };

  const tick = () => {
    const steps = stepsRef.current;
    const i = idxRef.current;
    if (i >= steps.length) { finishRun(botRef.current); return; }
    idxRef.current = i + 1;
    setStepNow(i + 1);
    const cmd = steps[i]!;
    const b = botRef.current;
    const p = parsedRef.current;
    if (cmd === "L" || cmd === "R") {
      const nb = { ...b, dir: (b.dir + (cmd === "L" ? 3 : 1)) % 4 };
      setBot(nb);
      if (idxRef.current >= steps.length) finishRun(nb);
      return;
    }
    // cmd === "F"
    const nx = b.x + (DX[b.dir] ?? 0);
    const ny = b.y + (DY[b.dir] ?? 0);
    if (nx < 0 || ny < 0 || nx >= p.w || ny >= p.h || p.walls.has(key(nx, ny))) {
      stopTimer();
      setRunState("crashed");
      say(L(lang, `💥 خبطة في الخطوة ${nf(lang, i + 1)}! الروبوت وشه لـ${DIR_AR[b.dir]} وقدامه جدار — دي هي الخطوة الغلط: راجع الأمر ده واللي قبله وصلّحهم (ده هو «تصحيح الأخطاء»).`, `💥 Bump at step ${i + 1}! The robot faces ${DIR_EN[b.dir]} and a wall is ahead — that is the faulty step: review this command and the one before it and fix them (that is “debugging”).`), "bad");
      return;
    }
    const nb = { x: nx, y: ny, dir: b.dir };
    setBot(nb);
    if (p.stars.some((s) => s.x === nx && s.y === ny) && !collectedRef.current.has(key(nx, ny))) {
      const next = new Set(collectedRef.current);
      next.add(key(nx, ny));
      setCollected(next);
    }
    if (nx === p.goal.x && ny === p.goal.y && collectedRef.current.size >= p.stars.length) { winRun(); return; }
    if (idxRef.current >= steps.length) finishRun(nb);
  };

  const startRun = () => {
    if (draft) { say(L(lang, "اقفل الحلقة الأول بزر «إنهاء الحلقة» وبعدين شغّل.", "Close the loop first with the “Close loop” button, then run."), "bad"); return; }
    const flat = expandProgram(program);
    if (flat.length === 0) { say(L(lang, "برنامجك فاضي! اختر أمر واحد على الأقل من لوحة الأوامر تحت.", "Your program is empty! Pick at least one command from the command palette below."), "bad"); return; }
    resetBot();
    stepsRef.current = flat;
    setStepTotal(flat.length);
    idxRef.current = 0;
    setStepNow(0);
    setRunState("running");
    say(L(lang, "الروبوت بينفّذ برنامجك… راقب كل خطوة!", "The robot is running your program… watch every step!"), "info");
    timerRef.current = window.setInterval(tick, 430);
  };

  const stopRun = () => {
    stopTimer();
    setRunState("idle");
    say(L(lang, "وقفت التشغيل. الروبوت واقف مكانه — عدّل برنامجك وشغّل من الأول بزر «إعادة».", "You stopped the run. The robot stands where it is — edit your program and restart with the “Reset” button."), "info");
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
      setProgress((p) => { const np = { ...p, bestQuiz: Math.max(p.bestQuiz, score) }; saveProgress(np); return np; });
    }
  };

  const totalStars = LEVELS.reduce((n, lv) => n + (progress.stars[lv.id] ?? 0), 0);
  const blocks = blockCount(program);
  const flatLen = useMemo(() => expandProgram(program).length, [program]);
  const running = runState === "running";
  const nextLevel = LEVELS[LEVELS.findIndex((lv) => lv.id === level.id) + 1];

  const cells: { x: number; y: number }[] = [];
  for (let y = 0; y < parsed.h; y++) for (let x = 0; x < parsed.w; x++) cells.push({ x, y });

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Bot className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "مختبر الروبوت المتحرك", "Robot Lab")}</span>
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
            "هنا انت المبرمج! اكتب برنامجًا من أوامر بسيطة (للأمام، لف شمال، لف يمين، وحلقات بتكرر الأوامر) وخلّي الروبوت ينفّذه خطوة خطوة لحد ما يوصل للعلم — واجمع النجوم اللي في طريقه. ٦ مستويات بتتصعّب واحدة واحدة: من مشية مستقيمة لحد متاهة كبيرة متعرجة. كل مستوى ٣ نجوم: نجمة للوصول، ونجمة لجمع كل النجوم، ونجمة للكفاءة لو وصلت بأقل عدد أوامر. ولو خبط في جدار؟ مبروك — دي فرصتك تتعلم «تصحيح الأخطاء» زي المبرمجين الحقيقيين!",
            "Here you are the programmer! Write a program from simple commands (forward, turn left, turn right, and loops that repeat commands) and let the robot execute it step by step until it reaches the flag — collecting the stars on its way. Six levels grow harder one by one: from a straight walk to a big winding maze. Each level holds 3 stars: one for arriving, one for collecting every star, and one for efficiency if you arrive with the fewest blocks. And if it bumps into a wall? Congratulations — that is your chance to learn “debugging” like real programmers!")}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
          <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
            <Target className="h-4 w-4" />
            {L(lang, `خلّصت ${nf(lang, progress.done.length)} من ${nf(lang, LEVELS.length)} مستويات`, `Finished ${progress.done.length} of ${LEVELS.length} levels`)}
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-goldsoft px-3 py-1" style={{ color: "var(--gold)" }}>
            <Star className="h-4 w-4" />
            {L(lang, `نجومك: ${nf(lang, totalStars)} من ${nf(lang, LEVELS.length * 3)}`, `Your stars: ${totalStars} of ${LEVELS.length * 3}`)}
          </span>
          {progress.bestQuiz > 0 && (
            <span className="flex items-center gap-1.5 rounded-full bg-goldsoft px-3 py-1" style={{ color: "var(--gold)" }}>
              <Lightbulb className="h-4 w-4" />
              {L(lang, `أفضل اختبار: ${nf(lang, progress.bestQuiz)}/${nf(lang, QUIZ.length)}`, `Best quiz: ${progress.bestQuiz}/${QUIZ.length}`)}
            </span>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-3 grid grid-cols-3 gap-2" role="tablist" aria-label={L(lang, "أقسام مختبر الروبوت", "Robot lab sections")}>
        {([
          { id: "program" as const, ar: "برمِج الروبوت", en: "Program", icon: Bot },
          { id: "learn" as const, ar: "تعلّم البرمجة", en: "Learn", icon: ListOrdered },
          { id: "quiz" as const, ar: "اختبار سريع", en: "Quick Quiz", icon: Lightbulb },
        ]).map((tb) => (
          <button key={tb.id} type="button" role="tab" aria-selected={tab === tb.id}
            onClick={() => setTab(tb.id)}
            className="flex min-h-11 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 text-xs font-bold sm:flex-row sm:text-sm"
            style={tab === tb.id ? { background: "var(--accent)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
            <tb.icon className="h-4.5 w-4.5 shrink-0" /> {L(lang, tb.ar, tb.en)}
          </button>
        ))}
      </div>

      {tab === "program" && (
        <>
          {/* Level picker */}
          <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label={L(lang, "اختر المستوى", "Choose the level")}>
            {LEVELS.map((lv) => {
              const active = lv.id === level.id;
              const done = progress.done.includes(lv.id);
              const stars = progress.stars[lv.id] ?? 0;
              return (
                <button key={lv.id} type="button" disabled={running} onClick={() => switchLevel(lv.id)} aria-pressed={active}
                  className="flex min-h-11 items-center gap-1.5 rounded-2xl px-3 py-1.5 text-xs font-bold disabled:opacity-50"
                  style={active ? { background: "var(--accent)", color: "#fff" } : { border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                  {done ? <Check className="h-4 w-4 shrink-0" /> : <Bot className="h-4 w-4 shrink-0" />}
                  {L(lang, lv.nameAr, lv.nameEn)}
                  {stars > 0 && (
                    <span className="flex items-center gap-0.5" style={{ color: active ? "#ffd968" : "var(--gold)" }}>
                      {Array.from({ length: stars }, (_, i) => <Star key={i} className="h-3.5 w-3.5" fill="currentColor" />)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Hint */}
          <p className="mb-3 flex items-start gap-1.5 rounded-2xl bg-goldsoft px-3.5 py-2.5 text-sm leading-relaxed text-ink" role="note">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} />
            <span><strong>{L(lang, "تلميح: ", "Hint: ")}</strong>{L(lang, level.hintAr, level.hintEn)}</span>
          </p>

          {/* Maze */}
          <section className="rounded-3xl border border-line bg-surface p-3.5 shadow-sm" aria-label={L(lang, `متاهة ${level.nameAr}`, `The ${level.nameEn} maze`)}>
            {/* dir=ltr: the maze grid and the robot overlay share one
                physical coordinate system (column 1 at the left, east
                to the right) — inside the RTL page an unmarked grid
                would lay its cells out right-to-left while the robot
                overlay moves left-to-right, mirroring the robot's
                path against the walls it must avoid. */}
            <div dir="ltr" className="relative mx-auto w-full" style={{ maxWidth: parsed.w >= 7 ? "30rem" : "26rem" }}>
              <div className="grid" style={{ gridTemplateColumns: `repeat(${parsed.w}, 1fr)` }}>
                {cells.map(({ x, y }) => {
                  const k = key(x, y);
                  const isWall = parsed.walls.has(k);
                  const isGoal = parsed.goal.x === x && parsed.goal.y === y;
                  const isStart = parsed.start.x === x && parsed.start.y === y;
                  const star = parsed.stars.find((s) => s.x === x && s.y === y);
                  const gotStar = star ? collected.has(k) : false;
                  return (
                    <div key={k} className="aspect-square p-[3px]">
                      <div className="flex h-full w-full items-center justify-center rounded-lg"
                        style={isWall
                          ? { background: "var(--surface-2)", border: "2px solid var(--border)" }
                          : isGoal
                            ? { background: "var(--gold-soft)", border: "2px solid var(--gold)" }
                            : isStart
                              ? { background: "var(--accent-soft)", border: "1.5px dashed var(--accent)" }
                              : { background: "var(--surface)", border: "1px solid var(--border)" }}>
                        {isWall && <Blocks className="h-[55%] w-[55%]" style={{ color: "var(--dim)" }} aria-hidden />}
                        {isGoal && <Flag className="h-[58%] w-[58%]" style={{ color: "var(--gold)" }} aria-label={L(lang, "الهدف", "Goal")} />}
                        {star && (
                          <Star className="h-[52%] w-[52%]" fill={gotStar ? "var(--dim)" : "var(--gold)"}
                            style={{ color: gotStar ? "var(--dim)" : "var(--gold)", opacity: gotStar ? 0.45 : 1 }}
                            aria-label={gotStar ? L(lang, "نجمة اتجمعت", "Star collected") : L(lang, "نجمة", "Star")} />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {/* The robot — glides between cells, arrow shows facing */}
              <div className="pointer-events-none absolute left-0 top-0"
                style={{
                  width: `${100 / parsed.w}%`, height: `${100 / parsed.h}%`,
                  transform: `translate(${bot.x * 100}%, ${bot.y * 100}%)`,
                  transition: "transform 380ms ease",
                }}>
                <div className={`flex h-full w-full items-center justify-center ${runState === "crashed" ? "anim-shake" : ""}`}>
                  <div className="relative flex h-[84%] w-[84%] items-center justify-center rounded-full shadow-md"
                    style={{ background: runState === "won" ? "var(--good)" : "var(--accent)" }}>
                    <Bot className="h-[64%] w-[64%] text-white" aria-hidden />
                    <div className="absolute inset-0" style={{ transform: `rotate(${bot.dir * 90}deg)`, transition: "transform 300ms ease" }}>
                      <ChevronLeft className="absolute left-1/2 top-[-7px] h-4 w-4 -translate-x-1/2 rotate-90" style={{ color: "var(--gold)" }} fill="currentColor" aria-hidden />
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <p className="mt-2.5 text-center text-xs font-bold text-dim" role="status">
              {L(lang,
                `الروبوت في العمود ${nf(lang, bot.x + 1)}، الصف ${nf(lang, bot.y + 1)} — وشه لـ${DIR_AR[bot.dir]} · النجوم اللي جمعها: ${nf(lang, collected.size)} من ${nf(lang, parsed.stars.length)}`,
                `The robot is at column ${bot.x + 1}, row ${bot.y + 1} — facing ${DIR_EN[bot.dir]} · stars collected: ${collected.size} of ${parsed.stars.length}`)}
              {running && <span>{L(lang, ` · خطوة ${nf(lang, stepNow)} من ${nf(lang, stepTotal)}`, ` · step ${stepNow} of ${stepTotal}`)}</span>}
            </p>
          </section>

          {/* Program strip */}
          <section className="mt-3 rounded-3xl border border-line bg-surface p-3.5 shadow-sm" aria-label={L(lang, "برنامجك", "Your program")}>
            <h2 className="flex flex-wrap items-center justify-between gap-2 font-display text-base font-bold text-ink">
              <span>{L(lang, "برنامجك", "Your program")}</span>
              <span className="text-xs font-bold text-dim">
                {L(lang, `${nf(lang, blocks)} أمر · بينفّذ ${nf(lang, flatLen)} خطوة · الأكفأ ${nf(lang, level.par)} أمر`, `${blocks} blocks · runs ${flatLen} steps · most efficient ${level.par} blocks`)}
                {blocks > 0 && blocks <= level.par && <span style={{ color: "var(--gold)" }}> ★</span>}
              </span>
            </h2>
            {program.length === 0 && !draft ? (
              <p className="mt-2.5 rounded-xl bg-surface2 px-3 py-2.5 text-sm leading-relaxed text-dim">
                {L(lang, "لسه فاضي — اختر أوامر من اللوحة تحت وهتظهر هنا بالترتيب. اضغط أي أمر هنا عشان تمسحه.", "Still empty — pick commands from the palette below and they will appear here in order. Tap any block here to delete it.")}
              </p>
            ) : (
              <div className="mt-2.5 flex flex-wrap items-start gap-1.5">
                {program.map((b, i) => {
                  if (b.kind === "cmd") {
                    const Icon = CMD_ICON[b.cmd];
                    return (
                      <button key={i} type="button" disabled={running} onClick={() => removeBlock(i)}
                        aria-label={L(lang, `امسح الأمر ${i + 1}: ${CMD_AR[b.cmd]}`, `Delete block ${i + 1}: ${CMD_EN[b.cmd]}`)}
                        className="flex h-11 w-11 items-center justify-center rounded-xl text-white disabled:opacity-50"
                        style={{ background: b.cmd === "F" ? "var(--accent)" : b.cmd === "L" ? "#3f7fbf" : "#7a5fb5" }}>
                        <Icon className="h-5 w-5" />
                      </button>
                    );
                  }
                  return (
                    <button key={i} type="button" disabled={running} onClick={() => removeBlock(i)}
                      aria-label={L(lang, `امسح الأمر ${i + 1}: حلقة ×${b.times}`, `Delete block ${i + 1}: a ×${b.times} loop`)}
                      className="flex min-h-11 items-center gap-1 rounded-xl px-2 disabled:opacity-50"
                      style={{ border: "2px dashed #7a5fb5", background: "var(--surface)" }}>
                      <span className="flex items-center gap-0.5 text-xs font-black" style={{ color: "#7a5fb5" }}>
                        <Repeat className="h-4 w-4" />×{nf(lang, b.times)}
                      </span>
                      {b.body.map((c, j) => {
                        const Icon = CMD_ICON[c];
                        return (
                          <span key={j} className="flex h-8 w-8 items-center justify-center rounded-lg text-white"
                            style={{ background: c === "F" ? "var(--accent)" : c === "L" ? "#3f7fbf" : "#7a5fb5" }}>
                            <Icon className="h-4 w-4" />
                          </span>
                        );
                      })}
                    </button>
                  );
                })}
                {draft && (
                  <span className="flex min-h-11 items-center gap-1 rounded-xl px-2 pop-in"
                    style={{ border: "2px dashed var(--gold)", background: "var(--gold-soft)" }}
                    aria-label={L(lang, `حلقة ×${draft.times} لسه بتتكتب`, `A ×${draft.times} loop being written`)}>
                    <span className="flex items-center gap-0.5 text-xs font-black" style={{ color: "var(--gold)" }}>
                      <Repeat className="h-4 w-4" />×{nf(lang, draft.times)}
                    </span>
                    {draft.body.length === 0
                      ? <span className="text-xs font-bold text-dim">{L(lang, "اختر أوامر…", "Pick commands…")}</span>
                      : draft.body.map((c, j) => {
                        const Icon = CMD_ICON[c];
                        return (
                          <span key={j} className="flex h-8 w-8 items-center justify-center rounded-lg text-white"
                            style={{ background: c === "F" ? "var(--accent)" : c === "L" ? "#3f7fbf" : "#7a5fb5" }}>
                            <Icon className="h-4 w-4" />
                          </span>
                        );
                      })}
                  </span>
                )}
              </div>
            )}

            {/* Command palette */}
            <div className="mt-3 grid grid-cols-3 gap-2">
              {([
                { cmd: "F" as Cmd, color: "var(--accent)", ar: "للأمام", en: "Forward" },
                { cmd: "L" as Cmd, color: "#3f7fbf", ar: "لف شمال", en: "Turn left" },
                { cmd: "R" as Cmd, color: "#7a5fb5", ar: "لف يمين", en: "Turn right" },
              ]).map((b) => {
                const Icon = CMD_ICON[b.cmd];
                return (
                  <button key={b.cmd} type="button" disabled={running} onClick={() => addCmd(b.cmd)}
                    className="flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-2 text-xs font-bold text-white disabled:opacity-50"
                    style={{ background: b.color }}>
                    <Icon className="h-5 w-5" /> {L(lang, b.ar, b.en)}
                  </button>
                );
              })}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button type="button" disabled={running || !!draft} onClick={() => startLoop(2)}
                className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl px-2 text-sm font-bold disabled:opacity-50"
                style={{ border: "2px dashed #7a5fb5", color: "#7a5fb5", background: "var(--surface)" }}>
                <Repeat className="h-4.5 w-4.5" /> {L(lang, "حلقة ×٢", "Loop ×2")}
              </button>
              <button type="button" disabled={running || !!draft} onClick={() => startLoop(3)}
                className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl px-2 text-sm font-bold disabled:opacity-50"
                style={{ border: "2px dashed #7a5fb5", color: "#7a5fb5", background: "var(--surface)" }}>
                <Repeat className="h-4.5 w-4.5" /> {L(lang, "حلقة ×٣", "Loop ×3")}
              </button>
            </div>
            {draft && (
              <button type="button" onClick={closeLoop}
                className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl font-bold text-white pop-in" style={{ background: "var(--gold)" }}>
                <Check className="h-5 w-5" /> {L(lang, `إنهاء الحلقة ×${nf(lang, draft.times)}`, `Close the ×${draft.times} loop`)}
              </button>
            )}

            {/* Run controls */}
            <div className="mt-3 flex flex-wrap gap-2">
              {running ? (
                <button type="button" onClick={stopRun}
                  className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-4 font-display text-base font-black text-white" style={{ background: "var(--bad)" }}>
                  <Square className="h-5 w-5" /> {L(lang, "إيقاف", "Stop")}
                </button>
              ) : (
                <button type="button" onClick={startRun}
                  className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-4 font-display text-base font-black text-white" style={{ background: "var(--accent)" }}>
                  <Play className="h-5 w-5" /> {L(lang, "شغّل البرنامج", "Run the program")}
                </button>
              )}
              <button type="button" disabled={running} onClick={() => { resetBot(); setFeedback(null); }}
                className="flex min-h-12 items-center justify-center gap-1.5 rounded-2xl px-4 text-sm font-bold disabled:opacity-50"
                style={{ border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                <RefreshCcw className="h-4.5 w-4.5" /> {L(lang, "إعادة الروبوت", "Reset robot")}
              </button>
              <button type="button" disabled={running || (program.length === 0 && !draft)} onClick={undoLast}
                className="flex min-h-12 items-center justify-center gap-1.5 rounded-2xl px-4 text-sm font-bold disabled:opacity-50"
                style={{ border: "2px solid var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                <Undo2 className="h-4.5 w-4.5" /> {L(lang, "تراجع", "Undo")}
              </button>
              <button type="button" disabled={running || (program.length === 0 && !draft)} onClick={clearAll}
                className="flex min-h-12 items-center justify-center gap-1.5 rounded-2xl px-4 text-sm font-bold disabled:opacity-50"
                style={{ border: "2px solid var(--border)", color: "var(--bad)", background: "var(--surface)" }}>
                <Trash2 className="h-4.5 w-4.5" /> {L(lang, "مسح الكل", "Clear all")}
              </button>
            </div>

            {feedback && (
              <p className="mt-3 flex items-start gap-1.5 rounded-xl px-3 py-2.5 text-sm font-bold leading-relaxed" role="status"
                style={feedbackTone === "good"
                  ? { background: "var(--good-soft)", color: "var(--good)" }
                  : feedbackTone === "bad"
                    ? { background: "var(--bad-soft)", color: "var(--bad)" }
                    : { background: "var(--accent-soft)", color: "var(--ink)" }}>
                {feedbackTone === "good" ? <Trophy className="mt-0.5 h-4 w-4 shrink-0" /> : feedbackTone === "bad" ? <Bug className="mt-0.5 h-4 w-4 shrink-0" /> : <Bot className="mt-0.5 h-4 w-4 shrink-0 text-accent" />}
                <span>{feedback}</span>
              </p>
            )}
            {runState === "won" && nextLevel && (
              <button type="button" onClick={() => switchLevel(nextLevel.id)}
                className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl font-display text-base font-black text-white pop-in" style={{ background: "var(--gold)" }}>
                {L(lang, `المستوى الجاي: ${nextLevel.nameAr}`, `Next level: ${nextLevel.nameEn}`)} <ChevronLeft className="h-5 w-5 rtl:rotate-0 ltr:rotate-180" />
              </button>
            )}
          </section>
        </>
      )}

      {tab === "learn" && (
        <section className="space-y-3" aria-label={L(lang, "مفاهيم البرمجة", "Programming concepts")}>
          {CONCEPTS.map((c) => (
            <article key={c.id} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: c.color, color: "#fff" }}>
                  <c.icon className="h-5 w-5" />
                </span>
                {L(lang, c.titleAr, c.titleEn)}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink">{L(lang, c.bodyAr, c.bodyEn)}</p>
              <p className="mt-2.5 rounded-xl px-3 py-2 text-center font-display text-sm font-bold" style={{ background: "var(--surface-2)", color: "var(--ink)" }} dir="auto">
                {L(lang, c.formulaAr, c.formulaEn)}
              </p>
              <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-goldsoft px-3 py-2 text-sm leading-relaxed text-ink">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} />
                {L(lang, c.exampleAr, c.exampleEn)}
              </p>
            </article>
          ))}
          <button type="button" onClick={() => setTab("program")}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl font-bold text-white" style={{ background: "var(--accent)" }}>
            <Bot className="h-5 w-5" /> {L(lang, "طبّق اللي اتعلمته وبرمِج الروبوت", "Apply what you learned — program the robot")}
          </button>
        </section>
      )}

      {tab === "quiz" && (
        <section aria-label={L(lang, "اختبار البرمجة السريع", "The quick programming quiz")}>
          <div className="mb-3 flex items-center justify-between rounded-2xl border border-line bg-surface px-4 py-3 shadow-sm">
            <span className="text-sm font-bold text-ink">{L(lang, `أجبت ${nf(lang, quizAnswered)} من ${nf(lang, QUIZ.length)}`, `Answered ${quizAnswered} of ${QUIZ.length}`)}</span>
            <span className="flex items-center gap-1.5 text-sm font-bold" style={{ color: "var(--gold)" }}>
              <Trophy className="h-4.5 w-4.5" />
              {L(lang, `الصح: ${nf(lang, quizScore)}`, `Correct: ${quizScore}`)}
              {progress.bestQuiz > 0 && <span className="text-dim">· {L(lang, `الأفضل: ${nf(lang, progress.bestQuiz)}`, `Best: ${progress.bestQuiz}`)}</span>}
            </span>
          </div>
          <div className="space-y-3">
            {QUIZ.map((q, qi) => {
              const pick = quizPicks[qi];
              return (
                <article key={qi} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
                  <h3 className="font-display text-base font-bold leading-snug text-ink">{qi + 1}. {L(lang, q.qAr, q.qEn)}</h3>
                  <div className="mt-3 grid grid-cols-1 gap-2">
                    {(lang === "ar" ? q.optionsAr : q.optionsEn).map((opt, oi) => {
                      const isAnswer = oi === q.answer;
                      const isPick = pick === oi;
                      const revealed = pick !== undefined;
                      return (
                        <button key={oi} type="button" disabled={revealed} onClick={() => pickQuiz(qi, oi)} aria-pressed={isPick}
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
                  ? L(lang, "علامة كاملة! انت مبرمج روبوتات حقيقي 🏆", "Full marks! You are a real robot programmer 🏆")
                  : quizScore >= 4
                    ? L(lang, `أحسنت! ${nf(lang, quizScore)} من ${nf(lang, QUIZ.length)} — برامجك في أيد أمينة`, `Well done! ${quizScore} of ${QUIZ.length} — your programs are in safe hands`)
                    : L(lang, `${nf(lang, quizScore)} من ${nf(lang, QUIZ.length)} — راجع «تعلّم البرمجة» وحاول تاني`, `${quizScore} of ${QUIZ.length} — review “Learn” and try again`)}
              </p>
              <button type="button" onClick={() => setQuizPicks({})}
                className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl px-5 font-bold text-white" style={{ background: "var(--accent)" }}>
                <RotateCcw className="h-4.5 w-4.5" /> {L(lang, "إعادة الاختبار", "Retake the quiz")}
              </button>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
