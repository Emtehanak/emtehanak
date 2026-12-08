// Pure model for the forensic-science lab (مختبر الطب الشرعي).
// (Batch queue #5 of 14, 2026-12-07; built and tested individually,
// held for the batch publish with the rest of the queue.)
//
// Everything here is deterministic data + geometry so the screen can
// draw real evidence: fingerprint ridge paths for the three pattern
// families (loop / whorl / arch) with seeded minutiae, the four
// microscope fibres, chromatography inks whose dye components carry
// real Rf values, and two deduction cases whose culprit is the only
// suspect matching all three pieces of evidence.

// ------------------------------------------------------------------
// Seeded RNG (mulberry32) so a print is identical wherever drawn.
// ------------------------------------------------------------------
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------
// Fingerprints.
// ------------------------------------------------------------------
export type PrintType = "loop" | "whorl" | "arch";
export const PRINT_TYPES: PrintType[] = ["loop", "whorl", "arch"];

/** Approximate share of each pattern family in the population (%). */
export const PRINT_SHARE: Record<PrintType, number> = {
  loop: 65,
  whorl: 30,
  arch: 5,
};

export interface PrintSpec {
  type: PrintType;
  seed: number;
  /** Core position inside the 100x120 viewBox. */
  coreX: number;
  coreY: number;
  /** Ridge spacing in viewBox units. */
  spacing: number;
  /** Loop opening side: -1 left, +1 right (unused otherwise). */
  side: -1 | 1;
  /** Minutiae (ridge endings / bifurcations) as [x, y] points. */
  minutiae: Array<[number, number]>;
}

export function makePrint(type: PrintType, seed: number): PrintSpec {
  const r = rng(seed * 7919 + 13);
  const coreX = 42 + r() * 16;
  const coreY = type === "arch" ? 58 + r() * 10 : 46 + r() * 14;
  const spacing = 6.4 + r() * 1.6;
  const side: -1 | 1 = r() < 0.5 ? -1 : 1;
  const minutiae: Array<[number, number]> = [];
  const n = 7 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    minutiae.push([14 + r() * 72, 16 + r() * 88]);
  }
  return { type, seed, coreX, coreY, spacing, side, minutiae };
}

/**
 * Ridge paths for a print, in a 100x120 viewBox. Whorls are nested
 * ellipses around the core, loops are nested U-arcs opening to one
 * side, arches are nested hills. A slight seeded wobble keeps two
 * prints of the same family from looking stamped-identical.
 */
export function ridgePaths(spec: PrintSpec): string[] {
  const r = rng(spec.seed * 104729 + 7);
  const paths: string[] = [];
  const { coreX: cx, coreY: cy, spacing: sp } = spec;
  const rings = 11;
  for (let k = 1; k <= rings; k++) {
    const rad = k * sp;
    const wob = (r() - 0.5) * 2.2;
    if (spec.type === "whorl") {
      const rx = rad * 0.82;
      const ry = rad * 1.02;
      paths.push(
        `M ${cx - rx} ${cy + wob} A ${rx} ${ry} 0 1 1 ${cx + rx} ${cy + wob} A ${rx} ${ry} 0 1 1 ${cx - rx} ${cy + wob}`,
      );
    } else if (spec.type === "loop") {
      // Hairpin: the ridge enters low from the opening side, loops
      // up and around the core, and exits low on the SAME side —
      // the defining shape of a loop.
      const s = spec.side;
      const openX = cx + s * 54;
      const topY = cy - rad * 0.98 + wob;
      const farX = cx - s * rad * 0.85;
      const inY = cy + rad * 0.62;
      const outY = cy + rad * 0.95;
      paths.push(
        `M ${openX} ${inY} ` +
          `C ${cx + s * rad * 0.25} ${cy + rad * 0.92}, ${farX + s * rad * 0.3} ${cy + rad * 0.55}, ${farX} ${cy + rad * 0.1} ` +
          `C ${farX} ${topY + rad * 0.35}, ${cx - s * rad * 0.35} ${topY}, ${cx + s * rad * 0.1} ${topY} ` +
          `C ${cx + s * rad * 0.8} ${topY + rad * 0.3}, ${cx + s * rad * 0.82} ${cy + rad * 0.45}, ${openX} ${outY}`,
      );
    } else {
      // Arch: hills rising over the centre, no core loop.
      const halfW = 13 + k * 3.6;
      const peakY = cy - k * sp * 0.72 + wob;
      const baseY = 118;
      paths.push(
        `M ${cx - halfW} ${baseY} C ${cx - halfW * 0.72} ${peakY + 16}, ${cx - halfW * 0.3} ${peakY}, ${cx} ${peakY} ` +
          `C ${cx + halfW * 0.3} ${peakY}, ${cx + halfW * 0.72} ${peakY + 16}, ${cx + halfW} ${baseY}`,
      );
    }
  }
  return paths;
}

// ------------------------------------------------------------------
// Fibres under the microscope.
// ------------------------------------------------------------------
export type FiberId = "cotton" | "wool" | "polyester" | "silk";
export const FIBER_IDS: FiberId[] = ["cotton", "wool", "polyester", "silk"];

export interface FiberInfo {
  id: FiberId;
  origin: "plant" | "animal" | "synthetic";
  /** What the microscope actually shows (the identification key). */
  microscopeAr: string;
  microscopeEn: string;
  factAr: string;
  factEn: string;
}

export const FIBERS: Record<FiberId, FiberInfo> = {
  cotton: {
    id: "cotton",
    origin: "plant",
    microscopeAr: "شريط مسطّح ملتوٍ مثل شريط الهدايا الملتف",
    microscopeEn: "A flat ribbon twisted like a curling gift ribbon",
    factAr: "القطن ألياف نباتية من بذرة نبات القطن، وكل ليفة خلية واحدة طويلة تنهار وتتلوى عند الجفاف — التواؤها هو بصمتها تحت المجهر.",
    factEn: "Cotton is a plant fibre from the cotton seed; each fibre is one long cell that collapses and twists as it dries — that twist is its microscope fingerprint.",
  },
  wool: {
    id: "wool",
    origin: "animal",
    microscopeAr: "سطح مغطى بقشور متراكبة مثل قرميد السطح",
    microscopeEn: "A surface covered in overlapping scales like roof tiles",
    factAr: "الصوف شعر حيواني، وقشوره المتجهة لطرف واحد هي سبب انكماش الصوف وتشابكه عند الغسيل بالماء الساخن (التلبّد).",
    factEn: "Wool is animal hair; its one-way overlapping scales are why wool shrinks and felts when washed hot.",
  },
  polyester: {
    id: "polyester",
    origin: "synthetic",
    microscopeAr: "قضيب أملس تمامًا منتظم السمك بلا أي علامات",
    microscopeEn: "A perfectly smooth rod of even thickness with no markings",
    factAr: "البوليستر ألياف مصنّعة تُسحب من بوليمر منصهر عبر ثقوب دقيقة، لذلك يخرج منتظمًا وأملس تمامًا — عكس أي ليفة طبيعية.",
    factEn: "Polyester is manufactured by drawing molten polymer through tiny holes, so it comes out perfectly even and smooth — unlike any natural fibre.",
  },
  silk: {
    id: "silk",
    origin: "animal",
    microscopeAr: "خيط أملس لامع بمقطع مثلث يعكس الضوء بقوة",
    microscopeEn: "A smooth shiny thread with a triangular cross-section that reflects light strongly",
    factAr: "الحرير بروتين تفرزه دودة القز؛ مقطعه المثلث يكسر الضوء ويعكسه، وهذا سر لمعانه المميز.",
    factEn: "Silk is a protein spun by the silkworm; its triangular cross-section bends and reflects light, which is the secret of its sheen.",
  },
};

// ------------------------------------------------------------------
// Ink chromatography. Each pen's ink is a mixture of dyes; every dye
// travels a characteristic fraction (Rf) of the solvent front.
// ------------------------------------------------------------------
export interface DyeBand {
  color: string;
  /** Retention factor: band distance / solvent-front distance. */
  rf: number;
}

export interface PenInk {
  id: string;
  bands: DyeBand[];
}

/** Rf from measured distances — the number students compute. */
export function rfValue(bandCm: number, frontCm: number): number {
  if (frontCm <= 0) return 0;
  return Math.round((bandCm / frontCm) * 100) / 100;
}

/** Two inks match when every band colour and Rf agree (within 0.02). */
export function inksMatch(a: PenInk, b: PenInk): boolean {
  if (a.bands.length !== b.bands.length) return false;
  const sort = (p: PenInk) => [...p.bands].sort((x, y) => x.rf - y.rf);
  const sa = sort(a);
  const sb = sort(b);
  return sa.every(
    (band, i) =>
      band.color === sb[i]?.color && Math.abs(band.rf - (sb[i]?.rf ?? -1)) <= 0.02,
  );
}

const DYE_COLORS = ["#2563eb", "#dc2626", "#9333ea", "#0891b2", "#db2777", "#65a30d"];

/**
 * A chromatography round: one evidence ink plus four suspect pens,
 * exactly one of which is the same ink. Distractors differ by a
 * missing/extra dye or a clearly different Rf.
 */
export function makeInkRound(seed: number): { evidence: PenInk; pens: PenInk[]; culprit: number } {
  const r = rng(seed * 31 + 101);
  const pickColors = (n: number) => {
    const pool = [...DYE_COLORS];
    const out: string[] = [];
    for (let i = 0; i < n; i++) {
      const idx = Math.floor(r() * pool.length);
      out.push(pool.splice(idx, 1)[0] as string);
    }
    return out;
  };
  const bandCount = 2 + Math.floor(r() * 2); // 2–3 dyes
  const colors = pickColors(bandCount);
  const rfs = colors
    .map((_, i) => 0.25 + i * 0.22 + r() * 0.1)
    .sort((x, y) => x - y);
  const evidence: PenInk = {
    id: "evidence",
    bands: colors.map((color, i) => ({ color, rf: Math.round((rfs[i] ?? 0.5) * 100) / 100 })),
  };
  const pens: PenInk[] = [{ id: "pen-match", bands: evidence.bands.map((b) => ({ ...b })) }];
  const extra = DYE_COLORS.find((c) => !colors.includes(c)) ?? "#000000";
  const variants: DyeBand[][] = [
    // One dye missing.
    evidence.bands.slice(0, -1).map((b) => ({ ...b })),
    // First dye travels much farther (different Rf).
    evidence.bands.map((b, i) =>
      i === 0 ? { ...b, rf: Math.min(0.95, Math.round((b.rf + 0.3) * 100) / 100) } : { ...b },
    ),
    // An extra dye the evidence ink does not have.
    [...evidence.bands.map((b) => ({ ...b })), { color: extra, rf: 0.9 }],
    // One dye swapped for a different colour.
    evidence.bands.map((b, i) => (i === evidence.bands.length - 1 ? { ...b, color: extra } : { ...b })),
  ];
  for (const bands of variants) {
    if (pens.length >= 4) break;
    const candidate: PenInk = { id: `pen-${pens.length}`, bands };
    if (!inksMatch(candidate, evidence) && !pens.some((p) => inksMatch(p, candidate))) {
      pens.push(candidate);
    }
  }
  // Shuffle pens, tracking the matching one.
  const order = pens.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    const tmp = order[i] as number;
    order[i] = order[j] as number;
    order[j] = tmp;
  }
  const shuffled = order.map((i) => pens[i] as PenInk);
  return { evidence, pens: shuffled, culprit: order.indexOf(0) };
}

// ------------------------------------------------------------------
// Deduction cases: 4 suspects, 3 evidence attributes; exactly one
// suspect matches all three.
// ------------------------------------------------------------------
export interface Suspect {
  nameAr: string;
  nameEn: string;
  print: PrintType;
  fiber: FiberId;
  inkColor: string; // main dye colour of their pen
}

export interface CaseDef {
  id: string;
  titleAr: string;
  titleEn: string;
  storyAr: string;
  storyEn: string;
  suspects: Suspect[];
  culprit: number;
}

export const CASES: CaseDef[] = [
  {
    id: "trophy",
    titleAr: "قضية كأس البطولة المفقود",
    titleEn: "The Missing Championship Trophy",
    storyAr:
      "اختفى كأس البطولة من خزانة العرض في المدرسة. على زجاج الخزانة بصمة واضحة، وعلى حافتها ليفة قماش، وبجانبها ورقة مكتوب عليها بقلم أزرق. أربعة طلاب كانوا قرب الخزانة ذلك اليوم — افحص الأدلة الثلاثة واتّهم صاحبها.",
    storyEn:
      "The championship trophy vanished from the school display cabinet. A clear fingerprint is on the glass, a clothing fibre on its edge, and a note beside it written in blue pen. Four students were near the cabinet that day — examine the three pieces of evidence and accuse their owner.",
    suspects: [
      { nameAr: "سارة", nameEn: "Sara", print: "loop", fiber: "cotton", inkColor: "#2563eb" },
      { nameAr: "عمر", nameEn: "Omar", print: "whorl", fiber: "wool", inkColor: "#2563eb" },
      { nameAr: "ليلى", nameEn: "Layla", print: "whorl", fiber: "cotton", inkColor: "#dc2626" },
      { nameAr: "كريم", nameEn: "Karim", print: "arch", fiber: "polyester", inkColor: "#2563eb" },
    ],
    culprit: 1,
  },
  {
    id: "library",
    titleAr: "قضية مخطوطة المكتبة",
    titleEn: "The Library Manuscript Case",
    storyAr:
      "وُجدت صفحة ممزقة من مخطوطة قديمة في المكتبة، وعلى الطاولة بصمة، وليفة من وشاح، وبقعة حبر بنفسجية. أربعة زوار دخلوا قاعة المخطوطات — الأدلة وحدها تقول من لمس الصفحة.",
    storyEn:
      "A page was found torn from an old manuscript in the library, with a fingerprint on the table, a scarf fibre, and a purple ink spot. Four visitors entered the manuscript hall — only the evidence says who touched the page.",
    suspects: [
      { nameAr: "نور", nameEn: "Nour", print: "arch", fiber: "silk", inkColor: "#9333ea" },
      { nameAr: "يوسف", nameEn: "Youssef", print: "loop", fiber: "silk", inkColor: "#9333ea" },
      { nameAr: "مريم", nameEn: "Mariam", print: "arch", fiber: "wool", inkColor: "#9333ea" },
      { nameAr: "حسن", nameEn: "Hassan", print: "arch", fiber: "silk", inkColor: "#0891b2" },
    ],
    culprit: 0,
  },
];

/** The evidence triple a case presents = the culprit's attributes. */
export function caseEvidence(c: CaseDef): { print: PrintType; fiber: FiberId; inkColor: string } {
  const s = c.suspects[c.culprit] as Suspect;
  return { print: s.print, fiber: s.fiber, inkColor: s.inkColor };
}

/** How many of the three evidence attributes a suspect matches. */
export function suspectMatches(c: CaseDef, idx: number): number {
  const ev = caseEvidence(c);
  const s = c.suspects[idx] as Suspect;
  return (
    (s.print === ev.print ? 1 : 0) +
    (s.fiber === ev.fiber ? 1 : 0) +
    (s.inkColor === ev.inkColor ? 1 : 0)
  );
}
