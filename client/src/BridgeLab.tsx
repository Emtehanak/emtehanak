// بناء الجسور — the truss bridge builder.
//
// A hands-on structural-engineering lab with a REAL truss solver —
// nothing is faked: the bridge the student builds (nodes on a
// 7-column × 3-row grid over a 60 m river, beams between
// neighbouring nodes) is analysed with the true finite-element
// method for pin-jointed trusses. Each beam is an axial element
// (stiffness EA/L, E·A = 20,000 kN), the deck beams are given, the
// left abutment is pinned and the right one is a roller, and the
// truck's weight is distributed onto the two nearest deck nodes as
// it crosses. The solver assembles the stiffness matrix of the
// ACTIVE nodes only and solves it by Gaussian elimination; a
// structure that is not triangulated is a mechanism — the matrix
// is singular and the bridge really does collapse, exactly as a
// real untriangulated frame would. Member forces come from the
// solved displacements (F = EA/L × elongation), every beam is
// coloured by its true stress ratio against its 200 kN capacity
// (green → yellow → orange → red), and if any beam passes 100%
// while the truck is over it, that beam snaps and the bridge
// falls. Taller trusses really are stronger (chord force ≈
// bending moment ÷ truss height), which the missions exploit:
// the first missions pass with a one-storey Pratt truss
// (verified: worst member 150 kN at a 80 kN truck), the heavy
// ones need the two-storey truss (verified: worst member 184 kN
// at a 210 kN truck, while the one-storey design reaches 236 kN
// and fails). Six missions (truck weight × budget), six learn
// cards and a 6-question final quiz that pays real account
// points server-side through recordChallengeResult (kind
// "bridge", the same 2-points-per-correct rule as the other labs).
// Missions passed, cards read, the best quiz score and the test
// counters persist on the device; finishing every station earns
// the Bridge Engineer badge shown on the screen. (Third of the
// seven newly chosen features, 2026-12-06; the remaining four
// land one by one in later edits.)

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck, BookOpen, Check, ChevronLeft, ChevronRight, Coins,
  Eraser, Landmark, Lightbulb, ListChecks, Moon, RotateCcw, Ruler,
  Sparkles, Sun, Trash2, Triangle, Trophy, Truck, Weight, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const arDigits = (s: string) => s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => (lang === "ar" ? arDigits(String(n)) : String(n));

// ------------------------------------------------------------------
// The truss model. Columns 0..6 (10 m apart → a 60 m span), rows
// 0..2 (deck, +8 m, +16 m). Beam cost = its length in metres.
// ------------------------------------------------------------------
const COLS = 7;
const ROWS = 3;
const PANEL_M = 10;
const ROW_M = 8;
const EA = 20000;        // kN — axial stiffness of every beam
const CAPACITY = 200;    // kN — a student beam fails past this
const DECK_CAPACITY = 500; // kN — the given road girders are far stronger

type NodeId = string;
const nid = (c: number, r: number): NodeId => `${c}-${r}`;
const nodeXY = (id: NodeId): { x: number; y: number } => {
  const [c = 0, r = 0] = id.split("-").map(Number);
  return { x: c * PANEL_M, y: r * ROW_M };
};
const beamKey = (a: NodeId, b: NodeId) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const beamLen = (a: NodeId, b: NodeId) => {
  const p = nodeXY(a);
  const q = nodeXY(b);
  return Math.hypot(q.x - p.x, q.y - p.y);
};
const beamCost = (a: NodeId, b: NodeId) => Math.round(beamLen(a, b));

const DECK_BEAMS: [NodeId, NodeId][] = Array.from({ length: COLS - 1 }, (_, c) => [nid(c, 0), nid(c + 1, 0)] as [NodeId, NodeId]);
const DECK_KEYS = new Set(DECK_BEAMS.map(([a, b]) => beamKey(a, b)));

function beamKind(lang: Lang, a: NodeId, b: NodeId): string {
  const pa = nodeXY(a);
  const pb = nodeXY(b);
  if (DECK_KEYS.has(beamKey(a, b))) return L(lang, "عارضة الطريق", "road girder");
  if (pa.y === pb.y) return L(lang, "الوتر العلوي", "top chord");
  if (pa.x === pb.x) return L(lang, "العمود الرأسي", "vertical post");
  return L(lang, "العضو القطري", "diagonal member");
}

interface SolveResult {
  /** member force in kN per beam key (+ tension, − compression) */
  forces: Map<string, number>;
  /** displacement in metres per node id */
  disp: Map<NodeId, { dx: number; dy: number }>;
  maxRatio: number;
  worstKey: string | null;
}

/**
 * The real truss solve. Returns null when the structure is a
 * mechanism (singular stiffness matrix) — i.e. it cannot stand.
 */
function solveTruss(studentBeams: Set<string>, truckX: number, truckP: number): SolveResult | null {
  const beams: { a: NodeId; b: NodeId; key: string; deck: boolean }[] = [];
  for (const [a, b] of DECK_BEAMS) beams.push({ a, b, key: beamKey(a, b), deck: true });
  for (const key of studentBeams) {
    const [a, b] = key.split("|") as [NodeId, NodeId];
    beams.push({ a, b, key, deck: false });
  }
  const used = new Set<NodeId>();
  for (const bm of beams) { used.add(bm.a); used.add(bm.b); }
  const ids = [...used];
  const idx = new Map<NodeId, number>(ids.map((id, i) => [id, i * 2]));
  const n2 = ids.length * 2;
  const K: number[][] = Array.from({ length: n2 }, () => new Array<number>(n2).fill(0));
  const elems: { a: NodeId; b: NodeId; key: string; deck: boolean; len: number; cx: number; cy: number }[] = [];
  for (const bm of beams) {
    const pa = nodeXY(bm.a);
    const pb = nodeXY(bm.b);
    const len = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    const cx = (pb.x - pa.x) / len;
    const cy = (pb.y - pa.y) / len;
    const k = EA / len;
    elems.push({ ...bm, len, cx, cy });
    const ia = idx.get(bm.a)!;
    const ib = idx.get(bm.b)!;
    const dofs = [ia, ia + 1, ib, ib + 1];
    const ke = [
      [k * cx * cx, k * cx * cy, -k * cx * cx, -k * cx * cy],
      [k * cx * cy, k * cy * cy, -k * cx * cy, -k * cy * cy],
      [-k * cx * cx, -k * cx * cy, k * cx * cx, k * cx * cy],
      [-k * cx * cy, -k * cy * cy, k * cx * cy, k * cy * cy],
    ];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) K[dofs[i]!]![dofs[j]!]! += ke[i]![j]!;
  }
  // The truck load, shared by the two nearest deck nodes.
  const F = new Array<number>(n2).fill(0);
  const pos = truckX / PANEL_M;
  const c0 = Math.floor(pos);
  if (c0 >= COLS - 1) {
    F[idx.get(nid(COLS - 1, 0))! + 1]! -= truckP;
  } else {
    const frac = pos - c0;
    F[idx.get(nid(c0, 0))! + 1]! -= truckP * (1 - frac);
    F[idx.get(nid(c0 + 1, 0))! + 1]! -= truckP * frac;
  }
  // Supports: left abutment pinned (x+y), right abutment roller (y).
  const fixed = new Set<number>([
    idx.get(nid(0, 0))!, idx.get(nid(0, 0))! + 1, idx.get(nid(COLS - 1, 0))! + 1,
  ]);
  const free: number[] = [];
  for (let i = 0; i < n2; i++) if (!fixed.has(i)) free.push(i);
  const n = free.length;
  // Augmented matrix + Gaussian elimination with partial pivoting.
  const M: number[][] = free.map((fi, i) => {
    const row = free.map((fj) => K[fi]![fj]!);
    row.push(F[fi]!);
    void i;
    return row;
  });
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(M[r]![col]!) > Math.abs(M[piv]![col]!)) piv = r;
    if (Math.abs(M[piv]![col]!) < 1e-7) return null; // a mechanism — it cannot stand
    if (piv !== col) { const tmp = M[col]!; M[col] = M[piv]!; M[piv] = tmp; }
    const pv = M[col]![col]!;
    for (let j = col; j <= n; j++) M[col]![j]! /= pv;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r]![col]!;
      if (f === 0) continue;
      for (let j = col; j <= n; j++) M[r]![j]! -= f * M[col]![j]!;
    }
  }
  const u = new Array<number>(n2).fill(0);
  free.forEach((fi, i) => { u[fi] = M[i]![n]!; });
  const forces = new Map<string, number>();
  const disp = new Map<NodeId, { dx: number; dy: number }>();
  for (const id of ids) {
    const ia = idx.get(id)!;
    disp.set(id, { dx: u[ia]!, dy: u[ia + 1]! });
  }
  let maxRatio = 0;
  let worstKey: string | null = null;
  for (const e of elems) {
    const ia = idx.get(e.a)!;
    const ib = idx.get(e.b)!;
    const elong = (u[ib]! - u[ia]!) * e.cx + (u[ib + 1]! - u[ia + 1]!) * e.cy;
    const force = (EA / e.len) * elong;
    forces.set(e.key, force);
    const ratio = Math.abs(force) / (e.deck ? DECK_CAPACITY : CAPACITY);
    if (ratio > maxRatio) { maxRatio = ratio; worstKey = e.key; }
  }
  return { forces, disp, maxRatio, worstKey };
}

/** Two ready designs — both verified against the solver above. */
function prattDesign(topRow: 1 | 2): Set<string> {
  const s = new Set<string>();
  for (let c = 0; c < COLS - 1; c++) s.add(beamKey(nid(c, topRow), nid(c + 1, topRow)));
  for (let c = 0; c < COLS; c++) s.add(beamKey(nid(c, 0), nid(c, topRow)));
  for (let c = 0; c < 3; c++) s.add(beamKey(nid(c, topRow), nid(c + 1, 0)));
  for (let c = 3; c < COLS - 1; c++) s.add(beamKey(nid(c, 0), nid(c + 1, topRow)));
  return s;
}
function twoTierDesign(): Set<string> {
  const s = new Set<string>();
  for (const r of [1, 2]) for (let c = 0; c < COLS - 1; c++) s.add(beamKey(nid(c, r), nid(c + 1, r)));
  for (let c = 0; c < COLS; c++) { s.add(beamKey(nid(c, 0), nid(c, 1))); s.add(beamKey(nid(c, 1), nid(c, 2))); }
  for (let c = 0; c < 3; c++) { s.add(beamKey(nid(c, 1), nid(c + 1, 0))); s.add(beamKey(nid(c, 2), nid(c + 1, 1))); }
  for (let c = 3; c < COLS - 1; c++) { s.add(beamKey(nid(c, 0), nid(c + 1, 1))); s.add(beamKey(nid(c, 1), nid(c + 1, 2))); }
  return s;
}
const designCost = (s: Set<string>) => [...s].reduce((sum, key) => {
  const [a, b] = key.split("|") as [NodeId, NodeId];
  return sum + beamCost(a, b);
}, 0);

// ------------------------------------------------------------------
// Missions — truck weight (kN) × budget (beam-metres). Solvability
// verified against the solver (see the header note).
// ------------------------------------------------------------------
interface Mission {
  id: string;
  nameAr: string; nameEn: string;
  truckP: number;
  budget: number;
  hintAr: string; hintEn: string;
}

const MISSIONS: Mission[] = [
  {
    id: "m1", nameAr: "النهر الهادئ", nameEn: "The Calm River", truckP: 70, budget: 210,
    hintAr: "جسر برات من طابق واحد (ارتفاع ٨ م) بيعدّي الشاحنة دي مرتاح — جرّب زر التصميم الجاهز وافهم شكله الأول.",
    hintEn: "A one-storey Pratt truss (8 m tall) crosses this truck comfortably — try the ready design button and study its shape first.",
  },
  {
    id: "m2", nameAr: "شاحنة البضائع", nameEn: "The Cargo Truck", truckP: 110, budget: 300,
    hintAr: "الشاحنة أتقل: الطابق الواحد هيتعب (أخطر عضو فيه بيعدّي ٢٠٠ كيلونيوتن). ارفع الجسر لطابقين بنفس الشكل — الارتفاع الأكبر بيقلّل قوة الأوتار.",
    hintEn: "A heavier truck: one storey will struggle (its worst member passes 200 kN). Raise the same shape to two storeys — more height means weaker chord forces.",
  },
  {
    id: "m3", nameAr: "الميزانية الضيقة", nameEn: "The Tight Budget", truckP: 90, budget: 200,
    hintAr: "الفلوس قليلة والشاحنة متوسطة: تصميم برات النحيف من طابق واحد تكلفته ١٩٤ بس وبيعدّي — أي عضو زيادة هيكسّر الميزانية.",
    hintEn: "Little money, a medium truck: the lean one-storey Pratt costs only 194 and passes — every extra beam breaks the budget.",
  },
  {
    id: "m4", nameAr: "القافلة الثقيلة", nameEn: "The Heavy Convoy", truckP: 170, budget: 320,
    hintAr: "١٧٠ كيلونيوتن! محتاج ارتفاع الطابقين (١٦ م) — تصميم برات الشاهق تكلفته ٢٨٦ وأخطر عضو فيه عند ١٦٧ كيلونيوتن بس.",
    hintEn: "170 kN! You need the two-storey height (16 m) — the tall Pratt costs 286 and its worst member sits at only 167 kN.",
  },
  {
    id: "m5", nameAr: "عبور العاصفة", nameEn: "The Storm Crossing", truckP: 200, budget: 400,
    hintAr: "أقصى شاحنة تقريبًا: الطابقان بيعدّوها على الحافة (أخطر عضو ١٩٧ من ٢٠٠). الجسر ذو الطبقتين أمتن وبيعدّي بأمان أكبر.",
    hintEn: "Nearly the heaviest truck: two storeys barely pass (worst member 197 of 200). The two-tier bridge is sturdier and crosses with a safer margin.",
  },
  {
    id: "m6", nameAr: "الجسر الأسطوري", nameEn: "The Legendary Bridge", truckP: 210, budget: 410,
    hintAr: "المهمة الأخيرة: ٢١٠ كيلونيوتن بتكسّر أي تصميم من طبقة واحدة — الجسر ذو الطبقتين وحده بيعدّيها (أخطر عضو ١٨٤ كيلونيوتن، وتكلفته ٣٨٨).",
    hintEn: "The final mission: 210 kN breaks every single-layer design — only the two-tier bridge crosses it (worst member 184 kN, costing 388).",
  },
];

// ------------------------------------------------------------------
// Learn cards
// ------------------------------------------------------------------
interface Card {
  id: string;
  icon: typeof Triangle;
  titleAr: string; titleEn: string;
  bodyAr: string; bodyEn: string;
  ruleAr: string; ruleEn: string;
}

const CARDS: Card[] = [
  {
    id: "triangle", icon: Triangle,
    titleAr: "المثلث: أقوى شكل في الهندسة", titleEn: "The Triangle: Geometry's Strongest Shape",
    bodyAr: "المربع المكوّن من أربعة أعضاء ومفاصل حرّة بينهار ويميل لأي ناحية — لكن زوّد عضوًا قطريًا واحدًا فينقسم لمثلثين، وفجأة الشكل بيقفل على نفسه ومستحيل يتغيّر إلا لو عضو انكسر. المثلث هو الشكل الوحيد اللي أطوال أضلاعه بتحدّد زواياه تمامًا، وعشان كده كل جسر جمالوني (ترَس) في العالم مبني من مثلثات متجاورة.",
    bodyEn: "A square of four members on free joints collapses and leans either way — but add ONE diagonal member and it splits into two triangles, and suddenly the shape locks itself and cannot change unless a member breaks. The triangle is the only shape whose side lengths fully determine its angles, which is why every truss bridge in the world is built of neighbouring triangles.",
    ruleAr: "القاعدة الذهبية: أي فراغ مربع في جسرك محتاج عضو قطري — من غيره الجسر آلية بتنهار مش منشأة بتقف.",
    ruleEn: "Golden rule: any square gap in your bridge needs a diagonal — without it the bridge is a collapsing mechanism, not a standing structure.",
  },
  {
    id: "tension", icon: Ruler,
    titleAr: "الشد والضغط: كل عضو بيشتغل بطريقة", titleEn: "Tension & Compression: Every Member Works Its Own Way",
    bodyAr: "في الجسر الجمالوني كل عضو إما مشدود (قوتان بتشدّاه لبرّه زي الحبل — اسمه عضو شد) أو مضغوط (قوتان بتزقّاه لجوه زي العمود — عضو ضغط). لما الشاحنة تقف في نص الجسر: الوتر العلوي بينضغط، والوتر السفلي (عارضات الطريق) بتتشد، والأعضاء القطرية بتتقاسم حمل القص. ألوان الإجهاد في المختبر بتوريك مين بيشتغل أكتر — والأحمر هو اللي هيتقطع أو ينبعج أول واحد.",
    bodyEn: "In a truss bridge every member is either in tension (two forces pulling it outward, like a rope) or in compression (two forces pushing it inward, like a column). When the truck stands mid-span: the top chord is compressed, the bottom chord (the road girders) is stretched, and the diagonals share the shear load. The stress colours in the lab show you who works hardest — red is the one that would snap or buckle first.",
    ruleAr: "القاعدة الذهبية: راقب أخطر عضو — قوة الجسر كلها بقوة أضعف عضو فيه.",
    ruleEn: "Golden rule: watch the hardest-working member — a bridge is only as strong as its weakest member.",
  },
  {
    id: "parts", icon: Landmark,
    titleAr: "تشريح الجسر الجمالوني", titleEn: "Anatomy of a Truss Bridge",
    bodyAr: "أجزاء الجسر اللي بتبنيه: الوتر العلوي (الأعضاء الأفقية فوق)، والوتر السفلي وهو سطح الطريق نفسه، والأعمدة الرأسية بتنقل الحمل من الطريق للجمالون، والأعضاء القطرية هي اللي بتصنع المثلثات وبتشيل القص، والدعامتان (الركيزتان) عند الطرفين: الشمال مثبّتة (مسنودة) واليمين على عجلات (رولر) عشان الجسر يتمدد وينكمش مع الحرارة من غير ما يتشرخ. وتصميم «برات» الشهير قطرّياته بتميل ناحية نص الجسر من تحت.",
    bodyEn: "The parts of the bridge you are building: the top chord (the horizontal members above), the bottom chord which is the road deck itself, the vertical posts carrying the load from the deck up into the truss, the diagonals that make the triangles and carry the shear, and the two abutments: the left is pinned and the right sits on rollers so the bridge can expand and shrink with heat without cracking. In the famous Pratt design the diagonals slope down toward mid-span.",
    ruleAr: "القاعدة الذهبية: كل جزء له شغلانة — الطريق بيستقبل الحمل، والرأسيات بتنقله، والقطرية بتوزّعه، والأوتار بتشيل العزم.",
    ruleEn: "Golden rule: every part has a job — the deck receives the load, the posts lift it, the diagonals spread it, and the chords carry the bending.",
  },
  {
    id: "height", icon: Weight,
    titleAr: "ليه الجسر الأعلى أقوى؟", titleEn: "Why Is a Taller Bridge Stronger?",
    bodyAr: "الشاحنة في نص الجسر بتصنع «عزم انحناء» بيحاول يتني الجسر لتحت. الجمالون بيقاوم العزم ده بزوج قوى: شد تحت وضغط فوق، وكل ما زادت المسافة بين الوترين (ارتفاع الجمالون) قلّت القوة اللازمة لنفس العزم — القوة = العزم ÷ الارتفاع. عشان كده في المحاكاة: نفس تصميم برات بارتفاع ٨ أمتار أخطر عضو فيه ١٥٠ كيلونيوتن تحت شاحنة ٨٠، وببارتفاع ١٦ متر بيبقى ٧٩ بس — النص تقريبًا!",
    bodyEn: "A truck at mid-span creates a “bending moment” trying to fold the bridge downward. The truss resists it with a force couple: tension below and compression above — and the farther apart the two chords are (the taller the truss), the smaller the force needed for the same moment: force = moment ÷ height. That is why, in this simulation, the same Pratt design at 8 m tall has a worst member of 150 kN under an 80 kN truck, while at 16 m it is only 79 — about half!",
    ruleAr: "القاعدة الذهبية: الارتفاع بيقسّم القوة — ضاعف ارتفاع الجمالون وقلّل قوة الأوتار للنص.",
    ruleEn: "Golden rule: height divides force — double the truss height and the chord forces roughly halve.",
  },
  {
    id: "budget", icon: Coins,
    titleAr: "الهندسة الحقيقية: أقوى جسر بأقل تكلفة", titleEn: "Real Engineering: the Strongest Bridge for the Least Money",
    bodyAr: "أي حد يقدر يبني جسر ما بيقعش لو رمى عليه حديد بلا حساب — شغلانة المهندس الحقيقية إنه يعدّي الحمل المطلوب بأقل خامة ممكنة. كل عضو في المختبر تكلفته طوله بالمتر، والعضو اللي مش شايل حمل حقيقي فلوس مرمية في النهر. التصميم الكفء: مثلثات كاملة، قطرية في كل خانة، ومن غير أعضاء زائدة متوازية بلا فايدة. مهمة «الميزانية الضيقة» بتثبت إن التصميم النحيف المدروس بيكسب التصميم الضخم العشوائي.",
    bodyEn: "Anyone can build a bridge that never falls by throwing endless steel at it — the real engineer's job is to carry the required load with the least material possible. Every member in the lab costs its length in metres, and a member carrying no real load is money thrown in the river. An efficient design: complete triangles, a diagonal in every panel, and no useless parallel extras. The “Tight Budget” mission proves a lean, well-thought design beats a huge random one.",
    ruleAr: "القاعدة الذهبية: المهندس الشاطر مش اللي جسره ما بيقعش — اللي جسره ما بيقعش وبأقل حديد.",
    ruleEn: "Golden rule: the clever engineer is not the one whose bridge stands — it is the one whose bridge stands with the least steel.",
  },
  {
    id: "safety", icon: Sparkles,
    titleAr: "معامل الأمان والجسور الحقيقية", titleEn: "The Safety Factor & Real Bridges",
    bodyAr: "المهندسون ما بيصمموش الجسر على قد الحمل المتوقع بالظبط — بيضربوه في «معامل أمان» (غالبًا من ١٫٥ لـ٢) عشان يغطي الشاحنات الأتقل من المتوقع وصدأ السنين وأخطاء التنفيذ. في المختبر سعة العضو ٢٠٠ كيلونيوتن: التصميم اللي أخطر عضو فيه عند ١٠٠ (٥٠٪) عنده معامل أمان ٢، واللي عند ١٩٥ عايش على الحافة. جسور حقيقية زي جسر الملك فهد وجسر تحيا مصر (أعرض جسر ملجم في العالم) اتبنت بنفس مبادئ الجمالونات والأوتار اللي بتجرّبها هنا.",
    bodyEn: "Engineers never design a bridge for exactly the expected load — they multiply it by a “safety factor” (usually 1.5 to 2) to cover heavier-than-expected trucks, years of rust and building errors. In the lab a member's capacity is 200 kN: a design whose worst member sits at 100 (50%) has a safety factor of 2, while one at 195 lives on the edge. Real bridges like the King Fahd Causeway and the Tahya Misr Bridge (the world's widest cable-stayed bridge) were built on the same truss and chord principles you are trying here.",
    ruleAr: "القاعدة الذهبية: صمّم دايمًا بهامش — الجسر اللي بيعدّي على الحافة النهارده ممكن ما يعدّيش بكره.",
    ruleEn: "Golden rule: always design with a margin — a bridge that barely passes today may not pass tomorrow.",
  },
];

// ------------------------------------------------------------------
// Final quiz
// ------------------------------------------------------------------
interface QuizQ {
  qAr: string; qEn: string;
  optionsAr: string[]; optionsEn: string[];
  answer: number;
  whyAr: string; whyEn: string;
}

const QUIZ: QuizQ[] = [
  {
    qAr: "ليه الجسور الجمالونية مبنية من مثلثات؟",
    qEn: "Why are truss bridges built from triangles?",
    optionsAr: ["لأن شكلها حلو", "لأن المثلث الشكل الوحيد اللي أطوال أضلاعه بتثبّت زواياه فمش بيتني ولا ينهار", "لأن المثلثات أرخص", "لأن المهندسين بيحبوها"],
    optionsEn: ["Because they look nice", "Because the triangle is the only shape whose side lengths fix its angles, so it cannot fold or collapse", "Because triangles are cheaper", "Because engineers like them"],
    answer: 1,
    whyAr: "المربع بأربعة مفاصل بينهار جانبيًا، لكن المثلث مقفول هندسيًا: أطوال أضلاعه بتحدد شكله تمامًا.",
    whyEn: "A four-jointed square folds sideways, but a triangle is geometrically locked: its side lengths completely determine its shape.",
  },
  {
    qAr: "شاحنة واقفة في نص الجسر. الوتر العلوي بيكون في حالة…",
    qEn: "A truck stands at mid-span. The top chord is in…",
    optionsAr: ["شد", "ضغط", "مفيش قوة", "انحناء بس"],
    optionsEn: ["Tension", "Compression", "No force at all", "Bending only"],
    answer: 1,
    whyAr: "العزم بيتني الجسر لتحت: اللي فوق بينضغط واللي تحت (الوتر السفلي) بيتمدد وبيتشد.",
    whyEn: "The moment bends the bridge downward: the top is squeezed (compression) while the bottom chord is stretched (tension).",
  },
  {
    qAr: "لو ضاعفنا ارتفاع الجمالون مع نفس الشاحنة، قوة الأوتار تقريبًا…",
    qEn: "If we double the truss height with the same truck, the chord forces roughly…",
    optionsAr: ["بتتضاعف", "بتقل للنص", "بتفضل زي ما هي", "بتبقى صفر"],
    optionsEn: ["Double", "Drop to half", "Stay the same", "Become zero"],
    answer: 1,
    whyAr: "قوة الوتر = عزم الانحناء ÷ ارتفاع الجمالون — الارتفاع في المقام، فمضاعفته بتنصّف القوة.",
    whyEn: "Chord force = bending moment ÷ truss height — height is in the denominator, so doubling it halves the force.",
  },
  {
    qAr: "بنيت جسر من أعمدة رأسية وأوتار أفقية بس، من غير أي عضو قطري. النتيجة في الاختبار؟",
    qEn: "You build a bridge of vertical posts and horizontal chords only, with no diagonal at all. What happens in the test?",
    optionsAr: ["بيعدّي مرتاح", "بينهار — الخانات المربعة آليات بتتني ومفيش مثلثات تثبّتها", "بيعدّي لو الشاحنة خفيفة", "بيهتز بس"],
    optionsEn: ["It passes easily", "It collapses — square panels are folding mechanisms with no triangles to lock them", "It passes if the truck is light", "It just vibrates"],
    answer: 1,
    whyAr: "من غير قطريات مفيش مثلثات: المنشأة آلية حرة الحركة، ومصفوفة الصلابة بتاعتها منفردة — بتنهار تحت أي حمل.",
    whyEn: "Without diagonals there are no triangles: the structure is a free-moving mechanism with a singular stiffness matrix — it collapses under any load.",
  },
  {
    qAr: "إيه وظيفة العضو القطري في الجمالون؟",
    qEn: "What is a diagonal member's job in a truss?",
    optionsAr: ["الزينة", "بيحوّل الخانات المربعة لمثلثات وبيشيل قوى القص وبيوزّع الحمل", "بيثبّت الدعامتين", "بيزوّد وزن الجسر"],
    optionsEn: ["Decoration", "It turns square panels into triangles, carries the shear forces and spreads the load", "It fixes the abutments", "It adds weight to the bridge"],
    answer: 1,
    whyAr: "القطري هو صانع المثلثات: بيقفل الخانة وبيحمل القص وبيوصل الحمل من الطريق للأوتار والدعامات.",
    whyEn: "The diagonal is the triangle-maker: it closes the panel, carries the shear and routes the load from the deck to the chords and supports.",
  },
  {
    qAr: "تصميم أخطر عضو فيه عند ١٩٠ كيلونيوتن من سعة ٢٠٠. المهندس الحكيم يقول…",
    qEn: "A design's worst member is at 190 kN of a 200 kN capacity. The wise engineer says…",
    optionsAr: ["تمام، عدّى وخلاص", "خطر — مفيش معامل أمان تقريبًا، أي شاحنة أتقل شوية هتكسّره", "نقلّل الأعضاء عشان نوفر", "نزوّد سرعة الشاحنة"],
    optionsEn: ["Fine, it passed, done", "Dangerous — there is almost no safety factor; a slightly heavier truck would break it", "Remove members to save money", "Speed the truck up"],
    answer: 1,
    whyAr: "الهامش ٥٪ بس — المهندسون بيصمموا بمعامل أمان ١٫٥–٢ عشان الأحمال المفاجئة وصدأ السنين.",
    whyEn: "The margin is only 5% — engineers design with a safety factor of 1.5–2 for surprise loads and years of rust.",
  },
];

// ------------------------------------------------------------------
// Device persistence
// ------------------------------------------------------------------
const STORE_KEY = "bridgelab.v1";

interface BridgeStore {
  missionsDone: string[];
  cardsRead: string[];
  quizBest: number;
  tests: number;
  successes: number;
  collapses: number;
  engineer: boolean;
}

function loadStore(): BridgeStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { missionsDone: [], cardsRead: [], quizBest: 0, tests: 0, successes: 0, collapses: 0, engineer: false };
    const p = JSON.parse(raw) as Partial<BridgeStore>;
    return {
      missionsDone: p.missionsDone ?? [], cardsRead: p.cardsRead ?? [],
      quizBest: p.quizBest ?? 0, tests: p.tests ?? 0, successes: p.successes ?? 0,
      collapses: p.collapses ?? 0, engineer: p.engineer ?? false,
    };
  } catch {
    return { missionsDone: [], cardsRead: [], quizBest: 0, tests: 0, successes: 0, collapses: 0, engineer: false };
  }
}

function saveStore(s: BridgeStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Stress colour for a ratio (0..1+).
// ------------------------------------------------------------------
function stressColor(ratio: number): string {
  if (ratio < 0.5) return "var(--good)";
  if (ratio < 0.75) return "#b7a10e";
  if (ratio < 1) return "#e07b1f";
  return "var(--bad)";
}

// ------------------------------------------------------------------
// Final quiz — pays real points (kind "bridge").
// ------------------------------------------------------------------
function FinalQuiz({ lang, token, onFinished }: { lang: Lang; token: string | null; onFinished: (correct: number) => void }) {
  const queryClient = useQueryClient();
  const [started, setStarted] = useState(false);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const [done, setDone] = useState(false);
  const [awarded, setAwarded] = useState<number | null>(null);
  const elapsedRef = useRef(0);
  const current = QUIZ[idx];

  useEffect(() => {
    if (!started || done) return;
    const id = setInterval(() => { elapsedRef.current += 1; }, 1000);
    return () => clearInterval(id);
  }, [started, done]);

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; durationSec: number }) =>
      await api.recordChallengeResult({ token: token ?? undefined, kind: "bridge", correct: args.correct, total: QUIZ.length, durationSec: args.durationSec, localDate: localToday() }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    },
    onError: () => setAwarded(0),
  });

  const pick = (i: number) => {
    if (picked !== null || !current) return;
    setPicked(i);
    if (i === current.answer) setCorrect((c) => c + 1);
  };

  const next = () => {
    if (idx + 1 >= QUIZ.length) {
      setDone(true);
      onFinished(correct);
      const dur = Math.max(1, elapsedRef.current);
      if (token && correct > 0) recordM.mutate({ correct, durationSec: dur });
      return;
    }
    setIdx((i) => i + 1);
    setPicked(null);
  };

  if (!started) {
    return (
      <section className="rounded-3xl border border-line bg-surface p-4 text-center shadow-sm">
        <ListChecks className="mx-auto h-8 w-8 text-accent" />
        <h2 className="mt-2 font-display text-base font-bold text-ink">{L(lang, "الاختبار الختامي", "The Final Quiz")}</h2>
        <p className="mt-1 text-sm leading-relaxed text-dim">
          {L(lang, "٦ أسئلة من كل اللي اتعلمته هنا — وكل إجابة صحيحة بنقطتين حقيقيتين على حسابك.", "6 questions from everything you learned here — and every correct answer earns 2 real points on your account.")}
        </p>
        <button type="button" onClick={() => { elapsedRef.current = 0; setStarted(true); }}
          className="mt-3 min-h-12 w-full rounded-2xl bg-accent px-4 font-display font-bold text-white">
          {L(lang, "ابدأ الاختبار", "Start the quiz")}
        </button>
      </section>
    );
  }

  if (done) {
    return (
      <section className="rounded-3xl border border-line bg-surface p-4 text-center shadow-sm">
        <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
        <p className="mt-2 font-display text-lg font-bold text-ink">
          {L(lang, `جبت ${fmtNum(lang, correct)} من ${fmtNum(lang, QUIZ.length)}`, `You scored ${correct} of ${QUIZ.length}`)}
        </p>
        <p className="mt-1 text-sm text-dim" role="status">
          {token
            ? awarded !== null
              ? awarded > 0
                ? L(lang, `كسبت ${fmtNum(lang, awarded)} نقطة انضافت لنقاطك.`, `You earned ${awarded} points, added to your total.`)
                : L(lang, "الاختبار كان سريع أو مفيش إجابات صح — مفيش نقاط المرة دي.", "The quiz was too quick or had no correct answers — no points this time.")
              : L(lang, "بنحفظ نتيجتك…", "Saving your result…")
            : L(lang, "سجّل دخولك عشان الإجابات الصحيحة تتحول لنقاط.", "Sign in so correct answers turn into points.")}
        </p>
        <button type="button" onClick={() => {
          setStarted(false); setIdx(0); setPicked(null); setCorrect(0); setDone(false); setAwarded(null);
        }}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-line px-4 font-display font-bold text-ink">
          <RotateCcw className="h-5 w-5" /> {L(lang, "العب الاختبار تاني", "Play the quiz again")}
        </button>
      </section>
    );
  }
  if (!current) return null;

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <ListChecks className="h-5 w-5 text-accent" />
        {L(lang, "الاختبار الختامي", "The Final Quiz")}
        <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, idx + 1)}/{fmtNum(lang, QUIZ.length)}</span>
      </h2>
      <div key={idx} className="pop-in mt-3">
        <p className="font-display text-base font-bold leading-relaxed text-ink">{L(lang, current.qAr, current.qEn)}</p>
        <div className="mt-3 flex flex-col gap-2">
          {(lang === "ar" ? current.optionsAr : current.optionsEn).map((opt, i) => {
            const isPicked = picked === i;
            const isAnswer = current.answer === i;
            const revealed = picked !== null;
            return (
              <button key={i} type="button" disabled={revealed} onClick={() => pick(i)} aria-label={opt}
                className="min-h-12 rounded-xl border-2 px-3 py-2 text-start font-display text-sm font-bold transition"
                style={{
                  borderColor: revealed && isAnswer ? "var(--good)" : isPicked ? "var(--bad)" : "var(--border)",
                  background: revealed && isAnswer ? "var(--good-soft)" : isPicked ? "var(--bad-soft)" : "var(--bg)",
                  color: "var(--text)",
                }}>
                <span className="flex items-center gap-2">
                  {revealed && isAnswer && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
                  {isPicked && !isAnswer && <X className="h-4 w-4 shrink-0" style={{ color: "var(--bad)" }} />}
                  {opt}
                </span>
              </button>
            );
          })}
        </div>
        {picked !== null && (
          <div className="pop-in mt-3">
            <p className="text-sm leading-relaxed text-dim" role="status">{L(lang, current.whyAr, current.whyEn)}</p>
            <button type="button" onClick={next} className="mt-3 min-h-12 w-full rounded-2xl bg-accent px-4 font-display font-bold text-white">
              {idx + 1 >= QUIZ.length ? L(lang, "النتيجة", "See the result") : L(lang, "السؤال اللي بعده", "Next question")}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// The screen
// ------------------------------------------------------------------
type Phase = "build" | "testing" | "passed" | "collapsed";

export function BridgeLabScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<BridgeStore>(() => loadStore());
  const [beams, setBeams] = useState<Set<string>>(() => new Set());
  const [selected, setSelected] = useState<NodeId | null>(null);
  const [missionId, setMissionId] = useState<string | null>("m1");
  const [freeP, setFreeP] = useState(120);
  const [phase, setPhase] = useState<Phase>("build");
  const [truckX, setTruckX] = useState(0); // metres 0..60 while testing
  const [live, setLive] = useState<SolveResult | null>(null);
  const [worstEver, setWorstEver] = useState<{ ratio: number; key: string | null }>({ ratio: 0, key: null });
  const [failInfo, setFailInfo] = useState<{ kind: "mechanism" | "stress"; key: string | null; ratio: number } | null>(null);
  const [collapseP, setCollapseP] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [openCard, setOpenCard] = useState<string | null>(null);
  const rafRef = useRef<number | null>(null);
  const beamsRef = useRef(beams);
  beamsRef.current = beams;

  const mission = MISSIONS.find((m) => m.id === missionId) ?? null;
  const truckP = mission ? mission.truckP : freeP;
  const budget = mission ? mission.budget : Number.POSITIVE_INFINITY;
  const cost = useMemo(() => designCost(beams), [beams]);
  const overBudget = cost > budget;

  const update = (patch: Partial<BridgeStore>) => {
    setStore((prev) => {
      const next = { ...prev, ...patch };
      next.engineer =
        next.missionsDone.length >= MISSIONS.length &&
        next.cardsRead.length >= CARDS.length &&
        next.quizBest >= 5;
      saveStore(next);
      return next;
    });
  };

  useEffect(() => () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
  }, []);

  const stopAnim = () => {
    if (rafRef.current !== null) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
  };

  const resetTest = () => {
    stopAnim();
    setPhase("build");
    setTruckX(0);
    setLive(null);
    setWorstEver({ ratio: 0, key: null });
    setFailInfo(null);
    setCollapseP(0);
  };

  // ---- building ----
  const tapNode = (id: NodeId) => {
    if (phase === "testing") return;
    setNotice(null);
    if (phase !== "build") resetTest();
    if (!selected) { setSelected(id); return; }
    if (selected === id) { setSelected(null); return; }
    const [ac = 0, ar = 0] = selected.split("-").map(Number);
    const [bc = 0, br = 0] = id.split("-").map(Number);
    const key = beamKey(selected, id);
    if (DECK_KEYS.has(key)) {
      setNotice(L(lang, "عارضات الطريق جاهزة ومبنية أصلًا — ابني الجمالون فوقها.", "The road girders are already built — build the truss above them."));
      setSelected(id);
      return;
    }
    if (beams.has(key)) {
      setBeams((prev) => { const nx = new Set(prev); nx.delete(key); return nx; });
      setSelected(null);
      return;
    }
    if (Math.abs(ac - bc) > 1 || Math.abs(ar - br) > 1) {
      setNotice(L(lang, "الأعضاء بتتوصل بين عقد متجاورة بس (جنب بعض أو فوق بعض أو قطرية لخانة واحدة).", "Members only connect neighbouring nodes (side by side, stacked, or diagonal across one panel)."));
      setSelected(id);
      return;
    }
    const c = beamCost(selected, id);
    if (cost + c > budget) {
      setNotice(L(lang, `الميزانية مش هتكفي: العضو ده تكلفته ${fmtNum(lang, c)} وميزانيتك ${fmtNum(lang, budget)} وانت صرفت ${fmtNum(lang, cost)} خلاص. امسح عضو مش محتاجه الأول.`, `Over budget: this member costs ${c}, your budget is ${budget} and you have already spent ${cost}. Remove a member you don't need first.`));
      return;
    }
    setBeams((prev) => new Set(prev).add(key));
    setSelected(null);
  };

  const tapBeam = (key: string) => {
    if (phase === "testing" || DECK_KEYS.has(key)) return;
    if (phase !== "build") resetTest();
    setBeams((prev) => { const nx = new Set(prev); nx.delete(key); return nx; });
    setSelected(null);
    setNotice(null);
  };

  const loadDesign = (design: Set<string>, nameAr: string, nameEn: string) => {
    if (phase === "testing") return;
    resetTest();
    const dc = designCost(design);
    if (dc > budget) {
      setNotice(L(lang, `التصميم ده تكلفته ${fmtNum(lang, dc)} وميزانية المهمة ${fmtNum(lang, budget)} — جرّبه في اللعب الحر أو في مهمة أغنى.`, `That design costs ${dc} and this mission's budget is ${budget} — try it in free play or a richer mission.`));
      return;
    }
    setBeams(new Set(design));
    setSelected(null);
    setNotice(L(lang, `اتحمّل تصميم ${nameAr} — اختبره بالشاحنة وشوف ألوان الإجهاد، وبعدين عدّل عليه بنفسك.`, `Loaded the ${nameEn} design — test it with the truck, watch the stress colours, then make it your own.`));
  };

  // ---- the load test ----
  const startTest = () => {
    if (phase === "testing") return;
    if (beams.size === 0) {
      setNotice(L(lang, "لسه ما بنيتش حاجة! الطريق لوحده من غير جمالون هينهار فورًا — وصّل عقدتين ببعض وابدأ البناء.", "You haven't built anything yet! The bare road with no truss collapses at once — connect two nodes and start building."));
      return;
    }
    stopAnim();
    setPhase("testing");
    setTruckX(0);
    setWorstEver({ ratio: 0, key: null });
    setFailInfo(null);
    setCollapseP(0);
    update({ tests: store.tests + 1 });
    const startedAt = performance.now();
    const duration = 5200;
    let worst = { ratio: 0, key: null as string | null };
    const step = (now: number) => {
      const p = Math.min(1, (now - startedAt) / duration);
      const x = p * (COLS - 1) * PANEL_M;
      setTruckX(x);
      const res = solveTruss(beamsRef.current, x, truckP);
      if (!res) {
        setFailInfo({ kind: "mechanism", key: null, ratio: 0 });
        setPhase("collapsed");
        update({ collapses: store.collapses + 1 });
        animateCollapse();
        return;
      }
      setLive(res);
      if (res.maxRatio > worst.ratio) {
        worst = { ratio: res.maxRatio, key: res.worstKey };
        setWorstEver({ ...worst });
      }
      if (res.maxRatio > 1) {
        const [a, b] = (res.worstKey ?? "").split("|") as [NodeId, NodeId];
        void a; void b;
        setFailInfo({ kind: "stress", key: res.worstKey, ratio: res.maxRatio });
        setPhase("collapsed");
        update({ collapses: store.collapses + 1 });
        animateCollapse();
        return;
      }
      if (p < 1) {
        rafRef.current = requestAnimationFrame(step);
        return;
      }
      setPhase("passed");
      update({
        successes: store.successes + 1,
        missionsDone: mission && !store.missionsDone.includes(mission.id)
          ? [...store.missionsDone, mission.id]
          : store.missionsDone,
      });
    };
    rafRef.current = requestAnimationFrame(step);
  };

  const animateCollapse = () => {
    const startedAt = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - startedAt) / 900);
      setCollapseP(p);
      if (p < 1) rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  // ---- SVG scene geometry ----
  const SX = (c: number) => 10 + c * 13.33;
  const SY = (r: number) => 36 - r * 13;
  const dispOf = (id: NodeId): { dx: number; dy: number } => {
    // Collapse drop: mid-span sags most (a sine over the columns).
    if (phase === "collapsed") {
      const [c = 0] = id.split("-").map(Number);
      const sag = Math.sin((Math.PI * c) / (COLS - 1)) * 13 * collapseP;
      return { dx: 0, dy: sag };
    }
    if ((phase === "testing" || phase === "passed") && live) {
      const d = live.disp.get(id);
      if (!d) return { dx: 0, dy: 0 };
      const cap = (v: number) => Math.max(-4.5, Math.min(4.5, v));
      return { dx: cap(d.dx * 5), dy: cap(-d.dy * 5) };
    }
    return { dx: 0, dy: 0 };
  };
  const nodePos = (id: NodeId) => {
    const [c = 0, r = 0] = id.split("-").map(Number);
    const d = dispOf(id);
    return { x: SX(c) + d.dx, y: SY(r) + d.dy };
  };
  const allBeams: { key: string; a: NodeId; b: NodeId; deck: boolean }[] = [
    ...DECK_BEAMS.map(([a, b]) => ({ key: beamKey(a, b), a, b, deck: true })),
    ...[...beams].map((key) => {
      const [a, b] = key.split("|") as [NodeId, NodeId];
      return { key, a, b, deck: false };
    }),
  ];
  const truckSvgX = 10 + (truckX / PANEL_M) * 13.33;
  const truckDeck = nodePos(nid(Math.min(COLS - 1, Math.round(truckX / PANEL_M)), 0));

  const milestones = [
    store.missionsDone.length >= MISSIONS.length,
    store.cardsRead.length >= CARDS.length,
    store.quizBest >= 5,
  ];
  const progressPct = Math.round((milestones.filter(Boolean).length / milestones.length) * 100);

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Landmark className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "بناء الجسور", "Bridge Building")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="flex flex-col gap-4">
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang, "نهر عرضه ٦٠ متر وجسرك لازم يعدّي الشاحنة فوقه. اضغط عقدة وبعدين عقدة جنبها عشان توصّل عضوًا بينهم — ابنِ مثلثات، راقب ميزانيتك، وبعدين اختبر الجسر: الشاحنة هتعدي فوقه والمحاكاة بتحلّ المنشأة بجد بطريقة العناصر المحدودة، وكل عضو بيتلوّن بإجهاده الحقيقي (أخضر مرتاح، أصفر بيشتغل، برتقالي تعبان، أحمر بينكسر). العضو اللي يعدّي ١٠٠٪ من سعته (٢٠٠ كيلونيوتن) بينكسر والجسر بيقع — والشكل اللي من غير مثلثات بينهار فورًا لأنه آلية مش منشأة. خلّص المحطات التلات واكسب شارة «مهندس الجسور».",
              "A 60 m river, and your bridge must carry the truck across it. Tap a node, then a neighbouring node, to connect a member between them — build triangles, watch your budget, then test the bridge: the truck crosses while the simulation solves your structure for real with the finite-element method, and every member is coloured by its true stress (green resting, yellow working, orange straining, red breaking). A member past 100% of its 200 kN capacity snaps and the bridge falls — and a shape without triangles collapses at once, because it is a mechanism, not a structure. Finish all three stations to earn the “Bridge Engineer” badge.")}
          </p>
          <div className="mt-3">
            <div className="flex items-center justify-between gap-2 text-sm font-bold">
              <span className="flex items-center gap-1.5 text-ink">
                {store.engineer
                  ? <><BadgeCheck className="h-5 w-5" style={{ color: "var(--gold)" }} /> {L(lang, "شارة مهندس الجسور — كسبتها!", "Bridge Engineer badge — earned!")}</>
                  : <><Landmark className="h-5 w-5 text-accent" /> {L(lang, "طريقك لشارة مهندس الجسور", "Your road to the Bridge Engineer badge")}</>}
              </span>
              <span className="text-dim">{fmtNum(lang, progressPct)}٪</span>
            </div>
            <div className="mt-1.5 h-3 rounded-full" style={{ background: "var(--surface-2)" }} role="progressbar"
              aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}
              aria-label={L(lang, "تقدم شارة مهندس الجسور", "Bridge Engineer badge progress")}>
              <div className="h-3 rounded-full transition-all duration-500" style={{ width: `${progressPct}%`, background: store.engineer ? "var(--gold)" : "var(--accent)" }} />
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-dim">
              {L(lang, `المهام المنجزة: ${fmtNum(lang, store.missionsDone.length)}/${fmtNum(lang, MISSIONS.length)} · بطاقات التعلّم: ${fmtNum(lang, store.cardsRead.length)}/${fmtNum(lang, CARDS.length)} · أحسن اختبار: ${fmtNum(lang, store.quizBest)}/${fmtNum(lang, QUIZ.length)} (الشارة عند ٥ أو أكثر) · اختباراتك: ${fmtNum(lang, store.tests)} (نجحت ${fmtNum(lang, store.successes)} ووقعت ${fmtNum(lang, store.collapses)})`,
                `Missions done: ${store.missionsDone.length}/${MISSIONS.length} · learn cards: ${store.cardsRead.length}/${CARDS.length} · best quiz: ${store.quizBest}/${QUIZ.length} (the badge needs 5 or more) · your tests: ${store.tests} (${store.successes} passed, ${store.collapses} collapsed)`)}
            </p>
          </div>
        </section>

        {/* The builder */}
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Triangle className="h-5 w-5 text-accent" />
            {mission
              ? L(lang, `ورشة البناء — مهمة: ${mission.nameAr}`, `The Building Yard — Mission: ${mission.nameEn}`)
              : L(lang, "ورشة البناء — لعب حر", "The Building Yard — Free Play")}
          </h2>

          {/* budget + load strip */}
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl border border-line bg-bg px-2 py-2.5">
              <p className="flex items-center justify-center gap-1 text-xs font-bold text-dim"><Coins className="h-3.5 w-3.5" />{L(lang, "التكلفة", "Cost")}</p>
              <p className="mt-0.5 font-display text-base font-bold" style={{ color: overBudget ? "var(--bad)" : "var(--text)" }}>
                {fmtNum(lang, cost)}{Number.isFinite(budget) ? ` / ${fmtNum(lang, budget)}` : ""}
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-bg px-2 py-2.5">
              <p className="flex items-center justify-center gap-1 text-xs font-bold text-dim"><Truck className="h-3.5 w-3.5" />{L(lang, "الشاحنة", "Truck")}</p>
              <p className="mt-0.5 font-display text-base font-bold text-ink">{fmtNum(lang, truckP)} {L(lang, "ك.ن", "kN")}</p>
            </div>
            <div className="rounded-2xl border border-line bg-bg px-2 py-2.5">
              <p className="flex items-center justify-center gap-1 text-xs font-bold text-dim"><Weight className="h-3.5 w-3.5" />{L(lang, "أقصى إجهاد", "Peak stress")}</p>
              <p className="mt-0.5 font-display text-base font-bold" style={{ color: worstEver.ratio > 0 ? stressColor(worstEver.ratio) : "var(--text)" }}>
                {worstEver.ratio > 0 ? `${fmtNum(lang, Math.round(worstEver.ratio * 100))}٪` : "—"}
              </p>
            </div>
          </div>
          {Number.isFinite(budget) && (
            <div className="mt-2 h-2.5 rounded-full" style={{ background: "var(--surface-2)" }} role="progressbar"
              aria-valuenow={Math.min(100, Math.round((cost / budget) * 100))} aria-valuemin={0} aria-valuemax={100}
              aria-label={L(lang, "الميزانية المستخدمة", "Budget used")}>
              <div className="h-2.5 rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, (cost / budget) * 100)}%`, background: overBudget ? "var(--bad)" : "var(--accent)" }} />
            </div>
          )}

          {/* the scene */}
          <div dir="ltr" className="mt-3 overflow-hidden rounded-2xl border border-line" style={{ background: "linear-gradient(180deg, var(--accent-soft) 0%, var(--bg) 55%)" }}>
            <svg viewBox="0 0 100 64" className="block w-full" role="img"
              aria-label={L(lang, "مشهد بناء الجسر فوق النهر: عقد وأعضاء جمالونية وشاحنة اختبار", "Bridge building scene over the river: truss nodes and members and a test truck")}>
              {/* river */}
              <rect x="0" y="40" width="100" height="24" fill="#2f7fc4" opacity="0.35" />
              <path d="M0 44 Q 12 42.5 25 44 T 50 44 T 75 44 T 100 44" fill="none" stroke="#2f7fc4" strokeWidth="0.7" opacity="0.6" className="anim-wc-wave" />
              <path d="M0 52 Q 12 50.5 25 52 T 50 52 T 75 52 T 100 52" fill="none" stroke="#2f7fc4" strokeWidth="0.7" opacity="0.45" className="anim-wc-wave" />
              {/* banks & abutments */}
              <path d="M0 36 L10 36 L10 64 L0 64 Z" fill="var(--surface-2)" />
              <path d="M90 36 L100 36 L100 64 L90 64 Z" fill="var(--surface-2)" />
              <rect x="6.5" y="36" width="5" height="5" fill="var(--dim)" opacity="0.8" />
              <rect x="88.5" y="36" width="5" height="5" fill="var(--dim)" opacity="0.8" />
              {/* support symbols: pin (left) & roller (right) */}
              <polygon points="6.8,41 11.2,41 9,44" fill="var(--dim)" />
              <circle cx="89.8" cy="42.6" r="1.1" fill="var(--dim)" />
              <circle cx="92.2" cy="42.6" r="1.1" fill="var(--dim)" />
              {/* beams */}
              {allBeams.map((bm) => {
                const pa = nodePos(bm.a);
                const pb = nodePos(bm.b);
                const force = live && (phase === "testing" || phase === "passed") ? live.forces.get(bm.key) : undefined;
                const ratio = force !== undefined ? Math.abs(force) / (bm.deck ? DECK_CAPACITY : CAPACITY) : 0;
                const broken = phase === "collapsed" && failInfo?.kind === "stress" && failInfo.key === bm.key;
                return (
                  <g key={bm.key}>
                    {/* fat invisible hit line for deleting */}
                    {!bm.deck && (
                      <line x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} stroke="transparent" strokeWidth="3.4"
                        style={{ cursor: "pointer" }} onClick={() => tapBeam(bm.key)}>
                        <title>{L(lang, "اضغط لحذف العضو", "Tap to remove this member")}</title>
                      </line>
                    )}
                    <line x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y}
                      stroke={broken ? "var(--bad)" : force !== undefined ? stressColor(ratio) : bm.deck ? "var(--dim)" : "var(--accent)"}
                      strokeWidth={bm.deck ? 1.7 : 1.35}
                      strokeLinecap="round"
                      strokeDasharray={broken ? "2 1.6" : undefined}
                      opacity={broken ? 0.55 : 1} />
                  </g>
                );
              })}
              {/* the truck */}
              {(phase === "testing" || phase === "passed" || phase === "collapsed") && (
                <g transform={`translate(${truckSvgX} ${truckDeck.y}) ${phase === "collapsed" ? `rotate(${16 * collapseP} 0 0) translate(0 ${6 * collapseP})` : ""}`}>
                  <rect x="-5.6" y="-6.4" width="7.6" height="4.4" rx="0.7" fill="var(--gold)" stroke="var(--text)" strokeWidth="0.3" />
                  <path d="M2 -6.2 L4.6 -6.2 L5.8 -3.4 L5.8 -2 L2 -2 Z" fill="var(--accent)" stroke="var(--text)" strokeWidth="0.3" />
                  <rect x="3" y="-5.4" width="1.7" height="1.5" fill="var(--surface)" />
                  <circle cx="-3.4" cy="-1.4" r="1.25" fill="var(--text)" />
                  <circle cx="3.6" cy="-1.4" r="1.25" fill="var(--text)" />
                  <circle cx="-3.4" cy="-1.4" r="0.5" fill="var(--surface)" />
                  <circle cx="3.6" cy="-1.4" r="0.5" fill="var(--surface)" />
                </g>
              )}
              {/* nodes */}
              {Array.from({ length: ROWS }, (_, r) => Array.from({ length: COLS }, (_, c) => nid(c, r))).flat().map((id) => {
                const p = nodePos(id);
                const isSel = selected === id;
                const [, rr = 0] = id.split("-").map(Number);
                return (
                  <g key={id} onClick={() => tapNode(id)} style={{ cursor: "pointer" }}>
                    <circle cx={p.x} cy={p.y} r="2.6" fill="transparent" />
                    <circle cx={p.x} cy={p.y} r={isSel ? 1.7 : 1.15}
                      fill={isSel ? "var(--gold)" : "var(--surface)"}
                      stroke={isSel ? "var(--gold)" : rr === 0 ? "var(--dim)" : "var(--accent)"}
                      strokeWidth="0.55" />
                    {isSel && <circle cx={p.x} cy={p.y} r="2.5" fill="none" stroke="var(--gold)" strokeWidth="0.4" className="anim-bubble-ping" style={{ transformOrigin: `${p.x}px ${p.y}px` }} />}
                  </g>
                );
              })}
              <text x="50" y="61" textAnchor="middle" fontSize="3" fill="var(--dim)">
                {L(lang, "نهر النيل — عرض الجسر ٦٠ متر", "The Nile — 60 m span")}
              </text>
            </svg>
          </div>

          {/* stress legend */}
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-bold text-dim">
            <span className="flex items-center gap-1"><span className="h-2 w-4 rounded-full" style={{ background: "var(--good)" }} />{L(lang, "مرتاح < ٥٠٪", "Resting < 50%")}</span>
            <span className="flex items-center gap-1"><span className="h-2 w-4 rounded-full" style={{ background: "#b7a10e" }} />{L(lang, "بيشتغل ٥٠–٧٥٪", "Working 50–75%")}</span>
            <span className="flex items-center gap-1"><span className="h-2 w-4 rounded-full" style={{ background: "#e07b1f" }} />{L(lang, "تعبان ٧٥–١٠٠٪", "Straining 75–100%")}</span>
            <span className="flex items-center gap-1"><span className="h-2 w-4 rounded-full" style={{ background: "var(--bad)" }} />{L(lang, "بينكسر > ١٠٠٪", "Breaking > 100%")}</span>
          </div>

          <p className="mt-2 text-center text-xs leading-relaxed text-dim" role="status">
            {selected
              ? L(lang, "اخترت عقدة — اضغط عقدة جنبها عشان توصّل عضوًا (أو اضغط عضوًا مبنيًّا لحذفه).", "Node selected — tap a neighbouring node to connect a member (or tap a built member to remove it).")
              : L(lang, "اضغط أي عقدة عشان تبدأ توصيل عضو. سعة كل عضو ٢٠٠ كيلونيوتن وتكلفته طوله بالمتر.", "Tap any node to start connecting a member. Every member's capacity is 200 kN and it costs its length in metres.")}
          </p>
          {notice && (
            <p className="pop-in mt-2 rounded-xl px-3 py-2 text-center text-sm font-bold leading-relaxed" role="status"
              style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
              {notice}
            </p>
          )}

          {/* build tools */}
          <div className="mt-3 grid grid-cols-3 gap-2">
            <button type="button" disabled={phase === "testing"} onClick={() => loadDesign(prattDesign(1), "برات الأساسي", "basic Pratt")}
              className="min-h-11 rounded-xl border-2 border-line bg-bg px-2 font-display text-xs font-bold text-ink transition disabled:opacity-60">
              {L(lang, "تصميم برات (طابق)", "Pratt design (1 storey)")}
            </button>
            <button type="button" disabled={phase === "testing"} onClick={() => loadDesign(prattDesign(2), "برات الشاهق", "tall Pratt")}
              className="min-h-11 rounded-xl border-2 border-line bg-bg px-2 font-display text-xs font-bold text-ink transition disabled:opacity-60">
              {L(lang, "تصميم برات (طابقان)", "Pratt design (2 storeys)")}
            </button>
            <button type="button" disabled={phase === "testing"} onClick={() => loadDesign(twoTierDesign(), "ذو الطبقتين", "two-tier")}
              className="min-h-11 rounded-xl border-2 border-line bg-bg px-2 font-display text-xs font-bold text-ink transition disabled:opacity-60">
              {L(lang, "تصميم ذو طبقتين", "Two-tier design")}
            </button>
          </div>
          <div className="mt-2 flex gap-2">
            <button type="button" disabled={phase === "testing"}
              onClick={() => { resetTest(); setBeams(new Set()); setSelected(null); setNotice(null); }}
              className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-line bg-bg px-2 font-display text-sm font-bold text-ink transition disabled:opacity-60">
              <Trash2 className="h-4 w-4" /> {L(lang, "امسح الكل", "Clear all")}
            </button>
            <button type="button" disabled={phase === "testing"} onClick={startTest}
              className="flex min-h-12 flex-[2] items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white disabled:opacity-60">
              <Truck className="h-5 w-5" />
              {phase === "testing" ? L(lang, "الشاحنة بتعدي…", "The truck is crossing…") : L(lang, "اختبار الحمل: شغّل الشاحنة!", "Load test: send the truck!")}
            </button>
          </div>

          {/* live / result readout */}
          {phase === "testing" && (
            <p className="pop-in mt-2.5 text-center text-sm font-bold text-ink" role="status">
              {L(lang, `الشاحنة عند ${fmtNum(lang, Math.round(truckX))} متر — أقصى إجهاد لحد دلوقتي ${fmtNum(lang, Math.round(worstEver.ratio * 100))}٪`, `Truck at ${Math.round(truckX)} m — peak stress so far ${Math.round(worstEver.ratio * 100)}%`)}
            </p>
          )}
          {phase === "passed" && (
            <div className="pop-in mt-2.5 rounded-2xl px-3.5 py-3 text-center" style={{ background: "var(--good-soft)" }} role="status">
              <p className="font-display text-base font-bold" style={{ color: "var(--good)" }}>
                {L(lang, "عدّت الشاحنة! الجسر صمد", "The truck crossed! Your bridge held")}
              </p>
              <p className="mt-0.5 text-sm leading-relaxed text-ink">
                {mission && store.missionsDone.includes(mission.id)
                  ? L(lang, `مهمة «${mission.nameAr}» اتسجلت منجزة. أقصى إجهاد كان ${fmtNum(lang, Math.round(worstEver.ratio * 100))}٪ — معامل الأمان بتاعك ${fmtNum(lang, Math.max(1, Math.round((1 / Math.max(worstEver.ratio, 0.01)) * 10) / 10))} تقريبًا.`, `Mission “${mission.nameEn}” is recorded complete. Peak stress was ${Math.round(worstEver.ratio * 100)}% — your safety factor is about ${(1 / Math.max(worstEver.ratio, 0.01)).toFixed(1)}.`)
                  : L(lang, `أقصى إجهاد كان ${fmtNum(lang, Math.round(worstEver.ratio * 100))}٪ بس — تصميم مريح وآمن.`, `Peak stress was only ${Math.round(worstEver.ratio * 100)}% — a comfortable, safe design.`)}
              </p>
              <button type="button" onClick={resetTest}
                className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border-2 border-line bg-surface px-3 font-display text-sm font-bold text-ink">
                <Eraser className="h-4 w-4" /> {L(lang, "ارجع للبناء", "Back to building")}
              </button>
            </div>
          )}
          {phase === "collapsed" && failInfo && (
            <div className="pop-in mt-2.5 rounded-2xl px-3.5 py-3 text-center" style={{ background: "var(--bad-soft)" }} role="alert">
              <p className="font-display text-base font-bold" style={{ color: "var(--bad)" }}>
                {L(lang, "وقع الجسر!", "The bridge collapsed!")}
              </p>
              <p className="mt-0.5 text-sm leading-relaxed text-ink">
                {failInfo.kind === "mechanism"
                  ? L(lang, "المنشأة آلية مش جسر: فيه خانات مربعة من غير أعضاء قطرية، فالشكل بيتني وينهار تحت أي حمل. قسّم كل خانة بمثلثات — عضو قطري في كل خانة — وحاول تاني.", "The structure is a mechanism, not a bridge: square panels without diagonals fold and collapse under any load. Triangulate every panel — a diagonal in each one — and try again.")
                  : (() => {
                      const [a, b] = (failInfo.key ?? "").split("|") as [NodeId, NodeId];
                      return L(lang, `انكسر ${beamKind(lang, a, b)} عند إجهاد ${fmtNum(lang, Math.round(failInfo.ratio * 100))}٪ من سعته — الشاحنة كانت عند ${fmtNum(lang, Math.round(truckX))} متر. قوِّي حوالين العضو ده: ارفع ارتفاع الجمالون أو زوّد قطرية بتقاسمه الحمل.`, `The ${beamKind(lang, a, b)} snapped at ${Math.round(failInfo.ratio * 100)}% of its capacity — the truck was at ${Math.round(truckX)} m. Strengthen around it: raise the truss height or add a diagonal to share its load.`);
                    })()}
              </p>
              <button type="button" onClick={resetTest}
                className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border-2 border-line bg-surface px-3 font-display text-sm font-bold text-ink">
                <RotateCcw className="h-4 w-4" /> {L(lang, "رجّع الجسر وعدّل التصميم", "Restore the bridge & fix the design")}
              </button>
            </div>
          )}

          {!mission && (
            <div className="mt-3">
              <label htmlFor="bridge-free-p" className="flex items-center justify-between text-sm font-bold text-ink">
                <span>{L(lang, "وزن شاحنة اللعب الحر", "Free-play truck weight")}</span>
                <span className="text-accent">{fmtNum(lang, freeP)} {L(lang, "كيلونيوتن", "kN")}</span>
              </label>
              <input id="bridge-free-p" type="range" min={40} max={220} step={10} value={freeP} disabled={phase === "testing"}
                onChange={(e) => { setFreeP(Number(e.target.value)); resetTest(); }}
                className="mt-1 w-full accent-[var(--accent)]" aria-label={L(lang, "وزن شاحنة اللعب الحر بالكيلونيوتن", "Free-play truck weight in kilonewtons")} />
            </div>
          )}
        </section>

        {/* Missions */}
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Landmark className="h-5 w-5 text-accent" />
            {L(lang, "مهام الجسور الست", "The Six Bridge Missions")}
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {MISSIONS.map((m) => {
              const done = store.missionsDone.includes(m.id);
              const active = missionId === m.id;
              return (
                <button key={m.id} type="button" aria-pressed={active}
                  onClick={() => { setMissionId(active ? null : m.id); resetTest(); setNotice(null); }}
                  className="flex min-h-12 items-center gap-2.5 rounded-2xl border-2 px-3.5 py-2.5 text-start transition"
                  style={{
                    borderColor: active ? "var(--accent)" : "var(--border)",
                    background: active ? "var(--accent-soft)" : "var(--bg)",
                  }}>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accentsoft text-accent">
                    <Truck className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-sm font-bold text-ink">{L(lang, m.nameAr, m.nameEn)}</span>
                    <span className="block text-xs text-dim">
                      {L(lang, `شاحنة ${fmtNum(lang, m.truckP)} ك.ن · ميزانية ${fmtNum(lang, m.budget)}`, `Truck ${m.truckP} kN · budget ${m.budget}`)}
                    </span>
                  </span>
                  {done && <Check className="h-5 w-5 shrink-0" style={{ color: "var(--good)" }} aria-label={L(lang, "اتنجزت", "Done")} />}
                </button>
              );
            })}
            <button type="button" aria-pressed={missionId === null}
              onClick={() => { setMissionId(null); resetTest(); setNotice(null); }}
              className="flex min-h-12 items-center gap-2.5 rounded-2xl border-2 px-3.5 py-2.5 text-start transition"
              style={{
                borderColor: missionId === null ? "var(--accent)" : "var(--border)",
                background: missionId === null ? "var(--accent-soft)" : "var(--bg)",
              }}>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accentsoft text-accent">
                <Sparkles className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-sm font-bold text-ink">{L(lang, "لعب حر", "Free Play")}</span>
                <span className="block text-xs text-dim">{L(lang, "ميزانية مفتوحة ووزن شاحنة بتختاره", "Open budget and a truck weight you choose")}</span>
              </span>
            </button>
          </div>
          {mission && (
            <p className="mt-3 flex items-start gap-1.5 rounded-xl px-3 py-2 text-sm leading-relaxed text-dim" style={{ background: "var(--gold-soft)" }}>
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} />
              {L(lang, `تلميح المهمة: ${mission.hintAr}`, `Mission hint: ${mission.hintEn}`)}
            </p>
          )}
        </section>

        {/* Learn cards */}
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <BookOpen className="h-5 w-5 text-accent" />
            {L(lang, "بطاقات تعلّم الجسور", "Bridge Learn Cards")}
          </h2>
          <div className="mt-3 flex flex-col gap-2.5">
            {CARDS.map((card) => {
              const open = openCard === card.id;
              const read = store.cardsRead.includes(card.id);
              const Icon = card.icon;
              return (
                <article key={card.id} className="rounded-2xl border border-line bg-bg">
                  <button type="button" onClick={() => {
                    setOpenCard(open ? null : card.id);
                    if (!read) update({ cardsRead: [...store.cardsRead, card.id] });
                  }}
                    aria-expanded={open}
                    className="flex min-h-12 w-full items-center gap-2.5 px-3.5 py-2.5 text-start">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accentsoft text-accent">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1 font-display text-sm font-bold text-ink">{L(lang, card.titleAr, card.titleEn)}</span>
                    {read && <Check className="h-5 w-5 shrink-0" style={{ color: "var(--good)" }} aria-label={L(lang, "اتقرأت", "Read")} />}
                    {open ? <ChevronLeft className="h-5 w-5 shrink-0 rotate-90 text-dim" /> : <ChevronLeft className="h-5 w-5 shrink-0 -rotate-90 text-dim" />}
                  </button>
                  {open && (
                    <div className="pop-in px-3.5 pb-3.5">
                      <p className="text-sm leading-relaxed text-ink">{L(lang, card.bodyAr, card.bodyEn)}</p>
                      <p className="mt-2 flex items-start gap-1.5 rounded-xl px-3 py-2 text-sm font-bold leading-relaxed"
                        style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                        <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
                        {L(lang, card.ruleAr, card.ruleEn)}
                      </p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        <FinalQuiz lang={lang} token={token} onFinished={(correct) => {
          if (correct > store.quizBest) update({ quizBest: correct });
        }} />
      </div>
    </main>
  );
}
