// رسم هندسي تفاعلي — interactive geometric constructions.
//
// The student builds classic ruler-and-compass constructions step by
// step on a drawing board: the perpendicular bisector of a segment,
// the bisector of an angle, an equilateral triangle, and a
// perpendicular from a point to a line. Two real tools only — a
// compass (pick a centre, then a radius point) and a ruler (pick two
// points) — exactly like the paper instruments. Every stroke is
// checked the moment it lands against the current step's geometry:
// a correct stroke locks in green and the next step opens, a wrong
// one gets an instant, specific correction (wrong centre, radius too
// small, radii not equal…) and can be removed with Undo. Key points
// (given points, circle intersections, ray crossings) snap under the
// finger so touch drawing stays precise. Completed constructions
// are kept on the device with a progress bar, in the same discovery
// style as the chemistry lab and the history timeline. All content
// is built-in curriculum geometry; nothing is fetched.

import { useMemo, useRef, useState } from "react";
import {
Check, ChevronLeft, ChevronRight, Circle, DraftingCompass, Eraser,
Eye, EyeOff, Lightbulb, Moon, RotateCcw, Ruler, Sparkles, Sun,
Trophy, Undo2, X,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

// ------------------------------------------------------------------
// Geometry helpers
// ------------------------------------------------------------------
interface Pt { x: number; y: number; label?: string }
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const near = (a: Pt, b: Pt, tol: number) => dist(a, b) <= tol;

interface CircleEl { id: number; kind: "circle"; cx: number; cy: number; r: number; ok: boolean }
interface LineEl { id: number; kind: "line"; x1: number; y1: number; x2: number; y2: number; ok: boolean }
type El = CircleEl | LineEl;

function circleCircle(c1: { cx: number; cy: number; r: number }, c2: { cx: number; cy: number; r: number }): Pt[] {
  const d = Math.hypot(c2.cx - c1.cx, c2.cy - c1.cy);
  if (d === 0 || d > c1.r + c2.r || d < Math.abs(c1.r - c2.r)) return [];
  const a = (c1.r * c1.r - c2.r * c2.r + d * d) / (2 * d);
  const h2 = c1.r * c1.r - a * a;
  if (h2 < 0) return [];
  const h = Math.sqrt(h2);
  const xm = c1.cx + (a * (c2.cx - c1.cx)) / d;
  const ym = c1.cy + (a * (c2.cy - c1.cy)) / d;
  const rx = (-(c2.cy - c1.cy) * h) / d;
  const ry = (-(c2.cx - c1.cx) * h) / d;
  if (h < 0.01) return [{ x: xm, y: ym }];
  return [
    { x: xm + rx, y: ym - ry },
    { x: xm - rx, y: ym + ry },
  ];
}

function circleSegment(c: { cx: number; cy: number; r: number }, p: Pt, q: Pt): Pt[] {
  // Intersections of the circle with the segment p→q (the full line,
  // kept only when the crossing lands between p and q extended a bit).
  const dx = q.x - p.x, dy = q.y - p.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return [];
  const tt = ((c.cx - p.x) * dx + (c.cy - p.y) * dy) / len2;
  const proj = { x: p.x + tt * dx, y: p.y + tt * dy };
  const d = Math.hypot(c.cx - proj.x, c.cy - proj.y);
  if (d > c.r) return [];
  const off = Math.sqrt(Math.max(0, c.r * c.r - d * d)) / Math.sqrt(len2);
  const out: Pt[] = [];
  for (const s of [tt - off, tt + off]) {
    if (s >= -0.15 && s <= 1.3) out.push({ x: p.x + s * dx, y: p.y + s * dy });
  }
  return out;
}

/** Distance from a point to the infinite line through a and b. */
function lineDist(p: Pt, a: Pt, b: Pt): number {
  const len = dist(a, b);
  if (len === 0) return dist(p, a);
  return Math.abs((b.y - a.y) * p.x - (b.x - a.x) * p.y + b.x * a.y - b.y * a.x) / len;
}

// ------------------------------------------------------------------
// Construction definitions
// ------------------------------------------------------------------
interface StepDef {
  tool: "compass" | "ruler";
  titleAr: string; titleEn: string;
  hintAr: string; hintEn: string;
  whyAr: string; whyEn: string;
}

interface ConstructionDef {
  id: string;
  titleAr: string; titleEn: string;
  goalAr: string; goalEn: string;
  icon: string; // short emoji-free glyph shown on the picker chip
  basePoints: Pt[];
  // Base figure strokes drawn before the student starts.
  baseLines: { x1: number; y1: number; x2: number; y2: number }[];
  steps: StepDef[];
}

const CONSTRUCTIONS: ConstructionDef[] = [
  {
    id: "perp-bisector",
    titleAr: "المنصّف العمودي لقطعة مستقيمة",
    titleEn: "Perpendicular bisector of a segment",
    goalAr: "ارسم الخط الذي يقسم القطعة «أ ب» نصفين بالضبط ويتعامد عليها.",
    goalEn: "Draw the line that cuts segment AB exactly in half at a right angle.",
    icon: "⊥",
    basePoints: [
      { x: 110, y: 160, label: "أ" },
      { x: 290, y: 160, label: "ب" },
    ],
    baseLines: [{ x1: 110, y1: 160, x2: 290, y2: 160 }],
    steps: [
      {
        tool: "compass",
        titleAr: "قوس من الطرف «أ»",
        titleEn: "An arc from end A",
        hintAr: "بأداة الفرجار: اضغط النقطة «أ» لتكون المركز، ثم اضغط نقطة بعيدة عنها أكثر من نصف «أ ب» (أكثر من ٩٠) لتحديد فتحة الفرجار.",
        hintEn: "With the compass: tap point A as the centre, then tap a spot farther than half of AB (more than 90) away to set the compass opening.",
        whyAr: "الفتحة لازم تكون أكبر من نصف القطعة، وإلا القوسان مش هيتقاطعوا.",
        whyEn: "The opening must exceed half the segment, or the two arcs will never meet.",
      },
      {
        tool: "compass",
        titleAr: "قوس من الطرف «ب» بنفس الفتحة",
        titleEn: "An arc from end B with the same opening",
        hintAr: "من غير ما تغيّر فتحة الفرجار: اضغط «ب» مركزاً، ثم اضغط نقطة على نفس البعد اللي استخدمته في الخطوة اللي فاتت.",
        hintEn: "Without changing the opening: tap B as the centre, then tap a point at the same distance you used in the previous step.",
      whyAr: "تساوي الفتحتين هو سرّ التنصيف: نقطتا التقاطع تبعدان بالتساوي عن «أ» و«ب».",
        whyEn: "Equal openings are the secret: the crossing points end up equally far from A and B.",
      },
      {
        tool: "ruler",
        titleAr: "وصّل نقطتي تقاطع القوسين",
        titleEn: "Join the two crossing points",
        hintAr: "بالمسطرة: اضغط نقطة التقاطع اللي فوق، ثم نقطة التقاطع اللي تحت — الخط اللي بينهم هو المنصّف العمودي.",
        hintEn: "With the ruler: tap the upper crossing point, then the lower one — the line between them is the perpendicular bisector.",
        whyAr: "أي نقطة على هذا الخط تبعد عن «أ» نفس بُعدها عن «ب» — عشان كده بيقطع القطعة في منتصفها وعمودياً عليها.",
        whyEn: "Every point on this line is equally far from A and B — that is why it cuts the segment at its midpoint, at a right angle.",
      },
    ],
  },
  {
    id: "angle-bisector",
    titleAr: "منصّف زاوية",
    titleEn: "Bisector of an angle",
    goalAr: "اقسم الزاوية عند الرأس «و» نصفين متساويين تماماً بخط واحد.",
    goalEn: "Split the angle at vertex O into two exactly equal halves with one ray.",
    icon: "∠",
    basePoints: [
      { x: 200, y: 215, label: "و" },
      { x: 92, y: 92, label: "أ" },
      { x: 308, y: 92, label: "ب" },
    ],
    baseLines: [
      { x1: 200, y1: 215, x2: 92, y2: 92 },
      { x1: 200, y1: 215, x2: 308, y2: 92 },
    ],
    steps: [
      {
        tool: "compass",
        titleAr: "قوس من رأس الزاوية",
        titleEn: "An arc from the vertex",
        hintAr: "بالفرجار: اضغط الرأس «و» مركزاً، ثم اضغط نقطة على أحد الضلعين — القوس لازم يقطع الضلعين الاتنين.",
        hintEn: "With the compass: tap the vertex O as the centre, then tap a point on one side — the arc must cross both sides.",
        whyAr: "القوس بيعلّم نقطتين على الضلعين على نفس البعد من الرأس.",
        whyEn: "The arc marks two points on the sides at the same distance from the vertex.",
      },
      {
        tool: "compass",
        titleAr: "قوس من نقطة الضلع الأيمن",
        titleEn: "An arc from the right-side point",
        hintAr: "اضغط النقطة اللي علّمها القوس على الضلع الأيمن مركزاً، وافتح الفرجار فتحة معقولة (حوالي نصف المسافة بين النقطتين أو أكثر).",
        hintEn: "Tap the point the arc marked on the right side as the centre, and open the compass reasonably (about half the gap between the two points or more).",
        whyAr: "بنبني نقطة جديدة جوه الزاوية تبعد بالتساوي عن النقطتين المعلّمتين.",
        whyEn: "We are building a new point inside the angle that is equally far from both marked points.",
      },
      {
        tool: "compass",
        titleAr: "قوس من نقطة الضلع الأيسر بنفس الفتحة",
        titleEn: "An arc from the left-side point, same opening",
        hintAr: "من غير ما تغيّر الفتحة: اضغط نقطة الضلع الأيسر مركزاً واضغط نقطة على نفس البعد — القوسان هيتقاطعوا جوه الزاوية.",
        hintEn: "Without changing the opening: tap the left-side point as the centre and a point at the same distance — the two arcs cross inside the angle.",
        whyAr: "نقطة التقاطع تبعد بالتساوي عن ضلعي الزاوية، فهي على المنصّف حتماً.",
        whyEn: "The crossing point is equally far from both sides, so it must lie on the bisector.",
      },
      {
        tool: "ruler",
        titleAr: "شعاع من الرأس لنقطة التقاطع",
        titleEn: "A ray from the vertex to the crossing",
        hintAr: "بالمسطرة: اضغط الرأس «و» ثم نقطة تقاطع القوسين جوه الزاوية — ده منصّف الزاوية.",
        hintEn: "With the ruler: tap the vertex O, then the arcs' crossing point inside the angle — that is the angle bisector.",
        whyAr: "الخط من الرأس لأي نقطة متساوية البعد عن الضلعين يقسم الزاوية نصفين متطابقين.",
        whyEn: "The line from the vertex to any point equally far from the sides splits the angle into two congruent halves.",
      },
    ],
  },
  {
    id: "equilateral",
    titleAr: "مثلث متساوي الأضلاع على قاعدة",
    titleEn: "Equilateral triangle on a base",
    goalAr: "ابنِ مثلثاً أضلاعه الثلاثة قدّ القاعدة «أ ب» بالضبط، بالفرجار والمسطرة بس.",
    goalEn: "Build a triangle whose three sides are all exactly the base AB, with compass and ruler only.",
    icon: "△",
    basePoints: [
      { x: 120, y: 225, label: "أ" },
      { x: 280, y: 225, label: "ب" },
    ],
    baseLines: [{ x1: 120, y1: 225, x2: 280, y2: 225 }],
    steps: [
      {
        tool: "compass",
        titleAr: "دائرة مركزها «أ» ونصف قطرها «أ ب»",
        titleEn: "A circle centred at A with radius AB",
        hintAr: "بالفرجار: اضغط «أ» مركزاً، ثم اضغط «ب» نفسها — كده فتحة الفرجار = طول القاعدة بالضبط.",
        hintEn: "With the compass: tap A as the centre, then tap B itself — now the opening is exactly the base length.",
        whyAr: "كل نقطة على الدائرة دي تبعد عن «أ» بمقدار «أ ب».",
        whyEn: "Every point on this circle is exactly AB away from A.",
      },
      {
        tool: "compass",
        titleAr: "دائرة مركزها «ب» ونصف قطرها «ب أ»",
        titleEn: "A circle centred at B with radius BA",
        hintAr: "بالفرجار: اضغط «ب» مركزاً، ثم اضغط «أ» — نفس الفتحة بالضبط.",
        hintEn: "With the compass: tap B as the centre, then tap A — exactly the same opening.",
        whyAr: "نقطة تقاطع الدائرتين فوق القاعدة تبعد «أ ب» عن الطرفين معاً.",
        whyEn: "The circles' crossing point above the base is AB away from both ends at once.",
      },
      {
        tool: "ruler",
        titleAr: "وصّل «أ» بنقطة التقاطع",
        titleEn: "Join A to the crossing point",
        hintAr: "بالمسطرة: اضغط «أ» ثم نقطة التقاطع اللي فوق القاعدة.",
        hintEn: "With the ruler: tap A, then the crossing point above the base.",
        whyAr: "ده الضلع التاني، وطوله «أ ب» لأنه نصف قطر الدائرة الأولى.",
        whyEn: "That is the second side, and its length is AB because it is a radius of the first circle.",
      },
      {
        tool: "ruler",
        titleAr: "وصّل «ب» بنقطة التقاطع",
        titleEn: "Join B to the crossing point",
        hintAr: "بالمسطرة: اضغط «ب» ثم نقطة التقاطع نفسها — اكتمل المثلث متساوي الأضلاع.",
        hintEn: "With the ruler: tap B, then the same crossing point — the equilateral triangle is complete.",
        whyAr: "الضلع التالت طوله «أ ب» برضه (نصف قطر الدائرة التانية) — فالأضلاع التلاتة متساوية.",
        whyEn: "The third side is also AB (a radius of the second circle) — so all three sides are equal.",
      },
    ],
  },
  {
    id: "perp-from-point",
    titleAr: "عمود على مستقيم من نقطة خارجه",
    titleEn: "Perpendicular to a line from an outside point",
    goalAr: "من النقطة «م» اللي برّه المستقيم، ارسم خطاً يتعامد على المستقيم.",
    goalEn: "From point M outside the line, draw a line perpendicular to it.",
    icon: "⊢",
    basePoints: [{ x: 200, y: 78, label: "م" }],
    baseLines: [{ x1: 55, y1: 208, x2: 345, y2: 208 }],
    steps: [
      {
        tool: "compass",
        titleAr: "قوس من «م» يقطع المستقيم مرتين",
        titleEn: "An arc from M cutting the line twice",
        hintAr: "بالفرجار: اضغط «م» مركزاً، وافتح الفرجار فتحة أكبر من بُعد «م» عن المستقيم (أكثر من ١٣٠) واضغط نقطة تحت المستقيم — القوس لازم يقطع المستقيم في نقطتين.",
        hintEn: "With the compass: tap M as the centre, open the compass wider than M's distance to the line (more than 130) and tap a point below the line — the arc must cut the line in two points.",
        whyAr: "القوس بيعلّم نقطتين على المستقيم على نفس البعد من «م».",
        whyEn: "The arc marks two points on the line at the same distance from M.",
      },
      {
        tool: "compass",
        titleAr: "قوس من نقطة القطع اليسرى",
        titleEn: "An arc from the left cut point",
        hintAr: "اضغط نقطة تقاطع القوس مع المستقيم على الشمال مركزاً، وافتح الفرجار فتحة أكبر من نصف المسافة بين نقطتي القطع.",
        hintEn: "Tap the arc's left crossing point on the line as the centre, and open the compass wider than half the gap between the two cut points.",
        whyAr: "هنبني تحت المستقيم نقطة تبعد بالتساوي عن نقطتي القطع.",
        whyEn: "We are building a point below the line equally far from both cut points.",
      },
      {
        tool: "compass",
        titleAr: "قوس من نقطة القطع اليمنى بنفس الفتحة",
        titleEn: "An arc from the right cut point, same opening",
        hintAr: "من غير ما تغيّر الفتحة: اضغط نقطة القطع اليمنى مركزاً واضغط نقطة على نفس البعد — القوسان هيتقاطعوا تحت المستقيم.",
        hintEn: "Without changing the opening: tap the right cut point as the centre and a point at the same distance — the arcs cross below the line.",
        whyAr: "نقطة التقاطع ونقطة «م» معاً على المنصّف العمودي لنقطتي القطع.",
        whyEn: "The crossing point and M both lie on the perpendicular bisector of the two cut points.",
      },
      {
        tool: "ruler",
        titleAr: "وصّل «م» بنقطة التقاطع",
        titleEn: "Join M to the crossing point",
        hintAr: "بالمسطرة: اضغط «م» ثم نقطة تقاطع القوسين تحت المستقيم — الخط ده عمودي على المستقيم.",
        hintEn: "With the ruler: tap M, then the arcs' crossing point below the line — that line is perpendicular to the given line.",
        whyAr: "الخط الواصل بين نقطتين متساويتي البعد عن طرفي قطعة هو منصّفها العمودي — فينزل عمودياً على المستقيم.",
        whyEn: "The line through two points equally far from a segment's ends is its perpendicular bisector — so it meets the line at a right angle.",
      },
    ],
  },
];

// ------------------------------------------------------------------
// Step validation — returns null when the stroke is right, or a
// specific correction message when it is not.
// ------------------------------------------------------------------
type Verdict = { ok: true } | { ok: false; ar: string; en: string };
const OK: Verdict = { ok: true };
const NO = (ar: string, en: string): Verdict => ({ ok: false, ar, en });

function validate(def: ConstructionDef, stepIdx: number, el: El, prev: El[]): Verdict {
  const circles = prev.filter((e): e is CircleEl => e.kind === "circle");
  const c = el.kind === "circle" ? el : null;
  const ln = el.kind === "line" ? el : null;
  const centre = c ? { x: c.cx, y: c.cy } : null;

  if (def.id === "perp-bisector") {
    const [A, B] = def.basePoints as [Pt, Pt];
    if (stepIdx === 0) {
      if (!c || !centre) return NO("الخطوة دي بالفرجار — اختر أداة الفرجار وارسم قوساً.", "This step uses the compass — pick the compass tool and draw an arc.");
      if (!near(centre, A, 16)) return NO("المركز غلط: القوس الأول لازم يكون مركزه الطرف «أ» نفسه — اضغط على النقطة «أ» بالضبط.", "Wrong centre: the first arc must be centred exactly on end A — tap point A itself.");
      if (c.r <= 95) return NO(`الفتحة صغيرة (${Math.round(c.r)}): لازم تكون أكبر من نصف «أ ب» يعني أكبر من ٩٠، وإلا القوسان مش هيتقاطعوا. كبّر الفتحة وحاول تاني.`, `The opening is too small (${Math.round(c.r)}): it must be more than half of AB, i.e. more than 90, or the arcs will never cross. Widen it and try again.`);
      return OK;
    }
    if (stepIdx === 1) {
      if (!c || !centre) return NO("الخطوة دي بالفرجار — ارسم قوساً تانياً.", "This step uses the compass — draw the second arc.");
      if (!near(centre, B, 16)) return NO("المركز غلط: القوس التاني لازم يكون مركزه الطرف «ب».", "Wrong centre: the second arc must be centred on end B.");
      const first = circles[0];
      if (first && Math.abs(c.r - first.r) > 16) return NO(`الفتحة مختلفة: القوس الأول كان ${Math.round(first.r)} وده ${Math.round(c.r)} — المنصّف العمودي محتاج نفس الفتحة من الطرفين بالضبط.`, `Different opening: the first arc was ${Math.round(first.r)} and this one is ${Math.round(c.r)} — the bisector needs exactly the same opening from both ends.`);
      if (c.r <= 95) return NO("الفتحة صغيرة: لازم أكبر من نصف «أ ب» (٩٠).", "The opening is too small: it must exceed half of AB (90).");
      return OK;
    }
    // step 2: line through the two circle intersections
    if (!ln) return NO("الخطوة دي بالمسطرة — وصّل نقطتي التقاطع بخط.", "This step uses the ruler — join the two crossing points with a line.");
    const xs = circleCircle(circles[0]!, circles[1]!);
    if (xs.length < 2) return NO("القوسان مش متقاطعين في نقطتين — ارجع خطوة وكبّر الفتحة.", "The arcs do not cross in two points — go back and widen the opening.");
    const [p, q] = xs as [Pt, Pt];
    const ends = [{ x: ln.x1, y: ln.y1 }, { x: ln.x2, y: ln.y2 }];
    const hitsBoth = xs.every((x) => ends.some((e) => near(e, x, 22)));
    if (!hitsBoth && !(lineDist(p, ends[0]!, ends[1]!) < 10 && lineDist(q, ends[0]!, ends[1]!) < 10)) {
      return NO("الخط مش واصل بين نقطتي تقاطع القوسين: اضغط نقطة التقاطع اللي فوق بالضبط ثم اللي تحت بالضبط.", "The line does not join the arcs' two crossing points: tap the upper crossing exactly, then the lower one exactly.");
    }
    return OK;
  }

  if (def.id === "angle-bisector") {
    const [O, RA, RB] = def.basePoints as [Pt, Pt, Pt];
    if (stepIdx === 0) {
      if (!c || !centre) return NO("الخطوة دي بالفرجار — ارسم قوساً من الرأس.", "This step uses the compass — draw an arc from the vertex.");
      if (!near(centre, O, 16)) return NO("المركز غلط: القوس لازم يكون مركزه رأس الزاوية «و».", "Wrong centre: the arc must be centred on the vertex O.");
      const hits = circleSegment(c, O, RA).length + circleSegment(c, O, RB).length;
      if (hits < 2) return NO("القوس مش قاطع الضلعين الاتنين — كبّر الفتحة أو صغّرها لحد ما القوس يعدّي على الضلعين.", "The arc does not cross both sides — widen or narrow the opening until the arc passes over both sides.");
      return OK;
    }
    if (stepIdx === 1 || stepIdx === 2) {
      if (!c || !centre) return NO("الخطوة دي بالفرجار — ارسم قوساً من نقطة الضلع.", "This step uses the compass — draw an arc from a side point.");
      const arc0 = circles[0]!;
      const marks = [...circleSegment(arc0, O, RA), ...circleSegment(arc0, O, RB)];
      const right = marks.reduce((best, m) => (m.x > (best?.x ?? -Infinity) ? m : best), null as Pt | null);
      const left = marks.reduce((best, m) => (m.x < (best?.x ?? Infinity) ? m : best), null as Pt | null);
      const want = stepIdx === 1 ? right : left;
      if (!want || !near(centre, want, 18)) {
        return NO(stepIdx === 1
          ? "المركز غلط: القوس ده مركزه النقطة اللي القوس الأول علّمها على الضلع الأيمن — اضغط عليها بالضبط (هتلاقيها بتلمع لما تقرّب منها)."
          : "المركز غلط: القوس ده مركزه النقطة اللي القوس الأول علّمها على الضلع الأيسر — اضغط عليها بالضبط.",
        stepIdx === 1
          ? "Wrong centre: this arc is centred on the point the first arc marked on the right side — tap it exactly (it glows when you come close)."
          : "Wrong centre: this arc is centred on the point the first arc marked on the left side — tap it exactly.");
      }
      if (stepIdx === 2) {
        const prevArc = circles[1];
        if (prevArc && Math.abs(c.r - prevArc.r) > 16) return NO(`الفتحة مختلفة عن قوس الضلع الأيمن (${Math.round(prevArc.r)}): لازم نفس الفتحة بالضبط عشان القوسان يتقاطعوا على المنصّف.`, `Different opening from the right-side arc (${Math.round(prevArc.r)}): it must be exactly the same so the arcs cross on the bisector.`);
      }
      if (c.r < 30) return NO("الفتحة صغيرة قوي: القوسان مش هيتقاطعوا جوه الزاوية — كبّر الفتحة.", "The opening is far too small: the arcs will not cross inside the angle — widen it.");
      return OK;
    }
    // step 3: ray O → intersection of arcs 2 & 3
    if (!ln) return NO("الخطوة دي بالمسطرة — وصّل الرأس بنقطة التقاطع.", "This step uses the ruler — join the vertex to the crossing point.");
    const xs = circleCircle(circles[1]!, circles[2]!).filter((p) => p.y < O.y);
    const inside = xs.reduce((best, p) => (best === null || dist(p, O) < dist(best, O) ? p : best), null as Pt | null);
    if (!inside) return NO("قوسا الضلعين مش متقاطعين جوه الزاوية — ارجع وكبّر فتحتهما.", "The two side arcs do not cross inside the angle — go back and widen their opening.");
    const ends = [{ x: ln.x1, y: ln.y1 }, { x: ln.x2, y: ln.y2 }];
    const startsAtO = ends.some((e) => near(e, O, 20));
    const endsAtX = ends.some((e) => near(e, inside, 24));
    if (!startsAtO) return NO("الشعاع لازم يبدأ من رأس الزاوية «و» بالضبط.", "The ray must start exactly at the vertex O.");
    if (!endsAtX) return NO("الشعاع لازم يوصل لنقطة تقاطع القوسين جوه الزاوية — اضغط عليها بالضبط.", "The ray must reach the arcs' crossing point inside the angle — tap it exactly.");
    return OK;
  }

  if (def.id === "equilateral") {
    const [A, B] = def.basePoints as [Pt, Pt];
    const base = dist(A, B);
    if (stepIdx === 0 || stepIdx === 1) {
      if (!c || !centre) return NO("الخطوة دي بالفرجار — ارسم دائرة كاملة.", "This step uses the compass — draw a full circle.");
      const want = stepIdx === 0 ? A : B;
      const other = stepIdx === 0 ? B : A;
      if (!near(centre, want, 16)) return NO(stepIdx === 0 ? "المركز غلط: الدائرة الأولى مركزها «أ»." : "المركز غلط: الدائرة التانية مركزها «ب».", stepIdx === 0 ? "Wrong centre: the first circle is centred at A." : "Wrong centre: the second circle is centred at B.");
      if (Math.abs(c.r - base) > 18) return NO(`نصف القطر غلط (${Math.round(c.r)}): لازم يساوي طول القاعدة «أ ب» بالضبط (${Math.round(base)}) — اضغط الطرف التاني نفسه كنقطة نصف القطر.`, `Wrong radius (${Math.round(c.r)}): it must equal the base AB exactly (${Math.round(base)}) — tap the other end itself as the radius point.`);
      void other;
      return OK;
    }
    // steps 2 & 3: segments from A / B to the upper intersection
    if (!ln) return NO("الخطوة دي بالمسطرة — وصّل الضلع بخط.", "This step uses the ruler — join the side with a line.");
    const xs = circleCircle(circles[0]!, circles[1]!);
    const top = xs.reduce((best, p) => (best === null || p.y < best.y ? p : best), null as Pt | null);
    if (!top) return NO("الدائرتان مش متقاطعتين — راجع أنصاف الأقطار.", "The two circles do not cross — check the radii.");
    const from = stepIdx === 2 ? A : B;
    const ends = [{ x: ln.x1, y: ln.y1 }, { x: ln.x2, y: ln.y2 }];
    if (!ends.some((e) => near(e, from, 20))) return NO(stepIdx === 2 ? "الضلع لازم يبدأ من «أ»." : "الضلع لازم يبدأ من «ب».", stepIdx === 2 ? "The side must start at A." : "The side must start at B.");
    if (!ends.some((e) => near(e, top, 22))) return NO("الضلع لازم يوصل لنقطة تقاطع الدائرتين اللي فوق القاعدة — اضغط عليها بالضبط.", "The side must reach the circles' crossing point above the base — tap it exactly.");
    return OK;
  }

  // perp-from-point
  const M = def.basePoints[0]!;
  const lineY = def.baseLines[0]!.y1;
  if (stepIdx === 0) {
    if (!c || !centre) return NO("الخطوة دي بالفرجار — ارسم قوساً من «م».", "This step uses the compass — draw an arc from M.");
    if (!near(centre, M, 16)) return NO("المركز غلط: القوس مركزه النقطة «م» نفسها.", "Wrong centre: the arc is centred on point M itself.");
    if (c.r <= Math.abs(lineY - M.y)) return NO(`الفتحة صغيرة (${Math.round(c.r)}): بُعد «م» عن المستقيم ${Math.round(Math.abs(lineY - M.y))}، فلازم الفتحة تكون أكبر منه عشان القوس يقطع المستقيم مرتين.`, `The opening is too small (${Math.round(c.r)}): M is ${Math.round(Math.abs(lineY - M.y))} away from the line, so the opening must be bigger than that for the arc to cut the line twice.`);
    return OK;
  }
  if (stepIdx === 1 || stepIdx === 2) {
    if (!c || !centre) return NO("الخطوة دي بالفرجار — ارسم قوساً من نقطة القطع.", "This step uses the compass — draw an arc from a cut point.");
    const arc0 = circles[0]!;
    const cuts = circleSegment(arc0, { x: 40, y: lineY }, { x: 360, y: lineY });
    const left = cuts.reduce((best, p) => (best === null || p.x < best.x ? p : best), null as Pt | null);
    const right = cuts.reduce((best, p) => (best === null || p.x > best.x ? p : best), null as Pt | null);
    const want = stepIdx === 1 ? left : right;
    if (!want || !near(centre, want, 18)) {
      return NO(stepIdx === 1
        ? "المركز غلط: القوس ده مركزه نقطة تقاطع القوس الأول مع المستقيم على الشمال — اضغط عليها بالضبط."
        : "المركز غلط: القوس ده مركزه نقطة تقاطع القوس الأول مع المستقيم على اليمين — اضغط عليها بالضبط.",
      stepIdx === 1
        ? "Wrong centre: this arc is centred on the first arc's left crossing point on the line — tap it exactly."
        : "Wrong centre: this arc is centred on the first arc's right crossing point on the line — tap it exactly.");
    }
    if (left && right && c.r <= dist(left, right) / 2) return NO("الفتحة صغيرة: لازم أكبر من نصف المسافة بين نقطتي القطع، وإلا القوسان مش هيتقاطعوا تحت المستقيم.", "The opening is too small: it must exceed half the gap between the cut points, or the arcs will not cross below the line.");
    if (stepIdx === 2) {
      const prevArc = circles[1];
      if (prevArc && Math.abs(c.r - prevArc.r) > 16) return NO(`الفتحة مختلفة عن قوس نقطة القطع اليسرى (${Math.round(prevArc.r)}): لازم نفس الفتحة بالضبط.`, `Different opening from the left cut point's arc (${Math.round(prevArc.r)}): it must be exactly the same.`);
    }
    return OK;
  }
  // step 3: line M → lower intersection of arcs 2 & 3
  if (!ln) return NO("الخطوة دي بالمسطرة — وصّل «م» بنقطة التقاطع.", "This step uses the ruler — join M to the crossing point.");
  const xs = circleCircle(circles[1]!, circles[2]!).filter((p) => p.y > lineY);
  const below = xs[0] ?? null;
  if (!below) return NO("القوسان مش متقاطعين تحت المستقيم — ارجع وكبّر فتحتهما.", "The arcs do not cross below the line — go back and widen their opening.");
  const ends = [{ x: ln.x1, y: ln.y1 }, { x: ln.x2, y: ln.y2 }];
  if (!ends.some((e) => near(e, M, 20))) return NO("الخط لازم يبدأ من النقطة «م» بالضبط.", "The line must start exactly at point M.");
  if (!ends.some((e) => near(e, below, 24))) return NO("الخط لازم يوصل لنقطة تقاطع القوسين تحت المستقيم — اضغط عليها بالضبط.", "The line must reach the arcs' crossing point below the line — tap it exactly.");
  return OK;
}

// ------------------------------------------------------------------
// Persistence — completed constructions live on the device.
// ------------------------------------------------------------------
const STORE_KEY = "emtehanak.geometry.v1";
function loadDone(): string[] {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed)) return parsed.filter((x): x is string => typeof x === "string");
  } catch { /* private mode */ }
  return [];
}
function saveDone(ids: string[]) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(ids)); } catch { /* private mode */ }
}

let nextId = 1;

// ------------------------------------------------------------------
// Screen
// ------------------------------------------------------------------
export function GeometryDrawingScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [defId, setDefId] = useState<string>(CONSTRUCTIONS[0]!.id);
  const def = CONSTRUCTIONS.find((d) => d.id === defId) ?? CONSTRUCTIONS[0]!;
  const [els, setEls] = useState<El[]>([]);
  const [stepIdx, setStepIdx] = useState(0);
  const [pending, setPending] = useState<Pt | null>(null);
  const [hover, setHover] = useState<Pt | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err" | "info"; text: string } | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [doneIds, setDoneIds] = useState<string[]>(loadDone);

  const finished = stepIdx >= def.steps.length;
  const step = finished ? null : def.steps[stepIdx]!;
  const tool = step?.tool ?? "compass";

  // Snap targets: base points + intersections of drawn circles +
  // crossings of drawn circles with the base figure's lines.
  const snapPoints = useMemo<Pt[]>(() => {
    const pts: Pt[] = [...def.basePoints];
    const circles = els.filter((e): e is CircleEl => e.kind === "circle");
    for (let i = 0; i < circles.length; i++) {
      for (let j = i + 1; j < circles.length; j++) {
        for (const p of circleCircle(circles[i]!, circles[j]!)) {
          if (p.x >= 8 && p.x <= 392 && p.y >= 8 && p.y <= 292) pts.push(p);
        }
      }
      for (const bl of def.baseLines) {
        for (const p of circleSegment(circles[i]!, { x: bl.x1, y: bl.y1 }, { x: bl.x2, y: bl.y2 })) {
          pts.push(p);
        }
      }
    }
    // de-duplicate close points, labelled base points win
    const out: Pt[] = [];
    for (const p of pts) if (!out.some((q) => near(p, q, 6))) out.push(p);
    return out;
  }, [def, els]);

  const snap = (p: Pt): Pt => {
    let best: Pt | null = null;
    let bestD = 22;
    for (const s of snapPoints) {
      const d = dist(p, s);
      if (d < bestD) { bestD = d; best = s; }
    }
    return best ?? p;
  };

  const toBoard = (e: { clientX: number; clientY: number }): Pt | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: ((e.clientX - rect.left) / rect.width) * 400,
      y: ((e.clientY - rect.top) / rect.height) * 300,
    };
  };

  const pickConstruction = (id: string) => {
    setDefId(id);
    setEls([]);
    setStepIdx(0);
    setPending(null);
    setFeedback(null);
    setShowHint(false);
  };

  const resetBoard = () => {
    setEls([]);
    setStepIdx(0);
    setPending(null);
    setFeedback(null);
  };

  const undo = () => {
    setPending(null);
    setFeedback(null);
    setEls((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1]!;
      const next = prev.slice(0, -1);
      if (last.ok) setStepIdx((s) => Math.max(0, s - 1));
      return next;
    });
  };

  const onTap = (raw: Pt) => {
    if (finished) return;
    const p = snap(raw);
    if (!pending) {
      setPending(p);
      setFeedback({
        kind: "info",
        text: tool === "compass"
          ? L(lang, "تمام، اخترت المركز — دلوقتي اضغط نقطة تانية عشان تحدد فتحة الفرجار (نصف القطر).", "Good, centre chosen — now tap a second point to set the compass opening (the radius).")
          : L(lang, "تمام، اخترت أول نقطة — دلوقتي اضغط النقطة التانية عشان المسطرة ترسم الخط بينهم.", "Good, first point chosen — now tap the second point and the ruler will draw the line between them."),
      });
      return;
    }
    const first = pending;
    setPending(null);
    let el: El;
    if (tool === "compass") {
      const r = dist(first, p);
      if (r < 12) {
        setFeedback({ kind: "err", text: L(lang, "نقطة نصف القطر قريبة قوي من المركز — اختر نقطة أبعد.", "The radius point is too close to the centre — pick a point farther away.") });
        return;
      }
      el = { id: nextId++, kind: "circle", cx: first.x, cy: first.y, r, ok: false };
    } else {
      if (dist(first, p) < 12) {
        setFeedback({ kind: "err", text: L(lang, "النقطتان قريبتين قوي من بعض — اختر نقطة تانية أبعد.", "The two points are too close together — pick a second point farther away.") });
        return;
      }
      el = { id: nextId++, kind: "line", x1: first.x, y1: first.y, x2: p.x, y2: p.y, ok: false };
    }
    const verdict = validate(def, stepIdx, el, els);
    if (verdict.ok) {
      setEls((prev) => [...prev, { ...el, ok: true } as El]);
      const nextStep = stepIdx + 1;
      setStepIdx(nextStep);
      if (nextStep >= def.steps.length) {
        setFeedback({ kind: "ok", text: L(lang, "🎉 الإنشاء اكتمل صح! فهمت الفكرة؟ اقرأ «ليه بينفع؟» تحت، وجرّب إنشاءً تانياً.", "🎉 Construction complete and correct! Read “Why it works” below, then try another construction.") });
        if (!doneIds.includes(def.id)) {
          const next = [...doneIds, def.id];
          setDoneIds(next);
          saveDone(next);
        }
      } else {
        setFeedback({ kind: "ok", text: L(lang, "صح! ✅ الخطوة دي مظبوطة — كمّل الخطوة اللي بعدها.", "Correct! ✅ That step is right — carry on with the next step.") });
      }
    } else {
      setEls((prev) => [...prev, el]);
      setFeedback({ kind: "err", text: L(lang, verdict.ar, verdict.en) });
    }
  };

  const hoverSnapped = hover ? snap(hover) : null;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <DraftingCompass className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "رسم هندسي تفاعلي", "Interactive Geometric Drawing")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {/* ---- intro + progress ---- */}
      <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <p className="text-sm leading-relaxed text-ink">
          {L(lang,
            "هنا بترسم زي ما بترسم في كراستك بالضبط — بالفرجار والمسطرة بس، من غير ما تقيس بمسطرة مدرّجة ولا تنقل زوايا بمنقلة. كل خطوة بتتصحح فوراً: لو صح بتتلون أخضر ونكمل، ولو غلط المنصة تقولك الغلط فين بالضبط وتصلحه.",
            "Here you draw exactly as in your notebook — with compass and ruler only, no measuring with a graduated ruler and no protractor. Every step is checked the instant you draw it: right turns green and we move on; wrong and the platform tells you exactly what is off so you can fix it.")}
        </p>
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
          <span className="flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-accent">
            <Trophy className="h-4 w-4" />
            {L(lang, `أنهيت ${doneIds.length} من ${CONSTRUCTIONS.length} إنشاءات`, `${doneIds.length} of ${CONSTRUCTIONS.length} constructions finished`)}
          </span>
        </p>
        <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-surface2" role="progressbar"
          aria-valuenow={doneIds.length} aria-valuemin={0} aria-valuemax={CONSTRUCTIONS.length}
          aria-label={L(lang, "تقدم الإنشاءات الهندسية", "Geometric constructions progress")}>
          <div className="h-full rounded-full transition-all duration-700" style={{ width: `${(doneIds.length / CONSTRUCTIONS.length) * 100}%`, background: "var(--accent)" }} />
        </div>
      </div>

      {/* ---- construction picker ---- */}
      <div className="mb-4 grid grid-cols-2 gap-2" role="group" aria-label={L(lang, "اختر الإنشاء", "Choose the construction")}>
        {CONSTRUCTIONS.map((c) => {
          const active = c.id === defId;
          const isDone = doneIds.includes(c.id);
          return (
            <button key={c.id} type="button" onClick={() => pickConstruction(c.id)} aria-pressed={active}
              className="flex min-h-16 flex-col items-start gap-1 rounded-2xl border p-3 text-start transition active:scale-[0.98]"
              style={active
                ? { background: "var(--accent)", borderColor: "var(--accent)", color: "#fff" }
                : { background: "var(--surface)", borderColor: "var(--border)", color: "var(--text)" }}>
              <span className="flex w-full items-center gap-2">
                <span className="font-display text-lg font-black leading-none" aria-hidden="true">{c.icon}</span>
                {isDone && <Check className="ms-auto h-4 w-4 shrink-0" style={{ color: active ? "#fff" : "var(--good)" }} />}
              </span>
              <span className="text-[13px] font-bold leading-snug">{L(lang, c.titleAr, c.titleEn)}</span>
            </button>
          );
        })}
      </div>

      {/* ---- goal + steps ---- */}
      <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <p className="font-display text-base font-bold leading-snug">{L(lang, def.titleAr, def.titleEn)}</p>
        <p className="mt-1 text-sm leading-relaxed text-dim">{L(lang, def.goalAr, def.goalEn)}</p>
        <ol className="mt-3 flex flex-col gap-2">
          {def.steps.map((s, i) => {
            const state = finished || i < stepIdx ? "done" : i === stepIdx ? "current" : "todo";
            return (
              <li key={i} className="flex items-start gap-2.5 rounded-2xl px-3 py-2.5"
                style={state === "current"
                  ? { background: "var(--accent-soft)", border: "2px solid var(--accent)" }
                  : { background: "var(--bg)", border: "2px solid transparent" }}>
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black"
                  style={state === "done"
                    ? { background: "var(--good)", color: "#fff" }
                    : state === "current"
                      ? { background: "var(--accent)", color: "#fff" }
                      : { background: "var(--surface-2)", color: "var(--dim)" }}>
                  {state === "done" ? <Check className="h-4 w-4" /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5 text-sm font-bold leading-snug">
                    {L(lang, s.titleAr, s.titleEn)}
                    <span className="flex items-center gap-1 rounded-full bg-surface2 px-2 py-0.5 text-[11px] font-bold text-dim">
                      {s.tool === "compass" ? <DraftingCompass className="h-3 w-3" /> : <Ruler className="h-3 w-3" />}
                      {s.tool === "compass" ? L(lang, "فرجار", "Compass") : L(lang, "مسطرة", "Ruler")}
                    </span>
                  </span>
                  {state === "current" && (
                    <span className="mt-1 block text-[13px] leading-relaxed text-ink">
                      {showHint ? L(lang, s.hintAr, s.hintEn) : L(lang, "جرّب بنفسك الأول — ولو احتجت مساعدة اضغط «إظهار التلميح».", "Try it yourself first — if you get stuck, tap “Show hint”.")}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
        {step && (
          <button type="button" onClick={() => setShowHint((v) => !v)} aria-pressed={showHint}
            className="mt-3 flex min-h-10 items-center gap-1.5 rounded-full bg-goldsoft px-3.5 text-[13px] font-bold" style={{ color: "var(--gold)" }}>
            {showHint ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            {showHint ? L(lang, "إخفاء التلميح", "Hide hint") : L(lang, "إظهار التلميح", "Show hint")}
          </button>
        )}
        {finished && (
          <div className="mt-3 rounded-2xl px-3.5 py-3" style={{ background: "var(--good-soft)" }}>
            <p className="flex items-center gap-1.5 text-sm font-black" style={{ color: "var(--good)" }}>
              <Sparkles className="h-4 w-4" /> {L(lang, "أحسنت! الإنشاء مكتمل وصحيح", "Well done! The construction is complete and correct")}
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-ink">
              <strong>{L(lang, "ليه بينفع؟ ", "Why it works: ")}</strong>
              {L(lang, def.steps[def.steps.length - 1]!.whyAr, def.steps[def.steps.length - 1]!.whyEn)}
            </p>
          </div>
        )}
      </div>

      {/* ---- the board ---- */}
      <div className="rounded-3xl border border-line bg-surface p-3 shadow-sm sm:p-4">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-bold"
            style={{ background: "var(--accent-soft)", color: "var(--accent)" }} role="status">
            {tool === "compass" ? <DraftingCompass className="h-4 w-4" /> : <Ruler className="h-4 w-4" />}
            {finished
              ? L(lang, "خلصت — جرّب إنشاءً تانياً", "Done — try another construction")
              : tool === "compass"
                ? L(lang, "الأداة دلوقتي: الفرجار", "Current tool: compass")
                : L(lang, "الأداة دلوقتي: المسطرة", "Current tool: ruler")}
          </span>
          <span className="ms-auto flex gap-1.5">
            <button type="button" onClick={undo} disabled={els.length === 0 && !pending}
              aria-label={L(lang, "تراجع عن آخر رسمة", "Undo the last stroke")}
              className="flex min-h-9 items-center gap-1 rounded-full border border-line bg-bg px-3 text-[13px] font-bold disabled:opacity-40">
              <Undo2 className="h-4 w-4" /> {L(lang, "تراجع", "Undo")}
            </button>
            <button type="button" onClick={resetBoard}
              aria-label={L(lang, "مسح اللوحة والبدء من جديد", "Clear the board and start over")}
              className="flex min-h-9 items-center gap-1 rounded-full border border-line bg-bg px-3 text-[13px] font-bold">
              <RotateCcw className="h-4 w-4" /> {L(lang, "من جديد", "Restart")}
            </button>
          </span>
        </div>

        <div className="relative mx-auto w-full max-w-[430px]">
          <svg ref={svgRef} viewBox="0 0 400 300" className="block w-full touch-none select-none"
            role="img" aria-label={L(lang, "لوحة الرسم الهندسي", "The geometric drawing board")}
            onPointerDown={(e) => { const p = toBoard(e); if (p) onTap(p); }}
            onPointerMove={(e) => { const p = toBoard(e); setHover(p); }}
            onPointerLeave={() => setHover(null)}
            style={{ cursor: "crosshair" }}>
            {/* dotted grid */}
            {Array.from({ length: 19 }, (_, i) => (i + 1) * 20).map((gx) =>
              Array.from({ length: 14 }, (_, j) => (j + 1) * 20).map((gy) => (
                <circle key={`${gx}-${gy}`} cx={gx} cy={gy} r={1.1} fill="var(--border)" opacity={0.7} />
              )),
            )}
            {/* base figure */}
            {def.baseLines.map((bl, i) => (
              <line key={i} x1={bl.x1} y1={bl.y1} x2={bl.x2} y2={bl.y2}
                stroke="var(--text)" strokeWidth={3} strokeLinecap="round" />
            ))}
            {/* drawn elements */}
            {els.map((el) => el.kind === "circle" ? (
              <circle key={el.id} cx={el.cx} cy={el.cy} r={el.r} fill="none"
                stroke={el.ok ? "var(--good)" : "var(--bad)"} strokeWidth={el.ok ? 2.2 : 1.8}
                strokeDasharray={el.ok ? undefined : "6 5"} opacity={el.ok ? 0.9 : 0.75} />
            ) : (
              <line key={el.id} x1={el.x1} y1={el.y1} x2={el.x2} y2={el.y2}
                stroke={el.ok ? "var(--good)" : "var(--bad)"} strokeWidth={el.ok ? 3 : 2}
                strokeDasharray={el.ok ? undefined : "6 5"} strokeLinecap="round" opacity={el.ok ? 0.95 : 0.75} />
            ))}
            {/* live preview */}
            {pending && hoverSnapped && tool === "compass" && dist(pending, hoverSnapped) >= 4 && (
              <circle cx={pending.x} cy={pending.y} r={dist(pending, hoverSnapped)} fill="none"
                stroke="var(--accent)" strokeWidth={1.6} strokeDasharray="4 4" opacity={0.65} />
            )}
            {pending && hoverSnapped && tool === "ruler" && dist(pending, hoverSnapped) >= 4 && (
              <line x1={pending.x} y1={pending.y} x2={hoverSnapped.x} y2={hoverSnapped.y}
                stroke="var(--accent)" strokeWidth={2} strokeDasharray="4 4" opacity={0.65} />
            )}
            {/* snap points */}
            {snapPoints.map((p, i) => {
              const isPending = pending !== null && near(pending, p, 2);
              const isHover = hoverSnapped !== null && near(hoverSnapped, p, 2) && !finished;
              return (
                <g key={i}>
                  <circle cx={p.x} cy={p.y} r={isPending || isHover ? 7 : 4.5}
                    fill={isPending ? "var(--accent)" : isHover ? "var(--accent-soft)" : "var(--surface)"}
                    stroke="var(--accent)" strokeWidth={isPending || isHover ? 2.6 : 1.8} />
                  {p.label && (
                    <text x={p.x} y={p.y - 13} fontSize={15} fontWeight={800} fill="var(--text)"
                      textAnchor="middle" dominantBaseline="middle">{p.label}</text>
                  )}
                </g>
              );
            })}
            {pending && (
              <circle cx={pending.x} cy={pending.y} r={11} fill="none" stroke="var(--accent)" strokeWidth={1.6}>
                <animate attributeName="r" values="8;13;8" dur="1.4s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.9;0.3;0.9" dur="1.4s" repeatCount="indefinite" />
              </circle>
            )}
          </svg>
        </div>

        <p className="mt-2 text-center text-[13px] leading-relaxed text-dim" role="status">
          {finished
            ? L(lang, "الإنشاء اكتمل — اختر إنشاءً تانياً من فوق أو اضغط «من جديد» تعيده.", "The construction is complete — pick another one above, or tap Restart to redo it.")
            : pending
              ? tool === "compass"
                ? L(lang, "المركز متعلّم — اضغط نقطة تانية لتحديد فتحة الفرجار.", "Centre marked — tap a second point to set the compass opening.")
                : L(lang, "أول نقطة متعلّمة — اضغط النقطة التانية لرسم الخط.", "First point marked — tap the second point to draw the line.")
              : tool === "compass"
                ? L(lang, "اضغط نقطة على اللوحة لتكون مركز الفرجار — النقاط المهمة بتلمع وتلتصق بإصبعك.", "Tap a point on the board as the compass centre — key points glow and snap to your finger.")
                : L(lang, "اضغط النقطة الأولى على اللوحة — النقاط المهمة بتلمع وتلتصق بإصبعك.", "Tap the first point on the board — key points glow and snap to your finger.")}
        </p>

        {feedback && (
          <p className="pop-in mt-2 flex items-start gap-2 rounded-2xl px-3.5 py-2.5 text-sm font-semibold leading-relaxed" role="status"
            style={feedback.kind === "ok"
              ? { background: "var(--good-soft)", color: "var(--good)" }
              : feedback.kind === "err"
                ? { background: "var(--bad-soft)", color: "var(--bad)" }
                : { background: "var(--accent-soft)", color: "var(--accent)" }}>
            {feedback.kind === "ok" ? <Check className="mt-0.5 h-4.5 w-4.5 shrink-0" /> : feedback.kind === "err" ? <X className="mt-0.5 h-4.5 w-4.5 shrink-0" /> : <Circle className="mt-0.5 h-4.5 w-4.5 shrink-0" />}
            <span className="text-ink">{feedback.text}</span>
          </p>
        )}
        {feedback?.kind === "err" && els.length > 0 && (
          <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-[13px] font-semibold text-dim">
            <Eraser className="h-4 w-4 shrink-0" />
            {L(lang, "الرسمة الغلط باينة بخط متقطع أحمر — اضغط «تراجع» لمسحها وجرّب تاني.", "The wrong stroke shows as a dashed red line — tap Undo to erase it and try again.")}
          </p>
        )}
      </div>

      {/* ---- why each finished step works (review) ---- */}
      {stepIdx > 0 && (
        <div className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <p className="flex items-center gap-2 font-display text-base font-bold">
            <Lightbulb className="h-5 w-5 text-gold" />
            {L(lang, "ليه خطواتك صح؟", "Why are your steps right?")}
          </p>
          <ul className="mt-2.5 flex flex-col gap-2">
            {def.steps.slice(0, stepIdx).map((s, i) => (
              <li key={i} className="flex items-start gap-2 text-sm leading-relaxed text-ink">
                <Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />
                <span><strong>{L(lang, s.titleAr, s.titleEn)}: </strong>{L(lang, s.whyAr, s.whyEn)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="mt-5 text-center text-xs leading-relaxed text-dim">
        {L(lang,
          "قاعدة الرسم الهندسي من منهج الرياضيات: الإنشاءات بتتعمل بالفرجار والمسطرة غير المدرّجة بس — القياس ممنوع، والدقة بتيجي من تساوي أنصاف الأقطار.",
          "The golden rule from the maths curriculum: constructions use only a compass and an unmarked ruler — measuring is not allowed, and the accuracy comes from equal radii.")}
      </p>
    </main>
  );
}
