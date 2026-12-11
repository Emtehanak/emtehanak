// ورشة صناعة ألعاب فيديو — video game maker workshop.
// (Wow queue #3 of 14, 2026-12-11.) A real platformer level editor:
// paint ground, floating bricks, coins, patrolling enemies, spikes,
// springs, a start and a goal on a 16×9 grid, then PLAY your own
// level with gravity, jumping, coin collecting, enemy stomping and
// hearts — touch buttons on phones, arrow keys/WASD on keyboards.
// Levels save to a device library. Six learn cards, six challenges,
// 8-question final quiz (kind "gamemaker"), badge «صانع الألعاب».
import { useEffect, useRef, useState } from "react";
import {
  ArrowUp, ChevronLeft, ChevronRight, Coins, Eraser, Flag, Gamepad2,
  Heart, Play, Save, Square, Trash2,
} from "lucide-react";
import {
  L, StationShell, WowScreenShell,
  flagChallenge, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

const COLS = 16;
const ROWS = 9;
type Tile = "." | "#" | "=" | "o" | "e" | "^" | "s" | "G" | "P";
const TOOLS: { id: Tile; ar: string; en: string; glyph: string; bg: string }[] = [
  { id: "#", ar: "أرض", en: "Ground", glyph: "▦", bg: "#8a5a2b" },
  { id: "=", ar: "منصة عائمة", en: "Floating platform", glyph: "▬", bg: "#c97b12" },
  { id: "o", ar: "عملة", en: "Coin", glyph: "●", bg: "#f5c542" },
  { id: "e", ar: "عدو", en: "Enemy", glyph: "◆", bg: "#c93a3a" },
  { id: "^", ar: "أشواك", en: "Spikes", glyph: "▲", bg: "#5d7169" },
  { id: "s", ar: "نطّاطة", en: "Spring", glyph: "≋", bg: "#7c4dbd" },
  { id: "P", ar: "نقطة البداية", en: "Start point", glyph: "P", bg: "#2471a3" },
  { id: "G", ar: "الهدف (علم)", en: "Goal flag", glyph: "⚑", bg: "#178a50" },
  { id: ".", ar: "ممحاة", en: "Eraser", glyph: "⌫", bg: "var(--surface-2)" },
];
const PRESET = [
  "................",
  "................",
  "......o.o.......",
  ".....=====......",
  "..o.......o..G..",
  ".===...e..===###",
  "P......###......",
  "#####..^^^..o...",
  "################",
];
const emptyLevel = (): string[] => [
  ...Array.from({ length: ROWS - 1 }, () => ".".repeat(COLS)),
  "#".repeat(COLS),
];
interface SavedLevel { name: string; grid: string[] }
const LEVELS_KEY = "emtehanak-gamemaker-levels-v1";
function loadLevels(): SavedLevel[] {
  try {
    const raw = localStorage.getItem(LEVELS_KEY);
    if (!raw) return [];
    const p = JSON.parse(raw) as SavedLevel[];
    return Array.isArray(p) ? p.filter((l) => l && Array.isArray(l.grid)) : [];
  } catch { return []; }
}
const tileAt = (grid: string[], x: number, y: number): Tile => {
  if (x < 0 || x >= COLS || y < 0 || y >= ROWS) return "#";
  return (grid[y]?.[x] ?? ".") as Tile;
};
const solid = (t: Tile) => t === "#" || t === "=";

const LEARN: LearnCard[] = [
  { ar: "حلقة اللعب", en: "The game loop",
    bAr: "كل لعبة ناجحة فيها حلقة: هدف واضح، تحدٍّ، مكافأة، ثم تحدٍّ أكبر. في لعبتك: اوصل للعلم (هدف)، عدّي الأعداء والأشواك (تحدٍّ)، اجمع العملات (مكافأة). لو حلقة من دول وقعت، اللاعب بيزهق.",
    bEn: "Every successful game has a loop: a clear goal, a challenge, a reward, then a bigger challenge. In your game: reach the flag (goal), pass enemies and spikes (challenge), collect coins (reward). Break one link and the player gets bored." },
  { ar: "تصميم المراحل", en: "Level design",
    bAr: "المرحلة الحلوة بتعلّم اللاعب وهي بتلعب: أول قفزة سهلة، بعدين أصعب، وبعدين عدو، وبعدين مزيج. ما ترميش كل الصعوبة في أول ٥ ثواني — وخلي اللاعب يشوف الهدف أو يحس إنه بيقرب منه.",
    bEn: "A good level teaches while you play: an easy first jump, then harder, then an enemy, then a mix. Do not throw all the difficulty into the first five seconds — and let the player see the goal or feel it getting closer." },
  { ar: "الجاذبية والقفز", en: "Gravity and jumping",
    bAr: "شخصيتك بتقفز بسرعة لفوق وبعدين الجاذبية تشدها لتحت بتسارع. إحساس القفزة الحلو بييجي من موازنة قوة القفز والجاذبية وسرعة الحركة — مصممين الألعاب بيظبطوا الأرقام دي مئات المرات.",
    bEn: "Your character leaps up with a burst of speed, then gravity pulls it down with acceleration. A great-feeling jump comes from balancing jump power, gravity and move speed — designers tune those numbers hundreds of times." },
  { ar: "المكافآت والمخاطر", en: "Rewards and risks",
    bAr: "العملة اللي فوق الأشواك أغلى من العملة اللي على الطريق، لأنها بتطلب مخاطرة. المصمم الشاطر بيحط المكافآت الكبيرة في أماكن خطيرة فيخلي اللاعب يختار: أمان ولا كنز؟",
    bEn: "A coin above spikes is worth more than one on the path, because it demands risk. A smart designer puts big rewards in dangerous spots so the player chooses: safety or treasure?" },
  { ar: "العدالة في اللعبة", en: "Fairness in games",
    bAr: "اللاعب بيقبل يخسر لو حس إن الغلطة غلطته، وبيكره اللعبة لو الخسارة جت من مفاجأة مستحيلة. عدو يظهر فجأة من غير تحذير ظلم؛ عدو باين وبيتحرك بنمط واضح تحدٍّ عادل.",
    bEn: "Players accept losing when the mistake feels theirs, and hate a game when loss comes from an impossible surprise. An enemy appearing from nowhere is unfair; a visible enemy with a clear pattern is a fair challenge." },
  { ar: "الاختبار والتعديل", en: "Playtesting and tweaking",
    bAr: "ولا مصمم بيظبط مرحلته من أول مرة. العب مرحلتك بنفسك، وخلي صاحبك يجربها وانت ساكت بتلاحظ: فين وقع؟ فين تاه؟ فين ضحك؟ ملاحظاته أغلى من رأيك في شغلك.",
    bEn: "No designer nails a level first try. Play your level yourself, then watch a friend try it in silence: where did they fall? Where did they get lost? Where did they smile? Their behaviour is worth more than your opinion of your work." },
];
const QUIZ: QuizQ[] = [
  { qAr: "حلقة اللعب الأساسية بتتكون من إيه؟", qEn: "What makes up the core game loop?",
    optsAr: ["هدف وتحدٍّ ومكافأة", "ألوان وصوت بس", "قائمة إعدادات", "شاشة بداية"], optsEn: ["Goal, challenge and reward", "Only colours and sound", "A settings menu", "A title screen"],
    answer: 0, whyAr: "هدف واضح ثم تحدٍّ ثم مكافأة، وبتتكرر بصعوبة أكبر.", whyEn: "A clear goal, then a challenge, then a reward, repeating harder." },
  { qAr: "أول قفزة في مرحلة جديدة المفروض تكون…", qEn: "The first jump in a new level should be…",
    optsAr: ["أصعب قفزة", "سهلة وتعلّم اللاعب", "مستحيلة", "مخفية"], optsEn: ["The hardest jump", "Easy, teaching the player", "Impossible", "Hidden"],
    answer: 1, whyAr: "المرحلة بتعلّم وهي بتلعب، والصعوبة بتزيد بالتدريج.", whyEn: "The level teaches while playing; difficulty ramps gradually." },
  { qAr: "إيه اللي بيشد الشخصية لتحت بعد القفز؟", qEn: "What pulls the character down after a jump?",
    optsAr: ["المغناطيس", "الجاذبية", "الريح دايمًا", "العملات"], optsEn: ["Magnetism", "Gravity", "Always the wind", "The coins"],
    answer: 1, whyAr: "الجاذبية بتسارع الجسم لتحت بعد ما قوة القفز تخلص.", whyEn: "Gravity accelerates the body downward once jump power fades." },
  { qAr: "عملة فوق أشواك قيمتها التصميمية أعلى ليه؟", qEn: "Why is a coin above spikes worth more by design?",
    optsAr: ["لونها مختلف", "بتطلب مخاطرة من اللاعب", "أكبر حجمًا", "بتتحرك"], optsEn: ["Different colour", "It demands risk from the player", "It is bigger", "It moves"],
    answer: 1, whyAr: "المكافأة الكبيرة في مكان خطر بتخلق اختيارًا ممتعًا.", whyEn: "A big reward in a dangerous spot creates a fun choice." },
  { qAr: "أنهي خسارة بيكرهها اللاعب أكتر؟", qEn: "Which loss do players hate most?",
    optsAr: ["خسارة من غلطته", "خسارة من مفاجأة مستحيلة من غير تحذير", "خسارة بعد محاولة طويلة", "مفيش فرق"], optsEn: ["Losing by their own mistake", "Losing to an impossible surprise with no warning", "Losing after a long try", "No difference"],
    answer: 1, whyAr: "العدالة: اللاعب يقبل غلطته ويرفض الظلم.", whyEn: "Fairness: players accept their mistakes and reject injustice." },
  { qAr: "أحسن طريقة تختبر مرحلتك؟", qEn: "The best way to test your level?",
    optsAr: ["ما تلعبهاش أبدًا", "تلعبها وتخلي غيرك يجرب وانت بتلاحظ", "تسأل نفسك بس", "تنشرها فورًا"], optsEn: ["Never play it", "Play it and watch someone else try it", "Only ask yourself", "Publish it immediately"],
    answer: 1, whyAr: "ملاحظة لاعب حقيقي بتكشف أماكن الوقوع والتوهان.", whyEn: "Watching a real player reveals where they fall and get lost." },
  { qAr: "العدو اللي بيتحرك بنمط واضح رايح جاي…", qEn: "An enemy patrolling in a clear back-and-forth pattern is…",
    optsAr: ["ظلم", "تحدٍّ عادل يقدر اللاعب يتعلمه", "غلطة برمجية", "زينة"], optsEn: ["Unfair", "A fair challenge the player can learn", "A bug", "Decoration"],
    answer: 1, whyAr: "النمط الواضح بيخلي التوقيت مهارة مش حظ.", whyEn: "A clear pattern makes timing a skill, not luck." },
  { qAr: "لو مرحلتك صعبة جدًا من أول ثانية، اللاعب غالبًا…", qEn: "If your level is brutally hard from second one, players will likely…",
    optsAr: ["يحبها أكتر", "يسيبها ويزهق", "يخلصها أسرع", "يدفع فلوس"], optsEn: ["Love it more", "Quit and get bored", "Finish it faster", "Pay money"],
    answer: 1, whyAr: "الصعوبة لازم تتدرج عشان اللاعب يتعلم ويتحمس.", whyEn: "Difficulty must ramp so players learn and stay hooked." },
];

interface PlayState {
  x: number; y: number; vx: number; vy: number;
  hearts: number; coins: number; collected: Set<string>;
  stomped: Set<string>; invulnUntil: number; won: boolean; dead: boolean;
  startedAt: number; finishedSec: number | null;
}

export function GameMakerScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-gamemaker-v1");
  const [grid, setGrid] = useState<string[]>(PRESET);
  const [tool, setTool] = useState<Tile>("#");
  const [levels, setLevels] = useState<SavedLevel[]>(() => loadLevels());
  const [levelName, setLevelName] = useState("");
  const [playing, setPlaying] = useState(false);
  const [frame, setFrame] = useState(0);
  const [message, setMessage] = useState("");
  const paintRef = useRef(false);
  const playRef = useRef<PlayState | null>(null);
  const keysRef = useRef({ left: false, right: false, jump: false });
  const rafRef = useRef<number | null>(null);
  const gridRef = useRef(grid);
  gridRef.current = grid;

  const placed = grid.join("").split("").filter((c) => c !== ".").length;
  const hasStart = grid.join("").includes("P");
  const hasGoal = grid.join("").includes("G");

  const paint = (x: number, y: number) => {
    setGrid((prev) => {
      const next = prev.map((row) => row.split(""));
      if (tool === "P" || tool === "G") {
        for (let yy = 0; yy < ROWS; yy++)
          for (let xx = 0; xx < COLS; xx++)
            if (next[yy]?.[xx] === tool) next[yy]![xx] = ".";
      }
      const row = next[y];
      if (row) row[x] = tool;
      const joined = next.map((r) => r.join(""));
      if (joined.join("").split("").filter((c) => c !== ".").length >= 24) mark("built");
      return joined;
    });
  };

  const saveLevel = () => {
    const name = levelName.trim()
      || L(lang, `مرحلتي ${fmtNum(lang, levels.length + 1)}`, `My level ${levels.length + 1}`);
    const next = [...levels, { name, grid }];
    setLevels(next); setLevelName("");
    try { localStorage.setItem(LEVELS_KEY, JSON.stringify(next)); } catch { /* private mode */ }
    mark("saved");
  };
  const deleteLevel = (i: number) => {
    const next = levels.filter((_, j) => j !== i);
    setLevels(next);
    try { localStorage.setItem(LEVELS_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  };

  const startPlay = () => {
    const g = gridRef.current;
    let sx = 0.5; let sy = ROWS - 2;
    g.forEach((row, y) => { const x = row.indexOf("P"); if (x >= 0) { sx = x + 0.15; sy = y; } });
    playRef.current = {
      x: sx, y: sy, vx: 0, vy: 0, hearts: 3, coins: 0,
      collected: new Set(), stomped: new Set(), invulnUntil: 0,
      won: false, dead: false, startedAt: Date.now(), finishedSec: null,
    };
    setMessage("");
    setPlaying(true);
  };
  const stopPlay = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    setPlaying(false);
  };
  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); }, []);

  useEffect(() => {
    if (!playing) return;
    const onKey = (down: boolean) => (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "a") keysRef.current.left = down;
      if (e.key === "ArrowRight" || e.key === "d") keysRef.current.right = down;
      if (e.key === "ArrowUp" || e.key === "w" || e.key === " ") {
        keysRef.current.jump = down;
        if (down) e.preventDefault();
      }
    };
    const kd = onKey(true); const ku = onKey(false);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      const p = playRef.current;
      const g = gridRef.current;
      if (p && !p.won && !p.dead) {
        const W = 0.7; const H = 0.85;
        const speed = 5.2;
        p.vx = (keysRef.current.right ? speed : 0) - (keysRef.current.left ? speed : 0);
        p.vy = Math.min(14, p.vy + 26 * dt);
        // Horizontal move + collide
        p.x += p.vx * dt;
        const cornersX: [number, number][] = p.vx > 0
          ? [[p.x + W, p.y + 0.05], [p.x + W, p.y + H - 0.05]]
          : [[p.x, p.y + 0.05], [p.x, p.y + H - 0.05]];
        for (const [cx, cy] of cornersX) {
          if (solid(tileAt(g, Math.floor(cx), Math.floor(cy)))) {
            p.x = p.vx > 0 ? Math.floor(cx) - W - 0.001 : Math.floor(cx) + 1.001;
            break;
          }
        }
        p.x = Math.max(0, Math.min(COLS - W, p.x));
        // Vertical move + collide
        const wasFalling = p.vy > 0;
        p.y += p.vy * dt;
        let grounded = false;
        const cornersY: [number, number][] = p.vy > 0
          ? [[p.x + 0.05, p.y + H], [p.x + W - 0.05, p.y + H]]
          : [[p.x + 0.05, p.y], [p.x + W - 0.05, p.y]];
        for (const [cx, cy] of cornersY) {
          if (solid(tileAt(g, Math.floor(cx), Math.floor(cy)))) {
            if (p.vy > 0) { p.y = Math.floor(cy) - H; grounded = true; }
            else p.y = Math.floor(cy) + 1.001;
            p.vy = 0;
            break;
          }
        }
        if (grounded && keysRef.current.jump) p.vy = -10.5;
        // Tile interactions at player centre / feet
        const cx = Math.floor(p.x + W / 2);
        const cy = Math.floor(p.y + H / 2);
        const feetY = Math.floor(p.y + H - 0.05);
        const hurt = () => {
          if (now < p.invulnUntil) return;
          p.hearts -= 1;
          p.invulnUntil = now + 1400;
          p.vy = -7;
          if (p.hearts <= 0) {
            p.dead = true;
            setMessage(L(lang, "خلصت القلوب! عدّل مرحلتك أو حاول تاني.",
              "Out of hearts! Edit your level or try again."));
          }
        };
        for (const [tx, ty] of [[cx, cy], [cx, feetY]] as [number, number][]) {
          const t = tileAt(g, tx, ty);
          const key = `${tx},${ty}`;
          if (t === "o" && !p.collected.has(key)) {
            p.collected.add(key); p.coins += 1;
            if (p.coins >= 5) mark("coins");
          } else if (t === "^") hurt();
          else if (t === "s" && wasFalling) p.vy = -15;
          else if (t === "G" && !p.won) {
            p.won = true;
            p.finishedSec = Math.round((Date.now() - p.startedAt) / 1000);
            mark("finished");
            setMessage(L(lang,
              `وصلت للعلم في ${fmtNum(lang, p.finishedSec)} ثانية وجمعت ${fmtNum(lang, p.coins)} عملة!`,
              `You reached the flag in ${p.finishedSec}s with ${p.coins} coins!`));
          }
        }
        // Enemies patrol ±1 tile around their home
        g.forEach((row, ey) => {
          row.split("").forEach((ch, ex) => {
            if (ch !== "e") return;
            const key = `${ex},${ey}`;
            if (p.stomped.has(key)) return;
            const exPos = ex + 0.5 + Math.sin(now / 700 + ex) * 0.9;
            const overlap = Math.abs(p.x + W / 2 - exPos) < 0.55
              && Math.abs(p.y + H / 2 - (ey + 0.5)) < 0.7;
            if (overlap) {
              if (wasFalling && p.y + H - (ey + 0.5) < 0.45) {
                p.stomped.add(key); p.vy = -8; mark("stomp");
              } else hurt();
            }
          });
        });
        if (p.y > ROWS + 1) { p.hearts = 0; p.dead = true;
          setMessage(L(lang, "وقعت برّه المرحلة!", "You fell out of the level!")); }
      }
      setFrame((f) => f + 1);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, lang]);

  const p = playRef.current;
  void frame;
  const cellPct = 100 / COLS;
  const rowPct = 100 / ROWS;

  const challenges = [
    flagChallenge("built", "ابنِ مرحلة فيها ٢٤ عنصرًا أو أكثر", "Build a level with 24 or more elements"),
    flagChallenge("coins", "اجمع ٥ عملات في جولة لعب واحدة", "Collect 5 coins in one play run"),
    flagChallenge("finished", "اوصل لعلم الهدف في مرحلة من صنعك", "Reach the goal flag in a level you made"),
    flagChallenge("saved", "احفظ مرحلة في مكتبتك على الجهاز", "Save a level to your device library"),
    learnChallenge, quizChallenge,
  ];

  return (
    <WowScreenShell {...props}
      titleAr="ورشة صناعة ألعاب فيديو" titleEn="Video Game Maker Workshop"
      icon={<Gamepad2 className="h-5 w-5" />}
      introAr="صمّم لعبة منصات حقيقية: ارسم الأرض والمنصات والعملات والأعداء والأشواك والنطّاطات وعلم الهدف على شبكة، وبعدين العب مرحلتك بنفسك — جاذبية وقفز وجمع عملات ودوس على الأعداء و٣ قلوب. احفظ مراحل في مكتبتك وخلي صحابك يجربوها. خلّص التحديات الستة واكسب شارة «صانع الألعاب»."
      introEn="Design a real platformer: paint ground, platforms, coins, enemies, spikes, springs and a goal flag on a grid, then play your own level — gravity, jumping, coin collecting, enemy stomping and 3 hearts. Save levels to your library and let friends try them. Finish all six challenges and earn the “Game Maker” badge."
      badgeAr="صانع الألعاب" badgeEn="Game Maker"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="gamemaker"
      quizIntroAr="٨ أسئلة عن حلقة اللعب وتصميم المراحل والعدالة والمكافآت — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on the game loop, level design, fairness and rewards — every correct answer earns 2 real account points."
      footnoteAr="مراحلِك بتتحفظ على جهازك بس. على الموبايل استخدم أزرار الحركة تحت المرحلة، وعلى الكمبيوتر الأسهم أو WASD والمسافة للقفز."
      footnoteEn="Your levels are saved only on your device. On phones use the movement buttons under the level; on computers use arrows or WASD and space to jump.">
      <StationShell icon={<Gamepad2 className="h-5 w-5" />}
        title={playing
          ? L(lang, "العب مرحلتك!", "Play your level!")
          : L(lang, "محرّر المرحلة — ارسم باللمس", "Level Editor — paint by touch")}>
        {!playing && (
          <>
            <div className="mt-3 flex flex-wrap gap-1.5" role="group"
              aria-label={L(lang, "أدوات الرسم", "Paint tools")}>
              {TOOLS.map((t) => (
                <button key={t.id} type="button" aria-pressed={tool === t.id}
                  onClick={() => setTool(t.id)}
                  className="flex min-h-10 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold"
                  style={tool === t.id
                    ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "var(--accent)" }
                    : { background: "var(--surface)", color: "var(--text)", borderColor: "var(--border)" }}>
                  <span aria-hidden="true">{t.glyph}</span> {L(lang, t.ar, t.en)}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs font-bold text-dim">
              {L(lang, `عناصر مرسومة: ${fmtNum(lang, placed)}`,
                `Elements placed: ${placed}`)}
              {!hasStart && L(lang, " · ناقص نقطة بداية", " · missing a start point")}
              {!hasGoal && L(lang, " · ناقص علم هدف", " · missing a goal flag")}
            </p>
          </>
        )}

        <div className="relative mt-3 w-full touch-none overflow-hidden rounded-2xl border border-line"
          style={{ aspectRatio: `${COLS}/${ROWS}`, background: "linear-gradient(180deg,#bfe3f5,#e8f6fd)" }}
          role="img"
          aria-label={L(lang, "شبكة مرحلة اللعبة", "Game level grid")}
          onPointerUp={() => { paintRef.current = false; }}
          onPointerLeave={() => { paintRef.current = false; }}>
          {grid.map((row, y) => row.split("").map((ch, x) => {
            const t = ch as Tile;
            if (t === ".") {
              return !playing ? (
                <button key={`${x}-${y}`} type="button" tabIndex={-1}
                  aria-label={`${x + 1},${y + 1}`}
                  className="absolute min-h-0 border border-white/40"
                  style={{ left: `${x * cellPct}%`, top: `${y * rowPct}%`,
                    width: `${cellPct}%`, height: `${rowPct}%`, background: "transparent" }}
                  onPointerDown={() => { paintRef.current = true; paint(x, y); }}
                  onPointerEnter={() => { if (paintRef.current) paint(x, y); }} />
              ) : null;
            }
            const def = TOOLS.find((tt) => tt.id === t);
            const collected = t === "o" && p?.collected.has(`${x},${y}`);
            const stomped = t === "e" && p?.stomped.has(`${x},${y}`);
            if (playing && (collected || stomped)) return null;
            const enemyShift = playing && t === "e"
              ? Math.sin(Date.now() / 700 + x) * 0.9 : 0;
            const inner = (
              <span className="flex h-full w-full items-center justify-center font-black"
                style={{
                  background: t === "o" || t === "G" || t === "P" || t === "e" || t === "^" || t === "s"
                    ? "transparent" : def?.bg,
                  color: t === "o" ? "#b97e10" : t === "e" ? "#c93a3a"
                    : t === "G" ? "#178a50" : t === "P" ? "#2471a3"
                    : t === "^" ? "#5d7169" : t === "s" ? "#7c4dbd" : "#fff",
                  fontSize: "clamp(10px,3.4vw,20px)",
                  transform: t === "e" ? `translateX(${enemyShift * 100}%)` : undefined,
                }}>
                {t === "o" ? "●" : t === "e" ? "◆" : t === "G" ? "⚑"
                  : t === "P" ? "P" : t === "^" ? "▲▲" : t === "s" ? "≋" : ""}
              </span>
            );
            return !playing ? (
              <button key={`${x}-${y}`} type="button" tabIndex={-1}
                aria-label={`${L(lang, def?.ar ?? "", def?.en ?? "")} ${x + 1},${y + 1}`}
                className="absolute min-h-0 border border-white/40 p-0"
                style={{ left: `${x * cellPct}%`, top: `${y * rowPct}%`,
                  width: `${cellPct}%`, height: `${rowPct}%` }}
                onPointerDown={() => { paintRef.current = true; paint(x, y); }}
                onPointerEnter={() => { if (paintRef.current) paint(x, y); }}>
                {inner}
              </button>
            ) : (
              <span key={`${x}-${y}`} className="absolute"
                style={{ left: `${x * cellPct}%`, top: `${y * rowPct}%`,
                  width: `${cellPct}%`, height: `${rowPct}%` }}>
                {inner}
              </span>
            );
          }))}
          {playing && p && (
            <span className="absolute flex items-center justify-center rounded-full font-black text-white shadow"
              style={{
                left: `${(p.x / COLS) * 100}%`, top: `${(p.y / ROWS) * 100}%`,
                width: `${(0.7 / COLS) * 100}%`, height: `${(0.85 / ROWS) * 100}%`,
                background: "var(--accent)", fontSize: "clamp(10px,3vw,18px)",
                opacity: Date.now() < p.invulnUntil ? 0.45 : 1,
              }} aria-hidden="true">☺</span>
          )}
        </div>

        {playing && p && (
          <>
            <div className="mt-2.5 flex items-center gap-3 text-sm font-black text-ink" role="status">
              <span className="flex items-center gap-1">
                {[0, 1, 2].map((i) => (
                  <Heart key={i} className="h-5 w-5"
                    style={{ color: i < p.hearts ? "var(--bad)" : "var(--border)",
                      fill: i < p.hearts ? "var(--bad)" : "transparent" }} />
                ))}
              </span>
              <span className="flex items-center gap-1" style={{ color: "var(--gold)" }}>
                <Coins className="h-5 w-5" /> {fmtNum(lang, p.coins)}
              </span>
              {message && <span className="flex-1 text-xs font-bold text-accent">{message}</span>}
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2" dir="ltr">
              <button type="button" aria-label={L(lang, "امشِ شمال", "Move left")}
                className="flex min-h-14 items-center justify-center rounded-2xl border border-line bg-surface text-ink active:bg-accentsoft"
                onPointerDown={() => { keysRef.current.left = true; }}
                onPointerUp={() => { keysRef.current.left = false; }}
                onPointerLeave={() => { keysRef.current.left = false; }}
                onContextMenu={(e) => e.preventDefault()}>
                <ChevronLeft className="h-7 w-7" />
              </button>
              <button type="button" aria-label={L(lang, "اقفز", "Jump")}
                className="flex min-h-14 items-center justify-center rounded-2xl bg-accent text-white"
                onPointerDown={() => { keysRef.current.jump = true; }}
                onPointerUp={() => { keysRef.current.jump = false; }}
                onPointerLeave={() => { keysRef.current.jump = false; }}
                onContextMenu={(e) => e.preventDefault()}>
                <ArrowUp className="h-7 w-7" />
              </button>
              <button type="button" aria-label={L(lang, "امشِ يمين", "Move right")}
                className="flex min-h-14 items-center justify-center rounded-2xl border border-line bg-surface text-ink active:bg-accentsoft"
                onPointerDown={() => { keysRef.current.right = true; }}
                onPointerUp={() => { keysRef.current.right = false; }}
                onPointerLeave={() => { keysRef.current.right = false; }}
                onContextMenu={(e) => e.preventDefault()}>
                <ChevronRight className="h-7 w-7" />
              </button>
            </div>
          </>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          {!playing ? (
            <>
              <button type="button" onClick={startPlay} disabled={!hasGoal}
                className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white disabled:opacity-40">
                <Play className="h-5 w-5" /> {L(lang, "العب مرحلتك", "Play your level")}
              </button>
              <button type="button" onClick={() => setGrid(PRESET)}
                className="min-h-12 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-ink">
                {L(lang, "مرحلة جاهزة", "Preset level")}
              </button>
              <button type="button" onClick={() => setGrid(emptyLevel())}
                className="flex min-h-12 items-center gap-1.5 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-ink">
                <Eraser className="h-4 w-4" /> {L(lang, "امسح الكل", "Clear all")}
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={startPlay}
                className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
                <Play className="h-5 w-5" /> {L(lang, "العب من الأول", "Restart run")}
              </button>
              <button type="button" onClick={stopPlay}
                className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-display text-sm font-bold text-ink">
                <Square className="h-4 w-4" /> {L(lang, "ارجع للتحرير", "Back to editor")}
              </button>
            </>
          )}
        </div>
        {!playing && (
          <p className="mt-2 flex items-center gap-1.5 text-xs text-dim">
            <Flag className="h-3.5 w-3.5 text-accent" />
            {L(lang, "نصيحة: دوس على العدو من فوق عشان تهزمه، والنطّاطة بتقذفك لفوق قوي.",
              "Tip: land on an enemy from above to defeat it; springs launch you high.")}
          </p>
        )}
      </StationShell>

      <StationShell icon={<Save className="h-5 w-5" />}
        title={L(lang, "مكتبة مراحلِك", "Your Level Library")}>
        <div className="mt-3 flex gap-2">
          <input value={levelName} onChange={(e) => setLevelName(e.target.value)}
            placeholder={L(lang, "اسم المرحلة…", "Level name…")}
            aria-label={L(lang, "اسم المرحلة", "Level name")} maxLength={40}
            className="min-h-12 min-w-0 flex-1 rounded-2xl border border-line bg-bg px-3.5 text-sm font-bold text-ink" />
          <button type="button" onClick={saveLevel}
            className="flex min-h-12 shrink-0 items-center gap-1.5 rounded-2xl bg-accent px-4 font-display text-sm font-bold text-white">
            <Save className="h-4 w-4" /> {L(lang, "احفظ", "Save")}
          </button>
        </div>
        {levels.length === 0 ? (
          <p className="mt-3 text-sm text-dim">
            {L(lang, "لسه مفيش مراحل محفوظة — صمّم مرحلة واحفظها هنا.",
              "No saved levels yet — design one and save it here.")}
          </p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {levels.map((lv, i) => (
              <li key={`${lv.name}-${i}`}
                className="flex items-center gap-2 rounded-2xl border border-line bg-bg px-3.5 py-2.5">
                <Gamepad2 className="h-4 w-4 shrink-0 text-accent" />
                <span className="min-w-0 flex-1 truncate font-display text-sm font-bold text-ink">{lv.name}</span>
                <button type="button" onClick={() => { stopPlay(); setGrid(lv.grid); }}
                  className="min-h-10 shrink-0 rounded-full border border-line bg-surface px-3.5 text-xs font-bold text-ink">
                  {L(lang, "افتح", "Open")}
                </button>
                <button type="button" onClick={() => deleteLevel(i)}
                  aria-label={L(lang, `امسح ${lv.name}`, `Delete ${lv.name}`)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-bad">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </StationShell>
    </WowScreenShell>
  );
}
