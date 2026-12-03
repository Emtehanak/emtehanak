// مختبر خلط الألوان — the colour-mixing lab.
//
// The seventh and last of the newly chosen features (2026-12-03).
// The student discovers colour the way a painter and a scientist
// both do — by mixing:
//
//  1) The paint mixer (خلّاط الدهان) — the three paint primaries
//     (red, yellow, blue) are added drop by drop, with white and
//     black beside them. The result is COMPUTED from the drops:
//     a weighted pigment mix (RGB average with a saturation lift,
//     because pigment mixing is subtractive and dulls colours),
//     then named by its nearest known colour, with its recipe,
//     its lightness and its RGB/hex readout. Every NEW colour
//     family the mix produces is logged in a discovery journal.
//  2) Shades & tints (درجات اللون) — one base colour shown as a
//     seven-step ladder: three shades (mixed with black), the pure
//     colour, and three tints (mixed with white), plus free
//     white/black sliders. Tapping a step names it and gives its
//     exact recipe — this is what «درجات اللون» really means.
//  3) Mixing light (خلط الضوء) — the other primary system: red,
//     green and blue LIGHT add up (red + green = yellow light,
//     all three = white), drawn as three overlapping lamps with
//     screen blending on a dark stage, so the student sees why
//     paint primaries and light primaries are different.
//  4) The target challenge (تحدي اللون الهدف) — a target colour
//     is shown and the student must reproduce it in the mixer;
//     the check measures the real colour distance.
//  5) A six-question quiz closes the screen.
//
// Everything is computed locally from the colour maths above; the
// score, best and discoveries are kept on the device, like the
// other labs. Opened from the lab folder's hands-on labs
// sub-folder, beside the chemistry lab.

import { useMemo, useState } from "react";
import {
  Check, ChevronLeft, ChevronRight, Droplet, Droplets, FlaskConical,
  Lightbulb, Moon, Palette, Plus, Minus, RotateCcw, Sun, Target, Trophy, X,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

// ------------------------------------------------------------------
// Colour maths
// ------------------------------------------------------------------
interface RGB { r: number; g: number; b: number }
const rgb = (r: number, g: number, b: number): RGB => ({ r, g, b });
const hexOf = (c: RGB) =>
  `#${[c.r, c.g, c.b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
const dist = (a: RGB, b: RGB) =>
  Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2);
const mixRgb = (parts: Array<{ c: RGB; w: number }>): RGB => {
  const total = parts.reduce((n, p) => n + p.w, 0);
  if (total <= 0) return rgb(255, 255, 255);
  return rgb(
    parts.reduce((n, p) => n + p.c.r * p.w, 0) / total,
    parts.reduce((n, p) => n + p.c.g * p.w, 0) / total,
    parts.reduce((n, p) => n + p.c.b * p.w, 0) / total,
  );
};
// Lift the saturation of a pigment mix: averaging paint colours in
// RGB dulls them (real pigments subtract light), so a measured
// saturation boost keeps yellow + blue reading as green, not mud.
function saturate(c: RGB, factor: number): RGB {
  const mx = Math.max(c.r, c.g, c.b);
  const mn = Math.min(c.r, c.g, c.b);
  const mid = (mx + mn) / 2;
  const lift = (v: number) => mid + (v - mid) * factor;
  return rgb(
    Math.max(0, Math.min(255, lift(c.r))),
    Math.max(0, Math.min(255, lift(c.g))),
    Math.max(0, Math.min(255, lift(c.b))),
  );
}
const lightnessOf = (c: RGB) => (Math.max(c.r, c.g, c.b) + Math.min(c.r, c.g, c.b)) / 2 / 255;

// ------------------------------------------------------------------
// Paint pots & named colours
// ------------------------------------------------------------------
type PotId = "red" | "yellow" | "blue" | "white" | "black";
interface Pot { id: PotId; nameAr: string; nameEn: string; color: RGB; primary: boolean }
const POTS: Pot[] = [
  { id: "red", nameAr: "أحمر", nameEn: "Red", color: rgb(227, 44, 40), primary: true },
  { id: "yellow", nameAr: "أصفر", nameEn: "Yellow", color: rgb(250, 200, 15), primary: true },
  { id: "blue", nameAr: "أزرق", nameEn: "Blue", color: rgb(33, 130, 200), primary: true },
  { id: "white", nameAr: "أبيض", nameEn: "White", color: rgb(255, 255, 255), primary: false },
  { id: "black", nameAr: "أسود", nameEn: "Black", color: rgb(35, 35, 38), primary: false },
];
type Drops = Record<PotId, number>;
const NO_DROPS: Drops = { red: 0, yellow: 0, blue: 0, white: 0, black: 0 };

function mixPaint(drops: Drops): RGB | null {
  const paintDrops = drops.red + drops.yellow + drops.blue;
  const total = paintDrops + drops.white + drops.black;
  if (total === 0) return null;
  if (paintDrops === 0) {
    return mixRgb([
      { c: rgb(255, 255, 255), w: drops.white },
      { c: rgb(35, 35, 38), w: drops.black },
    ]);
  }
  const base = saturate(mixRgb([
    { c: POTS[0]!.color, w: drops.red },
    { c: POTS[1]!.color, w: drops.yellow },
    { c: POTS[2]!.color, w: drops.blue },
  ]), 1.45);
  if (drops.white + drops.black === 0) return base;
  return mixRgb([
    { c: base, w: paintDrops },
    { c: rgb(255, 255, 255), w: drops.white },
    { c: rgb(35, 35, 38), w: drops.black },
  ]);
}

interface NamedColor { family: string; nameAr: string; nameEn: string; color: RGB }
const NAMED: NamedColor[] = [
  { family: "red", nameAr: "أحمر", nameEn: "Red", color: rgb(227, 44, 40) },
  { family: "darkred", nameAr: "أحمر غامق", nameEn: "Dark red", color: rgb(148, 26, 26) },
  { family: "orange", nameAr: "برتقالي", nameEn: "Orange", color: rgb(243, 124, 30) },
  { family: "yellow", nameAr: "أصفر", nameEn: "Yellow", color: rgb(250, 200, 15) },
  { family: "gold", nameAr: "ذهبي", nameEn: "Gold", color: rgb(214, 164, 32) },
  { family: "green", nameAr: "أخضر", nameEn: "Green", color: rgb(46, 160, 60) },
  { family: "lightgreen", nameAr: "أخضر فاتح", nameEn: "Light green", color: rgb(140, 205, 110) },
  { family: "darkgreen", nameAr: "أخضر غامق", nameEn: "Dark green", color: rgb(22, 102, 46) },
  { family: "olive", nameAr: "زيتوني", nameEn: "Olive", color: rgb(128, 138, 52) },
  { family: "turquoise", nameAr: "فيروزي", nameEn: "Turquoise", color: rgb(38, 178, 168) },
  { family: "blue", nameAr: "أزرق", nameEn: "Blue", color: rgb(33, 130, 200) },
  { family: "sky", nameAr: "سماوي (أزرق فاتح)", nameEn: "Sky blue", color: rgb(120, 192, 235) },
  { family: "navy", nameAr: "كحلي (أزرق غامق)", nameEn: "Navy blue", color: rgb(26, 46, 110) },
  { family: "purple", nameAr: "بنفسجي", nameEn: "Purple", color: rgb(128, 70, 175) },
  { family: "lavender", nameAr: "موف فاتح", nameEn: "Lavender", color: rgb(178, 150, 215) },
  { family: "pink", nameAr: "وردي", nameEn: "Pink", color: rgb(246, 143, 172) },
  { family: "magenta", nameAr: "وردي غامق (ماجنتا)", nameEn: "Magenta", color: rgb(205, 45, 130) },
  { family: "brown", nameAr: "بني", nameEn: "Brown", color: rgb(132, 82, 45) },
  { family: "beige", nameAr: "بيج", nameEn: "Beige", color: rgb(226, 205, 168) },
  { family: "gray", nameAr: "رمادي", nameEn: "Gray", color: rgb(140, 140, 140) },
  { family: "white", nameAr: "أبيض", nameEn: "White", color: rgb(250, 250, 250) },
  { family: "black", nameAr: "أسود", nameEn: "Black", color: rgb(35, 35, 38) },
];
function nameColor(c: RGB): NamedColor {
  let best = NAMED[0]!;
  let bestD = Infinity;
  for (const n of NAMED) {
    const d = dist(c, n.color);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}
function recipeText(drops: Drops, lang: Lang): string {
  const parts = POTS.filter((p) => drops[p.id] > 0)
    .map((p) => `${drops[p.id]} × ${lang === "ar" ? p.nameAr : p.nameEn}`);
  return parts.length ? parts.join(" + ") : L(lang, "لسه فاضي", "Still empty");
}
function lightnessLabel(c: RGB, lang: Lang): string {
  const l = lightnessOf(c);
  if (l > 0.82) return L(lang, "درجة فاتحة جدًا", "A very light shade");
  if (l > 0.62) return L(lang, "درجة فاتحة", "A light shade");
  if (l > 0.38) return L(lang, "درجة متوسطة", "A medium shade");
  if (l > 0.18) return L(lang, "درجة غامقة", "A dark shade");
  return L(lang, "درجة غامقة جدًا", "A very dark shade");
}

// ------------------------------------------------------------------
// Shades ladder bases
// ------------------------------------------------------------------
interface ShadeBase { nameAr: string; nameEn: string; color: RGB }
const SHADE_BASES: ShadeBase[] = [
  { nameAr: "أحمر", nameEn: "Red", color: rgb(227, 44, 40) },
  { nameAr: "برتقالي", nameEn: "Orange", color: rgb(243, 124, 30) },
  { nameAr: "أصفر", nameEn: "Yellow", color: rgb(250, 200, 15) },
  { nameAr: "أخضر", nameEn: "Green", color: rgb(46, 160, 60) },
  { nameAr: "أزرق", nameEn: "Blue", color: rgb(33, 130, 200) },
  { nameAr: "بنفسجي", nameEn: "Purple", color: rgb(128, 70, 175) },
];
// ladder steps: negative = % black, positive = % white
const LADDER = [-60, -40, -20, 0, 25, 50, 75];
function ladderColor(base: RGB, step: number): RGB {
  if (step === 0) return base;
  if (step < 0) return mixRgb([{ c: base, w: 100 + step }, { c: rgb(20, 20, 22), w: -step }]);
  return mixRgb([{ c: base, w: 100 - step }, { c: rgb(255, 255, 255), w: step }]);
}
function ladderName(base: ShadeBase, step: number, lang: Lang): string {
  const n = lang === "ar" ? base.nameAr : base.nameEn;
  if (step === 0) return L(lang, `${n} نقي`, `Pure ${n}`);
  if (step === -60) return L(lang, `${n} غامق جدًا`, `Very dark ${n}`);
  if (step === -40) return L(lang, `${n} غامق`, `Dark ${n}`);
  if (step === -20) return L(lang, `${n} أغمق شوية`, `Slightly darker ${n}`);
  if (step === 25) return L(lang, `${n} أفتح شوية`, `Slightly lighter ${n}`);
  if (step === 50) return L(lang, `${n} فاتح`, `Light ${n}`);
  return L(lang, `${n} فاتح جدًا`, `Very light ${n}`);
}

// ------------------------------------------------------------------
// Target challenge — each target is a real recipe in the mixer.
// ------------------------------------------------------------------
interface TargetDef { nameAr: string; nameEn: string; drops: Drops; hintAr: string; hintEn: string }
const TARGETS: TargetDef[] = [
  { nameAr: "برتقالي", nameEn: "Orange", drops: { ...NO_DROPS, red: 2, yellow: 2 }, hintAr: "لون ثانوي: لونان أساسيان دافئان مع بعض.", hintEn: "A secondary colour: two warm primaries together." },
  { nameAr: "أخضر", nameEn: "Green", drops: { ...NO_DROPS, yellow: 2, blue: 2 }, hintAr: "لون ثانوي: الشمس مع السما.", hintEn: "A secondary colour: the sun with the sky." },
  { nameAr: "بنفسجي", nameEn: "Purple", drops: { ...NO_DROPS, red: 2, blue: 2 }, hintAr: "لون ثانوي: النار مع السما.", hintEn: "A secondary colour: fire with the sky." },
  { nameAr: "وردي", nameEn: "Pink", drops: { ...NO_DROPS, red: 2, white: 3 }, hintAr: "لون أساسي واحد + أبيض للتفتيح.", hintEn: "One primary + white to lighten it." },
  { nameAr: "سماوي", nameEn: "Sky blue", drops: { ...NO_DROPS, blue: 2, white: 3 }, hintAr: "لون السما الصافية: أساسي + أبيض كتير.", hintEn: "The colour of a clear sky: a primary + lots of white." },
  { nameAr: "بني", nameEn: "Brown", drops: { ...NO_DROPS, red: 2, yellow: 1, blue: 1 }, hintAr: "الثلاثة الأساسيين مع بعض — والأحمر أكتر شوية.", hintEn: "All three primaries together — with a little extra red." },
  { nameAr: "رمادي", nameEn: "Gray", drops: { ...NO_DROPS, white: 3, black: 2 }, hintAr: "من غير أي لون أساسي: أبيض وأسود بس.", hintEn: "No primary at all: just white and black." },
  { nameAr: "أخضر فاتح", nameEn: "Light green", drops: { ...NO_DROPS, yellow: 1, blue: 1, white: 2 }, hintAr: "اصنع الأخضر الأول، وبعدين فتّحه بالأبيض.", hintEn: "Make green first, then lighten it with white." },
];

// ------------------------------------------------------------------
// Quiz
// ------------------------------------------------------------------
interface QuizQ { qAr: string; qEn: string; optsAr: string[]; optsEn: string[]; answer: number; whyAr: string; whyEn: string }
const QUIZ: QuizQ[] = [
  {
    qAr: "إيه هي الألوان الأساسية في الدهان والألوان؟", qEn: "What are the primary colours in paint?",
    optsAr: ["أحمر وأخضر وأزرق", "أحمر وأصفر وأزرق", "برتقالي وأخضر وبنفسجي", "أبيض وأسود ورمادي"],
    optsEn: ["Red, green and blue", "Red, yellow and blue", "Orange, green and purple", "White, black and gray"],
    answer: 1,
    whyAr: "ألوان الدهان الأساسية هي الأحمر والأصفر والأزرق — ما نقدرش نصنع أي واحد فيهم بخلط ألوان تانية، وبيهم نصنع باقي الألوان.",
    whyEn: "The paint primaries are red, yellow and blue — none of them can be made by mixing other colours, and from them we make the rest.",
  },
  {
    qAr: "لو خلطت أحمر + أصفر هيطلع لون إيه؟", qEn: "Mixing red + yellow gives…",
    optsAr: ["أخضر", "بنفسجي", "برتقالي", "بني"], optsEn: ["Green", "Purple", "Orange", "Brown"],
    answer: 2,
    whyAr: "الأحمر والأصفر لونان دافئان، وخلطهما يعطي البرتقالي — لون ثانوي بيقع بينهما في عجلة الألوان.",
    whyEn: "Red and yellow are both warm colours, and mixing them gives orange — a secondary colour sitting between them on the colour wheel.",
  },
  {
    qAr: "الأصفر + الأزرق = ؟", qEn: "Yellow + blue = ?",
    optsAr: ["برتقالي", "أخضر", "بنفسجي", "وردي"], optsEn: ["Orange", "Green", "Purple", "Pink"],
    answer: 1,
    whyAr: "خلط الأصفر بالأزرق يعطي الأخضر — جرّبها بنفسك في الخلّاط فوق!",
    whyEn: "Mixing yellow with blue gives green — try it yourself in the mixer above!",
  },
  {
    qAr: "عشان أفتّح لون وأخليه درجة فاتحة (زي الوردي من الأحمر) أضيف…", qEn: "To lighten a colour into a pale shade (like pink from red) I add…",
    optsAr: ["أسود", "أبيض", "أزرق", "ماء فقط"], optsEn: ["Black", "White", "Blue", "Water only"],
    answer: 1,
    whyAr: "إضافة الأبيض اسمها «التفتيح» (Tint): الأحمر + أبيض = وردي، والأزرق + أبيض = سماوي. أما الأسود فيغمّق اللون.",
    whyEn: "Adding white is called a tint: red + white = pink, and blue + white = sky blue. Black does the opposite — it darkens.",
  },
  {
    qAr: "ألوان الضوء الأساسية مختلفة! هي… وكلها مع بعض تدّي…", qEn: "Light's primary colours are different! They are… and together they make…",
    optsAr: ["أحمر وأصفر وأزرق — بني", "أحمر وأخضر وأزرق — أبيض", "برتقالي وأخضر وبنفسجي — أسود", "أحمر وأبيض وأسود — رمادي"],
    optsEn: ["Red, yellow, blue — brown", "Red, green, blue — white", "Orange, green, purple — black", "Red, white, black — gray"],
    answer: 1,
    whyAr: "الضوء بيجمع (خلط جمعي): أساسياته أحمر وأخضر وأزرق، والأحمر + الأخضر = أصفر، والثلاثة مع بعض = ضوء أبيض — عكس الدهان تمامًا.",
    whyEn: "Light adds up (additive mixing): its primaries are red, green and blue, red + green = yellow, and all three together = white light — the exact opposite of paint.",
  },
  {
    qAr: "لو خلطت الألوان الأساسية الثلاثة (أحمر وأصفر وأزرق) بكميات متساوية تقريبًا هيطلع…", qEn: "Mixing all three paint primaries in roughly equal amounts gives…",
    optsAr: ["أبيض ناصع", "قوس قزح", "بني / رمادي غامق", "أصفر فاتح"],
    optsEn: ["Bright white", "A rainbow", "Brown / dark gray", "Pale yellow"],
    answer: 2,
    whyAr: "كل لون أساسي بيمتص جزءًا من الضوء، فالثلاثة مع بعض بيمتصوا الضوء كله تقريبًا ويدّوا لونًا غامقًا: بني أو رمادي غامق — عشان كده خلط ألوان كتير بيبوّظ اللون!",
    whyEn: "Each primary absorbs part of the light, so all three together absorb almost all of it and give a dark colour: brown or dark gray — which is why mixing too many paints spoils the colour!",
  },
];

// ------------------------------------------------------------------
// Persistence
// ------------------------------------------------------------------
const STORE_KEY = "emtehanak-colormix-v1";
interface Store { best: number; discovered: string[] }
function loadStore(): Store {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { best: 0, discovered: [] };
    const p = JSON.parse(raw) as Partial<Store>;
    return {
      best: typeof p.best === "number" && p.best > 0 ? Math.floor(p.best) : 0,
      discovered: Array.isArray(p.discovered) ? p.discovered.filter((x): x is string => typeof x === "string") : [],
    };
  } catch { return { best: 0, discovered: [] }; }
}
function saveStore(s: Store) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

export function ColorMixLabScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<Store>(loadStore);
  const [score, setScore] = useState(0);
  const award = (pts: number) => {
    setScore((s) => {
      const next = s + pts;
      setStore((st) => {
        const ns = { ...st, best: Math.max(st.best, next) };
        saveStore(ns);
        return ns;
      });
      return next;
    });
  };

  // ---- paint mixer ----
  const [drops, setDrops] = useState<Drops>(NO_DROPS);
  const mixed = useMemo(() => mixPaint(drops), [drops]);
  const mixedName = mixed ? nameColor(mixed) : null;
  const totalDrops = drops.red + drops.yellow + drops.blue + drops.white + drops.black;
  const changeDrop = (id: PotId, delta: number) => {
    setDrops((d) => ({ ...d, [id]: Math.max(0, Math.min(6, d[id] + delta)) }));
  };
  // Log a discovery the moment a mix first lands on a new family
  // (secondary colours, tints, shades and neutrals — not a single
  // untouched primary, white or black).
  const discover = () => {
    if (!mixed || !mixedName) return;
    const usedPots = POTS.filter((p) => drops[p.id] > 0).length;
    if (usedPots < 2) return;
    if (store.discovered.includes(mixedName.family)) return;
    const ns = { ...store, discovered: [...store.discovered, mixedName.family] };
    setStore(ns);
    saveStore(ns);
    award(15);
  };

  // ---- shades ----
  const [shadeBaseIdx, setShadeBaseIdx] = useState(4); // blue
  const [shadeStep, setShadeStep] = useState(0);
  const shadeBase = SHADE_BASES[shadeBaseIdx] ?? SHADE_BASES[0]!;
  const shadeColor = ladderColor(shadeBase.color, shadeStep);
  const [freeWhite, setFreeWhite] = useState(0);
  const [freeBlack, setFreeBlack] = useState(0);
  const freeColor = useMemo(() => {
    const withWhite = mixRgb([{ c: shadeBase.color, w: 100 - freeWhite }, { c: rgb(255, 255, 255), w: freeWhite }]);
    return mixRgb([{ c: withWhite, w: 100 - freeBlack }, { c: rgb(20, 20, 22), w: freeBlack }]);
  }, [shadeBase, freeWhite, freeBlack]);

  // ---- light mixing ----
  const [lampR, setLampR] = useState(true);
  const [lampG, setLampG] = useState(false);
  const [lampB, setLampB] = useState(false);
  const lightColor = rgb(lampR ? 255 : 0, lampG ? 255 : 0, lampB ? 255 : 0);
  const lightName = !lampR && !lampG && !lampB
    ? L(lang, "ظلام — مفيش ضوء", "Darkness — no light")
    : lampR && lampG && lampB
      ? L(lang, "ضوء أبيض", "White light")
      : lampR && lampG
        ? L(lang, "ضوء أصفر", "Yellow light")
        : lampG && lampB
          ? L(lang, "ضوء سماوي (سيان)", "Cyan light")
          : lampR && lampB
            ? L(lang, "ضوء ماجنتا", "Magenta light")
            : lampR
              ? L(lang, "ضوء أحمر", "Red light")
              : lampG
                ? L(lang, "ضوء أخضر", "Green light")
                : L(lang, "ضوء أزرق", "Blue light");

  // ---- target challenge ----
  const [targetIdx, setTargetIdx] = useState(0);
  const [chDrops, setChDrops] = useState<Drops>(NO_DROPS);
  const [chVerdict, setChVerdict] = useState<"none" | "win" | "close" | "far">("none");
  const target = TARGETS[targetIdx] ?? TARGETS[0]!;
  const targetColor = useMemo(() => mixPaint(target.drops)!, [target]);
  const chMixed = useMemo(() => mixPaint(chDrops), [chDrops]);
  const changeChDrop = (id: PotId, delta: number) => {
    setChDrops((d) => ({ ...d, [id]: Math.max(0, Math.min(6, d[id] + delta)) }));
    setChVerdict("none");
  };
  const checkTarget = () => {
    if (!chMixed) { setChVerdict("far"); return; }
    const d = dist(chMixed, targetColor);
    if (d <= 42) { setChVerdict("win"); award(30); }
    else if (d <= 95) setChVerdict("close");
    else setChVerdict("far");
  };
  const nextTarget = () => {
    setTargetIdx((i) => (i + 1) % TARGETS.length);
    setChDrops(NO_DROPS);
    setChVerdict("none");
  };

  // ---- quiz ----
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPicked, setQuizPicked] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);
  const quizQ = QUIZ[quizIdx] ?? QUIZ[0]!;
  const pickAnswer = (i: number) => {
    if (quizPicked !== null) return;
    setQuizPicked(i);
    if (i === quizQ.answer) { setQuizScore((s) => s + 1); award(10); }
  };
  const nextQuiz = () => {
    if (quizIdx + 1 >= QUIZ.length) setQuizDone(true);
    else { setQuizIdx(quizIdx + 1); setQuizPicked(null); }
  };
  const restartQuiz = () => { setQuizIdx(0); setQuizPicked(null); setQuizScore(0); setQuizDone(false); };

  const potButton = (
    pot: Pot,
    value: number,
    onChange: (id: PotId, delta: number) => void,
  ) => (
    <div key={pot.id} className="rounded-2xl border border-line bg-surface2 px-2.5 py-2.5 text-center">
      <span className="mx-auto block h-9 w-9 rounded-full border-2 border-white shadow"
        style={{ background: hexOf(pot.color) }} aria-hidden="true" />
      <p className="mt-1.5 text-xs font-black text-ink">
        {lang === "ar" ? pot.nameAr : pot.nameEn}
        {pot.primary && <span className="block text-[10px] font-bold text-gold">{L(lang, "أساسي", "Primary")}</span>}
      </p>
      <div className="mt-1.5 flex items-center justify-center gap-1.5" dir="ltr">
        <button type="button" onClick={() => onChange(pot.id, -1)} disabled={value === 0}
          aria-label={L(lang, `نقّص نقطة ${pot.nameAr}`, `Remove a drop of ${pot.nameEn}`)}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface text-ink disabled:opacity-35">
          <Minus className="h-4 w-4" />
        </button>
        <span className="w-6 text-center font-display text-base font-black text-ink" aria-live="polite">{value}</span>
        <button type="button" onClick={() => onChange(pot.id, 1)} disabled={value >= 6}
          aria-label={L(lang, `زوّد نقطة ${pot.nameAr}`, `Add a drop of ${pot.nameEn}`)}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-white disabled:opacity-35">
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Palette className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "مختبر خلط الألوان", "Colour Mixing Lab")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <p className="mb-3 text-sm leading-relaxed text-dim">
        {L(lang,
          "كل ألوان العالم بتتولد من ثلاثة ألوان بس! هنا هتخلط الألوان الأساسية (الأحمر والأصفر والأزرق) نقطة نقطة، وتكتشف الألوان الثانوية اللي بتتولد منها، وتتعلم تصنع درجات كل لون — فاتح وغامق — بالأبيض والأسود، وتشوف بعينك الفرق بين خلط الدهان وخلط الضوء.",
          "Every colour in the world is born from just three! Here you will mix the primaries (red, yellow and blue) drop by drop, discover the secondary colours they create, learn to make every shade — light and dark — with white and black, and see with your own eyes how mixing paint differs from mixing light.")}
      </p>

      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs font-bold">
        <span className="rounded-full bg-accentsoft px-3 py-1.5 text-accent">
          {L(lang, `نقاط المختبر: ${score}`, `Lab points: ${score}`)}
        </span>
        {store.best > 0 && (
          <span className="flex items-center gap-1 rounded-full bg-goldsoft px-3 py-1.5 text-gold">
            <Trophy className="h-3.5 w-3.5" />
            {L(lang, `أفضل نتيجة: ${store.best}`, `Best: ${store.best}`)}
          </span>
        )}
        <span className="flex items-center gap-1 rounded-full bg-surface2 px-3 py-1.5 text-ink">
          <FlaskConical className="h-3.5 w-3.5" />
          {L(lang, `اكتشفت ${store.discovered.length} لونًا جديدًا`, `${store.discovered.length} new colours discovered`)}
        </span>
      </div>

      {/* ================= 1) PAINT MIXER ================= */}
      <section aria-label={L(lang, "خلّاط الدهان", "The paint mixer")}
        className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
          <Droplets className="h-5 w-5 text-accent" />
          {L(lang, "خلّاط الدهان — اخلط الألوان الأساسية", "The paint mixer — mix the primaries")}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-dim">
          {L(lang,
            "زوّد نقاطًا من كل لون وشاهد لون الخلط وهو بيتولد قدامك. جرّب الأول: أحمر + أصفر، وبعدين أصفر + أزرق، وبعدين أزرق + أحمر — دي الألوان الثانوية الثلاثة. والأبيض بيفتّح، والأسود بيغمّق.",
            "Add drops of each colour and watch the mixed colour being born in front of you. Try first: red + yellow, then yellow + blue, then blue + red — those are the three secondary colours. White lightens, and black darkens.")}
        </p>

        <div className="mt-4 flex items-center gap-4">
          <div className="relative shrink-0">
            <div className="h-28 w-28 rounded-full border-4 border-white shadow-md transition-colors duration-300"
              style={{ background: mixed ? hexOf(mixed) : "var(--surface-2)" }}
              role="img"
              aria-label={mixed && mixedName
                ? L(lang, `لون الخلط: ${mixedName.nameAr}`, `The mixed colour: ${mixedName.nameEn}`)
                : L(lang, "وعاء الخلط فاضي", "The mixing bowl is empty")} />
            <Droplet className="absolute -bottom-1 -end-1 h-7 w-7 rounded-full bg-surface p-1 text-accent shadow" />
          </div>
          <div className="min-w-0 flex-1">
            {mixed && mixedName ? (
              <>
                <p className="font-display text-xl font-black text-ink">{lang === "ar" ? mixedName.nameAr : mixedName.nameEn}</p>
                <p className="mt-0.5 text-xs font-bold text-dim">{lightnessLabel(mixed, lang)}</p>
                <p className="mt-1 text-xs leading-relaxed text-dim">
                  {L(lang, "الوصفة: ", "Recipe: ")}{recipeText(drops, lang)}
                </p>
                <p className="mt-0.5 text-xs font-bold text-dim" dir="ltr">
                  {hexOf(mixed)} · RGB {Math.round(mixed.r)}, {Math.round(mixed.g)}, {Math.round(mixed.b)}
                </p>
              </>
            ) : (
              <p className="text-sm leading-relaxed text-dim">
                {L(lang, "الوعاء فاضي — زوّد أول نقطة لون عشان تبدأ الخلط.", "The bowl is empty — add your first drop of colour to start mixing.")}
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
          {POTS.map((p) => potButton(p, drops[p.id], changeDrop))}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={discover}
            disabled={!mixed || totalDrops === 0}
            className="rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-white disabled:opacity-40">
            {L(lang, "سجّل الاكتشاف", "Log this discovery")}
          </button>
          <button type="button" onClick={() => setDrops(NO_DROPS)}
            className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink">
            <RotateCcw className="h-4 w-4" />
            {L(lang, "اغسل الوعاء", "Rinse the bowl")}
          </button>
        </div>

        {store.discovered.length > 0 && (
          <div className="mt-4">
            <p className="mb-2 text-sm font-bold text-ink">{L(lang, "سجل اكتشافاتك", "Your discovery journal")}</p>
            <div className="flex flex-wrap gap-1.5">
              {store.discovered.map((fam) => {
                const n = NAMED.find((x) => x.family === fam);
                if (!n) return null;
                return (
                  <span key={fam} className="flex items-center gap-1.5 rounded-full bg-surface2 py-1 pe-3 ps-1.5 text-xs font-bold text-ink">
                    <span className="h-4.5 w-4.5 rounded-full border border-white shadow-sm" style={{ background: hexOf(n.color) }} />
                    {lang === "ar" ? n.nameAr : n.nameEn}
                  </span>
                );
              })}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-dim">
              {L(lang, "كل لون جديد أول مرة توصله وتسجّله بيكسبك ١٥ نقطة. لسه في ألوان مستخبية: جرّب التفتيح والتغميق والثلاثة مع بعض!", "Every new colour you reach and log for the first time earns 15 points. More colours are still hiding: try lightening, darkening, and all three together!")}
            </p>
          </div>
        )}
        <p className="mt-3 flex items-start gap-1.5 rounded-2xl bg-accentsoft px-3 py-2 text-xs leading-relaxed text-accent">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" />
          {L(lang, "ليه الخلط بيغمّق؟ لأن الدهان «بيطرح» الضوء: كل لون بيمتص ألوانًا وبيعكس لونه بس، فكل ما تزوّد ألوانًا الامتصاص يزيد والناتج يغمّق — وعشان كده الثلاثة مع بعض بيدّوا بني غامق مش أبيض.",
            "Why does mixing darken? Because paint subtracts light: each colour absorbs some colours and reflects only its own, so the more colours you add, the more is absorbed and the darker the result — which is why all three together give dark brown, not white.")}
        </p>
      </section>

      {/* ================= 2) SHADES & TINTS ================= */}
      <section aria-label={L(lang, "درجات اللون", "Shades of a colour")}
        className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
          <Palette className="h-5 w-5 text-accent" />
          {L(lang, "درجات اللون — الفاتح والغامق", "Shades of a colour — light & dark")}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-dim">
          {L(lang,
            "اللون الواحد ليه عيلة كاملة من الدرجات: لو خلطناه بالأسود بناخد «درجات غامقة» (Shades)، ولو خلطناه بالأبيض بناخد «درجات فاتحة» (Tints). اختر لونًا واضغط على أي درجة في السلّم عشان تعرف اسمها ووصفتها بالضبط.",
            "One colour has a whole family of shades: mixing it with black gives its dark shades, and mixing it with white gives its light tints. Pick a colour and tap any step on the ladder to learn its name and its exact recipe.")}
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          {SHADE_BASES.map((b, i) => (
            <button key={b.nameEn} type="button" onClick={() => { setShadeBaseIdx(i); setShadeStep(0); setFreeWhite(0); setFreeBlack(0); }}
              aria-pressed={i === shadeBaseIdx}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-bold transition ${
                i === shadeBaseIdx ? "border-accent bg-accentsoft text-accent" : "border-line bg-surface text-ink"}`}>
              <span className="h-4 w-4 rounded-full border border-white shadow-sm" style={{ background: hexOf(b.color) }} />
              {lang === "ar" ? b.nameAr : b.nameEn}
            </button>
          ))}
        </div>

        <div className="mt-4 flex overflow-hidden rounded-2xl border border-line" dir="ltr" role="group"
          aria-label={L(lang, `سلّم درجات ${shadeBase.nameAr}`, `The shade ladder of ${shadeBase.nameEn}`)}>
          {LADDER.map((step) => {
            const c = ladderColor(shadeBase.color, step);
            const on = step === shadeStep;
            return (
              <button key={step} type="button" onClick={() => setShadeStep(step)}
                aria-pressed={on}
                aria-label={ladderName(shadeBase, step, lang)}
                className={`h-16 flex-1 transition ${on ? "ring-4 ring-inset ring-white/70" : ""}`}
                style={{ background: hexOf(c) }} />
            );
          })}
        </div>
        <div className="mt-1 flex justify-between text-[11px] font-bold text-dim" dir="ltr">
          <span>{L(lang, "+ أسود", "+ black")}</span>
          <span>{L(lang, "النقي", "Pure")}</span>
          <span>{L(lang, "+ أبيض", "+ white")}</span>
        </div>

        <div className="mt-3 flex items-center gap-3 rounded-2xl bg-surface2 px-3.5 py-3">
          <span className="h-11 w-11 shrink-0 rounded-2xl border-2 border-white shadow" style={{ background: hexOf(shadeColor) }} />
          <div className="min-w-0">
            <p className="font-display text-base font-black text-ink">{ladderName(shadeBase, shadeStep, lang)}</p>
            <p className="text-xs leading-relaxed text-dim">
              {shadeStep === 0
                ? L(lang, "اللون النقي من غير أي خلط.", "The pure colour with nothing mixed in.")
                : shadeStep < 0
                  ? L(lang, `الوصفة: ${100 + shadeStep}٪ ${shadeBase.nameAr} + ${-shadeStep}٪ أسود`, `Recipe: ${100 + shadeStep}% ${shadeBase.nameEn} + ${-shadeStep}% black`)
                  : L(lang, `الوصفة: ${100 - shadeStep}٪ ${shadeBase.nameAr} + ${shadeStep}٪ أبيض`, `Recipe: ${100 - shadeStep}% ${shadeBase.nameEn} + ${shadeStep}% white`)}
              {" · "}<span dir="ltr">{hexOf(shadeColor)}</span>
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block rounded-2xl border border-line bg-surface px-3.5 py-3">
            <span className="mb-1.5 flex items-center justify-between text-sm font-bold text-ink">
              <span>{L(lang, "فتّح بالأبيض", "Lighten with white")}</span>
              <span dir="ltr" className="text-accent">{freeWhite}%</span>
            </span>
            <input type="range" min={0} max={80} step={5} value={freeWhite}
              onChange={(e) => setFreeWhite(Number(e.target.value))}
              aria-label={L(lang, "نسبة الأبيض للتفتيح", "White percentage for lightening")}
              className="w-full accent-[var(--accent)]" />
          </label>
          <label className="block rounded-2xl border border-line bg-surface px-3.5 py-3">
            <span className="mb-1.5 flex items-center justify-between text-sm font-bold text-ink">
              <span>{L(lang, "غمّق بالأسود", "Darken with black")}</span>
              <span dir="ltr" className="text-accent">{freeBlack}%</span>
            </span>
            <input type="range" min={0} max={80} step={5} value={freeBlack}
              onChange={(e) => setFreeBlack(Number(e.target.value))}
              aria-label={L(lang, "نسبة الأسود للتغميق", "Black percentage for darkening")}
              className="w-full accent-[var(--accent)]" />
          </label>
        </div>
        {(freeWhite > 0 || freeBlack > 0) && (
          <div className="pop-in mt-3 flex items-center gap-3 rounded-2xl bg-accentsoft px-3.5 py-3">
            <span className="h-11 w-11 shrink-0 rounded-2xl border-2 border-white shadow" style={{ background: hexOf(freeColor) }} />
            <p className="text-sm leading-relaxed text-accent">
              <span className="font-black">{lang === "ar" ? nameColor(freeColor).nameAr : nameColor(freeColor).nameEn}</span>
              {" — "}{lightnessLabel(freeColor, lang)}
              {" · "}<span dir="ltr">{hexOf(freeColor)}</span>
            </p>
          </div>
        )}
      </section>

      {/* ================= 3) MIXING LIGHT ================= */}
      <section aria-label={L(lang, "خلط الضوء", "Mixing light")}
        className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
          <Lightbulb className="h-5 w-5 text-accent" />
          {L(lang, "خلط الضوء — أساسيات تانية خالص!", "Mixing light — a different set of primaries!")}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-dim">
          {L(lang,
            "شاشة موبايلك ما بتستخدمش دهان — بتستخدم ضوء! ألوان الضوء الأساسية هي الأحمر والأخضر والأزرق، والضوء «بيجمع» مش بيطرح: شغّل الكشافات وشاهد مكان ما بتتقاطع الأنوار بيطلع لون جديد، والثلاثة مع بعض بيدّوا أبيض.",
            "Your phone screen uses no paint — it uses light! Light's primaries are red, green and blue, and light adds up instead of subtracting: switch the lamps on and watch new colours appear where the beams overlap — all three together make white.")}
        </p>

        <div dir="ltr" className="relative mx-auto mt-4 h-52 w-full max-w-80 overflow-hidden rounded-3xl bg-[#101014]">
          {lampR && <div className="absolute h-36 w-36 rounded-full" style={{ background: "rgba(255,40,30,0.85)", mixBlendMode: "screen", left: "16%", top: "8%" }} />}
          {lampG && <div className="absolute h-36 w-36 rounded-full" style={{ background: "rgba(30,220,60,0.85)", mixBlendMode: "screen", right: "16%", top: "8%" }} />}
          {lampB && <div className="absolute h-36 w-36 rounded-full" style={{ background: "rgba(40,80,255,0.85)", mixBlendMode: "screen", left: "50%", transform: "translateX(-50%)", bottom: "6%" }} />}
          {!lampR && !lampG && !lampB && (
            <p className="absolute inset-0 flex items-center justify-center text-sm font-bold text-white/50">
              {L(lang, "الضلمة… شغّل كشاف!", "Darkness… switch a lamp on!")}
            </p>
          )}
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2" dir="ltr">
          {[
            { on: lampR, set: setLampR, label: L(lang, "أحمر", "Red"), bg: "#e32c28" },
            { on: lampG, set: setLampG, label: L(lang, "أخضر", "Green"), bg: "#1edc3c" },
            { on: lampB, set: setLampB, label: L(lang, "أزرق", "Blue"), bg: "#2850ff" },
          ].map((lamp) => (
            <button key={lamp.label} type="button" onClick={() => lamp.set(!lamp.on)} aria-pressed={lamp.on}
              className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-sm font-bold transition ${
                lamp.on ? "border-accent bg-accentsoft text-accent" : "border-line bg-surface text-ink"}`}>
              <span className="h-4 w-4 rounded-full border border-white shadow-sm" style={{ background: lamp.bg, opacity: lamp.on ? 1 : 0.3 }} />
              {lamp.label}
            </button>
          ))}
        </div>

        <p className="mt-3 rounded-2xl bg-surface2 px-3.5 py-2.5 text-center text-sm font-bold text-ink" role="status">
          {L(lang, "الناتج الكلي: ", "The total result: ")}{lightName}
          {(lampR || lampG || lampB) && <span dir="ltr" className="text-dim"> · {hexOf(lightColor)}</span>}
        </p>
        <p className="mt-2 text-xs leading-relaxed text-dim">
          {L(lang, "لاحظ الفرق: أحمر + أخضر في الضوء = أصفر (في الدهان مستحيل!)، وأزرق + أحمر في الضوء = ماجنتا، وأخضر + أزرق = سيان. شاشات التليفزيون والموبايل بتصنع ملايين الألوان من التلات كشافات دول بس.",
            "Notice the difference: red + green in light = yellow (impossible in paint!), blue + red in light = magenta, and green + blue = cyan. TV and phone screens make millions of colours from just these three lamps.")}
        </p>
      </section>

      {/* ================= 4) TARGET CHALLENGE ================= */}
      <section aria-label={L(lang, "تحدي اللون الهدف", "The target colour challenge")}
        className="mt-4 rounded-3xl border border-gold bg-goldsoft p-4 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-gold">
          <Target className="h-5 w-5" />
          {L(lang, "تحدي اللون الهدف", "The target-colour challenge")}
        </h2>
        <div className="mt-3 flex items-center gap-4">
          <div className="h-20 w-20 shrink-0 rounded-full border-4 border-white shadow-md" style={{ background: hexOf(targetColor) }}
            role="img" aria-label={L(lang, `اللون الهدف: ${target.nameAr}`, `The target colour: ${target.nameEn}`)} />
          <div className="min-w-0">
            <p className="font-display text-lg font-black text-ink">
              {L(lang, `اصنع لون «${target.nameAr}»`, `Make the colour “${target.nameEn}”`)}
            </p>
            <p className="mt-0.5 flex items-start gap-1 text-xs leading-relaxed text-dim">
              <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {lang === "ar" ? target.hintAr : target.hintEn}
            </p>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-3">
          <div className="h-12 w-12 shrink-0 rounded-2xl border-2 border-white shadow transition-colors duration-300"
            style={{ background: chMixed ? hexOf(chMixed) : "var(--surface-2)" }}
            role="img" aria-label={L(lang, "لونك الحالي", "Your current colour")} />
          <p className="text-sm font-bold text-ink">
            {chMixed
              ? L(lang, `لونك دلوقتي: ${nameColor(chMixed).nameAr} — ${recipeText(chDrops, lang)}`, `Your colour now: ${nameColor(chMixed).nameEn} — ${recipeText(chDrops, lang)}`)
              : L(lang, "لسه ما خلطتش حاجة — زوّد نقاط من تحت.", "Nothing mixed yet — add drops below.")}
          </p>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
          {POTS.map((p) => potButton(p, chDrops[p.id], changeChDrop))}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={checkTarget}
            className="rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-white">
            {L(lang, "اتحقق من اللون", "Check my colour")}
          </button>
          <button type="button" onClick={() => { setChDrops(NO_DROPS); setChVerdict("none"); }}
            className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink">
            <RotateCcw className="h-4 w-4" />
            {L(lang, "ابدأ من جديد", "Start over")}
          </button>
          <button type="button" onClick={nextTarget}
            className="rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink">
            {L(lang, "هدف تاني", "Another target")}
          </button>
        </div>

        {chVerdict === "win" && (
          <div className="pop-in mt-3 rounded-2xl bg-goodsoft px-3.5 py-3 text-sm leading-relaxed text-good">
            <p className="flex items-center gap-1.5 font-bold">
              <Check className="h-4.5 w-4.5" />
              {L(lang, `لون مطابق! صنعت «${target.nameAr}» بنفسك. +٣٠ نقطة`, `A match! You made “${target.nameEn}” yourself. +30 points`)}
            </p>
            <p className="mt-1">
              {L(lang, `الوصفة الأصلية: ${recipeText(target.drops, lang)} — ووصفتك وصلت لنفس اللون تقريبًا، والخلط الصح ليه أكتر من طريق!`, `The original recipe: ${recipeText(target.drops, lang)} — and your recipe reached almost the same colour; there is more than one right way to mix!`)}
            </p>
            <button type="button" onClick={nextTarget}
              className="mt-2 rounded-full bg-accent px-4 py-2 text-sm font-bold text-white">
              {L(lang, "الهدف اللي بعده", "The next target")}
            </button>
          </div>
        )}
        {chVerdict === "close" && (
          <p className="pop-in mt-3 flex items-center gap-1.5 rounded-2xl bg-surface px-3.5 py-2.5 text-sm font-bold text-gold" role="status">
            <Target className="h-4.5 w-4.5 shrink-0" />
            {L(lang, "قريب جدًا! عدّل نقطة أو اتنين — زوّد أو نقّص لونًا واحدًا وشوف الفرق.", "Very close! Adjust a drop or two — add or remove one colour and watch the difference.")}
          </p>
        )}
        {chVerdict === "far" && (
          <p className="pop-in mt-3 flex items-center gap-1.5 rounded-2xl bg-badsoft px-3.5 py-2.5 text-sm font-bold text-bad" role="status">
            <X className="h-4.5 w-4.5 shrink-0" />
            {chMixed
              ? L(lang, "لسه بعيد عن الهدف — بص على التلميح وجرّب تركيبة مختلفة.", "Still far from the target — look at the hint and try a different recipe.")
              : L(lang, "الوعاء فاضي — زوّد نقاط الأول وبعدين اتحقق.", "The bowl is empty — add drops first, then check.")}
          </p>
        )}
      </section>

      {/* ================= 5) QUIZ ================= */}
      <section aria-label={L(lang, "اختبار سريع", "Quick quiz")}
        className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
          <Trophy className="h-5 w-5 text-gold" />
          {L(lang, "اختبار سريع — هل بقيت خبير ألوان؟", "Quick quiz — are you a colour expert now?")}
        </h2>
        {quizDone ? (
          <div className="pop-in mt-3 text-center">
            <p className="font-display text-lg font-black text-ink">
              {L(lang, `نتيجتك: ${quizScore} من ${QUIZ.length}`, `Your score: ${quizScore} of ${QUIZ.length}`)}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-dim">
              {quizScore === QUIZ.length
                ? L(lang, "علامة كاملة! انت فنان ألوان حقيقي.", "A perfect score! You are a true colour artist.")
                : quizScore >= 4
                  ? L(lang, "شغل جميل — راجع الأجزاء اللي غلطت فيها وجرّب تاني.", "Lovely work — review the parts you missed and try again.")
                  : L(lang, "ارجع للخلّاط وجرّب بيدك — الخلط العملي أحسن معلّم.", "Go back to the mixer and try with your hands — mixing is the best teacher.")}
            </p>
            <button type="button" onClick={restartQuiz}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-white">
              <RotateCcw className="h-4 w-4" />
              {L(lang, "العب الاختبار تاني", "Play the quiz again")}
            </button>
          </div>
        ) : (
          <>
            <p className="mt-1 text-xs font-bold text-dim">
              {L(lang, `سؤال ${quizIdx + 1} من ${QUIZ.length} · صح لحد دلوقتي: ${quizScore}`, `Question ${quizIdx + 1} of ${QUIZ.length} · correct so far: ${quizScore}`)}
            </p>
            <p className="mt-2 font-display text-base font-bold leading-relaxed text-ink">
              {lang === "ar" ? quizQ.qAr : quizQ.qEn}
            </p>
            <div className="mt-3 grid gap-2">
              {(lang === "ar" ? quizQ.optsAr : quizQ.optsEn).map((opt, i) => {
                const picked = quizPicked === i;
                const correct = quizPicked !== null && i === quizQ.answer;
                const wrong = picked && i !== quizQ.answer;
                return (
                  <button key={opt} type="button" onClick={() => pickAnswer(i)} disabled={quizPicked !== null}
                    aria-pressed={picked}
                    className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-start text-sm font-bold transition ${
                      correct ? "border-good bg-goodsoft text-good"
                        : wrong ? "border-bad bg-badsoft text-bad"
                          : "border-line bg-surface text-ink"}`}>
                    <span>{opt}</span>
                    {correct && <Check className="h-4.5 w-4.5 shrink-0" />}
                    {wrong && <X className="h-4.5 w-4.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
            {quizPicked !== null && (
              <div className="pop-in mt-3">
                <p className={`rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${quizPicked === quizQ.answer ? "bg-goodsoft text-good" : "bg-badsoft text-bad"}`}>
                  {quizPicked === quizQ.answer
                    ? L(lang, "صح! +١٠ نقاط. ", "Correct! +10 points. ")
                    : L(lang, "مش دي. ", "Not that one. ")}
                  {lang === "ar" ? quizQ.whyAr : quizQ.whyEn}
                </p>
                <button type="button" onClick={nextQuiz}
                  className="mt-2 rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-white">
                  {quizIdx + 1 >= QUIZ.length ? L(lang, "شوف النتيجة", "See the result") : L(lang, "السؤال اللي بعده", "Next question")}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
