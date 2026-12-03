// رسم بياني تفاعلي للدوال — the interactive function grapher.
//
// A live coordinate plane where the student steers a function's
// coefficients with sliders and watches the curve move in the same
// instant: four families from the school curriculum — linear
// y = ax + b, quadratic y = ax² + bx + c, absolute value
// y = a|x − h| + k and sine y = a·sin(bx) + d. Every move updates
// the equation, the drawn curve and the function's "identity card"
// (slope and intercepts for the line; vertex, discriminant and
// roots for the parabola; the corner point for the V; amplitude,
// period and midline for the wave), with the key points dotted on
// the plane itself. A trace point slides along the curve reading
// its (x, y) aloud, a "match the golden curve" challenge turns the
// sliders into a game against a dashed target, and a short quiz
// closes the screen. Everything is computed locally from the
// coefficients — no data is fetched or saved.

import { useMemo, useState } from "react";
import {
Check, ChevronLeft, ChevronRight, Crosshair, Moon, RotateCcw,
Sun, Target, TrendingUp, Trophy, X,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

// ------------------------------------------------------------------
// Families and their coefficients
// ------------------------------------------------------------------
type FamId = "linear" | "quadratic" | "absolute" | "sine";

interface ParamDef {
  key: string;
  sym: string;
  nameAr: string; nameEn: string;
  min: number; max: number; step: number; def: number;
}

interface FamilyDef {
  id: FamId;
  nameAr: string; nameEn: string;
  formulaAr: string; formulaEn: string;
  params: ParamDef[];
}

const FAMILIES: FamilyDef[] = [
  {
    id: "linear",
    nameAr: "دالة خطية", nameEn: "Linear",
    formulaAr: "ص = أ س + ب", formulaEn: "y = ax + b",
    params: [
      { key: "a", sym: "a", nameAr: "الميل أ", nameEn: "Slope a", min: -5, max: 5, step: 0.5, def: 1 },
      { key: "b", sym: "b", nameAr: "المقطع ب", nameEn: "Intercept b", min: -8, max: 8, step: 1, def: 1 },
    ],
  },
  {
    id: "quadratic",
    nameAr: "دالة تربيعية", nameEn: "Quadratic",
    formulaAr: "ص = أ س² + ب س + جـ", formulaEn: "y = ax² + bx + c",
    params: [
      { key: "a", sym: "a", nameAr: "المعامل أ", nameEn: "Coefficient a", min: -3, max: 3, step: 0.5, def: 1 },
      { key: "b", sym: "b", nameAr: "المعامل ب", nameEn: "Coefficient b", min: -6, max: 6, step: 1, def: 0 },
      { key: "c", sym: "c", nameAr: "المعامل جـ", nameEn: "Coefficient c", min: -8, max: 8, step: 1, def: -3 },
    ],
  },
  {
    id: "absolute",
    nameAr: "قيمة مطلقة", nameEn: "Absolute value",
    formulaAr: "ص = أ |س − ح| + ك", formulaEn: "y = a|x − h| + k",
    params: [
      { key: "a", sym: "a", nameAr: "المعامل أ", nameEn: "Coefficient a", min: -4, max: 4, step: 0.5, def: 1 },
      { key: "h", sym: "h", nameAr: "الإزاحة ح", nameEn: "Shift h", min: -6, max: 6, step: 1, def: 0 },
      { key: "k", sym: "k", nameAr: "الارتفاع ك", nameEn: "Height k", min: -6, max: 6, step: 1, def: 0 },
    ],
  },
  {
    id: "sine",
    nameAr: "دالة جيبية", nameEn: "Sine",
    formulaAr: "ص = أ · جا(ب س) + د", formulaEn: "y = a·sin(bx) + d",
    params: [
      { key: "a", sym: "a", nameAr: "السعة أ", nameEn: "Amplitude a", min: -4, max: 4, step: 0.5, def: 2 },
      { key: "b", sym: "b", nameAr: "التردد ب", nameEn: "Frequency b", min: 0.5, max: 3, step: 0.5, def: 1 },
      { key: "d", sym: "d", nameAr: "خط الوسط د", nameEn: "Midline d", min: -5, max: 5, step: 1, def: 0 },
    ],
  },
];

type PMap = Record<string, number>;

function familyOf(id: FamId): FamilyDef {
  return FAMILIES.find((f) => f.id === id) ?? FAMILIES[0]!;
}

function defaultsOf(fam: FamilyDef): PMap {
  const out: PMap = {};
  for (const p of fam.params) out[p.key] = p.def;
  return out;
}

// The function itself, from family + coefficients.
function makeFn(id: FamId, p: PMap): (x: number) => number {
  const a = p.a ?? 0;
  switch (id) {
    case "linear": return (x) => a * x + (p.b ?? 0);
    case "quadratic": return (x) => a * x * x + (p.b ?? 0) * x + (p.c ?? 0);
    case "absolute": return (x) => a * Math.abs(x - (p.h ?? 0)) + (p.k ?? 0);
    case "sine": return (x) => a * Math.sin((p.b ?? 1) * x) + (p.d ?? 0);
  }
}

// ------------------------------------------------------------------
// Number + equation formatting (Latin digits, maths convention)
// ------------------------------------------------------------------
function fmt(n: number): string {
  const r = Math.round(n * 100) / 100;
  if (Object.is(r, -0)) return "0";
  return String(r).replace("-", "−");
}

// "2x", "x", "−x" for a coefficient times a symbol; "" when 0.
function coefTerm(coef: number, sym: string): string {
  if (coef === 0) return "";
  if (coef === 1) return sym;
  if (coef === -1) return `−${sym}`;
  return `${fmt(coef)}${sym}`;
}

// Append a signed constant: " + 3" / " − 2" / "".
function constTerm(v: number): string {
  if (v === 0) return "";
  return v > 0 ? ` + ${fmt(v)}` : ` − ${fmt(-v)}`;
}

// Join signed terms ("2x²", "−4x", "3") into "2x² − 4x + 3".
function joinTerms(terms: string[]): string {
  const kept = terms.filter((s) => s !== "");
  if (kept.length === 0) return "0";
  let out = kept[0]!;
  for (const part of kept.slice(1)) {
    out += part.startsWith("−") ? ` − ${part.slice(1)}` : ` + ${part}`;
  }
  return out;
}

function equationOf(id: FamId, p: PMap): string {
  const a = p.a ?? 0;
  switch (id) {
    case "linear": {
      const b = p.b ?? 0;
      return `y = ${joinTerms([coefTerm(a, "x"), b !== 0 ? fmt(b) : ""])}`;
    }
    case "quadratic": {
      const b = p.b ?? 0;
      const c = p.c ?? 0;
      return `y = ${joinTerms([coefTerm(a, "x²"), coefTerm(b, "x"), c !== 0 ? fmt(c) : ""])}`;
    }
    case "absolute": {
      const h = p.h ?? 0;
      const k = p.k ?? 0;
      if (a === 0) return `y = ${fmt(k)}`;
      const inside = h === 0 ? "|x|" : h > 0 ? `|x − ${fmt(h)}|` : `|x + ${fmt(-h)}|`;
      const lead = a === 1 ? "" : a === -1 ? "−" : fmt(a);
      return `y = ${lead}${inside}${constTerm(k)}`;
    }
    case "sine": {
      const b = p.b ?? 1;
      const d = p.d ?? 0;
      if (a === 0) return `y = ${fmt(d)}`;
      const arg = b === 1 ? "sin(x)" : `sin(${fmt(b)}x)`;
      const lead = a === 1 ? "" : a === -1 ? "−" : fmt(a);
      return `y = ${lead}${arg}${constTerm(d)}`;
    }
  }
}

// ------------------------------------------------------------------
// The plane: x and y both run −10..10 on a 400×400 viewBox.
// ------------------------------------------------------------------
const UNIT = 20;
const CX = 200;
const CY = 200;
const px = (x: number) => CX + x * UNIT;
const py = (y: number) => CY - y * UNIT;

function curvePath(f: (x: number) => number): string {
  let d = "";
  for (let i = 0; i <= 200; i++) {
    const x = -10 + i * 0.1;
    d += `${i === 0 ? "M" : "L"} ${px(x).toFixed(1)} ${py(f(x)).toFixed(1)} `;
  }
  return d;
}

// Key points worth dotting on the plane, per family.
interface KeyPoint { x: number; y: number; kind: "vertex" | "root" | "intercept" }

function keyPointsOf(id: FamId, p: PMap): KeyPoint[] {
  const pts: KeyPoint[] = [];
  const a = p.a ?? 0;
  if (id === "linear") {
    const b = p.b ?? 0;
    pts.push({ x: 0, y: b, kind: "intercept" });
    if (a !== 0) {
      const xr = -b / a;
      if (Math.abs(xr) <= 10) pts.push({ x: xr, y: 0, kind: "root" });
    }
  } else if (id === "quadratic") {
    const b = p.b ?? 0;
    const c = p.c ?? 0;
    pts.push({ x: 0, y: c, kind: "intercept" });
    if (a !== 0) {
      const xv = -b / (2 * a);
      const yv = a * xv * xv + b * xv + c;
      if (Math.abs(xv) <= 10 && Math.abs(yv) <= 10) pts.push({ x: xv, y: yv, kind: "vertex" });
      const disc = b * b - 4 * a * c;
      if (disc >= 0) {
        const sq = Math.sqrt(disc);
        for (const r of [(-b - sq) / (2 * a), (-b + sq) / (2 * a)]) {
          if (Math.abs(r) <= 10) pts.push({ x: r, y: 0, kind: "root" });
        }
      }
    }
  } else if (id === "absolute") {
    const h = p.h ?? 0;
    const k = p.k ?? 0;
    if (Math.abs(h) <= 10 && Math.abs(k) <= 10) pts.push({ x: h, y: k, kind: "vertex" });
  }
  return pts;
}

// The identity card: live facts about the current curve.
interface Fact { labelAr: string; labelEn: string; value: string; noteAr: string; noteEn: string }

function factsOf(id: FamId, p: PMap, lang: Lang): Fact[] {
  const a = p.a ?? 0;
  if (id === "linear") {
    const b = p.b ?? 0;
    return [
      {
        labelAr: "الميل", labelEn: "Slope", value: fmt(a),
        noteAr: a > 0 ? "الخط طالع لفوق" : a < 0 ? "الخط نازل لتحت" : "الخط أفقي تمامًا",
        noteEn: a > 0 ? "The line climbs" : a < 0 ? "The line falls" : "A perfectly flat line",
      },
      {
        labelAr: "يقطع محور الصادات عند", labelEn: "Crosses the y-axis at", value: `(0, ${fmt(b)})`,
        noteAr: "النقطة اللي بيعدّي فيها الخط على محور ص", noteEn: "Where the line meets the y-axis",
      },
      {
        labelAr: "يقطع محور السينات عند", labelEn: "Crosses the x-axis at",
        value: a !== 0 ? `(${fmt(-b / a)}, 0)` : "—",
        noteAr: a !== 0 ? "حل المعادلة أ س + ب = ٠" : "الخط الأفقي لا يقطع المحور",
        noteEn: a !== 0 ? "The solution of ax + b = 0" : "A flat line never meets the axis",
      },
      {
        labelAr: "الاتجاه", labelEn: "Direction",
        value: lang === "ar" ? (a > 0 ? "متزايدة" : a < 0 ? "متناقصة" : "ثابتة") : (a > 0 ? "Increasing" : a < 0 ? "Decreasing" : "Constant"),
        noteAr: "كل ما س تكبر، ص بتتحرك حسب إشارة الميل", noteEn: "As x grows, y follows the slope's sign",
      },
    ];
  }
  if (id === "quadratic") {
    const b = p.b ?? 0;
    const c = p.c ?? 0;
    if (a === 0) {
      return [{
        labelAr: "تنبيه", labelEn: "Note", value: lang === "ar" ? "أ = ٠" : "a = 0",
        noteAr: "لما أ تبقى صفر الدالة التربيعية بتتحول لخط مستقيم — ارفع أ وشاهد القطع المكافئ وهو بيظهر",
        noteEn: "With a = 0 the quadratic collapses into a straight line — raise a and watch the parabola appear",
      }];
    }
    const xv = -b / (2 * a);
    const yv = a * xv * xv + b * xv + c;
    const disc = b * b - 4 * a * c;
    const rootsTxt = disc < 0
      ? (lang === "ar" ? "لا يوجد" : "None")
      : disc === 0
        ? fmt(xv)
        : `${fmt((-b - Math.sqrt(disc)) / (2 * a))} ، ${fmt((-b + Math.sqrt(disc)) / (2 * a))}`;
    return [
      {
        labelAr: "رأس القطع", labelEn: "Vertex", value: `(${fmt(xv)}, ${fmt(yv)})`,
        noteAr: a > 0 ? "أوطى نقطة في المنحنى" : "أعلى نقطة في المنحنى",
        noteEn: a > 0 ? "The lowest point of the curve" : "The highest point of the curve",
      },
      {
        labelAr: "محور التماثل", labelEn: "Axis of symmetry", value: `x = ${fmt(xv)}`,
        noteAr: "الخط اللي بيقسم المنحنى نصفين متطابقين", noteEn: "The line splitting the curve into mirror halves",
      },
      {
        labelAr: "المميز (ب² − ٤ أ جـ)", labelEn: "Discriminant (b² − 4ac)", value: fmt(disc),
        noteAr: disc > 0 ? "أكبر من صفر: جذران حقيقيان" : disc === 0 ? "يساوي صفر: جذر واحد مكرر" : "أصغر من صفر: لا جذور حقيقية",
        noteEn: disc > 0 ? "Positive: two real roots" : disc === 0 ? "Zero: one repeated root" : "Negative: no real roots",
      },
      {
        labelAr: "الجذور (نقط تقاطع س)", labelEn: "Roots (x-intercepts)", value: rootsTxt,
        noteAr: disc >= 0 ? "النقط الحمرا على محور السينات" : "المنحنى لا يلمس محور السينات أصلًا",
        noteEn: disc >= 0 ? "The red dots on the x-axis" : "The curve never touches the x-axis",
      },
      {
        labelAr: "الاتجاه", labelEn: "Opens",
        value: lang === "ar" ? (a > 0 ? "لأعلى ∪" : "لأسفل ∩") : (a > 0 ? "Upwards ∪" : "Downwards ∩"),
        noteAr: "إشارة أ هي اللي بتحدد الاتجاه", noteEn: "The sign of a decides the direction",
      },
    ];
  }
  if (id === "absolute") {
    const h = p.h ?? 0;
    const k = p.k ?? 0;
    return [
      {
        labelAr: "نقطة الركن (الرأس)", labelEn: "Corner point (vertex)", value: `(${fmt(h)}, ${fmt(k)})`,
        noteAr: "النقطة اللي المنحنى بيغيّر عندها اتجاهه", noteEn: "Where the curve changes direction",
      },
      {
        labelAr: "ميل الفرع اليمين", labelEn: "Right branch slope", value: fmt(a),
        noteAr: "وميل الفرع الشمال عكسه بالضبط", noteEn: "The left branch's slope is its exact opposite",
      },
      {
        labelAr: "الاتجاه", labelEn: "Opens",
        value: lang === "ar" ? (a > 0 ? "لأعلى V" : a < 0 ? "لأسفل Λ" : "خط أفقي") : (a > 0 ? "Upwards V" : a < 0 ? "Downwards Λ" : "Flat line"),
        noteAr: "القيمة المطلقة بتطوي الخط حوالين نقطة الركن", noteEn: "The absolute value folds the line around the corner",
      },
    ];
  }
  const b = p.b ?? 1;
  const d = p.d ?? 0;
  return [
    {
      labelAr: "السعة", labelEn: "Amplitude", value: fmt(Math.abs(a)),
      noteAr: "أقصى ارتفاع للموجة عن خط الوسط", noteEn: "The wave's farthest reach from the midline",
    },
    {
      labelAr: "الدورة (الزمن الدوري)", labelEn: "Period", value: fmt(2 * Math.PI / b),
      noteAr: "طول موجة كاملة واحدة على محور السينات", noteEn: "The length of one full wave along the x-axis",
    },
    {
      labelAr: "خط الوسط", labelEn: "Midline", value: `y = ${fmt(d)}`,
      noteAr: "الموجة بتتأرجح حوالين الخط ده", noteEn: "The wave oscillates around this line",
    },
    {
      labelAr: "أعلى / أوطى قيمة", labelEn: "Highest / lowest value", value: `${fmt(d + Math.abs(a))} / ${fmt(d - Math.abs(a))}`,
      noteAr: "خط الوسط زائد وناقص السعة", noteEn: "The midline plus and minus the amplitude",
    },
  ];
}

// ------------------------------------------------------------------
// Challenge targets: reachable coefficient sets per family
// ------------------------------------------------------------------
const TARGET_POOLS: Record<FamId, PMap[]> = {
  linear: [
    { a: 2, b: 1 }, { a: -1, b: 3 }, { a: 0.5, b: -2 }, { a: -2.5, b: 0 },
    { a: 1.5, b: -4 }, { a: -0.5, b: 5 }, { a: 3, b: -1 }, { a: -1.5, b: -3 },
  ],
  quadratic: [
    { a: 1, b: 0, c: -4 }, { a: -1, b: 2, c: 3 }, { a: 0.5, b: -2, c: 1 },
    { a: 2, b: 4, c: -2 }, { a: -0.5, b: 0, c: 4 }, { a: 1, b: -4, c: 3 },
    { a: -2, b: -2, c: 5 }, { a: 1.5, b: 3, c: -3 },
  ],
  absolute: [
    { a: 1, h: 2, k: -1 }, { a: -1, h: -2, k: 2 }, { a: 2, h: 0, k: -3 },
    { a: -2, h: 3, k: 1 }, { a: 0.5, h: -3, k: 0 }, { a: 1.5, h: 1, k: -2 },
  ],
  sine: [
    { a: 3, b: 1, d: 0 }, { a: 2, b: 2, d: 1 }, { a: 1.5, b: 0.5, d: -1 },
    { a: 4, b: 1.5, d: 0 }, { a: 2.5, b: 1, d: 2 }, { a: 1, b: 3, d: 0 },
  ],
};

function randomTarget(id: FamId, avoid?: PMap): PMap {
  const pool = TARGET_POOLS[id];
  let pick = pool[Math.floor(Math.random() * pool.length)] ?? pool[0]!;
  if (avoid && pool.length > 1) {
    let guard = 0;
    while (JSON.stringify(pick) === JSON.stringify(avoid) && guard < 8) {
      pick = pool[Math.floor(Math.random() * pool.length)] ?? pool[0]!;
      guard++;
    }
  }
  return { ...pick };
}

// How far apart two curves are, sampled across the plane.
function maxDeviation(f: (x: number) => number, g: (x: number) => number): number {
  let m = 0;
  for (let x = -10; x <= 10; x += 0.25) {
    const d = Math.abs(f(x) - g(x));
    if (d > m) m = d;
  }
  return m;
}

// ------------------------------------------------------------------
// Concepts + quiz
// ------------------------------------------------------------------
interface Concept { titleAr: string; titleEn: string; bodyAr: string; bodyEn: string }

const CONCEPTS: Concept[] = [
  {
    titleAr: "المعامل «أ» هو المقود",
    titleEn: "Coefficient a is the steering wheel",
    bodyAr: "في كل عيلة تقريبًا، إشارة «أ» بتحدد الاتجاه (طالع ولا نازل، مفتوح لفوق ولا لتحت)، وقيمته بتحدد الانحدار أو الاتساع: كل ما |أ| تكبر المنحنى يبقى أضيق وأحدّ.",
    bodyEn: "In almost every family, the sign of a sets the direction (rising or falling, opening up or down), and its size sets the steepness or width: the bigger |a|, the narrower and sharper the curve.",
  },
  {
    titleAr: "الحد الثابت بيحرّك المنحنى لفوق وتحت",
    titleEn: "The constant term lifts the curve up and down",
    bodyAr: "ب في الخطية وجـ في التربيعية وك في القيمة المطلقة ود في الجيبية: كلهم بيحرّكوا المنحنى كله لفوق أو لتحت من غير ما يغيّروا شكله — وده هو مقطع محور الصادات.",
    bodyEn: "b in the linear, c in the quadratic, k in the absolute and d in the sine: all of them slide the whole curve up or down without changing its shape — that is the y-intercept.",
  },
  {
    titleAr: "الجذور هي أماكن لمس محور السينات",
    titleEn: "Roots are where the curve meets the x-axis",
    bodyAr: "حل المعادلة د(س) = ٠ هو بالظبط النقط اللي المنحنى بيقطع فيها محور السينات. القطع المكافئ ممكن يقطع مرتين أو مرة واحدة (يمس) أو لا يقطع خالص — والمميز هو اللي بيقولك قبل ما ترسم.",
    bodyEn: "Solving f(x) = 0 gives exactly the points where the curve crosses the x-axis. A parabola can cross twice, touch once, or never — and the discriminant tells you before you draw.",
  },
];

interface QuizQ { qAr: string; qEn: string; optsAr: string[]; optsEn: string[]; answer: number; whyAr: string; whyEn: string }

const QUIZ: QuizQ[] = [
  {
    qAr: "في الدالة ص = ٣س − ٢، ما ميل الخط المستقيم؟",
    qEn: "In y = 3x − 2, what is the slope of the line?",
    optsAr: ["−٢", "٣", "٢", "−٣"],
    optsEn: ["−2", "3", "2", "−3"],
    answer: 1,
    whyAr: "الميل هو معامل س نفسه: هنا ٣، والخط طالع لفوق لأنه موجب.",
    whyEn: "The slope is the coefficient of x itself: here 3, and the line climbs because it is positive.",
  },
  {
    qAr: "القطع المكافئ ص = س² − ٤ يقطع محور السينات عند…",
    qEn: "The parabola y = x² − 4 crosses the x-axis at…",
    optsAr: ["س = ٤ فقط", "س = ٢ وس = −٢", "لا يقطع المحور", "س = ٠ فقط"],
    optsEn: ["x = 4 only", "x = 2 and x = −2", "It never crosses", "x = 0 only"],
    answer: 1,
    whyAr: "بنحل س² − ٤ = ٠ فتطلع س² = ٤، يعني س = ٢ أو س = −٢. جرّبها بنفسك في الرسم فوق!",
    whyEn: "Solving x² − 4 = 0 gives x² = 4, so x = 2 or x = −2. Try it yourself in the graph above!",
  },
  {
    qAr: "ما إحداثيات رأس القطع المكافئ ص = س² − ٤س + ٣؟",
    qEn: "What are the coordinates of the vertex of y = x² − 4x + 3?",
    optsAr: ["(٢ ، −١)", "(−٢ ، ١)", "(٠ ، ٣)", "(٤ ، ٣)"],
    optsEn: ["(2, −1)", "(−2, 1)", "(0, 3)", "(4, 3)"],
    answer: 0,
    whyAr: "س الرأس = −ب ÷ (٢أ) = ٤ ÷ ٢ = ٢، وص عندها = ٤ − ٨ + ٣ = −١. فالرأس (٢ ، −١).",
    whyEn: "The vertex x = −b/(2a) = 4/2 = 2, and y there = 4 − 8 + 3 = −1. So the vertex is (2, −1).",
  },
  {
    qAr: "منحنى القيمة المطلقة ص = |س| شكله يشبه حرف…",
    qEn: "The graph of y = |x| looks like the letter…",
    optsAr: ["U", "S", "V", "L"],
    optsEn: ["U", "S", "V", "L"],
    answer: 2,
    whyAr: "القيمة المطلقة بتشيل الإشارة السالبة، فالفرع الشمال بيطوي لفوق ويعمل شكل V ركنه عند الأصل.",
    whyEn: "The absolute value removes the negative sign, so the left branch folds upward into a V with its corner at the origin.",
  },
  {
    qAr: "ما سعة الموجة ص = ٣ جا(س)؟",
    qEn: "What is the amplitude of y = 3 sin(x)?",
    optsAr: ["١", "٢", "٦", "٣"],
    optsEn: ["1", "2", "6", "3"],
    answer: 3,
    whyAr: "السعة هي القيمة المطلقة لمعامل الجا: |٣| = ٣، فالموجة بتوصل لحد ٣ فوق خط الوسط و−٣ تحته.",
    whyEn: "The amplitude is the absolute value of the sine's coefficient: |3| = 3, so the wave reaches 3 above the midline and −3 below it.",
  },
  {
    qAr: "لو معامل س² في دالة تربيعية سالب، فالقطع المكافئ يفتح…",
    qEn: "If the x² coefficient in a quadratic is negative, the parabola opens…",
    optsAr: ["لأعلى", "لأسفل", "لليمين", "لا يفتح أصلًا"],
    optsEn: ["Upwards", "Downwards", "Sideways", "It does not open"],
    answer: 1,
    whyAr: "إشارة معامل س² هي اللي بتحدد الاتجاه: الموجب يفتح لفوق والسالب يفتح لتحت زي التل المقلوب.",
    whyEn: "The sign of the x² coefficient decides the direction: positive opens up, negative opens down like an upside-down bowl.",
  },
];

// ------------------------------------------------------------------
// Screen
// ------------------------------------------------------------------
export function FuncGraphScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  const [famId, setFamId] = useState<FamId>("quadratic");
  const fam = familyOf(famId);
  const [params, setParams] = useState<PMap>(() => defaultsOf(familyOf("quadratic")));
  const [traceX, setTraceX] = useState(2);

  const fn = useMemo(() => makeFn(famId, params), [famId, params]);
  const path = useMemo(() => curvePath(fn), [fn]);
  const keyPts = useMemo(() => keyPointsOf(famId, params), [famId, params]);
  const facts = useMemo(() => factsOf(famId, params, lang), [famId, params, lang]);
  const equation = equationOf(famId, params);
  const traceY = fn(traceX);

  // --- match-the-curve challenge state (declared before pickFamily,
  // which resets it on a family switch) -----------------------------
  const [target, setTarget] = useState<PMap>(() => randomTarget("quadratic"));
  const [matched, setMatched] = useState(false);
  const [wins, setWins] = useState(0);
  const [failedCheck, setFailedCheck] = useState(false);

  const pickFamily = (id: FamId) => {
    setFamId(id);
    setParams(defaultsOf(familyOf(id)));
    setTarget(randomTarget(id));
    setMatched(false);
    setFailedCheck(false);
    setTraceX(2);
  };

  // --- match-the-curve challenge -----------------------------------
  const targetFn = useMemo(() => makeFn(famId, target), [famId, target]);
  const targetPath = useMemo(() => curvePath(targetFn), [targetFn]);
  const deviation = useMemo(() => maxDeviation(fn, targetFn), [fn, targetFn]);
  // A soft closeness meter: exact overlap reads 100, and the score
  // decays smoothly as the curves separate anywhere on the plane.
  const closeness = Math.round(100 / (1 + deviation));

  const checkMatch = () => {
    if (deviation <= 0.35) {
      if (!matched) setWins((w) => w + 1);
      setMatched(true);
      setFailedCheck(false);
    } else {
      setMatched(false);
      setFailedCheck(true);
    }
  };
  const newTarget = () => {
    setTarget(randomTarget(famId, target));
    setMatched(false);
    setFailedCheck(false);
  };

  // --- quiz ---------------------------------------------------------
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPicked, setQuizPicked] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);
  const quizQ = QUIZ[quizIdx] ?? QUIZ[0]!;

  const pickAnswer = (i: number) => {
    if (quizPicked !== null) return;
    setQuizPicked(i);
    if (i === quizQ.answer) setQuizScore((s) => s + 1);
  };
  const nextQuiz = () => {
    if (quizIdx + 1 >= QUIZ.length) setQuizDone(true);
    else { setQuizIdx(quizIdx + 1); setQuizPicked(null); }
  };
  const restartQuiz = () => {
    setQuizIdx(0); setQuizPicked(null); setQuizScore(0); setQuizDone(false);
  };

  const gridLines: number[] = [];
  for (let v = -10; v <= 10; v++) gridLines.push(v);

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <TrendingUp className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "رسم بياني تفاعلي للدوال", "Interactive Function Grapher")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <p className="mb-4 text-sm leading-relaxed text-dim">
        {L(lang,
          "الدالة مش رموز على ورق بس — هي منحنى بيتحرك. اختر عيلة الدالة وحرّك معاملاتها بالمنزلقات وشاهد المنحنى وهو بيتشكّل قدامك لحظة بلحظة، واقرأ بطاقة هويته: رأسه وجذوره وميله وسعته — كلها بتتحدث مع كل حركة.",
          "A function is not just symbols on paper — it is a moving curve. Pick a function family, steer its coefficients with the sliders and watch the curve reshape itself in front of you moment by moment, while its identity card — vertex, roots, slope, amplitude — updates with every move.")}
      </p>

      {/* ---------- family picker ---------- */}
      <div className="mb-4 grid grid-cols-4 gap-2" role="tablist"
        aria-label={L(lang, "عائلات الدوال", "Function families")}>
        {FAMILIES.map((f) => {
          const on = famId === f.id;
          return (
            <button key={f.id} type="button" role="tab" aria-selected={on}
              onClick={() => pickFamily(f.id)}
              className={`rounded-2xl border px-2 py-2.5 text-center transition ${
                on ? "border-accent bg-accentsoft" : "border-line bg-surface"}`}>
              <span className="block text-xs font-bold leading-tight text-ink">
                {lang === "ar" ? f.nameAr : f.nameEn}
              </span>
              <span className="mt-1 block text-[11px] font-bold leading-tight text-dim" dir="ltr">
                {f.formulaEn}
              </span>
            </button>
          );
        })}
      </div>

      {/* ---------- the plane ---------- */}
      <section aria-label={L(lang, "المستوى الإحداثي والمنحنى", "The coordinate plane and curve")}
        className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
        <div dir="ltr">
          <svg viewBox="0 0 400 400" className="block w-full" role="img"
            aria-label={L(lang, `منحنى الدالة ${equation}`, `Graph of the function ${equation}`)}>
            <rect x="0" y="0" width="400" height="400" fill="var(--accent-soft)" opacity="0.35" />
            {/* unit grid */}
            {gridLines.map((v) => (
              <g key={v}>
                <line x1={px(v)} y1="0" x2={px(v)} y2="400" stroke="var(--border)" strokeWidth={v === 0 ? 0 : 0.7} opacity="0.7" />
                <line x1="0" y1={py(v)} x2="400" y2={py(v)} stroke="var(--border)" strokeWidth={v === 0 ? 0 : 0.7} opacity="0.7" />
              </g>
            ))}
            {/* axes */}
            <line x1="200" y1="0" x2="200" y2="400" stroke="var(--dim)" strokeWidth="1.6" />
            <line x1="0" y1="200" x2="400" y2="200" stroke="var(--dim)" strokeWidth="1.6" />
            <path d="M 200 0 L 195 9 L 205 9 Z" fill="var(--dim)" />
            <path d="M 400 200 L 391 195 L 391 205 Z" fill="var(--dim)" />
            {/* axis tick labels every 2 units (the ±10 edge labels
                are skipped: centred on the viewBox edge they would
                be half-clipped) */}
            {[-8, -6, -4, -2, 2, 4, 6, 8].map((v) => (
              <g key={`t${v}`}>
                <text x={px(v)} y="216" fontSize="9" fontWeight="700" fill="var(--dim)" textAnchor="middle">{v}</text>
                <text x="206" y={py(v) + 3} fontSize="9" fontWeight="700" fill="var(--dim)">{v}</text>
              </g>
            ))}
            <text x="388" y="188" fontSize="11" fontWeight="800" fill="var(--dim)">x</text>
            <text x="208" y="14" fontSize="11" fontWeight="800" fill="var(--dim)">y</text>
            <text x="206" y="216" fontSize="9" fontWeight="700" fill="var(--dim)">0</text>
            {/* challenge ghost target */}
            <path d={targetPath} fill="none" stroke="var(--gold)" strokeWidth="2.4"
              strokeDasharray="7 5" strokeLinecap="round" opacity="0.85" />
            {/* the student's live curve */}
            <path d={path} fill="none" stroke="var(--accent)" strokeWidth="3"
              strokeLinecap="round" strokeLinejoin="round" />
            {/* key points */}
            {keyPts.map((kp, i) => (
              <circle key={i} cx={px(kp.x)} cy={py(kp.y)} r="4.5"
                fill={kp.kind === "root" ? "var(--bad)" : kp.kind === "vertex" ? "var(--gold)" : "var(--surface)"}
                stroke={kp.kind === "intercept" ? "var(--accent)" : "#fff"} strokeWidth="1.6" />
            ))}
            {/* trace point + guides */}
            <line x1={px(traceX)} y1={py(traceY)} x2={px(traceX)} y2="200" stroke="var(--gold)" strokeWidth="1.2" strokeDasharray="4 3" opacity="0.9" />
            <line x1="200" y1={py(traceY)} x2={px(traceX)} y2={py(traceY)} stroke="var(--gold)" strokeWidth="1.2" strokeDasharray="4 3" opacity="0.9" />
            <circle cx={px(traceX)} cy={py(traceY)} r="6" fill="var(--gold)" stroke="#fff" strokeWidth="2" />
          </svg>
        </div>

        {/* equation + trace readout */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3">
          <p className="font-display text-lg font-black text-ink" dir="ltr">{equation}</p>
          <p className="flex items-center gap-1.5 rounded-full bg-goldsoft px-3 py-1.5 text-xs font-bold text-gold">
            <Crosshair className="h-4 w-4" />
            <span dir="ltr">({fmt(traceX)}, {fmt(traceY)})</span>
          </p>
        </div>
        <div className="border-t border-line px-4 py-3">
          <label className="block">
            <span className="mb-1.5 flex items-center justify-between text-sm font-bold text-ink">
              <span>{L(lang, "حرّك النقطة على المنحنى", "Slide the point along the curve")}</span>
              <span className="text-xs font-bold text-dim" dir="ltr">x = {fmt(traceX)}</span>
            </span>
            <input type="range" min={-10} max={10} step={0.5} value={traceX}
              onChange={(e) => setTraceX(Number(e.target.value))}
              aria-label={L(lang, "موضع النقطة على محور السينات", "Point position on the x-axis")}
              className="w-full accent-[var(--gold)]" dir="ltr" />
          </label>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-bold text-dim">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-gold" />
              {L(lang, "الرأس / الركن", "Vertex / corner")}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-bad" />
              {L(lang, "الجذور", "Roots")}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full border-2 border-accent bg-surface" />
              {L(lang, "مقطع محور الصادات", "Y-intercept")}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 bg-gold" style={{ borderTop: "2px dashed var(--gold)" }} />
              {L(lang, "المنحنى الذهبي المستهدف (التحدي)", "The golden target curve (challenge)")}
            </span>
          </div>
        </div>
      </section>

      {/* ---------- coefficient sliders ---------- */}
      <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-ink">
            {L(lang, "المعاملات — حرّك وشاهد", "Coefficients — slide & watch")}
          </h2>
          <button type="button"
            onClick={() => { setParams(defaultsOf(fam)); setTraceX(2); }}
            className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-bold text-ink">
            <RotateCcw className="h-3.5 w-3.5" />
            {L(lang, "إعادة ضبط", "Reset")}
          </button>
        </div>
        {fam.params.map((pd) => (
          <label key={pd.key} className="mt-4 block">
            <span className="mb-1.5 flex items-center justify-between text-sm font-bold text-ink">
              <span className="flex items-center gap-1.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-accentsoft font-display text-xs font-black text-accent" dir="ltr">{pd.sym}</span>
                {lang === "ar" ? pd.nameAr : pd.nameEn}
              </span>
              <span className="text-xs font-bold text-dim" dir="ltr">{fmt(params[pd.key] ?? pd.def)}</span>
            </span>
            <input type="range" min={pd.min} max={pd.max} step={pd.step}
              value={params[pd.key] ?? pd.def}
              onChange={(e) => { setParams((prev) => ({ ...prev, [pd.key]: Number(e.target.value) })); setMatched(false); setFailedCheck(false); }}
              aria-label={lang === "ar" ? pd.nameAr : pd.nameEn}
              className="w-full accent-[var(--accent)]" dir="ltr" />
            <span className="mt-0.5 flex justify-between text-[11px] font-bold text-dim" dir="ltr">
              <span>{fmt(pd.min)}</span><span>{fmt(pd.max)}</span>
            </span>
          </label>
        ))}
      </section>

      {/* ---------- identity card ---------- */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
        <TrendingUp className="h-5 w-5 text-accent" />
        {L(lang, "بطاقة هوية المنحنى", "The curve's identity card")}
      </h2>
      <div className="grid grid-cols-2 gap-2">
        {facts.map((f) => (
          <div key={f.labelEn} className="rounded-3xl border border-line bg-surface px-4 py-3 shadow-sm">
            <p className="text-[11px] font-bold text-dim">{lang === "ar" ? f.labelAr : f.labelEn}</p>
            <p className="mt-0.5 font-display text-base font-black text-ink" dir="ltr">{f.value}</p>
            <p className="mt-0.5 text-[11px] font-bold leading-relaxed text-accent">{lang === "ar" ? f.noteAr : f.noteEn}</p>
          </div>
        ))}
      </div>

      {/* ---------- match-the-curve challenge ---------- */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
        <Target className="h-5 w-5 text-accent" />
        {L(lang, "تحدي: طابق المنحنى الذهبي", "Challenge: match the golden curve")}
      </h2>
      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <p className="text-sm leading-relaxed text-dim">
          {L(lang,
            "المنحنى الذهبي المتقطع اللي في الرسم فوق هو هدفك. حرّك معاملات دالتك لحد ما منحنىك يطابقه بالضبط، وبعدين اضغط «تحقق». كل ما تقرّب أكتر المؤشر بيعلا.",
            "The dashed golden curve in the graph above is your target. Steer your function's coefficients until your curve matches it exactly, then press Check. The closer you get, the higher the meter climbs.")}
        </p>
        <p className="mt-2 text-xs font-bold text-dim" dir="ltr">
          {L(lang, "الدالة المستهدفة: ", "Target function: ")}{equationOf(famId, target)}
        </p>
        <div className="mt-3" dir="ltr">
          <div className="h-3.5 overflow-hidden rounded-full bg-surface2">
            <div className={`h-full rounded-full transition-all ${matched ? "bg-good" : "bg-gold"}`}
              style={{ width: `${closeness}%` }} />
          </div>
        </div>
        <p className="mt-1.5 text-xs font-bold text-dim">
          {L(lang, `القرب من الهدف: ${closeness}٪`, `Closeness to target: ${closeness}%`)}
          {" · "}{L(lang, `مرات الفوز: ${wins}`, `Matches won: ${wins}`)}
        </p>
        {matched ? (
          <div className="pop-in mt-3 text-center">
            <Trophy className="mx-auto h-9 w-9 text-gold" />
            <p className="mt-1.5 font-display text-base font-bold text-ink">
              {L(lang, "طابقته بالضبط! عينك بقت تقرأ المعاملات من شكل المنحنى.", "An exact match! Your eye can now read coefficients from a curve's shape.")}
            </p>
            <button type="button" onClick={newTarget}
              className="mt-3 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white">
              {L(lang, "هدف جديد", "New target")}
            </button>
          </div>
        ) : (
          <>
            {failedCheck && (
              <p className="pop-in mt-3 rounded-2xl bg-badsoft px-3 py-2 text-xs leading-relaxed text-bad">
                {L(lang,
                  "لسه مش مطابق — بص على أكبر فرق بين المنحنيين وحرّك المعامل اللي بيأثر في المكان ده: الاتجاه والانحدار بـ«أ»، والرفع والنزول بالحد الثابت.",
                  "Not a match yet — look at where the two curves differ most and move the coefficient that rules that spot: direction and steepness with a, lifting and lowering with the constant term.")}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={checkMatch}
                className="rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-white">
                {L(lang, "تحقق من المطابقة", "Check the match")}
              </button>
              <button type="button" onClick={newTarget}
                className="rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink">
                {L(lang, "هدف آخر", "Another target")}
              </button>
            </div>
          </>
        )}
      </section>

      {/* ---------- concepts ---------- */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
        <TrendingUp className="h-5 w-5 text-accent" />
        {L(lang, "مفاتيح فهم أي منحنى", "Keys to reading any curve")}
      </h2>
      <div className="grid gap-2.5">
        {CONCEPTS.map((c) => (
          <article key={c.titleEn} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h3 className="font-display text-sm font-bold text-ink">{lang === "ar" ? c.titleAr : c.titleEn}</h3>
            <p className="mt-1 text-sm leading-relaxed text-dim">{lang === "ar" ? c.bodyAr : c.bodyEn}</p>
          </article>
        ))}
      </div>

      {/* ---------- quick quiz ---------- */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
        <Check className="h-5 w-5 text-accent" />
        {L(lang, "اختبار سريع", "Quick quiz")}
      </h2>
      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        {quizDone ? (
          <div className="text-center">
            <Trophy className="mx-auto h-10 w-10 text-gold" />
            <p className="mt-2 font-display text-lg font-bold text-ink">
              {L(lang, `نتيجتك: ${quizScore} من ${QUIZ.length}`, `Your score: ${quizScore} of ${QUIZ.length}`)}
            </p>
            <p className="mt-1 text-sm text-dim">
              {quizScore === QUIZ.length
                ? L(lang, "ممتاز! بقيت تقرأ المنحنيات زي ما بتقرأ الكلام.", "Excellent! You now read curves the way you read words.")
                : L(lang, "ارجع للرسم وحرّك المعاملات بنفسك، وبعدين حاول تاني.", "Go back to the graph, move the coefficients yourself, then try again.")}
            </p>
            <button type="button" onClick={restartQuiz}
              className="mt-3 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white">
              {L(lang, "العب تاني", "Play again")}
            </button>
          </div>
        ) : (
          <>
            <p className="text-xs font-bold text-dim">
              {L(lang, `سؤال ${quizIdx + 1} من ${QUIZ.length}`, `Question ${quizIdx + 1} of ${QUIZ.length}`)}
              {" · "}{L(lang, `النقاط: ${quizScore}`, `Score: ${quizScore}`)}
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
                  <button key={i} type="button" onClick={() => pickAnswer(i)}
                    disabled={quizPicked !== null}
                    className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-start text-sm font-bold transition ${
                      correct ? "border-good bg-goodsoft text-good"
                        : wrong ? "border-bad bg-badsoft text-bad"
                        : "border-line bg-surface text-ink"}`}>
                    <span>{opt}</span>
                    {correct && <Check className="h-4 w-4 shrink-0" />}
                    {wrong && <X className="h-4 w-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
            {quizPicked !== null && (
              <div className="pop-in mt-3">
                <p className="rounded-2xl bg-accentsoft px-3 py-2 text-xs leading-relaxed text-accent">
                  {lang === "ar" ? quizQ.whyAr : quizQ.whyEn}
                </p>
                <button type="button" onClick={nextQuiz}
                  className="mt-3 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white">
                  {quizIdx + 1 >= QUIZ.length ? L(lang, "النتيجة", "See result") : L(lang, "السؤال اللي بعده", "Next question")}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
